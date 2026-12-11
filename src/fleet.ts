export type BoardSize = 6 | 10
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
export const fleets: Record<BoardSize, Hull[]> = {
  6: ["submarine", "cargo-liner", "tanker", "tanker", "freighter", "freighter"],
  10: ["submarine", "cargo-liner", "tanker", "freighter", "freighter", "escort"],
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

export function startingLayout(size: BoardSize): Pose[] {
  // Mirror a legal preset independently for each crew. Captains can reposition every hull.
  const poses =
    size === 6
      ? [
          [0, 4, 0],
          [0, 0, 0],
          [5, 1, 1],
          [0, 2, 0],
          [3, 3, 1],
          [0, 5, 0],
        ]
      : [
          [2, 4, 0],
          [1, 1, 0],
          [5, 7, 0],
          [7, 1, 1],
          [2, 9, 0],
          [0, 6, 1],
        ]
  const flipX = Math.random() < 0.5,
    flipY = Math.random() < 0.5,
    transpose = Math.random() < 0.5
  return poses.map(([x, y, v], i) => {
    const length = lengths[fleets[size][i]]
    if (flipX) x = size - x - (v ? 1 : length)
    if (flipY) y = size - y - (v ? length : 1)
    return transpose ? { x: y, y: x, vertical: !v } : { x, y, vertical: Boolean(v) }
  })
}
