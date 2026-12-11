import { execFileSync } from "node:child_process"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { setTimeout as sleep } from "node:timers/promises"
import { fileURLToPath } from "node:url"
import { clipName, phrases, voices } from "../src/comms.ts"

const token = process.env.XAI_API_KEY

const dir = fileURLToPath(new URL("../assets/audio/comms/", import.meta.url))
await mkdir(dir, { recursive: true })
const jobs = []
for (const [phrase, lines] of Object.entries(phrases)) {
  for (const [variant, text] of lines.entries()) {
    for (const voice of voices)
      jobs.push({ path: dir + clipName(phrase, variant, voice), voice, text })
  }
}
async function generate({ path, voice, text }) {
  const previous = await readFile(path).catch((error) => {
    if (error.code !== "ENOENT") throw error
  })
  if (previous?.length > 512) return
  if (!token) throw new Error("Set XAI_API_KEY to generate missing Grok clips.")
  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetch("https://api.x.ai/v1/tts", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(45000),
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({
        text: "<emphasis>" + text + "</emphasis>",
        speed: 1.12,
        voice_id: voice,
        language: "en",
        output_format: { codec: "mp3", sample_rate: 24000, bit_rate: 64000 },
      }),
    })
    if ((response.status === 429 || response.status >= 500) && attempt < 3) {
      await response.body?.cancel()
      await sleep(1000 * 2 ** attempt)
      continue
    }
    if (!response.ok) throw new Error("xAI TTS returned HTTP " + response.status)
    const bytes = Buffer.from(await response.arrayBuffer())
    if (!response.headers.get("content-type")?.startsWith("audio/") || bytes.length < 512)
      throw new Error("Expected a Grok audio clip")
    const radio = execFileSync(
      "ffmpeg",
      [
        "-loglevel",
        "error",
        "-i",
        "pipe:0",
        "-af",
        "silenceremove=start_periods=1:start_threshold=-44dB:start_silence=0.015,highpass=f=330,lowpass=f=3200,acompressor=threshold=0.09:ratio=3:makeup=1.5,areverse,silenceremove=start_periods=1:start_threshold=-43dB:start_silence=0.035,areverse,atempo=1.05",
        "-ar",
        "24000",
        "-ac",
        "1",
        "-b:a",
        "64k",
        "-f",
        "mp3",
        "pipe:1",
      ],
      { input: bytes },
    )
    await writeFile(path + ".partial", radio)
    await rename(path + ".partial", path)
    return
  }
}
const paths = jobs.map((j) => j.path)
const total = jobs.length
await generate(jobs.shift())
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (jobs.length) await generate(jobs.shift())
  }),
)
console.log(total + " Grok voice clips ready.")

const durations = {}
for (const path of paths) {
  const seconds = Number(
    execFileSync(
      "ffprobe",
      ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
      { encoding: "utf8" },
    ).trim(),
  )
  if (!Number.isFinite(seconds) || seconds < 0.18) throw new Error("Invalid clip duration: " + path)
  durations[path.slice(dir.length)] = Math.ceil(seconds * 1000)
}
await writeFile(
  new URL("../src/comms-durations.json", import.meta.url),
  JSON.stringify(durations, null, 2) + "\n",
)
