import { useEffect, useRef } from "react"

export function SignalLamp({ lit }: { lit: boolean }) {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = host.current
    if (!element) return
    let disposed = false
    let release: (() => void) | undefined

    async function mount(target: HTMLDivElement) {
      const { CanvasRenderer, Container, Sprite, Texture } = await import("pixi.js")
      if (disposed) return

      const renderer = new CanvasRenderer()
      await renderer.init({ width: 48, height: 48, backgroundAlpha: 0 })
      if (disposed) {
        renderer.destroy(true)
        return
      }

      const pixels = new Container()
      const signal = getComputedStyle(target).getPropertyValue("--fleet-primary").trim()
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 5; col++) {
          if (Math.hypot(row - 2, col - 2) > 2.5) continue
          const pixel = new Sprite(Texture.WHITE)
          pixel.position.set(5 + col * 8, 5 + row * 8)
          pixel.setSize(6, 6)
          pixel.tint = signal
          pixels.addChild(pixel)
        }
      }

      renderer.render(pixels)
      target.append(renderer.canvas)
      release = () => {
        pixels.destroy({ children: true })
        renderer.destroy(true)
      }
    }

    void mount(element).catch((error) => console.warn("Signal lamp preview unavailable", error))
    return () => {
      disposed = true
      release?.()
    }
  }, [])

  return (
    <div
      ref={host}
      aria-hidden="true"
      className={`size-12 transition-opacity duration-200 motion-reduce:transition-none ${lit ? "opacity-100" : "opacity-25"}`}
    />
  )
}
