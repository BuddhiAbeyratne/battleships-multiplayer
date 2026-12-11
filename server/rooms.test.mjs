import assert from "node:assert/strict"
import { randomBytes } from "node:crypto"
import { Readable } from "node:stream"
import { test } from "node:test"
import { roomsPlugin } from "./rooms.ts"

function roomService() {
  let handle
  roomsPlugin().configureServer({
    middlewares: {
      use(fn) {
        handle = fn
      },
    },
  })
  return async (key, path, body) => {
    const req = Readable.from(body ? [JSON.stringify(body)] : [])
    Object.assign(req, {
      method: body ? "POST" : "GET",
      url: "/api/rooms" + path,
      headers: { authorization: "Bearer " + key },
    })
    const response = {
      statusCode: 200,
      setHeader() {},
      end(json) {
        this.body = JSON.parse(json)
      },
    }
    await handle(req, response, () => assert.fail("Missing room handler"))
    return { status: response.statusCode, ...response.body }
  }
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

for (const mode of ["random", "choose"]) {
  test(mode + " room admits guests before assignment and protects reserved seats", async () => {
    const call = roomService(),
      gm = guest(),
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

for (const size of [6, 10]) {
  test(
    size +
      " × " +
      size +
      " deployment is private, collision-free and revision checked through publication",
    async () => {
      const call = roomService(),
        gm = guest(),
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
    const call = roomService(),
      gm = guest()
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
  const call = roomService(),
    gm = guest()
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
