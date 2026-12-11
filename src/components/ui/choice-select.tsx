import { useId } from "react"
import { Label } from "./label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select"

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
  const triggerId = useId()
  const labelId = useId()
  return (
    <div className="grid min-w-0 gap-1.5">
      <Select<T>
        items={options}
        value={value}
        disabled={disabled}
        onValueChange={(next) => {
          if (next !== null) onChange(next)
        }}
      >
        <Label id={labelId} htmlFor={triggerId} className={hideLabel ? "sr-only" : undefined}>
          {label}
        </Label>
        <SelectTrigger aria-labelledby={labelId} id={triggerId} className="min-h-10 w-full min-w-0">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent align="start" alignItemWithTrigger={false}>
          <SelectGroup>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  )
}
