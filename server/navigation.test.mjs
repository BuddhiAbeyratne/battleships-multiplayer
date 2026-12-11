import assert from "node:assert/strict"
import { test } from "node:test"
import { deserialize, serialize } from "node:v8"
import { fleets, legalLayout, lengths, presetLayout, startingLayout } from "../src/fleet.ts"
import { gridLabel } from "../src/room-types.ts"
import { applyCommand, createRoom, expireTurns, roomView } from "./rooms.ts"
import { legalChoices, resolveTurn, stageOrder, startBattle } from "./turns.ts"

const captain = { team: "HMS", kind: "player", captain: true, station: "pilot" }
function boardWith(size, poses = presetLayout(size)) {
  return { size, deployments: { HMS: { poses }, KMS: { poses: presetLayout(size) } } }
}

for (const size of [7, 12]) {
  test(`all eight ${size} × ${size} preset orientations give every hull a legal opening move`, (t) => {
    const random = t.mock.method(Math, "random")
    for (let mask = 0; mask < 8; mask++) {
      let bit = 0
      random.mock.mockImplementation(() => (mask & (1 << bit++) ? 0 : 0.9))
      const poses = startingLayout(size)
      assert.ok(legalLayout(size, poses))
      const board = boardWith(size, poses)
      const battle = startBattle(size, "HMS", 0, 0)
      for (const depth of ["periscope", "dive"]) {
        battle.fleets.HMS.depth = depth
        const choices = legalChoices(board, battle, captain)
        for (const i of poses.keys()) {
          assert.ok(choices.find((c) => c.id === "move-" + i)?.targets.length)
        }
      }
    }
  })
}

for (const [size, rounds, stock, sonar] of [
  [6, 4, 3, 2],
  [7, 4, 3, 2],
  [10, 9, 5, 3],
  [12, 9, 5, 3],
]) {
  test(`saved ${size} × ${size} match resumes with its geometry, supply, sonar and clock`, () => {
    const room = createRoom("AAAAAA", "gm", {}, { name: "GM", mode: "choose" })
    const legacyOrCurrent = boardWith(size)
    Object.assign(room, legacyOrCurrent, {
      phase: "playing",
      battle: startBattle(size, "HMS", 90, 0),
    })
    room.members.set("pilot", { ...captain, id: "pilot", name: "Pilot", vote: null })
    room.members.set("enemy", { ...captain, team: "KMS", id: "enemy", name: "Enemy", vote: null })
    room.deployments.HMS.poses = startingLayout(size)
    const saved = deserialize(serialize(room))
    const view = roomView(saved, "pilot")
    assert.equal(view.size, size)
    assert.deepEqual(view.deployment.poses, room.deployments.HMS.poses)
    assert.equal(view.turn.deadline, 90000)
    assert.equal(view.turn.roundLimit, rounds)
    assert.equal(saved.battle.fleets.HMS.stock, stock)
    assert.deepEqual(
      fleets[size]
        .slice(1)
        .map((h) => lengths[h])
        .sort(),
      stock === 3 ? [3, 3, 4, 4, 5] : [2, 3, 3, 4, 5],
    )
    applyCommand(
      saved,
      "pilot",
      "stage",
      { turn: 1, revision: 0, choice: "load-sonar", target: null },
      100,
    )
    const ping = roomView(saved, "pilot").turn.choices.find(
      (choice) => choice.id === "sonar-0-dive",
    )
    assert.equal(ping.targets.length, (size - sonar + 1) ** 2)
    assert.equal(ping.targets.at(-1), (size - sonar) * (size + 1))
    assert.equal(gridLabel(size ** 2 - 1, size), { 6: "F6", 7: "G7", 10: "J10", 12: "L12" }[size])
    expireTurns(saved, 90000 * rounds * 2 - 1)
    assert.equal(saved.phase, "playing")
    expireTurns(saved, 90000 * rounds * 2)
    assert.equal(saved.phase, "finished")
    assert.equal(saved.battle.executions.length, rounds * 2)
  })
}

test("new rooms default to seven squares per side and reject retired sizes", () => {
  const create = (data) => createRoom("AAAAAA", "gm", data, { name: "GM", mode: "choose" })
  assert.equal(create({}).size, 7)
  for (const size of [6, 10, 8, "12"]) assert.throws(() => create({ size }), /board/)
})

test("live orders check each layer in queue order and resolve hits at the selected depth", () => {
  const size = 7
  const board = boardWith(size)
  const battle = startBattle(size, "HMS", 0, 0)
  const stage = (id, target = null) =>
    stageOrder(board, battle, { ...captain, team: battle.team }, id, target)
  const resolve = () => resolveTurn(board, battle, false, 0, {})
  const under = 3 * size + 2
  assert.equal(stage("move-0", under), false)
  assert.equal(stage("depth"), true)
  assert.equal(stage("move-0", under), true)
  assert.equal(stage("depth"), false)
  assert.deepEqual(board.deployments.HMS.poses, presetLayout(size))
  resolve()
  assert.equal(battle.fleets.HMS.depth, "dive")
  assert.equal(board.deployments.HMS.poses[0].x, 2)
  assert.equal(stage("depth"), false)
  battle.team = "KMS"
  const overlap = 3 * size + 4
  assert.ok(stage("load-torpedoes"))
  assert.ok(stage("torpedoes-0-periscope", overlap))
  assert.ok(stage("torpedoes-1-dive", overlap))
  resolve()
  assert.deepEqual(battle.fleets.HMS.damage[0], [2])
  assert.deepEqual(battle.fleets.HMS.damage[4], [0])
  battle.team = "HMS"
  assert.ok(stage("move-0", 3 * size + 1))
  assert.ok(stage("depth"))
  resolve()
  assert.equal(battle.fleets.HMS.depth, "periscope")
  assert.ok(legalLayout(size, board.deployments.HMS.poses))
})

test("a convoy can cross over a dived boat and must clear its last square before it rises", () => {
  const size = 7
  const board = boardWith(size)
  const battle = startBattle(size, "HMS", 0, 0)
  const stage = (id, target = null) => stageOrder(board, battle, captain, id, target)
  const over = 2 * size + 3
  assert.equal(stage("move-4", over), false)
  assert.ok(stage("depth"))
  assert.ok(stage("move-4", over))
  resolveTurn(board, battle, false, 0, {})
  assert.equal(stage("depth"), false)
  assert.ok(stage("move-4", 3 * size + 4))
  assert.ok(stage("depth"))
  resolveTurn(board, battle, false, 0, {})
  assert.ok(legalLayout(size, board.deployments.HMS.poses))
})
