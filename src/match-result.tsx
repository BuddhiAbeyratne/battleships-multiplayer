import type { FormEvent } from "react"
import { useState } from "react"
import type { CrewScore, MatchResult, Team } from "./room-types"

import { teams } from "./room-types"

const names = { HMS: "HMS Petrel", KMS: "KMS Grebe" }
export interface ResultEntry {
  HMS: CrewScore
  KMS: CrewScore
  lostSub: Team | null
}

export function ResultForm({
  busy,
  publish,
}: {
  busy: boolean
  publish: (entry: ResultEntry) => void
}) {
  const [lostSub, setLostSub] = useState<Team | "">("")
  function finish(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const score = (team: Team) => ({
      ships: Number(data.get(team + "ships")),
      squares: Number(data.get(team + "squares")),
    })
    publish({ HMS: score("HMS"), KMS: score("KMS"), lostSub: lostSub || null })
  }
  return (
    <form className="score-entry" onSubmit={finish}>
      <h2>Record match result</h2>
      <p>
        Record each crew’s damage to the enemy convoy. Publish the result as soon as a crew sinks
        the opposing submarine or its last surface ship. Otherwise enter totals at the round limit.
      </p>
      <div className="score-pair">
        {teams.map((team) => (
          <fieldset key={team}>
            <legend>{names[team]}</legend>
            <label>
              Enemy ships sunk
              <input type="number" name={team + "ships"} min="0" max="5" step="1" required />
            </label>
            <label>
              Distinct convoy squares damaged
              <input type="number" name={team + "squares"} min="0" step="1" required />
            </label>
          </fieldset>
        ))}
      </div>
      <label>
        Submarine outcome
        <select value={lostSub} onChange={(e) => setLostSub(e.target.value as Team | "")}>
          <option value="">Both afloat</option>
          {teams.map((t) => (
            <option key={t} value={t}>
              {names[t]} sunk
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="primary" disabled={busy}>
        Publish final result
      </button>
    </form>
  )
}
export function ResultScreen({ result }: { result: MatchResult }) {
  const { winner, reason, scores, lostSub } = result
  let explanation =
    "Both crews sank the same number of ships and damaged the same number of distinct convoy squares."
  if (reason === "submarine" && lostSub) explanation = names[lostSub] + "’s submarine sank."
  if (reason === "convoy" && winner) explanation = names[winner] + " sank every enemy surface ship."
  if (reason === "ships" && winner) explanation = names[winner] + " sank more enemy convoy ships."
  if (reason === "squares" && winner)
    explanation =
      "Ships sunk were tied. " + names[winner] + " damaged more distinct enemy convoy squares."
  return (
    <section className="result-sheet" aria-label="Final match result">
      <p>Final result</p>
      <h1>{winner ? names[winner] + " wins" : "Draw"}</h1>
      <p>{explanation}</p>
      <table>
        <caption>Damage to the opposing convoy</caption>
        <thead>
          <tr>
            <th>Crew</th>
            <th>Ships sunk</th>
            <th>Squares damaged</th>
          </tr>
        </thead>
        <tbody>
          {teams.map((t) => (
            <tr key={t}>
              <th>{names[t]}</th>
              <td>{scores[t].ships}</td>
              <td>{scores[t].squares}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
