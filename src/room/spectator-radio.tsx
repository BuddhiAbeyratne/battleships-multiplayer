import type { CSSProperties } from "react"
import { exchanges } from "../comms"
import type { RadioBeat } from "../radio-playback"
import { type CrewSize, type StationId, stationNames, stationsFor } from "../room-types"

type Role = "captain" | StationId

function speakingRole(beat: RadioBeat | undefined, size: CrewSize): Role | undefined {
  if (!beat) return
  if (beat.speaker === "Captain") return "captain"
  if (beat.speaker === "Sonar") return "sonar"
  if (!beat.action || beat.speaker === "Hydrophone") return
  const station = exchanges[beat.action][3]
  if (station === "convoy") return "captain"
  if (size < 5 && (station === "torpedoes" || station === "missiles")) return "weapons"
  return station
}

export function SpectatorRadio({ size, beat }: { size: CrewSize; beat?: RadioBeat }) {
  const roles: Role[] = ["captain", ...stationsFor(size)]
  const active = speakingRole(beat, size)
  const anchor = active ? ((roles.indexOf(active) + 0.5) / roles.length) * 100 : 50
  return (
    <div
      className="spectator-radio"
      style={{ "--speaker-position": anchor + "%" } as CSSProperties}
    >
      <ul aria-label="Crew stations">
        {roles.map((role) => (
          <li key={role} data-speaking={role === active || undefined}>
            <img src={`${import.meta.env.BASE_URL}crew/${role}.png`} alt="" />
            {role === "captain" ? "Captain" : stationNames[role]}
          </li>
        ))}
      </ul>
      <p role="status" aria-atomic="true" className="radio-bubble">
        {beat ? (
          <>
            <strong>{beat.speaker}</strong> {beat.text}
          </>
        ) : (
          "Radio standing by"
        )}
      </p>
    </div>
  )
}
