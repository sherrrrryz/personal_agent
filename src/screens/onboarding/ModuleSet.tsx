import { PlusIcon } from 'lucide-react'
import { useId, useRef, useState, type FormEvent } from 'react'

import { Button } from '@/components/actions'
import { AlertDialog, Dialog } from '@/components/containers'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '@/components/data-display'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle, toast } from '@/components/feedback'
import { Field, Input, Textarea } from '@/components/inputs'
import { Stack } from '@/components/layout'
import { useLocale, useT } from '@/i18n'
import { useActions, type Module } from '@/runtime'

import { PointingTip } from './Guide'
import { guideFree } from './guide-steps'

/**
 * The name-and-purpose form of 重命名 and 添加模块, in a `Dialog`. With a
 * `note`, a bubble (`PointingTip`) stands beside the dialog, its arrow on it,
 * and the dialog says the same words to assistive technology (D-58).
 */
function ModuleDialog({
  open,
  onOpenChange,
  title,
  description,
  initialName,
  withPurpose,
  note,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  initialName: string
  withPurpose: boolean
  note?: string
  onSave: (input: { name: string; purpose: string }) => void
}) {
  const t = useT('onboarding')
  const formId = useId()
  const [name, setName] = useState(initialName)
  const [purpose, setPurpose] = useState('')
  const [missing, setMissing] = useState(false)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (name.trim() === '') {
      setMissing(true)
      return
    }
    onSave({ name: name.trim(), purpose: purpose.trim() })
    onOpenChange(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {t('action.cancel')}
          </Button>
          <Button type="submit" form={formId}>
            {t('set.save')}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate>
        <Stack gap="md">
          {note && <p className="sr-only">{note}</p>}
          <Field label={t('set.field.name')} error={missing ? t('set.field.name.error') : undefined}>
            <Input
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                setMissing(false)
              }}
            />
          </Field>
          {withPurpose && (
            <Field label={t('set.field.purpose')} description={t('set.field.purpose.hint')}>
              <Textarea value={purpose} onChange={(event) => setPurpose(event.target.value)} />
            </Field>
          )}
        </Stack>
      </form>
      {note && (
        <PointingTip
          find={() => document.getElementById(formId)?.closest<HTMLElement>('[data-slot="dialog-content"]') ?? null}
          side="right"
          data-module-note=""
        >
          {note}
        </PointingTip>
      )}
    </Dialog>
  )
}

/**
 * The profession-module set as she edits it — one composition for
 * `onboarding.modules` and `settings.profession` (spec part 3 § Screens):
 * one row per module with what its workflow does, 重命名 in a `Dialog`, 移除,
 * and 添加模块. A removal is undone from a toast in re-entry and confirmed
 * first in settings (`confirmRemoval`). Every change goes to the runtime at
 * once, so the sidebar — where there is one — follows.
 *
 * `demo` (D-58, the first run's step 2): the set is the one the scripted
 * flow after it depends on, so 移除 is refused with a toast that says why,
 * and 添加功能 opens its dialog as a demonstration only — a bubble beside it
 * says so, and nothing she types, saves or closes ever adds a module.
 * 重命名 still works. The tour does not lead to 移除 or 添加功能: both are
 * free under its lock (`guideFree`), so they answer only when she tries them.
 * 重命名 stays locked while the tour runs.
 */
export function ModuleSet({
  modules,
  confirmRemoval = false,
  rows = 'outline',
  demo = false,
  adding: addingOpen,
  onAddingChange,
}: {
  modules: Module[]
  confirmRemoval?: boolean
  /** `card`: each row filled with the card surface, on the onboarding gradient (D-54). */
  rows?: 'outline' | 'card'
  /** The first run's set: nothing is removed or added (D-58). */
  demo?: boolean
  /** Whether 添加功能's dialog is open, for a screen that needs to know or to set it (the tour's 返回上一步). */
  adding?: boolean
  onAddingChange?: (adding: boolean) => void
}) {
  const t = useT('onboarding')
  const { locale } = useLocale()
  const actions = useActions()
  const addButton = useRef<HTMLButtonElement>(null)
  const [renaming, setRenaming] = useState<Module | null>(null)
  const [addingOwn, setAddingOwn] = useState(false)
  const adding = addingOpen ?? addingOwn
  const setAdding = onAddingChange ?? setAddingOwn

  function remove(module: Module) {
    const name = module.name[locale]
    if (demo) {
      // Refused (D-58): the row stays. One toast at a time, however often she tries.
      toast(t('set.remove.refused', { name }), { kind: 'warning', id: 'module-remove-refused' })
      return
    }
    // The row is about to leave the page: focus goes to what stays.
    addButton.current?.focus()
    actions.removeModule(module.id)
    toast(
      t('set.removed', { name }),
      confirmRemoval ? {} : { action: { label: t('set.undo'), onClick: () => void actions.addModule({ restore: module.id }) } },
    )
  }

  return (
    <Stack gap="md">
      {modules.length === 0 ? (
        <Empty className="surface-paws">
          <EmptyHeader>
            <EmptyTitle>{t('set.empty.title')}</EmptyTitle>
            <EmptyDescription>{t('set.empty.body')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ItemGroup aria-label={t('set.label')}>
          {modules.map((module) => {
            const name = module.name[locale]
            return (
              <Item key={module.id} variant={rows}>
                <ItemContent>
                  <ItemTitle>{name}</ItemTitle>
                  <ItemDescription>{module.description[locale]}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Button variant="secondary" size="sm" aria-label={t('set.rename.name', { name })} onClick={() => setRenaming(module)}>
                    {t('set.rename')}
                  </Button>
                  {confirmRemoval ? (
                    <AlertDialog
                      trigger={
                        <Button variant="secondary" size="sm" aria-label={t('set.remove.name', { name })}>
                          {t('set.remove')}
                        </Button>
                      }
                      title={t('set.remove.confirm.title', { name })}
                      description={t('set.remove.confirm.body')}
                      confirmLabel={t('set.remove')}
                      confirmVariant="danger"
                      onConfirm={() => remove(module)}
                    />
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      aria-label={t('set.remove.name', { name })}
                      {...(demo ? guideFree : {})}
                      onClick={() => remove(module)}
                    >
                      {t('set.remove')}
                    </Button>
                  )}
                </ItemActions>
              </Item>
            )
          })}
        </ItemGroup>
      )}
      <div>
        <Button ref={addButton} variant="secondary" {...(demo ? guideFree : {})} onClick={() => setAdding(true)}>
          <PlusIcon aria-hidden="true" />
          {t('set.add')}
        </Button>
      </div>
      {renaming && (
        <ModuleDialog
          open
          onOpenChange={(open) => !open && setRenaming(null)}
          title={t('set.rename.title')}
          initialName={renaming.name[locale]}
          withPurpose={false}
          onSave={({ name }) => actions.renameModule({ moduleId: renaming.id, name })}
        />
      )}
      {adding && (
        <ModuleDialog
          open
          onOpenChange={setAdding}
          title={t('set.add.title')}
          description={t('set.add.description')}
          initialName=""
          withPurpose
          note={demo ? t('set.add.demo') : undefined}
          onSave={({ name, purpose }) => {
            // A demonstration only (D-58): saving closes the dialog and adds nothing.
            if (demo) return
            actions.addModule({ name, description: purpose || undefined })
            toast(t('set.added', { name }))
          }}
        />
      )}
    </Stack>
  )
}
