import assert from "node:assert/strict"
import { test } from "node:test"
import {
  expireMatchDeadlines,
  nextRoomAlarm,
  reconnectGraceMs,
  updateCaptainPresence,
} from "../server/captain-presence.ts"
import { applyCommand, createRoom } from "../server/rooms.ts"
import { startBattle } from "../server/turns.ts"

function match(seconds = 0) {
  const room = createRoom("AAAAAA", "gm", {}, { name: "GM", mode: "choose" })
  for (const team of ["HMS", "KMS"]) {
    applyCommand(room, team, "join", { name: team, kind: "player" })
    Object.assign(room.members.get(team), { team, captain: true })
  }
  room.phase = "playing"
  room.battle = startBattle(6, "HMS", seconds, 0)
  return room
}

test("reconnecting cancels only that captain's deadline and a second absence gets a fresh minute", () => {
  const room = match()
  updateCaptainPresence(room, () => false, 0)
  updateCaptainPresence(room, (key) => key === "HMS", 100)
  updateCaptainPresence(room, () => false, 200)
  assert.equal(room.captainAbsences.get("HMS"), 200 + reconnectGraceMs)
  assert.equal(nextRoomAlarm(room, Infinity), reconnectGraceMs)
  assert.equal(expireMatchDeadlines(room, reconnectGraceMs - 1), false)
  assert.equal(expireMatchDeadlines(room, reconnectGraceMs), true)
  assert.equal(room.result.reason, "scuttle")
  assert.equal(room.result.winner, "HMS")
})

test("a delayed alarm preserves the match result reached before a captain's reconnect deadline", () => {
  const room = match(1)
  updateCaptainPresence(room, (key) => key === "KMS", 0)
  assert.equal(nextRoomAlarm(room, Infinity), 1_000)
  expireMatchDeadlines(room, reconnectGraceMs + 5_000)
  assert.equal(room.result.reason, "draw")
  assert.equal(room.battle.executions.length, 8)
})
