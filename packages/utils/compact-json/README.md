# compact-json

Read utilities for the `format=compact-json` responses of data-fair's `/lines`, a strict checker of the format's contract, and the recommended in-memory shapes for their rows (row arrays read by index, an accessor class), with the measured trade-offs of the alternatives studied. Dependency-less, for the browser and Node.js ≥ 22.

| Import path | Exports |
| --- | --- |
| `@data-fair/lib-utils/compact-json/iterate.js` | `iterateCompactJson`, types `CompactJsonHead`, `CompactJsonRows` |
| `@data-fair/lib-utils/compact-json/stream.js` | `readCompactJson`, type `CompactJsonStream` |
| `@data-fair/lib-utils/compact-json/check.js` | `checkCompactJson` |
| `@data-fair/lib-utils/compact-json/rows.js` | `columnIndex`, `rowClass`, `withAccessors`, `rowArray`, types `CompactRow`, `CompactRowClass` |

## The format

One JSON document whose rows are arrays of values in the order of `columns`, one row per line:

```
{"total":3,"columns":
["commune","population","actif"],"rows":[
["Nantes",323204,true],
["Brest",139926,false],
["Vannes",54420,true]
],"next":"https://…/lines?format=compact-json&after=…"}
```

- `\n` only separates lines (the values escape theirs). The header is every line up to the one ending with `"rows":[`; then one row per line, followed by `,` except the last; a missing value is `null`.
- The last line is `]` followed by the keys known at the end (`next`, and `total` when the count is approximate) and `}`.
- If the server fails while streaming, it cuts the connection: the document is not valid JSON, it ends before its last line. Treat such a response as a 500 (retry later, or with a smaller page); the detail is only in the server's logs.

A whole page is valid JSON, `JSON.parse` reads it. The readers add the iteration of the rows without holding them, and for a stream the detection of a cut body and the refusal of what a v1 reader must not interpret (a `dicts` key, a column that is not a string).

The numbered rules a consumer can rely on, what is not contractual and how the format evolves: [the compact-json contract](https://github.com/data-fair/data-fair/blob/master/docs/architecture/compact-json.md).

## Checking a body

```ts
import { checkCompactJson } from '@data-fair/lib-utils/compact-json/check.js'

checkCompactJson(text) // returns for a complete document
// throws Error('compact-json line <n>: …') on the first line that breaks the contract, a cut body included (a JSON.parse error is forwarded with its line)
```

Synchronous, on the whole text: for a producer's tests (every response its api tests fetch) and for anyone validating a body. It checks the layout of the lines, the row lengths and where the envelope keys are, not what the contract leaves open (page size, which keys, whitespace inside a line, number formatting).

## Reading

**A whole page, every row in memory** (a table page): no helper, a complete page is plain JSON. `$fetch`, `res.json()` or `JSON.parse` give `{ columns, rows, total?, next? }`, the fastest. A body cut by a server failure mid-stream makes the read reject: treat it as a 500.

**A whole text, rows iterated** (a large page whose rows are consumed once: an aggregation, a conversion): the header first, then each row parsed when the loop reaches it, so the rows are never all held. It expects the text of a successful, complete response.

```ts
import { iterateCompactJson } from '@data-fair/lib-utils/compact-json/iterate.js'

const page = iterateCompactJson(await res.text()) // columns, total when exact
for (const row of page.rows) { … }
page.next                                         // the keys of the last line, once the loop is over
```

**A stream** (a large export, a progressive display), from a fetch body or any async iterable of text chunks, the rows as they arrive.

```ts
import { readCompactJson } from '@data-fair/lib-utils/compact-json/stream.js'

const page = await readCompactJson(res.body!) // resolves once the header is read
for await (const row of page.rows) { … }      // break cancels the body
page.next
```

- A cut body (the source ends or fails before the last line, a row that does not parse) throws `Error('compact-json: the response was cut')` with `status: 500` and the failure as `cause`. The caller's own abort (a rejection named `AbortError`) passes through as is.
- It refuses what this version must not interpret: a `dicts` key, a column that is not a string.

## Holding the rows: the recommended shapes

### 1. Row arrays, direct iteration

The arrays given by the reader, read by index. The fastest to build and to scan, and the least memory of the shapes provided.

```ts
import { columnIndex } from '@data-fair/lib-utils/compact-json/rows.js'

const idx = columnIndex(page.columns) // { commune: 0, population: 1, actif: 2 }
for (const row of page.rows) total += row[idx.population] ?? 0
```

Use it for scans, aggregations, charts and maps: code that reads a few columns of many rows.

### 2. Row arrays + accessor class

Each row array wrapped in a small object whose class has one getter per column: `row.commune` reads `array[0]`. Code written for the objects of `format=json` keeps working, the values are not duplicated.

```ts
import { rowClass, withAccessors, rowArray } from '@data-fair/lib-utils/compact-json/rows.js'

type Commune = { commune: string, population: number, actif: boolean }
const communes = withAccessors<Commune>(page.rows, page.columns)
communes[0].commune // 'Nantes'
communes[0].toJSON() // { commune: 'Nantes', population: 323204, actif: true }, null values omitted
communes[0][rowArray] // the row array itself

// or build the class yourself: once per page (per columns), never once per row
const Row = rowClass<Commune>(page.columns)
const row = new Row(page.rows[0])
Row.columns // ['commune', 'population', 'actif']
```

Use it where the rows are handed to code that reads properties by name (templates, tables, existing helpers).

**Pitfall: the getters live on the prototype**, they are not own properties of the row. `Object.keys(row)` is `[]`, `{ ...row }` and `Object.assign({}, row)` copy no column, `for…in` and `Object.entries` see none. Enumerate `Row.columns` (static) or call `row.toJSON()` for a plain object; `JSON.stringify(row)` calls `toJSON()` and gives the object of `format=json`. Rows are deliberately not iterable (no `Symbol.iterator`): a row is not an array. The row array is held under the `rowArray` symbol, so no column collides with it; a column named `toJSON` is refused. A column named after a member of `Object.prototype` (`toString`, `valueOf`, `hasOwnProperty`, `isPrototypeOf`…) shadows that member on the row: with a `toString` or `valueOf` column, `String(row)` and `` `${row}` `` throw, and `row.hasOwnProperty(…)` is not a function (use `Object.hasOwn`). Columns named `constructor` and `__proto__` are safe: the getter returns the value, and `instanceof`, `Object.getPrototypeOf` and `toJSON()` still work.


### In Vue

Wrap held rows with `markRaw` (`shallowRef` for the list), or keep them out of deep reactivity: otherwise Vue makes a proxy of every row it reaches, which costs memory and makes every read go through a trap.

```ts
const communes = shallowRef(markRaw(withAccessors<Commune>(rows, columns)))
```


## Studied, not provided

Measured below, kept out of this module until a real use validates them; each is a few lines of the caller's code.

- **Columnar**: one array per column, a `Float64Array` for an all-number column, read through a moving view with the getters of the accessor class. The least memory, at the cost of a transposition, and reads no faster than the accessors.
- **Interned strings**: the equal strings of each column made to share one instance (one `Map` per column): retained memory drops a third on real data, at ~3 µs per row of build time.
- **Lazy**: for a large page of which only a few rows are ever shown (a table with virtual scroll), keep the page's text and the offsets of its lines in a `Uint32Array` (about a millisecond for 100,000 rows), and `JSON.parse` a row's slice when it is shown. The memory held is the text only; drop it once most rows were read.

## Comparison

Measured on 8 real open-data pages (28 to 135 columns, 5,000 rows each, 40,000 rows in total), Node 24, each variant of each page in its own process. Totals over the 8 pages; retained heap is the heap held by the structure once the response text is released, build time the median of 5 builds, read time the mean of 5 scans after 2 warm-up scans.

| shape | retained heap | build (parse + shape) | read every cell |
|---|---|---|---|
| objects from `JSON.parse` of the classic JSON format | 70.9 MB | 166 ms | 110 ms |
| row arrays rebuilt into plain objects (not recommended) | 163.9 MB | 271 ms | 54 ms |
| **row arrays (direct iteration)** | 56.1 MB | 92 ms | 11.5 ms |
| **row arrays + accessor class** | 57.5 MB | 95 ms | 51 ms |
| row arrays + accessor class + interned strings | 38.7 MB | 229 ms | 49 ms |
| column-ordered JSON document parsed as is | 51.8 MB | 101 ms | 59 ms |
| columnar (transposed, Float64Array for numeric columns) | 47.6 MB | 169 ms | 58 ms |
| columnar + interned strings | 28.8 MB | 271 ms | 55 ms |

Why:

- **Rebuilt objects** get one hidden class per pattern of missing values (null values omitted), and an object of more than ~16 properties built that way falls into dictionary mode: the costliest shape by far. The objects of `JSON.parse` fare better because the parser builds them with shared hidden classes, but they still repeat every key's slot in every row.
- **Row arrays** mix types, so V8 stores them as arrays of pointers and boxes every number that is not a small integer; an accessor costs one small object per row (+2.5%) and a getter call per read.
- **A numeric column** can be stored unboxed in a `Float64Array`: that is the gain of the columnar shape, together with one array header per column instead of per row.
- **Strings** gain nothing from the layout, only from interning.

Why compact-json is row-ordered on the wire: a column-ordered document cannot be streamed line by line (the server would hold the whole page before writing its first column), and parsed as is it saved only 8% of memory over the row arrays. A columnar shape, if one is ever worth it, is built client-side from the rows.
