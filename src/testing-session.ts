import { useSyncExternalStore } from "react"

export const teams = ["HMS", "KMS"] as const
export type Team = typeof teams[number]

export const sessionKey = "battleships.testing.active"
const localChange = "battleships-testing-change"

export function lampKey(session: string, team: Team) {
  return `battleships.testing.${session}.${team}.lamp`
}

function subscribe(update: () => void) {
  window.addEventListener("storage", update)
  window.addEventListener(localChange, update)
  return () => {
    window.removeEventListener("storage", update)
    window.removeEventListener(localChange, update)
  }
}

export function useStoredValue(key: string) {
  return useSyncExternalStore(subscribe, () => {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  })
}

export function startSession() {
  if (localStorage.getItem(sessionKey)) return
  const id = Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16).padStart(8, "0")).join("")
  localStorage.setItem(sessionKey, id)
  window.dispatchEvent(new Event(localChange))
}

export function endSession(session: string) {
  if (localStorage.getItem(sessionKey) !== session) return
  localStorage.removeItem(sessionKey)
  window.dispatchEvent(new Event(localChange))
  for (const team of teams) localStorage.removeItem(lampKey(session, team))
}

export function setTeamLamp(session: string, team: Team, lit: boolean) {
  if (localStorage.getItem(sessionKey) !== session) return
  localStorage.setItem(lampKey(session, team), lit ? "on" : "off")
  window.dispatchEvent(new Event(localChange))
}
