import assert from "node:assert/strict"
import { test } from "node:test"
import { applyCommand, createRoom, roomView } from "../server/rooms.ts"
import { playbackTimeline } from "../src/radio-playback.ts"

function staffedRoom(size = 3) {
  const stations =
    size === 5 ? ["pilot", "torpedoes", "missiles", "sonar"] : ["pilot", "weapons", "sonar"]
  const seats = size === 3 ? stations : ["command", ...stations]
  const captain = seats[0]
  const room = createRoom(
    "AAAAAA",
    "gm",
    { crewSize: size, size: 12 },
    { name: "GM", mode: "choose" },
  )
  applyCommand(room, "gm", "open", { mode: "choose" })
  for (const team of ["HMS", "KMS"]) {
    for (const station of seats) {
      const key = team + station
      applyCommand(room, key, "join", { kind: "player", name: station })
      applyCommand(room, key, "team", { team })
    }
    const candidate = room.members.get(team + captain).id
    for (const station of seats.slice(0, Math.floor(size / 2) + 1))
      applyCommand(room, team + station, "captain", { candidate })
  }
  for (const team of ["HMS", "KMS"]) {
    for (const station of stations) applyCommand(room, team + station, "station", { station })
    applyCommand(room, team + captain, "deploy", {
      poses: room.deployments[team].poses,
      ready: true,
      revision: 0,
    })
  }
  applyCommand(room, "gm", "start", {}, 100)
  return room
}

function order(room, key, choice) {
  const { number: turn, revision, choices } = roomView(room, key).turn
  const target = choices.find((c) => c.id === choice)?.targets?.[0] ?? null
  applyCommand(
    room,
    key,
    choice ? "stage" : "submit",
    { choice, target, turn, revision },
    200 + turn,
  )
}

function clips(entry) {
  return entry.beats.filter((beat) => beat.audio?.endsWith(".mp3")).map((beat) => beat.audio)
}

for (const legacy of [false, true]) {
  test(
    "resolved turns keep each sailor’s voice across a reconnect" +
      (legacy ? " in a legacy room with a vacant station" : ""),
    (t) => {
      let room = staffedRoom()
      // A random wrench drop would add a sonar callback.
      t.mock.method(Math, "random", () => 0.99)
      order(room, "HMSpilot", "move-0")
      order(room, "HMSweapons", "load-torpedoes")
      order(room, "HMSsonar", "load-sonar")
      order(room, "HMSpilot")
      order(room, "KMSpilot", "move-0")
      order(room, "KMSpilot")
      const history = room.battle.executions
      if (legacy) {
        // Recreate the persisted shape shipped before voices were keyed by member ID.
        delete room.battle.playerVoices
        for (const execution of history) delete execution.cast.convoy
        room.battle.casts = { HMS: history[0].cast, KMS: history[1].cast }
      }
      const original = playbackTimeline(roomView(room, "gm").executions)
      assert.deepEqual(clips(original[0]), [
        "comms/radio-helmReady-2-rex.mp3",
        "comms/radio-aye-3-rex.mp3",
        "comms/radio-moveSub-1-rex.mp3",
        "comms/radio-tubesReady-1-rex.mp3",
        "comms/radio-aye-2-ara.mp3",
        "comms/radio-loadTorpedoes-3-rex.mp3",
        "comms/radio-sonarReady-3-rex.mp3",
        "comms/radio-aye-1-leo.mp3",
        "comms/radio-loadPinger-2-rex.mp3",
      ])
      assert.deepEqual(clips(original[1]), [
        "comms/radio-helmReady-1-leo.mp3",
        "comms/radio-aye-2-leo.mp3",
        "comms/radio-moveSub-3-leo.mp3",
      ])
      order(room, "HMSweapons", "load-missiles")
      // Older matches could continue with a vacant station.
      if (legacy) room.members.delete("HMSsonar")
      room = structuredClone(room)
      order(room, "HMSpilot", "move-0")
      order(room, legacy ? "HMSpilot" : "HMSsonar", "sonar-0-dive")
      order(room, "HMSpilot")
      // A resuming player and a late spectator receive the exact same queued clips and clocks.
      applyCommand(room, "HMSweapons", "join", { kind: "player", name: "Returning" })
      applyCommand(room, "observer", "join", { kind: "spectator", name: "Observer" })
      const timeline = playbackTimeline(roomView(room, "observer").executions)
      assert.deepEqual(timeline, playbackTimeline(roomView(room, "HMSweapons").executions))
      assert.deepEqual(timeline.slice(0, 2), original)
      assert.equal(timeline[2].start, original[1].end)
      assert.deepEqual(clips(timeline[2]), [
        "comms/radio-missileReady-1-rex.mp3",
        "comms/radio-aye-2-ara.mp3",
        "comms/radio-loadMissile-3-rex.mp3",
        "comms/radio-helmReady-3-rex.mp3",
        "comms/radio-aye-1-rex.mp3",
        "comms/radio-moveSub-2-rex.mp3",
        "comms/radio-sonarReady-2-rex.mp3",
        legacy ? "comms/radio-aye-3-rex.mp3" : "comms/radio-aye-3-leo.mp3",
        "comms/radio-ping-1-rex.mp3",
      ])
    },
  )
}

test("convoy acknowledgements use the saved signal deck voice and legacy pilot timing", () => {
  const execution = {
    team: "HMS",
    turn: 1,
    at: 0,
    clanks: 0,
    actions: ["moveConvoy"],
    summary: "Move convoy",
    cast: { captain: "ara", pilot: "rex", missiles: "ara", torpedoes: "ara", sonar: "leo" },
  }
  const old = playbackTimeline([execution])[0]
  assert.equal(clips(old)[1], "comms/radio-aye-3-rex.mp3")
  const explicitPilot = { ...execution, cast: { ...execution.cast, convoy: execution.cast.pilot } }
  assert.deepEqual(old, playbackTimeline([explicitPilot])[0])
  const room = staffedRoom(5)
  order(room, "HMScommand", "move-1")
  order(room, "HMStorpedoes", "load-torpedoes")
  order(room, "HMSmissiles", "load-missiles")
  order(room, "HMSpilot", "depth")
  order(room, "HMScommand")
  assert.deepEqual(clips(playbackTimeline(room.battle.executions)[0]), [
    "comms/radio-convoyReady-2-rex.mp3",
    "comms/radio-aye-3-rex.mp3",
    "comms/radio-moveConvoy-1-rex.mp3",
    "comms/radio-tubesReady-1-rex.mp3",
    "comms/radio-aye-2-leo.mp3",
    "comms/radio-loadTorpedoes-3-rex.mp3",
    "comms/radio-missileReady-3-rex.mp3",
    "comms/radio-aye-1-eve.mp3",
    "comms/radio-loadMissile-2-rex.mp3",
    "comms/radio-helmReady-2-rex.mp3",
    "comms/radio-aye-3-ara.mp3",
    "comms/radio-dive-1-rex.mp3",
  ])
})
