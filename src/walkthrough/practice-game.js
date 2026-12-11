import { boardRules, fleets, plotNavigation, presetLayout } from "../fleet.ts"
import {
  coord,
  depthLabel,
  overlaps,
  shipBox,
  stations,
  tubeCount,
  unit,
  vesselName,
} from "./scenario.js"

// One practice match per walkthrough document. React subscribes to committed moves and timer ticks.
const listeners = new Set()
let revision = 0
export const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const getRevision = () => revision
function notify() {
  revision++
  for (const listener of listeners) listener()
}

export const depthName = () =>
  stationDepth[station] === "periscope" ? "Periscope depth" : "Dive depth"
export const stationDepth = {
  sonar: "periscope",
  torpedoes: "periscope",
  missiles: "periscope",
  pilot: "periscope",
  captain: "periscope",
}
export let enemyMoved = false,
  enemySunk = false,
  sankAt = 0
export let escortMotion = null
export const convoyMotions = new Map()
// Positions are snapshots after orders resolve. Damage is indexed from the stern.
export function trackedShip() {
  return {
    id: "escort",
    x: enemyMoved ? 2 : 1,
    y: enemyMoved ? 3 : 2,
    damaged: enemySunk ? [0, 1] : [0],
    depth: "periscope",
  }
}
export let station = "captain",
  n = 7,
  selectedShip = 0
export let fleet = [],
  subPosition = [0, 0],
  pilotRequested = false
export let round = 1,
  missileStock = 0
let pilotMotion = null
export let captainPanel = "permissions"
export let pingerReading = null,
  lastMisses = []
export let depthAllowed = false
export let opponentTurn = false
let cueUntil = 0,
  cueTimeout,
  opponentTimer
export const nextDepth = () => (stationDepth.pilot === "dive" ? "periscope" : "dive")

let course = []
const pilotMove = (o) => o.kind === "move" && o.hull === 0
const depthOrder = (o) => o.kind === "depth"
export const convoyOrders = () => course.filter((o) => o.kind === "move" && o.hull > 0)
export const pendingDepth = () => (course.some(depthOrder) ? nextDepth() : null)
export function helm() {
  const move = course.find(pilotMove)
  return move
    ? [(move.target % n) - subPosition[0], Math.floor(move.target / n) - subPosition[1]]
    : [0, 0]
}
export const crew = ["sonar", "pilot", "torpedoes", "missiles"]
export let suspect = null,
  hearing = null
let spy, clockId
export const ejected = new Set()
export const operators = {}
function reassign(person) {
  const seats = crew.filter((k) => operators[k] === person)
  if (ejected.size === 1) {
    const lead = person === "torpedoes" ? "missiles" : "torpedoes"
    operators.torpedoes = lead
    operators.missiles = lead
    if (person === "pilot" || person === "sonar") operators[person] = "missiles"
  } else {
    for (const seat of seats) operators[seat] = "captain"
  }
}
export const crewName = (k) => stations[k][0] + " operator"

const systems = ["torpedoes", "missiles"]
export const tubeStations = [...systems, "sonar"]
export const isWeapon = () => systems.includes(station)
export const loadAllowed = { torpedoes: false, missiles: false, sonar: false }
export const tubes = { torpedoes: [], missiles: [], sonar: [] }
export const selection = { torpedoes: 0, missiles: 0 }
export const selectedTube = () => tubes[station][selection[station]]
export const loadQueued = (k) => tubes[k].some((t) => t.loading)
const granted = (k) => Number(loadAllowed[k]) + tubes[k].filter((t) => t.fireAllowed).length
export const freeActions = () =>
  4 -
  Number(depthAllowed) -
  convoyOrders().length -
  Number(suspect !== null) -
  Number(pilotRequested) -
  tubeStations.reduce((sum, k) => sum + granted(k), 0)
function loadableTubes(k) {
  const empty = tubes[k].filter((t) => !t.loaded)
  return k === "missiles" ? empty.slice(0, missileStock) : empty
}
function newTube(span) {
  return {
    span,
    fireAllowed: false,
    loaded: false,
    loading: false,
    armed: false,
    firing: false,
    x: null,
    y: null,
    depth: "periscope",
    result: "",
  }
}
export function stateOf(t) {
  if (t.firing) return "Fire queued"
  if (t.armed) return "Armed"
  if (t.loading) return "Load queued"
  return t.loaded ? "Loaded" : "Empty"
}
export function footprint(b) {
  if (b.x === null || b.y === null) return null
  // At the far edge the square remains inside a full, in-bounds missile patch.
  const x = Math.min(b.x, n - b.span),
    y = Math.min(b.y, n - b.span)
  return {
    x,
    y,
    text: coord(x, y) + (b.span === 1 ? "" : "–" + coord(x + b.span - 1, y + b.span - 1)),
  }
}
export const aimable = (t) => (t.loaded || (station === "torpedoes" && t.loading)) && !t.firing
export function changeAim(x, y) {
  const t = selectedTube()
  if (!aimable(t)) return
  t.x = x
  t.y = y
  t.armed = false
  notify()
}
function plot(orders = course) {
  const poses = [
    { x: subPosition[0], y: subPosition[1], vertical: false },
    ...fleet.map(([, x, y, vertical]) => ({ x, y, vertical })),
  ]
  return plotNavigation(n, poses, stationDepth.pilot, orders)
}
// Editing a pilot order keeps its place. Recheck later orders that may depend on it.
function editPilotOrder(matches, replacement) {
  const index = course.findIndex(matches)
  if (!replacement) return course.filter((order) => !matches(order))
  if (index < 0) return [...course, replacement]
  return course.with(index, replacement)
}
const depthCourse = (change) => editPilotOrder(depthOrder, change ? { kind: "depth" } : null)
export const canChooseDepth = (change) => Boolean(plot(depthCourse(change)))
const moveCourse = (dx, dy) =>
  editPilotOrder(
    pilotMove,
    dx || dy
      ? { kind: "move", hull: 0, target: (subPosition[1] + dy) * n + subPosition[0] + dx }
      : null,
  )
export function canPlot(dx, dy) {
  if (dx === 0 && dy === 0) return Boolean(plot(moveCourse(0, 0)))
  return Math.abs(dx) === 1 && [-1, 0, 1].includes(dy) && Boolean(plot(moveCourse(dx, dy)))
}
export function plannedFleet() {
  return plot()
    .poses.slice(1)
    .map(({ x, y, vertical }, i) => [fleet[i][0], x, y, vertical])
}
export function destinations() {
  const chart = plot()
  const hull = selectedShip + 1
  const from = chart.poses[hull]
  return chart.targets(hull).map((target) => ({
    kind: "move",
    hull,
    target,
    x: target % n,
    y: Math.floor(target / n),
    from: coord(from.x, from.y),
  }))
}
export function permissionAvailable(k, index) {
  const bank = tubes[k]
  if (index === -1)
    return loadAllowed[k] ? !loadQueued(k) : freeActions() > 0 && loadableTubes(k).length > 0
  const t = bank[index]
  if (t.firing) return false
  if (t.fireAllowed) return true
  return (
    freeActions() > 0 &&
    (t.loaded || (k !== "missiles" && loadAllowed[k] && loadableTubes(k).includes(t)))
  )
}
export function togglePermission(k, index) {
  if (!permissionAvailable(k, index)) return
  if (index === -1) {
    loadAllowed[k] = !loadAllowed[k]
    if (!loadAllowed[k]) for (const t of tubes[k]) if (!t.loaded) t.fireAllowed = false
  } else {
    const t = tubes[k][index]
    t.fireAllowed = !t.fireAllowed
    if (!t.fireAllowed) t.armed = false
  }
  notify()
}
export function queuedOrders() {
  const list = []
  for (const k of tubeStations) {
    if (loadQueued(k))
      list.push(
        stations[k][0] +
          (k === "torpedoes"
            ? " · load torpedo tubes"
            : k === "missiles"
              ? " · load one missile"
              : " · load pinger"),
      )
    tubes[k].forEach((t, i) => {
      if (t.firing)
        list.push(
          stations[k][0] +
            (k === "sonar" ? " · release pinger" : " · fire tube " + (i + 1)) +
            " · " +
            footprint(t).text +
            " · " +
            t.depth,
        )
    })
  }
  for (const order of course) {
    if (depthOrder(order)) list.push("Pilot · " + depthLabel(nextDepth()) + " queued")
    else if (pilotMove(order)) list.push("Pilot · move queued")
    else
      list.push(
        vesselName(fleet[order.hull - 1][0]) + " · " + order.from + " → " + coord(order.x, order.y),
      )
  }
  if (depthAllowed && !pendingDepth()) list.push("Pilot · depth change authorized")
  if (pilotRequested && !course.some(pilotMove)) list.push("Pilot · awaiting direction")
  if (suspect !== null) list.push("Arrest hearing · " + crewName(suspect))
  return list
}
function resolveOrders(verdictMessage = "") {
  const enemy = trackedShip(),
    messages = verdictMessage ? [verdictMessage] : []
  pingerReading = null
  convoyMotions.clear()
  const changedDepth = course.some(depthOrder)
  const moved = course.some(pilotMove)
  const oldOffset = helm().map((delta) => -delta * unit)
  for (const order of course) {
    if (depthOrder(order)) {
      stationDepth.pilot = nextDepth()
      messages.push("Pilot changed to " + depthLabel(stationDepth.pilot).toLowerCase() + ".")
    } else if (pilotMove(order)) {
      subPosition = [order.target % n, Math.floor(order.target / n)]
      messages.push("Pilot moved the submarine.")
    } else {
      const { x, y } = order
      const index = order.hull - 1
      const motion = convoyMotions.get(index) ?? { at: Date.now(), dx: 0, dy: 0 }
      motion.dx += fleet[index][1] - x
      motion.dy += fleet[index][2] - y
      convoyMotions.set(index, motion)
      fleet[index][1] = x
      fleet[index][2] = y
      messages.push(vesselName(fleet[index][0]) + " moved to " + coord(x, y) + ".")
    }
  }
  course = []
  suspect = null
  let sunk = enemySunk
  lastMisses[0] = []
  for (const k of tubeStations) {
    const bank = tubes[k]
    const loadCount = bank.filter((t) => t.loading).length
    if (loadCount)
      messages.push(
        stations[k][0] + " loaded " + loadCount + (loadCount === 1 ? " tube." : " tubes."),
      )
    for (const t of bank) {
      if (!t.loading) continue
      t.loaded = true
      t.loadedRound = round
      t.loading = false
      if (k === "missiles") missileStock--
    }
    for (const [i, t] of bank.entries()) {
      if (!t.firing) continue
      const patch = footprint(t)
      if (k === "sonar") {
        const sub = { x: Math.floor(n / 2), y: Math.floor(n / 2) - 1, w: 3, h: 1 }
        const contact =
          t.depth === "periscope" && overlaps(sub, { x: patch.x, y: patch.y, w: t.span, h: t.span })
        pingerReading = {
          x: patch.x,
          y: patch.y,
          span: t.span,
          depth: t.depth,
          type: contact ? "contact" : "clear",
        }
        messages.push("Sonar released a pinger.")
        t.loaded = false
        t.firing = false
        t.x = null
        t.y = null
        continue
      }
      const covers = (offset) =>
        t.depth === enemy.depth &&
        overlaps(
          { x: patch.x, y: patch.y, w: t.span, h: t.span },
          { x: enemy.x + offset, y: enemy.y, w: 1, h: 1 },
        )
      let result = "Miss"
      if (!enemySunk && covers(1)) {
        result = "Hit"
        sunk = true
      } else if (!enemySunk && covers(0)) result = "Previously damaged square"
      if (result === "Miss")
        lastMisses[0].push({ x: patch.x, y: patch.y, span: t.span, depth: t.depth, at: Date.now() })
      t.result = result + " at " + patch.text + "."
      messages.push(stations[k][0] + " tube " + (i + 1) + " · " + t.result)
      t.loaded = false
      t.firing = false
      t.armed = false
      t.x = null
      t.y = null
    }
    loadAllowed[k] = false
    for (const t of bank) t.fireAllowed = false
  }
  if (sunk && !enemySunk) sankAt = Date.now()
  enemySunk = sunk
  depthAllowed = false
  pilotRequested = false
  results = "Round " + round + " · " + (messages.length ? messages.join("\n") : "Passed.")
  round++
  opponentTurn = true
  // The opposing crew is simulated in this single-crew mock.
  opponentTimer = setTimeout(() => {
    if (!enemySunk && !enemyMoved) {
      const before = trackedShip()
      enemyMoved = true
      const after = trackedShip()
      escortMotion = { at: Date.now(), dx: before.x - after.x, dy: before.y - after.y }
    }
    opponentTurn = false
    if (pingerReading) pingerReading.stale = true
    lastMisses[1] = []
    cuePhonesUp()
    notify()
  }, 4500)
  cuePhonesUp()
  pilotMotion = changedDepth || moved ? { oldOffset, changedDepth } : null
  notify()
}
export function publicSnapshot() {
  const cue = !hearing && Date.now() < cueUntil
  return {
    round: opponentTurn ? round - 1 : round,
    active: opponentTurn ? 1 : 0,
    boards: [0, 1].map((team) => {
      const escort = trackedShip()
      const [, x, y, vertical] = fleet[0]
      const hits =
        team === 0
          ? enemySunk
            ? []
            : escort.damaged.map((d) => [escort.x + d, escort.y])
          : [[x + (vertical ? 0 : 1), y + (vertical ? 1 : 0)]]
      const wrecks =
        team === 0 && enemySunk ? [{ id: escort.id, x: escort.x, y: escort.y, at: sankAt }] : []
      return { size: n, hits, wrecks, misses: lastMisses[team] }
    }),
    actions: opponentTurn ? 4 : freeActions(),
    phase: hearing ? "Judgment in progress" : cue ? "Phones up" : "Orders open",
    cue,
  }
}
function cuePhonesUp() {
  clearTimeout(cueTimeout)
  cueUntil = Date.now() + 4000
  cueTimeout = setTimeout(notify, 4050)
}
export function selectShip(i) {
  selectedShip = i
  notify()
}
export function resetSize(size) {
  pilotMotion = null
  escortMotion = null
  convoyMotions.clear()
  clearTimeout(opponentTimer)
  clearTimeout(cueTimeout)
  opponentTurn = false
  cueUntil = 0
  depthAllowed = false
  stationDepth.pilot = "periscope"
  n = size
  course = []
  suspect = null
  ejected.clear()
  for (const seat of crew) operators[seat] = seat
  spy = crew[Math.floor(Math.random() * crew.length)]
  const [sub, ...convoy] = presetLayout(size)
  fleet = convoy.map(({ x, y, vertical }, i) => [fleets[size][i + 1], x, y, vertical])
  subPosition = [sub.x, sub.y]
  pilotRequested = false
  selectedShip = 0
  for (const k of tubeStations) {
    loadAllowed[k] = false
    stationDepth[k] = "periscope"
    if (k !== "sonar") selection[k] = 0
    tubes[k] = Array.from({ length: tubeCount[k] }, () =>
      newTube(k === "sonar" ? boardRules(n).sonar : k === "missiles" ? 2 : 1),
    )
  }
  enemyMoved = false
  enemySunk = false
  sankAt = 0
  missileStock = boardRules(n).missiles
  const span = tubes.sonar[0].span
  pingerReading = {
    x: Math.floor((n - span) / 2),
    y: Math.floor((n - span) / 2),
    span,
    depth: "periscope",
    type: "contact",
    stale: true,
  }
  // A mid-match position with one loaded tube at each weapon station.
  round = 3
  lastMisses = [
    [{ x: n - 1, y: n - 2, span: 1, depth: "periscope" }],
    [{ x: 0, y: n - 1, span: 1, depth: "periscope" }],
  ]
  for (const tube of [tubes.torpedoes[0], tubes.missiles[0]]) {
    tube.loaded = true
    tube.loadedRound = 1
  }
  missileStock--
  results = ""
  notify()
}
export let results = ""
export let spyMode = true
export function setSpyMode(value) {
  spyMode = value
  notify()
}
export function chooseStation(value) {
  station = value
  notify()
}
export function setCaptainPanel(value) {
  captainPanel = value
  notify()
}
export function plotMove(dx, dy) {
  if (station === "pilot" && pilotRequested && canPlot(dx, dy)) {
    course = moveCourse(dx, dy)
    notify()
  }
}
export function choosePilotDepth(change) {
  if (station === "pilot" && (!change || depthAllowed) && canChooseDepth(change)) {
    course = depthCourse(change)
    notify()
  }
}
export function nominate(value) {
  suspect = value
  notify()
}
export function selectTube(index) {
  selection[station] = index
  stationDepth[station] = selectedTube().depth
  notify()
}
export function requestDepth() {
  if (station !== "captain" || (!depthAllowed && freeActions() === 0)) return
  if (depthAllowed && !canChooseDepth(false)) return
  depthAllowed = !depthAllowed
  if (!depthAllowed) course = depthCourse(false)
  notify()
}
export function requestPilot() {
  if (!pilotRequested && freeActions() === 0) return
  if (pilotRequested && !canPlot(0, 0)) return
  pilotRequested = !pilotRequested
  course = moveCourse(0, 0)
  notify()
}
export function clearHelm() {
  if (!canPlot(0, 0)) return
  course = moveCourse(0, 0)
  notify()
}
export function moveShip(coordinate) {
  if (station !== "captain" || !freeActions()) return
  const move = destinations().find((c) => coord(c.x, c.y) === coordinate)
  if (move) course.push(move)
  notify()
}
function withoutLastConvoyMove() {
  const last = convoyOrders().at(-1)
  return course.filter((order) => order !== last)
}
export const canUndoShip = () => Boolean(plot(withoutLastConvoyMove()))
export function undoShip() {
  if (!canUndoShip()) return
  course = withoutLastConvoyMove()
  notify()
}
export function toggleArrest() {
  if (suspect !== null) suspect = null
  else if (station === "captain" && spyMode && round >= 2 && ejected.size < 2 && freeActions() > 0)
    suspect = crew.find((k) => !ejected.has(k))
  notify()
}
export function commitTurn() {
  if (hearing || opponentTurn) return
  if (suspect === null) {
    resolveOrders()
    return
  }
  hearing = { end: Date.now() + 60000, eject: false }
  updateHearing()
  clockId = setInterval(updateHearing, 250)
}
export function releasePinger() {
  const tube = tubes.sonar[0]
  if (
    station !== "sonar" ||
    !tube.fireAllowed ||
    (!tube.loaded && !tube.loading) ||
    tube.x === null
  )
    return
  if (!tube.firing) tube.depth = stationDepth.sonar
  tube.firing = !tube.firing
  notify()
}
export function loadPinger() {
  const t = tubes.sonar[0]
  if (station === "sonar" && loadAllowed.sonar && !t.loaded) t.loading = !t.loading
  notify()
}
export function loadWeapon() {
  const bank = tubes[station]
  if (loadQueued(station)) {
    if (bank.some((t) => t.loading && t.firing)) return
    for (const t of bank) {
      if (t.loading) {
        t.loading = false
        t.armed = false
        t.x = null
        t.y = null
      }
    }
  } else if (loadAllowed[station]) {
    for (const t of loadableTubes(station)) t.loading = true
  }
  notify()
}
export function armWeapon() {
  const t = selectedTube()
  if (footprint(t) && aimable(t)) t.armed = !t.armed
  notify()
}
export function fireWeapon() {
  const t = selectedTube()
  if (t.firing) t.firing = false
  else if (t.armed && t.fireAllowed && aimable(t)) t.firing = true
  notify()
}
export function selectPing(x, y) {
  const tube = tubes.sonar[0]
  if (station !== "sonar" || tube.firing || (!tube.loaded && !tube.loading)) return
  tube.x = Math.min(x, n - tube.span)
  tube.y = Math.min(y, n - tube.span)
  notify()
}
export function clearPatch() {
  tubes.sonar[0].x = null
  tubes.sonar[0].y = null
  notify()
}
export function selectLayer(layer) {
  if (station === "pilot" || station === "captain") return
  if (isWeapon() && stationDepth[station] !== layer) {
    const t = selectedTube()
    if (!aimable(t)) return
    t.depth = layer
    t.armed = false
  }
  stationDepth[station] = layer
  notify()
}
function updateHearing() {
  if (!hearing) return
  const remaining = Math.ceil((hearing.end - Date.now()) / 1000)
  if (remaining <= 0) {
    clearInterval(clockId)
    const person = crewName(suspect)
    let outcome = person + " retained. The reserved action passes."
    if (hearing.eject) {
      ejected.add(suspect)
      reassign(suspect)
      outcome = person + " ejected · " + (suspect === spy ? "spy" : "loyal crew") + "."
    }
    hearing = null
    resolveOrders(outcome)
    return
  }
  hearing.remaining = remaining
  notify()
}
export function chooseVerdict(eject) {
  if (!hearing) return
  const left = hearing.end - Date.now()
  if (left > 0 && left <= 30000) hearing.eject = eject
  updateHearing()
}
export function pickSquare(x, y) {
  if (opponentTurn || station === "pilot") return
  if (x < 0 || y < 0 || x >= n || y >= n) return
  if (station === "sonar") selectPing(x, y)
  else if (isWeapon()) changeAim(x, y)
  else {
    const i = fleet.findIndex((ship) => overlaps(shipBox(ship), { x, y, w: 1, h: 1 }))
    if (i >= 0) selectShip(i)
  }
}
export function takePilotMotion() {
  const motion = pilotMotion
  pilotMotion = null
  return motion
}
