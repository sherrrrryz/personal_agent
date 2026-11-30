import { ArrowUp } from 'lucide-react'
import { useId, useRef, useState, type FormEvent, type KeyboardEvent, type Ref } from 'react'

import { Button } from '@/components/actions'
import { Field, InputGroup, Textarea } from '@/components/inputs'
import { useT } from '@/i18n'

import type { ChatComposerPlacement } from './composer-placements'


export type ChatComposerProps = {
  /**
   * Where it stands. `bar`: the shell's chat bar — as low as it gets: one
   * line high with the send button beside the text (D-62), growing as she
   * types; the label and the key hint kept for assistive technology only.
   * `thread`: a dedicated chat — the bar's composer exactly, the same one row
   * (D-62 amended 2026-11-29).
   * `onboarding`: the interview — the kit's own height, the label and the
   * key hint kept for assistive technology only, and no frame of its own: the
   * panel it floats in is the one layer around it (D-54).
   */
  placement?: ChatComposerPlacement
  /**
   * The label; it names the text control. Default: the placement's own. Never
   * drawn: in `bar` and `thread` (D-49, D-62 amended) and `onboarding` (D-54) it
   * is kept for assistive technology only.
   */
  label?: string
  /** Shown while nothing is typed. Never the label; keep it shorter than the narrowest line. */
  placeholder?: string
  /** The text, when the surface holds it (to keep it after a failed send, or to show suggestions while it is empty). */
  value?: string
  /** The text it starts with, when the composer holds it; it then empties itself on send. */
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** Called with the trimmed text. Never called with nothing, nor while `sending` or `disabled`. */
  onSend: (text: string) => void
  /** A send is on its way: the text can still be edited, the button is busy and nothing is sent again. */
  sending?: boolean
  disabled?: boolean
  /** The text control, for the surface that returns focus to it. */
  ref?: Ref<HTMLTextAreaElement>
}

// The kit's text control grows with what is typed (`field-sizing: content`).
// Here it starts one line high in the bar and in a thread (the same row), at the kit's own
// height in the onboarding interview, and in every
// placement stops at six lines — the kit sets the text smaller from `md` up,
// hence two maxima (six lines and the control's padding) — then scrolls inside.
// Reached through the wrapper because `Textarea` takes no class.
const sixLines = '[&_textarea]:max-h-40 md:[&_textarea]:max-h-34'
// In the bar the label is not drawn (D-49): it stays the control's name, out of
// sight. Reached through the wrapper because `Field` always draws its label.
// In the onboarding interview the composer is one layer (owner: "去掉你的回答，整个聊天框只用一层包住"):
// the floating panel around it is the only frame, so the field draws no border, no fill of its own
// and no focus ring — the caret says where she types (D-54) — and its label is not drawn, as in the
// bar. Reached through the wrapper because `InputGroup` takes no class; the ring rule is more specific
// than the kit's own `has-[…]` rule.
const oneLayer =
  '[&_label]:sr-only [&_[data-slot=input-group]]:border-0 dark:[&_[data-slot=input-group]]:bg-transparent [&_[data-slot=input-group]:has([data-slot=input-group-control]:focus-visible)]:ring-0'
// In the bar the send button stands beside the text, at its end, not on a row of its own under it
// (owner: "聊天框高度可以变小一点，伴随用户输入内容增高", D-62): the bar starts one line high and the
// button stays at the bottom as the text grows. Reached through the wrapper because `InputGroup`
// takes no class.
const oneRow = '[&_[data-slot=input-group]]:items-end'
// The bar's one row is a little roomier than the kit's (owner: "内部让他保持一行，一行上下padding稍微大一点",
// D-62 amended): the text and the add-on holding the send button take the same padding above and
// below, so one line and the button are the same height and the button is centred on the row; as the
// text grows the button keeps that padding under it. Six lines therefore reach further than
// `sixLines` (the larger padding counted twice). Reached through the wrapper because `Textarea` and
// `InputGroup` take no class.
const roomyRow =
  '[&_textarea]:py-4 [&_[data-slot=input-group-addon]]:py-2 [&_textarea]:max-h-44 md:[&_textarea]:max-h-38'
const barSize = `${roomyRow} ${oneRow} [&_textarea]:min-h-8 [&_label]:sr-only`
// A dedicated chat's composer is the bar's, value for value (owner: "这里聊天框太大了，还是一行，和主页面的
// 聊天框一样的尺寸", D-62 amended 2026-11-29): the same constants, so the two cannot drift apart.
const sizeClass: Record<ChatComposerPlacement, string> = {
  bar: barSize,
  thread: barSize,
  onboarding: `${sixLines} ${oneLayer}`,
}

// Where the send button stands: beside the text in the bar (D-62) and in a thread, under it in the
// interview, as the kit's Chat.
const sendAlign: Record<ChatComposerPlacement, 'inline' | 'block'> = { bar: 'inline', thread: 'inline', onboarding: 'block' }

// The key hint (Enter sends, Shift+Enter a new line) is never drawn under the field: it is kept for
// assistive technology only — in the bar and a thread for room (D-49, D-62 amended), in the interview
// on the owner's word (D-54).
const visibleHint: Record<ChatComposerPlacement, boolean> = { bar: false, thread: false, onboarding: false }

// The send button with nothing to send: faded like the kit's disabled button
// (which fades only on the `disabled` attribute), but not while it is busy.
const formClass = 'min-w-0 [&_button[aria-disabled=true]:not([aria-busy=true])]:opacity-50'

/**
 * Where a message to the AI is written and sent, composed as the kit's Chat
 * composes its field (D-45): an `InputGroup` holding the text and, under it,
 * the add-on row with the send button — in the chat bar and a dedicated chat beside it (D-62). Enter sends, Shift+Enter starts a new
 * line; the send button does the same for a pointer. It is the same component
 * in the chat bar, in a dedicated chat and in the onboarding interview (D-30).
 */
export function ChatComposer({
  placement = 'bar',
  label,
  placeholder,
  value,
  defaultValue = '',
  onValueChange,
  onSend,
  sending = false,
  disabled = false,
  ref,
}: ChatComposerProps) {
  const t = useT('chat-components')
  const hintId = useId()
  const own = useRef<HTMLTextAreaElement | null>(null)
  const [held, setHeld] = useState(defaultValue)
  const text = value ?? held
  const blank = text.trim() === ''

  function setText(next: string) {
    if (value === undefined) setHeld(next)
    onValueChange?.(next)
  }

  function send() {
    if (blank || sending || disabled) return
    onSend(text.trim())
    // A surface that holds the text decides itself when to empty it.
    if (value === undefined) setText('')
    // The button is about to be disabled (nothing left to send): focus stays with the text.
    own.current?.focus()
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter while an input method is composing confirms the candidate; it never sends.
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return
    event.preventDefault()
    send()
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    send()
  }

  // With nothing to send the button is unavailable but stays in the tab order: a
  // real `disabled` would fade the whole group (the kit's `has-disabled`), and an
  // empty composer must look ready to type in.
  const unavailable = { disabled: disabled || blank, focusableWhenDisabled: !disabled, loading: sending }
  // As the kit's Chat composes its field: the text on top, and under it a row of add-ons that
  // ends with the send button.
  const sendButton = (
    <div className="ms-auto flex">
      <Button type="submit" size="icon" aria-label={t('composer.send')} {...unavailable}>
        <ArrowUp aria-hidden="true" />
      </Button>
    </div>
  )

  return (
    <form data-slot="chat-composer" data-placement={placement} onSubmit={onSubmit} className={`${formClass} ${sizeClass[placement]}`}>
      <Field
        label={label ?? t(`composer.label.${placement}`)}
        description={visibleHint[placement] ? t('composer.hint') : undefined}
        disabled={disabled}
      >
        <InputGroup align={sendAlign[placement]} end={sendButton}>
          <Textarea
            ref={(node) => {
              own.current = node
              if (typeof ref === 'function') ref(node)
              else if (ref) ref.current = node
            }}
            value={text}
            placeholder={placeholder}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
            enterKeyHint="send"
            aria-describedby={visibleHint[placement] ? undefined : hintId}
          />
        </InputGroup>
      </Field>
      {!visibleHint[placement] && (
        <p id={hintId} className="sr-only">
          {t('composer.hint')}
        </p>
      )}
    </form>
  )
}
