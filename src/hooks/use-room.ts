import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
// biome-ignore lint/style/noRestrictedImports: The room hook owns the query and command lifecycle.
import * as roomClient from "../room-client"

export const { invitedRoom, savedName, rememberName } = roomClient

const roomKey = (code: string) => ["room", code] as const

export function useRoom(onLeave?: () => void) {
  const cache = useQueryClient()
  const [code, setCode] = useState(roomClient.resumableRoom)
  const [message, setError] = useState("")
  const sending = useRef(false)
  const refreshAfterCommand = useRef(false)
  const mutation = useMutation({
    mutationFn: ({ path, payload }: { path: string; payload: object }) =>
      roomClient.requestRoom(path, payload),
    retry: false,
    networkMode: "always",
  })
  const snapshot = useQuery({
    queryKey: roomKey(code),
    queryFn: ({ signal }) => roomClient.requestRoom("/" + code, undefined, signal),
    enabled: Boolean(code) && !mutation.isPending,
    staleTime: Infinity,
    refetchOnWindowFocus: "always",
    retry: (_attempt, error) => !(error instanceof roomClient.RoomError && error.status < 500),
    networkMode: "always",
  })

  useEffect(() => {
    if (!code) return
    const query = { queryKey: roomKey(code), exact: true }
    return roomClient.subscribeRoom(code, () => {
      if (sending.current) {
        refreshAfterCommand.current = true
      } else {
        // Replace even an initial, still-pending read when a newer event arrives.
        void cache.cancelQueries(query).then(() => cache.invalidateQueries(query))
      }
    })
  }, [cache, code])

  useEffect(() => {
    const error = snapshot.error
    if (
      !code ||
      mutation.isPending ||
      sending.current ||
      !(error instanceof roomClient.RoomError) ||
      ![403, 404].includes(error.status)
    )
      return
    roomClient.rememberRoom("")
    setCode("")
    cache.removeQueries({ queryKey: roomKey(code), exact: true })
    setError(error.message)
  }, [cache, code, snapshot.error, mutation.isPending])

  async function change(path: string, payload: object, leaving = false) {
    if (sending.current) return
    sending.current = true
    setError("")
    const query = { queryKey: roomKey(code), exact: true }
    try {
      await cache.cancelQueries(query)
      const next = await mutation.mutateAsync({ path, payload })
      // A refetch may have started while the command was in flight.
      await cache.cancelQueries(query)
      if (leaving) {
        roomClient.rememberRoom("")
        setCode("")
        cache.removeQueries(query)
        onLeave?.()
      } else {
        cache.setQueryData(roomKey(next.code), next)
        if (next.code !== code) {
          roomClient.rememberRoom(next.code)
          setCode(next.code)
        }
      }
    } catch (error) {
      if (!(error instanceof roomClient.RoomError) || error.status === 409 || error.status >= 500)
        refreshAfterCommand.current = true
      setError(error instanceof Error ? error.message : "Could not reach the room.")
    } finally {
      sending.current = false
      if (refreshAfterCommand.current) {
        refreshAfterCommand.current = false
        void cache.invalidateQueries(query)
      }
    }
  }

  const error = message || (snapshot.isError ? "Reconnecting to room…" : "")
  return { code, room: snapshot.data ?? null, busy: mutation.isPending, error, setError, change }
}

export type RoomConnection = ReturnType<typeof useRoom>
