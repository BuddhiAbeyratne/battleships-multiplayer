import { DurableObject } from "cloudflare:workers"
import { createHash, randomInt } from "node:crypto"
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
  async handle(
    code: string,
    key: string,
    action: string | null,
    data: Data,
    host?: { settings: ReturnType<typeof hostSettings>; pending: boolean },
  ) {
    try {
      return await this.ctx.storage.transaction(async (tx) => {
        const now = Date.now()
        const deadline = await tx.get<number>("expires")
        let room = deadline && deadline > now ? await tx.get<Room>("room") : undefined
        if (host?.pending) {
          if (room) requireValue(room.members.get(key)?.kind === "gm", 409, "Room code in use.")
          else {
            room = createRoom(code, key, data, host.settings)
            await tx.put("room", room)
            await tx.setAlarm(now + lifetime)
          }
        }
        requireValue(room, 404, missing)
        if (host && !host.pending) requireValue(room.members.get(key)?.kind === "gm", 403, missing)
        if (action !== null) {
          const result = applyCommand(room, key, action, data)
          if (result === "closed") {
            await tx.delete(["room", "expires"])
            await tx.deleteAlarm()
            return json({})
          }
          await tx.put("room", room)
          if (result === "left") return json({})
        }
        const view = roomView(room, key)
        await tx.put("expires", now + lifetime)
        return json(view)
      })
    } catch (error) {
      return failure(error)
    }
  }

  async expiresAt() {
    return (await this.ctx.storage.get<number>("expires")) ?? 0
  }

  async alarm() {
    await this.ctx.storage.transaction(async (tx) => {
      const expires = await tx.get<number>("expires")
      if (expires && expires > Date.now()) await tx.setAlarm(expires)
      else await tx.delete(["room", "expires"])
    })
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
        const response = await room.handle(allocation.code, key, null, data, {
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
      const token = request.headers.get("Authorization")?.match(/^Bearer ([a-f0-9]{48})$/)?.[1]
      requireValue(token, 401, "Rejoin this room to continue.")
      const key = createHash("sha256").update(token).digest("hex")
      const post = request.method === "POST"
      requireValue(post || request.method === "GET", 405, "Unsupported room request.")
      const [, code, action] = route
      const data = post ? await readBody(request) : {}
      if (!code && post) return await env.HOSTS.getByName(key).create(key, data, hostSettings(data))
      requireValue(code && post === Boolean(action), 404, "Unknown room action.")
      return await env.ROOMS.getByName(code).handle(code, key, action ?? null, data)
    } catch (error) {
      return failure(error)
    }
  },
} satisfies ExportedHandler<Env>
