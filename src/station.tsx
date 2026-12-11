import { useState } from "react"
import { Link } from "@tanstack/react-router"
import icon from "../assets/icon.svg"
import { SignalLamp } from "./components/signal-lamp"
import { Button } from "./components/ui/button"

export function Station() {
  const [lit, setLit] = useState(false)

  return (
    <main className="mx-auto w-full max-w-xl px-6 py-12 sm:py-20">
      <header className="mb-10 flex items-center gap-3 border-b border-border pb-5">
        <img src={icon} alt="" width="32" height="32" />
        <span className="font-semibold">BattleShips</span>
        <Link to="/game-master" className="ml-auto text-sm text-primary underline">Game master</Link>
      </header>
      <h1 className="text-4xl font-semibold tracking-tight">Crew station</h1>
      <p className="mt-3 text-slate-700">Test the signal lamp on this device.</p>
      <section aria-labelledby="lamp-title" className="mt-8 rounded-xl bg-foreground p-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="lamp-title" className="text-lg font-semibold">Signal lamp</h2>
            <p role="status" className="mt-1 text-slate-200">{lit ? "On" : "Off"}</p>
          </div>
          <SignalLamp lit={lit} />
        </div>
        <Button type="button" className="mt-6 min-h-11 bg-white px-4 text-foreground hover:bg-slate-100 focus-visible:ring-white"
          onClick={() => setLit(value => !value)}>
          {lit ? "Turn lamp off" : "Turn lamp on"}
        </Button>
      </section>
    </main>
  )
}
