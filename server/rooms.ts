import { randomInt, randomUUID } from "node:crypto"
import type { IncomingMessage, ServerResponse } from "node:http"
import type { Plugin } from "vite"
import type { Member, RoomView, Team, TeamMode } from "../src/room-types.ts"
import { stationNames } from "../src/room-types.ts"

interface Room {
  code: string
  mode: TeamMode
  open: boolean
  members: Map<string, Member>
  touched: number
}

class RequestError extends Error {
  readonly status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

function requireValue(value: unknown, status: number, message: string): asserts value {
  if (!value) throw new RequestError(status, message)
}

function nameOf(value: unknown) {
  requireValue(typeof value === "string" && value.trim().length > 0 && value.trim().length <= 32, 400, "Enter a name of up to 32 characters.")
  return value.trim()
}
function modeOf(value: unknown): TeamMode {
  requireValue(value === "random" || value === "choose", 400, "Choose a team assignment method.")
  return value
}
function balancedTeam(room: Room): Team {
  let difference = 0
  for (const member of room.members.values()) {
    if (member.team === "HMS") difference++
    if (member.team === "KMS") difference--
  }
  if (difference === 0) return randomInt(2) === 0 ? "HMS" : "KMS"
  return difference < 0 ? "HMS" : "KMS"
}

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  let body = ""
  for await (const chunk of req) {
    body += chunk
    requireValue(Buffer.byteLength(body) <= 4096, 413, "Request too large.")
  }
  try {
    const parsed = JSON.parse(body)
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed
  } catch { /* Report malformed input below. */ }
  throw new RequestError(400, "Invalid room request.")
}

export function roomsPlugin(): Plugin {
  const rooms = new Map<string, Room>()
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
  async function api(req: IncomingMessage, res: ServerResponse, next: () => void) {
    const path = (req.url ?? "").split("?")[0]
    if (path !== "/api/rooms" && !path.startsWith("/api/rooms/")) { next(); return }
    res.setHeader("Content-Type", "application/json")
    res.setHeader("Cache-Control", "no-store")
    try {
      const key = req.headers.authorization?.match(/^Bearer ([a-f0-9]{48})$/)?.[1]
      requireValue(key, 401, "Rejoin this room to continue.")
      const post = req.method === "POST"
      requireValue(post || req.method === "GET", 405, "Unsupported room request.")
      const data = post ? await readBody(req) : {}
      for (const [code, room] of rooms) if (Date.now() - room.touched > 12 * 3600_000) rooms.delete(code)
      const parts = path.split("/")
      let room: Room | undefined
      if (parts.length === 3 && post) {
        const name = nameOf(data.name), mode = modeOf(data.mode)
        room = [...rooms.values()].find(r => r.members.get(key)?.kind === "gm")
        if (!room) {
          let code: string
          do { code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join("") } while (rooms.has(code))
          const gm: Member = { id: randomUUID(), name, kind: "gm", team: null, station: null }
          room = { code, mode, open: false, members: new Map([[key, gm]]), touched: Date.now() }
          rooms.set(code, room)
        }
      } else {
        room = rooms.get(parts[3])
        requireValue(room && parts.length <= 5, 404, "That room has closed or the code is incorrect.")
        const action = parts[4]
        if (post && action === "join") {
          if (!room.members.has(key)) {
            const kind = data.kind
            requireValue(kind === "player" || kind === "spectator", 400, "Choose Player or Spectator.")
            const team = kind === "player" && room.open && room.mode === "random" ? balancedTeam(room) : null
            room.members.set(key, { id: randomUUID(), name: nameOf(data.name), kind, team, station: null })
          }
        } else {
          const member = room.members.get(key)
          requireValue(member, 403, "Join the room first.")
          if (post && action === "open") {
            requireValue(member.kind === "gm", 403, "Only the game master can open teams.")
            if (!room.open) {
              room.mode = modeOf(data.mode)
              room.open = true
              if (room.mode === "random") {
                const waiting = [...room.members.values()].filter(m => m.kind === "player")
                while (waiting.length) waiting.splice(randomInt(waiting.length), 1)[0].team = balancedTeam(room)
              }
            }
          } else if (post && action === "team") {
            requireValue(member.kind === "player" && room.open && room.mode === "choose", 403, "Team selection is unavailable.")
            requireValue(data.team === "HMS" || data.team === "KMS", 400, "Select a team.")
            if (member.team !== data.team) { member.team = data.team; member.station = null }
          } else if (post && action === "station") {
            requireValue(member.kind === "player" && member.team, 403, "Join a team first.")
            requireValue(typeof data.station === "string" && Object.hasOwn(stationNames, data.station), 400, "Choose a station.")
            const station = data.station as keyof typeof stationNames
            requireValue(![...room.members.values()].some(m => m.id !== member.id && m.team === member.team && m.station === station), 409, "Another player just claimed that station.")
            member.station = station
          } else if (post && action === "leave") {
            if (member.kind === "gm") rooms.delete(room.code)
            else room.members.delete(key)
            res.end("{}"); return
          } else requireValue(!post && !action, 404, "Unknown room action.")
        }
      }
      room.touched = Date.now()
      const view: RoomView = { code: room.code, mode: room.mode, open: room.open, members: [...room.members.values()], me: room.members.get(key)!.id }
      res.end(JSON.stringify(view))
    } catch (err) {
      res.statusCode = err instanceof RequestError ? err.status : 500
      res.end(JSON.stringify({ error: err instanceof RequestError ? err.message : "Room service unavailable." }))
    }
  }
  return {
    name: "battleships-rooms",
    configureServer(server) { server.middlewares.use(api) },
    configurePreviewServer(server) { server.middlewares.use(api) },
  }
}
