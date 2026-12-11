import { useState } from "react"
import cargo from "../../assets/sprites/cargo-liner-wreck.png"
import escort from "../../assets/sprites/escort-wreck.png"
import freighter from "../../assets/sprites/freighter-wreck.png"
import petrel from "../../assets/sprites/hms-pennant.png"
import grebe from "../../assets/sprites/kms-pennant.png"
import submarine from "../../assets/sprites/submarine-wreck.png"
import tanker from "../../assets/sprites/tanker-wreck.png"
import { type BoardSize, type Hull, lengths } from "../fleet"
import {
  type DamageChartView,
  gridLabel,
  noiseAreaSize,
  type SurfaceTrack,
  type Team,
  type TurnView,
  teams,
} from "../room-types"
import { shipSprites } from "../ship-sprites"

const wreckArt: Record<Hull, string> = {
  "cargo-liner": cargo,
  escort,
  freighter,
  submarine,
  tanker,
}
const pulseMs = 1500

function ImpactRing({ ageMs }: { ageMs: number }) {
  // A turn change or reconnect can mount the chart partway through the same impact.
  const [age] = useState(ageMs)
  if (age >= pulseMs) return null
  return (
    <i
      className="impact-ring"
      aria-hidden="true"
      style={{ animationDelay: -age + "ms", animationDuration: pulseMs + "ms" }}
    />
  )
}

function DamageChart({
  team,
  size,
  chart,
  tracks,
  sabotagePossible,
}: {
  team: Team
  size: BoardSize
  chart: DamageChartView
  sabotagePossible?: boolean
  tracks?: SurfaceTrack[]
}) {
  const axis = Array.from({ length: size }, (_, i) => i)
  const hms = team === "HMS"
  const noise = chart.noise
  const visibleHulls = [
    ...chart.sunkHulls.map((ship) => ({ ...ship, sunk: true })),
    ...(chart.damagedHulls ?? []).map((ship) => ({ ...ship, sunk: false })),
  ]
  return (
    <table className="damage-chart">
      <caption>
        <span className="chart-crew">
          <img src={hms ? petrel : grebe} alt="" />
          <span>
            <strong>{hms ? "HMS Petrel" : "KMS Grebe"}</strong>
            <small>Fire on {hms ? "KMS" : "HMS"} waters</small>
          </span>
        </span>
        {noise && (
          <div className="noise-key">
            Metallic clank ({sabotagePossible ? "sabotage or malfunction" : "malfunction"}) ·{" "}
            {gridLabel(noise.x + noise.y * size, size)}–
            {gridLabel(noise.x + noiseAreaSize - 1 + (noise.y + noiseAreaSize - 1) * size, size)} ·{" "}
            {noise.depth === "dive" ? "Dive depth" : "Periscope depth"}
          </div>
        )}
        {!!tracks?.length && (
          <div className="sonar-track-key">
            Private Sonar tracks
            <ul>
              {tracks.map(({ hull, cells }) => (
                <li key={cells[0]}>
                  {hull.replace("-", " ")} · {gridLabel(cells[0], size)}–
                  {gridLabel(cells[cells.length - 1], size)}
                </li>
              ))}
            </ul>
          </div>
        )}
      </caption>
      <thead>
        <tr>
          <td />
          {axis.map((x) => (
            <th scope="col" key={x}>
              {String.fromCharCode(65 + x)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {axis.map((y) => (
          <tr key={y}>
            <th scope="row">{y + 1}</th>
            {axis.map((x) => {
              const cell = x + y * size
              const inNoiseArea =
                noise &&
                x >= noise.x &&
                x < noise.x + noiseAreaSize &&
                y >= noise.y &&
                y < noise.y + noiseAreaSize
              const track = tracks?.find(({ cells }) => cells.includes(cell))
              const ships = visibleHulls.filter((ship) => ship.x === x && ship.y === y)
              const hit = chart.hits.includes(cell)
              const mark = chart.wrecks.includes(cell)
                ? "Wreck"
                : hit
                  ? "Hit"
                  : chart.misses.includes(cell)
                    ? "Miss"
                    : "Fog"
              return (
                <td key={x} data-mark={mark}>
                  <div
                    className="chart-square"
                    data-tracked={track ? true : undefined}
                    data-noise={inNoiseArea || undefined}
                  >
                    {ships.map((ship) => (
                      <img
                        key={ship.hull}
                        className="chart-hull"
                        data-damaged={!ship.sunk}
                        src={(ship.sunk ? wreckArt : shipSprites)[ship.hull]}
                        alt=""
                        data-vertical={ship.vertical}
                        style={{ width: lengths[ship.hull] * 100 + "%" }}
                      />
                    ))}
                    {hit && <i className="chart-wound" aria-hidden="true" />}
                    {mark === "Miss" && <i className="chart-miss" aria-hidden="true" />}
                    {chart.impact?.cells.includes(cell) && (
                      <ImpactRing key={chart.impact.at} ageMs={chart.impact.ageMs} />
                    )}
                    <span className="sr-only">
                      {inNoiseArea && "Noise area. "}
                      {track && `Tracked ${track.hull.replace("-", " ")}. `}
                      {ships
                        .map((ship) => (ship.sunk ? "Sunk " : "Damaged ") + ship.hull + ". ")
                        .join("")}
                      {hit && mark === "Wreck" && "Hit. "}
                      {(!track || mark !== "Fog") && mark}
                    </span>
                  </div>
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function DamageCharts({
  size,
  charts,
  sonar,
  sabotagePossible,
}: {
  size: BoardSize
  charts: TurnView["charts"]
  sabotagePossible?: boolean
  sonar?: { team: Team; tracks: SurfaceTrack[] }
}) {
  return (
    <div className="damage-plots">
      <div className="turn-charts">
        {teams.map((team) => (
          <DamageChart
            key={team}
            team={team}
            size={size}
            chart={charts[team]}
            sabotagePossible={sabotagePossible}
            tracks={sonar?.team === team ? sonar.tracks : undefined}
          />
        ))}
      </div>
      <div className="chart-key">
        <span>
          <i className="chart-wound" aria-hidden="true" /> Hit
        </span>
        {charts.HMS.damagedHulls && (
          <span>
            <img src={shipSprites.freighter} className="chart-damaged-key" alt="" /> At least half
            hit
          </span>
        )}
        <span>
          <img src={freighter} alt="" /> Wreck
        </span>
        <span>
          <i className="chart-miss" aria-hidden="true" /> Latest miss
        </span>
      </div>
    </div>
  )
}
