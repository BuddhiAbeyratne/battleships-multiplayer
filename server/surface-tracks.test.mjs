import assert from "node:assert/strict"
import { test } from "node:test"
import { fleets, lengths, squares, startingLayout } from "../src/fleet.ts"
import { startBattle, turnView } from "./turns.ts"

for (const size of [6, 7, 10, 12]) {
  test(`Sonar applies the strict majority to each hull independently on the ${size} × ${size} board`, () => {
    const poses = startingLayout(size)
    const board = { size, deployments: { HMS: { poses }, KMS: { poses: startingLayout(size) } } }
    const battle = startBattle(size, "HMS", 0, 0)
    const operator = { kind: "player", station: "sonar", team: "KMS" }
    const read = () => turnView(board, battle, operator, false, null).surfaceTracks
    const expected = []
    for (const [i, hull] of fleets[size].entries()) {
      const length = lengths[hull]
      const damage = battle.fleets.HMS.damage[i]
      for (let offset = 0; offset < Math.floor(length / 2); offset++) damage.push(offset)
      assert.deepEqual(read(), expected)
      damage.push(damage.length)
      if (hull !== "submarine" && damage.length < length) {
        expected.push({ hull, cells: squares(poses[i], hull).map(({ x, y }) => y * size + x) })
      }
      assert.deepEqual(read(), expected)
    }
  })
}
