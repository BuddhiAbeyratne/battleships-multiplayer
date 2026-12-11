import type { FormEvent } from "react"
import { useState } from "react"
import { Button } from "./components/ui/button"
import { ChoiceSelect } from "./components/ui/choice-select"
import { Input } from "./components/ui/input"
import { Label } from "./components/ui/label"
import type { CrewScore, MatchResult, Team } from "./room-types"

import { teams as crews } from "./room-types"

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
        {crews.map((team) => (
          <fieldset key={team}>
            <legend>{names[team]}</legend>
            <div className="mt-2 grid gap-1.5">
              <Label htmlFor={team + "-ships"}>Enemy ships sunk</Label>
              <Input
                id={team + "-ships"}
                type="number"
                name={team + "ships"}
                min="0"
                max="5"
                step="1"
                required
              />
            </div>
            <div className="mt-2 grid gap-1.5">
              <Label htmlFor={team + "-squares"}>Distinct convoy squares damaged</Label>
              <Input
                id={team + "-squares"}
                type="number"
                name={team + "squares"}
                min="0"
                step="1"
                required
              />
            </div>
          </fieldset>
        ))}
      </div>
      <ChoiceSelect<Team | "">
        label="Submarine outcome"
        value={lostSub}
        onChange={setLostSub}
        options={[
          { value: "", label: "Both afloat" },
          ...crews.map((team) => ({ value: team, label: names[team] + " sunk" })),
        ]}
      />
      <Button
        type="submit"
        focusableWhenDisabled
        className="justify-self-start min-h-10"
        disabled={busy}
      >
        Publish final result
      </Button>
    </form>
  )
}
export function ResultScreen({ result }: { result: MatchResult }) {
  const { winner, reason, scores, lostSub } = result
  let explanation =
    "Both crews sank the same number of ships and damaged the same number of distinct convoy squares."
  if (reason === "submarine" && lostSub) explanation = names[lostSub] + "’s submarine sank."
  if (reason === "scuttle" && lostSub)
    explanation = names[lostSub] + "’s captain left the match. Their submarine was scuttled."
  if (reason === "convoy" && winner) explanation = names[winner] + " sank every enemy surface ship."
  if (reason === "forfeit" && winner)
    explanation =
      "A member of " +
      names[winner === "HMS" ? "KMS" : "HMS"] +
      " left the match. Their crew forfeited."
  if (reason === "ships" && winner) explanation = names[winner] + " sank more enemy convoy ships."
  if (reason === "squares" && winner)
    explanation =
      "Ships sunk were tied. " + names[winner] + " damaged more distinct enemy convoy squares."
  return (
    <section className="result-sheet" aria-label="Final match result">
      {winner && (
        <div className="result-confetti" aria-hidden="true">
          {[4, 11, 18, 27, 33, 39, 48, 56, 61, 68, 76, 82, 89, 96].map((left) => (
            <i key={left} style={{ left: left + "%", animationDelay: (left % 7) * 70 + "ms" }} />
          ))}
        </div>
      )}
      <p>{winner ? "Crew victory" : "Final result"}</p>
      <h1>{winner ? "Congratulations, " + names[winner] + "!" : "Draw"}</h1>
      {result.spyVictory === "crew" && (
        <p>
          <strong>You win as the spy with your crew.</strong>
        </p>
      )}
      {result.spyVictory === "sabotage" && winner && (
        <p>
          <strong>You win as the spy with {names[winner]}.</strong> They hit your submarine on the
          turn after your sabotage and went on to sink it.
        </p>
      )}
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
          {crews.map((t) => (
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
