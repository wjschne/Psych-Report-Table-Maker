import { describe, expect, it } from 'vitest'
import { emptyDb } from '../src/model'
import { normalCdf, percentRounder, rangeLabelFor } from '../src/scoring'

describe('normalCdf', () => {
  it('matches known values', () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 7)
    expect(normalCdf(1)).toBeCloseTo(0.8413447, 6)
    expect(normalCdf(-1.96)).toBeCloseTo(0.0249979, 6)
  })
  it('is accurate in the far tails', () => {
    expect(normalCdf(-4) / 3.167124e-5).toBeCloseTo(1, 4)
  })
})

describe('percentRounder', () => {
  it('gives whole percentiles in the middle of the distribution', () => {
    expect(percentRounder(0.6051)).toBe('61')
    expect(percentRounder(0.5)).toBe('50')
    expect(percentRounder(0.0095)).toBe('1')
  })
  it('adds decimals in the extreme tails', () => {
    expect(percentRounder(0.0013499)).toBe('0.1')
    expect(percentRounder(0.00003167)).toBe('0.003')
    expect(percentRounder(0.9999)).toBe('99.99')
  })
})

describe('rangeLabelFor', () => {
  const db = emptyDb()
  it('picks the highest lower bound at or below the score', () => {
    expect(rangeLabelFor(db, 1, 5, 104)).toBe('Average')
    expect(rangeLabelFor(db, 1, 5, 110)).toBe('High Average')
    expect(rangeLabelFor(db, 1, 5, 150)).toBe('Very Superior')
  })
  it('falls back to the label with no lower bound', () => {
    expect(rangeLabelFor(db, 1, 5, 40)).toBe('Extremely Low')
  })
  it('returns blank without a range set or labels', () => {
    expect(rangeLabelFor(db, null, 5, 100)).toBe('')
    expect(rangeLabelFor(db, 1, 6, 0)).toBe('')
  })
})
