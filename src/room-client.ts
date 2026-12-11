import type { RoomView } from "./room-types"

export function invitedRoom() {
  return new URLSearchParams(location.search).get("room")?.toUpperCase() ?? ""
}
export function resumableRoom() {
  const saved = sessionStorage.getItem("bs-room") ?? ""
  const invite = invitedRoom()
  return !invite || invite === saved ? saved : ""
}
function randomId(bytes: number) {
  return [...crypto.getRandomValues(new Uint8Array(bytes))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
}

// A duplicated tab can share a guest identity but needs its own notifications.
const client = randomId(16)

function identity() {
  let value = sessionStorage.getItem("bs-guest")
  if (!value) {
    value = randomId(24)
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
    headers: {
      "X-Room-Client": client,
      Authorization: "Bearer " + identity(),
      "Content-Type": "application/json",
    },
    body: data ? JSON.stringify(data) : undefined,
  })
  const result = await response.json()
  if (!response.ok) throw new RoomError(response.status, result.error)
  return result
}
export function subscribeRoom(code: string, refresh: () => void) {
  const url = new URL("/api/rooms/" + code + "/events", location.href)
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:"
  let socket: WebSocket
  let retry: number | undefined
  let delay = 1000
  let heartbeat: number | undefined

  function disconnect() {
    window.clearTimeout(heartbeat)
    socket.onopen = socket.onmessage = socket.onclose = null
    socket.close()
  }
  function reconnect() {
    disconnect()
    // A failed handshake may mean the room closed while this tab was away.
    refresh()
    retry = window.setTimeout(connect, delay + (Math.random() * delay) / 4)
    delay = Math.min(30_000, delay * 2)
  }
  function probe() {
    window.clearTimeout(heartbeat)
    if (document.hidden || socket.readyState !== WebSocket.OPEN) return
    socket.send("ping")
    heartbeat = window.setTimeout(reconnect, 15_000)
  }
  function scheduleProbe() {
    window.clearTimeout(heartbeat)
    if (!document.hidden) heartbeat = window.setTimeout(probe, 60_000)
  }
  function connect() {
    socket = new WebSocket(url, ["room-events", `guest.${identity()}.${client}`])
    socket.onopen = () => {
      delay = 1000
      scheduleProbe()
      refresh()
    }
    socket.onmessage = (event) => {
      scheduleProbe()
      if (event.data === "room-changed") refresh()
    }
    socket.onclose = reconnect
  }
  connect()
  document.addEventListener("visibilitychange", probe)
  return () => {
    document.removeEventListener("visibilitychange", probe)
    window.clearTimeout(retry)
    disconnect()
  }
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
