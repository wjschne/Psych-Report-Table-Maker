import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { demoDb } from '../src/demo'
import { importLegacyXml } from '../src/importLegacy'
import { printableRows, resolveTable } from '../src/tableBuild'
import { tableHasScores } from '../src/scoring'
import { buildWordDocument } from '../src/wordExport'

describe('resolveTable (demo case)', () => {
  const db = demoDb()
  const person = db.persons[0]
  const t = resolveTable(db, 1, person)!

  it('computes score, percentile and range per row', () => {
    const cells = t.rows.map(r => [r.label, r.score, r.percentile, r.range])
    expect(cells[0]).toEqual(['Full Scale IQ', '104', '61', 'Average'])
    expect(cells[1]).toEqual(['Verbal Comprehension', '112', '79', 'High Average'])
    expect(cells[2]).toEqual(['Similarities', '12', '75', 'Average'])
    expect(cells[4]).toEqual(['Working Memory', '88', '21', 'Low Average'])
    expect(cells[5]).toEqual(['Digit Span*', '7', '16', 'Low Average'])
  })

  it('leaves everything blank without a case', () => {
    const blank = resolveTable(db, 1, null)!
    expect(blank.rows.every(r => !r.score && !r.percentile && !r.range)).toBe(true)
  })

  it('drops unscored rows only when asked', () => {
    const d2 = structuredClone(db)
    d2.personBatteryScales = d2.personBatteryScales.filter(s => s.scaleId !== 4)
    const r = resolveTable(d2, 1, d2.persons[0])!
    expect(printableRows(r, true)).toHaveLength(5)
    expect(printableRows(r, false)).toHaveLength(6)
  })

  it('flags tables that have scores for pre-selection', () => {
    expect(tableHasScores(db, db.displayTables[0], person)).toBe(true)
  })

  it('treats a percentile score as the percentile column', () => {
    const d2 = structuredClone(db)
    d2.displayTableItems.push({ id: 99, displayTableId: 1, scaleId: 7, orderId: 99, size: 12, italic: false, bold: false, allCaps: false, level: 0, abbreviation: true, borderAbove: false, borderBelow: false })
    const row = resolveTable(d2, 1, d2.persons[0])!.rows.at(-1)!
    expect([row.label, row.score, row.percentile, row.range]).toEqual(['Reading Fluency (percentile) (SCB)', '', '2.5', 'Very Low'])
  })
})

describe('buildWordDocument', () => {
  it('produces a valid .docx containing the table text', async () => {
    const db = demoDb()
    const blob = await buildWordDocument(db, [resolveTable(db, 1, db.persons[0])!])
    const zip = await JSZip.loadAsync(await blob.arrayBuffer())
    const xml = await zip.file('word/document.xml')!.async('string')
    for (const text of ['Appendix: Test Scores', 'Table 1. Cognitive Scores', 'Full Scale IQ', 'Digit Span*', 'High Average', 'Interpret with caution']) {
      expect(xml).toContain(text)
    }
    expect(xml).toContain('<w:tblHeader')
  })
})

describe('importLegacyXml', () => {
  const xml = `<?xml version="1.0" standalone="yes"?>
<tmDataSet xmlns="http://tempuri.org/tmDataSet.xsd">
  <ScoreType><ScoreTypeID>11</ScoreTypeID><ScoreTypeName>My type</ScoreTypeName><Mean>50</Mean><SD>10</SD><StandardScore>true</StandardScore></ScoreType>
  <Range><RangeID>1</RangeID><RangeName>R</RangeName></Range>
  <RangeLabel><RangeLabelID>1</RangeLabelID><RangeLabel>Low</RangeLabel><RangeID>1</RangeID><ScoreTypeID>11</ScoreTypeID><Upperbound>40</Upperbound></RangeLabel>
  <Battery><BatteryID>5</BatteryID><BatteryName>Test A</BatteryName><HideBattery>false</HideBattery><Abbreviation>TA</Abbreviation></Battery>
  <Scale><ScaleID>8</ScaleID><ScaleName>Total</ScaleName><BatteryID>5</BatteryID><Level>0</Level><OrderID>8</OrderID><ScoreTypeID>11</ScoreTypeID></Scale>
  <Person><PersonID>3</PersonID><FirstName>Pat</FirstName><Birthdate>2010-05-01T00:00:00-04:00</Birthdate><Sex>2</Sex></Person>
  <PersonBattery><PersonBatteryID>4</PersonBatteryID><BatteryID>5</BatteryID><PersonID>3</PersonID><AdministrationDate>2024-02-03T00:00:00-05:00</AdministrationDate></PersonBattery>
  <PersonBatteryAdministration><PersonBatteryAdministrationID>1</PersonBatteryAdministrationID><PersonID>3</PersonID><BatteryID>5</BatteryID><PersonBatteryID>4</PersonBatteryID></PersonBatteryAdministration>
  <PersonBatteryScale><PersonBatteryScaleID>1</PersonBatteryScaleID><PersonBatteryID>4</PersonBatteryID><ScaleID>8</ScaleID><Score>45.5</Score></PersonBatteryScale>
  <DisplayTable><DisplayTableID>2</DisplayTableID><DisplayTableName>T</DisplayTableName><Score>true</Score><Percentile>false</Percentile><Range>true</Range><RangeID>1</RangeID></DisplayTable>
  <DisplayTableItem><DisplayTableItemID>6</DisplayTableItemID><DisplayTableID>2</DisplayTableID><Size>11</Size><Italic>false</Italic><Bold>true</Bold><AllCaps>false</AllCaps><Level>0</Level><ScaleID>8</ScaleID><OrderID>6</OrderID><Abbreviation>false</Abbreviation><BorderAbove>false</BorderAbove><BorderBelow>true</BorderBelow></DisplayTableItem>
</tmDataSet>`

  it('maps legacy tables, ids and types', () => {
    const db = importLegacyXml(xml)
    expect(db.scoreTypes.find(t => t.id === 11)).toMatchObject({ name: 'My type', mean: 50, sd: 10, standardScore: true })
    expect(db.persons[0]).toMatchObject({ id: 3, firstName: 'Pat', birthdate: '2010-05-01', sex: 2 })
    expect(db.personBatteries[0].administrationDate).toBe('2024-02-03')
    expect(db.personBatteryScales[0].score).toBe(45.5)
    expect(db.displayTableItems[0]).toMatchObject({ size: 11, bold: true, borderBelow: true })
    expect(db.rangeLabels[0].lowerBound).toBeNull()
  })

  it('can leave out case data', () => {
    const db = importLegacyXml(xml, false)
    expect(db.persons).toHaveLength(0)
    expect(db.personBatteryScales).toHaveLength(0)
    expect(db.scales).toHaveLength(1)
  })

  it('rejects unrelated XML', () => {
    expect(() => importLegacyXml('<a><b/></a>')).toThrow()
    expect(() => importLegacyXml('not xml')).toThrow()
  })
})
