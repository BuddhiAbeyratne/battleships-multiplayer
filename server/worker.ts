import { DurableObject } from "cloudflare:workers"
import { createHash, randomInt } from "node:crypto"
import { expireMatchDeadlines, nextRoomAlarm, updateCaptainPresence } from "./captain-presence"
import {
  applyCommand,
  createRoom,
  hostSettings,
  RequestError,
  type Room,
  requireValue,
  roomView,
} from "./rooms"

interface Env {
  ROOMS: DurableObjectNamespace<MatchRoom>
  HOSTS: DurableObjectNamespace<RoomHost>
}

const lifetime = 12 * 60 * 60 * 1000
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
const missing = "That room has closed or the code is incorrect."
type Data = Record<string, unknown>

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } })
}

function failure(error: unknown) {
  if (error instanceof RequestError) return json({ error: error.message }, error.status)
  console.error("Room service failed", error)
  return json({ error: "Room service unavailable." }, 500)
}

export class MatchRoom extends DurableObject<Env> {
  async fetch(request: Request) {
    const key = request.headers.get("X-Room-Member")
    const client = request.headers.get("X-Room-Client")
    const records = await this.ctx.storage.get<Room | number>(["room", "expires"])
    const room = records.get("room") as Room | undefined
    if (!room || Number(records.get("expires") ?? 0) <= Date.now())
      return json({ error: missing }, 404)
    if (!key || !client || !room.members.has(key))
      return json({ error: "Join the room first." }, 403)
    const pair = new WebSocketPair()
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"))
    this.ctx.acceptWebSocket(pair[1], [key, client])
    if (room.phase === "playing") await this.refreshCaptainPresence()
    return new Response(null, {
      status: 101,
      webSocket: pair[0],
      headers: { "Sec-WebSocket-Protocol": "room-events" },
    })
  }

  webSocketMessage(socket: WebSocket) {
    socket.close(1008, "Room events are receive-only.")
  }

  webSocketClose(socket: WebSocket) {
    return this.refreshCaptainPresence(socket)
  }

  webSocketError(socket: WebSocket) {
    return this.refreshCaptainPresence(socket)
  }

  private captainConnected(key: string, closing?: WebSocket) {
    return this.ctx
      .getWebSockets(key)
      .some((ws) => ws !== closing && ws.readyState === WebSocket.OPEN)
  }

  private async refreshCaptainPresence(closing?: WebSocket) {
    const matchChanged = await this.ctx.storage.transaction(async (tx) => {
      const room = await tx.get<Room>("room")
      const expires = await tx.get<number>("expires")
      const now = Date.now()
      if (!room || !expires || expires <= now || room.phase !== "playing") return false
      const advanced = expireMatchDeadlines(room, now)
      const changed = updateCaptainPresence(room, (key) => this.captainConnected(key, closing), now)
      if (advanced || changed) {
        await tx.put("room", room)
        await tx.setAlarm(nextRoomAlarm(room, expires))
      }
      return advanced
    })
    if (matchChanged) this.notify("", "")
  }

  private notify(key: string, client: string, outcome?: "closed" | "left", crewKeys?: string[]) {
    for (const socket of this.ctx.getWebSockets()) {
      if (socket.readyState !== WebSocket.OPEN) continue
      const tags = this.ctx.getTags(socket)
      if (crewKeys && !tags.some((tag) => crewKeys.includes(tag))) continue
      const ended = outcome === "closed" || (outcome === "left" && tags.includes(key))
      if (!ended && tags.includes(key) && tags.includes(client)) continue
      try {
        socket.send("room-changed")
        if (ended) socket.close(4001, "Room subscription ended.")
      } catch {
        // A disconnected subscriber must not fail a committed move or skip other tabs.
      }
    }
  }

  async handle(
    code: string,
    key: string,
    action: string | null,
    data: Data,
    client = "",
    host?: { settings: ReturnType<typeof hostSettings>; pending: boolean },
  ) {
    try {
      const update = await this.ctx.storage.transaction(async (tx) => {
        const now = Date.now()
        const deadline = await tx.get<number>("expires")
        let room = deadline && deadline > now ? await tx.get<Room>("room") : undefined
        const previousAlarm = room && nextRoomAlarm(room, Infinity)
        const creating = !room && host?.pending
        if (host?.pending) {
          if (room) requireValue(room.members.get(key)?.kind === "gm", 409, "Room code in use.")
          else {
            room = createRoom(code, key, data, host.settings)
            await tx.put("room", room)
          }
        }
        requireValue(room, 404, missing)
        if (host && !host.pending) requireValue(room.members.get(key)?.kind === "gm", 403, missing)
        const advanced = expireMatchDeadlines(room, now)
        let left = false
        if (action !== null) {
          const result = applyCommand(room, key, action, data, now)
          if (result === "closed") {
            await tx.delete(["room", "expires"])
            await tx.deleteAlarm()
            return { response: json({}), outcome: result } as const
          }
          left = result === "left"
        }
        const presenceChanged = updateCaptainPresence(
          room,
          (key) => this.captainConnected(key),
          now,
        )
        if (action !== null || advanced || presenceChanged) await tx.put("room", room)
        const view = left ? {} : roomView(room, key)
        await tx.put("expires", now + lifetime)
        if (creating || previousAlarm !== nextRoomAlarm(room, Infinity))
          await tx.setAlarm(nextRoomAlarm(room, now + lifetime))
        return {
          response: json(view),
          advanced,
          // Private plan edits must not expose the number of helm orders to other seats.
          crewKeys:
            !advanced && (action === "stage" || action === "undo")
              ? [...room.members]
                  .filter(([, member]) => member.team === room.battle?.team)
                  .map(([key]) => key)
              : undefined,
          outcome: left
            ? ("left" as const)
            : host?.pending && deadline && deadline <= now
              ? ("closed" as const)
              : undefined,
        }
      })
      const { response, outcome, crewKeys, advanced } = update
      if (action || outcome || advanced) this.notify(key, client, outcome, crewKeys)
      return response
    } catch (error) {
      return failure(error)
    }
  }

  async expiresAt() {
    return (await this.ctx.storage.get<number>("expires")) ?? 0
  }

  async alarm() {
    const outcome = await this.ctx.storage.transaction(async (tx) => {
      const expires = await tx.get<number>("expires")
      const now = Date.now()
      if (!expires || expires <= now) {
        await tx.delete(["room", "expires"])
        return "closed"
      }
      const room = await tx.get<Room>("room")
      const changed = room && expireMatchDeadlines(room, now)
      if (room) {
        const presenceChanged = updateCaptainPresence(
          room,
          (key) => this.captainConnected(key),
          now,
        )
        if (changed || presenceChanged) await tx.put("room", room)
      }
      await tx.setAlarm(room ? nextRoomAlarm(room, expires) : expires)
      return changed ? "changed" : null
    })
    if (outcome) this.notify("", "", outcome === "closed" ? "closed" : undefined)
  }
}

// One small allocation record per host makes retried creates return the same match.
// Persist the candidate before contacting its room so a lost reply is recoverable.
export class RoomHost extends DurableObject<Env> {
  async create(key: string, data: Data, settings: ReturnType<typeof hostSettings>) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const storage = this.ctx.storage
      let allocation = await storage.get<{ code: string; pending: boolean }>("allocation")
      for (;;) {
        if (!allocation) {
          const code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join(
            "",
          )
          allocation = { code, pending: true }
          await storage.transaction(async (tx) => {
            await tx.put("allocation", { code, pending: true })
            await tx.setAlarm(Date.now() + lifetime)
          })
        }
        const room = this.env.ROOMS.getByName(allocation.code)
        const response = await room.handle(allocation.code, key, null, data, "", {
          settings,
          pending: allocation.pending,
        })
        if (allocation.pending && response.ok) {
          await storage.put("allocation", { ...allocation, pending: false })
        } else if ([403, 404, 409].includes(response.status)) {
          allocation = undefined
          continue
        }
        return response
      }
    })
  }

  async alarm() {
    await this.ctx.blockConcurrencyWhile(async () => {
      const allocation = await this.ctx.storage.get<{ code: string }>("allocation")
      if (!allocation) return
      const expires = await this.env.ROOMS.getByName(allocation.code).expiresAt()
      if (expires > Date.now()) await this.ctx.storage.setAlarm(expires)
      else await this.ctx.storage.delete("allocation")
    })
  }
}

async function readBody(request: Request): Promise<Data> {
  const reader = request.body?.getReader()
  requireValue(reader, 400, "Invalid room request.")
  const decoder = new TextDecoder()
  let body = "",
    size = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    size += value.byteLength
    requireValue(size <= 4096, 413, "Request too large.")
    body += decoder.decode(value, { stream: true })
  }
  try {
    const data = JSON.parse(body + decoder.decode())
    if (data && typeof data === "object" && !Array.isArray(data)) return data
  } catch {
    /* Invalid JSON has the same response as a malformed command. */
  }
  throw new RequestError(400, "Invalid room request.")
}

export default {
  async fetch(request, env) {
    try {
      const path = new URL(request.url).pathname
      const route = /^\/api\/rooms(?:\/([A-Z2-9]{6})(?:\/([a-z]+))?)?$/.exec(path)
      requireValue(route, 404, missing)
      const [, code, action] = route
      if (action === "events" && request.method === "GET") {
        requireValue(
          request.headers.get("Upgrade")?.toLowerCase() === "websocket",
          426,
          "WebSocket upgrade required.",
        )
        const protocols = request.headers
          .get("Sec-WebSocket-Protocol")
          ?.split(",")
          .map((p) => p.trim())
        const credentials = protocols
          ?.find((p) => p.startsWith("guest."))
          ?.match(/^guest\.([a-f0-9]{48})\.([a-f0-9]{32})$/)
        requireValue(
          protocols?.includes("room-events") && credentials,
          401,
          "Rejoin this room to continue.",
        )
        return await env.ROOMS.getByName(code).fetch(request.url, {
          headers: {
            Upgrade: "websocket",
            "X-Room-Member": createHash("sha256").update(credentials[1]).digest("hex"),
            "X-Room-Client": credentials[2],
          },
        })
      }
      const token = request.headers.get("Authorization")?.match(/^Bearer ([a-f0-9]{48})$/)?.[1]
      requireValue(token, 401, "Rejoin this room to continue.")
      const key = createHash("sha256").update(token).digest("hex")
      const post = request.method === "POST"
      requireValue(post || request.method === "GET", 405, "Unsupported room request.")
      const data = post ? await readBody(request) : {}
      if (!code && post) return await env.HOSTS.getByName(key).create(key, data, hostSettings(data))
      requireValue(code && post === Boolean(action), 404, "Unknown room action.")
      return await env.ROOMS.getByName(code).handle(
        code,
        key,
        action ?? null,
        data,
        request.headers.get("X-Room-Client") ?? "",
      )
    } catch (error) {
      return failure(error)
    }
  },
} satisfies ExportedHandler<Env>
