import { EllipsisIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/actions'
import { DropdownMenu, DropdownMenuRadioGroup, DropdownMenuRadioItem } from '@/components/navigation'
import { localeNames, locales, useLocale, useT, type Locale } from '@/i18n'

import { guideFree } from './guide-steps'

/**
 * The language during onboarding (D-54): a floating round button (⋯) at the
 * bottom end corner of the page, frosted like the bars (D-47), that opens a
 * menu of the languages, each in its own words and marked with its own
 * `lang`. The same choice as `LocaleSelect` in settings, bound to the same
 * provider. It held the appearance too until D-72 (always light).
 *
 * The menu is not modal (D-54 as amended 2026-11-29; owner:
 * "点击其他地方要能自动关掉fab弹窗，不要阻挡其他点击"): a press anywhere outside
 * it closes it, and that press still reaches what it landed on. The menu
 * listens for the press itself, on the window before the page: while the
 * guided tour runs, its lock stops presses off the tour's target before the
 * kit's own outside-press handling sees them, and the menu must close all the
 * same (what the lock stops stays stopped).
 */
export function AppearanceMenu() {
  const t = useT('onboarding')
  const nav = useT('navigation')
  const { locale, setLocale } = useLocale()
  const [open, setOpen] = useState(false)
  const corner = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function outside(event: PointerEvent) {
      const where = event.target instanceof Element ? event.target : null
      // The button toggles the menu itself; a press in the menu is a choice.
      if (where && (corner.current?.contains(where) || where.closest('[data-slot="dropdown-menu-content"]'))) return
      setOpen(false)
    }
    window.addEventListener('pointerdown', outside, { capture: true })
    return () => window.removeEventListener('pointerdown', outside, { capture: true })
  }, [open])

  return (
    // It stands in the layout's bottom end corner (`OnboardingLayout`); it stays usable during the tour (D-57).
    <div ref={corner} {...guideFree} className="surface-frosted pointer-events-auto rounded-full bg-background p-1 ring-1 ring-foreground/10">
      <DropdownMenu
        align="end"
        side="top"
        modal={false}
        open={open}
        onOpenChange={setOpen}
        trigger={
          <Button variant="ghost" size="icon" aria-label={t('menu.language')}>
            <EllipsisIcon aria-hidden="true" />
          </Button>
        }
      >
        <DropdownMenuRadioGroup<Locale> label={nav('locale.label')} value={locale} onValueChange={setLocale}>
          {locales.map((each) => (
            <DropdownMenuRadioItem key={each} value={each} lang={each}>
              {localeNames[each]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenu>
    </div>
  )
}
