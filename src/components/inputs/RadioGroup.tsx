import { CheckIcon } from 'lucide-react'
import { useId, type ReactNode } from 'react'

import { FieldContent, FieldDescription, FieldLabel, FieldTitle, Field as KitField } from '@/components/ui/field'
import { RadioGroup as KitRadioGroup, RadioGroupItem } from '@/components/ui/radio-group'

import { choiceHitBox, choiceRow, FieldMessage, hasError } from './field-parts'

export type RadioOption<Value extends string = string> = {
  value: Value
  /** The option's name; an icon inside it is decorative (`aria-hidden`). */
  label: ReactNode
  /** One line under the name, read after it. */
  description?: ReactNode
  disabled?: boolean
}

export type RadioGroupProps<Value extends string = string> = {
  /** The visible legend; it is the group's accessible name. */
  legend: ReactNode
  description?: ReactNode
  /** Present → the group is invalid and this text says how to fix it. */
  error?: ReactNode
  options: ReadonlyArray<RadioOption<Value>>
  value?: Value
  defaultValue?: Value
  onValueChange?: (value: Value) => void
  disabled?: boolean
  readOnly?: boolean
  required?: boolean
  name?: string
  /** Options side by side, as many to a row (D-66: the nine shop colours, three a row). Unset: one a row. */
  columns?: 2 | 3
  /**
   * How the chosen option is marked. `dot` (default): the kit's radio circle at the row's start.
   * `check` (D-66 as amended 2026-11-29): no circle — the kit's chosen-card look (its border and
   * fill) and a check mark at the row's end. The radio is still there, visually hidden (in an
   * `sr-only` wrapper), so the
   * group keeps its role, its arrow keys and its checked state; the card shows its focus ring.
   */
  indicator?: 'dot' | 'check'
}

// The option rows, `columns` to a row; the kit's grid keeps its gap.
const columnClass = { 2: 'grid-cols-2', 3: 'grid-cols-3' } as const

/** One of a few, all visible. Each option is a labelled row that is the target as a whole. */
export function RadioGroup<Value extends string = string>({
  legend,
  description,
  error,
  options,
  onValueChange,
  disabled,
  columns,
  indicator = 'dot',
  ...rest
}: RadioGroupProps<Value>) {
  const id = useId()
  const invalid = hasError(error)
  const descriptionId = description ? `${id}-description` : undefined
  const errorId = invalid ? `${id}-error` : undefined
  return (
    <div className="flex min-w-0 flex-col gap-2" data-invalid={invalid || undefined}>
      <FieldTitle id={`${id}-legend`} className="wrap-anywhere">
        {legend}
      </FieldTitle>
      {descriptionId && <FieldDescription id={descriptionId}>{description}</FieldDescription>}
      <KitRadioGroup
        {...rest}
        disabled={disabled}
        onValueChange={(next) => onValueChange?.(next as Value)}
        aria-labelledby={`${id}-legend`}
        aria-describedby={[descriptionId, errorId].filter(Boolean).join(' ') || undefined}
        aria-invalid={invalid || undefined}
        className={columns ? columnClass[columns] : undefined}
      >
        {options.map((option, index) => {
          const optionDescriptionId = option.description ? `${id}-${index}-description` : undefined
          return (
            <FieldLabel key={option.value} className={choiceRow}>
              <KitField orientation="horizontal" data-disabled={disabled || option.disabled || undefined}>
                {indicator === 'check' ? (
                  // Out of sight in a wrapper of its own: `sr-only` on the kit item loses to its `relative` and
                  // `size-4`, which would leave an empty circle's room at the row's start (UI-PITFALLS § 5).
                  <span className="sr-only">
                    <RadioGroupItem
                      value={option.value}
                      disabled={option.disabled}
                      aria-labelledby={`${id}-${index}-title`}
                      aria-describedby={optionDescriptionId}
                    />
                  </span>
                ) : (
                  <RadioGroupItem
                    value={option.value}
                    disabled={option.disabled}
                    aria-labelledby={`${id}-${index}-title`}
                    aria-describedby={optionDescriptionId}
                    className={choiceHitBox}
                  />
                )}
                <FieldContent>
                  <FieldTitle id={`${id}-${index}-title`} className="wrap-anywhere">
                    {option.label}
                  </FieldTitle>
                  {optionDescriptionId && (
                    <FieldDescription id={optionDescriptionId}>{option.description}</FieldDescription>
                  )}
                </FieldContent>
                {/* Shape as well as the card's tint (hard rule 13); the radio's checked state says it to a reader. */}
                {indicator === 'check' && (
                  <CheckIcon
                    aria-hidden="true"
                    data-radio-check=""
                    className="invisible size-4 shrink-0 self-center group-has-data-checked/field-label:visible"
                  />
                )}
              </KitField>
            </FieldLabel>
          )
        })}
      </KitRadioGroup>
      {errorId && <FieldMessage id={errorId}>{error}</FieldMessage>}
    </div>
  )
}
