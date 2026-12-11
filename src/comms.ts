import type { Member, Team } from "./room-types.ts"
// The same script drives the captions and the pre-recorded Grok clips.
export const phrases = {
  tubesReady: [
    "Weapons, ready torpedoes.",
    "Torpedo room, stand by.",
    "Weapons, report tube status.",
  ],
  missileReady: [
    "Missile room, stand by.",
    "Weapons, ready the missile station.",
    "Missile station, report.",
  ],
  sonarReady: ["Sonar, stand by.", "Sonar, readiness check.", "Sonar, report status."],
  helmReady: ["Helm, stand by.", "Pilot, take the controls.", "Helm, ready on my mark."],
  convoyReady: ["Convoy control, come in.", "Signal deck, stand by.", "Bridge to convoy control."],
  aye: ["Roger.", "Standing by.", "Station ready."],
  loadTorpedoes: [
    "Load the torpedo tubes.",
    "Bring the empty tubes to ready.",
    "Torpedo room, load.",
  ],
  loadMissile: [
    "Load the missile tube.",
    "Bring the missile launcher to ready.",
    "Missile room, load.",
  ],
  loadPinger: ["Load the pinger.", "Seat a pinger in the tube.", "Sonar, load the pinger tube."],
  torpedoOne: ["Fire torpedo one.", "Tube one, fire.", "Launch from tube one."],
  torpedoTwo: ["Fire torpedo two.", "Tube two, fire.", "Launch from tube two."],
  missile: ["Fire the missile.", "Missile away on my mark. Mark.", "Launch the missile."],
  ping: ["Release the pinger.", "Send the pinger away.", "Sonar, launch your pinger."],
  moveSub: ["Helm, execute the move.", "Make the plotted move.", "Proceed on the new course."],
  moveConvoy: ["Signal the course change.", "Convoy, make your move.", "Transmit the new heading."],
  dive: ["Take us down.", "Helm, dive.", "Bring her to dive depth."],
  rise: ["Bring us to periscope depth.", "Helm, take her up.", "Return to periscope depth."],
} as const

export const exchanges = {
  loadTorpedoes: ["tubesReady", "Weapons", "Load torpedoes"],
  loadMissile: ["missileReady", "Weapons", "Load missile"],
  loadPinger: ["sonarReady", "Sonar", "Load pinger"],
  torpedoOne: ["tubesReady", "Weapons", "Fire tube one"],
  torpedoTwo: ["tubesReady", "Weapons", "Fire tube two"],
  missile: ["missileReady", "Weapons", "Fire missile"],
  ping: ["sonarReady", "Sonar", "Release pinger"],
  moveSub: ["helmReady", "Pilot", "Move submarine"],
  moveConvoy: ["convoyReady", "Signal deck", "Move convoy"],
  dive: ["helmReady", "Pilot", "Dive"],
  rise: ["helmReady", "Pilot", "Return to periscope depth"],
} as const
export type CommsAction = keyof typeof exchanges
export const voices = ["leo", "eve", "rex", "ara"] as const
export type Voice = (typeof voices)[number]
export type Phrase = keyof typeof phrases
export function clipName(phrase: Phrase, variant: number, voice: Voice) {
  return "radio-" + phrase + "-" + (variant + 1) + "-" + voice + ".mp3"
}

export type RadioCast = Record<"captain" | "pilot" | "sonar" | "torpedoes" | "missiles", Voice>

export function castCrew(code: string, members: Member[], team: Team): RadioCast {
  const crew = members.filter((m) => m.team === team)
  const seed = [...code].reduce((n, c) => n + c.charCodeAt(0), team === "HMS" ? 0 : 2)
  const cast = {} as RadioCast
  for (const station of ["captain", "pilot", "sonar", "torpedoes", "missiles"] as const) {
    const i = crew.findIndex((m) =>
      station === "captain"
        ? m.captain
        : m.station === station ||
          (m.station === "weapons" && (station === "torpedoes" || station === "missiles")),
    )
    cast[station] = voices[(seed + Math.max(0, i)) % voices.length]
  }
  return cast
}
