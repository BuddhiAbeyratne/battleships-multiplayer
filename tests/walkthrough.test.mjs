import assert from "node:assert/strict"
import { test } from "node:test"

// Each walkthrough document owns a fresh module instance and its match timers.
function openWalkthrough(t) {
  return import(`../src/walkthrough/practice-game.js?scenario=${encodeURIComponent(t.name)}`)
}

test("station actions update the same practice match and the spectator snapshot stays public", async (t) => {
  const game = await openWalkthrough(t)
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 10000 })
  game.resetSize(12)
  game.chooseStation("captain")
  game.togglePermission("sonar", -1)
  game.togglePermission("sonar", 0)
  assert.equal(game.freeActions(), 2)

  game.chooseStation("sonar")
  game.loadPinger()
  game.selectPing(5, 4)
  game.releasePinger()
  assert.equal(game.tubes.sonar[0].firing, true)

  game.chooseStation("captain")
  game.commitTurn()
  assert.equal(game.pingerReading.type, "contact")
  assert.equal(game.publicSnapshot().active, 1)
  assert.deepEqual(Object.keys(game.publicSnapshot().boards[0]).sort(), [
    "hits",
    "misses",
    "size",
    "wrecks",
  ])

  t.mock.timers.tick(4500)
  assert.equal(game.pingerReading.stale, true)
  assert.equal(game.publicSnapshot().active, 0)
  assert.equal(game.freeActions(), 4)
})

test("a crew can retain a nominee at a timed hearing and return to the match", async (t) => {
  const game = await openWalkthrough(t)
  t.mock.timers.enable({ apis: ["setInterval", "setTimeout", "Date"], now: 10000 })
  game.resetSize(7)
  game.chooseStation("captain")
  game.setSpyMode(false)
  game.toggleArrest()
  assert.equal(game.suspect, null)

  game.setSpyMode(true)
  game.toggleArrest()
  const nominee = game.suspect
  game.commitTurn()
  assert.equal(game.publicSnapshot().phase, "Judgment in progress")
  game.chooseVerdict(true)
  assert.equal(game.hearing.eject, false)
  t.mock.timers.tick(30000)
  game.chooseVerdict(true)
  assert.equal(game.hearing.eject, true)
  game.chooseVerdict(false)
  t.mock.timers.tick(30000)
  assert.equal(game.hearing, null)
  assert.equal(game.ejected.has(nominee), false)
  assert.match(game.results, /retained/)
})

test("practice pilot holds current depth until the captain resolves the queued change", async (t) => {
  const game = await openWalkthrough(t)
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 10000 })
  game.resetSize(7)
  for (const [from, to] of [
    ["periscope", "dive"],
    ["dive", "periscope"],
  ]) {
    game.chooseStation("pilot")
    game.choosePilotDepth(true)
    assert.equal(game.pendingDepth(), null)
    game.chooseStation("captain")
    game.requestDepth()
    game.chooseStation("pilot")
    assert.equal(game.nextDepth(), to)
    game.choosePilotDepth(true)
    game.choosePilotDepth(false)
    assert.equal(game.pendingDepth(), null)
    game.choosePilotDepth(true)
    game.choosePilotDepth(true)
    assert.equal(game.pendingDepth(), to)
    assert.equal(game.stationDepth.pilot, from)
    assert.equal(game.queuedOrders().length, 1)
    game.chooseStation("captain")
    game.commitTurn()
    game.commitTurn()
    assert.equal(game.stationDepth.pilot, to)
    assert.equal(game.pendingDepth(), null)
    assert.equal(game.publicSnapshot().ownDepth, undefined)
    t.mock.timers.tick(4500)
  }
})

test("practice enforces dive, move under, move clear, rise and dependent edits", async (t) => {
  const game = await openWalkthrough(t)
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 10000 })
  game.resetSize(7)
  function authorize() {
    game.chooseStation("captain")
    game.requestDepth()
    game.requestPilot()
    game.chooseStation("pilot")
  }
  authorize()
  game.plotMove(1, 0)
  assert.deepEqual(game.helm(), [0, 0])
  game.choosePilotDepth(true)
  game.plotMove(1, 0)
  game.choosePilotDepth(false)
  assert.equal(game.pendingDepth(), "dive")
  game.chooseStation("captain")
  game.requestDepth()
  assert.equal(game.depthAllowed, true)
  game.commitTurn()
  t.mock.timers.tick(4500)
  assert.deepEqual(game.subPosition, [2, 3])
  assert.equal(game.stationDepth.pilot, "dive")
  authorize()
  game.choosePilotDepth(true)
  assert.equal(game.pendingDepth(), null)
  game.plotMove(-1, 0)
  game.choosePilotDepth(true)
  game.clearHelm()
  assert.deepEqual(game.helm(), [-1, 0])
  game.commitTurn()
  assert.deepEqual(game.subPosition, [1, 3])
  assert.equal(game.stationDepth.pilot, "periscope")
})

test("practice convoy can move over a dived boat and clear the way for its rise", async (t) => {
  const game = await openWalkthrough(t)
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 10000 })
  game.resetSize(7)
  game.chooseStation("captain")
  game.selectShip(3)
  game.moveShip("D3")
  assert.equal(game.convoyOrders().length, 0)
  game.requestDepth()
  game.chooseStation("pilot")
  game.choosePilotDepth(true)
  game.chooseStation("captain")
  game.moveShip("D3")
  assert.equal(game.convoyOrders().length, 1)
  game.commitTurn()
  t.mock.timers.tick(4500)
  game.requestDepth()
  game.chooseStation("pilot")
  game.choosePilotDepth(true)
  assert.equal(game.pendingDepth(), null)
  game.chooseStation("captain")
  game.moveShip("E4")
  game.chooseStation("pilot")
  game.choosePilotDepth(true)
  game.chooseStation("captain")
  game.undoShip()
  assert.equal(game.convoyOrders().length, 1)
  game.commitTurn()
  assert.equal(game.stationDepth.pilot, "periscope")
})
