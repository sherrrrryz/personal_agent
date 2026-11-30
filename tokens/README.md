# tokens/ — the one token source

**To change a colour** (the only thing the owner changes, D-43): add the value to
`primitive/color.json`, point the role at it in `semantic/color.json` (light) and
`semantic/color.dark.json` (dark), run `npm run tokens:build`, list the role in
`docs/design/TOKENS.md` § Changed from stock.

**To change the frosted look** (the bars and overlays that float over the
page, D-47): the four `surface-frosted` tokens — `docs/design/TOKENS.md`
§ Frosted surface.

**To change or add a shop colour** (the brand palettes the user picks in
onboarding, D-66): `tokens/semantic/brand/<name>.json` and `<name>.dark.json`
re-point the 37 brand roles at a `color.bright-<hue>` ramp and a `color.tint-<hue>` ramp —
`docs/design/TOKENS.md` § Brand palettes.

**To change the onboarding backdrop** (the light gradient, D-54): the
three `color.backdrop-*` roles —
`docs/design/TOKENS.md` § Backdrop.

**To change or switch off the paw-print texture** behind empty states (D-67):
`color.texture-paws` and `surface.paws.tile` — `docs/design/TOKENS.md` § Paw texture.

Design tokens in the W3C DTCG JSON format (2025.10). Rules:
`docs/design/TOKENS.md`; admission of new values: `docs/design/GOVERNANCE.md`.

```text
tokens/
  primitive/   raw values, named for what they are; no alias, no mode
    color.json       color.warm.0 … 950 · color.peach.50, .950 · color.lilac.50, .950 (D-54) · color.yellow.50, .950 (D-65) · color.bright-red … bright-pink .100–.950 · color.tint-red … tint-pink .0–.950 (D-66) · color.white-alpha.10, .15 · color.warm-alpha.0-85, .900-85 (D-75; were .0-70, .900-70), .0-06, .900-05 (D-67) · color.black-alpha.10, .40 · color.red.400, .600 · color.blue.700 · color.system.highlight
    dimension.json   border.width.2 · blur.sm, .xl (D-75; was .md) · radius.lg · breakpoint.md, .lg
    font.json        font.stack.sans
    motion.json      duration.120, .300, .500, .1000, .1200 (ms)
    texture.json     texture.paw.tile (a CSS url(), string; D-67)
  semantic/    aliases of primitives, named for their purpose; never a raw value
    color.json       shadcn/ui's colour roles, light (default), stock values (D-43) · color.surface-frosted, color.surface-frosted-shadow (D-47) · color.canvas (D-50) · color.today (D-65) · color.backdrop-from, -via, -to (D-54) · color.texture-paws (D-67) · color.focus.forced
    color.dark.json  the same roles, dark — one entry for every role
    dimension.json   border.width.focus · surface.frosted.blur, surface.frosted.shadow.blur (D-47) · radius.base, radius.step.*
    font.json        font.family.sans
    motion.json      motion.simulated.delay · motion.reply.beat, .write, .settle · motion.celebration.* (D-63) · motion.build.step (D-63) · motion.paw.step, .cycle (D-67)
    texture.json     surface.paws.tile (D-67)
    brand/           the brand palettes (D-66): <name>.json (light) and <name>.dark.json, eight of them
```

- **The tier is the folder, the mode is the file.** A semantic token points
  at a primitive of the same `$type`; a token that varies by mode has an entry
  in `<type>.json` and in `<type>.dark.json`.
- **Build:** `npm run tokens:build` (`scripts/build-tokens.mjs`, Style
  Dictionary) writes `src/tokens/generated/tokens.css`,
  `src/tokens/generated/breakpoints.ts` and `src/tokens/generated/motion.ts`
  (the `motion.*` tokens in milliseconds, for timers). Never edit those by hand; commit them
  with the source change. The build fails on a broken tier rule or a missing
  mode, and `npm test` fails when the generated files are stale. (Contrast
  is not tested — the requirement is withdrawn by D-43.)
- **Adding a file:** list it in `SOURCES` in `scripts/build-tokens.mjs` — the
  order there is the order of the output.
- **Names in CSS:** `docs/design/TOKENS.md` § One source (primitives are
  `--primitive-*`; semantic colours carry shadcn/ui's names, e.g.
  `--muted-foreground`).

This folder and `src/tokens/generated/` are the only places where raw visual
values may appear (`design-values.config.json` § tokenPaths).
