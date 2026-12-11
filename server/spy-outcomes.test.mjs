import assert from "node:assert/strict"
import { test } from "node:test"
import { squares } from "../src/fleet.ts"
import { applyCommand, createRoom, expireTurns, roomView } from "./rooms.ts"
import { startBattle } from "./turns.ts"

function match({ size = 7, spyMode = true, first = "HMS" } = {}) {
  const room = createRoom("TEST", "gm", { size, spyMode }, { name: "GM", mode: "choose" })
  applyCommand(room, "watcher", "join", { kind: "spectator", name: "Watcher" })
  for (const team of ["HMS", "KMS"]) {
    for (const seat of ["captain", "pilot", "sonar", "weapons"]) {
      const key = team + seat
      applyCommand(room, key, "join", { kind: "player", name: key })
      const member = room.members.get(key)
      Object.assign(member, {
        team,
        captain: seat === "captain",
        station: seat === "captain" ? null : seat,
      })
      if (spyMode && seat === "pilot") room.spies.add(member.id)
    }
  }
  room.battle = startBattle(size, first, 0, 0)
  room.phase = "playing"
  const battle = room.battle
  function command(seat, action, data = {}) {
    applyCommand(room, battle.team + seat, action, {
      turn: battle.number,
      revision: battle.revision,
      ...data,
    })
  }
  const stage = (seat, choice, target = null, sabotage = false) =>
    command(seat, "stage", { choice, target, sabotage })
  const submit = () => command("captain", "submit")
  const view = (key) => roomView(room, key)
  const cells = (team, hull = 0) =>
    squares(room.deployments[team].poses[hull], hull === 0 ? "submarine" : "cargo-liner").map(
      ({ x, y }) => x + y * size,
    )
  return { room, command, stage, submit, view, cells }
}

for (const [size, first] of [
  [7, "KMS"],
  [12, "HMS"],
]) {
  test(`a deliberate clank and an accidental clank have the same private chart on the ${size} × ${size} board`, (t) => {
    t.mock.method(Math, "random", () => 0)
    const receiving = first === "HMS" ? "KMS" : "HMS"
    function play(sabotage) {
      const { room, command, stage, submit, view } = match({ size, first })
      submit()
      submit()
      if (size === 12) {
        const move = view(first + "pilot").turn.choices.find((c) => c.id === "move-0")
        stage("pilot", move.id, move.targets[0])
      }
      stage("pilot", "depth", null, sabotage)
      assert.equal(view(receiving + "pilot").turn.charts[receiving].noise, undefined)
      submit()
      const chart = view(receiving + "captain").turn.charts[receiving]
      const noise = chart.noise
      assert.deepEqual(Object.keys(noise).sort(), ["depth", "x", "y"])
      assert.equal(noise.depth, "dive")
      assert.ok(noise.x >= 0 && noise.y >= 0 && noise.x + 4 <= size && noise.y + 4 <= size)
      assert.ok(
        squares(room.deployments[first].poses[0], "submarine").some(
          ({ x, y }) => x >= noise.x && x < noise.x + 4 && y >= noise.y && y < noise.y + 4,
        ),
      )
      for (const [key, member] of room.members) {
        const snapshot = roomView(structuredClone(room), key)
        assert.deepEqual(
          snapshot.turn.charts[receiving].noise,
          member.team === receiving ? noise : undefined,
        )
        assert.equal(snapshot.turn.charts[first].noise, undefined)
        assert.equal(snapshot.executions.at(-1).clanks, 1)
        assert.doesNotMatch(JSON.stringify(snapshot), /sabotagedOnTurn|qualifyingSubHit/)
      }
      assert.throws(() => stage("weapons", "invalid"))
      assert.deepEqual(view(receiving + "sonar").turn.charts[receiving].noise, noise)
      if (sabotage) {
        stage("weapons", "load-torpedoes")
        assert.equal(view(receiving + "sonar").turn.charts[receiving].noise, undefined)
        command("captain", "undo")
        assert.equal(view(receiving + "sonar").turn.charts[receiving].noise, undefined)
      }
      submit()
      assert.equal(view(receiving + "sonar").turn.charts[receiving].noise, undefined)
      submit()
      assert.equal(view(receiving + "sonar").turn.charts[receiving].noise, undefined)
      return { noise, reports: view("gm").executions[3].sonarReports }
    }
    assert.deepEqual(play(true), play(false))
  })
}

for (const immediate of [true, false]) {
  test(`the losing spy shares the enemy submarine victory after a qualifying hit (${immediate ? "immediate" : "later"} sinking)`, (t) => {
    t.mock.method(Math, "random", () => 0.99)
    const { stage, submit, view, cells } = match()
    const hull = cells("HMS")
    submit()
    if (immediate) {
      stage("weapons", "load-torpedoes")
      stage("weapons", "torpedoes-0-periscope", hull[0])
      stage("weapons", "torpedoes-1-periscope", hull[1])
    }
    submit()
    stage("pilot", "depth", null, true)
    submit()
    stage("weapons", "load-torpedoes")
    stage("weapons", "torpedoes-0-dive", hull[2])
    submit()
    if (!immediate) {
      assert.equal(view("HMSpilot").result, null)
      submit()
      stage("weapons", "load-torpedoes")
      stage("weapons", "torpedoes-0-dive", hull[0])
      stage("weapons", "torpedoes-1-dive", hull[1])
      submit()
    }
    assert.equal(view("HMSpilot").result.spyVictory, "sabotage")
    assert.equal(view("KMSpilot").result.spyVictory, "crew")
    for (const key of ["HMSsonar", "KMScaptain", "watcher", "gm"]) {
      const { result } = view(key)
      assert.equal(result.winner, "KMS")
      assert.equal(result.reason, "submarine")
      assert.equal(Object.hasOwn(result, "spyVictory"), false)
    }
  })
}

for (const reply of [
  "convoy",
  "wrong depth",
  "repeat",
  "pinger",
  "pass",
  "random clank",
  "expired sabotage",
  "undone sabotage",
]) {
  test(`a later submarine sinking gives no enemy spy victory after ${reply}`, (t) => {
    t.mock.method(Math, "random", () => (reply === "random clank" ? 0 : 0.99))
    const { room, command, stage, submit, view, cells } = match()
    const hull = cells("HMS")
    submit()
    stage("weapons", "load-torpedoes")
    stage("weapons", "torpedoes-0-periscope", hull[0])
    stage("sonar", "load-sonar")
    submit()
    stage("pilot", "depth", null, reply !== "random clank")
    let depth = "dive"
    if (reply === "expired sabotage") {
      room.battle.deadline = 100
      expireTurns(room, 100)
      depth = "periscope"
    } else {
      if (reply === "undone sabotage") {
        command("captain", "undo")
        depth = "periscope"
      }
      submit()
    }
    if (reply === "pinger") {
      const x = Math.min(hull[1] % room.size, room.size - 2),
        y = Math.min(Math.floor(hull[1] / room.size), room.size - 2)
      stage("sonar", "sonar-0-dive", x + y * room.size)
    } else if (reply !== "pass") {
      const aim = reply === "convoy" ? cells("HMS", 1)[0] : reply === "repeat" ? hull[0] : hull[1]
      const aimDepth = reply === "wrong depth" || reply === "convoy" ? "periscope" : depth
      stage("weapons", "torpedoes-1-" + aimDepth, aim)
    }
    submit()
    submit()
    stage("weapons", "load-torpedoes")
    stage("weapons", "torpedoes-0-" + depth, hull[1])
    stage("weapons", "torpedoes-1-" + depth, hull[2])
    submit()
    assert.equal(view("HMSpilot").result.reason, "submarine")
    assert.equal(view("HMSpilot").result.spyVictory, undefined)
    assert.equal(view("KMSpilot").result.spyVictory, "crew")
  })
}

test("sabotage is restricted to a spy's eligible station order from round two", () => {
  for (const spyMode of [true, false]) {
    const { stage, submit, view } = match({ spyMode })
    assert.throws(() => stage("pilot", "depth", null, true), /Sabotage is unavailable/)
    submit()
    submit()
    assert.throws(() => stage("weapons", "load-torpedoes", null, true), /Sabotage is unavailable/)
    if (!spyMode) {
      assert.equal(view("HMSpilot").turn.canSabotage, undefined)
      assert.throws(() => stage("pilot", "depth", null, true), /Sabotage is unavailable/)
    } else {
      assert.throws(() => stage("pilot", "load-torpedoes", null, true), /available station order/)
      stage("pilot", "depth", null, true)
      assert.throws(() => stage("pilot", "move-0", null, true), /Sabotage is unavailable/)
    }
  }
})

test("a qualifying hit only shares an enemy victory after the submarine sinks in battle", () => {
  const { room, stage, submit, view, cells } = match()
  submit()
  submit()
  stage("pilot", "depth", null, true)
  submit()
  stage("weapons", "load-torpedoes")
  stage("weapons", "torpedoes-0-dive", cells("HMS")[0])
  submit()
  for (const [reason, score] of [
    ["squares", { ships: 0, squares: 1 }],
    ["convoy", { ships: 5, squares: 19 }],
    ["scuttle", null],
    ["submarine", { ships: 0, squares: 0 }],
  ]) {
    const restored = structuredClone(room)
    if (score)
      applyCommand(restored, "gm", "finish", {
        lostSub: reason === "submarine" ? "HMS" : null,
        KMS: score,
        HMS: { ships: 0, squares: 0 },
      })
    else applyCommand(restored, "HMScaptain", "leave", { phase: "playing" })
    assert.equal(roomView(restored, "HMSpilot").result.reason, reason)
    assert.equal(roomView(restored, "HMSpilot").result.spyVictory, undefined)
    assert.equal(roomView(restored, "KMSpilot").result.spyVictory, "crew")
  }
  assert.equal(view("HMSpilot").result, null)
})

test("a pinger launch can cause a malfunction on a turn with only launches", (t) => {
  const { stage, submit, view } = match()
  stage("weapons", "load-torpedoes")
  stage("weapons", "load-missiles")
  stage("sonar", "load-sonar")
  submit()
  submit()
  stage("weapons", "torpedoes-0-dive", 0)
  stage("weapons", "torpedoes-1-dive", 1)
  stage("weapons", "missiles-0-periscope", 0)
  stage("sonar", "sonar-0-dive", 0)
  t.mock.method(Math, "random", () => 0)
  submit()
  const reply = view("KMSweapons")
  assert.equal(reply.executions.at(-1).clanks, 1)
  assert.equal(reply.turn.charts.KMS.noise.depth, "periscope")
})
