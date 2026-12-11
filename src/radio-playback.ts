import {
  assignPlayerVoices,
  type CommsAction,
  castCrew,
  clipName,
  exchanges,
  type Phrase,
  phrases,
  type Voice,
} from "./comms.ts"
import durations from "./comms-durations.json" with { type: "json" }
import type { Execution, Member, PlayMode } from "./room-types.ts"

export function hearsComms(mode: PlayMode, kind: Member["kind"]) {
  return mode === "remote" || kind === "gm"
}
export function lobbyAudioFiles(code: string, members: Member[]) {
  const files = new Set([
    "tube-load.wav",
    "torpedo-fire.wav",
    "wrench.wav",
    "battle-impact.wav",
    "battle-sinking.wav",
  ])
  const assigned = assignPlayerVoices(code, members)
  for (const team of ["HMS", "KMS"] as const) {
    if (!members.some((m) => m.team === team && m.captain)) continue
    const cast = castCrew(members, team, assigned)
    const opening = team === "HMS" ? 1 : 2
    for (const phrase of [
      "tubesReady",
      "missileReady",
      "sonarReady",
      "helmReady",
      "convoyReady",
    ] as const) {
      files.add("comms/" + clipName(phrase, opening, cast.captain))
    }
    for (const voice of Object.values(cast))
      files.add("comms/" + clipName("aye", (opening + 1) % 3, voice))
    for (const phrase of [
      "loadTorpedoes",
      "loadMissile",
      "loadPinger",
      "moveSub",
      "moveConvoy",
      "dive",
    ] as const) {
      files.add("comms/" + clipName(phrase, (opening + 2) % 3, cast.captain))
    }
  }
  return [...files]
}

export interface RadioBeat {
  start: number
  speaker: string
  text: string
  audio?: string
  audioEnd?: number
  action?: CommsAction
  order?: number
  execute?: boolean
}
export function playbackTimeline(executions: Execution[], skippedThrough = 0) {
  let end = 0
  const queued = executions.filter((execution) => execution.turn > skippedThrough)
  return queued.map((execution) => {
    const start = Math.max(end, execution.at + 350)
    end = start
    const beats: RadioBeat[] = []
    let equipmentEnd = start
    // Seed the pauses from the recorded turn so reconnecting listeners hear the same timing.
    let pauseSeed = execution.at + execution.turn
    function add(beat: Omit<RadioBeat, "start">, duration: number) {
      beats.push({ ...beat, start: end })
      end += duration
    }
    const { cast } = execution
    function say(
      phrase: Phrase,
      voice: Voice,
      speaker: string,
      take: number,
      cue: Pick<RadioBeat, "action" | "order" | "execute"> = {},
      gap = 115,
    ) {
      if (beats.length > 0) {
        pauseSeed = (Math.imul(pauseSeed, 1664525) + 1013904223) >>> 0
        const opensOrder = cue.action && phrase === exchanges[cue.action][0]
        end += (opensOrder ? 325 : 125) + (pauseSeed % 281)
      }
      const variant = (execution.turn + take + (execution.team === "HMS" ? 0 : 1)) % 3
      const clip = clipName(phrase, variant, voice)
      add(
        { ...cue, speaker, text: phrases[phrase][variant], audio: "comms/" + clip },
        durations[clip as keyof typeof durations] + gap,
      )
    }
    for (const [i, report] of (execution.sonarReports ?? []).entries())
      say(report, cast.sonar, "Sonar", i)
    for (const [order, action] of execution.actions.entries()) {
      const firing = action === "torpedoOne" || action === "torpedoTwo"
      const [ready, station, , replyRole] = exchanges[action]
      const stationVoice = cast[replyRole] ?? cast.pilot
      const cue = { action, order }
      const take = order * 2
      say(ready, cast.captain, "Captain", take, cue)
      say("aye", stationVoice, station, take + 1, cue)
      say(action, cast.captain, "Captain", take + 2, { ...cue, execute: true }, firing ? 0 : 115)
      if (firing || action.startsWith("load")) {
        // Let the equipment tail run under the next call without delaying the crew's speech.
        equipmentEnd = end + (firing ? 820 : 1400)
        add(
          {
            speaker: "Equipment",
            text: firing
              ? action === "torpedoOne"
                ? "Tube one away."
                : "Tube two away."
              : "Tube latch engaged.",
            audio: firing ? "torpedo-fire.wav" : "tube-load.wav",
            audioEnd: equipmentEnd,
            action,
            order,
            execute: true,
          },
          firing ? 115 : 1030,
        )
      }
      const impact = execution.impacts?.[order]
      if (impact) {
        end = Math.max(end, equipmentEnd)
        equipmentEnd = end + 950
        add(
          {
            ...cue,
            speaker: "Hydrophone",
            text: "Underwater explosion.",
            audio: "battle-impact.wav",
            audioEnd: equipmentEnd,
          },
          280,
        )
        say("hit", stationVoice, station, take, cue)
        if (impact === "sunk") {
          equipmentEnd = end + 1850
          add(
            {
              ...cue,
              speaker: "Hydrophone",
              text: "Hull breaking up.",
              audio: "battle-sinking.wav",
              audioEnd: equipmentEnd,
            },
            550,
          )
          say("sunk", stationVoice, station, take + 1, cue)
        }
      }
    }
    // Use the watch log's hold time for the last effect so queued crews stay on cadence.
    const remainingTail = Math.max(0, equipmentEnd - end)
    end += remainingTail
    if (execution.clanks)
      add({ speaker: "Hydrophone", text: "Metallic clank.", audio: "wrench.wav" }, 1310)
    add({ speaker: "Watch log", text: execution.summary }, Math.max(0, 1300 - remainingTail))
    return {
      turn: execution.turn,
      team: execution.team,
      start,
      end,
      beats,
      actions: execution.actions,
    }
  })
}
