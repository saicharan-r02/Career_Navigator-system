import { describe, expect, it } from 'vitest'
import { buildPayload, fillBlanks, groupsFor, keyOf, summarise, BRANCHES, YEAR_OPTIONS } from './grades.js'
import { load, save } from './store.js'
import { completed, streak, toggleMilestone } from './progress.js'
import { skillRows } from './roles.js'

const memory = () => {
  const map = new Map()
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: (k) => map.delete(k) }
}

describe('grades', () => {
  it('offers seven branches and only semesters with results', () => {
    expect(BRANCHES).toHaveLength(7)
    expect(YEAR_OPTIONS).not.toContain('1-1')
    expect(groupsFor('CSE', '2-1').map((g) => g.sem)).toEqual(['Sem 1', 'Sem 2'])
    expect(groupsFor('Unknown', '2-1')).toEqual([])
  })

  it('keeps both grades when a subject name repeats', () => {
    const groups = groupsFor('Mechanical', '4-1')
    const entered = { [keyOf('Sem 1', 'Environmental Science')]: '9', [keyOf('Sem 6', 'Environmental Science')]: '6' }
    expect(Object.values(buildPayload(groups, entered)).sort()).toEqual(['6', '9'])
  })

  it('fills only the blanks of one semester and averages what is graded', () => {
    const groups = groupsFor('CSE', '1-2')
    const first = keyOf('Sem 1', groups[0].subjects[0])
    const entered = fillBlanks({ [first]: '10' }, groups[0], '8')
    expect(entered[first]).toBe('10')
    const { total, graded, average } = summarise(groups, entered)
    expect(graded).toBe(total)
    expect(average).toBeGreaterThan(8)
  })
})

describe('storage', () => {
  it('round-trips, removes and survives bad data', () => {
    const storage = memory()
    save('result', { a: 1 }, storage)
    expect(load('result', null, storage)).toEqual({ a: 1 })
    save('result', null, storage)
    expect(load('result', 'none', storage)).toBe('none')
    storage.setItem('career-navigator.v2.result', '{')
    expect(load('result', 'none', storage)).toBe('none')
  })
})

describe('progress', () => {
  const day = (d) => new Date(2026, 4, d, 10)

  it('toggles a milestone on and off', () => {
    const one = toggleMilestone({}, 0, day(3))
    expect(completed(one)).toBe(1)
    expect(completed(toggleMilestone(one, 0, day(3)))).toBe(0)
  })

  it('counts consecutive days and forgives today not being done yet', () => {
    const done = { 0: '2026-05-01', 1: '2026-05-02', 2: '2026-05-03' }
    expect(streak(done, day(3))).toBe(3)
    expect(streak(done, day(4))).toBe(3)
    expect(streak(done, day(6))).toBe(0)
  })
})

describe('roles', () => {
  it('orders skill areas by score', () => {
    const rows = skillRows({ relevant_pillars: ['math', 'coding'], pillar_stats: { math: 60, coding: 90 } })
    expect(rows.map((r) => r.key)).toEqual(['coding', 'math'])
  })
})
