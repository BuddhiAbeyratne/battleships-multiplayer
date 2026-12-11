import { useState } from "react"
import { useStoredValue } from "../device-storage"
import type { Team } from "../room-types"
import { endSession, lampKey, sessionKey, setTeamLamp, startSession } from "../testing-session"

export function useActiveSession() {
  return useStoredValue(sessionKey)
}

export function useTestingSession() {
  const session = useActiveSession()
  const [error, setError] = useState("")
  function toggleSession() {
    try {
      if (session) endSession(session)
      else startSession()
      setError("")
    } catch {
      setError("Allow site storage in this browser to use testing mode.")
    }
  }
  return { session, error, toggleSession }
}

export function useLampState(session: string, team: Team) {
  return useStoredValue(lampKey(session, team)) === "on"
}

export function useTeamLamp(session: string, team: Team) {
  const lit = useLampState(session, team)
  const [error, setError] = useState("")
  function toggleLamp() {
    try {
      setTeamLamp(session, team, !lit)
      setError("")
    } catch {
      setError("The signal could not be saved. Allow site storage and try again.")
    }
  }
  return { lit, error, toggleLamp }
}
