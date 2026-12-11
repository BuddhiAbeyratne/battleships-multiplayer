import { Toggle } from "@ui-sdk/react/toggle"
import { useState } from "react"
import missile from "../assets/sprites/missile.png"
import pinger from "../assets/sprites/pinger.png"
import submarine from "../assets/sprites/submarine.png"
import torpedo from "../assets/sprites/torpedo.png"
import { Button } from "./components/ui/button"
import { type CrewSize, type Member, type StationId, stationNames, stationsFor } from "./room-types"
import "./role-deck.css"

const dossiers = {
  pilot: {
    art: submarine,
    title: "Take the helm",
    info: "Choose the destination for a captain-requested move. Ask the captain to approve a dive or a return to periscope depth.",
  },
  sonar: {
    art: pinger,
    title: "Listen for contacts",
    info: "Monitor both crews’ turns for sound reports. Read the area and depth of each contact. Load and release pingers with captain approval.",
  },
  weapons: {
    art: torpedo,
    title: "Work both batteries",
    info: "Operate Torpedoes and Missiles. Set torpedo squares and depths, or aim a missile at a 2 × 2 area. Load and fire on the captain’s orders.",
  },
  torpedoes: {
    art: torpedo,
    title: "Direct the tubes",
    info: "Load both torpedo tubes with one order. Choose a square and depth for each authorized shot. A newly loaded torpedo can fire this turn.",
  },
  missiles: {
    art: missile,
    title: "Aim the launcher",
    info: "Choose a 2 × 2 area for an authorized missile. Each turn, load the tube or fire a missile loaded on a previous turn.",
  },
}

function RoleCard({
  id,
  owner,
  me,
  busy,
  claim,
}: {
  id: StationId
  owner?: Member
  me: Member
  busy: boolean
  claim: () => void
}) {
  const [flipped, setFlipped] = useState(false)
  const detail = dossiers[id],
    name = stationNames[id]
  const yours = owner?.id === me.id
  const descriptionId = "station-abilities-" + id
  return (
    <article className="role-card" data-station={id} data-selected={yours}>
      <Toggle
        className="card-flip"
        pressed={flipped}
        aria-label={"Read " + name + " abilities"}
        aria-describedby={flipped ? descriptionId : undefined}
        onPressedChange={setFlipped}
      >
        <span className="card-leaf">
          <span className="card-face card-front" aria-hidden={flipped}>
            <span className="card-art">
              <img src={detail.art} alt="" />
            </span>
            <strong>{name}</strong>
            <span className="card-tagline">{detail.title}</span>
            <span className="card-instruction">Flip for abilities ↻</span>
          </span>
          <span className="card-face card-back" aria-hidden={!flipped}>
            <strong>{name}</strong>
            <span className="card-description">{detail.info}</span>
            <span className="card-instruction">Flip to front ↻</span>
          </span>
        </span>
      </Toggle>
      <span id={descriptionId} className="sr-only" role="status">
        {flipped ? detail.info : ""}
      </span>
      <Button
        variant="outline"
        className="card-claim h-auto min-h-10 whitespace-normal"
        disabled={busy || Boolean(owner)}
        onClick={claim}
        aria-label={name + " · " + (owner ? "claimed by " + owner.name : "claim station")}
      >
        {yours ? "✓ Your station" : owner ? owner.name : "Claim " + name}
      </Button>
    </article>
  )
}

export function RoleDeck({
  size,
  members,
  me,
  busy,
  claim,
}: {
  size: CrewSize
  members: Member[]
  me: Member
  busy: boolean
  claim: (id: StationId) => void
}) {
  return (
    <section className="station-draft" aria-labelledby="station-draft-title">
      <h2 id="station-draft-title">
        {me.captain ? "Choose your second duty" : "Choose your station"}
      </h2>
      <div className="role-deck">
        {stationsFor(size).map((id) => (
          <RoleCard
            key={id}
            id={id}
            me={me}
            busy={busy}
            owner={members.find((m) => m.team === me.team && m.station === id)}
            claim={() => claim(id)}
          />
        ))}
      </div>
    </section>
  )
}
