import {
  AlignmentType, BorderStyle, Document, LineRuleType, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType,
} from 'docx'
import type { Db, PaperSize } from './model'
import type { ResolvedTable } from './tableBuild'
import { noteText, printableRows } from './tableBuild'

const TABLE_TITLE_STYLE = 'TableTitle'
const TABLE_NOTE_STYLE = 'TableNote'

/** Word measures in twips: 1440 per inch. */
const inches = (n: number) => Math.round(n * 1440)

/**
 * Page size and column widths for each paper size. With Word's default 1-inch margins, the four
 * columns fill the text width exactly: 6.5 in on US Letter, 6.27 in on A4 (only the first column narrows).
 */
export const PAPER: Record<PaperSize, { page: { width: number; height: number }; cols: { scale: number; score: number; percentile: number; range: number } }> = {
  letter: {
    page: { width: inches(8.5), height: inches(11) },
    cols: { scale: inches(3.5), score: inches(0.6), percentile: inches(0.9), range: inches(1.5) },
  },
  a4: {
    page: { width: 11906, height: 16838 }, // 210 × 297 mm
    cols: { scale: inches(3.27), score: inches(0.6), percentile: inches(0.9), range: inches(1.5) },
  },
}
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
  const paper = PAPER[db.settings.paperSize] ?? PAPER.letter
  const W = paper.cols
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
      children.push(new Paragraph({ style: TABLE_TITLE_STYLE, children: [new TextRun({ text: table.title, size: 28 })] }))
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
      children.push(new Paragraph({ style: TABLE_NOTE_STYLE, children: [new TextRun({ text: 'Note', italics: true }), new TextRun({ text: `: ${noteText(table.note)}` })] }))
    }
    for (const m of t.markers) {
      children.push(new Paragraph({ style: TABLE_NOTE_STYLE, children: [new TextRun({ text: `${m.symbol} ${m.meaning}` })] }))
    }
  }

  const doc = new Document({
    styles: {
      default: { document: { run: { font, size: 24 } } },
      paragraphStyles: [{
        // "Table Title": bold, 2 pt after, Outline Level 1 so titles show in Word's Navigation pane.
        id: TABLE_TITLE_STYLE, name: 'Table Title', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { bold: true },
        paragraph: { spacing: { after: 40 }, outlineLevel: 0 }, // twips (20 per pt); OOXML levels are 0-based
      }, {
        // "Table Note": the note and marker lines under each table — 10 pt, single spaced, no indent.
        id: TABLE_NOTE_STYLE, name: 'Table Note', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { size: 20 }, // half-points
        paragraph: {
          spacing: { line: 240, lineRule: LineRuleType.AUTO }, // 240 = single
          indent: { left: 0, right: 0, firstLine: 0 },
        },
      }],
    },
    sections: [{
      properties: {
        page: {
          size: paper.page,
          margin: { top: inches(1), bottom: inches(1), left: inches(1), right: inches(1) },
        },
      },
      children,
    }],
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
