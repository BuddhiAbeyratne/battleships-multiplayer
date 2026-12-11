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
  hit: ["Direct hit.", "Hit confirmed.", "Impact on target."],
  sunk: ["Target sunk.", "Vessel going down.", "Sinking confirmed."],
  sonarContact: ["Sonar contact.", "Positive return.", "Contact confirmed."],
  sonarNoise: ["Transient detected.", "Sound contact.", "Noise on the hydrophones."],
} as const

export const exchanges = {
  loadTorpedoes: ["tubesReady", "Weapons", "Load torpedoes", "torpedoes"],
  loadMissile: ["missileReady", "Weapons", "Load missile", "missiles"],
  loadPinger: ["sonarReady", "Sonar", "Load pinger", "sonar"],
  torpedoOne: ["tubesReady", "Weapons", "Fire tube one", "torpedoes"],
  torpedoTwo: ["tubesReady", "Weapons", "Fire tube two", "torpedoes"],
  missile: ["missileReady", "Weapons", "Fire missile", "missiles"],
  ping: ["sonarReady", "Sonar", "Release pinger", "sonar"],
  moveSub: ["helmReady", "Pilot", "Move submarine", "pilot"],
  moveConvoy: ["convoyReady", "Signal deck", "Move convoy", "convoy"],
  dive: ["helmReady", "Pilot", "Dive", "pilot"],
  rise: ["helmReady", "Pilot", "Return to periscope depth", "pilot"],
} as const
export type CommsAction = keyof typeof exchanges
export const voices = ["leo", "eve", "rex", "ara"] as const
export type Voice = (typeof voices)[number]
export type Phrase = keyof typeof phrases
export function clipName(phrase: Phrase, variant: number, voice: Voice) {
  return "radio-" + phrase + "-" + (variant + 1) + "-" + voice + ".mp3"
}

export type RadioCast = Record<"captain" | "pilot" | "sonar" | "torpedoes" | "missiles", Voice> & {
  // Executions recorded before convoy had its own cast entry used the pilot.
  convoy?: Voice
}

export function assignPlayerVoices(
  code: string,
  members: Member[],
  previous?: Partial<Record<Team, RadioCast>>,
): Record<string, Voice> {
  const assigned: Record<string, Voice> = {}
  const seed = [...code].reduce((n, c) => n + c.charCodeAt(0), 0)
  for (const team of ["HMS", "KMS"] as const) {
    const crew = members.filter((member) => member.team === team)
    for (const [index, member] of crew.entries()) {
      // A promoted captain retains their station, which identifies their original voice.
      const role = member.station === "weapons" ? "torpedoes" : (member.station ?? "captain")
      assigned[member.id] =
        previous?.[team]?.[role] ??
        voices[(seed + (team === "HMS" ? 0 : 2) + index) % voices.length]
    }
  }
  return assigned
}

export function castCrew(
  members: Member[],
  team: Team,
  assigned: Record<string, Voice>,
): RadioCast {
  const crew = members.filter((member) => member.team === team)
  const captain = crew.find((member) => member.captain)
  if (!captain) throw new Error("A radio cast needs a captain.")
  const command = assigned[captain.id]
  const cast = {
    captain: command,
    convoy: command,
    pilot: command,
    sonar: command,
    torpedoes: command,
    missiles: command,
  }
  for (const member of crew) {
    if (member.station === "weapons") {
      cast.torpedoes = cast.missiles = assigned[member.id]
    } else if (member.station) {
      cast[member.station] = assigned[member.id]
    }
  }
  return cast
}
