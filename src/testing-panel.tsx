import { Link } from "@tanstack/react-router"
import { useState } from "react"
import { Button } from "./components/ui/button"
import { useStoredValue } from "./device-storage"
import { type Team, teams } from "./room-types"
import { endSession, lampKey, sessionKey, startSession } from "./testing-session"

function TeamRow({ session, team }: { session: string; team: Team }) {
  const lit = useStoredValue(lampKey(session, team)) === "on"
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3">
      <div>
        <strong>{team}</strong>
        <p
          role="status"
          aria-label={`${team} signal lamp`}
          className="text-sm text-muted-foreground"
        >
          Signal lamp {lit ? "on" : "off"}
        </p>
      </div>
      <Link
        to="/testing/$session/$team"
        params={{ session, team }}
        target="_blank"
        rel="noopener"
        aria-label={`Open ${team} crew in a new tab`}
        className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-primary underline underline-offset-4 hover:bg-muted"
      >
        Open {team} crew
      </Link>
    </li>
  )
}

export function TestingPanel() {
  const session = useStoredValue(sessionKey)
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
  return (
    <section aria-labelledby="testing-title" className="mt-8 border-t border-border pt-5">
      <h2 id="testing-title" className="text-lg font-semibold">
        Testing mode
      </h2>
      <p className="mt-2 text-muted-foreground">
        {session
          ? "Open each crew in a separate tab. Toggle a crew’s signal lamp to see its status here."
          : "Try both crew stations in separate tabs in this browser. Keep this tab open to monitor their signals."}
      </p>
      {session && (
        <ul className="mt-3">
          {teams.map((team) => (
            <TeamRow key={team} team={team} session={session} />
          ))}
        </ul>
      )}
      <Button
        type="button"
        variant={session ? "outline" : "default"}
        onClick={toggleSession}
        className="mt-4 min-h-11"
      >
        {session ? "End test session" : "Start test session"}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-sm">
          {error}
        </p>
      )}
    </section>
  )
}
