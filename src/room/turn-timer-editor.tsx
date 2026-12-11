import { useState } from "react"
import { Button } from "../components/ui/button"
import { Input } from "../components/ui/input"
import { Label } from "../components/ui/label"
import type { TurnView } from "../room-types"

export function TurnTimerEditor({
  turn,
  busy,
  save,
}: {
  turn: TurnView
  busy: boolean
  save: (seconds: number) => void
}) {
  const [seconds, setSeconds] = useState(String(turn.seconds))
  return (
    <details className="timer-editor">
      <summary>Adjust turn timer</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save(Number(seconds))
        }}
      >
        <Label htmlFor="adjust-timer">Seconds per turn</Label>
        <Input
          id="adjust-timer"
          type="number"
          min="0"
          max="3600"
          step="1"
          required
          value={seconds}
          onValueChange={setSeconds}
          aria-describedby="adjust-help"
        />
        <Button type="submit" variant="outline" disabled={busy || Number(seconds) === turn.seconds}>
          Apply timer
        </Button>
        <p id="adjust-help">
          Applies now and to future turns. Elapsed time counts. Set to 0 for untimed play.
        </p>
      </form>
    </details>
  )
}
