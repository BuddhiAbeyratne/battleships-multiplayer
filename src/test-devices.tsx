import { Link } from "@tanstack/react-router"
import { useState } from "react"
import icon from "../assets/icon.svg"
import { FullscreenButton } from "./components/fullscreen-button"
import { Button } from "./components/ui/button"
import { Label } from "./components/ui/label"
import { RadioGroup, RadioGroupItem } from "./components/ui/radio-group"
import { useStoredValue, writeDeviceValue } from "./device-storage"
import { useDocumentTitle } from "./hooks/use-document-title"
import { LampTest } from "./station"
import { TestingPanel } from "./testing-panel"

type PlayMode = "local" | "remote"

const modeKey = "battleships.game-master.play-mode"

export function TestDevices() {
  const [lit, setLit] = useState(false)
  const storedMode = useStoredValue(modeKey)
  const [visitMode, setVisitMode] = useState<PlayMode | null>(null)
  const mode = visitMode ?? (storedMode === "remote" ? "remote" : "local")
  const [saveMessage, setSaveMessage] = useState("")
  const [testMessage, setTestMessage] = useState("")

  useDocumentTitle("Test devices · BattleShips")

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
    <main className="station-page mx-auto w-full max-w-xl px-6 py-12 sm:py-20">
      <header className="mb-10 flex items-center gap-3 border-b border-border pb-5">
        <img src={icon} alt="" width="32" height="32" />
        <span className="font-semibold">BattleShips</span>
        <Link to="/" className="ml-auto text-sm text-primary underline">
          Back to room
        </Link>
        <FullscreenButton />
      </header>

      <h1 className="text-4xl font-semibold tracking-tight">Test devices</h1>
      <LampTest lit={lit} onToggle={() => setLit((value) => !value)} />
      <TestingPanel />
      <fieldset className="mt-8">
        <legend id="play-mode-label" className="mb-3 font-semibold">
          Preview the turn cue
        </legend>
        <RadioGroup<PlayMode>
          aria-labelledby="play-mode-label"
          className="grid gap-3 sm:grid-cols-2"
          value={mode}
          onValueChange={(next) => {
            if (next) selectMode(next)
          }}
        >
          {(["local", "remote"] as const).map((option) => (
            <Label
              key={option}
              htmlFor={`play-${option}`}
              className="text-left flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-card p-4 has-aria-checked:border-primary has-aria-checked:bg-secondary"
            >
              <RadioGroupItem id={`play-${option}`} value={option} />
              <span>
                <strong className="block">{option === "local" ? "Local" : "Remote"}</strong>
                <span className="text-sm">
                  {option === "local" ? "Around one table" : "In separate locations"}
                </span>
              </span>
            </Label>
          ))}
        </RadioGroup>
        <p role="status" className="mt-2 text-sm">
          {saveMessage}
        </p>
      </fieldset>

      <section aria-labelledby="cue-title" className="mt-8 border-t border-border pt-5">
        <h2 id="cue-title" className="text-lg font-semibold">
          Turn execution cue
        </h2>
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
