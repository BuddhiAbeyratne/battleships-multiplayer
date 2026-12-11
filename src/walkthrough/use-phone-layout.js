import { useLayoutEffect } from "react"

function fitPhone() {
  const touch = matchMedia("(pointer: coarse)").matches
  const phone = touch && Math.min(screen.width, screen.height) <= 600
  const embedded = window.self !== window.top
  const devicePortrait =
    screen.orientation?.type?.startsWith("portrait") ??
    (typeof window.orientation === "number"
      ? Math.abs(window.orientation) !== 90
      : screen.width < screen.height)
  const portrait = embedded ? devicePortrait : matchMedia("(orientation: portrait)").matches
  document.documentElement.classList.toggle("phone-portrait", phone && portrait)
  document.documentElement.classList.toggle("phone-landscape", phone && !portrait)
  const shortEdge = Math.min(screen.width, screen.height)
  const usableHeight = embedded ? shortEdge : Math.min(shortEdge, window.innerHeight)
  if (phone)
    document.documentElement.style.setProperty(
      "--sea-size",
      Math.max(126, Math.min(250, usableHeight - 185)) + "px",
    )
  else document.documentElement.style.removeProperty("--sea-size")
}

export function usePhoneLayout() {
  useLayoutEffect(() => {
    fitPhone()
    window.addEventListener("resize", fitPhone)
    screen.orientation?.addEventListener("change", fitPhone)
    return () => {
      window.removeEventListener("resize", fitPhone)
      screen.orientation?.removeEventListener("change", fitPhone)
    }
  }, [])
}
