import type { CommsAction, RadioCast, Voice } from "../src/comms.ts"
import {
  type BoardSize,
  type Deployment,
  fleets,
  legalLayout,
  lengths,
  type Pose,
  squares,
} from "../src/fleet.ts"
import {
  type CrewScore,
  type DamageChartView,
  type Depth,
  type Execution,
  gridLabel,
  type Member,
  type NoiseClue,
  noiseAreaSize,
  type OrderChoice,
  type SonarReport,
  type StationId,
  type SurfaceTrack,
  type Team,
  type TurnView,
  teams,
} from "../src/room-types.ts"

type Bank = "torpedoes" | "missiles" | "sonar"
type Action =
  | { kind: "load"; bank: Bank }
  | { kind: "fire"; bank: Bank; tube: number; depth: Depth }
  | { kind: "move"; hull: number }
  | { kind: "depth" }
interface Choice extends OrderChoice {
  action: Action
  station: StationId | "captain"
}
interface Order {
  sabotage?: boolean
  id: number
  action: Action
  target: number | null
  label: string
}
interface BattleFleet {
  noise?: NoiseClue
  sabotagedOnTurn?: number
  qualifyingSubHit?: boolean
  tubes: Record<Bank, boolean[]>
  stock: number
  depth: Depth
  damage: number[][]
  misses: number[]
  reading: string | null
  pendingReports?: SonarReport[]
}
export interface Battle {
  lastImpact?: { team: Team; at: number; cells: number[] }
  executions?: Execution[]
  playerVoices?: Record<string, Voice>
  // Opening station casts persisted by older rooms.
  casts?: Record<Team, RadioCast>
  team: Team
  number: number
  seconds: number
  startedAt?: number
  deadline: number | null
  revision: number
  orders: Order[]
  lastTurn: string | null
  fleets: Record<Team, BattleFleet>
}
type Board = { size: BoardSize; deployments: Record<Team, Deployment> }
export const opponent = (team: Team): Team => (team === "HMS" ? "KMS" : "HMS")
export const roundLimit = (size: BoardSize) => (size === 6 ? 4 : 9)

export function startBattle(size: BoardSize, team: Team, seconds: number, now: number): Battle {
  const fleet = (): BattleFleet => ({
    tubes: { torpedoes: [false, false], missiles: [false], sonar: [false] },
    stock: size === 6 ? 3 : 5,
    depth: "periscope",
    damage: fleets[size].map(() => []),
    misses: [],
    reading: null,
  })
  return {
    team,
    number: 1,
    seconds,
    startedAt: now,
    deadline: seconds ? now + seconds * 1000 : null,
    revision: 0,
    orders: [],
    lastTurn: null,
    fleets: { HMS: fleet(), KMS: fleet() },
  }
}

function applyOwnOrder(
  fleet: BattleFleet,
  poses: Pose[],
  { action, target }: Order,
  size: BoardSize,
) {
  switch (action.kind) {
    case "load":
      fleet.tubes[action.bank].fill(true)
      if (action.bank === "missiles") fleet.stock--
      break
    case "fire":
      fleet.tubes[action.bank][action.tube] = false
      break
    case "depth":
      fleet.depth = fleet.depth === "periscope" ? "dive" : "periscope"
      break
    case "move":
      if (target !== null)
        poses[action.hull] = {
          ...poses[action.hull],
          x: target % size,
          y: Math.floor(target / size),
        }
      break
  }
}

function moveTargets(size: BoardSize, poses: Pose[], hull: number, reserved: Set<number>) {
  const targets: number[] = []
  const pose = poses[hull]
  for (const forward of [-1, 1]) {
    for (const sideways of [-1, 0, 1]) {
      const x = pose.x + (pose.vertical ? sideways : forward)
      const y = pose.y + (pose.vertical ? forward : sideways)
      const moved = { ...pose, x, y }
      if (
        legalLayout(
          size,
          poses.map((p, i) => (i === hull ? moved : p)),
        ) &&
        squares(moved, fleets[size][hull]).every((p) => !reserved.has(p.y * size + p.x))
      )
        targets.push(y * size + x)
    }
  }
  return targets
}

function span(bank: Bank, size: BoardSize) {
  if (bank === "sonar") return size === 6 ? 2 : 3
  return bank === "missiles" ? 2 : 1
}

export function legalChoices(board: Board, battle: Battle, member: Member): Choice[] {
  if (member.team !== battle.team || battle.orders.length >= 4) return []
  const { size } = board
  const fleet = structuredClone(battle.fleets[battle.team])
  const poses = structuredClone(board.deployments[battle.team].poses)
  const reserved = poses.map(
    (pose, i) => new Set(squares(pose, fleets[size][i]).map((p) => p.y * size + p.x)),
  )
  const used = battle.orders.map((o) => o.action)
  for (const order of battle.orders) {
    applyOwnOrder(fleet, poses, order, size)
    if (order.action.kind === "move") {
      const i = order.action.hull
      for (const p of squares(poses[i], fleets[size][i])) reserved[i].add(p.y * size + p.x)
    }
  }
  const choices: Choice[] = []
  function add(choice: Choice) {
    if (
      member.captain ||
      member.station === choice.station ||
      (member.station === "weapons" &&
        (choice.station === "torpedoes" || choice.station === "missiles"))
    )
      choices.push(choice)
  }
  for (const bank of ["torpedoes", "missiles", "sonar"] as const) {
    const sameBank = used.filter((a) => (a.kind === "load" || a.kind === "fire") && a.bank === bank)
    if (bank === "missiles" && sameBank.length) continue
    const noun = { torpedoes: "torpedo tubes", missiles: "missile tube", sonar: "pinger tube" }[
      bank
    ]
    if (
      fleet.tubes[bank].includes(false) &&
      !sameBank.some((a) => a.kind === "load") &&
      (bank !== "missiles" || fleet.stock > 0)
    ) {
      add({
        id: "load-" + bank,
        label: "Load " + noun,
        action: { kind: "load", bank },
        station: bank,
      })
    }
    const width = span(bank, size)
    const targets = Array.from({ length: size * size }, (_, c) => c).filter(
      (c) => c % size <= size - width && Math.floor(c / size) <= size - width,
    )
    for (const [tube, loaded] of fleet.tubes[bank].entries()) {
      if (!loaded || sameBank.some((a) => a.kind === "fire" && a.tube === tube)) continue
      for (const depth of ["periscope", "dive"] as const) {
        if (bank === "missiles" && depth === "dive") continue
        const label =
          bank === "missiles"
            ? "Fire missile"
            : bank === "sonar"
              ? "Release pinger"
              : "Fire torpedo " + (tube + 1)
        add({
          id: [bank, tube, depth].join("-"),
          label:
            label +
            (bank === "missiles" ? "" : " · " + depth + " depth") +
            (width > 1 ? " (" + width + " × " + width + ")" : ""),
          targets,
          station: bank,
          action: { kind: "fire", bank, tube, depth },
        })
      }
    }
  }
  if (!used.some((a) => a.kind === "depth"))
    add({
      id: "depth",
      label: fleet.depth === "dive" ? "Return to periscope depth" : "Dive",
      station: "pilot",
      action: { kind: "depth" },
    })
  for (const [hull, pose] of poses.entries()) {
    if (
      fleet.damage[hull].length === lengths[fleets[size][hull]] ||
      (hull === 0 && used.some((a) => a.kind === "move" && a.hull === 0))
    )
      continue
    const blocked = new Set(reserved.flatMap((cells, i) => (i === hull ? [] : [...cells])))
    const targets = moveTargets(size, poses, hull, blocked)
    if (targets.length)
      add({
        id: "move-" + hull,
        label: "Move " + fleets[size][hull] + " from " + gridLabel(pose.y * size + pose.x, size),
        targets,
        station: hull ? "captain" : "pilot",
        action: { kind: "move", hull },
      })
  }
  return choices
}

export function stageOrder(
  board: Board,
  battle: Battle,
  member: Member,
  id: unknown,
  target: unknown,
  sabotage = false,
) {
  const choice = legalChoices(board, battle, member).find((c) => c.id === id)
  if (
    !choice ||
    (choice.targets
      ? typeof target !== "number" || !choice.targets.includes(target)
      : target !== null)
  )
    return false
  const cell = typeof target === "number" ? target : null
  battle.orders.push({
    id: battle.revision + 1,
    sabotage,
    action: choice.action,
    target: cell,
    label: choice.label + (cell === null ? "" : " → " + gridLabel(cell, board.size)),
  })
  delete battle.fleets[battle.team].noise
  battle.revision++
  return true
}

function chart(
  board: Board,
  battle: Battle,
  team: Team,
  showDamagedHulls: boolean,
): DamageChartView {
  const enemy = opponent(team)
  const hits: number[] = [],
    wrecks: number[] = []
  const sunkHulls: DamageChartView["sunkHulls"] = []
  const damagedHulls: DamageChartView["sunkHulls"] = []
  for (const [i, offsets] of battle.fleets[enemy].damage.entries()) {
    if (!offsets.length) continue
    const pose = board.deployments[enemy].poses[i]
    const hull = fleets[board.size][i]
    const cells = squares(pose, hull)
    const sunk = offsets.length === cells.length
    if (sunk) sunkHulls.push({ hull, ...pose })
    else if (showDamagedHulls && offsets.length * 2 >= cells.length)
      damagedHulls.push({ hull, ...pose })
    const marks = sunk ? wrecks : hits
    for (const offset of offsets) marks.push(cells[offset].y * board.size + cells[offset].x)
  }
  const impact = battle.lastImpact
  return {
    hits,
    wrecks,
    sunkHulls,
    ...(showDamagedHulls ? { damagedHulls } : {}),
    misses: battle.fleets[team].misses,
    ...(impact?.team === team
      ? {
          impact: {
            at: impact.at,
            ageMs: Math.max(0, Date.now() - impact.at),
            cells: impact.cells,
          },
        }
      : {}),
  }
}

export function battleCharts(
  board: Board,
  battle: Battle,
  kind: Member["kind"],
): TurnView["charts"] {
  const showDamagedHulls = kind === "spectator" || kind === "gm"
  return {
    HMS: chart(board, battle, "HMS", showDamagedHulls),
    KMS: chart(board, battle, "KMS", showDamagedHulls),
  }
}

function surfaceTracks(board: Board, battle: Battle, enemy: Team): SurfaceTrack[] {
  const tracks: SurfaceTrack[] = []
  for (const [i, hull] of fleets[board.size].entries()) {
    const hits = battle.fleets[enemy].damage[i].length
    if (hull === "submarine" || hits * 2 <= lengths[hull] || hits === lengths[hull]) continue
    const cells = squares(board.deployments[enemy].poses[i], hull).map(
      ({ x, y }) => y * board.size + x,
    )
    tracks.push({ hull, cells })
  }
  return tracks
}

function sharedExecution(execution: Execution, team: Team | null): Execution {
  const depthChange = execution.actions.find((action) => action === "dive" || action === "rise")
  const actions: CommsAction[] = []
  const impacts: NonNullable<Execution["impacts"]> = {}
  for (const [index, action] of execution.actions.entries()) {
    if (action === "dive" || action === "rise") continue
    const impact = execution.impacts?.[index]
    if (impact) impacts[actions.length] = impact
    actions.push(action)
  }
  // A quiet depth change and a voluntary pass have the same shared watch log.
  const summary =
    actions.length === 0 && (depthChange || execution.summary === execution.team + " passed.")
      ? execution.team + " ended its turn."
      : execution.summary.replace(
          /played \d+ orders?/,
          `reported ${actions.length} ${actions.length === 1 ? "order" : "orders"}`,
        )
  return {
    ...execution,
    actions,
    ...(execution.impacts && { impacts }),
    ...(depthChange && execution.team === team ? { ownDepthChange: depthChange } : {}),
    summary,
  }
}

export function executionHistory(battle: Battle | undefined, team: Team | null): Execution[] {
  return (battle?.executions ?? []).map((entry) => sharedExecution(entry, team))
}

function sonarReading(battle: Battle, team: Team) {
  const reading = battle.fleets[team].reading
  return reading ? { team, reading, lastKnown: battle.team === team } : null
}

export function turnView(
  board: Board,
  battle: Battle,
  member: Member,
  spy: boolean,
  lastTurn: string | null,
): TurnView {
  const ownReading = member.station === "sonar" && member.team && sonarReading(battle, member.team)
  const charts = battleCharts(board, battle, member.kind)
  const noise = battle.fleets[battle.team].noise
  if (noise && member.kind === "player" && member.team === battle.team)
    charts[member.team].noise = noise
  return {
    number: battle.number,
    seconds: battle.seconds,
    team: battle.team,
    roundLimit: roundLimit(board.size),
    deadline: battle.deadline,
    lastTurn,
    ...(member.team ? { ownDepth: battle.fleets[member.team].depth } : {}),
    charts,
    ...(member.kind === "player" && member.team && member.station === "sonar"
      ? { surfaceTracks: surfaceTracks(board, battle, opponent(member.team)) }
      : {}),
    ...(member.team === battle.team
      ? {
          ...(spy && battle.number >= 3 && !battle.orders.some((o) => o.sabotage)
            ? { canSabotage: true }
            : {}),
          revision: battle.revision,
          orders: battle.orders.map(({ id, label }) => ({ id, label })),
          choices: legalChoices(board, battle, member).map(({ id, label, targets }) => ({
            id,
            label,
            targets,
          })),
        }
      : {}),
    ...(ownReading
      ? { sonar: ownReading.reading + (ownReading.lastKnown ? " · Last known" : "") }
      : {}),
    ...(member.kind === "spectator" || member.kind === "gm"
      ? { spectatorSonar: teams.flatMap((team) => sonarReading(battle, team) ?? []) }
      : {}),
  }
}

function commsAction(action: Action, depth: Depth): CommsAction {
  if (action.kind === "depth") return depth === "dive" ? "rise" : "dive"
  if (action.kind === "move") return action.hull === 0 ? "moveSub" : "moveConvoy"
  if (action.kind === "load")
    return action.bank === "sonar"
      ? "loadPinger"
      : action.bank === "missiles"
        ? "loadMissile"
        : "loadTorpedoes"
  if (action.bank === "missiles") return "missile"
  if (action.bank === "sonar") return "ping"
  return action.tube === 0 ? "torpedoOne" : "torpedoTwo"
}

function noiseClue(size: BoardSize, sub: Pose, depth: Depth): NoiseClue {
  const hull = squares(sub, "submarine")
  const square = hull[Math.floor(Math.random() * hull.length)]
  function origin(coordinate: number) {
    const min = Math.max(0, coordinate - noiseAreaSize + 1)
    const max = Math.min(coordinate, size - noiseAreaSize)
    return min + Math.floor(Math.random() * (max - min + 1))
  }
  return { x: origin(square.x), y: origin(square.y), depth }
}

export function resolveTurn(
  board: Board,
  battle: Battle,
  expired: boolean,
  at: number,
  cast: RadioCast,
) {
  const { size } = board
  const team = battle.team,
    enemy = opponent(team)
  const own = battle.fleets[team],
    other = battle.fleets[enemy]
  const sonarReports = own.pendingReports ?? []
  delete own.noise
  own.pendingReports = []
  own.reading = null
  own.misses = []
  const orders = expired ? [] : battle.orders
  const subHitsBefore = other.damage[0].length
  const actions: CommsAction[] = []
  const newHits: number[] = []
  const impacts: NonNullable<Execution["impacts"]> = {}
  for (const [index, order] of orders.entries()) {
    actions.push(commsAction(order.action, own.depth))
    applyOwnOrder(own, board.deployments[team].poses, order, size)
    const { action, target } = order
    if (action.kind !== "fire" || target === null) continue
    const width = span(action.bank, size)
    const affected = new Set<number>()
    for (let dy = 0; dy < width; dy++)
      for (let dx = 0; dx < width; dx++) affected.add(target + dx + dy * size)
    let contact = false
    const hitsBeforeShot = newHits.length
    let sunk = false
    for (const [i, pose] of board.deployments[enemy].poses.entries()) {
      if (
        action.depth !== (i === 0 ? other.depth : "periscope") ||
        (action.bank === "sonar" && i !== 0)
      )
        continue
      for (const [offset, p] of squares(pose, fleets[size][i]).entries()) {
        if (!affected.delete(p.y * size + p.x)) continue
        contact = true
        if (action.bank !== "sonar" && !other.damage[i].includes(offset)) {
          other.damage[i].push(offset)
          newHits.push(p.y * size + p.x)
          if (other.damage[i].length === lengths[fleets[size][i]]) sunk = true
        }
      }
    }
    if (action.bank === "sonar") {
      if (contact && !own.pendingReports.includes("sonarContact"))
        own.pendingReports.push("sonarContact")
      own.reading =
        (contact ? "Contact" : "No contact") +
        " at " +
        gridLabel(target, size) +
        " · " +
        action.depth +
        " depth"
    } else {
      own.misses.push(...affected)
      if (newHits.length > hitsBeforeShot) impacts[index] = sunk ? "sunk" : "hit"
    }
  }
  const hits = newHits.length
  battle.lastImpact = hits ? { team, at, cells: newHits } : undefined
  battle.lastTurn = expired
    ? team + " ran out of time and passed."
    : !orders.length
      ? team + " passed."
      : team +
        " played " +
        orders.length +
        (orders.length === 1 ? " order" : " orders") +
        " · " +
        hits +
        (hits === 1 ? " new hit." : " new hits.")
  battle.executions ??= []
  if (other.sabotagedOnTurn === battle.number - 1 && other.damage[0].length > subHitsBefore)
    other.qualifyingSubHit = true
  const sabotage = orders.some((o) => o.sabotage)
  if (sabotage) own.sabotagedOnTurn = battle.number
  const clank = sabotage || (orders.some((o) => o.action.kind !== "fire") && Math.random() < 0.1)
  if (clank) {
    other.noise = noiseClue(size, board.deployments[team].poses[0], own.depth)
    other.pendingReports ??= []
    other.pendingReports.push("sonarNoise")
  }
  battle.executions.push({
    turn: battle.number,
    team,
    at,
    cast,
    actions,
    impacts,
    sonarReports,
    summary: battle.lastTurn,
    clanks: clank ? 1 : 0,
  })
  battle.orders = []
  battle.revision = 0
}

export function damageScore(board: Board, battle: Battle, team: Team): CrewScore {
  const damage = battle.fleets[opponent(team)].damage.slice(1)
  return {
    ships: damage.filter((hits, i) => hits.length === lengths[fleets[board.size][i + 1]]).length,
    squares: damage.reduce((sum, hits) => sum + hits.length, 0),
  }
}
