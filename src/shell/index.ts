// The app shell (spec part 2 § Shell): single-use compositions, not registry
// components. `Shell` is the layout line of `src/app/RootLayout.tsx`.
export { useBesideWindow, useChatBarWindow } from './chat-bar-window'
export { modulePath } from './crumbs'
export { useShellDock } from './dock'
export { useShellHeaderSlot } from './header-slot'
export { useCameFrom } from './in-app-history'
export { moduleIconComponents } from './module-icons'
export { chromeOf } from './route'
export type { ShellChrome, ShellHandle } from './route'
export { Shell } from './Shell'
export type { ShellSlots } from './slots'
export { ShellTourContext, TourRunningContext, useShellTour, useTourRunning } from './tour'
export type { ShellTour } from './tour'
