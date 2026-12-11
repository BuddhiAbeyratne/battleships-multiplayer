import { isSeatedPlayer } from "../src/room-types.ts"
import { expireTurns, forfeitOnDeparture, type Room } from "./rooms.ts"

export const reconnectGraceMs = 60_000

export function updateCrewPresence(room: Room, connected: (key: string) => boolean, now: number) {
  if (room.phase !== "playing") {
    if (!room.captainAbsences) return false
    delete room.captainAbsences
    return true
  }
  let changed = false
  for (const [key, member] of room.members) {
    if (!isSeatedPlayer(member)) continue
    if (connected(key)) {
      if (room.captainAbsences?.delete(key)) changed = true
    } else if (!room.captainAbsences?.has(key)) {
      room.captainAbsences ??= new Map()
      room.captainAbsences.set(key, now + reconnectGraceMs)
      changed = true
    }
  }
  return changed
}

export function nextRoomAlarm(room: Room, expires: number) {
  return Math.min(
    expires,
    room.battle?.deadline ?? Infinity,
    ...(room.captainAbsences?.values() ?? []),
  )
}

export function expireMatchDeadlines(room: Room, now: number) {
  // Resolve earlier turns first, even if the alarm was delivered late.
  let first: [string, number] | undefined
  for (const entry of room.captainAbsences ?? []) {
    if (entry[1] <= now && (!first || entry[1] < first[1])) first = entry
  }
  const advanced = expireTurns(room, first?.[1] ?? now)
  const forfeited = first && forfeitOnDeparture(room, first[0])
  return advanced || Boolean(forfeited)
}
