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

for (const size of [6,10]) {
  test(size+" × "+size+" deployment is private, collision-free and revision checked through publication",async () => {
    const call=roomService(), gm=guest(), red=guest(), blue=guest(), watcher=guest()
    const path="/"+(await call(gm,"",{name:"GM",mode:"choose",size})).code
    await call(gm,path+"/open",{mode:"choose"})
    await call(watcher,path+"/join",{name:"Observer",kind:"spectator"})
    for (const [key,team] of [[red,"HMS"],[blue,"KMS"]]) {
      await call(key,path+"/join",{name:team,kind:"player"})
      await call(key,path+"/team",{team})
      assert.equal((await call(key,path)).deployment,undefined)
      const captain=await call(key,path+"/station",{station:"captain"})
      const fleet=captain.deployment.poses
      assert.equal((await call(key,path+"/team",{team:team==="HMS"?"KMS":"HMS"})).status,409)
      assert.equal((await call(watcher,path+"/deploy",{poses:fleet,revision:0,ready:true})).status,403)
      for (const invalid of [[{...fleet[0],x:size},...fleet.slice(1)], [{...fleet[1]},...fleet.slice(1)]]) {
        assert.equal((await call(key,path+"/deploy",{poses:invalid,revision:0,ready:true})).status,400)
      }
      assert.equal((await call(key,path+"/deploy",{poses:fleet,revision:0,ready:true})).status,200)
      assert.equal((await call(key,path+"/deploy",{poses:fleet,revision:0,ready:false})).status,409)
      if(key===red) assert.equal((await call(gm,path+"/start",{})).status,409)
    }
    for(const key of [watcher,gm]) {
      const snapshot=await call(key,path)
      assert.equal(snapshot.deployment,undefined)
      assert.ok(!JSON.stringify(snapshot).includes('"poses"'))
    }
    assert.equal((await call(gm,path+"/start",{})).phase,"playing")
    const payload={HMS:{ships:1,squares:6},KMS:{ships:1,squares:5},lostSub:null}
    assert.equal((await call(red,path+"/finish",payload)).status,403)
    assert.equal((await call(gm,path+"/finish",{...payload,HMS:{ships:2,squares:0}})).status,400)
    const done=await call(gm,path+"/finish",payload)
    assert.equal(done.result.reason,"squares");assert.equal(done.result.winner,"HMS")
    assert.deepEqual((await call(gm,path+"/finish",{...payload,lostSub:"HMS"})).result,done.result)
    assert.deepEqual((await call(watcher,path)).result,done.result)
    assert.equal((await call(guest(),path+"/join",{name:"Late viewer",kind:"spectator"})).phase,"finished")
  })
}

for (const [reason,HMS,KMS,lostSub,winner] of [
  ["ships",{ships:2,squares:9},{ships:1,squares:10},null,"HMS"],
  ["submarine",{ships:3,squares:12},{ships:0,squares:1},"HMS","KMS"],
  ["convoy",{ships:5,squares:19},{ships:1,squares:4},null,"HMS"],
  ["draw",{ships:0,squares:2},{ships:0,squares:2},null,null],
]) {
  test("final result by "+reason,async ()=>{
    const call=roomService(), gm=guest()
    const path="/"+(await call(gm,"",{name:"GM",mode:"choose"})).code
    await call(gm,path+"/open",{mode:"choose"})
    for (const team of ["HMS","KMS"]) {
      const key=guest()
      await call(key,path+"/join",{name:team,kind:"player"})
      await call(key,path+"/team",{team})
      const {deployment}=await call(key,path+"/station",{station:"captain"})
      await call(key,path+"/deploy",{poses:deployment.poses,ready:true,revision:0})
    }
    await call(gm,path+"/start",{})
    const {result}=await call(gm,path+"/finish",{HMS,KMS,lostSub})
    assert.equal(result.reason,reason);assert.equal(result.winner,winner)
  })
}
