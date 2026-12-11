import { type ReactNode, useEffect, useMemo, useRef, useState } from "react"
import { Button } from "../components/ui/button"
import { playbackTimeline } from "../radio-playback"
import type { CrewSize, Execution, Team } from "../room-types"

import { SpectatorRadio } from "./spectator-radio"
import { useRadioAudio } from "./use-radio-audio"

export function ExecutionPanel({
  history,
  audible,
  preload,
  playing,
  children,
  spectator,
}: {
  children?: ReactNode
  history: Execution[]
  audible: boolean
  playing: boolean
  spectator?: { size: CrewSize; team?: Team }
  preload: string[]
}) {
  const [skippedThrough, setSkippedThrough] = useState(0)
  const timeline = useMemo(
    () => playbackTimeline(history, skippedThrough),
    [history, skippedThrough],
  )
  const skipped = useMemo(
    () => (timeline.length ? undefined : playbackTimeline(history.slice(-1))[0]),
    [timeline, history],
  )
  const [now, setNow] = useState(Date.now)
  const audio = useRadioAudio(timeline, audible, preload, playing)
  const log = useRef<HTMLOListElement>(null)
  const entry = timeline.find((e) => now < e.end) ?? timeline.at(-1) ?? skipped
  const ownDepthChange = history.find((execution) => execution.turn === entry?.turn)?.ownDepthChange
  const live = entry && entry.turn > skippedThrough && now < entry.end
  const beats = (live ? entry.beats.filter((b) => b.start <= now) : entry?.beats) ?? []
  const current = beats.at(-1)
  const timestamp = current?.start
  const next = live ? (entry.beats.find((b) => b.start > now)?.start ?? entry.end) : null
  useEffect(() => {
    const sync = () => setNow(Date.now())
    const timer =
      next == null ? undefined : window.setTimeout(sync, Math.max(0, next - Date.now()) + 5)
    document.addEventListener("visibilitychange", sync)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener("visibilitychange", sync)
    }
  }, [next])
  useEffect(() => {
    if (timestamp !== undefined && log.current) log.current.scrollTop = log.current.scrollHeight
  }, [timestamp])
  const playback = (
    <section
      className={spectator ? "spectator-actions" : "execution-panel"}
      aria-labelledby="actions-heading"
    >
      <header className="watch-heading">
        <h2 id="actions-heading">
          Actions{" "}
          {spectator && <small>{(live ? entry.team : spectator.team) ?? entry?.team}</small>}
        </h2>
        {live && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSkippedThrough(history.at(-1)?.turn ?? 0)}
          >
            Skip playback
          </Button>
        )}
        {audible && (
          <Button variant="outline" size="sm" onClick={audio.toggle}>
            {audio.label}
          </Button>
        )}
      </header>
      {spectator ? (
        <SpectatorRadio size={spectator.size} beat={live ? current : undefined} />
      ) : entry ? (
        <div className="radio-log">
          <h3>
            {entry.team} · Turn {entry.turn}
          </h3>
          {ownDepthChange && (
            <p>
              Your submarine {ownDepthChange === "dive" ? "dived" : "returned to periscope depth"}.
            </p>
          )}
          <ol ref={log} role="log" aria-label="Submarine voice comms">
            {beats.map((beat) => (
              <li key={beat.start} data-speaker={beat.speaker}>
                <small>{beat.speaker}</small>
                <span>{beat.text}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <p>Standing by for the first turn.</p>
      )}
    </section>
  )
  return (
    <>
      {children}
      {(!children || entry) && playback}
    </>
  )
}
