import type { RoomView } from "./room-types"

export function invitedRoom() {
  return new URLSearchParams(location.search).get("room")?.toUpperCase() ?? ""
}
export function resumableRoom() {
  const saved = sessionStorage.getItem("bs-room") ?? ""
  const invite = invitedRoom()
  return !invite || invite === saved ? saved : ""
}
function identity() {
  let value = sessionStorage.getItem("bs-guest")
  if (!value) {
    value = [...crypto.getRandomValues(new Uint8Array(24))]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
    sessionStorage.setItem("bs-guest", value)
  }
  return value
}
export class RoomError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}
export async function requestRoom(
  path: string,
  data?: object,
  signal?: AbortSignal,
): Promise<RoomView> {
  const response = await fetch("/api/rooms" + path, {
    method: data ? "POST" : "GET",
    signal,
    headers: { Authorization: "Bearer " + identity(), "Content-Type": "application/json" },
    body: data ? JSON.stringify(data) : undefined,
  })
  const result = await response.json()
  if (!response.ok) throw new RoomError(response.status, result.error)
  return result
}
export function rememberRoom(code: string) {
  const url = new URL(location.href)
  if (code) {
    url.searchParams.set("room", code)
    sessionStorage.setItem("bs-room", code)
  } else {
    url.searchParams.delete("room")
    sessionStorage.removeItem("bs-room")
  }
  history.replaceState(null, "", url)
}

export function savedName() {
  return sessionStorage.getItem("bs-name") ?? ""
}
export function rememberName(name: string) {
  sessionStorage.setItem("bs-name", name.trim())
}
