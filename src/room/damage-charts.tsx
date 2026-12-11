import { useState } from "react"
import cargo from "../../assets/sprites/cargo-liner-wreck.png"
import escort from "../../assets/sprites/escort-wreck.png"
import freighter from "../../assets/sprites/freighter-wreck.png"
import petrel from "../../assets/sprites/hms-pennant.png"
import grebe from "../../assets/sprites/kms-pennant.png"
import submarine from "../../assets/sprites/submarine-wreck.png"
import tanker from "../../assets/sprites/tanker-wreck.png"
import { type BoardSize, type Hull, lengths } from "../fleet"
import { type DamageChartView, type Team, type TurnView, teams } from "../room-types"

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
}: {
  team: Team
  size: BoardSize
  chart: DamageChartView
}) {
  const axis = Array.from({ length: size }, (_, i) => i)
  const hms = team === "HMS"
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
              const wreck = chart.sunkHulls.find((w) => w.x === x && w.y === y)
              const mark = chart.wrecks.includes(cell)
                ? "Wreck"
                : chart.hits.includes(cell)
                  ? "Hit"
                  : chart.misses.includes(cell)
                    ? "Miss"
                    : "Fog"
              return (
                <td key={x} data-mark={mark}>
                  <div className="chart-square">
                    {wreck && (
                      <img
                        className="chart-wreck"
                        src={wreckArt[wreck.hull]}
                        alt=""
                        data-vertical={wreck.vertical}
                        style={{ width: lengths[wreck.hull] * 100 + "%" }}
                      />
                    )}
                    {mark === "Hit" && <i className="chart-wound" aria-hidden="true" />}
                    {mark === "Miss" && <i className="chart-miss" aria-hidden="true" />}
                    {chart.impact?.cells.includes(cell) && (
                      <ImpactRing key={chart.impact.at} ageMs={chart.impact.ageMs} />
                    )}
                    <span className="sr-only">{wreck ? "Sunk " + wreck.hull : mark}</span>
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

export function DamageCharts({ size, charts }: { size: BoardSize; charts: TurnView["charts"] }) {
  return (
    <div className="damage-plots">
      <div className="turn-charts">
        {teams.map((team) => (
          <DamageChart key={team} team={team} size={size} chart={charts[team]} />
        ))}
      </div>
      <div className="chart-key">
        <span>
          <i className="chart-wound" aria-hidden="true" /> Hit
        </span>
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
