import { Maximize2Icon, MessageSquareIcon, PanelRightCloseIcon, XIcon } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'

import { Button } from '@/components/actions'
import { ChatComposer, ChatMessageList } from '@/components/chat'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/containers'
import { toast } from '@/components/feedback'
import { useLocale, useT } from '@/i18n'
import { prefersReducedMotion } from '@/lib/reduced-motion'
import { chatScript, conversationWithScript, findConversation, findTopic, suggestedPrompts, useRuntimeState, type ChatContext, type Conversation } from '@/runtime'
import { useBesideWindow, useShellDock, useShellTour } from '@/shell'

import { MessageAttachmentBlock } from './attachments'
import { ConversationPersistence } from './ConversationPersistence'
import { messagesOf } from './messages'
import { threadPath, topicPath } from './paths'
import { screenName, useChatScreen, type ChatScreen } from './screen'
import { useSend } from './use-send'

// The bar's own padding: one small step on every side and between the suggestions and the field
// (owner: "聊天框外部上下左右padding有很多没必要", D-62 amended). Docked (D-68) the bar fills its column:
// the conversation takes what the suggestions and the field leave. Its inline padding is two steps
// wider, heading, conversation and composer alike (owner: "把聊天框的左右边距拉大一点", D-68 amended).
const barClass = 'flex min-w-0 flex-col gap-2 p-2'
const dockedBarClass = 'flex min-h-0 min-w-0 flex-1 flex-col gap-2 px-4 py-2'
// A dedicated chat's bottom row keeps its padding: not part of that change.
const threadBarClass = 'flex min-w-0 flex-col gap-3 px-4 py-3 md:px-6 lg:px-8'

/**
 * The shell's chat row (spec part 2 § Chat): a region 与 AI 对话 after
 * `main`. On a screen it is the chat bar — suggestions and the composer at the
 * bottom of the page; once something is sent it docks at the inline end
 * (D-68), the conversation above the suggestions and the composer. In a
 * dedicated chat (`/chat/<id>`) it is that conversation's composer and
 * nothing else.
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
type OpenPanel = { conversationId: string; screen: string; epoch: number }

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
  // The conversation she folded back to the bottom (收起, D-68): kept, and reopened from the bar.
  const [collapsedId, setCollapsedId] = useState<string | null>(null)
  const region = useRef<HTMLElement>(null)
  const composer = useRef<HTMLTextAreaElement>(null)

  // The panel follows her from screen to screen until she folds or closes it (D-68), but belongs to the
  // story as it stood when it opened: a scene jump (a new `epoch`) closes it — conversation ids repeat
  // between scenes, so the id alone would reopen the panel on another scene's conversation and send the
  // next message into that one.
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
            screen: panel?.conversationId === heldConversation.id ? panel.screen : screenLabel,
            epoch: state.epoch,
          }
        : null
  const found = shown && shown.epoch === state.epoch ? findConversation(state, shown.conversationId) : undefined
  // Made a feature of its own (设为长期, D-65), the conversation is that sub-module's: she is taken to its
  // page, and the dock does not follow her there.
  const conversation = found?.persistence === 'persistent' ? undefined : found
  const open = shown && conversation ? shown : null
  // Docked at the inline end while a conversation is open and not folded back (D-68).
  const docked = open !== null && collapsedId !== open.conversationId
  useShellDock(docked)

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

  function onSend(message: string) {
    const sent = send(message, open?.conversationId)
    if (!sent) return
    if (sent.surface === 'thread') {
      // The scripted reply decides the surface: this one is answered in a dedicated chat.
      setPanel(null)
      void navigate(threadPath(sent.conversationId))
      return
    }
    if (!open) setPanel({ conversationId: sent.conversationId, screen: screenLabel, epoch: state.epoch })
    // Sent from the bottom, a folded conversation docks again: what she sent is answered there.
    setCollapsedId(null)
    // Focus stays in the composer, which moves with the bar: the log announces what arrives.
    composer.current?.focus()
  }

  /** 收起 (D-68): back to the bottom, the conversation kept for 继续对话. */
  function collapse() {
    if (!open) return
    setCollapsedId(open.conversationId)
    composer.current?.focus()
  }

  /** 继续对话 (D-68): the folded conversation docks again. */
  function reopen() {
    setCollapsedId(null)
    composer.current?.focus()
  }

  function close() {
    if (!open || !conversation) return
    setPanel(null)
    setCollapsedId(null)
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
    if (event.key !== 'Escape' || !docked || event.defaultPrevented || event.nativeEvent.isComposing) return
    // A popup or dialog opened from the panel is drawn elsewhere and takes its own Escape.
    if (!(event.target instanceof Node) || !region.current?.contains(event.target)) return
    event.preventDefault()
    collapse()
  }

  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- Escape folds the docked chat from anywhere inside the region
    <section
      ref={region}
      aria-label={t('bar.label')}
      className={docked ? dockedBarClass : barClass}
      onKeyDown={onKeyDown}
      data-guide-typed={typed !== null && typed === text ? '' : undefined}
    >
      {/* Docked (D-68), the conversation fills the column above the suggestions and the composer. */}
      {docked && open && conversation ? (
        <DockedConversation
          panel={open}
          conversation={conversation}
          screenModuleId={screen.module?.id}
          onRetry={() => retry(conversation.id)}
          onOpenThread={() => {
            setPanel(null)
            setCollapsedId(null)
            void navigate(threadPath(conversation.id))
          }}
          onCollapse={collapse}
          onClose={close}
        />
      ) : null}
      {(suggestions.length > 0 || (open && !docked)) && (
        <ul aria-label={t('bar.suggestions')} className="flex min-w-0 flex-wrap gap-2">
          {/* The conversation folded back to the bottom (D-68), first: one press docks it again. */}
          {open && !docked && (
            <li className="min-w-0">
              <Button variant="primary" size="sm" onClick={reopen} data-chat-reopen="">
                <MessageSquareIcon aria-hidden="true" />
                {t('bar.resume', { screen: open.screen })}
              </Button>
            </li>
          )}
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
 * The docked conversation (D-68): a group named by its heading 关于：<screen>,
 * with 全屏 (the conversation in its dedicated chat, D-64), 收起 (back to the
 * bottom, kept) and 关闭 (filed under its topic, D-23) beside the heading; the
 * conversation below, scrolled by the kit's `MessageScroller`; the persistence
 * switch under it. Not a dialog: the page beside it stays in use.
 */
function DockedConversation({
  panel,
  conversation,
  screenModuleId,
  onRetry,
  onOpenThread,
  onCollapse,
  onClose,
}: {
  panel: OpenPanel
  conversation: Conversation
  screenModuleId?: string
  onRetry: () => void
  onOpenThread: () => void
  onCollapse: () => void
  onClose: () => void
}) {
  const t = useT('chat')
  const { locale } = useLocale()
  const headingId = useId()
  const tour = useShellTour()

  const messages = messagesOf(conversation, locale)
  const actions = [
    // 全屏 (D-64): the same conversation in its dedicated chat; was 在专门对话中打开.
    { label: t('panel.fullScreen'), icon: Maximize2Icon, onClick: onOpenThread, data: { 'data-chat-full-screen': '' } },
    { label: t('panel.collapse'), icon: PanelRightCloseIcon, onClick: onCollapse, data: { 'data-chat-collapse': '' } },
    { label: t('panel.close'), icon: XIcon, onClick: onClose, data: { 'data-chat-close': '' } },
  ]

  return (
    <div
      role="group"
      aria-labelledby={headingId}
      data-chat-panel=""
      // Nothing is being answered: the guided tour points at 全屏 only then (D-64).
      data-settled={conversation.messages.every((message) => message.status !== 'streaming') ? '' : undefined}
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-3"
    >
      <div className="flex min-w-0 items-start gap-2">
        <h2 id={headingId} className="min-w-0 flex-1 py-1 text-base font-semibold wrap-anywhere">
          {t('panel.heading', { screen: panel.screen })}
        </h2>
        <div className="flex shrink-0 items-center gap-1">
          {actions.map(({ label, icon: Icon, onClick, data }) => (
            <Tooltip key={label}>
              <TooltipTrigger
                render={
                  <Button variant="ghost" size="icon" aria-label={label} onClick={onClick} {...data}>
                    <Icon aria-hidden="true" />
                  </Button>
                }
              />
              <TooltipContent>{label}</TooltipContent>
            </Tooltip>
          ))}
        </div>
      </div>
      {/* The room between the heading and the switch is the conversation's: the kit's scroller fills it,
          keeps the newest exchange in view and offers the jump to the latest message. */}
      <div className="flex min-h-0 flex-1 flex-col">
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
      {/* A step of the tour sets the switch as it needs it, so 返回 finds it so (D-65): a new step, a new switch. */}
      <ConversationPersistence
        key={tour?.persistence ?? 'hers'}
        conversation={conversation}
        screenModuleId={screenModuleId}
        defaultConfirming={tour?.persistence === 'confirming'}
      />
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
        // The label is not drawn (D-62 amended): as in the bar, a short placeholder is the visible wording.
        placeholder={t('thread.placeholder')}
        value={text}
        onValueChange={setText}
        onSend={(message) => send(message, conversationId)}
        sending={sending}
        disabled={!conversation}
      />
    </section>
  )
}
