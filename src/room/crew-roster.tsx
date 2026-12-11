import petrel from "../../assets/sprites/hms-pennant.png"
import grebe from "../../assets/sprites/kms-pennant.png"
import { Button } from "../components/ui/button"
import {
  captainsChosen,
  type Member,
  type RoomView,
  stationNames,
  type Team,
  teams,
} from "../room-types"

const crews = { HMS: { name: "HMS Petrel", flag: petrel }, KMS: { name: "KMS Grebe", flag: grebe } }

export function CrewRoster({
  room,
  me,
  busy,
  onJoin,
}: {
  room: RoomView
  me: Member
  busy: boolean
  onJoin: (team: Team) => Promise<void>
}) {
  const captainsReady = captainsChosen(room.members)
  const waiting = room.members.filter((m) => m.kind === "player" && !m.team)
  const spectators = room.members.filter((m) => m.kind === "spectator")
  function names(members: Member[]) {
    return members.map((m) => m.name + (m.id === me.id ? " (you)" : "")).join(", ")
  }
  return (
    <>
      <div className="roster-title">
        <h2>{room.phase === "playing" ? "Match in progress" : "Room lobby"}</h2>
        <span>
          {room.crewSize} per crew · Spy mode {room.spyMode ? "on" : "off"}
        </span>
      </div>
      <div className="crew-list">
        {teams.map((team) => {
          const crew = room.members.filter((m) => m.team === team)
          return (
            <section key={team}>
              <div className="crew-name">
                <img src={crews[team].flag} alt="" />
                <h3>{crews[team].name}</h3>
              </div>
              {crew.length ? (
                <ul>
                  {crew.map((m) => (
                    <li key={m.id}>
                      <span>
                        {m.name}
                        {m.id === me.id ? " (you)" : ""}
                      </span>
                      <small>
                        {[m.captain && "Captain", m.station && stationNames[m.station]]
                          .filter(Boolean)
                          .join(" · ") || (captainsReady ? "Choosing station" : "Crew member")}
                      </small>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Awaiting crew</p>
              )}
              {room.phase === "setup" &&
                !room.fixedTeam &&
                room.open &&
                room.mode === "choose" &&
                me.kind === "player" &&
                me.team !== team && (
                  <Button
                    variant="secondary"
                    disabled={busy || crew.length >= room.crewSize}
                    onClick={() => onJoin(team)}
                  >
                    {crew.length >= room.crewSize ? team + " full" : "Join " + team}
                  </Button>
                )}
            </section>
          )
        })}
      </div>
      <dl className="room-roll">
        <dt>Game master</dt>
        <dd>{names(room.members.filter((m) => m.kind === "gm"))}</dd>
        {waiting.length > 0 && (
          <>
            <dt>Awaiting team</dt>
            <dd>{names(waiting)}</dd>
          </>
        )}
        {spectators.length > 0 && (
          <>
            <dt>Spectators</dt>
            <dd>{names(spectators)}</dd>
          </>
        )}
      </dl>
    </>
  )
}
