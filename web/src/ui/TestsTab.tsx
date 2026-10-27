import { useState } from 'react'
import { LEVEL_LABELS, nextId } from '../model'
import { update, useDb } from '../store'
import { Check, Field, moveOrder } from './common'

export function TestsTab() {
  const db = useDb()
  const [batteryId, setBatteryId] = useState<number | null>(null)
  const [showHidden, setShowHidden] = useState(false)
  const battery = db.batteries.find(b => b.id === batteryId) ?? null
  const scales = battery ? db.scales.filter(s => s.batteryId === battery.id).sort((a, b) => a.orderId - b.orderId) : []

  const [newName, setNewName] = useState('')
  const [newLevel, setNewLevel] = useState(0)
  const [newType, setNewType] = useState(1)

  const addBattery = () => {
    const id = nextId(db.batteries)
    update(d => { d.batteries.push({ id, name: 'New test', abbreviation: '', hidden: false }) })
    setBatteryId(id)
  }

  const deleteBattery = () => {
    if (!battery) return
    const usedBy = db.personBatteries.filter(p => p.batteryId === battery.id)
    if (usedBy.length) return window.alert(`"${battery.name}" cannot be deleted until its scores are removed from ${usedBy.length} case record(s). You can hide it instead.`)
    const scaleIds = new Set(scales.map(s => s.id))
    const tables = [...new Set(db.displayTableItems.filter(i => scaleIds.has(i.scaleId)).map(i => db.displayTables.find(t => t.id === i.displayTableId)?.name))]
    if (tables.length) return window.alert(`"${battery.name}" cannot be deleted until its scales are removed from these display tables:\n${tables.join('\n')}`)
    if (!window.confirm(`Delete "${battery.name}" and its scales?`)) return
    update(d => {
      d.scales = d.scales.filter(s => s.batteryId !== battery.id)
      d.batteries = d.batteries.filter(b => b.id !== battery.id)
    })
    setBatteryId(null)
  }

  const addScale = () => {
    if (!battery || !newName.trim()) return
    update(d => {
      const id = nextId(d.scales)
      d.scales.push({ id, name: newName.trim(), batteryId: battery.id, level: newLevel, orderId: id, scoreTypeId: newType })
    })
    setNewName('')
  }

  const deleteScale = (id: number) => {
    const inTables = db.displayTableItems.filter(i => i.scaleId === id)
    const hasScores = db.personBatteryScales.some(s => s.scaleId === id && s.score != null)
    const msg = [
      inTables.length ? `It is used in ${inTables.length} display table row(s), which will also be removed.` : '',
      hasScores ? 'Scores entered for it will be deleted.' : '',
    ].filter(Boolean).join(' ')
    if (!window.confirm(`Delete this scale? ${msg}`)) return
    update(d => {
      const rowIds = new Set(d.displayTableItems.filter(i => i.scaleId === id).map(i => i.id))
      d.displayTableItemMarkers = d.displayTableItemMarkers.filter(m => !rowIds.has(m.displayTableItemId))
      d.displayTableItems = d.displayTableItems.filter(i => i.scaleId !== id)
      d.personBatteryScales = d.personBatteryScales.filter(s => s.scaleId !== id)
      d.scales = d.scales.filter(s => s.id !== id)
    })
  }

  const patchBattery = (patch: Partial<NonNullable<typeof battery>>) => update(d => { Object.assign(d.batteries.find(b => b.id === batteryId)!, patch) })

  return (
    <div className="split">
      <aside className="sidebar">
        <div className="toolbar"><button onClick={addBattery}>+ Add test</button><button onClick={deleteBattery} disabled={!battery}>Delete</button></div>
        <Check checked={showHidden} onChange={setShowHidden} label="Show hidden tests" />
        <ul className="list">
          {db.batteries.filter(b => showHidden || !b.hidden).sort((a, b) => a.name.localeCompare(b.name)).map(b => (
            <li key={b.id} className={b.id === batteryId ? 'active' : ''} onClick={() => setBatteryId(b.id)}>{b.name}{b.hidden ? ' (hidden)' : ''}</li>
          ))}
        </ul>
      </aside>
      <section className="main">
        {!battery && <p className="muted">Select or add a test (a "battery" of scales and subscales).</p>}
        {battery && (
          <>
            <h2>Test</h2>
            <div className="grid">
              <Field label="Full name"><input value={battery.name} onChange={e => patchBattery({ name: e.target.value })} /></Field>
              <Field label="Abbreviation"><input value={battery.abbreviation} onChange={e => patchBattery({ abbreviation: e.target.value })} /></Field>
            </div>
            <Check checked={battery.hidden} onChange={v => patchBattery({ hidden: v })} label="Hide this test from pick-lists" />

            <h2>Scales</h2>
            <div className="toolbar">
              <input placeholder="Scale name" value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => e.key === 'Enter' && addScale()} />
              <select value={newLevel} onChange={e => setNewLevel(Number(e.target.value))}>{LEVEL_LABELS.map((l, i) => <option key={l} value={i}>{l}</option>)}</select>
              <select value={newType} onChange={e => setNewType(Number(e.target.value))}>{db.scoreTypes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
              <button onClick={addScale} disabled={!newName.trim()}>Add scale</button>
            </div>
            <table className="data">
              <thead><tr><th>Name</th><th>Level</th><th>Score type</th><th /></tr></thead>
              <tbody>
                {scales.map(s => {
                  const patch = (p: Partial<typeof s>) => update(d => { Object.assign(d.scales.find(x => x.id === s.id)!, p) })
                  return (
                    <tr key={s.id}>
                      <td><input value={s.name} style={{ paddingLeft: 8 + 18 * s.level }} onChange={e => patch({ name: e.target.value })} /></td>
                      <td><select value={s.level} onChange={e => patch({ level: Number(e.target.value) })}>{LEVEL_LABELS.map((l, i) => <option key={l} value={i}>{l}</option>)}</select></td>
                      <td><select value={s.scoreTypeId} onChange={e => patch({ scoreTypeId: Number(e.target.value) })}>{db.scoreTypes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></td>
                      <td className="nowrap">
                        <button title="Move up" onClick={() => update(d => moveOrder(d.scales.filter(x => x.batteryId === battery.id), s.id, -1))}>↑</button>
                        <button title="Move down" onClick={() => update(d => moveOrder(d.scales.filter(x => x.batteryId === battery.id), s.id, 1))}>↓</button>
                        <button onClick={() => deleteScale(s.id)}>Delete</button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </>
        )}
      </section>
    </div>
  )
}
