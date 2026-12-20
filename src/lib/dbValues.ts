// Conversão de valores entre o formato que o app usa (herdado do PocketBase:
// textos vazios em vez de null, JSON às vezes como texto) e o banco Supabase.
import { SCHEMA, type ColumnKind } from './schema'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function columnsOf(table: string): Record<string, ColumnKind> {
  const cols = SCHEMA[table]
  if (!cols) throw new Error(`Tabela desconhecida: ${table}`)
  return cols
}

function toDbValue(kind: ColumnKind, value: unknown): unknown {
  if (value === undefined) return undefined
  switch (kind) {
    case 'uuid':
      if (value === null || value === '') return null
      return String(value)
    case 'number': {
      if (value === null || value === '') return 0
      const n = typeof value === 'number' ? value : Number(String(value).replace(',', '.'))
      return Number.isFinite(n) ? n : 0
    }
    case 'bool':
      if (typeof value === 'boolean') return value
      if (value === null || value === '') return false
      return value === 'true' || value === '1' || value === 1 || value === 'on'
    case 'json':
      if (typeof value === 'string') {
        if (value.trim() === '') return null
        try {
          return JSON.parse(value)
        } catch {
          return value
        }
      }
      return value
    case 'date':
      if (value === null || value === '') return null
      return value instanceof Date ? value.toISOString() : String(value)
    default:
      if (value === null) return ''
      return typeof value === 'string' ? value : String(value)
  }
}

/** Monta a linha para gravar: só colunas existentes, com os tipos certos. */
export function toDbRow(
  table: string,
  data: Record<string, unknown>,
  opts: { allowId?: boolean } = {},
): Record<string, unknown> {
  const cols = columnsOf(table)
  const row: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(data)) {
    if (key === 'created' || key === 'updated') continue
    if (key === 'id') {
      if (opts.allowId && typeof value === 'string' && UUID_RE.test(value)) row.id = value
      continue
    }
    const kind = cols[key]
    if (!kind) continue
    const v = toDbValue(kind, value)
    if (v !== undefined) row[key] = v
  }
  return row
}

/** Normaliza a linha lida: null vira '' / 0 / false, como o app espera. */
export function fromDbRow<T = Record<string, unknown>>(
  table: string,
  row: Record<string, unknown>,
): T {
  const cols = SCHEMA[table] || {}
  const out: Record<string, unknown> = { ...row, collectionName: table }
  for (const [key, kind] of Object.entries(cols)) {
    const v = out[key]
    if (v !== null && v !== undefined) continue
    if (!(key in out)) continue
    if (kind === 'text' || kind === 'uuid' || kind === 'date') out[key] = ''
    else if (kind === 'number') out[key] = 0
    else if (kind === 'bool') out[key] = false
  }
  return out as T
}
