import { useEffect, useRef, useState } from "react"
import { getContext, Player, start, ToneAudioBuffer } from "tone"
import type { playbackTimeline, RadioBeat } from "../radio-playback"

type Timeline = ReturnType<typeof playbackTimeline>

type Buffers = Map<string, Promise<AudioBuffer>>
function clipUrl(file: string) {
  if (file === "wrench.wav") return new URL("../../assets/audio/wrench.wav", import.meta.url).href
  if (file === "tube-load.wav")
    return new URL("../../assets/audio/tube-load.wav", import.meta.url).href
  if (file === "torpedo-fire.wav")
    return new URL("../../assets/audio/torpedo-fire.wav", import.meta.url).href
  const name = file.slice("comms/".length, -".mp3".length)
  return new URL(`../../assets/audio/comms/${name}.mp3`, import.meta.url).href
}
function decode(buffers: Buffers, file: string) {
  const cached = buffers.get(file)
  if (cached) return cached
  const loading = ToneAudioBuffer.load(clipUrl(file)).catch((error) => {
    buffers.delete(file)
    throw error
  })
  buffers.set(file, loading)
  return loading
}
class RadioAudio {
  private buffers: Buffers
  constructor(buffers: Buffers) {
    this.buffers = buffers
  }
  private scheduled = new Set<number>()
  private players = new Set<Player>()
  private closed = false

  update(timeline: Timeline, onError: () => void) {
    const now = Date.now()
    for (const entry of timeline) {
      if (entry.end <= now) continue
      for (const [i, beat] of entry.beats.entries()) {
        const until = beat.audioEnd ?? entry.beats[i + 1]?.start ?? entry.end
        if (!beat.audio || until <= now || this.scheduled.has(beat.start)) continue
        this.scheduled.add(beat.start)
        void this.schedule(beat, beat.audio, until).catch(() => {
          if (!this.closed) onError()
        })
      }
    }
  }

  private async schedule(beat: RadioBeat, file: string, until: number) {
    const buffer = await decode(this.buffers, file)
    const wall = Date.now()
    if (this.closed || wall >= until || getContext().state !== "running") return
    const delay = (beat.start - wall) / 1000
    const offset = Math.max(0, -delay)
    if (offset >= buffer.duration) return
    const player = new Player(buffer).toDestination()
    this.players.add(player)
    player.onstop = () =>
      queueMicrotask(() => {
        if (this.players.delete(player)) player.dispose()
      })
    player.start(getContext().immediate() + Math.max(0, delay), offset)
  }

  dispose() {
    this.closed = true
    for (const player of this.players) player.dispose()
    this.players.clear()
  }
}

export function useRadioAudio(timeline: Timeline, audible: boolean, preload: string[]) {
  const [buffers] = useState<Buffers>(() => new Map())
  const [wanted, setWanted] = useState(true)
  const [running, setRunning] = useState(false)
  const [failed, setFailed] = useState(false)
  const session = useRef<RadioAudio | null>(null)
  useEffect(() => {
    if (!audible) return
    const context = getContext()
    const sync = () => setRunning(context.state === "running")
    sync()
    context.on("statechange", sync)
    return () => {
      context.off("statechange", sync)
    }
  }, [audible])
  const enabled = audible && wanted && running && !failed
  useEffect(() => {
    if (!enabled) return
    const audio = new RadioAudio(buffers)
    session.current = audio
    return () => {
      session.current = null
      audio.dispose()
    }
  }, [enabled, buffers])
  useEffect(() => {
    if (enabled) session.current?.update(timeline, () => setFailed(true))
  }, [enabled, timeline])
  useEffect(() => {
    if (!audible || !wanted) return
    let cancelled = false
    let index = 0
    async function warm() {
      while (!cancelled && index < preload.length) {
        const file = preload[index++]
        try {
          await decode(buffers, file)
        } catch {
          /* A live cue retries a failed preload. */
        }
      }
    }
    void warm()
    void warm()
    return () => {
      cancelled = true
    }
  }, [audible, wanted, buffers, preload])
  async function toggle() {
    if (enabled) {
      setWanted(false)
      return
    }
    try {
      await start()
      setRunning(getContext().state === "running")
      setFailed(false)
      setWanted(true)
    } catch {
      setFailed(true)
    }
  }
  return {
    toggle,
    label: enabled ? "Mute comms" : failed ? "Retry comms audio" : "Enable comms audio",
  }
}
