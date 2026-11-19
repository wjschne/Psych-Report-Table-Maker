import { describe, expect, it } from 'vitest'
import { addDemoCase } from '../src/demo'
import { resolveTable } from '../src/tableBuild'
import { loadStarterLibrary } from '../src/starter'

describe('starter library', () => {
  it('loads the author library with definitions only', async () => {
    const db = await loadStarterLibrary()
    expect(db.batteries.length).toBe(66)
    expect(db.scales.length).toBe(1543)
    expect(db.displayTables.length).toBe(94)
    expect(db.ranges.map(r => r.name).sort()).toEqual(['Above-Below Average', 'High-Low', 'Wechsler'])
    expect(db.persons).toHaveLength(0)
    expect(db.scoreTypes.find(t => t.id === 5)).toMatchObject({ name: 'Index Score', mean: 100, sd: 15 })
  })

  it('has no dangling references', async () => {
    const db = await loadStarterLibrary()
    const scales = new Set(db.scales.map(s => s.id))
    const tables = new Set(db.displayTables.map(t => t.id))
    expect(db.displayTableItems.every(i => scales.has(i.scaleId) && tables.has(i.displayTableId))).toBe(true)
  })

  it('supports an auto-generated demo case that fills a table', async () => {
    const db = await loadStarterLibrary()
    const id = addDemoCase(db)!
    expect(id).not.toBeNull()
    const person = db.persons.find(p => p.id === id)!
    const filled = db.displayTables.filter(t => !t.hide).map(t => resolveTable(db, t.id, person)!).find(t => t.rows.some(r => r.scored))!
    const scored = filled.rows.filter(r => r.scored)
    expect(scored.length).toBeGreaterThanOrEqual(4)
    expect(scored.every(r => r.percentile !== '')).toBe(true)
  })
})
