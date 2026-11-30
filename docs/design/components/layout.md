# Components — layout primitives

> Status: evergreen — the registry rows and the accessibility contract of
> the places page padding, gaps and breakpoints are decided (`ModuleFrame` restates `Page`'s padding — `module.md`). Contract every component meets, conventions and the
> index of families: `../COMPONENTS.md`.

<!--
HOW TO BUILD THIS FILE
- Skeleton written by package S1b of task 1; the rows are written by package
  S2 (`docs/specs/lofi-prototype-system.md`, criteria A-10), in the same change
  that adds each component. One writer: nobody else edits this file.
- Admitted by the spec for this family: `Page`, `Stack`, `Inline`, `Grid`, `Section`.
- Demos: `/dev/components?family=layout`. `Page` cannot be nested, so the
  gallery page itself is its live demo.
- A row here and the code must agree — `src/test/registry-parity.test.ts`
  fails otherwise (`../COMPONENTS.md` § Conventions, "One component, one row").
-->

Code: `src/components/layout/`.

## Registry

One row per component. The Component cell is the component's name in
backticks and nothing else. Source: `kit` · `wrapped` · `new` · `dependency`;
Status: `lofi` · `styled` · `deprecated → <replacement>` (`../COMPONENTS.md`
§ Registry).

| Component | Source | Variants | Status | Notes |
| --- | --- | --- | --- | --- |
| `Page` | `new` | `width: prose · wide · full` (default `wide`); `height: content · fill` (default `content`); slots `title` (the one `h1`), `description`, `actions` | `lofi` | The content of `main`. `height: fill` (D-45) makes the page exactly as tall as `main`, so that a child with `min-h-0 flex-1` — the conversation of a dedicated chat — takes the room that is left and scrolls inside itself; it is the family's one block size (`h-full`), it clips nothing (what does not fit spills and `main` scrolls), and `layout.test.tsx` allows exactly that one. Where page padding is set for every screen that is not a module's; it steps up at the `md` and `lg` breakpoint tokens — with the shell, a reader of the viewport. `ModuleFrame` (`module.md`) does not sit inside `Page` and restates the same padding and steps for a module's screens: change the two together. `prose` is a reading measure, `wide` the default for lists and grids, `full` for the canvas and schedules |
| `Stack` | `new` | `gap` (below; default `md`); `align: stretch · start · center · end`; `as: div · ul · ol · header · footer · article · aside · form` | `lofi` | Children one under the other, one gap between them |
| `Inline` | `new` | `gap` (default `sm`); `align: start · center · end · baseline · stretch`; `justify: start · center · end · between`; `as: div · ul · ol · header · footer · span` | `lofi` | A cluster that wraps onto new lines when room runs out; the gap applies in both directions |
| `Grid` | `new` | `min: 3xs · xs · sm · lg` (default `xs`); `max: 2 · 3 · 4` (default unset: as many as fit); `gap` (default `md`); sub-part `GridItem` with `span: auto · full` | `lofi` | Equal columns by **container query**: one column when narrow, one more at each container step where another item of about `min` width fits (16 · 20 · 24 · 32rem, Tailwind's shipped container steps; the gap comes out of the items). `max` stops adding columns at that count, however wide the grid grows (D-59: three account cards a row). Never reads the viewport. Inside an `ItemGroup` its `Item`s are still the list's items (`data-display.md` § Pitfalls) |
| `Section` | `new` | `level: 2 · 3 · 4` (default 2); `gap` (default `md`); slots `title`, `actions` | `lofi` | A titled part of a page: heading row (actions wrap under the heading when room runs out), then the body |

**`gap` names** — the same seven on every primitive, each a step of the
spacing scale (Tailwind's, as shipped — `../TOKENS.md` § Placeholder theme);
a screen names a step and never writes a number: `none` 0 · `xs` step 1 ·
`sm` step 2 · `md` step 4 · `lg` step 6 · `xl` step 8 · `2xl` step 12
(`src/components/layout/gap.ts`).

**What the primitives do not take.** No `className` and no `style`: page
padding, gaps and breakpoints are decided here and nowhere else, so a screen
that needs something a primitive lacks extends a variant in this family
(`../GOVERNANCE.md`, the ladder) instead of overriding one in place. Every
other HTML attribute (`id`, `aria-*`, `data-*`, `role`) passes through to the
outer element. None sets a block size, a margin outside itself, or hides
overflow; text wraps (`layout.test.tsx` checks the sources).

## Accessibility contract

One row per component of the registry above; the reviewer tests against it
(`../ACCESSIBILITY.md` § Per-component contract). Min target is 44 × 44 CSS px
through `size.target.min` for anything interactive. **Withdrawn by D-43:** there is no
target-size and no contrast requirement; the "Min target" column binds nothing.

| Component | Role | Name comes from | Keyboard | Focus | Min target | Announces |
| --- | --- | --- | --- | --- | --- | --- |
| `Page` | None of its own (it sits inside the shell's `main`); its title is the page's one `h1` | — | Not interactive | — | — | — |
| `Stack` | None; the element given by `as` keeps its own (`ul` → list) | — | Not interactive | — | — | — |
| `Inline` | None; the element given by `as` keeps its own | — | Not interactive | — | — | — |
| `Grid` | None | — | Not interactive; items keep the source order at every column count | — | — | — |
| `Section` | `region` (a `section` with a name) | Its heading, by `aria-labelledby`; two sections on one page need different titles | Not interactive | — | — | — |

`Section` takes `inline` (D-50): the heading, the body and the actions on one row, wrapping only when they do not fit — for a short body such as `block.summary`'s line of figures.

**The shell's two bars lie over `main` (D-47).** `Page` and `ModuleFrame` sit
in the shell's `main` (`src/shell/Shell.tsx`), which fills the whole column:
the shell's header is laid over its start and, before the chat docks (D-68),
the chat bar row (`[data-shell-bar]`) over its end, both frosted (`surface-frosted`,
`../TOKENS.md` § Frosted surface), and the page scrolls beneath them. Since
D-50 each bar is a transparent row (`p-2`, `pointer-events-none`) holding a
floating panel (`[data-shell-panel]`, `shellPanelClass` in
`src/shell/panel.ts`): frosted, rounded on every corner, ringed like a card.
The page shows and takes clicks in the room around the panel; the measured
size of a bar includes that room. Inside the chat bar's panel the content
stands one small step (`p-2`) from the edge on every side, with the same step
between the suggestions and the field (D-62 amended; `src/chat/ChatBar.tsx`);
a dedicated chat's bottom row keeps its wider padding. `main`
keeps the room of each bar as padding and as `scroll-padding` — measured, as
`--shell-header-size` and `--shell-bar-size` on `[data-shell]`
(`src/shell/use-bar-sizes.ts`) — so a page's first and last content and a
focused control are never under a bar. A screen does nothing for this; a
`sticky top-0` of its own inside `main` would stick **under** the header — add
`top-(--shell-header-size)`.

**The chat docks at the inline end (D-68;** owner: "让聊天框一开始还是在底部全宽，但当用户点击发送后，聊天框自动展开到右侧，把主页面里的内容挤开一些位置，这样就既可以浏览页面，也可以和ai对话"**).**
The chat bar's row is not inside the page's column but its sibling, in a
`relative flex` box (`[data-shell-frame]`) beside the sidebar. Before anything
is sent it is `absolute` over the column's end, full width, as above. Once the
bar reports a docked conversation (`useShellDock(true)`, `src/shell/dock.ts`)
the same element becomes a column of its own at the inline end: the window's
full height (`h-svh`), `w-sm` (24rem) wide, its panel filling it, the room on
the page's side being the header's own `p-2`. The page's column narrows to
make room — nothing lies over it — and `main` keeps no bottom room for the
bar (`--shell-bar-size` is 0; `--shell-dock-size`, the dock's inline size, is
written on the document element instead). It is one element in both places,
moved by its classes, never mounted twice: what is typed, the focus and the
conversation stay as they are. **Below `breakpoint.xl` (80rem)** the sidebar
starts as the icon rail while the chat is docked, so at 1024 px the page
keeps about 590 px; her own choice with the sidebar's trigger lasts until the
dock or the size class changes. Not resizable: the kit's `Resizable` is not
installed, and a dependency for it was not worth it.

**Beside a window (D-62).** A window that keeps the chat bar in use — 功能设置's
`Dialog` with `besideChatBar` — tells the shell it is open with
`useChatBarWindow(open)` (`src/shell/chat-bar-window.ts`). While it is, the
shell makes the skip link, the sidebar (through a `contents` box of its own: the
guided tour sets and clears `inert` on the sidebar's panel), the header and
`main` `inert`, and lifts the chat bar row over the kit's overlays (`z-60`, back
to `z-10` while a sheet or dialog opened from the window is open —
`data-nested-dialog-open`). `--shell-bar-size` is also written on the document
element, where the portalled window reads it to stand above the bar; with the
chat docked (D-68) `--shell-dock-size` is, and the window stands in the room
left of the dock. Tab from
the bar's last control goes into the window (`tabIntoWindow`); the kit hands Tab
out of the window to the bar. Outside the shell the hook returns `false` and the
window is an ordinary modal dialog.

**The shop's logo in the sidebar (D-66).** Once the brand step has
"uploaded" it (`brand.logo` in the runtime), `AppSidebar` draws the logo at
the start of `SidebarHeader`, before the trigger: an `img` (`size-10`,
`rounded-md`, `border`) named 店铺 logo (`shell` `nav.logo`). The rail, too
narrow for both, keeps only the trigger; the compact sheet has no header.
Before the upload the header is as it was (D-53).

**What the shell's header holds (D-53).** From the start: in the compact
size class only, the `SidebarTrigger` that opens the sheet (otherwise the
trigger is at the top of the sidebar — `navigation.md`); **返回**, a ghost
icon `Button` with `ArrowLeft` named by `common` `action.back`; the
breadcrumb; then the open screen's slot (the prototype controls are gone, D-71;
while the guided tour runs on the shell, its 返回上一步 stands beside the
header, at the end of the header's row — `StepBack`; whenever no tour runs,
重新体验 stands there instead — `StartOver`, D-74: a ghost `Button` with
`RotateCcw` in the same frosted panel, which starts the prototype over from
first use and opens onboarding's welcome; the two are never drawn together,
and unlike 返回上一步 it is inert with the header beside 功能设置's window). 返回 goes
back to where she came from: one step back along the history when the entry
before is a screen inside the shell, else up to the breadcrumb's level above,
replacing the open entry; on a top-level screen with neither it is not drawn.
The browser does not say where its previous entry leads, so the shell keeps
its own copy of the history from the moment the app loaded
(`src/shell/in-app-history.ts`, called in `Shell` above the bare branch so
that no move is missed). A move that is not a step she took — a scene jump,
clearing `?scene=` — replaces the address (`navigate(…, { replace: true })`);
a push there would become a step back. A screen that closes something with
an address of its own (the appointment sheet) asks `useCameFrom()` (from
`@/shell`): when the page it closes to is where she came from it goes back,
else it replaces its address with that page — closing is never a new step.

Controls placed in the `actions` slot of `Page` or `Section` bring their own
contract (their family file); the slot adds none and wraps them under the
title rather than shrinking them.

### The onboarding page

**The onboarding page (D-54)** is outside the shell (a bare route), so its
layout, `src/screens/onboarding/OnboardingLayout.tsx`, brings its own chrome
in the same pattern as the shell's bars. Its root is the element that scrolls
(`[data-onboarding]`, `h-svh`), drawn with the gradient
`surface-backdrop` (`../TOKENS.md` § Backdrop). Over it, fixed:

- **The top bar** (`[data-onboarding-header]`): a transparent row (`p-2`,
  `pointer-events-none`) holding a small floating panel (`shellPanelClass`) —
  the app name in capitals at the start, a slim `Progress` (`w-44`) whose
  label is the step in words (第 1 步，共 5 步) at the end. Five steps
  (D-66): the welcome step, the brand step, the interview, the module set,
  the accounts.
- **The bottom bar** (`[data-onboarding-bar]`): an empty transparent row
  (`empty:hidden`, so it takes no room) that a step fills through a portal
  (`useOnboardingBar` in `paths.ts`); the interview puts its composer there,
  in a floating panel as wide as `Page`'s `prose` measure, with slight padding
  of its own (`p-1`) — it is the composer's only frame. The row's room below
  (`pb-4`) matches the ⋯ button's, so the panel's bottom edge lines up with
  the button's. Its inline padding on both sides is the bottom end corner's
  measured width (`--onboarding-fab-size`, `px-(--onboarding-fab-size)`;
  D-57 as amended 2026-11-29): the centred panel narrows rather than run
  under 返回上一步 and ⋯ — at 1024 px in English it is about 39rem, at 1440
  px the full measure. There is no 继续
  under the conversation: the AI's closing summary carries 下一步 in its
  message (`renderAttachment`), once the summary is whole.
- **The welcome step** (`WelcomeStep`, `/onboarding/welcome`, D-66): `Page`
  (`prose`) with who the AI is in two sentences, then a `Section` 你想让我帮你打理哪方面？
  over a `Grid` of two `Item`s (`card`) drawn as buttons, each named by all
  the text it shows (a name of the title alone fails axe's
  `label-content-name-mismatch`). 个人生活 is `aria-disabled`: still in the
  Tab order and announced, its reason (原型只演示工作方向) a `Badge` inside
  it, so part of its name; it does nothing and draws no hover.
  工作 leads to the brand step; under the pointer it takes the `muted` fill
  and the pointer cursor, as the kit's link row does (`Item` rendered as a
  button, `data-display.md` § Deviations from stock; D-66 amended), on the
  tour's first tip too. `/` and `/onboarding` lead here until
  onboarding is done.
- **The brand step** (`BrandStep`, `/onboarding/brand`, D-66), a demo: a
  `Grid` of two columns. The first: 店铺 logo — the kit's `Empty` with a
  `border` (the kit's own drop-zone look) and 选择文件, which opens no file
  dialog and sets `brand.logo` (the prepared PAWS logo); then an `Item` with
  the logo, its file name and 已上传. 店铺颜色 — our `RadioGroup` with
  `columns={3}` and `indicator="check"` (D-66 as amended 2026-11-29, owner:
  "选择颜色不需要显示单选按钮，只要显示选中态就好了"): no radio circle; the
  chosen colour's card takes the kit's chosen look and a check mark at its
  end. `stock` and the eight palettes of
  `src/tokens/generated/brands.ts`, each label a dot that carries its own
  palette (`data-brand={name}` on the dot, `bg-primary`). Picking one calls
  `setBrand`, which re-themes the whole app at once (`../TOKENS.md` § Brand
  palettes). The second: 预览, an `inert` `Card` — the logo (decorative
  there, `alt=""`), a row in `sidebar-accent`, a `Progress`, five bars in
  `chart-1`…`chart-5`, a primary `Button`. Then 下一步 (to the interview),
  alone: no step draws a 上一步 of its own — the way back is the corner's
  返回上一步 (D-57 as amended 2026-11-29). Re-entry's interview keeps 取消.
- **The welcome** (`IntroDialog`, D-56; on the welcome step since D-66): a
  `Dialog` (`size: roomy`) over the welcome step at the start of a first run — not on re-entry from settings, not
  under a forced state preview, and not again after she has closed it (返回上一步
  included; a reload shows it again). Four points as `Item`s with an icon:
  her role, the AI agent, the guided tour (only what it points to can be
  clicked; free to explore after), and that no AI is connected. It opens
  with focus on itself (`focus: dialog`), so 开始体验 shows no ring until
  she presses Tab. 开始体验, the
  close button, Escape and a press outside all close it, and the guided tour
  starts.
- **The guided tour** (`GuideProvider` in `Guide.tsx`, steps in
  `guide-steps.ts`, D-57): starts when the welcome closes. The provider is
  mounted in `RootLayout`, above every screen, so the tour goes on onto the
  shell after 完成 (D-60; see **The tour on the shell** below). Each step names a
  target (a selector the screen marks with `data-guide` only once it is
  ready — 发送 once her answer is written out) and the guide's words. The
  words stand on the kit's `Tooltip`, held open, whose arrow points at the
  target: the tooltip hangs on a transparent stand-in laid over the target
  and followed every frame, so the target itself is untouched; no tip while
  the target is disabled or busy (a reply arriving). The words are also said
  in a polite live region. **The lock:** while the tour runs, every pointer
  event and key on the page is stopped in the capture phase unless it falls
  on the step's target, on `[data-guide-free]` (返回上一步, the ⋯ button) or
  in an open menu (the ⋯ menu); Tab still moves focus and the page still
  scrolls. A press the lock stops still closes the open ⋯ menu (the menu
  listens for it itself; see **The ⋯ button**). A click on the target goes through and moves the tour on.
  **返回上一步** (`GuideBack`), frosted like the ⋯ button and beside it, is
  onboarding's one way back on every step but the first (D-57 as amended
  2026-11-29; owner: "这一步里有两个返回上一步，只保留右下角的返回上一步，其他onboarding流程也一样"):
  the steps draw no 上一步 of their own. Outside the tour it goes to the
  step before (`OnboardingLayout` hands it a `fallback`), keeping re-entry's
  `?from=settings`; re-entry's interview, its first step, has none (取消
  leads out). While the tour runs it goes one tour step back, which the screen plays again (it
  hands the guide how to put itself back: `onRewind`); from the first step,
  back to the welcome. A step back onto the other page waits until that
  page is on show (the provider's effect on the address delivers it, after
  the arriving screen has handed over its rewinder) — the page being left
  re-renders first and must not take the other page's step (D-66). A click
  on the target moves the tour on from that step only: a label's click and
  the click it forwards to its control count once. **A reload** (D-66 as
  amended 2026-11-30): on onboarding the tour keeps its step for the tab
  (`sessionStorage`, `pa.tour`); a reload of a first run on an onboarding
  step's page picks it up at that page's first step, the page put back as
  the step began — not on the welcome step (the dialog opens again), not on
  re-entry or a forced preview, not on the shell. While the tour runs, a
  dialog she opened is usable too, its backdrop included
  (`[data-slot=dialog-content]`, `[data-slot=dialog-overlay]`): the backdrop
  covers 返回上一步, so a press there first closes the dialog. So far the
  tour covers the welcome step — 工作 — and the brand step — 选择文件, the
  colours (any one; the tip stands below them), 下一步, under whose tip every
  colour stays usable (the step's `open.use`; D-66 amended) — (D-66), the interview — the four 发送 and 下一步 — and step 2 (D-58):
  one tip, on 确认并生成 (it waits while 添加功能's dialog is open), which
  leaves the page; 返回上一步 from it goes back to step 1's 下一步. 移除
  and 添加功能 are not led to: they carry `[data-guide-free]` on a first
  run, so they answer when she tries them; 重命名 stays locked. Then step 3 (D-59):
  完成, which leaves onboarding for 通知, where the tour goes on (D-60).
- **The tour on the shell** (D-60): on 通知 after 完成, five steps —
  the sidebar's 基础 (`[data-guide=sidebar-base]`), its 我的店
  (`[data-guide=sidebar-shop]`), the chat box (`[data-guide=chat]`, the
  chat bar's panel), the page's content (the tip at its first block, 概况, below it —
  above there is no room under the header), then 功能设置 in the header (`[data-guide=module-settings]`).
  A shell step names the regions that stay **sharp** (`sharp`: `sidebar`,
  `header`, `main`, `chat`); the provider makes every other region —
  the kit sidebar's `[data-slot=sidebar-inner]`, `[data-shell-header]`,
  `main#main`, `[data-shell-bar]` — `inert` and marks it `data-guide-away`.
  Only a step with `blur` (the five below; D-60 as amended 2026-11-30, owner:
  "只有头几步引导有模糊，后面用户理解了界面的各个内容后就不需要模糊非引导内容了")
  also marks it `data-guide-blurred`; no later step blurs, the lock alone
  holds the rest. `src/index.css` blurs a marked region by `guide.blur`
  (`{blur.sm}`); under reduced transparency and forced colours it is dimmed
  instead (`opacity-50`, the kit's disabled look); there is no transition.
  基础 and 我的店: the sidebar sharp; the chat box: the sidebar and the chat
  sharp; the content: `main` sharp; 功能设置: the header sharp. The first
  four are `continue` steps: the target is only pointed at, and the tip —
  the same held-open `Tooltip`, not hidden from assistive technology here —
  holds the words (hidden; the live region says them) and **继续** (our
  `Button`, `secondary`, `sm`, on a `bg-background text-foreground` patch:
  the outlined button takes no text colour of its own and would inherit the
  tooltip's inverted one), which takes focus when the tip appears, is
  described by the live region. **返回上一步** is not in the tip (D-71; it was
  返回 beside 继续, D-60): it stands at the end of the header's row, a ghost
  `Button` with `Undo2` in a frosted panel of its own beside the header's
  (`src/shell/StepBack.tsx`, `ShellTour.back`), on every shell step to the
  last (D-69) — outside every region a step holds away and what 功能设置's
  window makes inert, let through by the lock (`data-guide-free`), at `z-70`
  over the kit's overlays and the raised chat bar; a tip that holds no
  control lets the pointer through to it (`src/index.css`). One step back,
  which plays again with its blur — from the first shell step back across to
  完成 on step 3 (`AccountsStep` hands the guide an empty rewinder, so the
  pending rewind lands there). 继续 and 返回上一步 are the only things that
  respond. A tip that holds no control is hidden from assistive technology
  (the live region says its words). 功能设置 is a `click` step: its tip holds
  words only, and a click on 功能设置 opens its window. In the window the tour goes
  on (D-63; **The tour in 功能设置** below); at its end a `hold` step: no tip,
  the lock still on — on 预约确认's page since D-65, until D-69 ended the tour there instead (**The tour's end** below). On the
  steps whose tip is on the window's workflow canvas, the canvas still
  answers (D-60 as amended 2026-11-29, owner: "这个reactflow要支持点击拖动页面显示位置，
  下面的放大缩小适应画面也要都为真实功能"): the step's `open` names it — a
  press and its release go through on the canvas (`press`), so a drag pans
  it while a click or a key on a node is still stopped and no node opens;
  its 放大 · 缩小 · 适应画面 group (`use`) takes everything. The release of a
  press that went through goes through wherever it lands, so a drag let go
  outside the canvas ends. The window's close button and Escape do nothing
  while the tour holds it open. On the shell the lock otherwise frees only `[data-guide-free]`
  (继续 in the tip and 返回上一步 at the header's end, D-71) — no dialog or
  menu — and there is no ⋯ button. A
  shell step drives its page: as the step begins, if she is elsewhere, the
  tour navigates to the step's path — only then, not on every change of
  address, since a step's target may itself leave the page (全屏, 话题,
  D-64). A step's `path` may be a function of the story (`stepPath`): the
  dedicated chat of the conversation the tour started. While `main` is inert, its landmark and `h1` are out of
  the accessibility tree — on purpose; the page is checked where `main` is
  sharp. Words are drafts (`guide.proceed`, `guide.shell.*`; 返回上一步 is `shell` `tour.back`).
- **The tour in 功能设置** (D-63; owner: "然后功能设置引导打开后再加2个引导…对话需要分2-3步，保证ai理解用户意图，对话也是你直接生成然后引导用户点击发送"):
  after 功能设置, nine steps (`guide-steps.ts`): **the workflow**
  (`settings-workflow`, `continue`, the tip above the window's canvas, the
  whole shell held away, not blurred) — what 通知's workflow does and that she changes it
  by talking to the AI; **the suggestion** (`settings-suggest`, `click`):
  the chat bar's chip 把同类型通知放在一起 (`[data-suggestion]`); **发送**
  twice (`settings-send-1`, `-2`): her answer types itself into the bar's
  field once the AI's question has arrived (the step's `type`, a chat
  script id; `ChatBar` marks the bar `data-guide-typed` once the words are
  all in, and the tip then stands on 发送); **接受** (`settings-accept`) on
  the change the AI proposes in the bar's panel; **the new version**
  (`settings-version`, `continue`, on the canvas — its tip waits while the
  canvas builds version 2, `aria-busy`); **关闭** (`settings-close`, the
  window's close button); **the new 通知 page** (`notifications-new`,
  `continue`, on its first group, `main` sharp) — how it differs from the
  old page (owner: "当用户看到新的通知后，加一个引导提示用户这是新的通知界面，解释新旧对比");
  then the topics block (below, D-64), which replaced D-63's hold. From the suggestion
  to 接受 the chat bar is sharp; only the step's target in it responds
  (the lock as above): a free field would let her send words no script
  answers. **The window and the bar follow the step** (`ShellTour`,
  `src/shell/tour.ts`, provided by `GuideProvider`): a shell step says
  whether 功能设置's window is held open or shut (`settings`; `ModuleFrame`
  follows it, her own choice reset to it), which words the bar types in
  (`type`). (A step's `panel: false`, which folded the bar's in-place
  panel away from the new version on, is withdrawn by D-68: docked, the
  conversation stands beside the window, not under it.) The first send —
  the suggestion — docks the chat at the inline end (D-68); a tip whose
  target is inside the dock stands where it covers nothing she must read
  (D-68 amended): 发送 and 设为长期 above (`side: 'top'`; on their left lie
  the field's text and the switch's words), 接受, 创建 and 全屏 on the
  left, over the page (`side: 'left'`; above them lie the proposal, the
  form and the window's top edge).
  When a shell step's tip appears its target is scrolled into view, the
  least that will do (接受 can stand below the fold of the bar's panel).
  A step marked `celebrate` plays `celebrate()` (`feedback.md`) when its tip
  first appears — the task its click completed is done; here the new
  version (D-63 (8)); reached again after 返回, it plays again. **返回** on these steps puts the story back as it stood when the
  step before was ready — its tip up, the AI's answer before it complete —
  (`Runtime.restore`, a device control keeping the `epoch`), so the
  conversation, the proposal and the workflow are as they were; the bar
  drops words it typed for a step she has gone back from. Words are drafts
  (`guide.settings.*`, `guide.notifications.new`).
- **The topics block** (D-64; owner: "下一个大引导板块是针对话题的…显示完成后引导用户点击话题按钮。点击后加一个引导气泡说明ai会根据用户聊过的话题，总结核心内容到这里。同时也可以回去继续对话。"):
  after the new 通知 page, four steps and a hold (`guide-steps.ts`):
  **发送** (`topics-send`, the bar sharp): 帮我调研现在市场上最流行的低敏香波
  types itself into the bar's field (`type`) with the docked chat
  closed, the bar back at the bottom (`chat: null`), so it starts a conversation of its own; **全屏**
  (`topics-full-screen`) in the panel, once the short answer is whole (the
  panel is `data-settled` while nothing is being answered); then, in the
  dedicated chat (`path` from the story, `main` sharp), the research plays
  with no tip — its second part starts as the page opens (`chat.md` § The
  replay of a reply) — and **话题** (`topics-topic`) is the conversation's
  topic link, marked `data-guide="thread-topic"` only once nothing is being
  answered; **the summary** (`topics-summary`, `continue`, `celebrate`:
  confetti as the page comes in, the block done; as amended 2026-11-29
  nothing is blurred — every region sharp — and the tip points at the
  sidebar's 话题, current now, once the page's AI 摘要 is shown, marked
  `data-guide="topic-summary"`; the target is
  `body:has([data-guide="topic-summary"]) [data-guide="sidebar-base"] a[href="/topics"]`):
  clicking 话题 moved the sidebar to 话题, the AI sums up what she has
  talked about here, and 继续对话 takes her back; then the hold
  (`topics-hold`, the topic page, `main` sharp). **Which conversation the
  panel holds follows the step** (`ShellTour.chat`, a script id: the newest
  conversation it answered — set on D-63's steps too — or `null`, closed;
  the bar derives its panel from it, so 返回 from the dedicated chat finds
  the panel and 全屏 again on 通知). 返回 crosses the three addresses with
  the story put back; the dedicated chat does not play the research again
  when the story is put back under it (only on opening, or when the first
  part finishes while she is there). Words are drafts (`guide.topics.*`).
  Since D-65 the 预约 block replaces its hold.
- **The 预约 block** (D-65; owner: "在话题引导完成后，要引导用户点击预约板块，点击后显示一个引导气泡解释预约板块的内容，点击完气泡上的继续后，引导用户点击明天有哪些预约？帮我给顾客发确认。…引导用户确认后，再引导用户点击设为长期，引导用户点击创建。然后此时自动跳到预约确认栏（不跳到工作流）。…这里也需要一个引导气泡来解释新增的模块。"):
  after the topic page's summary, seven steps (the hold that followed them is gone since D-69): **预约**
  (`appointments-nav`, the sidebar sharp; its link in 我的店); **the page**
  (`appointments-page`, `continue`, on 按美容师排的预约, `main` sharp): the
  week by groomer, the portraits, today tinted; **the suggestion**
  (`appointments-suggest`, the bar sharp, `chat: null`) 明天有哪些预约？帮我给顾客发确认。,
  which the AI answers with drafted emails and sends nothing (`chat.md` §
  The replay of a reply); **接受** (`appointments-accept`, on the pending
  part `send` of 发送确认邮件): sending cannot be taken back; the AI then
  reports what it sent in a reply of its own; **设为长期**
  (`appointments-persist`, the switch in the panel, once it is settled
  again) and **创建** (`appointments-create`, in its confirmation) — each
  sets the switch as it needs it (`ShellTour.persistence`: `one-off`, or
  `confirming` with the name and the parent filled in; the bar remounts the
  switch with it), so 返回 finds it shut or open as it was; 创建 lands on
  **预约确认's page** (`confirmations-page`, `continue`, `celebrate`:
  confetti, the block done; on 已发送的确认邮件, `main` sharp): the emails just
  sent, each 待确认. 返回 from the page
  goes back to 预约 with the confirmation open and nothing created. Words
  are drafts (`guide.appointments.*`, `guide.confirmations.page`).
- **The tour's end** (D-69; owner: "在引导的最后一步把继续按钮改成完成。点击完成后会跳出一个弹窗，放我对观看人的话……用户关掉弹窗后所有按钮都可以自由点击。"):
  预约确认's page is the tour's last step (the hold after it is gone). Its
  tip holds 返回 and, in place of 继续, **完成** (`guide.done`; whichever
  step is last in `guideSteps` gets it — the same button, focused when the
  tip appears, described by the live region). 完成 ends the tour at once —
  no step, so no lock, nothing inert or blurred, no `ShellTour`, nothing
  kept in `pa.tour` — and opens **`TourEndDialog`**: our `Dialog`, default
  size, titled 引导结束 / Tour complete, its description the owner's words
  to whoever is trying the prototype, word for word (`guide.end.body`;
  English translated for meaning), one button **自由体验** / Explore freely (the title and the button confirmed by the owner, D-69).
  Every way of closing it (the button, the kit's 关闭, Escape, a press on
  the scrim) just closes it: she explores freely, focus on the page's
  heading (`returnFocus`: 完成, which opened it, is gone). Whether it is open is
  held in memory only, and a reload does not restart the shell's part of the
  tour (D-66 (9)), so after a reload neither the tour nor the dialog comes
  back. The `hold` kind stays in `GuideStep` for a later part; no step uses it.
- **The first run's module set is fixed** (`ModuleSet` `demo`, D-58): on
  step 2 of a first run — not on re-entry, not in settings — 移除 is refused
  with a warning toast that says why (one at a time, `id`), and 添加功能
  opens its dialog as a demonstration: a bubble beside it (`PointingTip`, the
  guide's held-open `Tooltip`, side `right` — below the dialog where the
  window is too narrow, as at 1024 px — arrow on the dialog) says no
  feature will be added, the dialog says the same in an `sr-only` line, and
  no way of closing it adds a module. 重命名 works as before. Neither answer
  is staged by the tour: both buttons are free under its lock and respond
  only when she tries them.
- **The ⋯ button** (`AppearanceMenu`, `[data-onboarding-fab]`): round,
  frosted, at the bottom end corner (with 返回上一步 before it in one row,
  `p-4`, bottoms aligned); a `DropdownMenu` of 语言 alone, the button
  named 语言 (外观 left it by D-72: always light). The menu is
  not modal (`modal={false}`; D-54 as amended 2026-11-29, owner:
  "点击其他地方要能自动关掉fab弹窗，不要阻挡其他点击"): a press anywhere
  outside closes it and still reaches what it landed on. The menu listens
  for that press on the window in the capture phase itself, so it closes
  during the tour too, where the lock stops the press before the kit's own
  outside-press handling sees it (what the lock stops stays stopped). The
  bottom bar keeps the corner's width clear (above).

In the flow, under the top bar: **the AI's portrait slot**
(`[data-agent-avatar-slot]`, `size-44`, centred, `aria-hidden`), then the
step's `Page`. **Step 3** (连接账号, D-59) is `Page width: wide`: its
accounts are `Item variant="card"` cards three a row (`Grid min: 3xs, max: 3`
inside each `ItemGroup`), the five connected ones first, then 更多（12） — at
1024 px each card is about 19rem wide. The root keeps both bars' room as padding and as
`scroll-padding` — measured, as `--onboarding-header-size` and
`--onboarding-bar-size` on the root (`use-onboarding-bars.ts`, the shell's
`use-bar-sizes.ts` again; it also writes the bottom end corner's width as
`--onboarding-fab-size`, the bottom bar's inline room) — so the first and last content, a message brought
into view and a focused control are never under a bar. The layout scrolls the
root to the top on a step change (`main` does not scroll here).
