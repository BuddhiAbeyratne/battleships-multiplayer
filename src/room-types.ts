import type { CommsAction, RadioCast } from "./comms.ts"
import type { BoardSize, Deployment, Hull, Pose } from "./fleet.ts"
export const stationNames = {
  weapons: "Weapons",
  pilot: "Pilot",
  sonar: "Sonar",
  torpedoes: "Torpedoes",
  missiles: "Missiles",
} as const
export type StationId = keyof typeof stationNames
export const teams = ["HMS", "KMS"] as const
export type Team = (typeof teams)[number]
export type TeamMode = "random" | "choose"
export type CrewSize = 3 | 4 | 5

export function stationsFor(size: CrewSize): StationId[] {
  return size === 5 ? ["pilot", "sonar", "torpedoes", "missiles"] : ["pilot", "sonar", "weapons"]
}

export function captainsChosen(members: Member[]) {
  return teams.every((team) => members.some((m) => m.team === team && m.captain))
}

export function crewReady(members: Member[], team: Team, size: CrewSize) {
  const crew = members.filter((m) => m.team === team)
  return (
    crew.length === size &&
    crew.some((m) => m.captain) &&
    crew.every((m) => m.station || (m.captain && size > 3))
  )
}

export interface Member {
  id: string
  name: string
  kind: "player" | "spectator" | "gm"
  team: Team | null
  captain: boolean
  vote: string | null
  station: StationId | null
}
export function isSeatedPlayer(member: Member): member is Member & { team: Team } {
  return member.kind === "player" && member.team !== null
}

export type PlayMode = "local" | "remote"
export type SonarReport = "sonarContact" | "sonarNoise"
export interface Execution {
  ownDepthChange?: "dive" | "rise"
  at: number
  cast: RadioCast
  turn: number
  team: Team
  actions: CommsAction[]
  impacts?: Record<number, "hit" | "sunk">
  sonarReports?: SonarReport[]
  clanks: number
  summary: string
}
export interface RoomView {
  playMode: PlayMode
  executions: Execution[]
  code: string
  mode: TeamMode
  crewSize: CrewSize
  spyMode: boolean
  isSpy: boolean
  open: boolean
  members: Member[]
  size: BoardSize
  phase: "setup" | "playing" | "finished"
  ready: Record<Team, boolean>
  deployment?: Deployment
  fixedTeam: Team | null
  turn: TurnView | null
  finalCharts?: TurnView["charts"]
  result: MatchResult | null
  me: string
}

export interface CrewScore {
  ships: number
  squares: number
}
export interface MatchResult {
  spyVictory?: "crew" | "sabotage"
  scores: Record<Team, CrewScore>
  lostSub: Team | null
  winner: Team | null
  reason: "submarine" | "convoy" | "ships" | "squares" | "draw" | "forfeit" | "scuttle"
}

export interface OrderChoice {
  id: string
  label: string
  targets?: number[]
}

type ChartHull = Pose & { hull: Hull }

export interface DamageChartView {
  noise?: NoiseClue
  hits: number[]
  misses: number[]
  wrecks: number[]
  sunkHulls: ChartHull[]
  damagedHulls?: ChartHull[]
  impact?: { at: number; ageMs: number; cells: number[] }
}

export type Depth = "periscope" | "dive"

export interface NoiseClue {
  x: number
  y: number
  depth: Depth
}

export const noiseAreaSize = 4

export interface SurfaceTrack {
  hull: Exclude<Hull, "submarine">
  cells: number[]
}

export interface TurnView {
  ownDepth?: Depth
  number: number
  team: Team
  seconds: number
  roundLimit: number
  deadline: number | null
  revision?: number
  lastTurn: string | null
  charts: Record<Team, DamageChartView>
  orders?: { id: number; label: string }[]
  choices?: OrderChoice[]
  sonar?: string
  spectatorSonar?: { team: Team; reading: string; lastKnown: boolean }[]
  surfaceTracks?: SurfaceTrack[]
  canSabotage?: boolean
}

export function gridLabel(cell: number, size: BoardSize) {
  return String.fromCharCode(65 + (cell % size)) + (Math.floor(cell / size) + 1)
}
