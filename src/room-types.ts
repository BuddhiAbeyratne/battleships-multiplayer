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
  me: string
}
