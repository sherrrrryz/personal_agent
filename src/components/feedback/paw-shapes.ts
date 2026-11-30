// The paw print and the bone of the pet-shop motifs (D-67), as SVG path data on a 24-unit grid — the
// shapes of lucide's `PawPrint` and `Bone` icons (lucide-react 1.81, ISC licence), drawn filled. Geometry,
// not visual values: what they are drawn at comes from the caller (the spacing scale, or the icon's size).
// The texture tile in tokens/primitive/texture.json holds the same paw print.

/** The grid the paths are drawn on. */
export const shapeGrid = 24

/** A paw print: three toes and a pad. */
export const pawPath =
  'M11 2a2 2 0 1 0 0 4a2 2 0 1 0 0-4Z' +
  'M18 6a2 2 0 1 0 0 4a2 2 0 1 0 0-4Z' +
  'M20 14a2 2 0 1 0 0 4a2 2 0 1 0 0-4Z' +
  'M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z'

/** A bone, lying corner to corner. */
export const bonePath =
  'M17 10c.7-.7 1.69 0 2.5 0a2.5 2.5 0 1 0 0-5 .5.5 0 0 1-.5-.5 2.5 2.5 0 1 0-5 0c0 .81.7 1.8 0 2.5l-7 7c-.7.7-1.69 0-2.5 0a2.5 2.5 0 0 0 0 5c.28 0 .5.22.5.5a2.5 2.5 0 1 0 5 0c0-.81-.7-1.8 0-2.5Z'
