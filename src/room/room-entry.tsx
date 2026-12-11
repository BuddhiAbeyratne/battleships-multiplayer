import { Input } from "@ui-sdk/react/input"
import { Radio, RadioGroup } from "@ui-sdk/react/radio"
import { SegmentedControl, SegmentedControlItem } from "@ui-sdk/react/segmented-control"
import type { FormEvent } from "react"
import { useState } from "react"
import petrel from "../../assets/sprites/hms-pennant.png"
import grebe from "../../assets/sprites/kms-pennant.png"
import boat from "../../assets/sprites/submarine.png"
import { Button } from "../components/ui/button"
import { ChoiceSelect } from "../components/ui/choice-select"
import type { BoardSize } from "../fleet"
import { invitedRoom, type RoomConnection, rememberName, savedName } from "../hooks/use-room"
import type { CrewSize, TeamMode } from "../room-types"
import { TeamModePicker } from "./team-mode-picker"

export function RoomEntry({ code, busy, setError, change }: RoomConnection) {
  const [entry, setEntry] = useState("join")
  const creating = entry === "create"
  const [name, setName] = useState(savedName)
  const [inputCode, setInputCode] = useState(invitedRoom)
  const [kind, setKind] = useState<"player" | "spectator">("player")
  const [mode, setMode] = useState<TeamMode>("random")
  const [size, setSize] = useState<BoardSize>(6)

  const [crewSize, setCrewSize] = useState<CrewSize>(4)
  const [spyMode, setSpyMode] = useState(false)

  function enter(event: FormEvent) {
    event.preventDefault()
    if (busy || code) return
    rememberName(name)
    if (creating) void change("", { name, mode, size, crewSize, spyMode })
    else void change(`/${inputCode}/join`, { name, kind })
  }

  return (
    <div className="entry">
      <div className="fleet-art" aria-hidden="true">
        <div className="fleet-flags">
          <img src={petrel} alt="" />
          <img src={grebe} alt="" />
        </div>
        <img className="entry-boat" src={boat} alt="" />
      </div>
      <section className="entry-form">
        <SegmentedControl
          className="entry-tabs"
          aria-label="Room entry"
          value={entry}
          onValueChange={(next) => {
            if (next) {
              setEntry(next)
              setError("")
            }
          }}
        >
          <SegmentedControlItem value="join">Join room</SegmentedControlItem>
          <SegmentedControlItem value="create">Create room</SegmentedControlItem>
        </SegmentedControl>
        <h1>{creating ? "Create a room" : "Join a room"}</h1>
        <form onSubmit={enter} aria-busy={busy}>
          <label htmlFor={"entry-name"}>
            Your name
            <Input
              id={"entry-name"}
              autoComplete="nickname"
              required
              maxLength={32}
              value={name}
              onValueChange={setName}
            />
          </label>
          {creating ? (
            <>
              <ChoiceSelect<CrewSize>
                label="Players per crew"
                value={crewSize}
                onChange={(count) => {
                  setCrewSize(count)
                  if (count === 3) setSpyMode(false)
                }}
                options={([3, 4, 5] as const).map((value) => ({
                  value,
                  label: value + " players",
                }))}
              />
              <ChoiceSelect
                label="Spy mode"
                value={spyMode ? "on" : "off"}
                disabled={crewSize === 3}
                onChange={(v) => setSpyMode(v === "on")}
                options={[
                  { value: "off", label: crewSize === 3 ? "Off · three-player crew" : "Off" },
                  { value: "on", label: "On · one spy per crew" },
                ]}
              />
              <TeamModePicker value={mode} onChange={setMode} />
              <ChoiceSelect<BoardSize>
                label="Board size"
                value={size}
                onChange={setSize}
                options={[
                  { value: 6, label: "6 × 6" },
                  { value: 10, label: "10 × 10" },
                ]}
              />
            </>
          ) : (
            <>
              <label htmlFor={"entry-code"}>
                Room code
                <Input
                  id={"entry-code"}
                  required
                  minLength={6}
                  maxLength={6}
                  pattern="[A-Z2-9]{6}"
                  autoCapitalize="characters"
                  autoComplete="off"
                  value={inputCode}
                  onValueChange={(text) => setInputCode(text.toUpperCase().trim())}
                />
              </label>
              <fieldset>
                <legend id="join-kind">Join as</legend>
                <RadioGroup<"player" | "spectator">
                  className="switch"
                  aria-labelledby="join-kind"
                  name="join-kind"
                  value={kind}
                  onValueChange={(next) => {
                    if (next) setKind(next)
                  }}
                >
                  <Radio value="player">
                    <span className="radio-dot" />
                    Player
                  </Radio>
                  <Radio value="spectator">
                    <span className="radio-dot" />
                    Spectator
                  </Radio>
                </RadioGroup>
              </fieldset>
            </>
          )}
          <Button
            type="submit"
            className="primary"
            disabled={busy || Boolean(code)}
            focusableWhenDisabled
          >
            {code ? "Rejoining room…" : creating ? "Create as game master" : "Join room"}
          </Button>
        </form>
      </section>
    </div>
  )
}
