import { DemoGroup } from '@/components/actions/demo-parts'
import { Stack } from '@/components/layout'
import { useT } from '@/i18n'

import { PawLoader } from './PawLoader'

export default function PawLoaderDemo() {
  const t = useT('feedback')
  return (
    <Stack gap="lg">
      <DemoGroup caption={t('pawLoader.demo.named')}>
        <PawLoader label={t('pawLoader.demo.label')} />
      </DemoGroup>
      <DemoGroup caption={t('pawLoader.demo.beside')}>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <PawLoader />
          {t('pawLoader.demo.text')}
        </p>
      </DemoGroup>
    </Stack>
  )
}
