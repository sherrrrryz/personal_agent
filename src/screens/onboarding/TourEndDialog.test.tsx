import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { Providers } from '@/app/Providers'
import { LOCALE_STORAGE_KEY } from '@/i18n'
import { axe } from '@/test/axe'

import { TourEndDialog } from './TourEndDialog'

function Harness({ onClose }: { onClose: () => void }) {
  const [open, setOpen] = useState(true)
  return (
    <TourEndDialog
      open={open}
      onClose={() => {
        setOpen(false)
        onClose()
      }}
    />
  )
}

function show(locale: 'zh-CN' | 'en' = 'zh-CN') {
  const onClose = vi.fn()
  window.localStorage.setItem(LOCALE_STORAGE_KEY, locale)
  render(
    <Providers>
      <Harness onClose={onClose} />
    </Providers>,
  )
  return { onClose, dialog: screen.getByRole('dialog', { name: locale === 'en' ? 'Tour complete' : '引导结束' }) }
}

// The end of the guided tour (D-69): the owner's words, and every way of closing it.
describe('TourEndDialog', () => {
  it('names itself, carries the owner’s words as its description, and passes axe', async () => {
    const { dialog } = show()
    expect(dialog).toHaveAccessibleDescription(/^感谢体验，接下来你可以自由体验。我大概使用16小时跟ai对话搭了这个原型/)
    expect(await axe(document.body)).toHaveNoViolations()
  })

  it('opened by her click, puts focus on 自由体验, its one action', async () => {
    show()
    await waitFor(() => expect(screen.getByRole('button', { name: '自由体验' })).toHaveFocus())
  })

  it('in English: the translation, and Explore freely', () => {
    const { dialog } = show('en')
    expect(dialog).toHaveAccessibleDescription(/^Thanks for trying it out\. From here on, explore freely\./)
    expect(screen.getByRole('button', { name: 'Explore freely' })).toBeInTheDocument()
  })

  it.each([
    ['自由体验', () => userEvent.click(screen.getByRole('button', { name: '自由体验' }))],
    ['its close button', () => userEvent.click(screen.getByRole('button', { name: '关闭' }))],
    ['Escape', () => userEvent.keyboard('{Escape}')],
  ])('closes on %s', async (_, close) => {
    const { onClose } = show()
    await close()
    expect(onClose).toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('closes on a press outside', async () => {
    const { onClose } = show()
    await userEvent.click(document.querySelector<HTMLElement>('[data-slot="dialog-overlay"]')!)
    expect(onClose).toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
