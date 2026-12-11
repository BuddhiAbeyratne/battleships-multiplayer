import { useEffect, useLayoutEffect, useRef } from "react"
import { Button } from "../components/ui/button"
import { guides } from "./guides"
import { stations } from "./scenario"

export function RoleGuide({ role, step, go, close }) {
  const titleRef = useRef(null)
  const steps = guides[role]
  const [target, title, detail] = steps[step]
  useLayoutEffect(() => {
    titleRef.current.focus()
  }, [])
  useEffect(() => {
    const element = document.querySelector(target)
    element?.classList.add("guide-target")
    return () => element?.classList.remove("guide-target")
  })
  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape" && !event.defaultPrevented) close()
    }
    window.addEventListener("keydown", handleEscape)
    return () => window.removeEventListener("keydown", handleEscape)
  }, [close])
  const last = step === steps.length - 1
  return (
    <section id="role-guide" aria-labelledby="guide-title">
      <div aria-live="polite">
        <small id="guide-position">
          {stations[role]?.[0] ?? "Spectators"} · {step + 1} / {steps.length}
        </small>
        <h2 id="guide-title" ref={titleRef} tabIndex={-1}>
          {title}
        </h2>
        <p>{detail}</p>
      </div>
      <div className="guide-actions">
        <Button variant="outline" disabled={step === 0} onClick={() => go(step - 1)}>
          Back
        </Button>
        <Button id="guide-next" onClick={() => (last ? close() : go(step + 1))}>
          {last ? "Finish" : "Next"}
        </Button>
        <Button variant="outline" onClick={close}>
          Close guide
        </Button>
      </div>
    </section>
  )
}
