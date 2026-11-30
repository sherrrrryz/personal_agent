import { CalendarDaysIcon, ImageUpIcon } from 'lucide-react'
import { useEffect } from 'react'
import { useNavigate } from 'react-router'

import { Button } from '@/components/actions'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/containers'
import { Badge, Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, Progress, ProgressLabel } from '@/components/feedback'
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@/components/data-display'
import { RadioGroup } from '@/components/inputs'
import { Grid, Inline, Page, Section, Stack } from '@/components/layout'
import { useT } from '@/i18n'
import { useActions, useRuntimeState } from '@/runtime'
import { brandPalettes, type BrandPalette } from '@/tokens/generated/brands'

import logo from '@/assets/brand/paws-logo-256.png'

import { useGuide } from './guide-steps'
import { onboardingPaths } from './paths'

/**
 * `onboarding.brand` — the brand step (D-66), a demo: her shop's logo and its
 * colour. 选择文件 opens no file dialog: it "uploads" the prepared PAWS logo
 * (the owner's). The colour is one of the token source's brand palettes
 * (`stock` and eight light, lively ones, `tokens/semantic/brand/`); picking one
 * re-themes the whole app at once (`data-brand` on `<html>`, set by
 * `useBrandPalette`) and is kept for the session. The preview beside them
 * shows the logo and a few things drawn in the colour: a primary button,
 * the sidebar's highlight, a progress bar and the chart colours.
 *
 * The colours are cards, the chosen one tinted and ticked, with no radio
 * circle (D-66 as amended 2026-11-29); still one radio group to the keys and
 * to a reader. The guided tour (D-66) points at 选择文件, then the colours
 * (any one moves it on), then 下一步. The way back is the corner's 返回上一步
 * (D-57 as amended 2026-11-29); during the tour it puts the step back as that
 * tip found it.
 */
export function BrandStep() {
  const t = useT('onboarding')
  const navigate = useNavigate()
  const actions = useActions()
  const brand = useRuntimeState((state) => state.brand)

  const { onRewind } = useGuide()
  useEffect(() => {
    onRewind((to) => {
      if (to === 'brand-upload') actions.setBrand({ logo: false, palette: 'stock' })
      else if (to === 'brand-colour') actions.setBrand({ logo: true, palette: 'stock' })
      else if (to === 'brand-next') actions.setBrand({ logo: true })
    })
    return () => onRewind(null)
  }, [onRewind, actions])

  return (
    <Page title={t('brand.title')} description={t('brand.description')} width="wide">
      <Grid min="sm" max={2} gap="lg">
        <Stack gap="lg">
          <Section title={t('brand.logo')} level={2} gap="sm">
            {brand.logo ? (
              <Item variant="card" data-brand-logo="">
                <ItemMedia variant="image">
                  <img src={logo} alt={t('brand.logo.alt')} />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{t('brand.logo.file')}</ItemTitle>
                  <ItemDescription>{t('brand.logo.empty.body')}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Badge variant="secondary">{t('brand.logo.uploaded')}</Badge>
                </ItemActions>
              </Item>
            ) : (
              // The kit's empty state, outlined as the kit's examples draw a drop zone.
              <Empty className="border bg-card">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <ImageUpIcon aria-hidden="true" />
                  </EmptyMedia>
                  <EmptyTitle>{t('brand.logo.empty.title')}</EmptyTitle>
                  <EmptyDescription>{t('brand.logo.empty.body')}</EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  {/* A demo (D-66): no file dialog — the prepared logo is "uploaded". The tour points here. */}
                  <Button variant="secondary" onClick={() => actions.setBrand({ logo: true })} data-guide="brand-upload">
                    {t('brand.logo.choose')}
                  </Button>
                </EmptyContent>
              </Empty>
            )}
          </Section>
          <div data-guide="brand-colour">
            <RadioGroup<BrandPalette>
              legend={t('brand.colour')}
              description={t('brand.colour.description')}
              columns={3}
              // The chosen colour is its card, ticked — no radio circle (D-66 as amended 2026-11-29).
              indicator="check"
              value={brand.palette}
              onValueChange={(palette) => actions.setBrand({ palette })}
              options={brandPalettes.map((palette) => ({
                value: palette,
                label: (
                  <span className="flex items-center gap-2">
                    {/* The palette's own primary, whatever the app wears: the swatch carries its palette. */}
                    <span aria-hidden="true" data-brand={palette} className="size-4 shrink-0 rounded-full bg-primary" />
                    {t(`brand.palette.${palette}`)}
                  </span>
                ),
              }))}
            />
          </div>
        </Stack>
        <Section title={t('brand.preview')} level={2} gap="sm">
          {/* A picture of the app in her colours: nothing in it acts, so it is out of the Tab order and the tour's way. */}
          <Card inert data-brand-preview="">
            <CardHeader>
              <div className="flex items-center gap-3">
                {brand.logo && <img src={logo} alt="" className="size-10 rounded-md border" />}
                <CardTitle>{t('brand.preview.shop')}</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex items-center gap-2 rounded-md bg-sidebar-accent px-2 py-1.5 text-sm text-sidebar-accent-foreground">
                <CalendarDaysIcon aria-hidden="true" className="size-4" />
                {t('brand.preview.item')}
              </div>
              <Progress value={3} max={5} className="flex-nowrap items-center gap-3">
                <ProgressLabel className="shrink-0 text-sm font-normal">{t('brand.preview.progress')}</ProgressLabel>
              </Progress>
              <div aria-hidden="true" className="flex h-16 items-end gap-2">
                <span className="h-6 flex-1 rounded-sm bg-chart-1" />
                <span className="h-10 flex-1 rounded-sm bg-chart-2" />
                <span className="h-8 flex-1 rounded-sm bg-chart-3" />
                <span className="h-14 flex-1 rounded-sm bg-chart-4" />
                <span className="h-12 flex-1 rounded-sm bg-chart-5" />
              </div>
              <div className="flex">
                <Button>{t('brand.preview.action')}</Button>
              </div>
            </CardContent>
          </Card>
        </Section>
      </Grid>
      {/* The tour's last tip on this step (D-66). Back is the corner's 返回上一步 (D-57 as amended 2026-11-29). */}
      <Inline gap="sm">
        <Button onClick={() => navigate(onboardingPaths.profession)} data-guide="brand-next">
          {t('brand.next')}
        </Button>
      </Inline>
    </Page>
  )
}
