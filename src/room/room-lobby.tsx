import { Link } from "@tanstack/react-router"
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible"
import { lazy, useMemo, useState } from "react"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "../components/ui/alert-dialog"
import { Button } from "../components/ui/button"
import { ChoiceSelect } from "../components/ui/choice-select"
import { Input } from "../components/ui/input"
import { Label } from "../components/ui/label"
import type { RoomConnection } from "../hooks/use-room"
import { ResultForm, ResultScreen } from "../match-result"
import { hearsComms, lobbyAudioFiles } from "../radio-playback"
import type { Team } from "../room-types"
import {
  captainsChosen,
  crewReady,
  isSeatedPlayer,
  type Member,
  type RoomView,
  type TeamMode,
  teams,
} from "../room-types"
import { CrewRoster } from "./crew-roster"
import { DamageCharts } from "./damage-charts"
import { ExecutionPanel } from "./execution-panel"
import { LiveTurn } from "./live-turn"
import { SpectatorLobby } from "./spectator-lobby"
import { TeamModePicker } from "./team-mode-picker"
import { TurnTimerEditor } from "./turn-timer-editor"

const RoleDeck = lazy(async () => ({ default: (await import("../role-deck")).RoleDeck }))

function walkthroughs(me: Member) {
  if (me.kind === "spectator") return ["spectator"]
  const stations =
    me.station === "weapons" ? ["torpedoes", "missiles"] : me.station ? [me.station] : []
  return me.captain ? ["captain", ...stations] : stations
}
export function RoomLobby({
  room,
  me,
  busy,
  change,
  onDeploy,
}: Pick<RoomConnection, "change" | "busy"> & {
  room: RoomView
  me: Member
  onDeploy: () => void
}) {
  const code = room.code
  const preload = useMemo(
    () => (room.phase === "setup" ? lobbyAudioFiles(code, room.members) : []),
    [code, room.members, room.phase],
  )
  const [watch, setWatch] = useState(false)
  const spectating = me.kind === "spectator" || (me.kind === "gm" && watch)
  const [copied, setCopied] = useState("")
  const [openingMode, setOpeningMode] = useState<TeamMode | null>(null)
  const [seconds, setSeconds] = useState("")
  const [first, setFirst] = useState<Team>("HMS")
  async function copyInvite() {
    const link = new URL(location.href)
    link.searchParams.set("room", code)
    try {
      await navigator.clipboard.writeText(link.href)
      setCopied("Invite link copied")
    } catch {
      setCopied(link.href)
    }
  }

  const captainsReady = captainsChosen(room.members)
  const crewsReady = teams.every((t) => crewReady(room.members, t, room.crewSize))
  const ownCrew = me.team ? room.members.filter((m) => m.team === me.team) : []
  const seated = isSeatedPlayer(me)
  const forfeiting = room.phase === "playing" && seated
  const leaveLabel =
    me.kind === "gm" ? "Close room" : me.captain ? "Scuttle and leave" : "Forfeit and leave"
  const leaveTitle =
    me.kind === "gm"
      ? "Close this room for everyone?"
      : me.captain
        ? "Scuttle your submarine and leave?"
        : "Forfeit the match for your crew?"
  const leave = () => change(`/${code}/leave`, { phase: room.phase }, true)
  return (
    <section className="lobby">
      <header className="room-heading">
        <div>
          <p>Room code</p>
          <h1>{room.code}</h1>
        </div>
        <div className="watch-switch">
          {me.kind === "gm" && (
            <Button
              variant={watch ? "secondary" : "default"}
              aria-pressed={watch}
              onClick={() => setWatch((v) => !v)}
            >
              {watch ? "Back to game controls" : "Spectate"}
            </Button>
          )}
          <Button variant="outline" onClick={copyInvite}>
            Copy invite link
          </Button>
        </div>
      </header>
      {copied && (
        <p role="status" className="notice">
          {copied}
        </p>
      )}
      {spectating && room.phase === "setup" && <SpectatorLobby room={room} />}
      {(room.phase !== "setup" || hearsComms(room.playMode, me.kind)) && (
        <ExecutionPanel
          playing={room.phase === "playing"}
          preload={preload}
          spectator={
            spectating && room.phase !== "setup"
              ? { size: room.crewSize, team: room.turn?.team }
              : undefined
          }
          history={room.executions}
          audible={hearsComms(room.playMode, me.kind)}
        >
          {room.result && (
            <>
              <ResultScreen result={room.result} />
              {room.finalCharts && <DamageCharts size={room.size} charts={room.finalCharts} />}
            </>
          )}
        </ExecutionPanel>
      )}
      {!room.result && (
        <>
          {room.turn && (
            <LiveTurn
              key={room.turn.number}
              turn={room.turn}
              size={room.size}
              spyMode={room.spyMode}
              me={me}
              busy={busy}
              command={(action, data) => change("/" + code + "/" + action, data)}
            />
          )}
          {me.kind === "gm" && room.turn && (
            <TurnTimerEditor
              key={room.turn.number + "-" + room.turn.seconds}
              turn={room.turn}
              busy={busy}
              save={(seconds) =>
                change("/" + code + "/timer", {
                  seconds,
                  turn: room.turn?.number,
                  deadline: room.turn?.deadline,
                })
              }
            />
          )}
          {!spectating && (
            <CrewRoster
              room={room}
              me={me}
              busy={busy}
              onJoin={(team) => change(`/${code}/team`, { team })}
            />
          )}
          {!spectating && me.kind === "gm" && !room.open && (
            <div className="open-teams">
              <TeamModePicker value={openingMode ?? room.mode} onChange={setOpeningMode} />
              <Button
                className="min-h-10"
                disabled={busy}
                onClick={() => change("/" + code + "/open", { mode: openingMode ?? room.mode })}
              >
                {(openingMode ?? room.mode) === "random" ? "Assign teams" : "Open team selection"}
              </Button>
            </div>
          )}
          {me.kind === "player" && !room.open && (
            <p className="notice">Waiting for the game master to open teams.</p>
          )}
          {me.team && room.phase === "setup" && !ownCrew.some((m) => m.captain) && (
            <section className="captain-ballot">
              <h2>Elect your captain</h2>
              <p>
                {Math.floor(room.crewSize / 2) + 1} votes elect the captain. You can change your
                vote.
              </p>
              <div>
                {ownCrew.map((m) => (
                  <Button
                    key={m.id}
                    variant={me.vote === m.id ? "default" : "outline"}
                    className="h-auto min-h-10 max-w-full whitespace-normal break-all"
                    disabled={busy}
                    aria-pressed={me.vote === m.id}
                    onClick={() => change("/" + code + "/captain", { candidate: m.id })}
                  >
                    {m.name} · {ownCrew.filter((v) => v.vote === m.id).length} votes
                  </Button>
                ))}
              </div>
            </section>
          )}
          {me.team &&
            room.phase === "setup" &&
            ownCrew.some((m) => m.captain) &&
            !captainsReady && (
              <p className="notice">
                Your crew has a captain. Stations open when the other crew elects theirs.
              </p>
            )}
          {me.team &&
            room.phase === "setup" &&
            captainsReady &&
            (!me.captain || room.crewSize === 3) && (
              <RoleDeck
                size={room.crewSize}
                members={room.members}
                me={me}
                busy={busy}
                claim={(station) => change("/" + code + "/station", { station })}
              />
            )}
          {room.phase === "playing" && room.spyMode && me.kind === "player" && (
            <Collapsible className="room-help">
              <CollapsibleTrigger render={<Button variant="link" className="px-0" />}>
                Reveal my private assignment
              </CollapsibleTrigger>
              <CollapsiblePanel>
                <p>{room.isSpy ? "You are the spy." : "You are loyal to your crew."}</p>
              </CollapsiblePanel>
            </Collapsible>
          )}
          {!spectating && room.open && room.phase === "setup" && (
            <section className="fleet-ready">
              <h3>
                Fleet deployment · {room.size} × {room.size}
              </h3>
              <p>
                {teams.map((t) => t + " " + (room.ready[t] ? "ready" : "preparing")).join(" · ")}
              </p>
              {me.captain && (
                <Button className="min-h-10" onClick={onDeploy}>
                  {room.deployment?.ready ? "Review deployment" : "Deploy fleet"}
                </Button>
              )}
              {me.kind === "gm" && !crewsReady && (
                <p>Fill both crews, elect both captains, and claim every station to start.</p>
              )}
              {me.kind === "gm" && (
                <form
                  className="turn-start"
                  onSubmit={(event) => {
                    event.preventDefault()
                    void change("/" + code + "/start", { first, seconds: Number(seconds) })
                  }}
                >
                  <ChoiceSelect
                    label="Play mode"
                    value={room.playMode}
                    disabled={busy}
                    options={[
                      { value: "local", label: "Local · game master audio" },
                      { value: "remote", label: "Remote · audio on every device" },
                    ]}
                    onChange={(mode) => change("/" + code + "/playmode", { mode })}
                  />
                  <ChoiceSelect<Team>
                    label="First turn"
                    value={first}
                    options={teams.map((team) => ({ value: team, label: team }))}
                    onChange={setFirst}
                  />
                  <div className="grid gap-1.5">
                    <Label htmlFor="turn-seconds">Turn timer (seconds)</Label>
                    <Input
                      id="turn-seconds"
                      type="number"
                      min="0"
                      max="3600"
                      step="1"
                      placeholder="Off"
                      value={seconds}
                      onValueChange={setSeconds}
                      aria-describedby="turn-limit-hint"
                    />
                  </div>
                  <p id="turn-limit-hint">
                    Leave blank for untimed play. When time runs out, the crew passes.
                  </p>
                  <Button
                    type="submit"
                    className="min-h-10"
                    disabled={busy || !crewsReady || !room.ready.HMS || !room.ready.KMS}
                  >
                    Start match
                  </Button>
                </form>
              )}
            </section>
          )}
          {!spectating && room.phase === "playing" && !room.turn && me.kind === "gm" && (
            <ResultForm busy={busy} publish={(entry) => change("/" + code + "/finish", entry)} />
          )}
          {spectating ? null : me.kind === "gm" ? (
            <Collapsible className="room-help">
              <CollapsibleTrigger render={<Button variant="link" className="px-0" />}>
                Game master guide
              </CollapsibleTrigger>
              <CollapsiblePanel>
                <ol>
                  <li>Share the invite and wait for players and spectators to join.</li>
                  <li>
                    Open team selection or assign balanced teams. Spectators stay outside the crews.
                  </li>
                  <li>
                    Elect both captains before drafting station cards. A three-player captain also
                    claims a station. Start once both crews are staffed and their fleets are locked.
                  </li>
                  <li>
                    Choose the first crew and an optional turn timer. Once play starts, follow the
                    charts as captains submit orders. The room keeps score and announces the winner.
                  </li>
                </ol>
              </CollapsiblePanel>
            </Collapsible>
          ) : (
            walkthroughs(me).map((role) => (
              <a
                key={role}
                className="tour-link"
                target={seated ? "_blank" : undefined}
                rel={seated ? "opener" : undefined}
                href={
                  import.meta.env.BASE_URL +
                  "docs/board-and-sprite-plan.html" +
                  "#guide=" +
                  role +
                  "&room=" +
                  code +
                  "&size=" +
                  room.size +
                  "&spy=" +
                  (room.spyMode ? "on" : "off")
                }
              >
                Open {role} walkthrough{seated && " in a new tab"}
              </a>
            ))
          )}
        </>
      )}
      <footer className="flex flex-wrap items-center gap-4">
        {me.kind === "gm" && !watch && (
          <Link to="/test-devices" className="text-sm text-primary underline">
            Test devices
          </Link>
        )}
        {me.kind === "gm" && watch ? null : me.kind === "gm" || forfeiting ? (
          <AlertDialog
            onOpenChange={(open, details) => {
              if (!open && details.returnValue === "confirm") void leave()
            }}
          >
            <AlertDialogTrigger disabled={busy} render={<Button variant="outline" />}>
              {leaveLabel}
            </AlertDialogTrigger>

            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{leaveTitle}</AlertDialogTitle>
                <AlertDialogDescription>
                  {forfeiting
                    ? `Your crew (${me.team}) will lose the match immediately. The other crew wins.`
                    : "Everyone in the room will return to room entry."}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogCancel variant="destructive" value="confirm">
                  {leaveLabel}
                </AlertDialogCancel>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : (
          <Button variant="outline" disabled={busy} onClick={leave}>
            Leave room
          </Button>
        )}
      </footer>
    </section>
  )
}
