import { Maximize, Minimize } from "lucide-react"
import { useState, useSyncExternalStore } from "react"
import { Button } from "./ui/button"

function subscribe(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange)
  return () => document.removeEventListener("fullscreenchange", onChange)
}

function isFullscreen() {
  return Boolean(document.fullscreenElement)
}

export function FullscreenButton() {
  const active = useSyncExternalStore(subscribe, isFullscreen)
  const [error, setError] = useState("")
  if (!document.fullscreenEnabled) return null

  async function toggle() {
    setError("")
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen({ navigationUI: "hide" })
    } catch {
      setError("Couldn’t switch screen mode. Tap to retry.")
    }
  }

  const label = active ? "Exit full screen" : "Full screen"
  return (
    <div className="phone-fullscreen">
      <Button variant="ghost" size="icon" aria-label={label} title={label} onClick={toggle}>
        {active ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
      </Button>
      {error && <span role="status">{error}</span>}
    </div>
  )
}
