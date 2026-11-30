// Every dog's portrait (D-50), in one place (D-65 amended 2026-11-29): the
// illustrations in `src/assets/pets/`, one file per dog id. Every place that
// shows a dog's picture — 顾客与宠物's list and file, 预约's week, 预约确认's
// rows — takes it from `petAvatar`, so a dog looks the same everywhere.
//
// They are part of the bundle (not `public/`), so a dog's portrait cannot go
// missing on a server that does not serve that folder, and the app fetches
// them all once at start (`preloadPetPortraits`): the kit's `Avatar` shows
// its paw only until an image has loaded, and an image the page has loaded
// before is drawn on the first paint — so no page shows the paw in place of a
// portrait while it fetches.

const files = import.meta.glob<string>('../../assets/pets/*.svg', { eager: true, query: '?url', import: 'default' })

const portraits = new Map(
  Object.entries(files).map(([file, url]) => [file.slice(file.lastIndexOf('/') + 1).replace(/\.svg$/, ''), url]),
)

/**
 * A dog's portrait — the URL its `Avatar` loads. A dog without one gets an
 * empty source, and the kit's `Avatar` shows its paw at once.
 */
export function petAvatar(dogId: string): string {
  return portraits.get(dogId) ?? ''
}

/** The dogs that have a portrait. */
export const petsWithPortraits = (): string[] => [...portraits.keys()]

// Held so the browser keeps loading them; never read.
const preloaded: HTMLImageElement[] = []

/** Fetches every portrait once, at start, so no page waits for one. */
export function preloadPetPortraits(): void {
  if (typeof window === 'undefined' || preloaded.length > 0) return
  for (const url of portraits.values()) {
    const image = new window.Image()
    image.decoding = 'async'
    image.src = url
    preloaded.push(image)
  }
}
