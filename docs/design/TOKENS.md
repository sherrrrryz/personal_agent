# Design tokens — architecture, naming, modes

> Status: evergreen — how the token set is structured, how base values are
> expanded, how modes work, and how one source feeds every platform and Figma.
> Working rules are the `/design-tokens` skill; admission of new tokens is
> `GOVERNANCE.md`.

<!--
HOW TO BUILD THIS DOC
- The architecture sections are fixed. Fill the expansion rules, the type
  list and the contrast table in task 2, from the real token source.
- The token VALUES live in the source, not here. This doc holds rules and the
  small tables a reviewer must be able to recompute.
-->

## One source

- **Source:** `tokens/` — JSON in the W3C Design Tokens Community Group format
  (`$value`, `$type`, `$description`; aliases written `{group.token}`),
  version 2025.10. **The tier is the folder, the mode is the file:**
  `tokens/primitive/<type>.json` holds raw values; `tokens/semantic/<type>.json`
  holds aliases, in the default (light) mode; `tokens/semantic/<type>.dark.json`
  holds the dark value of every token that has a mode. No component tier yet.
- **Build:** Style Dictionary 5.8.0, driven by `scripts/build-tokens.mjs`
  (`npm run tokens:build`), generates every output. Generated files are never
  edited by hand and say so in their header. The build **fails** when a
  primitive holds an alias, a semantic token holds a raw value or points at
  anything but a primitive of the same `$type`, a colour role lacks a mode, or
  two tokens would get the same CSS name. `npm test` fails when the generated
  files are not what the build writes now.
- **Outputs:** web → CSS custom properties, `src/tokens/generated/tokens.css`
  (`:root` — primitives and the light semantic values; `.dark` — the dark
  values; a generated `@theme` block — the breakpoints, as literals), and
  `src/tokens/generated/breakpoints.ts` (the same breakpoints as constants,
  for code that builds a media query), and `src/tokens/generated/motion.ts`
  (the semantic `motion.*` tokens as milliseconds, nested as they are named —
  `motion.reply.beat` — for code that sets a timer); React Native → not in use (D-01);
  ~~Figma → variables, by `/figma-mirror`~~ (not in use, D-04).
- **Format facts that shape the source** (DTCG 2025.10): set `$type`
  explicitly on the token or its group; a colour is an object with a colour
  space and components, not a bare hex string — here always
  `{ "colorSpace": "oklch", "components": [l, c, h] }`; a `dimension` is
  `{ value, unit }` and the only units are `px` and `rem`; composite types
  exist for `shadow`, `typography`, `border`, `transition`, `gradient`.
  **Blur, opacity, z-index and breakpoints are not spec types** — store blur
  and breakpoints as `dimension`, opacity and z-index as `number`. The build
  has no case for the composite `shadow` type: a shadow is a colour token and
  dimension tokens, put together where it is drawn (§ Frosted surface).
- **Two conventions of this repo beyond the format** (the build understands
  them; another tool will not): a **string token** (`$type: "string"`) holds a
  CSS keyword that is not a colour value — today only the system colour
  `color.system.highlight`; and `$extensions["pa.scale"]` on a semantic
  dimension is a unitless factor applied to the aliased primitive, emitted as
  `calc(var(…) * factor)` — today only the radius steps.
- **Tool support is partial.** Style Dictionary reads the files, merges them,
  resolves and checks every reference and name; the CSS and TypeScript text is
  written by this repo's two formats in `scripts/build-tokens.mjs`, because
  the shipped formats neither keep shadcn's names nor emit the colour object.
  A new `$type` needs a case in that script (`rawCss`) — the build stops and
  says so.
- **Figma's native token import is lossy** (no composite types, `px` only).
  Not in use (D-04).
- **CSS names — the transform** (`cssName` in `scripts/build-tokens.mjs`):

  | Tier | Source path | CSS custom property | Why |
  | --- | --- | --- | --- |
  | Primitive | `a.b.c` | `--primitive-a-b-c` | Kept out of Tailwind's theme namespaces (`--radius-sm`, `--breakpoint-md` are Tailwind's own keys) and greppable: nothing outside `tokens.css` may contain `--primitive-` |
  | Semantic colour | `color.<role>` | `--<role>` | shadcn/ui's names, which the kit files use: `color.muted-foreground` → `--muted-foreground`, `color.focus.forced` → `--focus-forced` |
  | Semantic radius base | `radius.base` | `--radius` | shadcn/ui's name. The spec calls this token `radius`; the format does not let `radius` be a token and a group at once |
  | Any other semantic | `a.b.c` | `--a-b-c` | `border.width.focus` → `--border-width-focus`, `radius.step.md` → `--radius-step-md` |
  | Breakpoint (primitive) | `breakpoint.<name>` | `--breakpoint-<name>` inside `@theme`, as a literal | A media or container query cannot read a custom property; this is the one primitive consumed directly, by Tailwind's `md:` / `lg:` variants and by `breakpoints.ts` |

- **From custom property to utility:** `src/index.css` is shadcn/ui's stock
  theme entry (D-43). It maps every semantic property to a Tailwind theme key
  in `@theme inline` (`--color-<role>: var(--<role>)`, `--radius-<step>:
  var(--radius-step-<step>)`, `--font-sans: var(--font-family-sans)`) and imports Geist. The target
  utilities `min-h-target`, `min-w-target`, `size-target` and their token
  `size.target.min` were withdrawn by D-43 and are removed: they build no rule. Tailwind's own palette,
  opacity modifiers and shadow scale are **left in place** — the kit files
  use them (`bg-black/10`, `shadow-md`, `ring-foreground/10`). That file
  holds no value of its own. It also holds the one class of ours that is a
  look, `surface-frosted` (D-47, § Frosted surface).

## Modes

- Required modes are listed in `FOUNDATIONS.md`. Each semantic token that
  varies has a value in **every** mode; the build fails on a gap.
- **Dark is designed, not inverted:** raised surfaces get lighter rather than
  casting stronger shadows; saturated colours are toned down on dark
  surfaces; contrast is re-measured against the dark surface.
- Components are theme-blind. If a component needs to know the mode, a
  semantic token is missing.
- Mode switching (web): the `.dark` class on `<html>` re-points the semantic
  properties (`tokens.css`), and `color-scheme` is set beside it so native
  controls match. It follows the system preference; the in-app toggle
  overrides it and is remembered in `localStorage` `pa.theme` (`system` ·
  `light` · `dark`, D-19). An inline script in `index.html` applies both
  before first paint, so there is no flash of the wrong theme on load.
  **D-72: the interface is held light** — `forcedTheme` in
  `src/theme/theme-context.ts` and `forced` in that inline script are
  `light`, so neither the system nor a stored choice turns it dark, and no
  screen offers the choice. Every dark value stays and every mode is still
  built and tested; `null` in both places brings D-19 back.
- **Brand palettes (D-66)** are a second axis on the semantic tier, beside
  light and dark: § Brand palettes.

## Placeholder theme (task 1)

**Superseded by D-43 (2026-11-26).** The grey placeholder theme is withdrawn:
the token source now holds shadcn/ui's stock `neutral` theme, and the reset of
Tailwind's palette and shadow scale is gone. What follows in this section
describes the source as it is now; the placeholder's own values are in the
history of this file.

| Tier | Tokens | Notes |
| --- | --- | --- |
| ~~Primitive~~ | ~~`color.neutral.0 … 950`~~ | shadcn/ui's neutral ramp, OKLCH, chroma 0 — **replaced by `color.warm` (D-50)**; its values are the Stock column of § Changed from stock |
| Primitive | `color.warm.0 … 950` — twelve steps | The warm ramp (D-50): the neutral ramp's lightness with chroma 0.004–0.016 toward amber; every role that was a neutral step points here (§ Changed from stock) |
| Primitive | `color.white-alpha.10`, `.15` | White at 10% and 15%: the stock dark theme's borders |
| Primitive | `color.warm-alpha.0-85` · `color.warm-alpha.900-85` (D-75; were `.0-70` · `.900-70`, D-50, and before them `white-alpha.70` · `neutral-900-alpha.70`) · `color.black-alpha.10`, `.40` · `blur.sm` (8px), `blur.xl` (24px; D-75, was `blur.md`, 12px) | The frosted surface (D-47, § Frosted surface). The blur steps are named after Tailwind's blur scale; fixed unit by the allowlist (`RESPONSIVE.md` § Unit policy) |
| Primitive | `color.red.400`, `.600` · `color.blue.700` | The stock theme's `destructive` (dark, light) and its dark `sidebar-primary`; named after Tailwind's scales |
| Primitive | `color.system.highlight` | The CSS system colour `Highlight`, a string token |
| Primitive | `border.width.2` (2px) | A step of Tailwind's shipped border-width scale |
| Primitive | `radius.lg` (0.625rem) | shadcn/ui's stock base radius |
| Primitive | `breakpoint.md` (48rem) · `breakpoint.lg` (64rem) · `breakpoint.xl` (80rem, D-68) | Tailwind's shipped values. `xl` is where the shell keeps the sidebar open beside the docked chat (`src/shell/dock.ts`); it also feeds Tailwind's `xl:` variant, as before at the same value (`Dialog`'s `wide` cap) |
| Primitive | `font.stack.sans` | Geist Variable → PingFang SC → Microsoft YaHei → Noto Sans CJK SC → `sans-serif` (D-05, D-25). Geist is imported in `src/index.css` from the installed `@fontsource-variable/geist` |
| Semantic | shadcn/ui's 31 colour roles, light and dark | **The stock values**, pinned by `src/test/tokens.test.ts`; a role that differs is listed in § Changed from stock |
| Semantic | `color.focus.forced` → `color.system.highlight` | Focus outline under forced colours; one value, no mode |
| Semantic | `border.width.focus` → `border.width.2` | Width of the forced-colours focus outline |
| Semantic | `radius.base` → `radius.lg`, and `radius.step.sm … 4xl` | The steps are the base × 0.6 · 0.8 · 1 · 1.4 · 1.8 · 2.2 · 2.6 (`pa.scale`) — shadcn/ui's own formula |
| Semantic | `font.family.sans` → `font.stack.sans` | All text, both locales |
| Semantic | `color.surface-frosted`, `color.surface-frosted-shadow` (light and dark) · `surface.frosted.blur`, `surface.frosted.shadow.blur` | The frosted surface (D-47): ours, not shadcn/ui's — § Frosted surface |
| Semantic | `color.canvas` → `color.warm.100` (light) · `color.warm.950` (dark) | The app's backdrop (D-50): the floating sidebar and the cards stand on it; a step darker than `card` in light, the page colour in dark (raised surfaces get lighter). Ours, not shadcn/ui's. Used once, by `SidebarProvider` (`bg-canvas`) |
| Semantic | `color.today` → `color.yellow.50` (light) · `color.yellow.950` (dark) | Today's row in `block.schedule` (D-65, owner: “今天的一行整体加一个淡黄色的底色”): a pale yellow behind every cell of the row, a deep one in dark. Never the only sign — the date says 今天. Ours, not shadcn/ui's. Primitive `color.yellow.50`, `.950` added for it. Used once, by `ScheduleBlock` (`bg-today`). Under a brand palette it takes the palette's pale colour instead (D-66 amended; § Brand palettes). The schedule's header row takes the existing `muted` role (a subdued ground, its purpose), not a new one |
| Primitive | `color.festive.amber-400` · `.emerald-400` · `.sky-400` · `.pink-400` · `.violet-500` | Bright hues for a celebration's confetti only (D-63; owner: “更鲜艳有节日感”) — Tailwind's stock values, named by its scales. Added on the owner's word (`HITL.md` § Always ask: a new hue) |
| Semantic | `color.celebration-1` … `-6` → `red.400` · `festive.amber-400` · `.emerald-400` · `.sky-400` · `.pink-400` · `.violet-500` (both modes) | The confetti of a celebration (D-63, `celebrate` in `components/feedback.md`): read from the custom properties and drawn on a canvas. Ours, not shadcn/ui's. Used nowhere else |
| Primitive | `color.peach.50`, `.950` · `color.lilac.50`, `.950` (D-54) | The two ends of the onboarding backdrop gradient, light and dark (§ Backdrop) |
| Semantic | `color.backdrop-from`, `color.backdrop-via`, `color.backdrop-to` (light and dark) | The onboarding backdrop (D-54): ours, not shadcn/ui's — § Backdrop |
| Primitive | `duration.120` · `.300` · `.500` · `.1000` · `.1200` (ms) | Lengths of time, `$type: duration`, `{ value, unit: "ms" }`; named by their value. Added by package K1 (D-45) — the first motion values of our own; `.1000` added for `motion.build.step` (D-63) |
| Semantic | `motion.simulated.delay` → `duration.120` | How long a faked read and a faked run take (`SIMULATED_DELAY` in `src/runtime/store.ts`) |
| Semantic | `motion.reply.beat` → `duration.500` · `motion.reply.write` → `duration.1200` · `motion.reply.settle` → `duration.300` | The replay of an AI reply (`components/chat.md` § The replay of a reply): the thinking state and each step · a text being written out · the pause before each thing the text carries. Read by the runtime, `ChatMessageList` and the onboarding interview from `motion.ts`; no mode |
| Semantic | `motion.build.step` → `duration.1000` | Each step of the AI building a workflow version on the canvas once she approves it (D-63, `components/workflow.md`): the editor (`src/screens/workflow/WorkflowEditor.tsx`) plays the version's steps this far apart, about three seconds for three steps. Read from `motion.ts`; no mode. Not `motion.reply.beat`: a version drawn piece by piece needs longer than a reply's step to be followed |
| Semantic | `motion.paw.step` → `duration.300` · `motion.paw.cycle` → `duration.1200` | `PawLoader`'s walk (D-67): each print appears `step` after the one before · one walk, the prints shown and faded, then again. Read by the class `paw-walk` in `src/index.css`; no mode; under reduced motion the prints stand still |
| Semantic | `motion.celebration.burst` → `duration.1200` · `motion.celebration.stagger` → `duration.500` | A celebration (D-63, `celebrate`): how long one burst of confetti lives (it fades over its last third) · how long after the first the second burst starts — about 1.7 s in all. Read from `motion.ts`; no mode; under reduced motion nothing plays |

**Not generated from `tokens/`:** Tailwind's shipped spacing, type,
line-height, font-weight, shadow, blur (but for the frosted surface's two
steps), opacity, z-index and motion scales
and its colour palette are used through stock utilities as shipped (D-05,
D-43) — a transition or an animation in a class is still Tailwind's or the
kit's; the `motion.*` tokens above time what our own code waits for. The breakpoints `sm` and `2xl` are Tailwind's shipped ones and
are not for our code: only `md`, `lg` and `xl` (D-68) are tokens (`RESPONSIVE.md` §
Breakpoints).

## Changing a colour

The owner changes a few specific colours and nothing else (D-43). One place:

1. **Where:** `tokens/semantic/color.json` (light) and
   `tokens/semantic/color.dark.json` (dark) — one line per shadcn/ui role
   (`primary`, `accent`, `destructive`, …), each pointing at a value in
   `tokens/primitive/color.json`. Add the new value there (OKLCH), point the
   role at it.
2. **Build:** `npm run tokens:build` — rewrites
   `src/tokens/generated/tokens.css`; never edit that file or `src/index.css`.
3. **Record:** add the role to § Changed from stock and run `npm test`.

## Frosted surface

Surfaces of ours that float or stick over scrolling content are frosted
(D-47, which amends D-43 for this one look): a translucent background, a
backdrop blur, a small shadow. **One set of tokens, one class** — to change
the look, change a value here and run `npm run tokens:build`; no component
holds any of it.

| Token (semantic) | Light → primitive | Dark → primitive | CSS | What it is |
| --- | --- | --- | --- | --- |
| `color.surface-frosted` | `color.warm-alpha.0-85` | `color.warm-alpha.900-85` | `--surface-frosted` | The surface's background. Dark is the stock raised surface (`card`, `popover`) let through, not the page colour: raised surfaces get lighter |
| `color.surface-frosted-shadow` | `color.black-alpha.10` | `color.black-alpha.40` | `--surface-frosted-shadow` | Colour of the small shadow |
| `surface.frosted.blur` | `blur.xl` (24px) | — (no mode) | `--surface-frosted-blur` | Radius of the backdrop blur |
| `surface.frosted.shadow.blur` | `blur.sm` (8px) | — (no mode) | `--surface-frosted-shadow-blur` | Blur radius of the shadow; it has no offset, so it reads the same under the top bar and above the bottom one |

- **How dense (D-75):** 85 % with a 24 px blur, so text beneath the surface
  is a soft patch of colour, never legible (owner: "浮窗和弹窗的模糊有点不够多，或者透明度有点太低，所以阅读有点影响";
  D-47's first values, 70 % and 12 px, let it show through). Every palette
  carries its own step at that opacity (§ Brand palettes), so a change of
  opacity is a change of the 18 aliases — stock light and dark, and both
  modes of each of the eight palettes — and of their primitives; a test
  pins them all at one value. More see-through = a lower step (add the
  primitives, re-point the aliases, delete the old steps); more or less blur
  = point `surface.frosted.blur` at another step of Tailwind's blur scale —
  only `blur.sm` and `blur.xl` exist, so add the step to
  `tokens/primitive/dimension.json` first and delete the one left unused.
- **The dialog scrim is the kit's** (`bg-black/10`, `backdrop-blur-xs`, in
  `src/components/ui/`, D-06) and is not a token: what keeps the page's text
  out of a dialog's is the dialog's own frosted surface (D-75 checked it).
- **The class:** `surface-frosted` in `src/index.css`, the only reader of the
  four tokens (`src/test/tokens.test.ts` pins that). It is **unlayered**, so
  it replaces a kit surface's own `bg-popover` and `shadow-*` from our wrapper
  without the kit file being edited; a ring the kit draws on the same element
  stays. Write it beside the surface's stock background (`bg-background` on
  our bars, the kit's own on an overlay) — that background is the fallback.
- **Fallbacks, in the class:** no `backdrop-filter` support,
  `prefers-reduced-transparency: reduce`, `forced-colors: active` → the stock
  opaque background, no blur.
- **No foreground token:** text on a frosted surface is the role the surface
  already carries (`foreground` on the bars, `popover-foreground` on an
  overlay). Contrast over it is not measured (D-43).
- **Where it is used** (the admission test's "two real places"): through
  `shellPanelClass` (`src/shell/panel.ts`) the shell's header, its chat bar
  row and the docked chat (D-68), 返回上一步 and 重新体验 at the header's end
  (D-71, D-74), onboarding's top bar and composer (D-54); directly, the ⋯
  button and 返回上一步 at onboarding's bottom end corner; through our
  wrappers (`overlaySurface`), `DropdownMenu`, `Select`'s list, `Dialog`
  (default and roomy), `AlertDialog`, `Sheet`. Not the wide `Dialog` (功能设置): it is solid, the
  kit's opaque `bg-popover` (D-52). The two colours are mapped to Tailwind keys
  (`--color-surface-frosted…`) only because every colour role is; do not
  write `bg-surface-frosted` — use the class.

## Backdrop

The onboarding page stands on a light gradient (D-54) — dark in dark mode.
The grain it first had was removed on the owner's word ("去掉背景的颗粒效果"). **One set of tokens, one class**, as for the frosted surface: to
change the look, change a value here and run `npm run tokens:build`.

| Token (semantic) | Light → primitive | Dark → primitive | CSS | What it is |
| --- | --- | --- | --- | --- |
| `color.backdrop-from` | `color.peach.50` | `color.peach.950` | `--backdrop-from` | The gradient at the top start corner |
| `color.backdrop-via` | `color.warm.50` | `color.warm.950` | `--backdrop-via` | The middle |
| `color.backdrop-to` | `color.lilac.50` | `color.lilac.950` | `--backdrop-to` | The bottom end corner |

- **Other colours:** point the three roles at other primitives, in both mode
  files.
- **The class:** `surface-backdrop` in `src/index.css`, the only reader of the
  three tokens (`src/test/tokens.test.ts` pins that). Put it on the element
  that scrolls, beside `bg-background` — the fallback — so the backdrop stays
  put while the page moves over it. Under `prefers-reduced-transparency:
  reduce` and `forced-colors: active` it is the plain stock background.
- **Text never sits on it directly** in a way that matters for reading: the
  steps' own surfaces (the module rows, the connector rows) and the frosted
  bars carry it, and the conversation's plain lines sit on the lightest part.
  Contrast is not measured (D-43).
- **Where it is used** (the admission test's "two real places"): the five
  onboarding steps — `onboarding.welcome`, `.brand` (D-66), `.profession`,
  `.modules`, `.accounts` — through their one layout. The colours are mapped to Tailwind keys only because every
  colour role is; use the class.

## Brand palettes

Her shop's colour (D-66, owner: "店铺颜色可以红橙黄绿青蓝紫粉都支持，让用户选一种，提供的颜色饱和度不要太高";
brightened 2026-11-29, owner: "现在我觉得自定义颜色都太深太暗淡了，做更浅饱和度更高的颜色"):
picked on the onboarding brand step, it re-themes the whole app. **Amends D-43**
for this one thing: the components stay stock, and only the values behind a
few roles change.

- **Primitives:** eight light, lively ramps, `color.bright-red`, `-orange`,
  `-yellow`, `-green`, `-cyan`, `-blue`, `-purple` and `-pink` (hues 22 · 55 ·
  92→65 · 150 · 205 · 245 · 300 · 355), steps 100 · 300 · 400 · 500 · 600 ·
  700 · 800 · 900 at lightness 0.945 · 0.885 · 0.82 · 0.75 · 0.68 · 0.59 ·
  0.46 · 0.32. Chroma aims at 0.05 · 0.10 · 0.15 · 0.17 · 0.18 · 0.17 · 0.13 ·
  0.10 and is capped at 96 % of the sRGB edge for the hue, so red, blue and
  cyan run a little softer at the light end than green and pink. **Yellow** is
  its own ramp: lighter (its 400 is 0.86) and turning to amber as it darkens
  (hue 92 at the top, 65 at the bottom), because a yellow at 0.75 reads as
  mustard and a dark yellow as olive.
  `src/test/tokens.test.ts` keeps every palette's primary light (lightness at
  least 0.7) and lively (chroma at least 0.12), with dark text on it. Each
  bright ramp also has a quiet darkest step, 950 (lightness 0.26, chroma
  0.045), for today's row in dark.
- **Tinted neutrals** (owner, 2026-11-29: "底色偏黄也要根据颜色改偏向什么颜色，不要只改显眼的按钮"):
  eight ramps `color.tint-<hue>`, at the same hues, that take the place of the
  warm (yellowish) neutrals under a palette. Steps 0 · 50 · 100 · 200 · 400 ·
  500 · 800 · 900 · 950 have color.warm's lightness step for step and a faint
  chroma at the palette's hue (0.006 at 0 up to 0.03 at 400–500, capped at
  90 % of the sRGB edge — so near white red, blue and purple are almost
  neutral, and the tint shows in the sidebar, the canvas and the muted
  grounds). Steps 0-85, 900-85 (D-75; were 0-70, 900-70), 0-06 and 900-05 are 0 and 900 at that
  opacity, as `color.warm-alpha` has them, for the frosted bars and the paw
  texture.
- **A palette** is a pair of files on the semantic tier,
  `tokens/semantic/brand/<name>.json` (light) and `<name>.dark.json`. Every
  palette re-points the same 37 roles, in this order, and nothing else (the
  build fails otherwise): the 13 colour roles — `primary`,
  `primary-foreground`, `ring`, `chart-1`…`chart-5`, `sidebar-primary`,
  `sidebar-primary-foreground`, `sidebar-accent`, `sidebar-accent-foreground`,
  `sidebar-ring` — then the 24 ground roles — `background`, `foreground`,
  `card`, `card-foreground`, `popover`, `popover-foreground`, `secondary`,
  `secondary-foreground`, `muted`, `muted-foreground`, `accent`,
  `accent-foreground`, `border`, `input`, `sidebar`, `sidebar-foreground`,
  `sidebar-border`, `canvas`, `backdrop-from`, `backdrop-via`, `backdrop-to`,
  `texture-paws`, `surface-frosted`, `today`. No palette role points at
  `color.warm` except the dark text on the primary (a test checks it).
  - **Both modes:** primary and sidebar primary 500 (yellow 400), with dark
    text (`color.warm.950`) — the fills are light, so white text would fade;
    ring and sidebar ring 600 (yellow 700), so the focus ring shows on the
    page, on white cards and on the dark surfaces; charts 300 to 700. The
    primary is the same colour in light and dark, so the swatch she picked is
    the colour she gets in either mode.
  - **Light:** sidebar accent 100 with text 800. The grounds take the tint
    step the base theme takes from warm (background, cards and popovers 0,
    text 950, secondary · muted · accent · canvas 100, border and input 200,
    sidebar 50, muted text 500); the onboarding backdrop runs tint 50 →
    tint 0 → tint 100 (lightened 2026-11-29, owner: "改颜色之后背景的颜色还是有点重，再轻一点";
    it ran tint 100 → tint 50 → bright 100); the frosted bars are tint 0-85, the paws tint
    900-05. Today's row is bright 100 — the palette's own pale colour in place
    of D-65's pale yellow (still yellow under 黄 and 默认).
  - **Dark:** sidebar accent 900 with text 100. Grounds: background and
    canvas tint 950, cards, popovers and sidebar 900, secondary · muted ·
    accent 800, text 50, muted text 400; borders and inputs keep the base's
    white at 10 % and 15 %; backdrop tint 900 → 950 → 900; frosted bars tint
    900-85, paws tint 0-06; today's row bright 950.
- **CSS:** the build emits, after `.dark`, `[data-brand="<name>"] { … }` and
  `.dark[data-brand="<name>"], .dark [data-brand="<name>"] { … }` for each
  palette, plus `stock`, which puts back the base values of the 37 roles.
  On `<html>` the attribute re-themes the app; on any element it re-themes
  that element and what is inside it, so a swatch or a preview can show a
  palette the app is not wearing. `src/tokens/generated/brands.ts` lists the
  palettes (`brandPalettes`, `stock` first).
- **At runtime:** the choice is session state (`brand.palette`, action
  `setBrand`, kept in `localStorage` `pa.brand`; `stock` keeps nothing).
  `useBrandPalette` (`src/app/`) sets `data-brand` on `<html>`, and `index.html`
  sets it before first paint. Clearing the site's data clears it (重新开始, which also did, is gone — D-71).
- **To add a palette:** a ramp in `primitive/color.json`, the two files under
  `semantic/brand/`, its name in `BRANDS` (`scripts/build-tokens.mjs`), its
  label in `onboarding` `brand.palette.<name>`, then `npm run tokens:build`.
- Brand roles are not listed in § Changed from stock: they leave the base
  theme as it is.

## Paw texture

A very faint paw-print texture behind every empty state of ours (D-67, owner: "按方案做"). **One set of
tokens, one class**, as for the backdrop.

| Token | Light → primitive | Dark → primitive | CSS | What it is |
| --- | --- | --- | --- | --- |
| `color.texture-paws` (semantic) | `color.warm-alpha.900-05` | `color.warm-alpha.0-06` | `--texture-paws` | The prints' colour: warm near-black at 5 % on light, warm white at 6 % on dark — barely there |
| `surface.paws.tile` (semantic, string) | `texture.paw.tile` | — (no mode) | `--surface-paws-tile` | The tile: two paw prints on a 72-unit SVG, as a CSS `url()`, used as a mask — only its shape counts |

- **The class:** `surface-paws` in `src/index.css`, the only reader of the two tokens
  (`src/test/tokens.test.ts` pins that). It draws the colour through the tile, repeated every
  `calc(var(--spacing) * 18)` (a step of the spacing scale), on a `::before` under the element's content.
  On every `Empty` we render and on `block.empty`.
- **Fainter or stronger:** point `color.texture-paws` at another alpha step (a new primitive — owner).
  **Off everywhere:** empty the `surface-paws` rules in `src/index.css`. Under
  `prefers-reduced-transparency: reduce` and `forced-colors: active` it is not drawn.
- **Not on the page background:** the onboarding page's grain was removed (D-54); the owner asked for the
  texture behind empty states only.

## Changed from stock

Colour roles whose value differs from shadcn/ui's stock `neutral` theme, in
either mode. `src/test/tokens.test.ts` compares every role with the stock
value and fails when a changed role is missing here or a listed one is stock
again.

Roles of ours that shadcn/ui does not have are not rows here — they have no
stock value: the frosted surface (§ Frosted surface, D-47), `color.canvas`
(D-50), the onboarding backdrop's `color.backdrop-from`, `-via`, `-to`
(§ Backdrop, D-54), `color.today` (D-65) and `color.texture-paws` (§ Paw texture,
D-67). No stock role changed with D-54, D-65 or D-67.

**D-50 — warm whites and greys** (owner: “让界面的白/灰都偏暖”). Every role
that pointed at a step of the stock `neutral` ramp now points at the step of
the same name in `color.warm` — the same lightness, a little chroma toward
amber. The reds and the dark `sidebar-primary` blue are untouched; the dark
mode's white-alpha borders are untouched (they take the warmth of what they
lie on). The stock `neutral` ramp left the primitives with it (a primitive no
role uses fails the tiers test); its values are the "Stock" column below and
`STOCK` in `src/test/tokens.test.ts` — to go back, add it again and point
these roles at it.

| Role | Stock (light · dark) | Now (light · dark) | Decision |
| --- | --- | --- | --- |
| `color.background` | `neutral.0` · `neutral.950` | `warm.0` · `warm.950` | D-50 |
| `color.foreground` | `neutral.950` · `neutral.50` | `warm.950` · `warm.50` | D-50 |
| `color.card` | `neutral.0` · `neutral.900` | `warm.0` · `warm.900` | D-50 |
| `color.card-foreground` | `neutral.950` · `neutral.50` | `warm.950` · `warm.50` | D-50 |
| `color.popover` | `neutral.0` · `neutral.900` | `warm.0` · `warm.900` | D-50 |
| `color.popover-foreground` | `neutral.950` · `neutral.50` | `warm.950` · `warm.50` | D-50 |
| `color.primary` | `neutral.900` · `neutral.200` | `warm.900` · `warm.200` | D-50 |
| `color.primary-foreground` | `neutral.50` · `neutral.900` | `warm.50` · `warm.900` | D-50 |
| `color.secondary` | `neutral.100` · `neutral.800` | `warm.100` · `warm.800` | D-50 |
| `color.secondary-foreground` | `neutral.900` · `neutral.50` | `warm.900` · `warm.50` | D-50 |
| `color.muted` | `neutral.100` · `neutral.800` | `warm.100` · `warm.800` | D-50 |
| `color.muted-foreground` | `neutral.500` · `neutral.400` | `warm.500` · `warm.400` | D-50 |
| `color.accent` | `neutral.100` · `neutral.800` | `warm.100` · `warm.800` | D-50 |
| `color.accent-foreground` | `neutral.900` · `neutral.50` | `warm.900` · `warm.50` | D-50 |
| `color.border` | `neutral.200` · `white-alpha.10` | `warm.200` · `white-alpha.10` | D-50 |
| `color.input` | `neutral.200` · `white-alpha.15` | `warm.200` · `white-alpha.15` | D-50 |
| `color.ring` | `neutral.400` · `neutral.500` | `warm.400` · `warm.500` | D-50 |
| `color.chart-1` | `neutral.300` · `neutral.300` | `warm.300` · `warm.300` | D-50 |
| `color.chart-2` | `neutral.500` · `neutral.500` | `warm.500` · `warm.500` | D-50 |
| `color.chart-3` | `neutral.600` · `neutral.600` | `warm.600` · `warm.600` | D-50 |
| `color.chart-4` | `neutral.700` · `neutral.700` | `warm.700` · `warm.700` | D-50 |
| `color.chart-5` | `neutral.800` · `neutral.800` | `warm.800` · `warm.800` | D-50 |
| `color.sidebar` | `neutral.50` · `neutral.900` | `warm.50` · `warm.900` | D-50 |
| `color.sidebar-foreground` | `neutral.950` · `neutral.50` | `warm.950` · `warm.50` | D-50 |
| `color.sidebar-primary` | `neutral.900` · `blue.700` | `warm.900` · `blue.700` | D-50 |
| `color.sidebar-primary-foreground` | `neutral.50` · `neutral.50` | `warm.50` · `warm.50` | D-50 |
| `color.sidebar-accent` | `neutral.100` · `neutral.800` | `warm.100` · `warm.800` | D-50 |
| `color.sidebar-accent-foreground` | `neutral.900` · `neutral.50` | `warm.900` · `warm.50` | D-50 |
| `color.sidebar-border` | `neutral.200` · `white-alpha.10` | `warm.200` · `white-alpha.10` | D-50 |
| `color.sidebar-ring` | `neutral.400` · `neutral.500` | `warm.400` · `warm.500` | D-50 |

## Naming

- Lower-case, dot-separated path: `category.role.variant.state`
- Purpose, never appearance, on the semantic tier: `color.text.danger`, not `color.red`
- Every surface has its foreground: `color.bg.accent` ↔ `color.text.on-accent`
- Scale steps: `xs sm md lg xl` on the semantic tier; numbers on the primitive tier
- States as the last segment: `.hover`, `.pressed`, `.disabled`
- No abbreviations beyond `bg`, `sm/md/lg`; no component names on the semantic tier

## Contrast pairs

**Withdrawn by D-43 (2026-11-26).** The owner removed the contrast
requirement (“去掉点击目标和对比度的要求”): the prototype ships on shadcn/ui's
stock colours as they are. There is no table of allowed pairings, no test
recomputes a ratio (`src/test/contrast.test.ts` and `src/test/color.ts` are
deleted, the focus ring's ratio is no longer pinned), and the matrix runs
`axe` without its `color-contrast` rule. A reference elsewhere to "§ Contrast
pairs" binds nothing in this project.

## Pitfalls

- **A blended grain disappears on a light background.** `soft-light` and
  `overlay` leave a colour near white almost untouched, so a grey noise tile
  blended that way shows on a dark backdrop and not on a light one. If a
  grain comes back (D-54 had one at first), draw it with the normal blend, as
  grey specks whose opacity follows the noise.
- **A primitive named like a Tailwind theme key collides with it.** Tailwind
  emits `--radius-sm`, `--breakpoint-md` and the rest of its theme as custom
  properties of the same names; a primitive `radius.sm` written to CSS as
  `--radius-sm` would silently replace the utility's value. Primitives are
  therefore emitted as `--primitive-*`, and semantic steps that feed a
  Tailwind key get a name of their own (`--radius-step-sm`) that
  `src/index.css` maps onto the key.
- **A translucent role has no contrast ratio of its own.** The stock dark
  `border` and `input` are white at 10–15%: measure them composited over the
  surface they sit on (`resolveRawColor` and `compositeOver` in `src/test/`),
  never as the bare colour.
- **Do not bring the palette reset back.** `--color-*: initial` in
  `src/index.css` silently removes `black`, `white` and every shadow the kit
  files use — the scrim behind a dialog disappears with no error (withdrawn by
  D-43; `src/test/css-build.test.ts` fails if it returns).
- **Tailwind scans every file it is pointed at.** `src/index.css` limits the
  scan to `src/` (`source(".")`); without it, class-like strings in `docs/`
  (`p-[13px]`, `text-[#333]`) become rules with raw values in the built CSS.
- **Style Dictionary reports two tokens with one CSS name as a "collision"
  warning**; the build turns warnings into errors. Read it as: two source
  paths map to the same custom property.
- **A class of ours cannot outrank a kit utility from inside the utilities
  layer.** Tailwind sorts a many-property utility before the single-property
  ones, so an `@utility` that sets a background loses to the kit's
  `bg-popover` on the same element. `surface-frosted` is therefore written
  unlayered, and hands the property back with `revert-layer` in its
  fallbacks.
- **A library's own stylesheet can outrank an unlayered class.** Sonner styles
  a toast with attribute selectors of higher specificity than one class: the
  toast does not take `surface-frosted` and stays stock (D-47).
