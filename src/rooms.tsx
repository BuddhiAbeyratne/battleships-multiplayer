import { Link } from "@tanstack/react-router"
import type { FormEvent } from "react"
import { useEffect, useRef, useState } from "react"
import petrel from "../assets/sprites/hms-pennant.png"
import grebe from "../assets/sprites/kms-pennant.png"
import boat from "../assets/sprites/submarine.png"
import stationBoard from "../docs/board-and-sprite-plan.html?url"
import { DeploymentScreen } from "./deployment"
import type { BoardSize } from "./fleet"
import { ResultForm, ResultScreen } from "./match-result"
import { RoleDeck } from "./role-deck"
// biome-ignore lint/style/noRestrictedImports: Rooms owns the client snapshot and room I/O.
import * as roomClient from "./room-client"
import type { CrewSize, Member, RoomView, TeamMode } from "./room-types"
import { captainsChosen, crewReady, stationNames, teams } from "./room-types"
import "./rooms.css"

const crews = { HMS: { name: "HMS Petrel", flag: petrel }, KMS: { name: "KMS Grebe", flag: grebe } }

function walkthroughs(me: Member) {
  if (me.kind === "spectator") return ["spectator"]
  const stations =
    me.station === "weapons" ? ["torpedoes", "missiles"] : me.station ? [me.station] : []
  return me.captain ? ["captain", ...stations] : stations
}
function ModePicker({ value, onChange }: { value: TeamMode; onChange: (mode: TeamMode) => void }) {
  return (
    <label>
      Team assignment
      <select value={value} onChange={(e) => onChange(e.target.value as TeamMode)}>
        <option value="random">Random balanced teams</option>
        <option value="choose">Players choose their team</option>
      </select>
    </label>
  )
}

export function Rooms() {
  const [code, setCode] = useState(roomClient.resumableRoom)
  const [room, setRoom] = useState<RoomView | null>(null)
  const [creating, setCreating] = useState(false)
  const [inputCode, setInputCode] = useState(roomClient.invitedRoom)
  const [name, setName] = useState(roomClient.savedName)
  const [kind, setKind] = useState<"player" | "spectator">("player")
  const [mode, setMode] = useState<TeamMode>("random")
  const [size, setSize] = useState<BoardSize>(6)
  const [crewSize, setCrewSize] = useState<CrewSize>(4)
  const [spyMode, setSpyMode] = useState(false)
  const [deploying, setDeploying] = useState(false)
  const [openingMode, setOpeningMode] = useState<TeamMode | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [copied, setCopied] = useState("")
  const version = useRef(0)
  const sending = useRef(false)

  useEffect(() => {
    if (!code) return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      const start = version.current
      try {
        const next = await roomClient.requestRoom("/" + code, undefined, controller.signal)
        if (!controller.signal.aborted && start === version.current && !sending.current) {
          setRoom(next)
          setError((previous) => (previous === "Reconnecting to room…" ? "" : previous))
        }
      } catch (err) {
        if (!controller.signal.aborted && start === version.current && !sending.current) {
          if (err instanceof roomClient.RoomError && [403, 404].includes(err.status)) {
            setRoom(null)
            setCode("")
            roomClient.rememberRoom("")
            setError(err.message)
            return
          }
          setError("Reconnecting to room…")
        }
      }
      if (!controller.signal.aborted) timer = setTimeout(poll, 1500)
    }
    void poll()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [code])

  async function change(path: string, payload: object, leaving = false) {
    if (sending.current) return
    sending.current = true
    version.current++
    setBusy(true)
    setError("")
    try {
      const next = await roomClient.requestRoom(path, payload)
      if (leaving) {
        setRoom(null)
        setCode("")
        roomClient.rememberRoom("")
        setCopied("")
        setInputCode("")
        setDeploying(false)
      } else {
        if (next.code !== code) {
          roomClient.rememberRoom(next.code)
          setCode(next.code)
          setCopied("")
          setOpeningMode(null)
        }
        setRoom(next)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach the room.")
    } finally {
      version.current++
      sending.current = false
      setBusy(false)
    }
  }

  function enter(event: FormEvent) {
    event.preventDefault()
    roomClient.rememberName(name)
    void change(
      creating ? "" : "/" + inputCode.trim().toUpperCase() + "/join",
      creating ? { name, mode, size, crewSize, spyMode } : { name, kind },
    )
  }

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

  const me = room?.members.find((m) => m.id === room.me)
  const waiting = room?.members.filter((m) => m.kind === "player" && !m.team) ?? []
  const spectators = room?.members.filter((m) => m.kind === "spectator") ?? []
  const captainsReady = room && captainsChosen(room.members)
  const crewsReady = room && teams.every((t) => crewReady(room.members, t, room.crewSize))
  const deployment = room?.deployment
  const ownCrew = room && me?.team ? room.members.filter((m) => m.team === me.team) : []
  function names(members: Member[]) {
    return members.map((m) => m.name + (m.id === me?.id ? " (you)" : "")).join(", ")
  }
  return (
    <main className="room-shell">
      <header className="mast">
        <img src={boat} alt="" />
        <span>BattleShips</span>
        <Link to="/game-master" className="ml-auto text-sm underline">
          Game master controls
        </Link>
      </header>
      {!room || !me ? (
        <div className="entry">
          <div className="fleet-art" aria-hidden="true">
            <div className="fleet-flags">
              <img src={petrel} alt="" />
              <img src={grebe} alt="" />
            </div>
            <img className="entry-boat" src={boat} alt="" />
          </div>
          <section className="entry-form">
            <nav aria-label="Room entry">
              <button
                type="button"
                aria-pressed={!creating}
                onClick={() => {
                  setCreating(false)
                  setError("")
                }}
              >
                Join room
              </button>
              <button
                type="button"
                aria-pressed={creating}
                onClick={() => {
                  setCreating(true)
                  setError("")
                }}
              >
                Create room
              </button>
            </nav>
            <h1>{creating ? "Create a room" : "Join a room"}</h1>
            <form onSubmit={enter}>
              <label>
                Your name
                <input
                  autoComplete="nickname"
                  required
                  maxLength={32}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              {creating ? (
                <>
                  <label>
                    Players per crew
                    <select
                      value={crewSize}
                      onChange={(e) => {
                        const count = Number(e.target.value) as CrewSize
                        setCrewSize(count)
                        if (count === 3) setSpyMode(false)
                      }}
                    >
                      {[3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n} players
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Spy mode
                    <select
                      value={spyMode ? "on" : "off"}
                      disabled={crewSize === 3}
                      onChange={(e) => setSpyMode(e.target.value === "on")}
                    >
                      <option value="off">
                        {crewSize === 3 ? "Off · three-player crew" : "Off"}
                      </option>
                      <option value="on">On · one spy per crew</option>
                    </select>
                  </label>
                  <ModePicker value={mode} onChange={setMode} />
                  <label>
                    Board size
                    <select
                      value={size}
                      onChange={(e) => setSize(Number(e.target.value) as BoardSize)}
                    >
                      <option value={6}>6 × 6</option>
                      <option value={10}>10 × 10</option>
                    </select>
                  </label>
                </>
              ) : (
                <>
                  <label>
                    Room code
                    <input
                      required
                      minLength={6}
                      maxLength={6}
                      pattern="[A-Z2-9]{6}"
                      autoCapitalize="characters"
                      autoComplete="off"
                      value={inputCode}
                      onChange={(e) => setInputCode(e.target.value.toUpperCase().trim())}
                    />
                  </label>
                  <fieldset>
                    <legend>Join as</legend>
                    <div className="switch">
                      {(["player", "spectator"] as const).map((k) => (
                        <label key={k}>
                          <input
                            type="radio"
                            name="join-kind"
                            checked={kind === k}
                            onChange={() => setKind(k)}
                          />
                          {k === "player" ? "Player" : "Spectator"}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </>
              )}
              <button type="submit" className="primary" disabled={busy || Boolean(code)}>
                {code ? "Rejoining room…" : creating ? "Create as game master" : "Join room"}
              </button>
            </form>
          </section>
        </div>
      ) : deploying && room.phase === "setup" && deployment && me.team ? (
        <DeploymentScreen
          size={room.size}
          team={me.team}
          deployment={deployment}
          busy={busy}
          back={() => setDeploying(false)}
          save={(poses, ready) =>
            change("/" + code + "/deploy", { poses, ready, revision: deployment.revision })
          }
        />
      ) : (
        <section className="lobby">
          <header className="room-heading">
            <div>
              <p>Room code</p>
              <h1>{room.code}</h1>
            </div>
            <button type="button" onClick={copyInvite}>
              Copy invite link
            </button>
          </header>
          {copied && (
            <p role="status" className="notice">
              {copied}
            </p>
          )}
          {room.result ? (
            <ResultScreen result={room.result} />
          ) : (
            <>
              <div className="roster-title">
                <h2>{room.phase === "playing" ? "Match in progress" : "Room lobby"}</h2>
                <span>
                  {room.crewSize} per crew · Spy mode {room.spyMode ? "on" : "off"}
                </span>
              </div>
              <div className="crew-list">
                {teams.map((team) => {
                  const crew = room.members.filter((m) => m.team === team)
                  return (
                    <section key={team}>
                      <div className="crew-name">
                        <img src={crews[team].flag} alt="" />
                        <h3>{crews[team].name}</h3>
                      </div>
                      {crew.length ? (
                        <ul>
                          {crew.map((m) => (
                            <li key={m.id}>
                              <span>
                                {m.name}
                                {m.id === me.id ? " (you)" : ""}
                              </span>
                              <small>
                                {[m.captain && "Captain", m.station && stationNames[m.station]]
                                  .filter(Boolean)
                                  .join(" · ") ||
                                  (captainsReady ? "Choosing station" : "Crew member")}
                              </small>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p>Awaiting crew</p>
                      )}
                      {room.phase === "setup" &&
                        !room.fixedTeam &&
                        room.open &&
                        room.mode === "choose" &&
                        me.kind === "player" &&
                        me.team !== team && (
                          <button
                            type="button"
                            disabled={busy || crew.length >= room.crewSize}
                            onClick={() => change("/" + code + "/team", { team })}
                          >
                            {crew.length >= room.crewSize ? team + " full" : "Join " + team}
                          </button>
                        )}
                    </section>
                  )
                })}
              </div>
              <dl className="room-roll">
                <dt>Game master</dt>
                <dd>{names(room.members.filter((m) => m.kind === "gm"))}</dd>
                {waiting.length > 0 && (
                  <>
                    <dt>Awaiting team</dt>
                    <dd>{names(waiting)}</dd>
                  </>
                )}
                {spectators.length > 0 && (
                  <>
                    <dt>Spectators</dt>
                    <dd>{names(spectators)}</dd>
                  </>
                )}
              </dl>
              {me.kind === "gm" && !room.open && (
                <div className="open-teams">
                  <ModePicker value={openingMode ?? room.mode} onChange={setOpeningMode} />
                  <button
                    type="button"
                    className="primary"
                    disabled={busy}
                    onClick={() => change("/" + code + "/open", { mode: openingMode ?? room.mode })}
                  >
                    {(openingMode ?? room.mode) === "random"
                      ? "Assign teams"
                      : "Open team selection"}
                  </button>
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
                      <button
                        type="button"
                        key={m.id}
                        disabled={busy}
                        aria-pressed={me.vote === m.id}
                        onClick={() => change("/" + code + "/captain", { candidate: m.id })}
                      >
                        {m.name} · {ownCrew.filter((v) => v.vote === m.id).length} votes
                      </button>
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
                <details className="room-help">
                  <summary>Reveal my private assignment</summary>
                  <p>{room.isSpy ? "You are the spy." : "You are loyal to your crew."}</p>
                </details>
              )}
              {room.open && room.phase === "setup" && (
                <section className="fleet-ready">
                  <h3>
                    Fleet deployment · {room.size} × {room.size}
                  </h3>
                  <p>
                    {teams
                      .map((t) => t + " " + (room.ready[t] ? "ready" : "preparing"))
                      .join(" · ")}
                  </p>
                  {me.captain && (
                    <button type="button" className="primary" onClick={() => setDeploying(true)}>
                      {room.deployment?.ready ? "Review deployment" : "Deploy fleet"}
                    </button>
                  )}
                  {me.kind === "gm" && !crewsReady && (
                    <p>Fill both crews, elect both captains, and claim every station to start.</p>
                  )}
                  {me.kind === "gm" && (
                    <button
                      type="button"
                      className="primary"
                      disabled={busy || !crewsReady || !room.ready.HMS || !room.ready.KMS}
                      onClick={() => change("/" + code + "/start", {})}
                    >
                      Start match
                    </button>
                  )}
                </section>
              )}
              {room.phase === "playing" && me.kind === "gm" && (
                <ResultForm
                  busy={busy}
                  publish={(entry) => change("/" + code + "/finish", entry)}
                />
              )}
              {me.kind === "gm" ? (
                <details className="room-help">
                  <summary>Game master guide</summary>
                  <ol>
                    <li>Share the invite and wait for players and spectators to join.</li>
                    <li>
                      Open team selection or assign balanced teams. Spectators stay outside the
                      crews.
                    </li>
                    <li>
                      Elect both captains before drafting station cards. A three-player captain also
                      claims a station. Start once both crews are staffed and their fleets are
                      locked.
                    </li>
                    <li>
                      At match end, record convoy totals and any submarine loss to publish the
                      result.
                    </li>
                  </ol>
                </details>
              ) : (
                walkthroughs(me).map((role) => (
                  <a
                    key={role}
                    className="tour-link"
                    href={
                      stationBoard +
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
                    Open {role} walkthrough
                  </a>
                ))
              )}
            </>
          )}
          <footer>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (me.kind !== "gm" || window.confirm("Close this room for everyone?"))
                  void change("/" + code + "/leave", {}, true)
              }}
            >
              {me.kind === "gm" ? "Close room" : "Leave room"}
            </button>
          </footer>
        </section>
      )}
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
    </main>
  )
}
