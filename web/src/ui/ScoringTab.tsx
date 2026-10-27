import { useState } from 'react'
import { FIRST_CUSTOM_SCORE_TYPE, nextId } from '../model'
import { update, useDb } from '../store'
import { Check, Field, Num } from './common'

export function ScoringTab() {
  const db = useDb()
  const [typeId, setTypeId] = useState<number>(1)
  const [rangeId, setRangeId] = useState<number | null>(db.ranges[0]?.id ?? null)
  const st = db.scoreTypes.find(t => t.id === typeId)
  const custom = !!st && st.id >= FIRST_CUSTOM_SCORE_TYPE
  const range = db.ranges.find(r => r.id === rangeId)
  const labels = db.rangeLabels
    .filter(l => l.rangeId === rangeId && l.scoreTypeId === typeId)
    .sort((a, b) => (b.lowerBound ?? -Infinity) - (a.lowerBound ?? -Infinity))

  const addType = () => {
    const id = Math.max(FIRST_CUSTOM_SCORE_TYPE, nextId(db.scoreTypes))
    update(d => { d.scoreTypes.push({ id, name: 'New score type', mean: 100, sd: 15, standardScore: true }) })
    setTypeId(id)
  }
  const deleteType = () => {
    if (!st) return
    const used = db.scales.filter(s => s.scoreTypeId === st.id).length
    if (used) return window.alert(`"${st.name}" is used by ${used} scale(s) and cannot be deleted.`)
    update(d => {
      d.rangeLabels = d.rangeLabels.filter(l => l.scoreTypeId !== st.id)
      d.scoreTypes = d.scoreTypes.filter(t => t.id !== st.id)
    })
    setTypeId(1)
  }
  const patchType = (p: Partial<NonNullable<typeof st>>) => update(d => { Object.assign(d.scoreTypes.find(t => t.id === typeId)!, p) })

  const addRange = () => {
    const id = nextId(db.ranges)
    update(d => { d.ranges.push({ id, name: 'New range set' }) })
    setRangeId(id)
  }
  const deleteRange = () => {
    if (!range) return
    const used = db.displayTables.filter(t => t.rangeId === range.id).length
    if (used) return window.alert(`"${range.name}" is used by ${used} display table(s) and cannot be deleted.`)
    if (!window.confirm(`Delete range set "${range.name}" and all its labels?`)) return
    update(d => {
      d.rangeLabels = d.rangeLabels.filter(l => l.rangeId !== range.id)
      d.ranges = d.ranges.filter(r => r.id !== range.id)
    })
    setRangeId(db.ranges.find(r => r.id !== range.id)?.id ?? null)
  }
  const addLabel = () => update(d => {
    d.rangeLabels.push({ id: nextId(d.rangeLabels), label: 'New label', rangeId: rangeId!, scoreTypeId: typeId, lowerBound: 0, upperBound: null })
  })

  return (
    <div className="two-col">
      <section className="main">
        <h2>Score types</h2>
        <p className="muted small">A standard score type (mean and SD) gets an automatic percentile from the normal curve. Built-in types are fixed; add your own for other metrics.</p>
        <div className="toolbar"><button onClick={addType}>+ Add score type</button><button onClick={deleteType} disabled={!custom}>Delete</button></div>
        <ul className="list">
          {db.scoreTypes.map(t => <li key={t.id} className={t.id === typeId ? 'active' : ''} onClick={() => setTypeId(t.id)}>{t.name}</li>)}
        </ul>
        {st && (
          <div className="grid">
            <Field label="Name"><input value={st.name} disabled={!custom} onChange={e => patchType({ name: e.target.value })} /></Field>
            <Field label="Mean"><Num value={st.mean} disabled={!custom || !st.standardScore} onChange={v => patchType({ mean: v })} /></Field>
            <Field label="SD"><Num value={st.sd} disabled={!custom || !st.standardScore} onChange={v => patchType({ sd: v })} /></Field>
            <Check checked={st.standardScore} disabled={!custom} onChange={v => patchType({ standardScore: v })} label="Standard score (compute percentile)" />
          </div>
        )}
      </section>

      <section className="main">
        <h2>Descriptive ranges</h2>
        <p className="muted small">A range set maps scores to descriptors (e.g., "Average") for each score type. Each display table uses one range set. A label with a blank lower bound catches everything below the others.</p>
        <div className="toolbar">
          <select value={rangeId ?? ''} onChange={e => setRangeId(Number(e.target.value))}>{db.ranges.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
          <button onClick={addRange}>+ Add range set</button><button onClick={deleteRange} disabled={!range}>Delete</button>
        </div>
        {range && (
          <>
            <Field label="Range set name"><input value={range.name} onChange={e => update(d => { d.ranges.find(r => r.id === rangeId)!.name = e.target.value })} /></Field>
            <h3>Labels for: {st?.name}</h3>
            <table className="data">
              <thead><tr><th>Label</th><th>Lower bound</th><th /></tr></thead>
              <tbody>
                {labels.map(l => (
                  <tr key={l.id}>
                    <td><input value={l.label} onChange={e => update(d => { d.rangeLabels.find(x => x.id === l.id)!.label = e.target.value })} /></td>
                    <td><Num value={l.lowerBound} placeholder="(lowest)" onChange={v => update(d => { d.rangeLabels.find(x => x.id === l.id)!.lowerBound = v })} /></td>
                    <td><button onClick={() => update(d => { d.rangeLabels = d.rangeLabels.filter(x => x.id !== l.id) })}>Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="toolbar"><button onClick={addLabel}>+ Add label</button></div>
          </>
        )}
      </section>
    </div>
  )
}
