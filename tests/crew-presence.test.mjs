import assert from "node:assert/strict"
import { test } from "node:test"
import {
  expireMatchDeadlines,
  nextRoomAlarm,
  reconnectGraceMs,
  updateCrewPresence,
} from "../server/crew-presence.ts"
import { applyCommand, createRoom } from "../server/rooms.ts"
import { startBattle } from "../server/turns.ts"

function match(seconds = 0) {
  const room = createRoom("AAAAAA", "gm", {}, { name: "GM", mode: "choose" })
  for (const team of ["HMS", "KMS"]) {
    applyCommand(room, team, "join", { name: team, kind: "player" })
    Object.assign(room.members.get(team), { team, captain: true })
  }
  room.phase = "playing"
  room.battle = startBattle(room.size, "HMS", seconds, 0)
  return room
}

test("reconnecting cancels only that captain's deadline and a second absence gets a fresh minute", () => {
  const room = match()
  updateCrewPresence(room, () => false, 0)
  updateCrewPresence(room, (key) => key === "HMS", 100)
  updateCrewPresence(room, () => false, 200)
  assert.equal(room.captainAbsences.get("HMS"), 200 + reconnectGraceMs)
  assert.equal(nextRoomAlarm(room, Infinity), reconnectGraceMs)
  assert.equal(expireMatchDeadlines(room, reconnectGraceMs - 1), false)
  assert.equal(expireMatchDeadlines(room, reconnectGraceMs), true)
  assert.equal(room.result.reason, "scuttle")
  assert.equal(room.result.winner, "HMS")
})

test("a delayed alarm preserves the match result reached before a captain's reconnect deadline", () => {
  const room = match(1)
  updateCrewPresence(room, (key) => key === "KMS", 0)
  assert.equal(nextRoomAlarm(room, Infinity), 1_000)
  expireMatchDeadlines(room, reconnectGraceMs + 5_000)
  assert.equal(room.result.reason, "draw")
  assert.equal(room.battle.executions.length, 8)
})

test("each seated player has one minute from losing their last connection", () => {
  const room = match()
  room.phase = "setup"
  for (const [key, kind] of [
    ["crew", "player"],
    ["watcher", "spectator"],
    ["unseated", "player"],
  ]) {
    applyCommand(room, key, "join", { name: key, kind })
  }
  room.members.get("crew").team = "KMS"
  assert.equal(
    updateCrewPresence(room, () => false, 0),
    false,
  )
  room.phase = "playing"
  const connected = new Set(["HMS", "KMS"])
  updateCrewPresence(room, (key) => connected.has(key), 100)
  assert.deepEqual([...room.captainAbsences], [["crew", 100 + reconnectGraceMs]])
  connected.add("crew")
  updateCrewPresence(room, (key) => connected.has(key), 500)
  assert.equal(nextRoomAlarm(room, Infinity), Infinity)
  connected.delete("crew")
  updateCrewPresence(room, (key) => connected.has(key), 700)
  assert.equal(expireMatchDeadlines(room, 699 + reconnectGraceMs), false)
  assert.equal(expireMatchDeadlines(room, 700 + reconnectGraceMs), true)
  assert.equal(room.result.reason, "forfeit")
  assert.equal(room.result.winner, "HMS")
  assert.equal(room.result.lostSub, null)
  updateCrewPresence(room, () => false, 700 + reconnectGraceMs)
  assert.equal(nextRoomAlarm(room, Infinity), Infinity)
})
