import { Maximize2Icon } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'

import { Button } from '@/components/actions'
import { ChatComposer, ChatMessageList } from '@/components/chat'
import { Collapsible, CollapsibleContent } from '@/components/containers'
import { toast } from '@/components/feedback'
import { useLocale, useT } from '@/i18n'
import { prefersReducedMotion } from '@/lib/reduced-motion'
import { chatScript, conversationWithScript, findConversation, findTopic, suggestedPrompts, useRuntimeState, type ChatContext, type Conversation } from '@/runtime'
import { useBesideWindow, useShellTour } from '@/shell'

import { MessageAttachmentBlock } from './attachments'
import { ConversationPersistence } from './ConversationPersistence'
import { messagesOf } from './messages'
import { threadPath, topicPath } from './paths'
import { screenName, useChatScreen, type ChatScreen } from './screen'
import { useSend } from './use-send'

// The bar's own padding: one small step on every side and between the suggestions and the field
// (owner: "聊天框外部上下左右padding有很多没必要", D-62 amended). The in-place panel's `Collapsible` is
// in the column even while closed; empty, it is not drawn, so it adds no second gap above the suggestions.
const barClass = 'flex min-w-0 flex-col gap-2 p-2 [&>[data-slot=collapsible]:empty]:hidden'
// A dedicated chat's bottom row keeps its padding: not part of that change.
const threadBarClass = 'flex min-w-0 flex-col gap-3 px-4 py-3 md:px-6 lg:px-8'

/**
 * The shell's bottom row (spec part 2 § Chat): a region 与 AI 对话 after
 * `main`. On a screen it is the chat bar — suggestions, the composer and,
 * once something is sent, the in-place panel above them. In a dedicated chat
 * (`/chat/<id>`) it is that conversation's composer and nothing else.
 */
export function ChatBar() {
  const screen = useChatScreen()
  // One bar per address: what is typed or open on one screen does not follow her to the next.
  return screen.threadId ? (
    <ThreadBar key={screen.pathname} conversationId={screen.threadId} />
  ) : (
    <ScreenBar screen={screen} />
  )
}

/** The panel that is open: which conversation, and the screen it was opened on. */
type OpenPanel = { conversationId: string; pathname: string; screen: string; epoch: number }

function ScreenBar({ screen }: { screen: ChatScreen }) {
  const t = useT('chat')
  const { locale } = useLocale()
  const state = useRuntimeState()
  const navigate = useNavigate()
  // Beside 功能设置 (D-62) the bar offers what fits there (D-63).
  const besideWindow = useBesideWindow()
  const context: ChatContext = besideWindow ? { ...screen.context, window: 'settings' } : screen.context
  const { text, setText, sending, send, retry } = useSend(context)
  const [panel, setPanel] = useState<OpenPanel | null>(null)
  const region = useRef<HTMLElement>(null)
  const composer = useRef<HTMLTextAreaElement>(null)

  // The panel belongs to the screen it was opened on and to the story as it stood then: a scene jump
  // (a new `epoch`) closes it — conversation ids repeat between scenes, so the id alone would reopen
  // the panel on another scene's conversation and send the next message into that one.
  // The conversation the guided tour holds in the panel for the step (D-64): the newest one a script
  // answered, or none — so the tour's next prompt starts a conversation of its own. Opened, or closed,
  // without a word: it is the tour's doing, not hers, so closing it files nothing and says nothing.
  const tour = useShellTour()
  const held = tour?.chat
  const heldConversation = held ? conversationWithScript(state, held) : undefined
  const screenLabel =
    screenName(screen.module?.name[locale] ?? '', (module, view) => t('panel.screen.view', { module, view })) || t('panel.screen.unnamed')
  const shown: OpenPanel | null =
    held === undefined
      ? panel
      : heldConversation
        ? {
            conversationId: heldConversation.id,
            pathname: screen.pathname,
            screen: panel?.conversationId === heldConversation.id ? panel.screen : screenLabel,
            epoch: state.epoch,
          }
        : null
  const conversation =
    shown && shown.pathname === screen.pathname && shown.epoch === state.epoch ? findConversation(state, shown.conversationId) : undefined
  const open = shown && conversation ? shown : null

  // Offered while nothing is typed; a prompt already asked in the open conversation is not offered again.
  const asked = new Set(conversation?.messages.map((message) => message.script))
  const suggestions =
    text === '' && !sending ? suggestedPrompts(state, context).filter((script) => !asked.has(script.id)) : []

  // The guided tour's conversation (D-63): once the answer before has arrived, her next words type
  // themselves into the field, a character a frame — at once with reduced motion — as onboarding's do
  // (D-48). `typed` marks the field done, and the tour then points at 发送.
  const words = tour?.type
  const scripted = words && !sending ? (chatScript(words)?.prompt[locale] ?? null) : null
  const [typed, setTyped] = useState<string | null>(null)
  useEffect(() => {
    if (scripted === null) return
    const characters = Array.from(scripted)
    const still = prefersReducedMotion()
    let shown = 0
    let frame = 0
    const type = () => {
      shown = still ? characters.length : shown + 1
      setText(characters.slice(0, shown).join(''))
      if (shown < characters.length) frame = requestAnimationFrame(type)
      else setTyped(scripted)
    }
    frame = requestAnimationFrame(type)
    return () => {
      cancelAnimationFrame(frame)
      setTyped(null)
    }
  }, [scripted, setText])
  // When the tour moves off a step that typed her words — 返回 to the step before — what it typed goes
  // with it, unless it is on its way as a message (that one empties itself once answered).
  const sendingNow = useRef(sending)
  // A layout effect: kept up to date as the send commits, before the tour moves on (a timeout after the click).
  useLayoutEffect(() => {
    sendingNow.current = sending
  }, [sending])
  useEffect(() => {
    if (!words) return
    const prompts = chatScript(words)?.prompt
    return () => {
      if (sendingNow.current || !prompts) return
      setText((current) => (current !== '' && (prompts['zh-CN'].startsWith(current) || prompts.en.startsWith(current)) ? '' : current))
    }
  }, [words, setText])

  // The panel grows as the answer arrives. In a window too small for the header, `main` and the
  // bar together the shell scrolls as a whole, and the growth would push the composer she is
  // typing in out of view: keep the bar's end — the composer — in the window while it has focus.
  useLayoutEffect(() => {
    const bar = region.current
    if (!bar || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      if (document.activeElement === composer.current) bar.scrollIntoView({ block: 'end' })
    })
    observer.observe(bar)
    return () => observer.disconnect()
  }, [])

  function onSend(message: string) {
    const sent = send(message, open?.conversationId)
    if (!sent) return
    if (sent.surface === 'thread') {
      // The scripted reply decides the surface: this one is answered in a dedicated chat.
      setPanel(null)
      void navigate(threadPath(sent.conversationId))
      return
    }
    if (!open) {
      setPanel({ conversationId: sent.conversationId, pathname: screen.pathname, screen: screenLabel, epoch: state.epoch })
    }
    // Focus stays in the composer: the panel is a disclosure, the log announces what arrives.
    composer.current?.focus()
  }

  function close() {
    if (!open || !conversation) return
    setPanel(null)
    composer.current?.focus()
    const topic = findTopic(state, conversation.topicId)
    if (!topic) return
    // D-23: closing files the conversation under its topic, and says where.
    toast(t('panel.archived', { topic: topic.title[locale] }), {
      id: 'chat-archived',
      action: { label: t('panel.archived.open'), onClick: () => void navigate(topicPath(topic.id)) },
    })
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !open || event.defaultPrevented || event.nativeEvent.isComposing) return
    // A popup or dialog opened from the panel is drawn elsewhere and takes its own Escape.
    if (!(event.target instanceof Node) || !region.current?.contains(event.target)) return
    event.preventDefault()
    close()
  }

  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- Escape collapses the disclosure from anywhere inside the region
    <section
      ref={region}
      aria-label={t('bar.label')}
      className={barClass}
      onKeyDown={onKeyDown}
      data-guide-typed={typed !== null && typed === text ? '' : undefined}
    >
      {/* The guided tour folds the panel away while it shows the window's canvas and the page (D-63). */}
      <Collapsible open={open !== null && tour?.panel !== false}>
        <CollapsibleContent>
          {open && conversation && (
            <InPlacePanel
              panel={open}
              conversation={conversation}
              screenModuleId={screen.module?.id}
              onRetry={() => retry(conversation.id)}
              onOpenThread={() => {
                setPanel(null)
                void navigate(threadPath(conversation.id))
              }}
              onClose={close}
            />
          )}
        </CollapsibleContent>
      </Collapsible>
      {suggestions.length > 0 && (
        <ul aria-label={t('bar.suggestions')} className="flex min-w-0 flex-wrap gap-2">
          {suggestions.map((script) => (
            <li key={script.id} className="min-w-0">
              <Button variant="secondary" size="sm" data-suggestion={script.id} onClick={() => onSend(script.prompt[locale])}>
                {script.prompt[locale]}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <ChatComposer
        ref={composer}
        placement="bar"
        placeholder={t('bar.placeholder')}
        value={text}
        onValueChange={setText}
        onSend={onSend}
        sending={sending}
      />
    </section>
  )
}

/**
 * The panel's upper limit, measured in the shell it stands in (`undefined` outside one): half of
 * the shell's block size, and less when the window is too short for that — whatever the header,
 * `main` at its minimum and the rest of the bar leave, so that opening the panel does not make the
 * whole shell scroll. It never falls under the minimum `main` itself is given: in a window too
 * small for both, the shell scrolls as a whole (its own fallback) rather than the panel vanishing.
 */
function usePanelLimit(inside: { current: HTMLElement | null }): number | undefined {
  const [limit, setLimit] = useState<number>()
  useLayoutEffect(() => {
    const panel = inside.current
    const shell = panel?.closest<HTMLElement>('[data-shell]')
    const row = panel?.closest<HTMLElement>('[data-shell-bar]')
    if (!panel || !shell || !row || typeof ResizeObserver === 'undefined') return
    const main = shell.querySelector<HTMLElement>(':scope > main')
    const measure = () => {
      const floor = main ? parseFloat(getComputedStyle(main).minHeight) || 0 : 0
      let chrome = 0
      for (const part of shell.children) {
        if (part !== main && part !== row && part instanceof HTMLElement) chrome += part.offsetHeight
      }
      // The row's size less the panel's does not change as the panel grows: no loop.
      const room = shell.clientHeight - chrome - floor - (row.offsetHeight - panel.offsetHeight)
      setLimit(Math.floor(Math.max(floor, Math.min(shell.clientHeight / 2, room))))
    }
    const observer = new ResizeObserver(measure)
    observer.observe(shell)
    observer.observe(row)
    return () => observer.disconnect()
  }, [inside])
  return limit
}

/**
 * The in-place panel: heading 关于：<screen>, the conversation, then one row —
 * the persistence switch, 全屏 (the conversation in its dedicated chat, D-64), 关闭. Not a dialog: the screen
 * behind stays in use. It is never taller than half the shell — less in a
 * short window (`usePanelLimit`) — so `main` keeps its room; the conversation
 * scrolls inside it (the kit's `MessageScroller`), and the panel itself scrolls
 * only when the heading and the last row alone no longer fit.
 */
function InPlacePanel({
  panel,
  conversation,
  screenModuleId,
  onRetry,
  onOpenThread,
  onClose,
}: {
  panel: OpenPanel
  conversation: Conversation
  screenModuleId?: string
  onRetry: () => void
  onOpenThread: () => void
  onClose: () => void
}) {
  const t = useT('chat')
  const { locale } = useLocale()
  const headingId = useId()
  const tour = useShellTour()
  const scroller = useRef<HTMLDivElement>(null)
  // A measured limit, not a design value: it follows whatever block size the shell has in this window.
  const maxBlockSize = usePanelLimit(scroller)

  const messages = messagesOf(conversation, locale)

  return (
    <div
      ref={scroller}
      role="group"
      aria-labelledby={headingId}
      tabIndex={0}
      data-chat-panel=""
      // Nothing is being answered: the guided tour points at 全屏 only then (D-64).
      data-settled={conversation.messages.every((message) => message.status !== 'streaming') ? '' : undefined}
      style={{ maxBlockSize }}
      className="flex min-w-0 flex-col gap-3 overflow-y-auto rounded-lg border p-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <h2 id={headingId} className="text-base font-semibold wrap-anywhere">
        {t('panel.heading', { screen: panel.screen })}
      </h2>
      {/* The room that is left between the heading and the last row is the conversation's: the kit's
          scroller fills it, keeps the newest exchange in view and offers the jump to the latest message. */}
      <div className="flex min-h-32 flex-1 flex-col">
        <ChatMessageList
          label={t('panel.log')}
          messages={messages}
          onRetry={onRetry}
          renderAttachment={(attachment, message) => (
            <MessageAttachmentBlock
              attachment={attachment}
              messageId={message.id}
              index={message.attachments?.indexOf(attachment) ?? 0}
              level={3}
            />
          )}
        />
      </div>
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-64">
          {/* A step of the tour sets the switch as it needs it, so 返回 finds it so (D-65): a new step, a new switch. */}
          <ConversationPersistence
            key={tour?.persistence ?? 'hers'}
            conversation={conversation}
            screenModuleId={screenModuleId}
            defaultConfirming={tour?.persistence === 'confirming'}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {/* 全屏 (D-64): the same conversation in its dedicated chat; was 在专门对话中打开. */}
          <Button variant="secondary" onClick={onOpenThread} data-chat-full-screen="">
            <Maximize2Icon aria-hidden="true" />
            {t('panel.fullScreen')}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            {t('panel.close')}
          </Button>
        </div>
      </div>
    </div>
  )
}

/** In a dedicated chat the bottom row is that conversation's composer (no in-place panel there). */
function ThreadBar({ conversationId }: { conversationId: string }) {
  const t = useT('chat')
  const conversation = useRuntimeState((state) => findConversation(state, conversationId))
  const { text, setText, sending, send } = useSend({ moduleId: conversation?.moduleId })
  return (
    <section aria-label={t('bar.label')} className={threadBarClass}>
      <ChatComposer
        placement="thread"
        label={t('thread.label')}
        value={text}
        onValueChange={setText}
        onSend={(message) => send(message, conversationId)}
        sending={sending}
        disabled={!conversation}
      />
    </section>
  )
}
