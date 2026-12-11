import type { FormEvent } from "react"
import { useState } from "react"
import petrel from "../../assets/sprites/hms-pennant.png"
import grebe from "../../assets/sprites/kms-pennant.png"
import boat from "../../assets/sprites/submarine.png"
import { Button } from "../components/ui/button"
import { ChoiceSelect } from "../components/ui/choice-select"
import { Input } from "../components/ui/input"
import { Label } from "../components/ui/label"
import { RadioGroup, RadioGroupItem } from "../components/ui/radio-group"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs"
import { playModeKey, useStoredValue } from "../device-storage"
import type { BoardSize } from "../fleet"
import { invitedRoom, type RoomConnection, rememberName, savedName } from "../hooks/use-room"
import type { CrewSize, TeamMode } from "../room-types"
import { TeamModePicker } from "./team-mode-picker"

export function RoomEntry({ code, busy, error, setError, change }: RoomConnection) {
  const [entry, setEntry] = useState("join")
  const creating = entry === "create"
  const playMode = useStoredValue(playModeKey) === "remote" ? "remote" : "local"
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
    if (creating) void change("", { name, mode, size, crewSize, spyMode, playMode })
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
        <Tabs
          className="entry-tabs flex-col gap-4"
          value={entry}
          onValueChange={(next) => {
            if (next) {
              setEntry(next)
              setError("")
            }
          }}
        >
          <TabsList className="h-10" aria-label="Room entry">
            <TabsTrigger value="join">Join room</TabsTrigger>
            <TabsTrigger value="create">Create room</TabsTrigger>
          </TabsList>
          <TabsContent className="entry-panel" key={entry} value={entry}>
            <h1>{creating ? "Create a room" : "Join a room"}</h1>
            <form id="room-entry-form" onSubmit={enter} aria-busy={busy}>
              <div className="grid gap-1.5">
                <Label htmlFor="entry-name">Your name</Label>
                <Input
                  id={"entry-name"}
                  autoComplete="nickname"
                  required
                  maxLength={32}
                  value={name}
                  onValueChange={setName}
                />
              </div>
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
                  <div className="grid gap-1.5">
                    <Label htmlFor="entry-code">Room code</Label>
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
                  </div>
                  <fieldset>
                    <legend id="join-kind">Join as</legend>
                    <RadioGroup<"player" | "spectator">
                      className="flex gap-5"
                      aria-labelledby="join-kind"
                      name="join-kind"
                      value={kind}
                      onValueChange={(next) => {
                        if (next) setKind(next)
                      }}
                    >
                      <Label htmlFor="join-player" className="min-h-10 cursor-pointer">
                        <RadioGroupItem id="join-player" value="player" />
                        Player
                      </Label>
                      <Label htmlFor="join-spectator" className="min-h-10 cursor-pointer">
                        <RadioGroupItem id="join-spectator" value="spectator" />
                        Spectator
                      </Label>
                    </RadioGroup>
                  </fieldset>
                </>
              )}
              <p className="iphone-launch-tip">
                To play without Safari’s toolbar, use Share → Add to Home Screen, enable Open as Web
                App if shown, then join from the Home Screen icon.
              </p>
            </form>
            {error && (
              <p className="notice" role="alert">
                {error}
              </p>
            )}
            <Button
              type="submit"
              form="room-entry-form"
              className="min-h-10"
              disabled={busy || Boolean(code)}
              focusableWhenDisabled
            >
              {code ? "Rejoining room…" : creating ? "Create as game master" : "Join room"}
            </Button>
          </TabsContent>
        </Tabs>
      </section>
    </div>
  )
}
