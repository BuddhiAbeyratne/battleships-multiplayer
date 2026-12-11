import { SegmentedControl, SegmentedControlItem } from "@ui-sdk/react/segmented-control"
import { Button } from "../components/ui/button"
import { ChoiceSelect } from "../components/ui/choice-select"
import { boardRules } from "../fleet.ts"
import * as game from "./practice-game"
import { coord, depthLabel, directions, letter } from "./scenario"
import { sprite } from "./sprites"

function Tube({ system, tube, children }) {
  const state = game.stateOf(tube)
  return (
    <>
      <span className="tube-slot" aria-hidden="true">
        {(tube.loaded || tube.loading) && (
          <img
            key={state}
            src={sprite({ sonar: "pinger", torpedoes: "torpedo", missiles: "missile" }[system])}
            alt=""
          />
        )}
      </span>
      {children}
      <small>{state}</small>
    </>
  )
}

export function SonarControls() {
  const tube = game.tubes.sonar[0]
  const options = [{ label: "Choose patch", value: "" }]
  for (let y = 0; y <= game.n - tube.span; y++)
    for (let x = 0; x <= game.n - tube.span; x++) {
      options.push({
        label: coord(x, y) + "–" + coord(x + tube.span - 1, y + tube.span - 1),
        value: x + "," + y,
      })
    }
  const report = game.pingerReading
  return (
    <section id="sonar">
      <h3 id="pinger-state">
        <Tube system="sonar" tube={tube}>
          Pinger tube
        </Tube>
      </h3>
      {!tube.loaded && (
        <Button
          variant="outline"
          disabled={!game.loadAllowed.sonar || tube.firing}
          onClick={game.loadPinger}
        >
          {tube.loading ? "Cancel load" : "Load pinger · 1 action"}
        </Button>
      )}
      {(tube.loaded || tube.loading) && (
        <div className="pair">
          <ChoiceSelect
            label="Search patch"
            options={options}
            disabled={tube.firing}
            value={tube.x === null ? "" : tube.x + "," + tube.y}
            onChange={(value) =>
              value ? game.selectPing(...value.split(",").map(Number)) : game.clearPatch()
            }
          />
          <Button
            variant="outline"
            disabled={!tube.fireAllowed || tube.x === null}
            onClick={game.releasePinger}
          >
            {tube.firing ? "Cancel release" : "Release pinger · 1 action"}
          </Button>
        </div>
      )}
      <p className="note">
        {tube.loaded
          ? "Ready in tube."
          : tube.loading
            ? "Load queued."
            : game.loadAllowed.sonar
              ? "Load authorized."
              : "Awaiting load permission."}
      </p>
      <div className="signal-summary">
        <i />
        <div>
          <h3>
            {report
              ? (report.stale ? "Last known · " : "") +
                (report.type === "clear" ? "No contact" : "Contact")
              : "Passive listening"}
          </h3>
          <span>
            {report
              ? coord(report.x, report.y) +
                "–" +
                coord(report.x + report.span - 1, report.y + report.span - 1) +
                " · " +
                depthLabel(report.depth)
              : "No active return"}
          </span>
        </div>
      </div>
    </section>
  )
}

function weaponNote(t) {
  const notes = []
  if (game.station === "missiles")
    notes.push(game.missileStock + " of " + boardRules(game.n).missiles + " missiles in reserve.")
  if (t.firing) notes.push("Shot queued for the captain. Cancel the shot to change this target.")
  else if (!t.loaded && !t.loading && !game.loadAllowed[game.station])
    notes.push("Awaiting load permission.")
  else if (game.station === "missiles" && t.loading)
    notes.push(
      "This turn’s missile order is the load. Earliest fire is round " + (game.round + 1) + ".",
    )
  else if ((t.loaded || t.loading) && !t.fireAllowed)
    notes.push("Awaiting fire permission for this tube.")
  else if (t.loading)
    notes.push("This torpedo can fire this turn or stay loaded for a later round.")
  else if (t.loaded) notes.push("Fire authorized.")
  if (t.result) notes.push("Last shot: " + t.result)
  return notes.join(" ")
}

export function WeaponControls() {
  const system = game.station,
    bank = game.tubes[system],
    tube = game.selectedTube()
  const queued = game.loadQueued(system),
    aimable = game.aimable(tube)
  return (
    <section id="weps">
      <h3>{system === "torpedoes" ? "Torpedo bay" : "Missile bay"}</h3>
      <SegmentedControl
        id="bays"
        className="bays"
        aria-label="Select a tube"
        value={String(game.selection[system])}
        onValueChange={(value) => game.selectTube(Number(value))}
      >
        {bank.map((item, i) => (
          <SegmentedControlItem
            value={String(i)}
            // biome-ignore lint/suspicious/noArrayIndexKey: Tube numbers identify fixed slots in each battery.
            key={i}
          >
            <Tube system={system} tube={item}>
              Tube {i + 1}
            </Tube>
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      {(queued || bank.some((t) => !t.loaded && !t.loading)) && (
        <Button
          variant="outline"
          disabled={
            queued
              ? bank.some((t) => t.loading && t.firing)
              : !game.loadAllowed[system] || (system === "missiles" && !game.missileStock)
          }
          onClick={game.loadWeapon}
        >
          {queued
            ? "Cancel load"
            : system === "torpedoes"
              ? "Load empty tubes · 1 action"
              : "Load missile · 1 action"}
        </Button>
      )}
      {(aimable || tube.firing) && (
        <div id="aim-controls">
          <h3>Target square</h3>
          <div className="pair">
            {["Column", "Row"].map((label, i) => (
              <ChoiceSelect
                key={label}
                label={"Target " + label.toLowerCase()}
                hideLabel
                options={[
                  { label, value: "" },
                  ...Array.from({ length: game.n }, (_, j) => ({
                    label: i ? String(j + 1) : letter(j),
                    value: String(j),
                  })),
                ]}
                value={String((i ? tube.y : tube.x) ?? "")}
                disabled={!aimable}
                onChange={(value) => {
                  const n = value === "" ? null : Number(value)
                  game.changeAim(i ? tube.x : n, i ? n : tube.y)
                }}
              />
            ))}
          </div>
          <div className="actions pair">
            <Button
              variant="outline"
              disabled={!game.footprint(tube) || !aimable}
              onClick={game.armWeapon}
            >
              {tube.armed ? "Disarm tube" : "Arm tube"}
            </Button>
            <Button
              id="fire"
              disabled={!tube.firing && (!tube.armed || !tube.fireAllowed)}
              onClick={game.fireWeapon}
            >
              {tube.firing ? "Cancel shot" : "Fire tube · 1 action"}
            </Button>
          </div>
        </div>
      )}
      <p className="note" aria-live="polite">
        {weaponNote(tube)}
      </p>
    </section>
  )
}

export function PilotControls() {
  return (
    <section id="helm-controls">
      <h3 id="depth-heading">Boat · {depthLabel(game.stationDepth.pilot)}</h3>
      <div className="pair">
        <Button
          variant="outline"
          aria-pressed={!game.pendingDepth()}
          disabled={!game.canChooseDepth(false)}
          onClick={() => game.choosePilotDepth(false)}
        >
          Hold depth
        </Button>
        <Button
          variant="outline"
          aria-pressed={!!game.pendingDepth()}
          disabled={!game.depthAllowed || !game.canChooseDepth(true)}
          onClick={() => game.choosePilotDepth(true)}
        >
          {game.nextDepth() === "dive" ? "Dive" : "Return to periscope"}
        </Button>
      </div>
      <p className="note" aria-live="polite">
        {game.pendingDepth()
          ? "Queued for resolution · " + depthLabel(game.pendingDepth())
          : game.depthAllowed
            ? game.canChooseDepth(true)
              ? "Depth change authorized."
              : "Move clear of the convoy before returning to periscope depth."
            : "Holding at " + depthLabel(game.stationDepth.pilot).toLowerCase() + " · 0 actions."}
      </p>
      <h3>Plot a move</h3>
      <fieldset id="directions" aria-label="Movement directions">
        {directions.map(([name, arrow, dx, dy]) => (
          <Button
            variant="outline"
            key={name}
            style={{ gridColumn: dx + 2, gridRow: dy + 2 }}
            aria-label={name}
            aria-pressed={game.helm()[0] === dx && game.helm()[1] === dy}
            disabled={!game.pilotRequested || !game.canPlot(dx, dy)}
            onClick={() => game.plotMove(dx, dy)}
          >
            {arrow}
          </Button>
        ))}
      </fieldset>
      <p className="note">
        {game.pilotRequested
          ? "Move authorized · one square."
          : "Awaiting the captain’s move request."}
      </p>
      {game.helm().some(Boolean) && (
        <Button variant="outline" disabled={!game.canPlot(0, 0)} onClick={game.clearHelm}>
          Clear move
        </Button>
      )}
    </section>
  )
}
