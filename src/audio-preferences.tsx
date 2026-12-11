import { createContext, type ReactNode, useContext, useState } from "react"
import { useStoredValue, writeDeviceValue } from "./device-storage"

function useDeviceFlag(name: string, initial: boolean) {
  const key = "battleships.audio." + name
  const saved = useStoredValue(key)
  const [temporary, setTemporary] = useState<boolean | null>(null)
  function set(checked: boolean) {
    try {
      writeDeviceValue(key, checked ? "on" : "off")
      setTemporary(null)
    } catch {
      setTemporary(checked)
    }
  }
  return {
    on: temporary ?? (saved === null ? initial : saved === "on"),
    set,
    temporary: temporary !== null,
  }
}

function usePreferences() {
  const muted = useDeviceFlag("muted", false)
  const voice = useDeviceFlag("voice", true)
  const effects = useDeviceFlag("effects", true)
  const music = useDeviceFlag("music", true)
  return { muted, voice, effects, music }
}
const AudioContext = createContext<ReturnType<typeof usePreferences> | null>(null)

export function AudioPreferencesProvider({ children }: { children: ReactNode }) {
  const settings = usePreferences()
  return <AudioContext.Provider value={settings}>{children}</AudioContext.Provider>
}

export function useAudioPreferences() {
  const settings = useContext(AudioContext)
  if (!settings) throw new Error("Audio preferences are unavailable outside the room.")
  return settings
}
