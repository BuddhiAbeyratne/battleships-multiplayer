import { readDeviceValue, writeDeviceValue } from "./device-storage"
import { type Team, teams } from "./room-types"

export const sessionKey = "battleships.testing.active"

export function lampKey(session: string, team: Team) {
  return `battleships.testing.${session}.${team}.lamp`
}

export function startSession() {
  if (readDeviceValue(sessionKey)) return
  const id = Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
    n.toString(16).padStart(8, "0"),
  ).join("")
  writeDeviceValue(sessionKey, id)
}

export function endSession(session: string) {
  if (readDeviceValue(sessionKey) !== session) return
  writeDeviceValue(sessionKey, null)
  for (const team of teams) writeDeviceValue(lampKey(session, team), null)
}

export function setTeamLamp(session: string, team: Team, lit: boolean) {
  if (readDeviceValue(sessionKey) !== session) return
  writeDeviceValue(lampKey(session, team), lit ? "on" : "off")
}
