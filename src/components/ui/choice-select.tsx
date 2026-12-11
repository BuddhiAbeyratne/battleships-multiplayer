import {
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select"
import { useId } from "react"
import "./choice-select.css"

type Choice<T> = { value: T; label: string; disabled?: boolean }

export function ChoiceSelect<T extends string | number>({
  label,
  hideLabel,
  value,
  options,
  onChange,
  disabled,
  placeholder,
}: {
  label: string
  hideLabel?: boolean
  value: T | null
  options: Choice<T>[]
  onChange: (value: T) => void
  disabled?: boolean
  placeholder?: string
}) {
  const labelId = useId()
  return (
    <div className="choice-select">
      <Select<T>
        items={options}
        value={value}
        disabled={disabled}
        onValueChange={(next) => {
          if (next !== null) onChange(next)
        }}
      >
        <SelectLabel id={labelId} className={hideLabel ? "choice-hidden-label" : undefined}>
          {label}
        </SelectLabel>
        <SelectTrigger className="choice-trigger" aria-labelledby={labelId}>
          <SelectValue placeholder={placeholder} />
          <span aria-hidden="true">▾</span>
        </SelectTrigger>
        <SelectContent className="choice-popup" sideOffset={4} alignItemWithTrigger={false}>
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
              disabled={option.disabled}
              className="choice-option"
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
