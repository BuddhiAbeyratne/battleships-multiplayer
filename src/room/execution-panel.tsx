import { type ReactNode, useEffect, useMemo, useRef, useState } from "react"
import convoy from "../../assets/sprites/freighter.png"
import missile from "../../assets/sprites/missile.png"
import pinger from "../../assets/sprites/pinger.png"
import submarine from "../../assets/sprites/submarine.png"
import torpedo from "../../assets/sprites/torpedo.png"
import { type CommsAction, exchanges } from "../comms"
import { Button } from "../components/ui/button"
import { playbackTimeline } from "../radio-playback"
import type { Execution } from "../room-types"

import { useRadioAudio } from "./use-radio-audio"

function sprite(action: CommsAction | undefined) {
  if (action === "moveConvoy") return convoy
  if (action === "torpedoOne" || action === "torpedoTwo" || action === "loadTorpedoes")
    return torpedo
  if (action === "missile" || action === "loadMissile") return missile
  if (action === "ping" || action === "loadPinger") return pinger
  return submarine
}

export function ExecutionPanel({
  history,
  audible,
  preload,
  playing,
  children,
}: {
  children?: ReactNode
  history: Execution[]
  audible: boolean
  playing: boolean
  preload: string[]
}) {
  const timeline = useMemo(() => playbackTimeline(history), [history])
  const [now, setNow] = useState(Date.now)
  const audio = useRadioAudio(timeline, audible, preload, playing)
  const log = useRef<HTMLOListElement>(null)
  const entry = timeline.find((e) => now < e.end) ?? timeline.at(-1)
  const ownDepthChange = history.find((execution) => execution.turn === entry?.turn)?.ownDepthChange
  const live = entry && now < entry.end
  const beats = entry?.beats.filter((b) => b.start <= now) ?? []
  const current = beats.at(-1)
  const timestamp = current?.start
  const next = entry?.beats.find((b) => b.start > now)?.start ?? (live ? entry.end : null)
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
    <section className="execution-panel" aria-label="Turn playback">
      <header className="watch-heading">
        <h2>{entry ? "Action playback" : "Submarine comms"}</h2>
        {audible && (
          <Button variant="outline" size="sm" onClick={audio.toggle}>
            {audio.label}
          </Button>
        )}
      </header>
      {entry ? (
        <div className="execution-columns">
          <div className="execution-plot">
            <div className="execution-title">
              <strong>{entry.team}</strong>
              <span>Turn {entry.turn}</span>
            </div>
            <div
              className="execution-stage"
              aria-hidden="true"
              data-active={Boolean(live && current?.execute)}
              data-action={current?.action}
              key={current?.start ?? entry.turn}
            >
              <img src={sprite(current?.action)} alt="" />
            </div>
            <ol className="execution-orders">
              {entry.actions.map((action, i) => (
                <li
                  key={entry.beats.find((b) => b.order === i)?.start}
                  aria-current={live && current?.order === i ? "step" : undefined}
                >
                  <span>{i + 1}</span>
                  {exchanges[action][2]}
                </li>
              ))}
            </ol>
            {ownDepthChange && (
              <p>
                Your submarine {ownDepthChange === "dive" ? "dived" : "returned to periscope depth"}
                .
              </p>
            )}
            {entry.actions.length === 0 && !ownDepthChange && <p>No orders on shared radio</p>}
          </div>
          <div className="radio-log">
            <h3>Voice comms</h3>
            <ol ref={log} role="log" aria-label="Submarine voice comms">
              {beats.map((beat) => (
                <li key={beat.start} data-speaker={beat.speaker}>
                  <small>{beat.speaker}</small>
                  <span>{beat.text}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      ) : (
        <p>Standing by for the first turn.</p>
      )}
    </section>
  )
  if (!children || live) return playback
  return (
    <>
      {children}
      {entry && playback}
    </>
  )
}
