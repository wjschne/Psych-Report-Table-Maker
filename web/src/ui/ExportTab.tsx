import { useEffect, useState } from 'react'
import { COMMON_FONTS, PAPER_SIZES } from '../model'
import type { PaperSize } from '../model'
import { tableHasScores } from '../scoring'
import { update, useDb } from '../store'
import { resolveTable } from '../tableBuild'
import type { ResolvedTable } from '../tableBuild'
import { buildWordDocument, downloadBlob } from '../wordExport'
import { Check, Field, moveOrder } from './common'
import { TablePreview } from './TablesTab'

export function ExportTab({ personId, setPersonId }: { personId: number | null; setPersonId: (id: number | null) => void }) {
  const db = useDb()
  const person = db.persons.find(p => p.id === personId) ?? null
  const tables = db.displayTables.filter(t => !t.hide).sort((a, b) => a.orderId - b.orderId)
  const [picked, setPicked] = useState<Set<number>>(new Set())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Pre-select tables that contain at least one score for the chosen case (as the original program did).
  useEffect(() => {
    setPicked(new Set(person ? db.displayTables.filter(t => !t.hide && tableHasScores(db, t, person)).map(t => t.id) : []))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personId])

  const chosen = tables.filter(t => picked.has(t.id))
  const resolved = chosen.map(t => resolveTable(db, t.id, person)).filter((t): t is ResolvedTable => !!t)

  const toggle = (id: number, on: boolean) => setPicked(prev => { const n = new Set(prev); if (on) n.add(id); else n.delete(id); return n })

  const download = async () => {
    setBusy(true)
    setError('')
    try {
      const blob = await buildWordDocument(db, resolved)
      const label = person ? (person.clientId || person.lastName || 'case').replace(/[^\w-]+/g, '_') : 'tables'
      downloadBlob(blob, `TableMaker_${label}.docx`)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="main">
      <h2>Export to Word</h2>
      <div className="grid">
        <Field label="Case">
          <select value={personId ?? ''} onChange={e => setPersonId(e.target.value === '' ? null : Number(e.target.value))}>
            <option value="">(select a case)</option>
            {db.persons.map(p => <option key={p.id} value={p.id}>{[p.firstName, p.lastName].filter(Boolean).join(' ') || p.clientId || `Case ${p.id}`}</option>)}
          </select>
        </Field>
        <Field label="Font">
          <input list="fonts" value={db.settings.font} onChange={e => update(d => { d.settings.font = e.target.value })} />
          <datalist id="fonts">{COMMON_FONTS.map(f => <option key={f} value={f} />)}</datalist>
        </Field>
        <Field label="Paper size">
          <select value={db.settings.paperSize} onChange={e => update(d => { d.settings.paperSize = e.target.value as PaperSize })}>
            {PAPER_SIZES.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </Field>
        <Field label="Document heading"><input value={db.settings.documentTitle} onChange={e => update(d => { d.settings.documentTitle = e.target.value })} /></Field>
      </div>
      <Check checked={db.settings.omitUnscored} onChange={v => update(d => { d.settings.omitUnscored = v })} label="Omit rows that have no score for this case (headings are kept)" />
      <p className="muted small">The font must be installed on the computer that opens the .docx file; Word substitutes another font if it is missing.</p>

      <h3>Tables to include (in this order)</h3>
      {tables.length === 0 && <p className="muted">No display tables yet.</p>}
      <table className="data">
        <tbody>
          {tables.map(t => (
            <tr key={t.id}>
              <td><Check checked={picked.has(t.id)} onChange={v => toggle(t.id, v)} label={t.name} /></td>
              <td className="muted small">{person && tableHasScores(db, t, person) ? 'has scores' : ''}</td>
              <td className="nowrap">
                <button onClick={() => update(d => moveOrder(d.displayTables, t.id, -1))}>↑</button>
                <button onClick={() => update(d => moveOrder(d.displayTables, t.id, 1))}>↓</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="toolbar">
        <button className="primary" onClick={download} disabled={busy || resolved.length === 0}>{busy ? 'Building…' : `Download .docx (${resolved.length} table${resolved.length === 1 ? '' : 's'})`}</button>
        {error && <span className="error">{error}</span>}
      </div>
      <p className="muted small">The file is generated on this computer and saved through your browser's download. Review the tables before pasting them into a report.</p>

      {resolved.length > 0 && <h3>Preview</h3>}
      {resolved.map(r => <TablePreview key={r.table.id} resolved={r} omitUnscored={db.settings.omitUnscored} />)}
    </div>
  )
}
