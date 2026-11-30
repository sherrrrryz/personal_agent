# Components — feedback and status

> Status: evergreen — the registry rows and the accessibility contract of
> the components that tell the user what state something is in. Contract every component meets, conventions and the
> index of families: `../COMPONENTS.md`.

<!--
HOW TO BUILD THIS FILE
- Skeleton written by package S1b of task 1; the rows are written by package
  S5 (`docs/specs/lofi-prototype-system.md`, criteria A-15), in the same change
  that adds each component. One writer: nobody else edits this file.
- Admitted by the spec for this family: the feedback components among `Badge`, `Alert`, `Sonner`, `Skeleton`, `Spinner`, `Empty`, `Progress`, `DataState` (`PawLoader` added by D-67) (S5 places each in this file or in `data-display.md`).
- A row here and the code must agree — `src/test/registry-parity.test.ts`
  fails otherwise (`../COMPONENTS.md` § Conventions, "One component, one row").
-->

Code: `src/components/feedback/`.

> **D-43 (2026-11-26) — read this first.** Every component of this family is drawn as stock
> shadcn/ui draws it. Where a registry note, a contract row or a pitfall below describes an
> appearance of ours on a kit control — the 44 px target minimum (`min-h-target`), height `auto`,
> a border instead of a shadow or scrim, a bar or fill marking a state, an always-on underline, a
> restated focus ring, the grey theme — it is **superseded**: that restyle is removed. What still
> differs from stock is listed, completely, in § Deviations from stock. Props, names, roles,
> states and keyboard behaviour are unchanged.

## Deviations from stock

None in appearance (D-43; `../COMPONENTS.md` § Conventions). `Sonner` shows toasts with the library's and
the kit's own styling (`unstyled` and our toast classes are removed). Two behaviour props of ours are kept
and are visible: `closeButton` (every toast can be dismissed from the keyboard) and `expand` (toasts are
listed in full, not stacked behind one another) — stock shadcn/ui sets neither; the library's close control
is 20 px (there is no target-size requirement — D-43). `Empty` no longer gets a
border from the compositions that use it.

**D-67 — paw prints** (owner: "按方案做"). Our compositions, not the kit files: every `Empty` we render
(and `block.empty`) carries the class `surface-paws`, a very faint paw-print texture under its content
(`../TOKENS.md` § Paw texture); `PawLoader` stands where the kit's `Spinner` stood in a row of text;
`celebrate()` throws paw prints and bones.

## Registry

One row per component. The Component cell is the component's name in
backticks and nothing else. Source: `kit` · `wrapped` · `new` · `dependency`;
Status: `lofi` · `styled` · `deprecated → <replacement>` (`../COMPONENTS.md`
§ Registry).

| Component | Source | Variants | Status | Notes |
| --- | --- | --- | --- | --- |
| `Badge` | `kit` | `variant: default · secondary · outline · destructive · ghost · link` | `lofi` | A short status word, never a control. The kit keeps it on one line at a fixed height, so the text is a word or two — a sentence goes into an `Alert`. In the grey theme `destructive` differs by wording and icon only. Behaviour modes and change kinds have their own badges (`data-display.md`) |
| `Alert` | `kit` | `variant: default · destructive`; sub-parts `AlertTitle`, `AlertDescription`, `AlertAction` | `lofi` | A message in place, with an icon as first child. `role="alert"` (assertive) by default: pass `role={undefined}` for one that is on the page from the start. `AlertAction` is positioned over the corner and does not wrap — put a `Button` in the description instead |
| `Sonner` | `wrapped` | `position: top-center · top-right · bottom-center · bottom-right` (default `bottom-right`); `id` with `label` (a second toaster only) | `lofi` | The toaster, mounted once as the last element of the root (`src/app/RootLayout.tsx`), after `main` and whatever the shell adds; a screen never mounts another, except a second one with its own `id` and `label`; `toast(message, { kind: plain · success · warning · error, description, action, persistent, id, toasterId })` raises one, `toast.dismiss(id?)` removes. The library's own styling is switched off: a toast is written in our tokens, its action and close control take `Button`'s look and target minimum, toasts are listed in full, every toast has a close control. § Pitfalls |
| `Skeleton` | `kit` | — (shape by `className`) | `lofi` | A placeholder shape with no text. Stands inside `DataState`'s `loading` slot, which hides it from assistive technology; on its own, inside an `aria-hidden` holder in a region with `aria-busy` |
| `Spinner` | `kit` | — | `lofi` | No built-in name (kit patch): either `aria-label` from the messages, or `role={undefined} aria-hidden="true"` beside status text. **D-67:** kept only where one icon fits and a row does not — inside `Button` (`loading`), `RunStatus`'s alert icon, `HistorySheet`'s running row; everywhere else `PawLoader` |
| `PawLoader` | `new` | — (`label?`) | `lofi` | **D-67** (owner: "按方案做"). Something is being worked on: three paw prints (lucide's `PawPrint` shape, filled, `size-3.5`, turned to head the way the text reads, alternately a little above and below the line) appear one after another — `motion.paw.step` apart, over `motion.paw.cycle`, the class `paw-walk` in `src/index.css` — as if walking. `currentColor`, so it takes the colour of its line. Used: the running line of a reply and of its steps (`ChatMessageList`, also the research of D-64), the building steps on `WorkflowCanvas` (D-63), `DataState`'s loading line. The step under way inside a list of steps shows one `PawPrint` icon in the `TraceIcon` slot instead, so the steps stay aligned. **Admission:** closest item `Spinner` — one rotating ring in a 16 px icon slot; it does not serve because the owner asked for the pet-shop look (D-67) and a walk needs a row, not a slot, so it cannot be a variant of the kit icon (the kit is not edited). Two real places and more (above). Not a near-duplicate: the `Spinner` stays where only one icon fits. **Reduced motion: still** — the three prints shown, no animation. Takes no outer margin |
| `Empty` | `kit` | sub-parts `EmptyHeader`, `EmptyMedia` (`variant: default · icon`), `EmptyTitle`, `EmptyDescription`, `EmptyContent` | `lofi` | What an empty collection shows: a title, one line on what will appear, optionally one action. Goes into `DataState`'s `empty` slot. A workflow that emits an empty page uses `block.empty` instead |
| `Progress` | `kit` | sub-parts `ProgressLabel`, `ProgressValue`; `value`, `max`, `locale` | `lofi` | Always with a `ProgressLabel` (its name) and, when it has a value, a `ProgressValue` (its text equivalent). `value={null}` is indeterminate |
| `Celebration` | `new` | — (a function: `celebrate()`) | `lofi` | **D-67:** the pieces are small paw prints and bones (every third a bone; `paw-shapes.ts`, sized from the spacing scale), not paper strips — nothing else changed. **D-63** (owner: "这三个大任务每个大任务完成成功后都需要有一个撒花庆祝动效，就放在用户点击动作之后"). `import { celebrate } from '@/components/feedback'`; `celebrate(): void` plays two bursts of confetti from the lower corners of the window, the second `motion.celebration.stagger` after the first, each living `motion.celebration.burst` — about 1.7 s — then removes itself. Drawn on a `canvas` of its own (`data-slot="celebration"`), `fixed` over the whole window (its size set inline: it holds no text) at `z-80` (over the guide's tip), `pointer-events-none`, `aria-hidden`: it never takes focus or a click. Colours: `color.celebration-1` … `-6` — six bright hues (owner: "更鲜艳有节日感"), the same in both modes — read from the custom properties; a piece's size comes from the spacing scale (`--spacing`); counts, angles and speeds are the physics' own numbers, not visual values. **Reduced motion: nothing plays** — the words that say the task is done stand alone. jsdom has no canvas: it does nothing in unit tests. No library: installing one (canvas-confetti) was not available, and a hand-drawn canvas needs no second dependency. In the guided tour a step marked `celebrate` plays it when its tip first appears — right after the task its click completed is done (`guide-steps.ts`) |
| `DataState` | `new` | `state: ready · loading · empty · error`; slots `loading`, `empty`, `error`; `loadingLabel`, `errorTitle`, `onRetry` | `lofi` | The four states of every data surface (`lofi-prototype-system.md` § Additions). Children show while `ready`. Every slot has a built-in text, so a state is never blank. A resource that is `long`, stale or partial is `ready` here |

## Accessibility contract

One row per component of the registry above; the reviewer tests against it
(`../ACCESSIBILITY.md` § Per-component contract). Min target is 44 × 44 CSS px
through `size.target.min` for anything interactive. **Withdrawn by D-43:** there is no
target-size and no contrast requirement; the "Min target" column binds nothing.

| Component | Role | Name comes from | Keyboard | Focus | Min target | Announces |
| --- | --- | --- | --- | --- | --- | --- |
| `Badge` | None (`span`) | Its text; an icon in it is `aria-hidden` | Not focusable | — | — | Nothing by itself: it is part of what contains it |
| `Alert` | `alert` | — (its title and description are its content) | Not focusable; a control inside it is a `Button` | — | — (the `Button` inside: 44 × 44 CSS px) | Assertively when it appears. Present from the start: no role, read in order |
| `Sonner` | `section` (a region) holding a list; each toast a `listitem` | The region: `sonner.region` plus the key chord the library appends (a second toaster: its `label`); the close control: `sonner.close`; the action: its label | Tab reaches a toast, then its close control, then its action, and goes on past it. Alt+T moves focus to the toasts. Enter or Space on a button, or Escape, returns focus to where it was | The kit's ring on the toast and on its buttons | Close and action 44 × 44 CSS px | Politely (`aria-live="polite"`). Never the only place an error appears: the screen shows it too |
| `Skeleton` | None | — | Not focusable | — | — | Nothing: hidden from assistive technology; the status text beside it speaks |
| `Spinner` | `status` when named; none when `aria-hidden` | `aria-label` from the caller | Not focusable | — | — | Its name, when it has one |
| `PawLoader` | `status` when it has a `label`; none (`aria-hidden`) without one — beside status text; its prints are always `aria-hidden` | `label` from the messages | Not focusable | — | — | Its name, when it has one; beside text, the text (in its own live region, e.g. `DataState`'s) speaks |
| `Empty` | None | — (title and description are text) | A control inside it is a `Button` | — | — (the `Button` inside: 44 × 44 CSS px) | Through `DataState` when it is in its slot |
| `Progress` | `progressbar` | `ProgressLabel` | Not focusable | — | — | `aria-valuenow`, `aria-valuemax` and `aria-valuetext`; the same value as visible text in `ProgressValue` |
| `Celebration` | None — an `aria-hidden` canvas | — | Not focusable; takes no pointer events | Unchanged: focus stays where it was | — | Nothing: decorative. What the celebration marks is said in words elsewhere (the tour's tip, the page) |
| `DataState` | A `status` region that is always present; the data in a sibling that is `aria-busy` while loading | — | The retry `Button`: Tab, Enter or Space | Pressing retry moves focus to the status region (the button is about to leave); the region shows the ring | Retry 44 × 44 CSS px | Politely, without moving focus: the loading text, the empty title and description, the error title and reason, and "Loaded." after a change. The error `Alert` drops its assertive role so nothing is said twice |

## Pitfalls

### A toast keeps the library's look, or its buttons are 24 px high

**Rule:** style a toast only through `toast-class.ts`; never pass `classNames` or `style` to a single `toast(…)` and never turn `unstyled` off.

`sonner` injects its stylesheet outside any cascade layer, so it beats every
Tailwind utility unless the utility is marked important. With `unstyled` the
library's look — pixel font sizes that ignore the user's text size, a 20 px
close control, a 24 px action, literal colours, a shadow — is not applied at
all, and the classes of `toast-class.ts` are the only source. The one
important utility there (`focus-visible:ring-3!`) is for the focus ring, which
the library sets on the toast regardless of `unstyled`.

### Tab cannot get past an open toast

**Rule:** mount `Sonner`, not the kit's `Toaster`; put it after the content it reports on, at the end of the root.

The library sends focus back to the element it came from whenever focus
leaves the list of toasts — so while a toast is open, Tab from its last
button returns to where the user was, and the matrix reports
`keyboard-trap`. `Sonner` stops the library's bookkeeping and returns focus
only when a button in a toast is pressed or on Escape (`Sonner.test.tsx`).

### Two toasters on one page fail `landmark-unique`

**Rule:** the app's toaster is the one `RootLayout` mounts; a second `Sonner` on a page takes an `id` and a `label` of its own (the type requires both together).

Each toaster is a region, drawn even while it holds no toast, and two regions
with one name cannot be told apart. The `Sonner` demo passed alone and failed
axe in the gallery once the root mounted the app's toaster (`I3`); its own
toaster is now named `sonner.demo.region`.

### Every matrix cell of a screen takes eight more seconds

**Rule:** nothing on a page stays `aria-busy="true"` unless the run is about that state; run a forced loading state with `--cells smoke`.

The harness waits up to 8 s for the page to stop being busy. A demo or a
fixture that never leaves `loading` costs that in each of the 44 cells. The
`DataState` demo therefore opens `ready` and takes `?preview=loading`,
`empty` or `error` (the harness's `--preview`) to open in another state, and
the `Skeleton` demo shows its shapes outside any busy region.

### An empty live region is hidden, and its first text is not announced

**Rule:** a status region stays rendered — never `hidden`, never `display: none`, never mounted together with its text.

Assistive technology announces a change inside a live region it already
knows. `DataState` therefore keeps one `role="status"` element for its whole
life and only changes what is in it; `DataState.test.tsx` checks that the
element is the same across every change of state.

### The walking paws disappear under reduced motion

**Rule:** a looping animation of ours that starts from nothing is switched off under reduced motion with `animation: none` in its own rule (`paw-walk` in `src/index.css`), never left to the global rule.

The global reduced-motion rule sets every `animation-duration` to `0s`. An animation whose keyframes start
and end at `opacity: 0` and that fills `both` then holds its end — the prints are there but invisible.
With `animation: none` the prints take their own opacity: all three shown, standing still
(`feedback.test.tsx` pins the rule). Observed in the D-67 build.

### The paw texture is drawn over an empty state's words

**Rule:** draw a texture behind content on a pseudo-element under it — `surface-paws` makes its element an isolated stacking context and puts `::before` at `z-index: -1`.

A positioned `::before` paints above the element's in-flow children unless it is sent below them, and a
negative `z-index` alone would send it below the page's own background too. `isolation: isolate` keeps it
inside the element: over the element's background, under its text and controls.

