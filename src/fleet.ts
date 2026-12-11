import type { Depth } from "./room-types.ts"

export const offeredBoardSizes = [7, 12] as const
export type BoardSize = 6 | 10 | (typeof offeredBoardSizes)[number]
export const boardOptions = offeredBoardSizes.map((value) => ({
  value,
  label: `${value} × ${value}`,
}))
export const lengths = {
  submarine: 3,
  escort: 2,
  freighter: 3,
  tanker: 4,
  "cargo-liner": 5,
} as const
export type Hull = keyof typeof lengths
export interface Pose {
  x: number
  y: number
  vertical: boolean
}
export interface Deployment {
  poses: Pose[]
  revision: number
  ready: boolean
}
const smallFleet: Hull[] = [
  "submarine",
  "cargo-liner",
  "tanker",
  "tanker",
  "freighter",
  "freighter",
]
const largeFleet: Hull[] = [
  "submarine",
  "cargo-liner",
  "tanker",
  "freighter",
  "freighter",
  "escort",
]
export const fleets: Record<BoardSize, Hull[]> = {
  6: smallFleet,
  7: smallFleet,
  10: largeFleet,
  12: largeFleet,
}
const smallRules = { missiles: 3, rounds: 4, sonar: 2 }
const largeRules = { missiles: 5, rounds: 9, sonar: 3 }
export function boardRules(size: BoardSize) {
  return size === 6 || size === 7 ? smallRules : largeRules
}

export function squares(p: Pose, hull: Hull) {
  return Array.from({ length: lengths[hull] }, (_, i) => ({
    x: p.x + (p.vertical ? 0 : i),
    y: p.y + (p.vertical ? i : 0),
  }))
}
export function legalLayout(size: BoardSize, poses: unknown): poses is Pose[] {
  if (!Array.isArray(poses) || poses.length !== fleets[size].length) return false
  const used = new Set<number>()
  return poses.every(
    (p, i) =>
      p &&
      Number.isInteger(p.x) &&
      Number.isInteger(p.y) &&
      typeof p.vertical === "boolean" &&
      squares(p, fleets[size][i]).every(({ x, y }) => {
        const cell = x + size * y
        if (x < 0 || x >= size || y < 0 || y >= size || used.has(cell)) return false
        used.add(cell)
        return true
      }),
  )
}

const presets = {
  6: [
    [0, 4, 0],
    [0, 0, 0],
    [5, 1, 1],
    [0, 2, 0],
    [3, 3, 1],
    [0, 5, 0],
  ],
  7: [
    [1, 3, 0],
    [0, 0, 0],
    [6, 1, 1],
    [0, 1, 0],
    [4, 3, 1],
    [1, 6, 0],
  ],
  10: [
    [2, 4, 0],
    [1, 1, 0],
    [5, 7, 0],
    [7, 1, 1],
    [2, 9, 0],
    [0, 6, 1],
  ],
  12: [
    [3, 5, 0],
    [1, 1, 0],
    [6, 8, 0],
    [9, 2, 1],
    [3, 10, 0],
    [1, 7, 1],
  ],
}

export function presetLayout(size: BoardSize): Pose[] {
  return presets[size].map(([x, y, v]) => ({ x, y, vertical: Boolean(v) }))
}

export function startingLayout(size: BoardSize): Pose[] {
  const flipX = Math.random() < 0.5,
    flipY = Math.random() < 0.5,
    transpose = Math.random() < 0.5
  return presetLayout(size).map(({ x, y, vertical: v }, i) => {
    const length = lengths[fleets[size][i]]
    if (flipX) x = size - x - (v ? 1 : length)
    if (flipY) y = size - y - (v ? length : 1)
    return transpose ? { x: y, y: x, vertical: !v } : { x, y, vertical: v }
  })
}

export type NavigationOrder = { kind: "depth" } | { kind: "move"; hull: number; target: number }

export function plotNavigation(
  size: BoardSize,
  initial: Pose[],
  depth: Depth,
  course: NavigationOrder[],
) {
  const poses = [...initial]
  const cells = (hull: number, pose: Pose) => squares(pose, fleets[size][hull])
  const reserved = poses.map((pose, i) => new Set(cells(i, pose).map(({ x, y }) => y * size + x)))
  function targets(hull: number) {
    const pose = poses[hull]
    const blocked = new Set<number>()
    for (const [i, footprint] of reserved.entries()) {
      if (i === hull || (depth === "dive" && (hull === 0 || i === 0))) continue
      for (const cell of footprint) blocked.add(cell)
    }
    const result: number[] = []
    for (const forward of [-1, 1]) {
      for (const sideways of [-1, 0, 1]) {
        const x = pose.x + (pose.vertical ? sideways : forward)
        const y = pose.y + (pose.vertical ? forward : sideways)
        if (
          cells(hull, { ...pose, x, y }).every(
            (p) =>
              p.x >= 0 && p.y >= 0 && p.x < size && p.y < size && !blocked.has(p.y * size + p.x),
          )
        )
          result.push(y * size + x)
      }
    }
    return result
  }
  const canChangeDepth = () => depth === "periscope" || legalLayout(size, poses)
  for (const order of course) {
    if (order.kind === "depth") {
      if (!canChangeDepth()) return null
      depth = depth === "dive" ? "periscope" : "dive"
      // A rising submarine reserves only its current footprint on the surface.
      reserved[0] = new Set(cells(0, poses[0]).map(({ x, y }) => y * size + x))
    } else {
      const { hull, target } = order
      if (!targets(hull).includes(target)) return null
      poses[hull] = { ...poses[hull], x: target % size, y: Math.floor(target / size) }
      for (const p of cells(hull, poses[hull])) reserved[hull].add(p.y * size + p.x)
    }
  }
  return { poses, depth, canChangeDepth: canChangeDepth(), targets }
}
