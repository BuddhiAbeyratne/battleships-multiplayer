import { useEffect, useState } from "react"
import { Button } from "../components/ui/button"
import { ChoiceSelect } from "../components/ui/choice-select"
import type { BoardSize } from "../fleet"
import type { RoomConnection } from "../hooks/use-room"
import { gridLabel, type Member, type TurnView } from "../room-types"
import { DamageCharts } from "./damage-charts"

function TurnClock({ deadline }: { deadline: number }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(tick)
  }, [])
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000))
  return (
    <span role="timer" aria-label="Turn time remaining" className="turn-clock">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </span>
  )
}

export function LiveTurn({
  turn,
  size,
  spyMode,
  me,
  busy,
  command,
}: {
  turn: TurnView
  size: BoardSize
  spyMode: boolean
  me: Member
  busy: boolean
  command: (action: string, data: object) => ReturnType<RoomConnection["change"]>
}) {
  const [selection, setSelection] = useState("")
  const [target, setTarget] = useState<number | null>(null)
  const choice = turn.choices?.find((c) => c.id === selection)
  const cell = choice?.targets && target !== null && choice.targets.includes(target) ? target : null
  const staged = turn.orders ?? []
  const stamp = { turn: turn.number, revision: turn.revision }
  return (
    <section className="live-turn" aria-label="Live match">
      <div className="turn-heading">
        <div>
          <h2>{turn.team}’s turn</h2>
          <p>
            Round {Math.ceil(turn.number / 2)} of {turn.roundLimit}
          </p>
        </div>
        {turn.deadline !== null && <TurnClock deadline={turn.deadline} />}
      </div>
      {turn.ownDepth && (
        <p>Your submarine · {turn.ownDepth === "dive" ? "Dive depth" : "Periscope depth"}</p>
      )}
      {turn.lastTurn && <p role="status">{turn.lastTurn}</p>}
      {me.team === turn.team && (
        <section className="turn-plan">
          <h3>Crew orders · {staged.length} / 4</h3>
          {staged.length > 0 && (
            <ol>
              {staged.map(({ id, label }) => (
                <li key={id}>{label}</li>
              ))}
            </ol>
          )}
          {!!turn.choices?.length && (
            <div className="turn-controls">
              <ChoiceSelect
                label="Station order"
                value={choice?.id ?? null}
                placeholder="Choose an order"
                disabled={busy}
                options={turn.choices.map((c) => ({ value: c.id, label: c.label }))}
                onChange={(id) => {
                  setSelection(id)
                  setTarget(null)
                }}
              />
              {choice?.targets && (
                <ChoiceSelect
                  label={
                    choice.id.startsWith("missiles-") || choice.id.startsWith("sonar-")
                      ? "Top-left target square"
                      : choice.id.startsWith("move-")
                        ? "Destination"
                        : "Target square"
                  }
                  value={cell}
                  disabled={busy}
                  placeholder="Choose a square"
                  options={choice.targets.map((value) => ({
                    value,
                    label: gridLabel(value, size),
                  }))}
                  onChange={setTarget}
                />
              )}
              <Button
                variant="outline"
                disabled={busy || !choice || (!!choice.targets && cell === null)}
                onClick={() => command("stage", { ...stamp, choice: choice?.id, target: cell })}
              >
                Add order
              </Button>
              {turn.canSabotage && (
                <Button
                  variant="ghost"
                  disabled={busy || !choice || (!!choice.targets && cell === null)}
                  onClick={() =>
                    command("stage", { ...stamp, choice: choice?.id, target: cell, sabotage: true })
                  }
                >
                  Add with sabotage
                </Button>
              )}
            </div>
          )}
          {me.captain ? (
            <div className="turn-buttons">
              <Button disabled={busy} onClick={() => command("submit", stamp)}>
                {staged.length ? "Submit turn" : "Pass turn"}
              </Button>
              {staged.length > 0 && (
                <Button variant="ghost" disabled={busy} onClick={() => command("undo", stamp)}>
                  Undo last order
                </Button>
              )}
            </div>
          ) : (
            <p>Your captain submits the crew’s orders.</p>
          )}
        </section>
      )}
      {turn.sonar && <p>Sonar reading · {turn.sonar}</p>}
      {turn.spectatorSonar?.map(({ team, reading, lastKnown }) => (
        <p key={team}>
          <strong>{team} sonar</strong> · {lastKnown ? "Last known" : "Current"} · {reading}
        </p>
      ))}
      <DamageCharts
        size={size}
        charts={turn.charts}
        sabotagePossible={spyMode && turn.number > 3}
        sonar={
          me.team && turn.surfaceTracks ? { team: me.team, tracks: turn.surfaceTracks } : undefined
        }
      />
    </section>
  )
}
