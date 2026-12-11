import { SegmentedControl, SegmentedControlItem } from "@ui-sdk/react/segmented-control"
import { useState } from "react"
import { Button } from "../components/ui/button"
import { ChoiceSelect } from "../components/ui/choice-select"
import { Toggle } from "../components/ui/toggle"
import * as game from "./practice-game"
import { coord, hulls, stations, vesselName } from "./scenario"
import { sprite } from "./sprites"

function Permissions() {
  return (
    <section id="permissions">
      <div id="weapon-permissions">
        {game.tubeStations.map((system) => {
          const bank = game.tubes[system]
          return (
            <fieldset key={system}>
              <legend>
                {stations[system][0]} · {bank.filter((t) => t.loaded).length}/{bank.length} loaded
              </legend>
              <Toggle
                variant="outline"
                pressed={game.loadAllowed[system]}
                disabled={!game.permissionAvailable(system, -1)}
                aria-label={stations[system][0] + " · allow load"}
                onPressedChange={() => game.togglePermission(system, -1)}
              >
                Allow load
              </Toggle>
              {bank.map((tube, i) => (
                <Toggle
                  variant="outline"
                  // biome-ignore lint/suspicious/noArrayIndexKey: Tube numbers are the fixed permission identifiers.
                  key={i}
                  pressed={tube.fireAllowed}
                  disabled={!game.permissionAvailable(system, i)}
                  aria-label={
                    stations[system][0] +
                    " · " +
                    (system === "sonar"
                      ? "allow pinger release"
                      : "allow fire from tube " + (i + 1))
                  }
                  onPressedChange={() => game.togglePermission(system, i)}
                >
                  {system === "sonar"
                    ? "Allow release"
                    : bank.length === 1
                      ? "Allow fire"
                      : "Allow fire " + (i + 1)}
                </Toggle>
              ))}
            </fieldset>
          )
        })}
      </div>
      <div className="pair">
        <Toggle
          variant="outline"
          pressed={game.pilotRequested}
          disabled={game.pilotRequested ? !game.canPlot(0, 0) : !game.freeActions()}
          onPressedChange={game.requestPilot}
        >
          Request pilot move
        </Toggle>
        <Toggle
          variant="outline"
          pressed={game.depthAllowed}
          disabled={game.depthAllowed ? !game.canChooseDepth(false) : !game.freeActions()}
          onPressedChange={game.requestDepth}
        >
          Allow depth change
        </Toggle>
      </div>
    </section>
  )
}

function Convoy() {
  const [chosen, setChosen] = useState(null)
  const ship = game.plannedFleet()[game.selectedShip]
  const options = game
    .destinations()
    .map(({ x, y }) => ({ label: coord(x, y), value: coord(x, y) }))
  const destination = options.some((item) => item.value === chosen) ? chosen : options[0]?.value
  const disabled = !destination || !game.freeActions()
  return (
    <section id="command">
      <ChoiceSelect
        label={`Move ${vesselName(ship[0])} from ${coord(ship[1], ship[2])}`}
        value={destination ?? null}
        placeholder="No open square"
        disabled={disabled}
        options={options}
        onChange={setChosen}
      />
      <Button variant="outline" disabled={disabled} onClick={() => game.moveShip(destination)}>
        Queue move
      </Button>
      {game.convoyOrders().length > 0 && (
        <Button variant="outline" disabled={!game.canUndoShip()} onClick={game.undoShip}>
          Undo last convoy move
        </Button>
      )}
      <SegmentedControl
        className="roster"
        aria-label="Convoy roster"
        value={String(game.selectedShip)}
        onValueChange={(next) => game.selectShip(Number(next))}
      >
        {game.fleet.map(([id, x, y], i) => (
          <SegmentedControlItem
            // biome-ignore lint/suspicious/noArrayIndexKey: Convoy slots remain stable as hull positions change.
            key={i}
            value={String(i)}
          >
            {vesselName(id)} · {coord(x, y)} <img alt="" width={hulls[id] * 10} src={sprite(id)} />
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
    </section>
  )
}

function Orders() {
  const orders = game.queuedOrders()
  const reserved = game.suspect !== null
  return (
    <section id="turn">
      <h3>Queued orders</h3>
      <ul id="orders">
        {(orders.length ? orders : ["No pending orders."]).map((order, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: Orders are a read-only ordered log and descriptions can repeat.
          <li key={i}>{order}</li>
        ))}
      </ul>
      <p id="results" className="note" aria-live="polite">
        {game.results}
      </p>
      <Toggle
        variant="outline"
        pressed={reserved}
        disabled={
          !reserved &&
          (!game.spyMode || game.round < 2 || game.ejected.size >= 2 || !game.freeActions())
        }
        onPressedChange={game.toggleArrest}
      >
        {reserved ? "Cancel arrest" : "Arrest mode"}
      </Toggle>
      {reserved && (
        <ChoiceSelect
          label="Suspect"
          value={game.suspect}
          onChange={game.nominate}
          options={game.crew
            .filter((k) => !game.ejected.has(k))
            .map((k) => ({ value: k, label: game.crewName(k) }))}
        />
      )}
      <p className="note">
        {!game.spyMode
          ? "Available in spy mode."
          : game.round < 2
            ? "Arrests open in round 2."
            : reserved
              ? "One action reserved. The hearing begins when the turn is committed."
              : 2 - game.ejected.size + " ejections remaining."}
      </p>
    </section>
  )
}

export function CaptainControls({ onPanelChange }) {
  return (
    <>
      <SegmentedControl
        id="captain-tabs"
        aria-label="Captain controls"
        value={game.captainPanel}
        onValueChange={onPanelChange}
      >
        <SegmentedControlItem value="permissions">Permissions</SegmentedControlItem>
        <SegmentedControlItem value="command">Convoy</SegmentedControlItem>
        <SegmentedControlItem value="turn">Orders</SegmentedControlItem>
      </SegmentedControl>
      {game.captainPanel === "permissions" ? (
        <Permissions />
      ) : game.captainPanel === "command" ? (
        <Convoy />
      ) : (
        <Orders />
      )}
    </>
  )
}
