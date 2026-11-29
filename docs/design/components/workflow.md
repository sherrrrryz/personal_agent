# Components — workflow

> Status: evergreen — the registry rows and the accessibility contract of
> the node canvas of the workflow editor. Contract every component meets, conventions and the
> index of families: `../COMPONENTS.md`.

<!--
HOW TO BUILD THIS FILE
- Skeleton written by package S1b of task 1; the rows are written by package
  C3 (`docs/specs/lofi-prototype-screens.md`, criteria B-09), in the same change
  that adds each component. One writer: nobody else edits this file.
- Admitted by the spec for this family: `WorkflowCanvas`, `WorkflowNode`, `WorkflowHandle`.
- A row here and the code must agree — `src/test/registry-parity.test.ts`
  fails otherwise (`../COMPONENTS.md` § Conventions, "One component, one row").
-->

Code: `src/components/workflow/`.

## Registry

One row per component. The Component cell is the component's name in
backticks and nothing else. Source: `kit` · `wrapped` · `new` · `dependency`;
Status: `lofi` · `styled` · `deprecated → <replacement>` (`../COMPONENTS.md`
§ Registry).

| Component | Source | Variants | Status | Notes |
| --- | --- | --- | --- | --- |
| `WorkflowCanvas` | `dependency` | `mode`: `view` · `diff` | `lofi` | `@xyflow/react` 13.0.3 (D-16): pan and zoom only — nodes are not draggable, connectable or deletable (D-10). Takes `nodes` **in flow order** (`flowOrder`) and `edges`; positions come from `rankLayout` over the sizes the library measured and one step of the spacing scale, never typed coordinates. `selectedId`, `revealId` (the `?node=` deep link: that node in the middle at full size), `onOpenNode`. Zoom is our three `Button`s (放大 · 缩小 · 适应画面, in a group marked `data-slot="workflow-canvas-zoom"`) and a press-and-drag on the bare canvas pans it, with the library's grab · grabbing cursor (owner, 2026-11-29: both must really work — `e2e/flows/support.ts` `panAndZoom`); the wheel scrolls the page. `mode: diff` (a comparison): `data-mode` on the root; a node with a `diff` ends its name with the change (条件：…，新); a connector with a `diff` is dashed (added) or dotted (changed) — classes `workflow-edge-added` / `-changed` in `flow.css` — and carries the change's word as its label. Loading and error are the editor's `DataState` around both views, not states of the canvas. **`building` (D-63):** the AI is building the version shown — the flow is dimmed (`opacity-50`), the view `aria-busy`, and a panel at its top (a polite `status`, the kit's `Trace` as a reply's steps are shown) lists the title and the steps so far, ticked once done, the current one running; a node may be a `placeholder` (a `Skeleton` where it will stand) or `fresh` (fades in, `motion-safe`). While a new node is measured the others keep their place, so the flow is not hidden between two layouts |
| `WorkflowNode` | `new` | `kind`: `trigger` · `source` · `step` · `condition` · `action` · `output` · `memory`; `selected`; `diff`: `added` · `changed` · `none` | `lofi` | The kit's `Card` (`size: sm`): kind icon + the kind in words, `label`, `lines` (what it holds), an action's `mode` as `BehaviourModeBadge` and 受上限限制 when `capped`, `links`, and the line 接到：… from `connectsTo`. As wide as its container; plain content — the canvas makes it focusable, 步骤列表 passes the opening button as `action`. `diff` (`added` · `changed`): a `ChangeMarker` (新 · 已更新) beside the kind and a border of its own style — dashed for added, dotted for changed — never colour alone; `data-diff` on the card |
| `WorkflowHandle` | `dependency` | `type`: `target` · `source` | `lofi` | The library's `Handle` as the library draws it, on the start (`target`) or end (`source`) edge of a node. Never connectable; only inside `WorkflowCanvas` |

## Accessibility contract

One row per component of the registry above; the reviewer tests against it
(`../ACCESSIBILITY.md` § Per-component contract). Min target is 44 × 44 CSS px
through `size.target.min` for anything interactive. **Withdrawn by D-43:** there is no
target-size and no contrast requirement; the "Min target" column binds nothing.

| Component | Role | Name comes from | Keyboard | Focus | Min target | Announces |
| --- | --- | --- | --- | --- | --- | --- |
| `WorkflowCanvas` | `region` named 工作流画布, holding the library's `application` (same name) and a `group` 画布缩放 of three buttons | The messages (`workflow` namespace) | Tab goes through the nodes in the order given, then the library's attribution link, then the three zoom buttons, then out — no trap; Enter or Space on a node calls `onOpenNode`; a key pressed on a link inside a node stays the link's. Connectors and connection points take no focus | The kit's ring on the focused node; a focused node outside the view is panned into it (the library's `autoPanOnNodeFocus`) | — (D-43) | Nothing by itself |
| `WorkflowNode` | On the canvas: the library's node wrapper, `group`, focusable; in 步骤列表: a list item holding the card and a button | Canvas: kind, label and — for an action — its mode (动作：设置预约时长，自主). The list's button: 查看和调整：<kind>：<label> | Canvas: Enter or Space opens the inspector. Links inside are ordinary links | The kit's ring; `selected` is a heavier ring plus the hidden word 已选中, and `aria-current` on the wrapper / list item | — (D-43) | Described by the library's hint (按回车或空格查看和调整这个步骤) and by its own line 接到：… — the only way connectors are read |
| `WorkflowHandle` | None — `aria-hidden` | — | Not focusable | — | — | Nothing |

## Building a version (D-63)

The owner: "新的流程画布生成需要一些加载动画来让过程更真实". When the version in force changes while the editor
is shown — she approved the AI's change from the chat bar beside 功能设置 — and the new version carries `steps`
(what the AI did to build it; `WorkflowVersion.steps`, from the draft), the editor (`WorkflowEditor.tsx`) plays
them on the canvas (`building`), one each `motion.build.step` (1 s): on the first the version before stays,
dimmed; on the middle ones the new version is drawn with the nodes it adds as grey blocks; on the last they are
drawn and fade in; then the panel goes and the view is no longer busy. Reduced motion: no fade, the steps still
come one at a time. A version reached by going back (the tour's 返回) or opened afresh is drawn at once. The
guided tour's tip on the new version waits for the view to stop being busy.

## Pitfalls

- **Something above the canvas can swallow its pan and zoom.** The library pans on a `mousedown` on its pane and
  zooms through our buttons' `click`; a listener that stops those events earlier — the guided tour's lock does, in
  the window's capture phase — leaves a canvas that looks alive and does nothing. The tour's steps on the window's
  canvas name it and its zoom group in their `open` (D-60 as amended, D-63); anything else that locks the page must do the same.
  `panAndZoom` in `e2e/flows/support.ts` drags and clicks with real pointer input, so it catches this.
- **The canvas needs a box with a block size.** The library fills its parent; `WorkflowCanvas` brings the box
  (`h-120`, capped at the window's height). Put it in a container with a width.
- **Text panned out of the box is cut off by design** — the one `data-matrix-allow="clip"` of this family sits on
  the canvas's view box. Text clipped *inside a node* is still a defect: check the cards, not the box.
- **Tests in jsdom** need what the library measures with: `installFlowDom(size)` from
  `src/components/workflow/test-support.ts` (a `ResizeObserver` that reports once, element sizes,
  `DOMMatrixReadOnly`). Without it every node stays `visibility: hidden` and no role query finds it.
- **The library's attribution link stays** (a small "React Flow" link in the corner of the canvas, one tab stop
  after the nodes): the library asks for a paid subscription before `hideAttribution` is used, and the project
  takes on no paid plan. Its text is the library's, in English.
- **A connector's label is unpainted by the library's base stylesheet** (black box, black text): `flow.css` sets
  the label's fill to the page's surface and text. Any new label needs nothing more.
- **The editor's comparison, history and read-only banner are slot files** (`src/screens/workflow/diff/slots.tsx`,
  `history/slots.tsx`, found by glob): the editor holds *what is shown* (`EditorShown`), the slots change it. A
  workflow with a pending change (`workflow.proposed`) opens on the comparison; `?history=open` opens the
  version-history sheet with the page.
- **The library's root is `role="application"`** and cannot be changed; give it the same name as the region.
- **A node's `aria-describedby`** is written by the library and replaced by ours through `domAttributes`; ours
  repeats the library's id (`react-flow__node-desc-<flow id>`) and adds the node's 接到 line.
