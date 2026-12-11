import liner from "../assets/sprites/cargo-liner.png"
import escort from "../assets/sprites/escort.png"
import freighter from "../assets/sprites/freighter.png"
import submarine from "../assets/sprites/submarine.png"
import tanker from "../assets/sprites/tanker.png"
import type { Hull } from "./fleet"

export const shipSprites: Record<Hull, string> = {
  submarine,
  freighter,
  tanker,
  escort,
  "cargo-liner": liner,
}
