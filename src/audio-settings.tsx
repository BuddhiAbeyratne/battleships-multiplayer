import { Link } from "@tanstack/react-router"
import { ArrowLeft, Volume2 } from "lucide-react"
import { useState } from "react"
import { start } from "tone"
import { useAudioPreferences } from "./audio-preferences"
import { Checkbox } from "./components/ui/checkbox"
import { Label } from "./components/ui/label"
import { useDocumentTitle } from "./hooks/use-document-title"
import { invitedRoom } from "./hooks/use-room"

const controls = [
  { id: "muted", label: "Mute all sound", detail: "Silence everything on this device." },
  { id: "voice", label: "Radio voices", detail: "Spoken commands and crew replies." },
  {
    id: "effects",
    label: "Sound effects",
    detail: "Tube loads, launches, explosions, sinking hulls, and clanks.",
  },
  {
    id: "music",
    label: "Background music",
    detail: "Grey Water March plays underneath the match.",
  },
] as const

export function AudioSettings() {
  useDocumentTitle("Audio settings · BattleShips")
  const prefs = useAudioPreferences()
  const [unlockError, setUnlockError] = useState(false)
  const code = invitedRoom()
  return (
    <main className="station-page mx-auto w-full max-w-xl px-6 py-10 sm:py-14">
      <Link
        to="/"
        search={code ? { room: code } : {}}
        className="inline-flex min-h-11 items-center gap-2 text-sm text-primary underline"
      >
        <ArrowLeft size={16} aria-hidden="true" /> Back to room
      </Link>
      <h1 className="mb-2 mt-5 flex items-center gap-3 text-3xl font-semibold">
        <Volume2 aria-hidden="true" />
        Audio settings
      </h1>
      <p className="mb-5 text-muted-foreground">
        Choose what you hear on this device. Radio captions stay visible.
      </p>
      <div className="divide-y divide-border rounded-lg border border-border bg-card px-4">
        {controls.map(({ id, label, detail }) => {
          const flag = prefs[id]
          const disabled = id !== "muted" && prefs.muted.on
          return (
            <div className="flex min-h-16 items-center gap-4 py-3" key={id}>
              <Label
                htmlFor={"audio-" + id}
                className="min-h-10 grow cursor-pointer flex-col items-start justify-center gap-1"
              >
                <span>{label}</span>
                <span
                  id={"hint-" + id}
                  className="text-sm leading-snug font-normal text-muted-foreground"
                >
                  {detail}
                </span>
              </Label>
              <Checkbox
                id={"audio-" + id}
                aria-label={label}
                aria-describedby={"hint-" + id}
                checked={flag.on}
                disabled={disabled}
                onCheckedChange={(value) => {
                  const on = value === true
                  flag.set(on)
                  if (id === "muted" ? !on : on) {
                    void start()
                      .then(() => setUnlockError(false))
                      .catch(() => setUnlockError(true))
                  }
                }}
              />
            </div>
          )
        })}
      </div>
      {Object.values(prefs).some((p) => p.temporary) && (
        <p role="status" className="mt-3 text-sm">
          Settings apply for this visit. Device storage is unavailable.
        </p>
      )}
      {unlockError && (
        <p role="status" className="mt-3 text-sm">
          Return to the room and select Enable audio to start playback.
        </p>
      )}
    </main>
  )
}
