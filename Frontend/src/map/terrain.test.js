import { describe, expect, it } from 'vitest'
import { AREAS, PEAKS, areaScores, flagSpots, heightAt, project } from './terrain.js'

describe('the skill land', () => {
  it('raises a mountain where a skill is strong', () => {
    const { x, y } = PEAKS.coding
    expect(heightAt(x, y, { coding: 90 })).toBeGreaterThan(0.6)
    expect(heightAt(x, y, {})).toBeLessThan(0.06)
    expect(heightAt(x, y, { coding: 90 })).toBeGreaterThan(heightAt(x, y, { coding: 50 }))
    expect(heightAt(1, 1, { coding: 100 })).toBe(0)
  })

  it('scores areas as the mean grade point times ten', () => {
    const areas = { 'Data Structures': 'coding', 'Java Lab': 'coding', Seminar: null }
    expect(areaScores(areas, { 'Data Structures': '9', 'Java Lab': '7', Seminar: '10' })).toEqual({ coding: 80 })
  })

  it('keeps every flag apart, even for identical profiles', () => {
    const profile = Object.fromEntries(AREAS.map((a) => [a, a === 'coding' ? 90 : 10]))
    const spots = Object.values(flagSpots([{ slug: 'a', profile }, { slug: 'b', profile }, { slug: 'c', profile }]))
    for (let i = 0; i < spots.length; i++)
      for (let j = i + 1; j < spots.length; j++)
        expect(Math.hypot(spots[i].x - spots[j].x, spots[i].y - spots[j].y)).toBeGreaterThan(0.2)
  })

  it('draws higher land higher on the screen', () => {
    const view = { turn: 0, scale: 100, cx: 0, cy: 0 }
    expect(project(0, 0, 1, view).sy).toBeLessThan(project(0, 0, 0, view).sy)
  })
})
