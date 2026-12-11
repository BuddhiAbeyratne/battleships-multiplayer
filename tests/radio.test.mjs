import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { resolveTurn, startBattle } from "../server/turns.ts"
import { clipName, exchanges, phrases, voices } from "../src/comms.ts"
import durations from "../src/comms-durations.json" with { type: "json" }
import { startingLayout } from "../src/fleet.ts"
import { hearsComms, playbackTimeline } from "../src/radio-playback.ts"

const cast = { captain: "rex", torpedoes: "ara", missiles: "eve", pilot: "leo", sonar: "eve" }
test("radio replies have varied pauses and torpedoes fire on cue", () => {
  const execution = {
    turn: 1,
    team: "HMS",
    cast,
    actions: ["moveSub", "torpedoOne"],
    at: 1000,
    clanks: 0,
    summary: "Turn resolved.",
  }
  const [entry] = playbackTimeline([execution])
  const gaps = entry.beats.slice(0, 6).map((beat, i) => {
    const clip = beat.audio.slice("comms/".length)
    return entry.beats[i + 1].start - beat.start - durations[clip]
  })
  const [call, reply, nextOrder, secondCall, secondReply, fire] = gaps
  const replyGaps = [call, reply, secondCall, secondReply]
  assert.ok(replyGaps.every((gap) => gap >= 240 && gap <= 520))
  assert.ok(new Set(replyGaps).size > 1)
  assert.ok(nextOrder >= 440 && nextOrder <= 720)
  assert.equal(fire, 0)
})

test("every live action has three captioned Grok takes in each voice", async () => {
  const names = Object.keys(exchanges)
  const actions = names
  const entries = [1, 2, 3].map((turn) => ({
    turn,
    team: "HMS",
    cast,
    actions,
    at: turn,
    clanks: 1,
    summary: "Turn resolved.",
  }))
  const timeline = playbackTimeline(entries)
  for (const [i, entry] of timeline.entries()) {
    if (i) assert.ok(entry.start >= timeline[i - 1].end)
    assert.deepEqual(
      entry.beats.filter((b) => b.speaker === "Captain" && b.execute).map((b) => b.action),
      names,
    )
    assert.equal(entry.beats.at(-2).audio, "wrench.wav")
    assert.equal(entry.beats.filter((b) => b.audio === "tube-load.wav").length, 3)
    assert.deepEqual(
      entry.beats.filter((b) => b.audio === "torpedo-fire.wav").map((b) => b.action),
      ["torpedoOne", "torpedoTwo"],
    )
    for (const effect of entry.beats.filter((b) => b.audioEnd))
      assert.ok(effect.audioEnd <= entry.beats.at(-2).start)
    for (const beat of entry.beats) assert.ok(Number.isFinite(beat.start))
  }
  for (const [phrase, lines] of Object.entries(phrases)) {
    assert.equal(lines.length, 3)
    for (const [variant] of lines.entries())
      for (const voice of voices) {
        const audio = await readFile(
          new URL("../assets/audio/comms/" + clipName(phrase, variant, voice), import.meta.url),
        )
        assert.ok(audio.length > 512)
      }
  }
})
test("local sound stays with the GM and remote includes every seat", () => {
  for (const kind of ["player", "gm", "spectator"]) {
    assert.equal(hearsComms("local", kind), kind === "gm")
    assert.equal(hearsComms("remote", kind), true)
  }
})
test("sabotage and random drops produce one indistinguishable final clank", (t) => {
  const board = {
    size: 6,
    deployments: { HMS: { poses: startingLayout(6) }, KMS: { poses: startingLayout(6) } },
  }
  const roll = t.mock.method(Math, "random", () => 0.99)
  function resolve(sabotage = false, expired = false) {
    const battle = startBattle(6, "HMS", 0, 100)
    battle.orders.push({
      id: 1,
      label: "Load torpedoes",
      target: null,
      action: { kind: "load", bank: "torpedoes" },
      sabotage,
    })
    resolveTurn(board, battle, expired, 200, cast)
    return battle.executions[0]
  }
  const quiet = resolve(),
    spy = resolve(true)
  assert.equal(quiet.clanks, 0)
  assert.equal(spy.clanks, 1)
  roll.mock.mockImplementation(() => 0)
  assert.deepEqual(resolve(), spy)
  assert.equal(resolve(true, true).clanks, 0)
})
