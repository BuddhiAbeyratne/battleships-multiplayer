import {
  aimable,
  convoyMotions,
  depthName,
  enemyMoved,
  enemySunk,
  escortMotion,
  fleet,
  footprint,
  helm,
  isWeapon,
  lastMisses,
  n,
  pingerReading,
  plannedFleet,
  sankAt,
  selectedShip,
  selectedTube,
  selection,
  stateOf,
  station,
  stationDepth,
  subPosition,
  trackedShip,
  tubes,
} from "./practice-game"
import {
  coord,
  depthLabel,
  hulls,
  letter,
  pad,
  shipBox,
  stations,
  unit,
  vesselName,
} from "./scenario"
import { sprite } from "./sprites"

function previewMove(ship, delta) {
  if (!delta.some(Boolean)) return ""
  const box = shipBox(ship, ...delta)
  return shape(
    box.x,
    box.y,
    box.w,
    box.h,
    'fill="#cce6bb" fill-opacity=".14" stroke="#d6ecc3" stroke-width="1" stroke-dasharray="3 1.4"',
  )
}
function shape(x, y, w, h, attrs) {
  return (
    '<rect x="' +
    (pad + x * unit) +
    '" y="' +
    (pad + y * unit) +
    '" width="' +
    w * unit +
    '" height="' +
    h * unit +
    '" ' +
    attrs +
    "/>"
  )
}
function vessel(id, x, y, vertical = false, texture = sprite(id)) {
  return (
    '<image href="' +
    texture +
    '" width="' +
    hulls[id] * unit +
    '" height="16" style="image-rendering:pixelated" transform="translate(' +
    (pad + unit * (x + (vertical ? 1 : 0))) +
    " " +
    (pad + unit * y) +
    ") rotate(" +
    (vertical ? 90 : 0) +
    ')"/>'
  )
}
function wound(x, y) {
  return (
    '<g class="wound" transform="translate(' +
    (pad + unit * x + 8) +
    " " +
    (pad + unit * y + 8) +
    ')"><circle r="5.5" fill="#4e1e2c" fill-opacity=".65"/><g fill="none" stroke="#ff8b88"><circle class="track-pulse" r="5.9" stroke-width=".7"/><circle r="3.7" stroke-width=".9"/></g><circle r="1.7" fill="#ff6f6d"/></g>'
  )
}
function underside(x, y, length, vertical = false) {
  const w = length * unit
  return (
    '<g class="underside" transform="translate(' +
    (pad + unit * (x + (vertical ? 1 : 0))) +
    " " +
    (pad + unit * y) +
    ") rotate(" +
    (vertical ? 90 : 0) +
    ')"><path d="M2 5 L6 3 H' +
    (w - 10) +
    " L" +
    (w - 2) +
    " 8 L" +
    (w - 10) +
    ' 13 H6 L2 11Z" fill="#142f3a" stroke="#79b4b1" stroke-width=".85"/><path d="M6 8H' +
    (w - 6) +
    '" stroke="#58898c" stroke-width=".8"/></g>'
  )
}
// Effects share the resolution clock, including when a chart redraws mid-animation.
const effectDuration = 900
function effectAge(at) {
  if (!at) return null
  const age = Date.now() - at
  return age >= 0 && age < effectDuration ? age : null
}
function wreck(id, x, y, vertical = false, at = 0) {
  const settled = vessel(id, x, y, vertical, sprite(id + "-wreck"))
  const age = effectAge(at)
  if (age === null) return '<g class="wreck">' + settled + "</g>"
  const cx = pad + (x + (vertical ? 0.5 : hulls[id] / 2)) * unit,
    cy = pad + (y + (vertical ? hulls[id] / 2 : 0.5)) * unit
  return (
    '<g class="wreck sinking" style="--lag:-' +
    age +
    'ms"><g class="settling">' +
    settled +
    "</g>" +
    '<g class="slipping">' +
    vessel(id, x, y, vertical) +
    "</g>" +
    '<g transform="translate(' +
    cx +
    " " +
    cy +
    ')"><g class="bubbles" stroke="#b5d4cd" fill="none" stroke-width=".65"><circle cx="-4" cy="0" r="1.5"/><circle cx="0" cy="-2" r="1"/><circle cx="3" cy="1" r=".75"/></g></g></g>'
  )
}
function movingMark(mark, motion) {
  if (!motion) return mark
  const age = effectAge(motion.at)
  if (age === null || age >= 400) return mark
  return (
    '<g class="convoy-shift" style="--lag:-' +
    age +
    "ms;--dx:" +
    motion.dx * unit +
    "px;--dy:" +
    motion.dy * unit +
    'px">' +
    mark +
    "</g>"
  )
}
function trackedOverlay() {
  const ship = trackedShip()
  if (ship.damaged.length === hulls[ship.id]) return wreck(ship.id, ship.x, ship.y, false, sankAt)
  if (stationDepth[station] !== ship.depth) return ""
  return movingMark(
    ship.damaged.map((offset) => wound(ship.x + offset, ship.y)).join(""),
    escortMotion,
  )
}
function describeTrack() {
  const ship = trackedShip()
  if (enemySunk)
    return (
      "Escort sunk · " +
      coord(ship.x, ship.y) +
      "–" +
      coord(ship.x + 1, ship.y) +
      ". The full wreck stays on the chart."
    )
  const position = coord(ship.x + ship.damaged[0], ship.y)
  return (
    (enemyMoved ? "After moving" : "First hit") +
    " · " +
    position +
    " at periscope depth. " +
    (stationDepth[station] === "dive"
      ? "Switch to Periscope to see the track."
      : "Sonar and Weps share this pulse.")
  )
}
function grid(prefix = "station", tone = station, size = n) {
  const acoustic = tone === "sonar",
    b = size * unit
  let s =
    '<defs><pattern id="' +
    prefix +
    'grain" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M1 6l2 -2m3 -3l1 -1" stroke="#81a8a4" opacity=".28" stroke-width=".8"/></pattern><pattern id="' +
    prefix +
    'hatch" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5l5 -5" stroke="#b8e5bf" opacity=".6" stroke-width=".6"/></pattern></defs>'
  s += shape(
    0,
    0,
    size,
    size,
    'fill="' +
      (tone === "fog"
        ? "#1b343b"
        : stationDepth[tone] === "dive" && tone !== "captain"
          ? "#1d3047"
          : acoustic
            ? "#244749"
            : "#28505e") +
      '"',
  )
  s += shape(0, 0, size, size, 'fill="url(#' + prefix + 'grain)"')
  for (let i = 0; i <= size; i++) {
    const p = pad + i * unit
    s +=
      '<path d="M' +
      p +
      " " +
      pad +
      "v" +
      b +
      " M" +
      pad +
      " " +
      p +
      "h" +
      b +
      '" fill="none" stroke="' +
      (acoustic ? "#71a38c" : "#80a7b2") +
      '" opacity=".55" stroke-width=".4"/>'
    if (i < size)
      s +=
        '<g font-family="monospace" text-anchor="middle" fill="#c1d9d2" font-size="5.4"><text x="' +
        (p + 8) +
        '" y="8">' +
        letter(i) +
        '</text><text x="5" y="' +
        (p + 9) +
        '">' +
        (i + 1) +
        "</text></g>"
  }
  return s
}
function sonar(readout) {
  const t = tubes.sonar[0]
  const report = pingerReading
  const reading = report?.type === "clear" ? "No contact" : "Contact"
  const result = report?.stale ? "Last known · " + reading : reading
  const target =
    t.x !== null && (t.loaded || t.loading) && (!t.firing || t.depth === stationDepth.sonar)
      ? shape(t.x, t.y, t.span, t.span, 'fill="none" stroke="#ffcf89" stroke-dasharray="2 1"')
      : ""
  if (!report || stationDepth.sonar !== report.depth) {
    readout("Hydrophone", "Listening", "Passive sonar online.", "Passive listening", depthName())
    return trackedOverlay() + target
  }
  const { x, y, span } = report
  const area = coord(x, y) + "–" + coord(x + span - 1, y + span - 1)
  readout(result, area, result + " inside the marked area.", "Pinger return", depthName())
  const tint = report.stale ? "#d7ac72" : report.type === "clear" ? "#a8b4b6" : "#86dda7"
  return (
    shape(
      x,
      y,
      span,
      span,
      'class="scan" fill="' + tint + '" fill-opacity=".45" stroke="' + tint + '" stroke-width="1"',
    ) +
    trackedOverlay() +
    target
  )
}
function pilot(readout) {
  const [x, y] = subPosition,
    [dx, dy] = helm,
    tx = x + dx,
    ty = y + dy
  const moved = !!(dx || dy)
  readout(
    "Movement preview",
    coord(tx, ty) + "–" + coord(tx + 2, ty),
    moved
      ? "The dashed outline shows the proposed hull position. The solid hull stays at its current position until orders resolve."
      : "The solid hull marks your current position.",
    "Own submarine",
    depthName(),
  )
  const surface =
    stationDepth[station] === "periscope"
      ? fleet.map(([id, cx, cy, v]) => underside(cx, cy, hulls[id], v)).join("")
      : ""
  return (
    surface +
    '<g class="pilot-hull ' +
    (stationDepth.pilot === "dive" ? "dived-hull" : "") +
    '">' +
    vessel("submarine", x, y) +
    "</g>" +
    previewMove(["submarine", x, y], helm)
  )
}
function weaponPlot(readout) {
  const t = selectedTube(),
    patch = footprint(t)
  readout(
    "Tube " + (selection[station] + 1),
    patch ? patch.text + " · " + depthName() : stateOf(t),
    patch
      ? "Target square " + coord(t.x, t.y) + "."
      : aimable(t)
        ? "Choose a target on the grid or use the coordinates."
        : "Each empty tube receives one round while ammunition is available.",
    enemySunk ? "Broken hull · wreck" : "Red rings · wound",
    stations[station][0],
  )
  return (
    missOverlay(lastMisses[0].filter((m) => m.depth === stationDepth[station])) +
    trackedOverlay() +
    (patch
      ? shape(
          patch.x,
          patch.y,
          t.span,
          t.span,
          'fill="#f2be7c" fill-opacity=".16" stroke="#ffd291" stroke-width="1.15"',
        )
      : "")
  )
}
function captain(readout) {
  const convoy = fleet
  let s = ""
  convoy.forEach(([id, x, y, v], i) => {
    let mark = vessel(id, x, y, v)
    if (i === selectedShip)
      mark += shape(
        x,
        y,
        v ? 1 : hulls[id],
        v ? hulls[id] : 1,
        'fill="none" stroke="#d6eabf" stroke-width="1"',
      )
    if (i === 0) mark += wound(x + (v ? 0 : 1), y + (v ? 1 : 0))
    s += movingMark(mark, convoyMotions.get(i))
  })
  const planned = plannedFleet()
  planned.forEach(([, x, y], i) => {
    if (x !== convoy[i][1] || y !== convoy[i][2])
      s += previewMove(convoy[i], [x - convoy[i][1], y - convoy[i][2]])
  })
  const [id, x, y, v] = convoy[selectedShip],
    len = hulls[id]
  readout(
    "Selected convoy ship",
    vesselName(id) +
      " · " +
      coord(x, y) +
      "–" +
      coord(x + (v ? 0 : len - 1), y + (v ? len - 1 : 0)),
    selectedShip === 0
      ? "One hull square damaged at " + coord(x + 1, y) + "."
      : "All " + len + " hull squares intact.",
    "Red rings · damage",
    convoy.length + " ships",
  )
  return s
}
function missOverlay(misses) {
  return misses
    .map(({ x, y, span, depth, at }) => {
      const cx = pad + (x + span / 2) * unit,
        cy = pad + (y + span / 2) * unit
      const box =
        span > 1
          ? shape(
              x,
              y,
              span,
              span,
              'fill="none" stroke="#9eafb2" stroke-width=".7" stroke-dasharray="2 2"',
            )
          : ""
      const age = effectAge(at)
      const ripple =
        age === null
          ? ""
          : '<circle class="splash" cx="' +
            cx +
            '" cy="' +
            cy +
            '" r="6" style="--lag:-' +
            age +
            'ms"/>'
      return (
        "<g><title>Miss · " +
        depthLabel(depth) +
        "</title>" +
        ripple +
        box +
        '<path d="M' +
        (cx - 2) +
        " " +
        (cy - 2) +
        'l4 4m0 -4l-4 4" stroke="#bac8c7" stroke-width=".9"/></g>'
      )
    })
    .join("")
}
export function stationChart() {
  let caption
  function readout(label, value, detail, legend, badge) {
    caption = { label, value, detail, legend, badge }
  }
  const overlay = (isWeapon() ? weaponPlot : { sonar, pilot, captain }[station])(readout)
  return {
    ...caption,
    svg: grid() + overlay,
    track: station === "sonar" || isWeapon() ? describeTrack() : "",
  }
}
export { grid, missOverlay, wound, wreck }
