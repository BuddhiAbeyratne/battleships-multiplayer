import { ChoiceSelect } from "../components/ui/choice-select"
import type { TeamMode } from "../room-types"

export function TeamModePicker({
  value,
  onChange,
}: {
  value: TeamMode
  onChange: (mode: TeamMode) => void
}) {
  return (
    <ChoiceSelect
      label="Team assignment"
      value={value}
      onChange={onChange}
      options={[
        { value: "random", label: "Random balanced teams" },
        { value: "choose", label: "Players choose their team" },
      ]}
    />
  )
}
