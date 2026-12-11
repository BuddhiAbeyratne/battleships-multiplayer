import { Button } from "../components/ui/button"
import { Checkbox } from "../components/ui/checkbox"
import { Label } from "../components/ui/label"
import "../styles.css"
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible"
import { SegmentedControl, SegmentedControlItem } from "@ui-sdk/react/segmented-control"
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react"
import { createRoot } from "react-dom/client"
import { FullscreenButton } from "../components/fullscreen-button"
import { ChoiceSelect } from "../components/ui/choice-select"
import { boardOptions, offeredBoardSizes } from "../fleet.ts"
import { CaptainControls } from "./captain-controls"
import { PilotControls, SonarControls, WeaponControls } from "./crew-controls"
import { guides } from "./guides"
import * as game from "./practice-game"
import { RoleGuide } from "./role-guide"
import { depthLabel, stations } from "./scenario"
import { SpectatorDisplay, useSpectatorWindow } from "./spectator-display"
import { StationConsole } from "./station-console"
import { usePhoneLayout } from "./use-phone-layout"
import "./public-display.css"
import "./walkthrough.css"

const launch = new URLSearchParams(location.hash.slice(1))
const roomSpyMode = launch.has("room") && ["on", "off"].includes(launch.get("spy"))
if (roomSpyMode) game.setSpyMode(launch.get("spy") === "on")
const requested = launch.get("guide")
const guided = Object.hasOwn(guides, requested)
const initialRole = guided ? requested : "spectator"
const room = guided && /^[A-Z2-9]{6}$/.test(launch.get("room") ?? "") ? launch.get("room") : null
const requestedSize = Number(launch.get("size"))
const legacyBoard = room && [6, 10].includes(requestedSize)
game.resetSize(legacyBoard || offeredBoardSizes.includes(requestedSize) ? requestedSize : 7)
if (initialRole !== "spectator") game.chooseStation(initialRole)

function Settings() {
  return (
    <Collapsible className="settings">
      <CollapsibleTrigger
        render={<Button variant="outline" className="max-[600px]:px-1.5 max-[600px]:text-xs" />}
      >
        Match
      </CollapsibleTrigger>
      <CollapsiblePanel className="settings-panel">
        <ChoiceSelect
          label="Board"
          value={game.n}
          onChange={game.resetSize}
          options={
            legacyBoard && game.n === requestedSize
              ? [
                  ...boardOptions,
                  {
                    value: requestedSize,
                    label: `${requestedSize} × ${requestedSize}`,
                    disabled: true,
                  },
                ]
              : boardOptions
          }
        />
        <Label htmlFor="walkthrough-spy" className="min-h-8 cursor-pointer">
          <Checkbox
            id="walkthrough-spy"
            checked={game.spyMode}
            disabled={game.round > 1 || roomSpyMode}
            onCheckedChange={game.setSpyMode}
          />{" "}
          Spy mode
        </Label>
      </CollapsiblePanel>
    </Collapsible>
  )
}

function Hearing() {
  const heading = useRef(null)
  useLayoutEffect(() => {
    heading.current.focus()
  }, [])
  const remaining = game.hearing.remaining
  const defense = remaining <= 30
  const person = game.crewName(game.suspect)
  return (
    <section id="hearing" aria-labelledby="hearing-title">
      <h2 id="hearing-title" tabIndex={-1} ref={heading}>
        Arrest hearing
      </h2>
      <p aria-live="polite">
        {defense
          ? person + " has the floor."
          : "The captain presents the case against the " + person + "."}
      </p>
      <p id="clock" role="timer">
        {defense ? remaining : remaining - 30} s · {defense ? "Defense" : "Accusation"}
      </p>
      {defense && (
        <>
          <p>Choose the verdict for the bell. The default is retain.</p>
          <SegmentedControl
            aria-label="Verdict"
            value={game.hearing.eject ? "eject" : "retain"}
            onValueChange={(v) => game.chooseVerdict(v === "eject")}
          >
            <SegmentedControlItem value="retain">Retain</SegmentedControlItem>
            <SegmentedControlItem value="eject">Eject</SegmentedControlItem>
          </SegmentedControl>
        </>
      )}
    </section>
  )
}

function CrewView({ onPanelChange, commitButton }) {
  const role = game.station
  const cover = game.operators[role]
  return (
    <div className="layout">
      <header className="bridge-head">
        <div>
          <i className="lamp" />
          <span>HMS Petrel</span>
          <b>/</b>
          <h1>{stations[role][0]}</h1>
        </div>
        <span>
          Round {String(game.opponentTurn ? game.round - 1 : game.round).padStart(2, "0")}
        </span>
      </header>
      <StationConsole station={role} pingerReading={game.pingerReading} />
      <aside inert={game.opponentTurn}>
        {role !== "pilot" && (
          <p className="note">Your submarine · {depthLabel(game.stationDepth.pilot)}</p>
        )}
        {cover && cover !== role && <p className="note">Covered by {stations[cover][0]}</p>}
        {role === "captain" ? (
          <CaptainControls onPanelChange={onPanelChange} />
        ) : role === "sonar" ? (
          <SonarControls />
        ) : role === "pilot" ? (
          <PilotControls />
        ) : (
          <WeaponControls />
        )}
      </aside>
      {role === "captain" && (
        <footer>
          <span>
            {game.opponentTurn ? "Standing by" : game.freeActions() + " / 4 actions free"}
          </span>
          <Button
            ref={commitButton}
            id="resolve"
            disabled={game.opponentTurn}
            focusableWhenDisabled
            onClick={game.commitTurn}
          >
            {game.opponentTurn ? "KMS Grebe turn" : "Commit turn →"}
          </Button>
        </footer>
      )}
    </div>
  )
}

function Walkthrough() {
  useSyncExternalStore(game.subscribe, game.getRevision)
  usePhoneLayout()
  const [role, setRole] = useState(initialRole)
  const [step, setStep] = useState(guided ? 0 : null)
  const trigger = useRef(null)
  const commitButton = useRef(null)
  const wasHearing = useRef(false)
  const snapshot = game.publicSnapshot()
  const display = useSpectatorWindow(snapshot)
  function switchRole(next) {
    setStep(null)
    if (next !== "spectator") game.chooseStation(next)
    setRole(next)
  }
  function go(next) {
    const panel = guides[role][next][3]
    if (panel) game.setCaptainPanel(panel)
    setStep(next)
  }
  function selectPanel(panel) {
    game.setCaptainPanel(panel)
    if (step !== null) setStep(guides.captain.findIndex((entry) => entry[3] === panel))
  }
  function closeGuide() {
    setStep(null)
    trigger.current?.focus()
  }
  const hearing = !!game.hearing
  useLayoutEffect(() => {
    if (hearing) setStep(null)
    else if (wasHearing.current) commitButton.current?.focus()
    wasHearing.current = hearing
  }, [hearing])
  return (
    <main>
      {display.display}
      {hearing ? (
        <Hearing />
      ) : (
        <>
          <header className="controls">
            {room ? (
              <a id="room-return" href={`../?room=${room}`}>
                Back to lobby
              </a>
            ) : (
              <SegmentedControl
                className="stations"
                aria-label="View a role"
                value={role}
                onValueChange={switchRole}
              >
                {Object.entries(stations).map(([key, [name]]) => (
                  <SegmentedControlItem key={key} value={key}>
                    {name}
                  </SegmentedControlItem>
                ))}
                <SegmentedControlItem value="spectator">Spectators</SegmentedControlItem>
              </SegmentedControl>
            )}
            <Button
              variant="outline"
              ref={trigger}
              id="guide-open"
              aria-expanded={step !== null}
              aria-controls={step !== null ? "role-guide" : undefined}
              onClick={() => go(0)}
            >
              Role guide
            </Button>
            {role === "spectator" ? (
              <Button variant="outline" id="open-display" onClick={display.open}>
                Pop out ↗
              </Button>
            ) : (
              <Settings />
            )}
            <FullscreenButton />
          </header>
          {step !== null && <RoleGuide role={role} step={step} go={go} close={closeGuide} />}
          {role === "spectator" ? (
            <>
              <section id="public-screen" aria-label="Spectators">
                <SpectatorDisplay snapshot={snapshot} />
              </section>
              <span role="status">{display.status}</span>
            </>
          ) : (
            <CrewView onPanelChange={selectPanel} commitButton={commitButton} />
          )}
        </>
      )}
    </main>
  )
}
createRoot(document.getElementById("walkthrough")).render(<Walkthrough />)
