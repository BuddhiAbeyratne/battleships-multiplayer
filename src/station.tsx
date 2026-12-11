import { Link } from "@tanstack/react-router"
import icon from "../assets/icon.svg"
import { FullscreenButton } from "./components/fullscreen-button"
import { SignalLamp } from "./components/signal-lamp"
import { Button } from "./components/ui/button"
import { useDocumentTitle } from "./hooks/use-document-title"
import { useActiveSession, useTeamLamp } from "./hooks/use-testing-session"
import type { Team } from "./room-types"

export function TestStation({ session, team }: { session: string; team: string }) {
  const active = useActiveSession()
  if ((team !== "HMS" && team !== "KMS") || active !== session) {
    return (
      <main className="mx-auto max-w-xl px-6 py-12">
        <h1 className="text-2xl font-semibold">Test station unavailable</h1>
        <p className="my-4">Open a crew tab from the active device test session in this browser.</p>
        <Link to="/test-devices" className="text-primary underline">
          Go to Test devices
        </Link>
      </main>
    )
  }
  return <TeamStation session={session} team={team} />
}

function TeamStation({ session, team }: { session: string; team: Team }) {
  const { lit, error, toggleLamp } = useTeamLamp(session, team)
  const title = `${team} signal test`
  useDocumentTitle(`${title} · BattleShips`)

  return (
    <main className="station-page mx-auto w-full max-w-xl px-6 py-12 sm:py-20">
      <header className="mb-10 flex items-center gap-3 border-b border-border pb-5">
        <img src={icon} alt="" width="32" height="32" />
        <span className="font-semibold">BattleShips</span>
        <FullscreenButton />
      </header>
      <h1 className="text-4xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-3 text-muted-foreground">Watch this signal in the Test devices tab.</p>
      <LampTest lit={lit} onToggle={toggleLamp} error={error} />
    </main>
  )
}

export function LampTest({
  lit,
  onToggle,
  error,
}: {
  lit: boolean
  onToggle: () => void
  error?: string
}) {
  return (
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
  )
}
