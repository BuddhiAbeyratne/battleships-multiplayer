import { randomInt, randomUUID } from "node:crypto"
import type { BoardSize, Deployment } from "../src/fleet.ts"
import { fleets, legalLayout, lengths, startingLayout } from "../src/fleet.ts"
import type {
  CrewScore,
  CrewSize,
  MatchResult,
  Member,
  RoomView,
  Team,
  TeamMode,
} from "../src/room-types.ts"
import { captainsChosen, crewReady, stationsFor, teams } from "../src/room-types.ts"

export interface Room {
  crewSize: CrewSize
  spyMode: boolean
  spies: Set<string>
  size: BoardSize
  phase: RoomView["phase"]
  deployments: Record<Team, Deployment>
  fixedTeams: Map<string, Team>
  result: MatchResult | null
  code: string
  mode: TeamMode
  open: boolean
  members: Map<string, Member>
}

export class RequestError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function requireValue(value: unknown, status: number, message: string): asserts value {
  if (!value) throw new RequestError(status, message)
}

function nameOf(value: unknown) {
  requireValue(
    typeof value === "string" && value.trim().length > 0 && value.trim().length <= 32,
    400,
    "Enter a name of up to 32 characters.",
  )
  return value.trim()
}
function modeOf(value: unknown): TeamMode {
  requireValue(value === "random" || value === "choose", 400, "Choose a team assignment method.")
  return value
}
function balancedTeam(room: Room): Team {
  let difference = 0
  for (const member of room.members.values()) {
    if (member.team === "HMS") difference++
    if (member.team === "KMS") difference--
  }
  if (difference === 0) return randomInt(2) === 0 ? "HMS" : "KMS"
  return difference < 0 ? "HMS" : "KMS"
}

function checkedScore(value: unknown, size: BoardSize): CrewScore {
  requireValue(
    value && typeof value === "object" && "ships" in value && "squares" in value,
    400,
    "Enter both convoy totals.",
  )
  const { ships, squares } = value
  const sizes = fleets[size]
    .slice(1)
    .map((h) => lengths[h])
    .sort((a, b) => a - b)
  requireValue(
    typeof ships === "number" && Number.isInteger(ships) && ships >= 0 && ships <= sizes.length,
    400,
    "Check the number of ships sunk.",
  )
  const minimum = sizes.slice(0, ships).reduce((a, b) => a + b, 0)
  const maximum = sizes.reduce((a, b) => a + b, 0) - (sizes.length - ships)
  requireValue(
    typeof squares === "number" &&
      Number.isInteger(squares) &&
      squares >= minimum &&
      squares <= maximum,
    400,
    "Damaged convoy squares must agree with ships sunk.",
  )
  return { ships, squares }
}

function matchResult(data: Record<string, unknown>, size: BoardSize): MatchResult {
  const HMS = checkedScore(data.HMS, size),
    KMS = checkedScore(data.KMS, size)
  const lostSub = data.lostSub
  requireValue(
    lostSub === null || lostSub === "HMS" || lostSub === "KMS",
    400,
    "Select the submarine outcome.",
  )
  const scores = { HMS, KMS }
  const convoySize = fleets[size].length - 1
  const hmsWins = HMS.ships === convoySize || lostSub === "KMS"
  const kmsWins = KMS.ships === convoySize || lostSub === "HMS"
  requireValue(!(hmsWins && kmsWins), 400, "Record the totals when the first crew won.")
  if (lostSub)
    return { scores, lostSub, winner: lostSub === "HMS" ? "KMS" : "HMS", reason: "submarine" }
  if (hmsWins || kmsWins)
    return { scores, lostSub, winner: hmsWins ? "HMS" : "KMS", reason: "convoy" }
  for (const reason of ["ships", "squares"] as const) {
    if (HMS[reason] !== KMS[reason])
      return { scores, lostSub, winner: HMS[reason] > KMS[reason] ? "HMS" : "KMS", reason }
  }
  return { scores, lostSub, winner: null, reason: "draw" }
}

export function hostSettings(data: Record<string, unknown>) {
  return { name: nameOf(data.name), mode: modeOf(data.mode) }
}

export function createRoom(
  code: string,
  key: string,
  data: Record<string, unknown>,
  { name, mode }: ReturnType<typeof hostSettings>,
): Room {
  const gm: Member = {
    id: randomUUID(),
    name,
    kind: "gm",
    team: null,
    captain: false,
    vote: null,
    station: null,
  }
  const size = data.size ?? 6
  requireValue(size === 6 || size === 10, 400, "Choose a 6 × 6 or 10 × 10 board.")
  const crewSize = data.crewSize ?? 4
  requireValue(
    crewSize === 3 || crewSize === 4 || crewSize === 5,
    400,
    "Choose three to five players per crew.",
  )
  const spyMode = data.spyMode ?? false
  requireValue(
    typeof spyMode === "boolean" && (!spyMode || crewSize >= 4),
    400,
    "Spy mode needs at least four players per crew.",
  )
  const deployment = () => ({ poses: startingLayout(size), revision: 0, ready: false })
  return {
    code,
    mode,
    size,
    crewSize,
    spyMode,
    spies: new Set(),
    phase: "setup",
    result: null,
    deployments: { HMS: deployment(), KMS: deployment() },
    fixedTeams: new Map(),
    open: false,
    members: new Map([[key, gm]]),
  }
}

export function applyCommand(
  room: Room,
  key: string,
  action: string,
  data: Record<string, unknown>,
) {
  if (action === "join") {
    if (!room.members.has(key)) {
      const kind = data.kind
      requireValue(kind === "player" || kind === "spectator", 400, "Choose Player or Spectator.")
      requireValue(
        room.phase === "setup" || kind === "spectator",
        409,
        "A match is underway or finished. Join as a spectator.",
      )
      const fixedTeam = room.fixedTeams.get(key)
      const team =
        kind === "player" && fixedTeam
          ? fixedTeam
          : kind === "player" && room.open && room.mode === "random"
            ? balancedTeam(room)
            : null
      const players = [...room.members.values()].filter((m) => m.kind === "player")
      requireValue(
        kind !== "player" || players.length < 2 * room.crewSize,
        409,
        "All player places are filled. You can join as a spectator.",
      )
      requireValue(
        !team || players.filter((m) => m.team === team).length < room.crewSize,
        409,
        "Your crew is full.",
      )
      room.members.set(key, {
        id: randomUUID(),
        name: nameOf(data.name),
        kind,
        team,
        captain: false,
        vote: null,
        station: null,
      })
    }
  } else {
    const member = room.members.get(key)
    requireValue(member, 403, "Join the room first.")
    if (action === "open") {
      requireValue(member.kind === "gm", 403, "Only the game master can open teams.")
      if (!room.open) {
        room.mode = modeOf(data.mode)
        room.open = true
        if (room.mode === "random") {
          const waiting = [...room.members.values()].filter((m) => m.kind === "player")
          while (waiting.length)
            waiting.splice(randomInt(waiting.length), 1)[0].team = balancedTeam(room)
        }
      }
    } else if (action === "team") {
      requireValue(
        room.phase === "setup" && member.kind === "player" && room.open && room.mode === "choose",
        403,
        "Team selection is unavailable.",
      )
      requireValue(data.team === "HMS" || data.team === "KMS", 400, "Select a team.")
      const fixed = room.fixedTeams.get(key)
      requireValue(
        !fixed || fixed === data.team,
        409,
        "Your crew is locked after seeing its deployment.",
      )
      if (member.team !== data.team) {
        requireValue(
          [...room.members.values()].filter((m) => m.team === data.team).length < room.crewSize,
          409,
          "That crew is full.",
        )
        for (const voter of room.members.values()) if (voter.vote === member.id) voter.vote = null
        member.team = data.team
        member.station = null
        member.vote = null
      }
    } else if (action === "captain") {
      requireValue(room.phase === "setup" && member.team, 403, "Join a crew to vote.")
      const crew = [...room.members.values()].filter((m) => m.team === member.team)
      requireValue(!crew.some((m) => m.captain), 409, "This crew already has a captain.")
      const candidate = crew.find((m) => m.id === data.candidate)
      requireValue(candidate, 400, "Vote for someone on your crew.")
      member.vote = candidate.id
      if (crew.filter((m) => m.vote === candidate.id).length > room.crewSize / 2) {
        candidate.captain = true
        if (room.crewSize > 3) candidate.station = null
        // Captains can inspect the private fleet as soon as they take command.
        for (const [identity, sailor] of room.members) {
          if (sailor === candidate) room.fixedTeams.set(identity, member.team)
        }
        for (const sailor of crew) sailor.vote = null
      }
    } else if (action === "station") {
      requireValue(
        room.phase === "setup" && member.kind === "player" && member.team,
        403,
        "Choose a team and station before the match starts.",
      )
      requireValue(
        captainsChosen([...room.members.values()]),
        409,
        "Elect both captains before choosing stations.",
      )
      requireValue(!member.captain || room.crewSize === 3, 409, "Your station is command.")
      const station = stationsFor(room.crewSize).find((id) => id === data.station)
      requireValue(station, 400, "Choose a station for this crew size.")
      requireValue(
        ![...room.members.values()].some(
          (m) => m.id !== member.id && m.team === member.team && m.station === station,
        ),
        409,
        "Another player just claimed that station.",
      )
      member.station = station
    } else if (action === "deploy") {
      requireValue(
        room.phase === "setup" && member.captain && member.team,
        403,
        "Only your captain can deploy before the match.",
      )
      const current = room.deployments[member.team]
      requireValue(
        data.revision === current.revision,
        409,
        "The deployment changed. Review the latest board and try again.",
      )
      requireValue(typeof data.ready === "boolean", 400, "Choose a deployment status.")
      requireValue(
        legalLayout(room.size, data.poses),
        400,
        "Keep every hull inside the grid and clear of other hulls.",
      )
      room.deployments[member.team] = {
        poses: data.poses.map(({ x, y, vertical }) => ({ x, y, vertical })),
        ready: data.ready,
        revision: current.revision + 1,
      }
    } else if (action === "start") {
      requireValue(member.kind === "gm", 403, "Only the game master can start the match.")
      requireValue(
        room.phase !== "finished" && room.deployments.HMS.ready && room.deployments.KMS.ready,
        409,
        "Both captains must lock their deployments.",
      )
      if (room.phase === "setup") {
        const members = [...room.members.values()]
        for (const team of teams) {
          requireValue(
            crewReady(members, team, room.crewSize),
            409,
            "Fill both crews and choose all stations before starting.",
          )
        }
        if (room.spyMode) {
          for (const team of teams) {
            const operators = members.filter((m) => m.team === team && !m.captain)
            room.spies.add(operators[randomInt(operators.length)].id)
          }
        }
        room.phase = "playing"
      }
    } else if (action === "finish") {
      requireValue(member.kind === "gm", 403, "Only the game master can publish the result.")
      requireValue(room.phase !== "setup", 409, "Start the match first.")
      if (room.phase === "playing") {
        room.result = matchResult(data, room.size)
        room.phase = "finished"
      }
    } else if (action === "leave") {
      if (member.kind === "gm") return "closed"
      if (room.phase === "setup" && member.captain && member.team)
        room.deployments[member.team].ready = false
      for (const voter of room.members.values()) if (voter.vote === member.id) voter.vote = null
      room.members.delete(key)
      return "left"
    } else throw new RequestError(404, "Unknown room action.")
  }
}

export function roomView(room: Room, key: string): RoomView {
  const self = room.members.get(key)
  requireValue(self, 403, "Join the room first.")
  return {
    crewSize: room.crewSize,
    spyMode: room.spyMode,
    isSpy: room.spies.has(self.id),
    size: room.size,
    phase: room.phase,
    result: room.result,
    ready: { HMS: room.deployments.HMS.ready, KMS: room.deployments.KMS.ready },
    fixedTeam: room.fixedTeams.get(key) ?? null,
    ...(self.captain && self.team ? { deployment: room.deployments[self.team] } : {}),
    code: room.code,
    mode: room.mode,
    open: room.open,
    members: [...room.members.values()],
    me: self.id,
  }
}
