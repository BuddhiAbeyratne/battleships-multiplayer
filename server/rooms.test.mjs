import assert from "node:assert/strict"
import { randomBytes } from "node:crypto"
import { Readable } from "node:stream"
import { test } from "node:test"
import { roomsPlugin } from "./rooms.ts"

function roomService() {
  let handle
  roomsPlugin().configureServer({ middlewares: { use(fn) { handle = fn } } })
  return async (key, path, body) => {
    const req = Readable.from(body ? [JSON.stringify(body)] : [])
    Object.assign(req, { method: body ? "POST" : "GET", url: "/api/rooms" + path, headers: { authorization: "Bearer " + key } })
    const response = { statusCode: 200, setHeader() {}, end(json) { this.body = JSON.parse(json) } }
    await handle(req, response, () => assert.fail("Missing room handler"))
    return { status: response.statusCode, ...response.body }
  }
}
const guest = () => randomBytes(24).toString("hex")

for (const mode of ["random", "choose"]) {
  test(mode + " room admits guests before assignment and protects reserved seats", async () => {
    const call = roomService(), gm = guest(), watcher = guest(), players = Array.from({ length: 5 }, guest)
    const created = await call(gm, "", { name: "GM", mode })
    const room = "/" + created.code
    for (const [i, key] of players.entries()) await call(key, room + "/join", { name: "Player " + i, kind: "player" })
    await call(watcher, room + "/join", { name: "Viewer", kind: "spectator" })
    assert.equal((await call(players[0], room + "/open", { mode })).status, 403)
    assert.ok((await call(gm, room)).members.every(m => !m.team))
    let view = await call(gm, room + "/open", { mode })
    assert.equal(view.members.find(m => m.kind === "spectator").team, null)
    assert.equal((await call(watcher, room + "/team", { team: "HMS" })).status, 403)
    if (mode === "random") {
      assert.equal(view.members.filter(m => m.team).length, 5)
      assert.ok([2,3].includes(view.members.filter(m => m.team === "HMS").length))
      assert.equal((await call(players[0], room + "/team", { team: "KMS" })).status, 403)
    } else {
      assert.ok(view.members.every(m => !m.team))
      for (const key of players) await call(key, room + "/team", { team: "HMS" })
    }
    view = await call(players[0], room + "/station", { station: "pilot" })
    const me = view.members.find(m => m.id === view.me)
    const teammate = view.members.find(m => m.team === me.team && m.id !== me.id)
    const otherKey = players[Number(teammate.name.split(" ")[1])]
    assert.equal((await call(otherKey, room + "/station", { station: "pilot" })).status, 409)
    assert.equal((await call(players[0], room + "/join", { name: "Again", kind: "player" })).members.length, 7)
    assert.equal((await call(players[0], room)).me, me.id)
    await call(players[0], room + "/leave", {})
    assert.equal((await call(otherKey, room + "/station", { station: "pilot" })).status, 200)
    const late = await call(guest(), room + "/join", { name: "Late", kind: "player" })
    assert.equal(Boolean(late.members.find(m => m.id === late.me).team), mode === "random")
    await call(gm, room + "/leave", {})
    assert.equal((await call(watcher, room)).status, 404)
  })
}
