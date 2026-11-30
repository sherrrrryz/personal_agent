import { describe, expect, it } from 'vitest'

import { blockKey, column, tableId } from '@/fixtures/keys'
import { sceneRefs, tableOf, viewOf } from '@/runtime'
import { runtimeIn } from '@/runtime/test-support'
import appointments from '@/modules/profession.appointments/module'
import clients from '@/modules/profession.clients/module'

import { petAvatar, petsWithPortraits } from './pet-portraits'

// D-65, amended 2026-11-29 (owner: "这里的头像没有使用和顾客list里一样的头像"):
// a dog's portrait on 预约's week is the one 顾客与宠物 shows for it.

type Item = { id: string; avatar?: string }

describe('a dog’s portrait (D-65)', () => {
  it('every dog of the story has one, so none falls back to the paw', () => {
    const dogs = tableOf(viewOf(runtimeIn('s1').getState()), tableId.dogs)?.rows ?? []
    expect(dogs.length).toBeGreaterThan(0)
    for (const dog of dogs) expect(petsWithPortraits(), dog.id).toContain(dog.id)
  })

  it('a dog without one gets an empty source — the kit’s paw at once, no request', () => {
    expect(petAvatar('no-such-dog')).toBe('')
  })

  it.each(sceneRefs)('%s: a slot on 预约’s week shows the portrait its dog has in 顾客与宠物', (ref) => {
    const view = viewOf(runtimeIn(ref).getState())
    const list = clients.page(view, 'normal', { locale: 'zh-CN' }).blocks.find((each) => each.key === blockKey.clients.dogs)
    const inList = new Map(((list?.props as { items?: Item[] } | undefined)?.items ?? []).map((item) => [item.id, item.avatar]))
    const week = appointments.page(view, 'normal', { locale: 'zh-CN' }).blocks.find((each) => each.key === blockKey.appointments.schedule)
    const slots = (week?.props as { slots?: Item[] } | undefined)?.slots ?? []
    const rows = tableOf(view, tableId.appointments)?.rows ?? []
    for (const slot of slots) {
      const dog = String(rows.find((row) => row.id === slot.id)?.cells[column.appointments.dog])
      expect(slot.avatar, slot.id).toBeTruthy()
      expect(slot.avatar, slot.id).toBe(inList.get(dog))
    }
  })
})
