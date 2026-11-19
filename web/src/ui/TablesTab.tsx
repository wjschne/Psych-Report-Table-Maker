import { useState } from 'react'
import { nextId } from '../model'
import type { DisplayTable, DisplayTableItem } from '../model'
import { update, useDb } from '../store'
import { noteText, resolveTable } from '../tableBuild'
import type { ResolvedTable } from '../tableBuild'
import { Check, Field, moveOrder } from './common'

export function TablePreview({ resolved, omitUnscored }: { resolved: ResolvedTable; omitUnscored: boolean }) {
  const { table } = resolved
  const rows = omitUnscored ? resolved.rows.filter(r => r.scored || r.heading) : resolved.rows
  return (
    <div className="preview">
      {table.title && <div className="preview-title">{table.title}</div>}
      <table>
        <thead>
          <tr>
            <th className="left">{table.firstColumnHeader || 'Scale'}</th>
            {table.score && <th>Score</th>}
            {table.percentile && <th>Percentile</th>}
            {table.range && <th>Range</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            // Lines touching the header or the table's bottom edge stay black; lines between body rows are thin gray.
            const thin = '0.5px solid #bfbfbf', black = '1px solid #000'
            const style = {
              fontWeight: r.item.bold ? 700 : 400, fontStyle: r.item.italic ? 'italic' : 'normal', fontSize: `${(r.item.size || 12) / 12}em`,
              borderTop: r.item.borderAbove ? (i === 0 ? black : thin) : undefined,
              borderBottom: r.item.borderBelow ? (i === rows.length - 1 ? black : thin) : undefined,
            }
            return (
              <tr key={r.item.id} style={style}>
                <td className="left" style={{ paddingLeft: 6 + 14 * r.item.level }}>{r.label}</td>
                {table.score && <td>{r.score}</td>}
                {table.percentile && <td>{r.percentile}</td>}
                {table.range && <td>{r.range}</td>}
              </tr>
            )
          })}
        </tbody>
      </table>
      {table.note && <div className="preview-note"><i>Note</i>: {noteText(table.note)}</div>}
      {resolved.markers.map(m => <div className="preview-note" key={m.symbol + m.meaning}>{m.symbol} {m.meaning}</div>)}
    </div>
  )
}

export function TablesTab({ personId }: { personId: number | null }) {
  const db = useDb()
  const [tableId, setTableId] = useState<number | null>(null)
  const [showHidden, setShowHidden] = useState(false)
  const [batteryId, setBatteryId] = useState<number | ''>('')
  const [scaleId, setScaleId] = useState<number | ''>('')
  const [newMarker, setNewMarker] = useState({ symbol: '', meaning: '' })

  const table = db.displayTables.find(t => t.id === tableId) ?? null
  const person = db.persons.find(p => p.id === personId) ?? null
  const items = table ? db.displayTableItems.filter(i => i.displayTableId === table.id).sort((a, b) => a.orderId - b.orderId) : []
  const markers = table ? db.displayTableMarkers.filter(m => m.displayTableId === table.id) : []
  const resolved = table ? resolveTable(db, table.id, person) : null
  const batteryScales = batteryId === '' ? [] : db.scales.filter(s => s.batteryId === batteryId).sort((a, b) => a.orderId - b.orderId)

  const patchTable = (p: Partial<DisplayTable>) => update(d => { Object.assign(d.displayTables.find(t => t.id === tableId)!, p) })
  const patchItem = (id: number, p: Partial<DisplayTableItem>) => update(d => { Object.assign(d.displayTableItems.find(i => i.id === id)!, p) })

  const addTable = () => {
    const id = nextId(db.displayTables)
    update(d => {
      d.displayTables.push({
        id, name: 'New table', firstColumnHeader: 'Composite / Subtest', score: true, percentile: true, range: true,
        title: '', note: '', rangeId: d.ranges[0]?.id ?? null, orderId: id, hide: false,
      })
    })
    setTableId(id)
  }

  const deleteTable = () => {
    if (!table || !window.confirm(`Delete display table "${table.name}"?`)) return
    update(d => {
      const itemIds = new Set(d.displayTableItems.filter(i => i.displayTableId === table.id).map(i => i.id))
      d.displayTableItemMarkers = d.displayTableItemMarkers.filter(m => !itemIds.has(m.displayTableItemId))
      d.displayTableMarkers = d.displayTableMarkers.filter(m => m.displayTableId !== table.id)
      d.displayTableItems = d.displayTableItems.filter(i => i.displayTableId !== table.id)
      d.displayTables = d.displayTables.filter(t => t.id !== table.id)
    })
    setTableId(null)
  }

  const duplicateTable = () => {
    if (!table) return
    const newId = nextId(db.displayTables)
    update(d => {
      d.displayTables.push({ ...table, id: newId, name: `${table.name} (copy)`, orderId: newId })
      const markerMap = new Map<number, number>()
      for (const m of markers) {
        const id = nextId(d.displayTableMarkers)
        markerMap.set(m.id, id)
        d.displayTableMarkers.push({ ...m, id, displayTableId: newId })
      }
      for (const it of items) {
        const id = nextId(d.displayTableItems)
        d.displayTableItems.push({ ...it, id, displayTableId: newId })
        for (const im of db.displayTableItemMarkers.filter(x => x.displayTableItemId === it.id)) {
          d.displayTableItemMarkers.push({ id: nextId(d.displayTableItemMarkers), displayTableItemId: id, displayTableMarkerId: markerMap.get(im.displayTableMarkerId)! })
        }
      }
    })
    setTableId(newId)
  }

  const addItems = (scales: typeof batteryScales) => {
    if (!table) return
    update(d => {
      for (const s of scales) {
        const id = nextId(d.displayTableItems)
        d.displayTableItems.push({
          id, displayTableId: table.id, scaleId: s.id, orderId: id, size: 12, italic: s.level > 0, bold: s.level === 0, allCaps: false,
          level: s.level, abbreviation: false, borderAbove: false, borderBelow: false,
        })
      }
    })
  }

  const deleteItem = (id: number) => update(d => {
    d.displayTableItemMarkers = d.displayTableItemMarkers.filter(m => m.displayTableItemId !== id)
    d.displayTableItems = d.displayTableItems.filter(i => i.id !== id)
  })

  const toggleMarker = (itemId: number, markerId: number, on: boolean) => update(d => {
    if (on) d.displayTableItemMarkers.push({ id: nextId(d.displayTableItemMarkers), displayTableItemId: itemId, displayTableMarkerId: markerId })
    else d.displayTableItemMarkers = d.displayTableItemMarkers.filter(m => !(m.displayTableItemId === itemId && m.displayTableMarkerId === markerId))
  })

  const addMarker = () => {
    if (!table || !newMarker.symbol) return
    update(d => { d.displayTableMarkers.push({ id: nextId(d.displayTableMarkers), displayTableId: table.id, ...newMarker }) })
    setNewMarker({ symbol: '', meaning: '' })
  }

  const deleteMarker = (id: number) => update(d => {
    d.displayTableItemMarkers = d.displayTableItemMarkers.filter(m => m.displayTableMarkerId !== id)
    d.displayTableMarkers = d.displayTableMarkers.filter(m => m.id !== id)
  })

  return (
    <div className="split">
      <aside className="sidebar">
        <div className="toolbar"><button onClick={addTable}>+ Add table</button><button onClick={duplicateTable} disabled={!table}>Copy</button><button onClick={deleteTable} disabled={!table}>Delete</button></div>
        <Check checked={showHidden} onChange={setShowHidden} label="Show hidden tables" />
        <ul className="list">
          {db.displayTables.filter(t => showHidden || !t.hide).sort((a, b) => a.name.localeCompare(b.name)).map(t => (
            <li key={t.id} className={t.id === tableId ? 'active' : ''} onClick={() => setTableId(t.id)}>{t.name}{t.hide ? ' (hidden)' : ''}</li>
          ))}
        </ul>
      </aside>

      <section className="main">
        {!table && <p className="muted">Select or add a display table: a reusable layout of scales that is filled with a case's scores.</p>}
        {table && resolved && (
          <>
            <h2>Table settings</h2>
            <div className="grid">
              <Field label="Name (for your list)"><input value={table.name} onChange={e => patchTable({ name: e.target.value })} /></Field>
              <Field label="Title in report"><input value={table.title} onChange={e => patchTable({ title: e.target.value })} /></Field>
              <Field label="First column header"><input value={table.firstColumnHeader} onChange={e => patchTable({ firstColumnHeader: e.target.value })} /></Field>
              <Field label="Range set">
                <select value={table.rangeId ?? ''} onChange={e => patchTable({ rangeId: e.target.value === '' ? null : Number(e.target.value) })}>
                  <option value="">(none)</option>
                  {db.ranges.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </Field>
            </div>
            <div className="toolbar">
              <span>Columns:</span>
              <Check checked={table.score} onChange={v => patchTable({ score: v })} label="Score" />
              <Check checked={table.percentile} onChange={v => patchTable({ percentile: v })} label="Percentile" />
              <Check checked={table.range} onChange={v => patchTable({ range: v })} label="Range" />
              <Check checked={table.hide} onChange={v => patchTable({ hide: v })} label="Hide table" />
            </div>
            <Field label="Note under the table"><textarea rows={2} value={table.note} onChange={e => patchTable({ note: e.target.value })} /></Field>

            <h2>Rows</h2>
            <div className="toolbar">
              <select value={batteryId} onChange={e => { setBatteryId(e.target.value === '' ? '' : Number(e.target.value)); setScaleId('') }}>
                <option value="">Select a test…</option>
                {db.batteries.filter(b => !b.hidden).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <select value={scaleId} onChange={e => setScaleId(e.target.value === '' ? '' : Number(e.target.value))} disabled={batteryId === ''}>
                <option value="">Select a scale…</option>
                {batteryScales.map(s => <option key={s.id} value={s.id}>{' '.repeat(s.level * 3)}{s.name}</option>)}
              </select>
              <button disabled={scaleId === ''} onClick={() => addItems(batteryScales.filter(s => s.id === scaleId))}>Add row</button>
              <button disabled={batteryId === ''} onClick={() => addItems(batteryScales)}>Add all scales of test</button>
            </div>
            <table className="data compact">
              <thead><tr><th>Row</th><th>Indent</th><th>Pt</th><th>B</th><th>I</th><th>CAPS</th><th>(Abbr)</th><th>Line↑</th><th>Line↓</th><th>Markers</th><th /></tr></thead>
              <tbody>
                {items.map(it => (
                  <tr key={it.id}>
                    <td>{db.scales.find(s => s.id === it.scaleId)?.name ?? '(deleted scale)'}</td>
                    <td><select value={it.level} onChange={e => patchItem(it.id, { level: Number(e.target.value) })}>{[0, 1, 2, 3].map(n => <option key={n} value={n}>{n}</option>)}</select></td>
                    <td><input type="number" min={6} max={24} style={{ width: 48 }} value={it.size} onChange={e => patchItem(it.id, { size: Number(e.target.value) || 12 })} /></td>
                    <td><input type="checkbox" checked={it.bold} onChange={e => patchItem(it.id, { bold: e.target.checked })} /></td>
                    <td><input type="checkbox" checked={it.italic} onChange={e => patchItem(it.id, { italic: e.target.checked })} /></td>
                    <td><input type="checkbox" checked={it.allCaps} onChange={e => patchItem(it.id, { allCaps: e.target.checked })} /></td>
                    <td><input type="checkbox" checked={it.abbreviation} onChange={e => patchItem(it.id, { abbreviation: e.target.checked })} /></td>
                    <td><input type="checkbox" checked={it.borderAbove} onChange={e => patchItem(it.id, { borderAbove: e.target.checked })} /></td>
                    <td><input type="checkbox" checked={it.borderBelow} onChange={e => patchItem(it.id, { borderBelow: e.target.checked })} /></td>
                    <td className="nowrap">
                      {markers.map(m => (
                        <label key={m.id} className="check" title={m.meaning}>
                          <input type="checkbox" checked={db.displayTableItemMarkers.some(x => x.displayTableItemId === it.id && x.displayTableMarkerId === m.id)} onChange={e => toggleMarker(it.id, m.id, e.target.checked)} />{m.symbol}
                        </label>
                      ))}
                    </td>
                    <td className="nowrap">
                      <button title="Move up" onClick={() => update(d => moveOrder(d.displayTableItems.filter(x => x.displayTableId === table.id), it.id, -1))}>↑</button>
                      <button title="Move down" onClick={() => update(d => moveOrder(d.displayTableItems.filter(x => x.displayTableId === table.id), it.id, 1))}>↓</button>
                      <button onClick={() => deleteItem(it.id)}>✕</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h2>Markers (footnote symbols)</h2>
            <ul className="list plain">
              {markers.map(m => <li key={m.id}><b>{m.symbol}</b> {m.meaning} <button onClick={() => deleteMarker(m.id)}>Delete</button></li>)}
            </ul>
            <div className="toolbar">
              <input placeholder="Symbol" style={{ width: 70 }} value={newMarker.symbol} onChange={e => setNewMarker({ ...newMarker, symbol: e.target.value })} />
              <input placeholder="Meaning (printed under the table)" style={{ width: 320 }} value={newMarker.meaning} onChange={e => setNewMarker({ ...newMarker, meaning: e.target.value })} />
              <button onClick={addMarker} disabled={!newMarker.symbol}>Add marker</button>
            </div>

            <h2>Preview {person ? `for ${[person.firstName, person.lastName].filter(Boolean).join(' ') || person.clientId || 'selected case'}` : '(no case selected: scores blank)'}</h2>
            <TablePreview resolved={resolved} omitUnscored={false} />
          </>
        )}
      </section>
    </div>
  )
}
