# Psych Report Table Maker (web)

Browser rewrite of the original VB.NET program. Everything runs client-side; data is stored in the
browser's IndexedDB and never sent anywhere (the page's Content-Security-Policy blocks network requests).

## Develop

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # scoring, table building, .docx output, legacy-XML import
npm run build    # static site in dist/ (relative paths: host anywhere, or open from a folder)
```

## Layout

| File | Role |
|---|---|
| `src/model.ts` | Data types (same tables as the old `tmDataSet`), built-in score types and default ranges |
| `src/scoring.ts` | Normal-curve percentiles, tail-aware rounding, range descriptors |
| `src/tableBuild.ts` | Fills a display table with one case's scores |
| `src/wordExport.ts` | Writes the `.docx` (`docx` library) |
| `src/importLegacy.ts` | Reads "Save All Data" `.xml` files from the old program |
| `src/store.ts` | In-memory store with debounced IndexedDB persistence |
| `src/ui/*` | One component per tab |

## Notes

- Built-in score types 1-6 and 8 and the default range labels are assumptions; importing an old export
  replaces them with your original definitions. Ids 7 (Percentile), 9 (No score) and 10 (Cumulative
  percentile) keep the meaning they had in the old code.
- The font in the Word file is only a name; Word substitutes if it is not installed on the reader's machine.
