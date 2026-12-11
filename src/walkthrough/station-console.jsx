import { SegmentedControl, SegmentedControlItem } from "@ui-sdk/react/segmented-control"
import { useLayoutEffect, useRef } from "react"
import { stationChart } from "./charts"
import * as game from "./practice-game"
import { pad, stations, unit } from "./scenario"

export function StationConsole({ station, pingerReading }) {
  const plot = useRef(null)
  const chart = stationChart()
  const bounds = pad + game.n * unit + 2
  const heading = stations[station][1]
  useLayoutEffect(() => {
    if (
      station === "sonar" &&
      pingerReading &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      plot.current
        .querySelector(".scan")
        ?.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 420 })
    }
  }, [station, pingerReading])
  useLayoutEffect(() => {
    if (station !== "pilot") return
    const motion = game.takePilotMotion()
    if (!motion || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const { oldOffset, changedDepth } = motion
    const hull = plot.current.querySelector(".pilot-hull")
    const scale = changedDepth ? (game.stationDepth.pilot === "dive" ? 1.15 : 0.85) : 1
    hull.style.transformBox = "fill-box"
    hull.style.transformOrigin = "center"
    hull.animate(
      [
        {
          transform: `translate(${oldOffset[0]}px,${oldOffset[1]}px) scale(${scale})`,
          opacity: changedDepth ? 0.55 : 1,
        },
        { transform: "none", opacity: 1 },
      ],
      { duration: 480, easing: "ease-out" },
    )
  })
  function pickSquare(event) {
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      plot.current.getScreenCTM().inverse(),
    )
    game.pickSquare(Math.floor((point.x - pad) / unit), Math.floor((point.y - pad) / unit))
  }
  const aim = game.isWeapon() && game.aimable(game.selectedTube())
  return (
    <section
      id="console"
      className="console"
      data-layer={game.stationDepth[station]}
      data-tone={station}
    >
      <div className="topline">
        <span>{heading}</span>
        <span>{chart.badge}</span>
      </div>
      {(station === "torpedoes" || station === "sonar") && (
        <div className="depth-strip">
          <span id="layer-label">{game.isWeapon() ? "Attack depth" : "Scan depth"}</span>
          <SegmentedControl
            className="pair"
            aria-labelledby="layer-label"
            value={game.stationDepth[station]}
            disabled={game.isWeapon() && !aim}
            onValueChange={game.selectLayer}
          >
            <SegmentedControlItem value="periscope">
              <svg viewBox="0 0 20 12" aria-hidden="true">
                <path d="M1 3h18M4 5h12l-3 3H7z" fill="currentColor" stroke="currentColor" />
              </svg>
              Periscope
            </SegmentedControlItem>
            <SegmentedControlItem value="dive">
              <svg viewBox="0 0 20 12" aria-hidden="true">
                <path d="M1 1h18M6 5l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" />
              </svg>
              Dive
            </SegmentedControlItem>
          </SegmentedControl>
        </div>
      )}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: The labeled coordinate selectors and ship picker provide the keyboard equivalent of pointing at the chart. */}
      <svg
        id="plot"
        ref={plot}
        role="img"
        viewBox={`0 0 ${bounds} ${bounds}`}
        aria-label={[heading, chart.value, chart.detail, chart.track].join(". ")}
        style={{ cursor: aim ? "crosshair" : station === "captain" ? "pointer" : "default" }}
        onClick={pickSquare}
        // biome-ignore lint/security/noDangerouslySetInnerHtml: The chart renderer emits SVG from local sprites and numeric practice-board coordinates.
        dangerouslySetInnerHTML={{ __html: chart.svg }}
      />
      <div className="status">
        <span>{chart.legend}</span>
        <span>
          <span className="choice-hidden-label">{chart.label} </span>
          {chart.value}
        </span>
      </div>
    </section>
  )
}
