import { Link } from "@tanstack/react-router"
import { useEffect, useState } from "react"
import icon from "../assets/icon.svg"
import { SignalLamp } from "./components/signal-lamp"
import { Button } from "./components/ui/button"
import { useStoredValue } from "./device-storage"
import type { Team } from "./room-types"
import { lampKey, sessionKey, setTeamLamp } from "./testing-session"

export function Station() {
  const [lit, setLit] = useState(false)
  return <CrewStation lit={lit} onToggle={() => setLit((value) => !value)} />
}

export function TestStation({ session, team }: { session: string; team: string }) {
  const active = useStoredValue(sessionKey)
  if ((team !== "HMS" && team !== "KMS") || active !== session) {
    return (
      <main className="mx-auto max-w-xl px-6 py-12">
        <h1 className="text-2xl font-semibold">Test station unavailable</h1>
        <p className="my-4">
          Open a crew tab from the current Game Master test session in this browser.
        </p>
        <Link to="/game-master" className="text-primary underline">
          Go to Game Master
        </Link>
      </main>
    )
  }
  return <TeamStation session={session} team={team} />
}

function TeamStation({ session, team }: { session: string; team: Team }) {
  const lit = useStoredValue(lampKey(session, team)) === "on"
  const [error, setError] = useState("")
  function toggleLamp() {
    try {
      setTeamLamp(session, team, !lit)
      setError("")
    } catch {
      setError("The signal could not be saved. Allow site storage and try again.")
    }
  }
  return <CrewStation team={team} lit={lit} onToggle={toggleLamp} error={error} />
}

function CrewStation({
  team,
  lit,
  onToggle,
  error,
}: {
  team?: Team
  lit: boolean
  onToggle: () => void
  error?: string
}) {
  const title = team ? `${team} crew station` : "Crew station"
  useEffect(() => {
    const previous = document.title
    document.title = `${title} · BattleShips`
    return () => {
      document.title = previous
    }
  }, [title])

  return (
    <main className="mx-auto w-full max-w-xl px-6 py-12 sm:py-20">
      <header className="mb-10 flex items-center gap-3 border-b border-border pb-5">
        <img src={icon} alt="" width="32" height="32" />
        <span className="font-semibold">BattleShips</span>
        {team ? (
          <span className="ml-auto text-sm">Testing mode</span>
        ) : (
          <Link to="/game-master" className="ml-auto text-sm text-primary underline">
            Game master
          </Link>
        )}
      </header>
      <h1 className="text-4xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-3 text-muted-foreground">
        {team
          ? "The Game Master can see your signal from the testing panel."
          : "Test the signal lamp on this device."}
      </p>
      <section aria-labelledby="lamp-title" className="mt-8 rounded-xl bg-card p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="lamp-title" className="text-lg font-semibold">
              Signal lamp
            </h2>
            <p role="status" className="mt-1 text-muted-foreground">
              {lit ? "On" : "Off"}
            </p>
          </div>
          <SignalLamp lit={lit} />
        </div>
        <Button type="button" className="mt-6 min-h-11 px-4" onClick={onToggle}>
          {lit ? "Turn lamp off" : "Turn lamp on"}
        </Button>
        {error && (
          <p role="alert" className="mt-2 text-sm">
            {error}
          </p>
        )}
      </section>
    </main>
  )
}
