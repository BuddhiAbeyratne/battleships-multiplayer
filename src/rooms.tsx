import { Link } from "@tanstack/react-router"
import { lazy, Suspense, useState } from "react"
import boat from "../assets/sprites/submarine.png"
import { useRoom } from "./hooks/use-room"
import { RoomEntry } from "./room/room-entry"
import "./rooms.css"

const RoomLobby = lazy(async () => ({ default: (await import("./room/room-lobby")).RoomLobby }))
const DeploymentScreen = lazy(async () => ({
  default: (await import("./deployment")).DeploymentScreen,
}))

export function Rooms() {
  const [deployingRoom, setDeployingRoom] = useState<string | null>(null)
  const connection = useRoom(() => setDeployingRoom(null))
  const { room, change, busy, error } = connection
  const deployment = room?.deployment
  const me = room?.members.find((member) => member.id === room.me)
  return (
    <main className="room-shell">
      <header className="mast">
        <img src={boat} alt="" />
        <span>BattleShips</span>
        <Link to="/game-master" className="ml-auto text-sm underline">
          Game master controls
        </Link>
      </header>
      <Suspense fallback={<p role="status">Loading room…</p>}>
        {!room || !me ? (
          <RoomEntry {...connection} />
        ) : deployingRoom === room.code && room.phase === "setup" && deployment && me.team ? (
          <DeploymentScreen
            size={room.size}
            team={me.team}
            deployment={deployment}
            busy={busy}
            back={() => setDeployingRoom(null)}
            save={(poses, ready) =>
              change(`/${room.code}/deploy`, { poses, ready, revision: deployment.revision })
            }
          />
        ) : (
          <RoomLobby
            key={room.code}
            room={room}
            me={me}
            change={change}
            busy={busy}
            onDeploy={() => setDeployingRoom(room.code)}
          />
        )}
      </Suspense>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
    </main>
  )
}
