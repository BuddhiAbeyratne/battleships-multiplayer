import { useState } from "react"
import liner from "../assets/sprites/cargo-liner.png"
import escort from "../assets/sprites/escort.png"
import freighter from "../assets/sprites/freighter.png"
import submarine from "../assets/sprites/submarine.png"
import tanker from "../assets/sprites/tanker.png"
import type { BoardSize, Deployment, Hull, Pose } from "./fleet"
import { fleets, legalLayout, lengths, squares } from "./fleet"
import type { Team } from "./room-types"

const sprites: Record<Hull, string> = { submarine, freighter, tanker, escort, "cargo-liner": liner }
const titles: Record<Hull, string> = {
  submarine: "Submarine",
  freighter: "Freighter",
  tanker: "Tanker",
  escort: "Escort",
  "cargo-liner": "Cargo liner",
}
const coordinate = (x: number, y: number) => String.fromCharCode(65 + x) + (y + 1)

export function DeploymentScreen({
  size,
  team,
  deployment,
  busy,
  save,
  back,
}: {
  size: BoardSize
  team: Team
  deployment: Deployment
  busy: boolean
  save: (poses: Pose[], ready: boolean) => void
  back: () => void
}) {
  const [index, setIndex] = useState(0)
  const [rotate, setRotate] = useState(false)
  const [hint, setHint] = useState("")
  const types = fleets[size],
    hull = types[index],
    current = deployment.poses[index]
  const vertical = rotate ? !current.vertical : current.vertical
  const fixed = deployment.ready || busy
  function place(x: number, y: number) {
    const draft = deployment.poses.map((p, i) => (i === index ? { x, y, vertical } : p))
    if (!legalLayout(size, draft)) {
      setHint("That hull would overlap another ship or cross the edge. Choose another square.")
      return
    }
    setHint("")
    setRotate(false)
    save(draft, false)
  }
  const cells = Array.from({ length: size * size }, (_, i) => ({
    x: i % size,
    y: Math.floor(i / size),
  }))
  return (
    <section className="lobby deployment-screen">
      <header className="panel-heading">
        <div>
          <p>{team} · Captain only</p>
          <h1>Deploy fleet</h1>
        </div>
        <button type="button" onClick={back}>
          Back to room
        </button>
      </header>
      <div className="placement">
        <fieldset
          className="deploy-plot"
          style={{ gridTemplateColumns: "repeat(" + size + ",1fr)" }}
          aria-label="Choose the starting square of the selected ship"
        >
          {cells.map(({ x, y }) => {
            const here = deployment.poses.findIndex((pose, i) =>
              squares(pose, types[i]).some((cell) => cell.x === x && cell.y === y),
            )
            const name = coordinate(x, y)
            return (
              <button
                type="button"
                key={name}
                disabled={fixed}
                data-selected={here === index}
                aria-label={name + (here >= 0 ? " · " + titles[types[here]] : " · open water")}
                title={name}
                onClick={() => place(x, y)}
              >
                {(x === 0 || y === 0) && <small>{name}</small>}
              </button>
            )
          })}
          <svg viewBox={"0 0 " + size * 16 + " " + size * 16} aria-hidden="true">
            {deployment.poses.map((p, i) => (
              <image
                // biome-ignore lint/suspicious/noArrayIndexKey: The fleet slot identifies a hull throughout the match.
                key={i}
                href={sprites[types[i]]}
                width={lengths[types[i]] * 16}
                height="16"
                transform={
                  "translate(" +
                  (p.x + (p.vertical ? 1 : 0)) * 16 +
                  " " +
                  p.y * 16 +
                  ") rotate(" +
                  (p.vertical ? 90 : 0) +
                  ")"
                }
              />
            ))}
          </svg>
        </fieldset>
        <div className="placement-tools">
          <label>
            Ship
            <select
              value={index}
              disabled={fixed}
              onChange={(e) => {
                setIndex(Number(e.target.value))
                setRotate(false)
                setHint("")
              }}
            >
              {types.map((type, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: Hulls occupy fixed slots, including repeated ship types.
                <option value={i} key={i}>
                  {titles[type]} · {coordinate(deployment.poses[i].x, deployment.poses[i].y)}
                </option>
              ))}
            </select>
          </label>
          <p>
            {lengths[hull]} squares · {vertical ? "Vertical" : "Horizontal"}
          </p>
          {!deployment.ready && (
            <>
              <button
                type="button"
                disabled={busy}
                aria-pressed={rotate}
                onClick={() => {
                  setRotate(!rotate)
                  setHint("")
                }}
              >
                Rotate placement
              </button>
              <p>
                Tap a square to place the stern. Every hull needs its own squares at either depth.
              </p>
            </>
          )}
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => {
              setRotate(false)
              setHint("")
              save(deployment.poses, !deployment.ready)
            }}
          >
            {deployment.ready ? "Unlock deployment" : "Lock deployment"}
          </button>
          <p role="status">
            {hint ||
              (deployment.ready
                ? "Fleet locked. The game master can see your ready signal."
                : "Positions are saved after each move.")}
          </p>
        </div>
      </div>
    </section>
  )
}
