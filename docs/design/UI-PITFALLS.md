# UI pitfalls — indexed by symptom

> Status: evergreen — what silently goes wrong between the token source, the
> UI kit, the framework and Figma on this project, and the rule that prevents
> it. The reader arrives with a symptom.

When the code and this document disagree, the code is right — fix the document
in the same change.

<!--
HOW TO BUILD THIS DOC
- Start it empty apart from the index and headings. It fills one entry at a
  time, in the change that hit the problem.
- Admission test: the failure is SILENT or MISLEADING, and the rule is not
  visible where the mistake gets made. A failure that throws a clear error
  does not belong here.
- Lessons go here, never only into a session, a handoff or agent memory.

Entry format:

### <Symptom, as observed>

**Rule:** <what to do, one sentence, naming the token/component/file.>

<Two or three sentences of mechanism: why it happens, and on which
platform/version it was observed.>
-->

## Symptom index

| Symptom | Where |
| --- | --- |
| `<Text is clipped at the largest font size>` | [§1](#1-text-scaling) |
| `<A layout scrolls sideways at 320px>` | [§2](#2-layout-and-reflow) |
| `<A colour is right in light mode and unreadable in dark>` | [§3](#3-theme-and-colour) |
| `<A shadow or blur does not appear, or differs from Figma>` | [§4](#4-elevation-and-blur) |
| `<The kit component lost its keyboard behaviour after styling>` | [§5](#5-ui-kit) |
| `<Figma shows a different value from the code>` | `FIGMA-SYNC.md` § Drift check |
| `<The gate is green and a raw value is still there>` | [§6](#6-token-pipeline) |
| The chat lost what she had typed, or the focus, when it docked at the side | [§2](#2-layout-and-reflow) |
| A screen inside the shell is too wide and the matrix reports no sideways scroll — or a full-page screenshot of it stops at the window's edge | [§2](#2-layout-and-reflow) |
| A kit control looks different from shadcn/ui's own — taller, bordered, underlined, grey — or a dialog has no scrim and no shadow | [§5](#5-ui-kit) |
| An import of `@/app` works on this Mac and fails, or loads another module, elsewhere | [§8](#8-tooling-and-the-shell) |
| `npm run matrix` stops with `no matches found`, or checks a route nobody named | [§8](#8-tooling-and-the-shell) |
| A screen inside the shell scrolls as a whole document, down into empty space | [§2](#2-layout-and-reflow) |
| Opening the chat panel pushes the header, or the composer she is typing in, out of the window | [§2](#2-layout-and-reflow) |
| A sidebar group is opened and nothing seems to happen | [§2](#2-layout-and-reflow) |
| `npm run matrix -- '/chat/conv-1'` reports `route-not-found` for a route that is registered | [§8](#8-tooling-and-the-shell) |
| A flow's Tab walk begins in the middle of the page | [§8](#8-tooling-and-the-shell) |
| The page in `npm run dev` reloads by itself while nobody edits it | [§8](#8-tooling-and-the-shell) |
| A panel, sheet or selection opened in one scene shows another object after a jump in 原型控制 | [§8](#8-tooling-and-the-shell) |
| `axe` reports `label-content-name-mismatch` on a button that has a perfectly good name | [§5](#5-ui-kit) |
| The keyboard pass reports that Tab leaves a modal sheet, or never reaches the page behind it | [§5](#5-ui-kit) |
| A control outside a dialog cannot be used while the dialog is open — or, made non-modal, Tab skips the dialog and the dialog closes when focus leaves | [§5](#5-ui-kit) |
| In forced colours every sidebar item and button has a frame, and the current item or selected tab looks like the others | [§3](#3-theme-and-colour) |
| A screen passes `--cells smoke` and fails `--cells full` | [§8](#8-tooling-and-the-shell) |
| After a scene jump a click on 页面 · 工作流 · 记忆 does nothing | [§8](#8-tooling-and-the-shell) |
| A conversation gets taller and taller by itself after she sends a message, or an answer is cut at its beginning | [§5](#5-ui-kit) |
| Cells that should line up across columns are staggered | [§2](#2-layout-and-reflow) |
| A line of a kit part ends in an ellipsis although our class says it may wrap | [§5](#5-ui-kit) |
| The text under a floating bar or a dialog shows through it and gets in the way of reading | [§4](#4-elevation-and-blur) |
| A test of the built CSS says a utility has no rule, and the rule is there | [§6](#6-token-pipeline) |
| A page title has a grey box round it after a dialog closes or the screen changes | [§5](#5-ui-kit) |
| `axe` reports content outside landmarks while an icon button has the keyboard focus | [§5](#5-ui-kit) |
| A tooltip held open on something inside a dialog stands far from it, its arrow pointing at nothing | [§5](#5-ui-kit) |
| During the guided tour a dialog cannot be closed by a press outside, and 返回上一步 behind it does nothing | [§5](#5-ui-kit) |
| During the guided tour the ⋯ menu stays open after a press elsewhere on the page | [§5](#5-ui-kit) |
| A visually hidden kit radio still leaves an empty 16 px room before its label | [§5](#5-ui-kit) |
| A Playwright flow times out clicking a colour on the brand step: it waits for the radio to be visible | [§8](#8-tooling-and-the-shell) |
| A unit test of the guided tour finds no tip, no 继续 and an empty live region, though the step is on | [§8](#8-tooling-and-the-shell) |
| `axe` reports no `main` landmark and no level-one heading on a shell page during the guided tour | [§5](#5-ui-kit) |
| A button inside a tooltip is a blank white box, its label gone | [§5](#5-ui-kit) |
| The guided tour skips a step when she clicks the text of a radio option or a checkbox | [§8](#8-tooling-and-the-shell) |
| The guided tour stops showing tips half-way through onboarding, and a fresh first run shows nothing wrong | [§8](#8-tooling-and-the-shell) |
| A merge's conflict markers reached `main` and every gate was green | [§8](#8-tooling-and-the-shell) |
| 返回上一步 to a step on another page crashes the page being left, or the arriving page is not put back | [§8](#8-tooling-and-the-shell) |
| The walking paws disappear under reduced motion, or the paw texture covers an empty state's words | `components/feedback.md` § Pitfalls |

## 1. Text scaling

## 2. Layout and reflow

### A screen inside the shell is too wide and the matrix reports no sideways scroll

**Rule:** the element that scrolls a screen — the shell's `main` (`src/shell/Shell.tsx`) — cuts sideways overflow with `overflow-x: clip` and never scrolls it; any later scrolling wrapper around a whole screen does the same.

The harness's `sideways-scroll` check measures the page. Once `main` scrolls
(`overflow-y: auto`), a screen wider than the window overflows `main`, not the
page: `main` would scroll sideways, the page would not, and the check would
pass on a broken screen. Cut instead, the too-wide content fails as
`clipped-text` — a failure that names the element. (`overflow-x: clip` beside
`overflow-y: auto` computes to `hidden`.) Observed with Chromium, task 1, S7.

For the same reason a full-page screenshot of a screen inside the shell shows
the window only: the page is one window high and the rest is inside `main`'s
scroller. The assertions are not affected — they run in the page — but for
eyes on what is below the fold, scroll `main` in a flow before the screenshot,
or look at the content on a bare route (`/dev/components`).

### A screen inside the shell scrolls as a whole document, down into empty space

**Rule:** the shell's `main` stays `relative` (`src/shell/Shell.tsx`); a scroller of your own that holds visually hidden text or kit form controls needs the same.

`sr-only` text and the hidden inputs behind the kit's switch, checkbox and
select are `position: absolute`. Inside a scroller that is not positioned
their containing block is the page, so they do not scroll with the content:
one that sits 2000 px down a long screen makes the document 2000 px tall
while the shell is one window high — the window gets its own scrollbar and
scrolls to nothing. Sideways the matrix would catch it; downwards nothing
does. Found on `/dev/frame` at 1440 (the renderer's pin status line), task 1, I5.

### Opening the chat panel pushes the header, or the composer she is typing in, out of the window

(Historical since D-68: the conversation no longer opens in the bottom row but docks at the inline end, a column the window's height, so `usePanelLimit` and the scroll-into-view are gone. The rule holds for anything that grows in the bottom row again.)

**Rule:** whatever grows inside the shell's bottom row takes its limit from the room the shell has left, measured (`usePanelLimit` in `src/chat/ChatBar.tsx`), and the bar keeps its end in the window while the composer has focus.

The shell's column is header, `main` with a minimum, then the bar's row; when
the three are taller than the window the column scrolls as a whole — its
fallback, so nothing is ever covered. "At most half the shell" alone is 320 of
640 px: at 320 × 640 the header, `main`'s minimum, the panel and the composer
passed the window by 124 px, the column scrolled and the header left the
screen. The panel's limit is therefore the smaller of half the shell and what
the header, `main` at its minimum and the rest of the bar leave — never under
`main`'s own minimum. Where even that does not fit (320 × root 24 px) the
column still scrolls, and a panel that grows while the answer arrives would
push the focused composer under the window's edge: a `ResizeObserver` on the
bar scrolls its end into view while the composer has focus. Both limits are
measured in px at run time and set as an inline style — there is no token for
"what is left". Observed with Chromium, task 1, S12; `flow panel-open` asserts
it at 1440 (its 320 × root 24 px cell went when phone widths left the scope).

### A sidebar group is opened and nothing seems to happen

**Rule:** a collapsible group at the end of the sidebar brings its last row into view when she opens it (`RecentGroup` in `src/chat/RecentGroup.tsx`) — when she opens it, not when the page loads with it open.

The sidebar's middle scrolls and its footer stays. A group that expands at the
bottom of a full sidebar (scene `s2` at 1440 × 900) adds its rows below the
scroller's edge: the chevron turns, the rows exist, a test in jsdom finds
them, and on the screen nothing changes. Observed with Chromium, task 1, S12;
the third test of `flow panel-open` asserts it.

### The chat lost what she had typed, or the focus, when it docked at the side

**Rule:** a part of the shell that moves between two places (the chat bar's row: over the page's end, then docked at the inline end, D-68) is one element whose classes change — never two renders, one per place.

Rendering the bar at the bottom in one branch and in a side column in another
remounts it as it moves: the composer's text, its focus, the typed-in words
of the guided tour and the open conversation's state are lost on the first
send — the very moment it docks. The shell keeps the row at one place in the
tree (`[data-shell-frame]`'s last child) and switches it between `absolute
bottom-0` and a `w-sm` column; the bar reports which with `useShellDock`, in
a layout effect, so the conversation never shows one frame at the bottom
first. Found while building D-68; `shell.test.tsx` asserts the row is the same
element before and after docking.

### Cells that should line up across columns are staggered

**Rule:** put the rows on one grid and make each column a `subgrid` of them.

Columns that each stack their own cells cannot share a row. `subgrid` is
dropped silently when the column is a size container (`@container`) — move
the container to the cell — and `auto-cols-fr` is `minmax(0, 1fr)`, which
lets a column with a minimum width overlap its neighbour: use `1fr`. Seen on
排班, K2, D-46.

## 3. Theme and colour

### In forced colours every sidebar item and button has a frame, and the current item or selected tab looks like the others

**Rule:** record it, do not restyle it — the stock kit carries "current" and "selected" by a background fill (D-43); the state stays in `aria-current` / `aria-selected`, and the breadcrumb and the `h1` say where she is.

Forced colours paints a transparent outline or border in a system colour, and
the kit's controls carry one at rest (`outline-hidden`, `border-transparent`),
so all of them are drawn framed; the fills that mark the current sidebar item
and the selected tab are removed there. Focus still differs (the frame changes
colour — the harness's forced-colours pass checks that). Seen in the C7
passes run, task 1; a fix would be a restyle of kit controls, which D-43 rules out.

## 4. Elevation and blur

### The text under a floating bar or a dialog shows through it and gets in the way of reading

**Rule:** change the density in the token source only — `color.surface-frosted` (in every palette, light and dark) and `surface.frosted.blur` — never with a class or an opacity on one surface; D-75 set them at 85 % and 24 px.

A backdrop blur smaller than the text's stroke spacing (D-47's 12 px over 14 px text) leaves each line as a readable grey band, and at 70 % that band is strong enough to sit under the surface's own words — reported by the owner as "浮窗和弹窗的模糊有点不够多，或者透明度有点太低" and reproduced on the onboarding composer, the welcome and end-of-tour dialogs and the shell's header (Chromium, 2026-11-30). The dialog scrim is not the cause and is the kit's: the dialog's own surface is what hides the page. Each brand palette (D-66) has its own step at that opacity, so changing only the stock alias leaves the shop's colour looking as before.

## 5. UI kit

### A kit control looks different from shadcn/ui's own, or a dialog has no scrim and no shadow

**Rule:** never restyle a kit control from a wrapper, a composition or a screen, and never reset Tailwind's palette or shadow scale in `src/index.css` (D-43). A class on a kit control is a *deviation from stock*: it needs a failing matrix cell, must be invisible at the default size, and is listed in the family file.

The low-fi prototype first ran on a grey placeholder theme with the stock
palette and shadows removed, and every wrapper bound a 44 px minimum, its own
focus ring, borders and state bars. It cost a wrapper class list, tests and
doc rows per control, and the result was not the kit's look. The owner
withdrew it: stock shadcn/ui everywhere, a few colours changed later in
`tokens/` (`TOKENS.md` § Changing a colour). Two traps remain. With height
`auto`, the kit's own padding makes a control taller than stock — keep the
kit's height as `min-h-*` and use `py-1` (`components/actions.md` §
Pitfalls). And `min-h-target` sizes nothing any more — the target-size
requirement is withdrawn by D-43 — so it is not a way to size a kit control.

### `axe` reports `label-content-name-mismatch` on a button that has a perfectly good name

**Rule:** when a button gets an `aria-label` that adds its object, the label must contain the button's visible word unchanged — pick the label by the same variant that picks the word (`connectors.reconnect.name.<variant>` in `ConnectorList`).

The visible word was 重试 and the name 重新连接「微信」: clear to read, refused
by `axe` (WCAG 2.5.3 — a voice user says the word she sees). It showed only
under `?preview=error`, which `--cells smoke` does not open. Task 1, C7.

### The keyboard pass reports that Tab leaves a modal sheet, or never reaches the page behind it

**Rule:** in a test or a flow, wait a frame after a Tab that lands on the end of a kit dialog before pressing again or reading `document.activeElement`; do not "fix" the dialog.

Base UI traps focus with two guard elements: the guard takes the focus and
hands it back into the dialog on the next animation frame. Two Tab presses
inside one frame — only a script can do it — walk out into the covered page.
The harness waits for the guard and, for a route that opens on a modal
(`…/appointments/<id>`, `?history=open`), walks the dialog only
(`e2e/matrix/README.md` § Limits). Task 1, C7.

### A conversation gets taller and taller by itself after she sends a message

**Rule:** the kit's `MessageScroller` scrolls only inside a box of limited height that is a flex column (`ChatMessageList` fills it); a surface where the page scrolls instead passes `follow={false}`.

The scroller places a new turn of hers (`scrollAnchor`) at the top of its
viewport and, to be able to, adds room under it: the viewport's size less
what follows the turn. Where nothing limits the list, the viewport is as tall
as its content, the added room makes it taller, and the room is measured
again — the onboarding interview grew by about 4000 px a second. With
`follow={false}` no turn is an anchor and nothing is added. The same
component's `autoScroll` was tried and left off: it follows the end of a
growing answer, so in the in-place panel the answer's beginning — the part
she reads first — had scrolled away when it was complete (the flow
`panel-open` asserts that it has not). Detail: `components/chat.md`
§ Pitfalls. Observed with Chromium and `@shadcn/react` 0.3.1, task 1, K1.

### A line of a kit part ends in an ellipsis although our class says it may wrap

**Rule:** to undo a kit part's `truncate`, pass a class of the same merge group — `text-clip` — not `whitespace-normal` or `overflow-visible`.

Kit files merge classes with `cn`, which removes an earlier class only when a
later one belongs to the same group. `truncate` sits in the text-overflow
group: `whitespace-normal overflow-visible` leaves it in the class list, the
element then has both, and which rule wins is the order of the built
stylesheet — and a test that looks for `truncate` in a conversation fails.
`text-clip wrap-anywhere` removes it. Met on the kit's `TraceTitle` (the
steps of a reply). Observed with `cn` 0.5.2, task 1, K1; detail:
`components/chat.md` § Pitfalls.

### A page title has a grey box round it after a dialog closes or the screen changes

**Rule:** an element that only receives focus from code (`tabindex="-1"`: a screen's `h1`, the shell's `main`) draws no ring — `src/index.css` § base sets `outline-none` on exactly those two.

`usePageHeading` moves focus to the new screen's `h1`, and a kit `Dialog`
hands focus back on closing to whatever held it before — the `h1` again.
Chrome then counts the focus as `:focus-visible` and draws its own `outline:
auto` (in the kit's `outline-ring/50` colour) round the heading: a grey box
that looks like a field. A ring there means nothing — the heading is not in the
tab order and takes no key. Seen on the onboarding interview after the welcome
(D-56) closed, Chrome, task 5.

### `axe` reports content outside landmarks while an icon button has the keyboard focus

**Rule:** run a flow's `axe` check with focus where the flow's own step leaves it, not on a control a Tab walk happened to stop at; a tooltip is not moved into a landmark by hand (`TooltipContent` is kit code, its portal goes to `body`).

The docked chat's 全屏 · 收起 · 关闭 are icon buttons with the kit's tooltip (D-68). Focused from the keyboard, the tooltip opens in a portal at the end of `body`, outside every landmark, and `axe`'s `region` rule (moderate) counts its three elements for as long as it shows. `panel-open` walked Tab through the page, stopped on 全屏 and ran `checkCell` there. The popup is transient and named by its trigger; the flow now gives focus back to the composer — where a send leaves it — before the check. Found while building D-68.

### A tooltip held open on something inside a dialog stands far from it, its arrow pointing at nothing

**Rule:** a `position: fixed` stand-in that a tooltip hangs on is portalled to `document.body` (`PointingTip` in `src/screens/onboarding/Guide.tsx`), never rendered inside a dialog.

The kit's dialog popup is centred with a `transform` (and animates its scale
on opening). A transformed ancestor becomes the containing block of every
`fixed` descendant, so a stand-in laid out from `getBoundingClientRect()`
lands offset by the dialog's own position, and the tooltip follows it there.
Seen with the demo note beside 添加功能's dialog (D-58), task 5.

### During the guided tour a dialog cannot be closed by a press outside, and 返回上一步 behind it does nothing

**Rule:** the tour's lock lets through the kit dialog's own popup and its backdrop (`[data-slot=dialog-content]`, `[data-slot=dialog-overlay]`), as it lets the ⋯ menu through.

A modal kit dialog covers the page with its backdrop, 返回上一步 and the ⋯
button included: a press there lands on the backdrop, not on them. The lock
stops every press that is not on the step's target or on `[data-guide-free]`,
in the capture phase on the window — before the dialog's own outside-press
handling sees it — so the dialog stays open and nothing at all happens. With
the backdrop let through, a press outside closes the dialog as the kit
intends, and the next press reaches 返回上一步. Seen with 添加功能's dialog
during the tour (D-58), task 5.

### During the guided tour the ⋯ menu stays open after a press elsewhere on the page

**Rule:** a menu that must close on any press outside while the tour runs listens for `pointerdown` on the window in the capture phase itself (`AppearanceMenu`), and is not modal (`DropdownMenu` `modal={false}`).

The tour's lock stops every press off its target in the capture phase on the
window, with `stopPropagation` — so the kit menu's own outside-press
handling, further down the event's path, never sees it, and the menu stays
open (a modal menu's backdrop is stopped the same way). A second listener on
the window itself still runs: `stopPropagation` does not stop listeners on
the same target. The press stays stopped; only the menu closes. Seen with the
⋯ menu on onboarding (D-54 as amended 2026-11-29), task 5.

### A visually hidden kit radio still leaves an empty 16 px room before its label

**Rule:** hide a kit control by wrapping it in a `sr-only` element of ours (`RadioGroup` `indicator: check`), not by passing `sr-only` to the kit part.

`cn` does not treat `sr-only` as conflicting with the kit item's `relative`,
`size-4` and `border`, and in the built CSS those come after it, so they win:
the radio stays in the row's flex flow, 16 × 16, hidden only by its clip, and
the row starts with a blank box and a gap. The unit tests see the class, not
the layout. Seen on the brand step's colours (D-66 as amended 2026-11-29),
caught by the independent review, task 5.

### A button inside a tooltip is a blank white box, its label gone

**Rule:** a `Button` inside the kit's `Tooltip` stands on a `bg-background text-foreground` patch of ours (`GuideTip` in `Guide.tsx`).

The kit's tooltip is drawn inverted (`bg-foreground text-background`). Our
`secondary` button is the kit's `outline` variant, which sets a background
but no text colour, so its label inherits the tooltip's — white on white in
light mode, light on a translucent light fill in dark. The patch gives the
button the page's colours back without touching the kit. Seen with 继续 on
the tour's shell steps (D-60), task 5.

### `axe` reports no `main` landmark and no level-one heading on a shell page during the guided tour

**Rule:** check a shell page during the tour only on a step that keeps `main` sharp (D-60); elsewhere the missing landmark is intended.

A shell step of the tour makes every region it does not keep sharp `inert`
(`useGuideBlur` in `Guide.tsx`), so Tab and assistive technology stay on the
part the guide is speaking of. An inert `main` leaves the accessibility tree
with its landmark and the page's `h1`, and `axe` reports
`landmark-one-main` and `page-has-heading-one`. Not a defect of the page;
the onboarding flow checks it on the 通知-content step. Task 5, D-60.

### In 功能设置's window at the end of the tour the workflow canvas will not pan, and 放大 · 缩小 · 适应画面 do nothing

**Rule:** what a held tour step leaves usable is named in the step's `open` (`guide-steps.ts`); the lock lets nothing else through.

The tour's lock (`GuideProvider` in `Guide.tsx`) listens on the window in
the capture phase and stops every press, click and key that is not on
`[data-guide-free]`. On the `hold` step after 功能设置 that included the
window's canvas: the library never saw the `mousedown` it pans on, nor the
buttons' `click`. Outside the tour both worked, so the canvas looked broken
only on the path the owner walks first. The step now opens the canvas to a
press and its release only (a drag pans; a node still opens nothing) and
the zoom group to everything; a release goes through wherever it lands
once its press did, or a drag let go outside the canvas would never end.
Caught by `panAndZoom` (`e2e/flows/support.ts`) in the onboarding flow's
hold. Task 5, D-60 as amended 2026-11-29.

### A control outside a dialog cannot be used while the dialog is open — or, made non-modal, Tab skips the dialog and the dialog closes when focus leaves

**Rule:** to keep one part of the page in use beside a dialog, use `Dialog` `besideChatBar` with the shell's `useChatBarWindow` (D-62) — never hand-roll `modal={false}` alone.

A modal Base UI dialog marks everything outside its portal `aria-hidden`, traps
focus and lets no press through its scrim, so a control outside it is dead,
whatever its `z-index`. Made non-modal, the kit then closes the dialog on any
press outside and on focus leaving it (`closeOnFocusOut` follows
`disablePointerDismissal`), stops locking scroll and hiding the page, and parks
the popup's controls at `tabindex="-1"` (the old value in `data-tabindex`) while
focus is outside — so a Tab out of the outside control wraps past the dialog. And
a non-modal dialog still draws its scrim, so the outside control must rise over
it. `besideChatBar` and the shell together put back what modality gave (the rest
of the shell `inert`), close on a press on the scrim themselves, keep Escape in
the bar to the bar, and move Tab from the bar's last control into the dialog
(`tabIntoWindow`, which counts the parked controls). Observed with
`@base-ui/react` 1.9.0. Task 5, D-62.

### The matrix says a chat answer is cut off by its bubble by 1–2 px, and nothing looks cut

**Rule:** text drawn with `whitespace-pre-wrap` inside a box that hides its overflow gets `overflow-visible` on the text's own element (`textClass` in `ChatMessageList`).

Under `pre-wrap` the space at the end of a wrapped line is kept and hangs past
the line box. When the line breaks right at the edge of the kit bubble
(`BubbleContent`, `overflow-hidden`), that space reaches past the bubble's
padding edge and the matrix's clip check counts it as text cut off sideways —
an invisible space, but a real failure of the check. Letting the paragraph's
overflow show changes nothing visible. Seen on the English answer of D-63's
conversation at 1440 px, task 5.

### A guide tip on the chat bar beside 功能设置 is drawn under the bar

**Rule:** the kit tooltip's positioner that holds a guide tip stands over the raised chat bar (`src/index.css`, `:has(> [data-guide-tip])` → `z-70`).

Beside 功能设置 the chat bar's row rises over the kit's overlays (`z-60`,
D-62); a tooltip's positioner is `z-50`, so a tip on the bar's suggestion,
发送 or 接受 was painted under the bar — only a sliver at the window's edge
showed. Seen building D-63's tour, task 5.

### 返回 in the guided tour plays a step again with the AI's reply stuck at 正在思考…

**Rule:** the state 返回 puts back is taken when the step's tip appears — its target ready — never when the step begins (`onReady` in `GuideProvider`).

A `click` step begins as the click before it acts: right after 发送 the
runtime holds her message and a reply still `thinking`, whose replay runs on
timers outside the state. Restoring that snapshot later brings back a reply
nobody will finish. When the tip appears the reply before it is complete.
Likewise the bar drops words it typed for a step she went back from, or the
field keeps them and hides the suggestions (they show only while it is
empty). Seen building D-63's tour, task 5.

## 6. Token pipeline

### A test of the built CSS says a utility has no rule, and the rule is there

**Rule:** look for a class as the start of a selector list too (`.name {` or `.name, `) — `hasRule` in `src/test/css-build.test.ts` does.

A utility with an opacity modifier (`text-muted-foreground/70`, in the kit's
`trace.tsx`) shares its fallback declaration with the plain utility, so the
unminified build writes `.text-muted-foreground, .text-muted-foreground\/70 {`
and a search for `.text-muted-foreground {` finds nothing. Adding a kit file
can therefore break that test without any rule being lost. Observed with
Tailwind 4.3.5, task 1, K1.

## 7. Figma mirror

## 8. Tooling and the shell

### An import of `@/app` works on this Mac and fails, or loads another module, elsewhere

**Rule:** import from `src/app/` by file — `@/app/routes`, `@/app/router`, `@/app/Providers` — and never add an `index.ts` to `src/app/`.

`src/App.tsx` and the folder `src/app/` differ only in case. On macOS's
case-insensitive disk `@/app` resolves to `App.tsx`; on a case-sensitive one
(Linux, CI) it resolves to the folder, so the same line imports two different
things and nothing warns on the machine it was written on. For the same
reason `main.tsx` imports `./App.tsx` with its extension. Observed with
Vite 8 and TypeScript 7 on macOS, task 1.

### `npm run matrix` stops with `no matches found`, or checks a route nobody named

**Rule:** quote a matrix route that carries a query: `npm run matrix -- '/dev/components?family=layout'`.

In zsh an unquoted `?` is a filename pattern: the shell stops with
`zsh: no matches found` before the harness starts, which reads like a missing
route. In bash the word passes through as written until a file happens to
match, and then the file's path replaces it. The same holds for `*` and `[`.
Lines in the task-1 specs written without the quotes are meant with them.

### `npm run matrix -- --flows a,b` runs nothing and still exits 0

**Rule:** name each flow with its own `--flows`: `npm run matrix -- --flows hero-keyboard --flows settings-chat`.

A comma-separated list is read as one flow name; the harness prints
`there is no e2e/flows/a,b.spec.ts` and exits with 0, so a script that checks
only the exit code passes without a test having run. Observed in the
appointments-tour session (D-65).

### A flow waited two minutes on a link that is no longer there

**Rule:** after a change that removes or renames a control, search `e2e/flows/` for it — a flow that is not run on every change keeps the old one.

`view(page, '流程')` in `e2e/flows/support.ts` clicks the 页面 · 流程 · 资料 links
that D-52 removed from the page; the flow `secondary` stood still on it until
the test timed out, and its 本次更新 had become 这次带来 meanwhile. The flow
now opens 功能设置 instead (D-65); `editor-by-chat` still calls
`view` and was not rerun here.

### `npm run matrix -- '/chat/conv-1'` reports `route-not-found` for a route that is registered

**Rule:** name the scene with a route whose screen exists only in one: `npm run matrix -- '/chat/conv-1' --scene s2`.

The scenes a route lists in `matrixRoutes` are read by `--all` only. A route
named on the command line runs without `?scene=`, in the state before
onboarding, where a conversation, a sub-module or a notification of the story
does not exist yet — and a screen that answers "no such thing" with the
not-found screen fails as a misspelt route would. `--preview <state>` is added
the same way, one state per run.

### A flow's Tab walk begins in the middle of the page

**Rule:** before counting Tab stops in a flow, tab off the end of the document (`tabThrough` in `e2e/flows/panel-open.spec.ts`) — or use the harness's `keyboardPass`, which allows for it.

A click, and a field that has focus, leave Chromium's starting point for
sequential focus navigation where they were; `blur()` does not move it back.
A walk that follows a click then begins after the clicked control and never
sees what comes before it — it reads as "Tab never reaches `main`".

### The page in `npm run dev` reloads by itself while nobody edits it

**Rule:** keep `.claude/**`, `.matrix/**` and `.orchestration/**` in `server.watch.ignored` of `vite.config.ts`, anchored at the checkout's own directory.

Vite watches the whole project root. Other sessions' worktrees live under
`.claude/worktrees/`, matrix runs write `.matrix/`, notes go to
`.orchestration/` — every file written there reloaded the page open in the
main checkout, which reads like a crash or a lost state. The patterns are
absolute, not `**/.claude/**`: a worktree's own path contains `.claude/`, and
the loose form would stop it watching itself. Found in task 1, wave 5.

### A panel, sheet or selection opened in one scene shows another object after a jump in 原型控制

**Rule:** component state that names a runtime object (a conversation, proposal, node or row id) must be dropped when the scene changes — remember `state.epoch` beside the id and treat a different epoch as "nothing open" (`src/chat/ChatBar.tsx`).

The rule still holds since D-71: the menu is gone, but the runtime still changes scenes (`jumpToScene` is kept).

Ids repeat between scenes: `conv-1` is one conversation in 第一晚 and another
in 今天. A panel opened on 预约 reopened after the jump on the other
scene's `conv-1`, the hero sentence went into it, and 接受 landed on a
different module's workflow. Found by the keyboard flow in task 1, C5.

### A screen passes `--cells smoke` and fails `--cells full`

**Rule:** before calling a screen done, run its previews once: `npm run matrix -- '<route>' --preview error --cells smoke` (and `empty`, `loading`, `long`) — `smoke` alone never opens them.

Only `--all --cells full` adds the previews a route lists, so a fault that
exists only in a screen's error or empty state survives every per-package
smoke run. In task 1 the one failure of the full run was of this kind.

### After a scene jump a click on 页面 · 工作流 · 记忆 does nothing

**Rule:** in a flow, close 原型控制's menu before clicking what it covers (`jump` in `e2e/flows/support.ts` does); by hand, click the button once more or press Escape.

**Obsolete since D-71:** the menu is gone; `jump` in `e2e/flows/support.ts` changes the scene by the address (`?scene=`). Kept as history.

The menu stays open after a scene is chosen (the shell's design, so several
scenes can be tried in a row) and lies over the view tabs at the right of
the frame header. Listed for the owner at `G-1`. Task 1, C5.

### A unit test of the guided tour finds no tip, no 继续 and an empty live region, though the step is on

**Rule:** in a jsdom test that needs the tour's tip, give elements a size — `vi.spyOn(Element.prototype, 'getBoundingClientRect')` returning a `DOMRect` with width and height — and restore it when the test ends.

The tour draws a tip, and says its words, only at a target that is laid out
with a size (`readyTarget` and `PointingTip` in `Guide.tsx`): a hidden target
must not get a tip. jsdom lays nothing out, so every rect is zero and the
tour looks stuck, silently — the lock is on, nothing is drawn. Seen in
`onboarding.test.tsx` for the tour on the shell (D-60), task 5.

### The guided tour skips a step when she clicks the text of a radio option or a checkbox

**Rule:** a click on a tour target moves the tour on from the step it was made on, never "one more" — `GuideProvider` checks the step's id when its deferred advance runs.

A click on a `<label>` is followed by a second click that the browser
forwards to the label's control. Both fall inside the target (the colour
group of the brand step, D-66), so the lock let both through, and each moved
the tour on: the step after (下一步) was skipped, with its tip never drawn.
Seen on the brand step, task 5 (D-66).

### A Playwright flow times out clicking a colour on the brand step: it waits for the radio to be visible

**Rule:** where a `RadioGroup` has `indicator: check`, a flow clicks the option's row (its `label`), as a person does, not `getByRole('radio')`.

With `indicator: check` the kit's radio sits in an `sr-only` wrapper — a
clipped 1 px box — so Playwright's actionability check never finds it visible and the click
waits out its timeout. jsdom has no layout, so the unit tests click the radio
without complaint and do not show it. The row's label forwards the click to
its radio; the tour counts it once (§8, the tour skipping a step when she
clicks an option's text). Seen in `e2e/flows/onboarding.spec.ts` and `ia-walk.spec.ts`
(D-66 as amended 2026-11-29), task 5.

### 返回上一步 to a step on another page crashes the page being left, or the arriving page is not put back

**Rule:** a rewind across pages is delivered by the provider once the address shows the step's page (an effect on the pathname), never to whichever screen hands over a rewinder first.

The page being left re-renders as the tour steps back (the index changes
before the router has moved), and a screen that re-registers its rewinder on
every render (the interview) took the other page's step: `answer-1` back to
the brand step's `brand-next` crashed the interview (`Number('brand-next')`).
Seen on D-66, task 5.

### A guided-tour click that leaves the page bounces back, or 返回 starts the AI's answer again

**Rule:** a shell step drives its page only as the step begins (`GuideProvider`), never on every change of address; a screen that starts work when it opens (the dedicated chat playing a reply's second part) starts it on opening, not whenever the story makes it due.

The click that is a step's target goes through first and the tour moves on
a moment later (a timeout). If the tour enforced the step's page on every
change of address, 全屏 — which opens `/chat/<id>` — would be sent back to
通知 before the next step, which happens in the chat, began. And 返回 puts
the story back (`Runtime.restore`) while the old page is still mounted: a
page that plays whatever is due would start the research again under her
as she leaves. Seen building the topics block of the tour (D-64), task 5.

### The guided tour stops showing tips half-way through onboarding — no tip on 确认并生成, none after it — and nothing is wrong on a fresh first run

**Rule:** state a first run needs to go on must survive a reload of the tab. The tour keeps its place on onboarding in `sessionStorage` (`pa.tour`, `Guide.tsx`) and, as the page loads, picks up at the first step of the page on show, the page put back as that step began; a screen's rewind must also restart what the screen starts on its own (the interview's typed-in answer).

The tour's step was held only in React state. A reload in the middle of
onboarding — hers, or the dev server's when the code under the running page
changes (a merge into the worktree it serves) — mounted the app with no
tour: the page drew normally, the lock was off, no tip came, and none came
after. It reads like a lost tip on one step, or stale cached state; walking
from a cleared first run shows nothing wrong. The resume found a second
fault: the rewind cancelled the interview's typing and nothing started it
again, so 发送 stayed disabled and its tip never came. The shell's part of
the tour still ends on a reload — its steps stand on conversations the
reload has lost. The e2e flow now records every tip drawn and fails unless
each step of `guideSteps` showed one, in order. Seen in the owner's test
after D-66, task 5 (D-66 as amended 2026-11-30).

### A merge's conflict markers reached `main` and every gate was green

**Rule:** after `git merge`, read its whole output (or `git diff --name-only --diff-filter=U`) before committing — never only its last line; `check:docs` now fails on a line starting `<<<<<<< ` or `>>>>>>> ` in any doc.

A merge of `origin/main` conflicted in two docs; the command's output was cut
to its last line, which named only `UI-PITFALLS.md`. That one was resolved;
`DECISIONS.md` was committed with D-65 and D-66 standing twice between the
markers, and pushed. Code would have failed the build — a Markdown table
row does not, and `check:docs` checked structure only. Seen 2026-11-30,
task 5 (fixed in the next commit).

### A pet shows the paw on one page and its portrait on another

**Rule:** a dog's picture comes only from `petAvatar(dogId)` (`src/screens/profession/pet-portraits.ts`); portraits live in the bundle and are fetched once at start (`preloadPetPortraits`).

The kit's `Avatar` (Base UI) draws its fallback — our paw — until its image
has loaded, and for good when the load fails; an image the page has loaded
before is drawn at once. So the first page to show a set of portraits
painted paws while they fetched, and a dev server that did not serve
`public/` (a checkout without the folder) answered every portrait with the
app's HTML, which never loads as an image. The owner saw paws on 预约's week
beside portraits in 顾客与宠物 (D-65, amended). Seen in task 5.

## Categories worth checking early

Use as a review prompt on the first few components; add an entry only once a
real failure is observed and understood on this stack.

- Fixed heights on anything containing text; line-height in fixed units
- Icon-only controls without an accessible name
- Relative units compounding inside nested components
- Viewport-height units behind mobile browser chrome and on-screen keyboards
- Shadows invisible on dark surfaces; elevation needing a lighter surface instead
- Blur radius meaning different things in the design tool and the framework
- Translucent tokens composited over the wrong surface in one mode
- Focus rings clipped by `overflow: hidden` or lost against the dark surface
- Safe-area insets applied twice, or not at all, around persistent bars
- A generated token file edited by hand and overwritten on the next build
- Kit upgrades that rename a slot or data attribute the theme hooks into
- Fonts that fall back silently — in the browser, on device, and in Figma
