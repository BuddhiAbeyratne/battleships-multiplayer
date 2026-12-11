import petrel from "../../assets/sprites/hms-pennant.png"
import grebe from "../../assets/sprites/kms-pennant.png"
import { type Member, type RoomView, stationNames, teams } from "../room-types"

function CrewAvatar({ member }: { member: Member }) {
  const role = member.captain ? "captain" : (member.station ?? "sailor")
  const job = [member.captain && "Captain", member.station && stationNames[member.station]]
    .filter(Boolean)
    .join(" · ")
  return (
    <li className="watch-seat">
      <img
        key={role}
        src={import.meta.env.BASE_URL + "crew/" + role + ".png"}
        alt=""
        width="48"
        height="48"
      />
      <div>
        <strong>{member.name}</strong>
        <small>{job || (member.team ? "Crew member" : "Awaiting team")}</small>
      </div>
    </li>
  )
}

export function SpectatorLobby({ room }: { room: RoomView }) {
  const players = room.members.filter((m) => m.kind === "player")
  const waiting = players.filter((m) => !m.team)
  return (
    <section className="watch-lobby" aria-label="Spectator lobby">
      <header className="watch-heading">
        <h2>{room.phase === "playing" ? "Crews on station" : "Crew assembly"}</h2>
        <span>
          {players.length} / {room.crewSize * 2} aboard
        </span>
      </header>
      {room.phase === "setup" && (waiting.length > 0 || !room.open) && (
        <section className="watch-queue">
          <h3>Boarding queue</h3>
          {waiting.length ? (
            <ul>
              {waiting.map((member) => (
                <CrewAvatar key={member.id} member={member} />
              ))}
            </ul>
          ) : (
            <p>Waiting for players to join room {room.code}.</p>
          )}
        </section>
      )}
      <div className="watch-teams">
        {teams.map((team) => {
          const crew = players.filter((m) => m.team === team)
          const status =
            room.phase !== "setup"
              ? "On station"
              : room.ready[team]
                ? "Fleet ready"
                : !crew.length
                  ? "Awaiting crew"
                  : !crew.some((m) => m.captain)
                    ? "Electing captain"
                    : crew.length < room.crewSize ||
                        crew.some((m) => !m.station && !(m.captain && room.crewSize > 3))
                      ? "Staffing stations"
                      : "Deploying fleet"
          return (
            <section key={team}>
              <header>
                <img src={team === "HMS" ? petrel : grebe} alt="" />
                <div>
                  <h3>{team === "HMS" ? "HMS Petrel" : "KMS Grebe"}</h3>
                  <small>{status}</small>
                </div>
              </header>
              <ul>
                {crew.map((member) => (
                  <CrewAvatar key={member.id} member={member} />
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </section>
  )
}
