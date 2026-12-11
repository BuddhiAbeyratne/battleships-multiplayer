import type { BoardSize, Deployment } from "./fleet.ts"
export const stationNames = { captain: "Captain", pilot: "Pilot", sonar: "Sonar", torpedoes: "Torpedoes", missiles: "Missiles" } as const
export type StationId = keyof typeof stationNames
export type Team = "HMS" | "KMS"
export type TeamMode = "random" | "choose"
export interface Member {
  id: string
  name: string
  kind: "player" | "spectator" | "gm"
  team: Team | null
  station: StationId | null
}
export interface RoomView {
  code: string
  mode: TeamMode
  open: boolean
  members: Member[]
  size: BoardSize
  phase: "setup" | "playing" | "finished"
  ready: Record<Team, boolean>
  deployment?: Deployment
  fixedTeam: Team | null
  result: MatchResult | null
  me: string
}

export interface CrewScore { ships: number; squares: number }
export interface MatchResult {
  scores: Record<Team, CrewScore>
  lostSub: Team | null
  winner: Team | null
  reason: "submarine" | "convoy" | "ships" | "squares" | "draw"
}
