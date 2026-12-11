export const hulls = { submarine: 3, escort: 2, freighter: 3, tanker: 4, "cargo-liner": 5 }
export const presets = {
  6: { missiles: 3, rounds: 4, minutes: 15 },
  10: { missiles: 5, rounds: 9, minutes: 30 },
}
export const tubeCount = { torpedoes: 2, missiles: 1, sonar: 1 }
export const layouts = {
  6: {
    sub: [0, 4],
    convoy: [
      ["cargo-liner", 0, 0],
      ["tanker", 5, 1, true],
      ["tanker", 0, 2],
      ["freighter", 3, 3, true],
      ["freighter", 0, 5],
    ],
  },
  10: {
    sub: [2, 4],
    convoy: [
      ["cargo-liner", 1, 1],
      ["freighter", 7, 1, true],
      ["escort", 0, 6, true],
      ["tanker", 5, 7],
      ["freighter", 2, 9],
    ],
  },
}
export const stations = {
  sonar: [
    "Sonar",
    "Hydrophone plot",
    "Enemy waters",
    "Read the scan at the selected depth. Sonar shares confirmed hull damage with Weps.",
  ],
  pilot: [
    "Pilot",
    "Navigation plot",
    "Own waters",
    "At periscope depth, you can see the underside of convoy ships. Diving takes them out of view.",
  ],
  torpedoes: [
    "Torpedoes",
    "Torpedo control",
    "Enemy waters",
    "Load both tubes with one order. Set a target and fire each tube separately.",
  ],
  missiles: [
    "Missiles",
    "Missile control",
    "Enemy waters",
    "One missile order per crew turn. Load the empty tube, fire a missile loaded on an earlier turn, or hold it.",
  ],
  captain: [
    "Captain",
    "Convoy plot",
    "Own waters",
    "Authorize crew orders, move a friendly convoy ship, or call an arrest hearing. Each uses one of four actions.",
  ],
}
export const unit = 16,
  pad = 12
export const letter = (x) => String.fromCharCode(65 + x)
export const coord = (x, y) => letter(x) + (y + 1)
export const vesselName = (id) =>
  ({ "cargo-liner": "Cargo liner", escort: "Escort", freighter: "Freighter", tanker: "Tanker" })[id]
export const directions = [
  ["Astern to northwest", "↖", -1, -1],
  ["Ahead to northeast", "↗", 1, -1],
  ["Astern", "←", -1, 0],
  ["Ahead", "→", 1, 0],
  ["Astern to southwest", "↙", -1, 1],
  ["Ahead to southeast", "↘", 1, 1],
]
export const depthLabel = (value) => (value === "dive" ? "Dive depth" : "Periscope depth")
export function shipBox([id, x, y, v], dx = 0, dy = 0) {
  return { x: x + dx, y: y + dy, w: v ? 1 : hulls[id], h: v ? hulls[id] : 1 }
}
export function overlaps(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
}
