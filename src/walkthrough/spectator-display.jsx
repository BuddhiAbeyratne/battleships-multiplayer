import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { grid, missOverlay, wound, wreck } from "./charts"
import publicCss from "./public-display.css?inline"
import { coord, depthLabel, pad, unit } from "./scenario"
import { sprite } from "./sprites"

const crews = [
  { name: "HMS Petrel", flag: "hms-pennant" },
  { name: "KMS Grebe", flag: "kms-pennant" },
]

function TeamWaters({ board, index, active }) {
  const plot = useRef(null)
  const previous = useRef(null)
  const { size, hits, wrecks, misses } = board
  const bounds = pad + size * unit + 2
  const crew = crews[index]
  const summary = [
    ...hits.map(([x, y]) => "Hit " + coord(x, y)),
    ...wrecks.map((w) => "Wreck " + coord(w.x, w.y)),
    ...misses.map((m) => "Miss " + coord(m.x, m.y) + " · " + depthLabel(m.depth)),
  ].join("   /   ")
  const marks =
    hits.map(([x, y]) => wound(x, y)).join("") +
    wrecks.map((w) => wreck(w.id, w.x, w.y, w.vertical, w.at)).join("")
  useLayoutEffect(() => {
    const before = previous.current
    previous.current = board
    if (
      before?.size !== size ||
      before.hits.length !== 1 ||
      hits.length !== 1 ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return
    const [px, py] = before.hits[0],
      [x, y] = hits[0]
    if (x !== px || y !== py)
      plot.current
        .querySelector(".wound")
        ?.animate(
          [{ translate: `${(px - x) * unit}px ${(py - y) * unit}px` }, { translate: "0 0" }],
          {
            duration: 400,
          },
        )
  }, [board, hits, size])
  return (
    <div className="public-team" data-active={active}>
      <div className="crew-id">
        <img src={sprite(crew.flag)} alt="" />
        <div>
          <strong>{crew.name}</strong>
          <small>
            {crews[1 - index].name} waters{active ? " · Active crew" : ""}
          </small>
        </div>
      </div>
      <svg
        ref={plot}
        className="fog-chart"
        role="img"
        viewBox={`0 0 ${bounds} ${bounds}`}
        aria-label={crew.name + " view of enemy waters. " + summary}
        // biome-ignore lint/security/noDangerouslySetInnerHtml: The chart renderer emits SVG from local sprites and numeric practice-board coordinates.
        dangerouslySetInnerHTML={{
          __html: grid("fog" + index, "fog", size) + marks + missOverlay(misses),
        }}
      />
      <p className="intel-summary">{summary || "Uncharted waters"}</p>
    </div>
  )
}

export function SpectatorDisplay({ snapshot }) {
  return (
    <article className="public-board" aria-label="Public match display">
      <header className="public-line">
        <h1>Spectator</h1>
        <div className="match-line">
          <span data-count="">
            {snapshot.actions} {snapshot.actions === 1 ? "action" : "actions"} available
          </span>
          <span>Round {String(snapshot.round).padStart(2, "0")}</span>
        </div>
      </header>
      <div className="twin-charts">
        {snapshot.boards.map((board, index) => (
          <TeamWaters
            key={crews[index].name}
            board={board}
            index={index}
            active={snapshot.active === index}
          />
        ))}
      </div>
      <div className="chart-key">
        <span>
          <i className="key-fog" />
          Fog
        </span>
        <span>
          <i className="key-hit" />
          Hit
        </span>
        <span>× Miss</span>
        <span>▰ Wreck</span>
      </div>
      <div className="public-signal" aria-live="polite" hidden={snapshot.phase === "Orders open"}>
        <strong>
          {snapshot.cue && <img className="cue-arrives" src={sprite("phones-up")} alt="" />}{" "}
          {snapshot.phase}
        </strong>
      </div>
    </article>
  )
}

export function useSpectatorWindow(snapshot) {
  const [popup, setPopup] = useState(null)
  const [status, setStatus] = useState("")
  useEffect(() => {
    if (!popup) return
    function close() {
      setPopup(null)
    }
    popup.addEventListener("pagehide", close)
    return () => popup.removeEventListener("pagehide", close)
  }, [popup])
  function open() {
    if (popup && !popup.closed) {
      popup.focus()
      return
    }
    let win
    try {
      win = window.open("", "_blank", "popup,width=840,height=460")
    } catch {
      win = null
    }
    if (!win) {
      setStatus("The preview is available here. Allow pop-ups to open a separate display.")
      return
    }
    win.opener = null
    const doc = win.document
    doc.title = "BattleShips · Spectator display"
    const viewport = doc.createElement("meta")
    viewport.name = "viewport"
    viewport.content = "width=device-width, initial-scale=1"
    const style = doc.createElement("style")
    style.textContent = publicCss
    doc.head.append(viewport, style)
    doc.body.append(document.querySelector(".rotate-prompt").cloneNode(true))
    setPopup(win)
    setStatus("")
  }
  const display =
    popup && !popup.closed
      ? createPortal(<SpectatorDisplay snapshot={snapshot} />, popup.document.body)
      : null
  return { open, status, display }
}
