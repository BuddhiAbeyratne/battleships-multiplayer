import { useSyncExternalStore } from "react"

export const playModeKey = "battleships.game-master.play-mode"

const localChange = "battleships-device-storage-change"

export function writeDeviceValue(key: string, value: string | null) {
  if (value === null) localStorage.removeItem(key)
  else localStorage.setItem(key, value)
  window.dispatchEvent(new Event(localChange))
}

export function readDeviceValue(key: string) {
  return localStorage.getItem(key)
}

function subscribe(update: () => void) {
  window.addEventListener("storage", update)
  window.addEventListener(localChange, update)
  return () => {
    window.removeEventListener("storage", update)
    window.removeEventListener(localChange, update)
  }
}

export function useStoredValue(key: string) {
  return useSyncExternalStore(subscribe, () => {
    try {
      return readDeviceValue(key)
    } catch {
      return null
    }
  })
}
