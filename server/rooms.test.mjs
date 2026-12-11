import assert from "node:assert/strict"
import { randomBytes } from "node:crypto"
import { once } from "node:events"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { after, before, test } from "node:test"
import { cloudflare } from "@cloudflare/vite-plugin"
import { createServer } from "vite"
import { playbackTimeline } from "../src/radio-playback.ts"
import { gridLabel } from "../src/room-types.ts"

let server, origin, state
async function start() {
  server = await createServer({
    configFile: false,
    plugins: [cloudflare({ persistState: { path: state }, inspectorPort: false })],
    server: { host: "127.0.0.1", port: 0 },
    logLevel: "warn",
  })
  await server.listen()
  origin = server.resolvedUrls.local[0]
}
before(async () => {
  state = await mkdtemp(join(tmpdir(), "battleships-test-"))
  await start()
})
after(async () => {
  await server?.close()
  if (state) await rm(state, { recursive: true, force: true })
})

async function call(key, path, body, headers = {}) {
  const response = await fetch(new URL("/api/rooms" + path, origin), {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", ...headers },
    body: body ? JSON.stringify(body) : undefined,
  })
  return { status: response.status, ...(await response.json()) }
}
const guest = () => randomBytes(24).toString("hex")

async function staffCrew(call, path, team, size, captain = guest()) {
  const keys = [captain, ...Array.from({ length: size - 1 }, guest)]
  let memberId
  for (const [i, key] of keys.entries()) {
    await call(key, path + "/join", { name: team + i, kind: "player" })
    const view = await call(key, path + "/team", { team })
    assert.equal(view.status, 200)
    if (i === 0) memberId = view.me
  }
  for (const key of keys.slice(0, Math.floor(size / 2) + 1)) {
    assert.equal((await call(key, path + "/captain", { candidate: memberId })).status, 200)
  }
  return keys
}
async function assignStations(call, path, keys) {
  const roles =
    keys.length === 5 ? ["pilot", "sonar", "torpedoes", "missiles"] : ["pilot", "sonar", "weapons"]
  const operators = keys.length === 3 ? keys : keys.slice(1)
  for (const [i, key] of operators.entries()) {
    assert.equal((await call(key, path + "/station", { station: roles[i] })).status, 200)
  }
}

test("room events notify other tabs after a command and revoke closed subscriptions", {
  timeout: 45000,
}, async (t) => {
  const gm = guest()
  const player = guest()
  const path = "/" + (await call(gm, "", { name: "GM", mode: "choose" })).code
  const url = new URL("/api/rooms" + path + "/events", origin)
  url.protocol = "ws:"
  function connect(key, client) {
    const socket = new WebSocket(url, ["room-events", `guest.${key}.${client}`])
    t.after(() => socket.close())
    return socket
  }
  const event = (socket, type) =>
    new Promise((resolve) => socket.addEventListener(type, resolve, { once: true }))
  const client = randomBytes(16).toString("hex")
  await event(connect(player, client), "error")
  const sender = connect(gm, client)
  await event(sender, "open")
  const other = connect(gm, randomBytes(16).toString("hex"))
  await event(other, "open")
  const pong = event(other, "message")
  other.send("ping")
  assert.equal((await pong).data, "pong")
  const received = []
  sender.onmessage = (e) => received.push(e.data)
  const changed = event(other, "message")
  await call(gm, path + "/open", { mode: "choose" }, { "X-Room-Client": client })
  assert.equal((await changed).data, "room-changed")
  assert.equal((await call(gm, path)).open, true)
  assert.deepEqual(received, [])
  await call(player, path + "/join", { name: "Player", kind: "player" })
  const seat = connect(player, client)
  await event(seat, "open")
  const seatClosed = event(seat, "close")
  const left = event(seat, "message")
  await call(player, path + "/leave", {})
  assert.equal((await left).data, "room-changed")
  assert.equal((await call(player, path)).status, 403)
  const roomClosed = event(other, "close")
  const closed = event(other, "message")
  await call(gm, path + "/leave", {})
  assert.equal((await closed).data, "room-changed")
  assert.deepEqual(
    (await Promise.all([seatClosed, roomClosed])).map((e) => e.code),
    [4001, 4001],
  )
  assert.equal((await call(gm, path)).status, 404)
})

for (const mode of ["random", "choose"]) {
  test(mode + " room admits guests before assignment and protects reserved seats", async () => {
    const gm = guest(),
      watcher = guest(),
      players = Array.from({ length: 5 }, guest)
    const created = await call(gm, "", { name: "GM", mode })
    const room = "/" + created.code
    for (const [i, key] of players.entries())
      await call(key, room + "/join", { name: "Player " + i, kind: "player" })
    await call(watcher, room + "/join", { name: "Viewer", kind: "spectator" })
    assert.equal((await call(players[0], room + "/open", { mode })).status, 403)
    assert.ok((await call(gm, room)).members.every((m) => !m.team))
    const view = await call(gm, room + "/open", { mode })
    assert.equal(view.members.find((m) => m.kind === "spectator").team, null)
    assert.equal((await call(watcher, room + "/team", { team: "HMS" })).status, 403)
    if (mode === "random") {
      assert.equal(view.members.filter((m) => m.team).length, 5)
      assert.ok([2, 3].includes(view.members.filter((m) => m.team === "HMS").length))
      assert.equal((await call(players[0], room + "/team", { team: "KMS" })).status, 403)
    } else {
      assert.ok(view.members.every((m) => !m.team))
      for (const [i, key] of players.entries())
        await call(key, room + "/team", { team: i < 3 ? "HMS" : "KMS" })
    }
    assert.equal((await call(players[0], room + "/station", { station: "pilot" })).status, 409)
    const rejoined = await call(players[0], room + "/join", { name: "Again", kind: "player" })
    assert.equal(rejoined.members.length, 7)
    assert.equal((await call(players[0], room)).me, rejoined.me)
    await call(players[0], room + "/leave", {})
    const late = await call(guest(), room + "/join", { name: "Late", kind: "player" })
    assert.equal(Boolean(late.members.find((m) => m.id === late.me).team), mode === "random")
    await call(gm, room + "/leave", {})
    assert.equal((await call(watcher, room)).status, 404)
  })
}

for (const size of [7, 12]) {
  test(
    size +
      " × " +
      size +
      " deployment is private, collision-free and revision checked through publication",
    async () => {
      const gm = guest(),
        red = guest(),
        blue = guest(),
        watcher = guest()
      const path =
        "/" + (await call(gm, "", { name: "GM", mode: "choose", size, crewSize: 3 })).code
      await call(gm, path + "/open", { mode: "choose" })
      await call(watcher, path + "/join", { name: "Observer", kind: "spectator" })
      const hms = await staffCrew(call, path, "HMS", 3, red)
      assert.equal((await call(red, path + "/station", { station: "pilot" })).status, 409)
      const kms = await staffCrew(call, path, "KMS", 3, blue)
      for (const keys of [hms, kms]) await assignStations(call, path, keys)
      assert.equal((await call(hms[1], path + "/station", { station: "pilot" })).status, 409)
      assert.equal((await call(hms[1], path)).deployment, undefined)
      for (const [key, team] of [
        [red, "HMS"],
        [blue, "KMS"],
      ]) {
        const captain = await call(key, path)
        const fleet = captain.deployment.poses
        assert.equal(
          (await call(key, path + "/team", { team: team === "HMS" ? "KMS" : "HMS" })).status,
          409,
        )
        assert.equal(
          (await call(watcher, path + "/deploy", { poses: fleet, revision: 0, ready: true }))
            .status,
          403,
        )
        for (const invalid of [
          [{ ...fleet[0], x: size }, ...fleet.slice(1)],
          [{ ...fleet[1] }, ...fleet.slice(1)],
        ]) {
          assert.equal(
            (await call(key, path + "/deploy", { poses: invalid, revision: 0, ready: true }))
              .status,
            400,
          )
        }
        assert.equal(
          (await call(key, path + "/deploy", { poses: fleet, revision: 0, ready: true })).status,
          200,
        )
        assert.equal(
          (await call(key, path + "/deploy", { poses: fleet, revision: 0, ready: false })).status,
          409,
        )
        if (key === red) assert.equal((await call(gm, path + "/start", {})).status, 409)
      }
      for (const key of [watcher, gm]) {
        const snapshot = await call(key, path)
        assert.equal(snapshot.deployment, undefined)
        assert.ok(!JSON.stringify(snapshot).includes('"poses"'))
      }
      assert.equal((await call(gm, path + "/start", {})).phase, "playing")
      const payload = {
        HMS: { ships: 1, squares: 6 },
        KMS: { ships: 1, squares: 5 },
        lostSub: null,
      }
      assert.equal((await call(red, path + "/finish", payload)).status, 403)
      assert.equal(
        (await call(gm, path + "/finish", { ...payload, HMS: { ships: 2, squares: 0 } })).status,
        400,
      )
      const done = await call(gm, path + "/finish", payload)
      assert.equal(done.result.reason, "squares")
      assert.equal(done.result.winner, "HMS")
      assert.deepEqual(
        (await call(gm, path + "/finish", { ...payload, lostSub: "HMS" })).result,
        done.result,
      )
      assert.deepEqual((await call(watcher, path)).result, done.result)
      assert.equal(
        (await call(guest(), path + "/join", { name: "Late viewer", kind: "spectator" })).phase,
        "finished",
      )
    },
  )
}

for (const [reason, HMS, KMS, lostSub, winner] of [
  ["ships", { ships: 2, squares: 9 }, { ships: 1, squares: 10 }, null, "HMS"],
  ["submarine", { ships: 3, squares: 12 }, { ships: 0, squares: 1 }, "HMS", "KMS"],
  ["convoy", { ships: 5, squares: 19 }, { ships: 1, squares: 4 }, null, "HMS"],
  ["draw", { ships: 0, squares: 2 }, { ships: 0, squares: 2 }, null, null],
]) {
  test("final result by " + reason, async () => {
    const gm = guest()
    const path =
      "/" + (await call(gm, "", { name: "GM", mode: "choose", crewSize: 4, spyMode: true })).code
    await call(gm, path + "/open", { mode: "choose" })
    const crews = []
    for (const team of ["HMS", "KMS"]) crews.push(await staffCrew(call, path, team, 4))
    for (const keys of crews) {
      const { deployment } = await call(keys[0], path)
      await call(keys[0], path + "/deploy", { poses: deployment.poses, ready: true, revision: 0 })
    }
    assert.equal((await call(gm, path + "/start", {})).status, 409)
    for (const keys of crews) await assignStations(call, path, keys)
    assert.equal((await call(gm, path + "/start", {})).phase, "playing")
    for (const keys of crews) {
      const views = await Promise.all(keys.map((key) => call(key, path)))
      assert.equal(views[0].isSpy, false)
      assert.equal(views.filter((view) => view.isSpy).length, 1)
      assert.ok(views.every((view) => view.members.every((m) => !("isSpy" in m))))
    }
    const { result } = await call(gm, path + "/finish", { HMS, KMS, lostSub })
    assert.equal(result.reason, reason)
    assert.equal(result.winner, winner)
  })
}

test("crew capacity, unavailable spy mode, and a captain leaving during selection", async () => {
  const gm = guest()
  for (const settings of [{ crewSize: 2 }, { crewSize: 3, spyMode: true }, { crewSize: 6 }]) {
    assert.equal((await call(gm, "", { name: "GM", mode: "choose", ...settings })).status, 400)
  }
  const path = "/" + (await call(gm, "", { name: "GM", mode: "choose", crewSize: 5 })).code
  await call(gm, path + "/open", { mode: "choose" })
  const hms = await staffCrew(call, path, "HMS", 5)
  const player = guest()
  await call(player, path + "/join", { name: "Guest", kind: "player" })
  assert.equal((await call(player, path + "/team", { team: "HMS" })).status, 409)
  await call(player, path + "/leave", {})
  const kms = await staffCrew(call, path, "KMS", 5)
  assert.equal((await call(player, path + "/join", { name: "Guest", kind: "player" })).status, 409)
  assert.equal(
    (await call(player, path + "/join", { name: "Guest", kind: "spectator" })).status,
    200,
  )
  await assignStations(call, path, hms)
  await assignStations(call, path, kms)
  assert.equal((await call(hms[0], path + "/station", { station: "pilot" })).status, 409)
  await call(hms[0], path + "/leave", {})
  assert.equal((await call(hms[1], path + "/station", { station: "pilot" })).status, 409)
  const next = (await call(hms[1], path)).me
  for (const key of hms.slice(1, 4)) await call(key, path + "/captain", { candidate: next })
  const view = await call(hms[1], path)
  assert.equal(view.members.find((m) => m.id === next).captain, true)
  assert.equal(view.members.find((m) => m.id === next).station, null)
})

test("concurrent creates share a room, which survives a runtime restart and can be closed", async () => {
  const gm = guest(),
    player = guest()
  const options = { name: "GM", mode: "choose" }
  const [first, retry] = await Promise.all([call(gm, "", options), call(gm, "", options)])
  assert.equal(first.status, 200)
  assert.equal(first.code, retry.code)
  for (const invalid of [{ name: " " }, { mode: "invalid" }]) {
    assert.equal((await call(gm, "", { ...options, ...invalid })).status, 400)
  }
  const path = "/" + first.code
  const { me } = await call(player, path + "/join", { name: "Sailor", kind: "player" })
  await server.close()
  await start()
  assert.equal((await call(player, path)).me, me)
  assert.equal((await call(gm, "", options)).code, first.code)
  assert.equal((await call(gm, path + "/leave", {})).status, 200)
  assert.equal((await call(player, path)).status, 404)
  const replacement = await call(gm, "", options)
  assert.equal(replacement.status, 200)
  assert.notEqual(replacement.code, first.code)
})

async function readyMatch(crewSize = 3, size = 7) {
  const gm = guest(),
    watcher = guest()
  const path = "/" + (await call(gm, "", { name: "Observer", mode: "choose", crewSize, size })).code
  await call(gm, path + "/open", { mode: "choose" })
  await call(watcher, path + "/join", { name: "Watch", kind: "spectator" })
  const hms = await staffCrew(call, path, "HMS", crewSize),
    kms = await staffCrew(call, path, "KMS", crewSize)
  for (const crew of [hms, kms]) {
    await assignStations(call, path, crew)
    const { deployment } = await call(crew[0], path)
    assert.equal(
      (await call(crew[0], path + "/deploy", { ...deployment, ready: true })).status,
      200,
    )
  }
  return { gm, watcher, path, hms, kms }
}

test("spectators see both crews’ resolved sonar readings for their operator lifetimes", async () => {
  const { gm, watcher, path, hms, kms } = await readyMatch()
  const start = await call(gm, path + "/start", {})
  assert.equal(start.size, 7)
  const ping = async (operator, turn, depth, target) => {
    for (const [revision, choice, cell] of [
      [0, "load-sonar", null],
      [1, "sonar-0-" + depth, target],
    ]) {
      const staged = await call(operator, path + "/stage", { turn, revision, choice, target: cell })
      assert.equal(staged.status, 200)
    }
  }
  const submit = async (captain, turn, revision) => {
    assert.equal((await call(captain, path + "/submit", { turn, revision })).status, 200)
  }
  const verifyObservers = async (expected) => {
    for (const key of [watcher, gm]) {
      const view = await call(key, path)
      assert.deepEqual(view.turn.spectatorSonar, expected)
      assert.equal(view.deployment, undefined)
      assert.equal(view.turn.orders, undefined)
      assert.equal(view.turn.choices, undefined)
    }
  }

  await ping(hms[1], 1, "dive", 0)
  await submit(hms[0], 1, 2)
  const hmsReading = { team: "HMS", reading: "No contact at A1 · dive depth", lastKnown: false }
  assert.equal((await call(hms[1], path)).turn.sonar, hmsReading.reading)
  for (const key of [kms[1], kms[2], hms[0], hms[2]]) {
    const { turn } = await call(key, path)
    assert.equal(turn.sonar, undefined)
    assert.equal(turn.spectatorSonar, undefined)
  }
  await verifyObservers([hmsReading])

  const sub = (await call(hms[0], path)).deployment.poses[0]
  const patch = Math.min(sub.y, start.size - 2) * start.size + Math.min(sub.x, start.size - 2)
  await ping(kms[1], 2, "periscope", patch)
  await verifyObservers([hmsReading])
  await submit(kms[0], 2, 2)
  const kmsReading = {
    team: "KMS",
    reading: `Contact at ${gridLabel(patch, start.size)} · periscope depth`,
    lastKnown: false,
  }
  await verifyObservers([{ ...hmsReading, lastKnown: true }, kmsReading])
  assert.equal((await call(hms[1], path)).turn.sonar, hmsReading.reading + " · Last known")
  const opposingOperator = await call(kms[1], path)
  assert.equal(opposingOperator.turn.sonar, kmsReading.reading)
  assert.equal(opposingOperator.turn.spectatorSonar, undefined)

  await submit(hms[0], 3, 0)
  await verifyObservers([{ ...kmsReading, lastKnown: true }])
  await submit(kms[0], 4, 0)
  await verifyObservers([])
})

test("only opposing Sonar tracks a wounded tanker through a resolved move and reconnect", async () => {
  const size = 12
  const { gm, watcher, path, hms, kms } = await readyMatch(3, size)
  await call(gm, path + "/start", {})
  const { deployment } = await call(kms[0], path)
  const tanker = deployment.poses[2]
  const bow = tanker.y * size + tanker.x
  const step = tanker.vertical ? size : 1
  const tracksAt = (head) => [
    { hull: "tanker", cells: [head, head + step, head + 2 * step, head + 3 * step] },
  ]
  const read = async (key) => (await call(key, path)).turn
  async function stage(key, turn, revision, choice, target = null) {
    assert.equal((await call(key, path + "/stage", { turn, revision, choice, target })).status, 200)
  }
  async function submit(key, turn, revision) {
    assert.equal((await call(key, path + "/submit", { turn, revision })).status, 200)
  }

  await stage(hms[2], 1, 0, "load-torpedoes")
  await stage(hms[2], 1, 1, "torpedoes-0-periscope", bow)
  await stage(hms[2], 1, 2, "torpedoes-1-periscope", bow + step)
  await submit(hms[0], 1, 3)
  assert.deepEqual((await read(hms[1])).surfaceTracks, [])
  await submit(kms[0], 2, 0)

  await stage(hms[2], 3, 0, "load-torpedoes")
  await stage(hms[2], 3, 1, "torpedoes-0-periscope", bow)
  await submit(hms[0], 3, 2)
  assert.deepEqual((await read(hms[1])).surfaceTracks, [])
  await submit(kms[0], 4, 0)

  await stage(hms[2], 5, 0, "torpedoes-1-periscope", bow + 2 * step)
  await submit(hms[0], 5, 1)
  const observer = await read(hms[1])
  assert.deepEqual(observer.surfaceTracks, tracksAt(bow))
  assert.equal(observer.sonar, undefined)
  for (const key of [gm, watcher, hms[0], hms[2], kms[0], kms[2]]) {
    const other = await read(key)
    assert.equal(Object.hasOwn(other, "surfaceTracks"), false)
    assert.deepEqual(other.charts.HMS.hits, observer.charts.HMS.hits)
    assert.deepEqual(other.charts.HMS.sunkHulls, [])
  }
  assert.deepEqual((await read(kms[1])).surfaceTracks, [])

  const move = (await read(kms[0])).choices.find((choice) => choice.id === "move-2")
  const destination = move.targets[0]
  await stage(kms[0], 6, 0, move.id, destination)
  assert.deepEqual((await read(hms[1])).surfaceTracks, tracksAt(bow))
  await submit(kms[0], 6, 1)
  assert.deepEqual((await read(hms[1])).surfaceTracks, tracksAt(destination))
  await server.close()
  await start()
  assert.deepEqual((await read(hms[1])).surfaceTracks, tracksAt(destination))
  assert.deepEqual((await read(kms[1])).surfaceTracks, [])

  await stage(hms[2], 7, 0, "load-torpedoes")
  await stage(hms[2], 7, 1, "torpedoes-0-periscope", destination + 3 * step)
  await submit(hms[0], 7, 2)
  assert.deepEqual((await read(hms[1])).surfaceTracks, [])
  assert.deepEqual((await read(watcher)).charts.HMS.wrecks, tracksAt(destination)[0].cells)
})

test("active captain submits the reviewed station orders exactly once and wins live", async () => {
  const { gm, watcher, path, hms, kms } = await readyMatch()
  const start = await call(gm, path + "/start", {})
  assert.equal(start.turn.team, "HMS")
  assert.equal(start.turn.deadline, null)
  const { deployment } = await call(kms[0], path)
  const sub = deployment.poses[0],
    head = sub.y * start.size + sub.x,
    step = sub.vertical ? start.size : 1
  const cmd = (key, action, turn, revision, choice, target = null) =>
    call(key, path + "/" + action, { turn, revision, choice, target })
  for (const key of [gm, watcher, kms[0], hms[1]])
    assert.equal((await cmd(key, "submit", 1, 0)).status, 403)
  assert.equal((await cmd(hms[1], "stage", 1, 0, "load-torpedoes")).status, 400)
  assert.equal((await cmd(hms[2], "stage", 1, 0, "torpedoes-0-periscope", head)).status, 400)
  assert.equal((await cmd(hms[2], "stage", 1, 0, "load-torpedoes")).turn.orders.length, 1)
  assert.equal((await cmd(hms[0], "submit", 1, 0)).status, 409)
  assert.equal(
    (await cmd(hms[2], "stage", 1, 1, "torpedoes-0-periscope", start.size ** 2)).status,
    400,
  )
  assert.equal((await cmd(hms[2], "stage", 1, 1, "torpedoes-0-periscope", head)).status, 200)
  assert.equal((await cmd(hms[2], "stage", 1, 2, "torpedoes-0-dive", head)).status, 400)
  assert.equal((await cmd(hms[0], "stage", 1, 2, "torpedoes-1-periscope", head + step)).status, 200)
  assert.equal((await cmd(hms[0], "stage", 1, 3, "load-missiles")).turn.choices.length, 0)
  assert.equal((await cmd(hms[0], "stage", 1, 4, "depth")).status, 400)
  const watching = await call(watcher, path)
  assert.deepEqual(watching.turn.charts.HMS.hits, [])
  assert.deepEqual(watching.turn.charts.HMS.sunkHulls, [])
  assert.deepEqual(watching.turn.charts.HMS.damagedHulls, [])
  assert.equal(watching.turn.charts.HMS.impact, undefined)
  assert.equal(watching.turn.orders, undefined)
  assert.equal(watching.turn.choices, undefined)
  const replies = await Promise.all([cmd(hms[0], "submit", 1, 4), cmd(hms[0], "submit", 1, 4)])
  assert.deepEqual(replies.map((r) => r.status).sort(), [200, 403])
  const next = (await call(watcher, path)).turn
  assert.equal(next.team, "KMS")
  assert.deepEqual(next.charts.HMS.hits, [head, head + step])
  assert.deepEqual((await call(watcher, path)).executions[0].impacts, { 1: "hit", 2: "hit" })
  assert.deepEqual(next.charts.HMS.sunkHulls, [])
  assert.deepEqual(next.charts.HMS.damagedHulls, [{ hull: "submarine", ...sub }])
  assert.deepEqual(next.charts.HMS.impact.cells, [head, head + step])
  const playerChart = (await call(hms[2], path)).turn.charts.HMS
  assert.equal(playerChart.damagedHulls, undefined)
  assert.equal(playerChart.impact.at, next.charts.HMS.impact.at)
  assert.ok(playerChart.impact.ageMs >= next.charts.HMS.impact.ageMs)
  const tanker = (await call(hms[0], path)).deployment.poses[2]
  const bow = tanker.y * start.size + tanker.x
  await cmd(kms[2], "stage", 2, 0, "load-torpedoes")
  await cmd(kms[2], "stage", 2, 1, "torpedoes-0-periscope", bow)
  await cmd(
    kms[2],
    "stage",
    2,
    2,
    "torpedoes-1-periscope",
    bow + (tanker.vertical ? start.size : 1),
  )
  assert.equal((await cmd(kms[0], "submit", 2, 3)).turn.charts.HMS.impact, undefined)
  assert.equal((await cmd(hms[0], "submit", 1, 4)).status, 409)
  await cmd(hms[2], "stage", 3, 0, "load-torpedoes")
  await cmd(hms[2], "stage", 3, 1, "torpedoes-0-periscope", head + 2 * step)
  const cargo = deployment.poses[1]
  const cargoHit = cargo.y * start.size + cargo.x
  await cmd(hms[2], "stage", 3, 2, "torpedoes-1-periscope", cargoHit)
  const final = await cmd(hms[0], "submit", 3, 3)
  assert.equal(final.result.winner, "HMS")
  assert.equal(final.result.reason, "submarine")
  const spectator = await call(watcher, path)
  assert.deepEqual(spectator.result, final.result)
  assert.deepEqual(spectator.finalCharts.HMS.wrecks, [head, head + step, head + 2 * step])
  assert.deepEqual(spectator.finalCharts.HMS.hits, [cargoHit])
  assert.deepEqual(spectator.finalCharts.HMS.impact.cells, [head + 2 * step, cargoHit])
  assert.deepEqual(spectator.finalCharts.HMS.sunkHulls, [{ hull: "submarine", ...sub }])
  assert.deepEqual(spectator.executions.at(-1).impacts, { 1: "sunk", 2: "hit" })
  assert.deepEqual(spectator.finalCharts.HMS.damagedHulls, [])
  assert.deepEqual(spectator.finalCharts.KMS.damagedHulls, [{ hull: "tanker", ...tanker }])
  assert.equal((await call(kms[2], path)).finalCharts.KMS.damagedHulls, undefined)
  assert.equal(spectator.turn, null)
})

test("live depth orders resolve once and only the crew sees the direction", async () => {
  const { gm, path, hms, kms, watcher } = await readyMatch(4, 12)
  await call(gm, path + "/start", {})
  const [captain, pilot, sonar] = hms
  const depthChoice = (turn) => turn.choices?.find((choice) => choice.id === "depth")
  for (const [turn, from, to, label, cue] of [
    [1, "periscope", "dive", "Dive", "dive"],
    [3, "dive", "periscope", "Return to periscope depth", "rise"],
  ]) {
    const stage = { turn, revision: 0, choice: "depth", target: null }
    const before = (await call(pilot, path)).turn
    assert.equal(before.ownDepth, from)
    assert.equal(depthChoice(before).label, label)
    assert.equal(depthChoice((await call(sonar, path)).turn), undefined)
    if (turn === 3) {
      assert.equal((await call(pilot, path + "/stage", { ...stage, turn: 1 })).status, 409)
      assert.equal((await call(captain, path + "/submit", { turn: 1, revision: 4 })).status, 409)
    }
    const queued = await call(pilot, path + "/stage", stage)
    assert.equal(queued.turn.ownDepth, from)
    assert.deepEqual(
      queued.turn.orders.map((order) => order.label),
      [label],
    )
    assert.equal(depthChoice(queued.turn), undefined)
    assert.equal((await call(pilot, path + "/stage", stage)).status, 409)
    assert.equal((await call(captain, path + "/stage", { ...stage, revision: 1 })).status, 400)
    assert.equal((await call(captain, path + "/submit", { turn, revision: 0 })).status, 409)

    const undo = await call(captain, path + "/undo", { turn, revision: 1 })
    assert.equal(undo.turn.ownDepth, from)
    assert.equal(depthChoice(undo.turn).label, label)
    await call(pilot, path + "/stage", { ...stage, revision: 2 })
    let revision = 3
    // Only the actual course change goes on shared radio.
    if (turn === 1) {
      const move = before.choices.find((choice) => choice.id === "move-0")
      const moved = await call(pilot, path + "/stage", {
        turn,
        revision,
        choice: move.id,
        target: move.targets[0],
      })
      revision = moved.turn.revision
    }
    for (const key of [kms[1], gm, watcher]) {
      const waiting = (await call(key, path)).turn
      assert.equal(waiting.ownDepth, key === kms[1] ? "periscope" : undefined)
      assert.equal(waiting.orders, undefined)
      assert.equal(waiting.revision, undefined)
    }

    const submit = { turn, revision }
    const committed = await call(captain, path + "/submit", submit)
    assert.equal(committed.turn.ownDepth, to)
    assert.equal((await call(captain, path + "/submit", submit)).status, 403)
    const crew = await call(sonar, path)
    assert.equal(crew.turn.ownDepth, to)
    const crewReplay = playbackTimeline(crew.executions)
    assert.equal(crew.executions.at(-1).ownDepthChange, cue)
    for (const key of [kms[1], gm, watcher]) {
      const view = await call(key, path)
      assert.equal(view.turn.ownDepth, key === kms[1] ? "periscope" : undefined)
      for (const entry of view.executions.filter((entry) => entry.team === "HMS")) {
        assert.equal(entry.ownDepthChange, undefined)
        assert.deepEqual(entry.actions, entry.turn === 1 ? ["moveSub"] : [])
        assert.equal(
          entry.summary,
          entry.turn === 1 ? "HMS reported 1 order · 0 new hits." : "HMS ended its turn.",
        )
      }
      assert.equal(view.turn.lastTurn, view.executions.at(-1).summary)
      const sharedReplay = playbackTimeline(view.executions)
      assert.deepEqual(sharedReplay, crewReplay)
      assert.doesNotMatch(JSON.stringify(sharedReplay), /radio-(dive|rise)-/)
    }
    if (turn === 1) {
      const { x, y } = committed.deployment.poses[0]
      const target = y * committed.size + x
      await call(kms[0], path + "/stage", {
        turn: 2,
        revision: 0,
        choice: "load-torpedoes",
        target: null,
      })
      await call(kms[0], path + "/stage", {
        turn: 2,
        revision: 1,
        choice: "torpedoes-0-dive",
        target,
      })
      const hit = await call(kms[0], path + "/submit", { turn: 2, revision: 2 })
      assert.deepEqual(hit.turn.charts.KMS.hits, [target])
    } else {
      assert.deepEqual(committed.turn.charts.KMS.hits, before.charts.KMS.hits)
      await call(kms[0], path + "/submit", { turn: 4, revision: 0 })
    }
  }
  assert.equal(depthChoice((await call(pilot, path)).turn).label, "Dive")
})

test("only the crew gets depth plan notifications before submission", {
  timeout: 15000,
}, async (t) => {
  const { gm, path, hms, watcher } = await readyMatch()
  await call(gm, path + "/start", {})
  const url = new URL("/api/rooms" + path + "/events", origin)
  url.protocol = "ws:"
  const sockets = await Promise.all(
    [hms[1], watcher].map(async (key) => {
      const socket = new WebSocket(url, [
        "room-events",
        `guest.${key}.${randomBytes(16).toString("hex")}`,
      ])
      t.after(() => socket.close())
      await once(socket, "open")
      const messages = []
      socket.addEventListener("message", (event) => messages.push(event.data))
      return { socket, messages }
    }),
  )
  const staged = await call(hms[0], path + "/stage", {
    turn: 1,
    revision: 0,
    choice: "depth",
    target: null,
  })
  assert.equal(staged.status, 200)
  const undone = await call(hms[0], path + "/undo", { turn: 1, revision: 1 })
  assert.equal(undone.status, 200)
  const passed = await call(hms[0], path + "/submit", { turn: 1, revision: 2 })
  assert.equal(passed.status, 200)
  for (const { socket, messages } of sockets) {
    const pong = new Promise((resolve) =>
      socket.addEventListener("message", (event) => {
        if (event.data === "pong") resolve()
      }),
    )
    socket.send("ping")
    await pong
    assert.equal(messages.at(-1), "pong")
  }
  assert.deepEqual(sockets[0].messages, ["room-changed", "room-changed", "room-changed", "pong"])
  assert.deepEqual(sockets[1].messages, ["room-changed", "pong"])
})

for (const captain of [true, false]) {
  test(
    captain
      ? "a departing captain scuttles their submarine"
      : "a departing station operator forfeits the match",
    async () => {
      const { gm, watcher, path, hms, kms } = await readyMatch()
      const { deployment } = await call(hms[0], path)
      await call(gm, path + "/start", { seconds: 60 })
      const staged = await call(hms[2], path + "/stage", {
        turn: 1,
        revision: 0,
        choice: "load-torpedoes",
        target: null,
      })
      assert.equal(staged.turn.orders.length, 1)
      const leaver = captain ? hms[0] : hms[2]
      for (const stale of [{ phase: "setup" }, {}])
        assert.equal((await call(leaver, path + "/leave", stale)).status, 409)
      const spectator = guest()
      await call(spectator, path + "/join", { kind: "spectator", name: "Visitor" })
      assert.equal((await call(spectator, path + "/leave", {})).status, 200)
      assert.equal((await call(watcher, path)).phase, "playing")
      assert.equal((await call(leaver, path + "/leave", { phase: "playing" })).status, 200)
      const final = await call(watcher, path)
      assert.equal(final.phase, "finished")
      assert.equal(final.turn, null)
      assert.deepEqual(final.executions, [])
      assert.deepEqual(final.result, {
        winner: "KMS",
        reason: captain ? "scuttle" : "forfeit",
        lostSub: captain ? "HMS" : null,
        scores: { HMS: { ships: 0, squares: 0 }, KMS: { ships: 0, squares: 0 } },
      })
      assert.deepEqual(
        final.finalCharts.KMS.sunkHulls,
        captain ? [{ hull: "submarine", ...deployment.poses[0] }] : [],
      )
      assert.deepEqual(final.finalCharts.HMS.sunkHulls, [])
      assert.equal((await call(hms[1], path + "/submit", { turn: 1, revision: 1 })).status, 409)
      assert.equal((await call(kms[0], path + "/leave", {})).status, 200)
      assert.deepEqual((await call(gm, path)).result, final.result)
    },
  )
}

test("server alarm passes an expired turn and notifies the watching game master", {
  timeout: 20000,
}, async (t) => {
  const { gm, path, kms } = await readyMatch()
  for (const seconds of [-1, 1.5, "15", 3601])
    assert.equal((await call(gm, path + "/start", { seconds })).status, 400)
  const started = await call(gm, path + "/start", { seconds: 2, first: "KMS" })
  assert.equal(started.turn.team, "KMS")
  assert.ok(started.turn.deadline > Date.now())
  const order = await call(kms[0], path + "/stage", {
    turn: 1,
    revision: 0,
    choice: "depth",
    target: null,
  })
  assert.equal(order.status, 200)
  const url = new URL("/api/rooms" + path + "/events", origin)
  url.protocol = "ws:"
  const socket = new WebSocket(url, [
    "room-events",
    "guest." + gm + "." + randomBytes(16).toString("hex"),
  ])
  t.after(() => socket.close())
  const message = await new Promise((resolve) =>
    socket.addEventListener("message", resolve, { once: true }),
  )
  assert.equal(message.data, "room-changed")
  const view = await call(gm, path)
  assert.equal(view.turn.team, "HMS")
  assert.equal(view.turn.number, 2)
  assert.ok(view.turn.deadline > started.turn.deadline)
  assert.match(view.turn.lastTurn, /KMS ran out of time/)
  assert.equal((await call(kms[0], path)).turn.ownDepth, "periscope")
  assert.deepEqual(view.executions.at(-1).actions, [])
  assert.equal((await call(kms[0], path + "/submit", { turn: 1, revision: 1 })).status, 403)
  await call(gm, path + "/leave", {})
})

test("only the game master can change play mode and adjust a live timer without resetting elapsed time", async () => {
  const { gm, watcher, path, hms } = await readyMatch()
  assert.equal((await call(watcher, path + "/playmode", { mode: "remote" })).status, 403)
  assert.equal((await call(gm, path + "/playmode", { mode: "remote" })).playMode, "remote")
  assert.equal((await call(watcher, path)).playMode, "remote")
  const { turn } = await call(gm, path + "/start", { seconds: 40 })
  const update = { turn: 1, deadline: turn.deadline, seconds: 90 }
  assert.equal((await call(hms[0], path + "/timer", update)).status, 403)
  assert.equal((await call(gm, path + "/timer", { ...update, seconds: -2 })).status, 400)
  const adjusted = (await call(gm, path + "/timer", update)).turn
  assert.equal(adjusted.seconds, 90)
  assert.equal(adjusted.deadline, turn.deadline + 50000)
  assert.equal((await call(gm, path + "/timer", update)).status, 409)
  const off = await call(gm, path + "/timer", {
    ...update,
    deadline: adjusted.deadline,
    seconds: 0,
  })
  assert.equal(off.turn.deadline, null)
  const restored = await call(gm, path + "/timer", { turn: 1, deadline: null, seconds: 40 })
  assert.equal(restored.turn.deadline, turn.deadline)
  await call(gm, path + "/timer", { turn: 1, deadline: restored.turn.deadline, seconds: 0 })
  const pass = await call(hms[0], path + "/submit", { turn: 1, revision: 0 })
  assert.equal(pass.turn.deadline, null)
  assert.deepEqual(pass.executions[0].actions, [])
  assert.equal(pass.executions[0].clanks, 0)
  await call(gm, path + "/leave", {})
})
