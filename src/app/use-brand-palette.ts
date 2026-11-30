import { useLayoutEffect } from 'react'

import { useRuntimeState } from '@/runtime'

/**
 * The shop's colour on the whole app (D-66): the palette she picked in
 * onboarding's brand step goes on `<html>` as `data-brand`, where the token
 * build's brand blocks re-point the primary family, the ring, the charts and
 * the sidebar's accent (`src/tokens/generated/tokens.css`). `stock` takes the
 * attribute away. The inline script in `index.html` sets it from `pa.brand`
 * before first paint; this keeps it in step after load.
 */
export function useBrandPalette() {
  const palette = useRuntimeState((state) => state.brand.palette)
  useLayoutEffect(() => {
    const root = document.documentElement
    if (palette === 'stock') root.removeAttribute('data-brand')
    else root.setAttribute('data-brand', palette)
  }, [palette])
}
