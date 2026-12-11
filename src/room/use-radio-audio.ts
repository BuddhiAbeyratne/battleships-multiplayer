import { useEffect, useRef, useState } from "react"
import { getContext, Player, start, ToneAudioBuffer } from "tone"
import { useAudioPreferences } from "../audio-preferences"
import type { playbackTimeline, RadioBeat } from "../radio-playback"

type Timeline = ReturnType<typeof playbackTimeline>

type Buffers = Map<string, Promise<AudioBuffer>>
function clipUrl(file: string) {
  if (file.endsWith(".wav")) {
    const name = file.slice(0, -".wav".length)
    return new URL(`../../assets/audio/${name}.wav`, import.meta.url).href
  }
  if (file === "grey-water-march.mp3")
    return new URL("../../assets/audio/grey-water-march.mp3", import.meta.url).href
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

  update(timeline: Timeline, voice: boolean, onError: () => void) {
    const now = Date.now()
    for (const entry of timeline) {
      if (entry.end <= now) continue
      for (const [i, beat] of entry.beats.entries()) {
        const until = beat.audioEnd ?? entry.beats[i + 1]?.start ?? entry.end
        if (
          !beat.audio ||
          beat.audio.startsWith("comms/") !== voice ||
          until <= now ||
          this.scheduled.has(beat.start)
        )
          continue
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

function useRadioChannel(
  buffers: Buffers,
  timeline: Timeline,
  enabled: boolean,
  voice: boolean,
  fail: (failed: boolean) => void,
) {
  const session = useRef<RadioAudio | null>(null)
  const firstTurn = timeline[0]?.turn
  useEffect(() => {
    if (!enabled || firstTurn === undefined) return
    const audio = new RadioAudio(buffers)
    session.current = audio
    return () => {
      session.current = null
      audio.dispose()
    }
  }, [enabled, buffers, firstTurn])
  useEffect(() => {
    if (enabled) session.current?.update(timeline, voice, () => fail(true))
  }, [enabled, timeline, voice, fail])
}

function useMarch(buffers: Buffers, enabled: boolean, fail: (failed: boolean) => void) {
  useEffect(() => {
    if (!enabled) return
    let disposed = false
    let player: Player | undefined
    void decode(buffers, "grey-water-march.mp3")
      .then((buffer) => {
        if (disposed) return
        player = new Player({ url: buffer, loop: true, volume: -16, fadeIn: 0.2 }).toDestination()
        player.start()
      })
      .catch(() => {
        if (!disposed) fail(true)
      })
    return () => {
      disposed = true
      player?.dispose()
    }
  }, [buffers, enabled, fail])
}

export function useRadioAudio(
  timeline: Timeline,
  audible: boolean,
  preload: string[],
  playing: boolean,
) {
  const [buffers] = useState<Buffers>(() => new Map())
  const { muted, voice, effects, music } = useAudioPreferences()
  const [running, setRunning] = useState(false)
  const [voiceFailed, setVoiceFailed] = useState(false)
  const [effectsFailed, setEffectsFailed] = useState(false)
  const [musicFailed, setMusicFailed] = useState(false)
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
  const enabled = audible && !muted.on && running
  useRadioChannel(buffers, timeline, enabled && voice.on && !voiceFailed, true, setVoiceFailed)
  useRadioChannel(
    buffers,
    timeline,
    enabled && effects.on && !effectsFailed,
    false,
    setEffectsFailed,
  )
  useMarch(buffers, enabled && music.on && playing && !musicFailed, setMusicFailed)
  const warmVoices = audible && !muted.on && voice.on
  const warmEffects = audible && !muted.on && effects.on
  useEffect(() => {
    if (!warmVoices && !warmEffects) return
    let cancelled = false
    let index = 0
    async function warm() {
      while (!cancelled && index < preload.length) {
        const file = preload[index++]
        if (!(file.startsWith("comms/") ? warmVoices : warmEffects)) continue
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
  }, [warmVoices, warmEffects, buffers, preload])
  const retry =
    (voice.on && voiceFailed) ||
    (effects.on && effectsFailed) ||
    (playing && music.on && musicFailed)
  async function toggle() {
    if (enabled && !retry) {
      muted.set(true)
      return
    }
    try {
      await start()
      setRunning(getContext().state === "running")
      setVoiceFailed(false)
      setEffectsFailed(false)
      setMusicFailed(false)
      muted.set(false)
    } catch {
      setVoiceFailed(true)
      setEffectsFailed(true)
      setMusicFailed(true)
    }
  }
  return {
    toggle,
    label: retry ? "Retry audio" : enabled ? "Mute all sound" : "Enable audio",
  }
}
