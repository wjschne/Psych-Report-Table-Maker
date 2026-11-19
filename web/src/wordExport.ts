import {
  AlignmentType, BorderStyle, Document, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType,
} from 'docx'
import type { Db } from './model'
import type { ResolvedTable } from './tableBuild'
import { noteText, printableRows } from './tableBuild'

// Column widths (twips) carried over from the original program; they sum to 9602 when all four columns show.
const W = { scale: 5502, score: 894, percentile: 1346, range: 1860 }
const none = { style: BorderStyle.NONE, size: 0, color: 'auto' }
const line = { style: BorderStyle.SINGLE, size: 8, color: '000000' }
/** Thin light-gray rule for lines inside the table body (size is in eighths of a point). */
const thin = { style: BorderStyle.SINGLE, size: 4, color: 'BFBFBF' }
type Rule = typeof line | typeof thin | null

function cell(text: string, o: { bold: boolean; italic: boolean; size: number; align: (typeof AlignmentType)[keyof typeof AlignmentType]; indent?: number; above: Rule; below: Rule; width: number }) {
  return new TableCell({
    width: { size: o.width, type: WidthType.DXA },
    borders: { top: o.above ?? none, bottom: o.below ?? none, left: none, right: none },
    margins: { top: 60, bottom: 60, left: 60, right: 60 },
    children: [new Paragraph({
      alignment: o.align,
      indent: o.indent ? { left: o.indent } : undefined,
      children: [new TextRun({ text, bold: o.bold, italics: o.italic, size: o.size * 2 })],
    })],
  })
}

/** Build a .docx (as a Blob) holding the given tables, one per page. */
export async function buildWordDocument(db: Db, tables: ResolvedTable[]): Promise<Blob> {
  const font = db.settings.font
  const children: (Paragraph | Table)[] = [
    new Paragraph({ heading: 'Heading1', children: [new TextRun({ text: db.settings.documentTitle, bold: true, size: 28 })] }),
  ]

  for (const t of tables) {
    const { table } = t
    const cols = [
      { key: 'label', width: W.scale, header: table.firstColumnHeader || 'Scale', align: AlignmentType.LEFT },
      ...(table.score ? [{ key: 'score', width: W.score, header: 'Score', align: AlignmentType.CENTER }] : []),
      ...(table.percentile ? [{ key: 'percentile', width: W.percentile, header: 'Percentile', align: AlignmentType.CENTER }] : []),
      ...(table.range ? [{ key: 'range', width: W.range, header: 'Range', align: AlignmentType.CENTER }] : []),
    ] as { key: 'label' | 'score' | 'percentile' | 'range'; width: number; header: string; align: (typeof AlignmentType)[keyof typeof AlignmentType] }[]

    children.push(new Paragraph({ pageBreakBefore: true, children: [] }))
    if (table.title) {
      children.push(new Paragraph({ children: [new TextRun({ text: table.title, bold: true, size: 28 })] }))
    }

    const header = new TableRow({
      tableHeader: true,
      children: cols.map(c => cell(c.header, { bold: true, italic: false, size: 12, align: c.align, above: line, below: line, width: c.width })),
    })
    const rows = printableRows(t, db.settings.omitUnscored)
    const body = rows.map((r, i) => {
      // Lines touching the header or the table's bottom edge stay black; lines between body rows are thin gray.
      const above = r.item.borderAbove ? (i === 0 ? line : thin) : null
      const below = r.item.borderBelow ? (i === rows.length - 1 ? line : thin) : null
      return new TableRow({
        children: cols.map(c => cell(r[c.key as keyof typeof r] as string, {
          bold: r.item.bold, italic: r.item.italic, size: r.item.size || 12, align: c.align,
          indent: c.key === 'label' ? 240 * r.item.level : undefined,
          above, below, width: c.width,
        })),
      })
    })

    children.push(new Table({
      width: { size: cols.reduce((s, c) => s + c.width, 0), type: WidthType.DXA },
      columnWidths: cols.map(c => c.width),
      borders: { top: line, bottom: line, left: none, right: none, insideHorizontal: none, insideVertical: none },
      rows: [header, ...body],
    }))

    if (table.note) {
      children.push(new Paragraph({ children: [new TextRun({ text: 'Note', italics: true, size: 20 }), new TextRun({ text: `: ${noteText(table.note)}`, size: 20 })] }))
    }
    for (const m of t.markers) {
      children.push(new Paragraph({ children: [new TextRun({ text: `${m.symbol} ${m.meaning}`, size: 20 })] }))
    }
  }

  const doc = new Document({
    styles: { default: { document: { run: { font, size: 24 } } } },
    sections: [{ children }],
  })
  return Packer.toBlob(doc)
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
