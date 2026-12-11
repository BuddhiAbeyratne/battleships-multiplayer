import { Link } from "@tanstack/react-router"
import { useEffect, useState } from "react"
import icon from "../assets/icon.svg"
import { Button } from "./components/ui/button"
import { useStoredValue, writeDeviceValue } from "./device-storage"
import { TestingPanel } from "./testing-panel"

type PlayMode = "local" | "remote"

const modeKey = "battleships.game-master.play-mode"

export function GameMaster() {
  const storedMode = useStoredValue(modeKey)
  const [visitMode, setVisitMode] = useState<PlayMode | null>(null)
  const mode = visitMode ?? (storedMode === "remote" ? "remote" : "local")
  const [saveMessage, setSaveMessage] = useState("")
  const [testMessage, setTestMessage] = useState("")

  useEffect(() => {
    const previous = document.title
    document.title = "Game Master · BattleShips"
    return () => {
      document.title = previous
    }
  }, [])

  function selectMode(next: PlayMode) {
    setTestMessage("")
    try {
      writeDeviceValue(modeKey, next)
      setVisitMode(null)
      setSaveMessage("Saved on this device.")
    } catch {
      setVisitMode(next)
      setSaveMessage("Selected for this visit. Device storage is unavailable.")
    }
  }

  function testVibration() {
    const requested = navigator.vibrate?.(180)
    setTestMessage(
      requested
        ? "Phones up · vibration requested on this device."
        : "Phones up · vibration unavailable on this device.",
    )
  }

  return (
    <main className="mx-auto w-full max-w-xl px-6 py-12 sm:py-20">
      <header className="mb-10 flex items-center gap-3 border-b border-border pb-5">
        <img src={icon} alt="" width="32" height="32" />
        <span className="font-semibold">BattleShips</span>
        <Link to="/station" className="ml-auto text-sm text-primary underline">
          Crew station
        </Link>
      </header>

      <h1 className="text-4xl font-semibold tracking-tight">Game master</h1>
      <TestingPanel />
      <fieldset className="mt-8">
        <legend className="mb-3 font-semibold">Where are the crews playing?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {(["local", "remote"] as const).map((option) => (
            <label
              key={option}
              className="flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-card p-4 has-checked:border-primary has-checked:bg-secondary"
            >
              <input
                type="radio"
                name="play-mode"
                value={option}
                checked={mode === option}
                onChange={() => selectMode(option)}
                className="accent-primary"
              />
              <span>
                <strong className="block">{option === "local" ? "Local" : "Remote"}</strong>
                <span className="text-sm">
                  {option === "local" ? "Around one table" : "In separate locations"}
                </span>
              </span>
            </label>
          ))}
        </div>
        <p role="status" className="mt-2 text-sm">
          {saveMessage}
        </p>
      </fieldset>

      <section aria-labelledby="cue-title" className="mt-8 border-t border-border pt-5">
        <h2 id="cue-title" className="text-lg font-semibold">
          Turn execution cue
        </h2>
        <p className="mt-2">Both crews’ phones vibrate. Only the active captain’s phone chimes.</p>
        <p className="mt-2 text-muted-foreground">
          {mode === "local"
            ? "The shared display signals “Phones up” for everyone at the table."
            : "Each player sees “Phones up” on their own phone."}
        </p>
        <Button type="button" className="mt-4 min-h-11" onClick={testVibration}>
          Test this device’s vibration
        </Button>
        <p role="status" className="mt-2 text-sm">
          {testMessage}
        </p>
      </section>
    </main>
  )
}
