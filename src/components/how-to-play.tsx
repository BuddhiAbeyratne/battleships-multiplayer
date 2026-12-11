import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@ui-sdk/react/dialog"
import type Hls from "hls.js"
import { CirclePlay, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { buttonVariants } from "./ui/button"

const playlist = "/assets/how-to-play/index.m3u8"

function TutorialVideo() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    let closed = false
    let player: Hls | undefined

    async function attachStream(media: HTMLVideoElement) {
      if (media.canPlayType("application/vnd.apple.mpegurl")) {
        media.src = playlist
        return
      }
      const { default: Hls } = await import("hls.js")
      if (closed) return
      if (!Hls.isSupported()) {
        setFailed(true)
        return
      }
      player = new Hls()
      player.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) setFailed(true)
      })
      player.loadSource(playlist)
      player.attachMedia(media)
    }

    void attachStream(video).catch(() => {
      if (!closed) setFailed(true)
    })
    return () => {
      closed = true
      player?.destroy()
      video.removeAttribute("src")
      video.load()
    }
  }, [])

  return (
    <>
      {/* biome-ignore lint/a11y/useMediaCaption: The tutorial includes on-screen captions. */}
      <video
        ref={videoRef}
        controls
        playsInline
        preload="metadata"
        aria-label="How to play BattleShips"
        className="aspect-video max-h-[calc(100dvh-6rem)] w-full bg-black"
        onError={() => setFailed(true)}
      />
      {failed && (
        <p role="alert">The tutorial couldn’t play. Close it and reopen it to try again.</p>
      )}
    </>
  )
}

export function HowToPlay() {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={buttonVariants({ variant: "outline", className: "min-h-10" })}>
        <CirclePlay aria-hidden="true" />
        How to play
      </DialogTrigger>
      <DialogContent className="tutorial-dialog">
        <div className="flex items-center justify-between gap-3 px-3 py-1">
          <DialogTitle className="text-lg font-semibold">How to play</DialogTitle>
          <DialogClose
            aria-label="Close tutorial"
            className={buttonVariants({ variant: "ghost", size: "icon", className: "size-10" })}
          >
            <X aria-hidden="true" />
          </DialogClose>
        </div>
        {open && <TutorialVideo />}
      </DialogContent>
    </Dialog>
  )
}
