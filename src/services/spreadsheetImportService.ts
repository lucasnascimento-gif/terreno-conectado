import type { SalesUnitItem } from '@/types/market'
import {
  parseSpreadsheetFile,
  parseCsvGrid,
  applyHeaderRow,
  detectHeaderRowIndex,
  guessColumnMapping,
  convertRowsToUnits,
  parseFlexibleNumber,
  normalizeHeader,
  type ColumnMapping,
} from './salesTableImportService'

// ==========================================
// Importação centrada na planilha: detecção automática da linha de cabeçalho,
// inferência de nome do empreendimento e prévia editável.
// ==========================================

export interface SmartColumnMapping {
  mapping: ColumnMapping
}

export interface ImportUnitRow extends SalesUnitItem {
  rowNumber: number
  statusRaw: string
}

export interface ImportPreview {
  developmentName: string
  cityName: string
  mapping: ColumnMapping
  units: ImportUnitRow[]
  pendingCount: number
  discardedEmpty: number
  discardedDuplicates: number
  totalRows: number
  availableCount: number
  soldCount: number
  reservedCount: number
}

/** Termos que identificam a linha de cabeçalho real da planilha */
const HEADER_TERMS = [
  'empreendimento',
  'unidade',
  'tipologia',
  'categoria',
  'm2',
  'm²',
  'area',
  'preco',
  'valor',
  'status',
  'bloco',
  'torre',
]

const SOLD_TERMS = ['vend', 'sold']
const RESERVED_TERMS = ['reserv']

/** Score de quantos termos de cabeçalho conhecidos a linha contém */
function headerScore(row: string[] | undefined): number {
  if (!row) return 0
  let score = 0
  for (const cell of row) {
    const n = normalizeHeader(cell)
    if (!n) continue
    if (HEADER_TERMS.some((t) => n === t || n.includes(t))) score++
  }
  return score
}

/**
 * Varre as primeiras linhas do arquivo procurando a linha de cabeçalho real
 * (ex.: "TABELA RESIDENCIAL MIRAGGIO" vem ANTES de EMPREENDIMENTO | BLOCO | ...).
 * Empate: menor índice vence. Sem candidato claro: linha 1.
 */
export function detectHeaderRow(rows: string[][]): number {
  let best = 0
  let bestScore = 0
  const limit = Math.min(rows.length, 15)
  for (let i = 0; i < limit; i++) {
    const score = headerScore(rows[i])
    if (score > bestScore) {
      best = i
      bestScore = score
    }
  }
  // Exige pelo menos 3 colunas reconhecidas para não confundir com linha de dados
  return bestScore >= 3 ? best : 0
}

/**
 * Nome "válido" para inferência: texto com pelo menos uma letra, ignorando
 * células puramente numéricas/zero (ex.: "0", "123" ou "0" residual de célula
 * vazia/zerada capturada na coluna EMPREENDIMENTO).
 */
export function isLikelyDevelopmentName(value: string): boolean {
  const v = value.trim()
  if (!v) return false
  // Descarta valores puramente numéricos (inclui "0", "0,00", "123", "-")
  if (/^-?[\d.,]+$/.test(v)) return false
  // Exige ao menos uma letra
  return /[a-zA-ZÀ-ÿ]/.test(v)
}

/** Extrai o nome do empreendimento da coluna EMPREENDIMENTO (valor mais frequente) */
export function inferDevelopmentName(rows: string[][], devCol: number): string {
  if (devCol < 0) return ''
  const counts = new Map<string, number>()
  for (const row of rows) {
    const val = row?.[devCol]?.trim()
    if (!val) continue
    if (!isLikelyDevelopmentName(val)) continue
    counts.set(val, (counts.get(val) || 0) + 1)
  }
  let best = ''
  let bestCount = 0
  for (const [name, count] of counts) {
    if (count > bestCount) {
      best = name
      bestCount = count
    }
  }
  return best
}

/**
 * Título mesclado antes do cabeçalho também serve como pista do nome
 * (ex.: "TABELA RESIDENCIAL MIRAGGIO" → "RESIDENCIAL MIRAGGIO")
 */
export function stripTableWord(name: string): string {
  return name
    .replace(/tabela\s*(residencial|de\s*pre[çc]os?)?\s*(de|do)?\s*/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

/**
 * Classifica a unidade pelo Status de forma estrita:
 * Apenas "VENDIDO" ou "VENDIDA" (case-insensitive com trim) → vendida
 * "RESERVADO" ou "RESERVADA" → reservada
 * Célula vazia, "Disponível" ou qualquer outro texto → disponivel
 */
export function normalizeCategory(rawStatus: string): SalesUnitItem['status'] {
  const s = normalizeHeader(rawStatus)
  if (s === 'vendido' || s === 'vendida' || /^vendid[oa]s?$/.test(s)) {
    return 'vendida'
  }
  if (s === 'reservado' || s === 'reservada' || /^reservad[oa]s?$/.test(s)) {
    return 'reservada'
  }
  return 'disponivel'
}

export function emptySmartMapping(): ColumnMapping {
  return {
    category: -1,
    typology: -1,
    private_area: -1,
    table_price: -1,
    promotional_price: -1,
    sold_price: -1,
    unit_identifier: -1,
    status: -1,
    block: -1,
    development: -1,
  }
}

/**
 * Constrói a prévia completa da importação a partir da grade bruta:
 * aplica a linha de cabeçalho, infere mapeamento, nome, unidades e contagens.
 */
export function buildImportPreview(
  grid: string[][],
  headerRowIndex: number,
  defaultCategory = 'Residencial',
): ImportPreview {
  const safeRows = grid.filter((r) => Array.isArray(r) && r.some((c) => (c || '').trim()))

  // 1) Cabeçalho (detectado automaticamente ou escolhido pelo usuário)
  const sheet = applyHeaderRow({ rows: safeRows }, headerRowIndex)
  const mapping = guessColumnMapping(sheet.headers)

  // 2) Nome do empreendimento: coluna EMPREENDIMENTO > título acima do cabeçalho > arquivo
  // Remove resíduo numérico isolado no fim do nome (ex.: "RESIDENCIAL MIRAGGIO 0"
  // — célula vazia/zerada capturada junto do nome).
  const stripNumericResidue = (name: string): string =>
    name
      .replace(/(?:[\s/|•\-–—]+|^)0+(?:[.,]0+)?\s*$/i, '')
      .replace(/\s{2,}/g, ' ')
      .trim()
  const fromColumn = stripNumericResidue(inferDevelopmentName(safeRows, mapping.development))
  const titleRow = headerRowIndex > 0 ? safeRows[0] : undefined
  const titleRaw = titleRow ? stripTableWord(titleRow.find((c) => (c || '').trim()) || '') : ''
  const fromTitle = isLikelyDevelopmentName(titleRaw) ? stripNumericResidue(titleRaw) : ''
  const developmentName = fromColumn || fromTitle || 'Empreendimento'

  // 3) Unidades: convertidas com classificação por status
  const units = convertRowsToUnits(sheet.rows, mapping, defaultCategory, '')
  const importRows: ImportUnitRow[] = units.map((u, i) => {
    const rowData = sheet.rows[i]
    return {
      ...u,
      rowNumber: i + 1,
      statusRaw: rowData ? (rowData[mapping.status] || '').trim() : '',
    }
  })

  // 4) Contagens: pendentes (sem metragem ou sem preço), vazias, duplicadas e por status
  const seen = new Set<string>()
  let duplicates = 0
  let pendingCount = 0
  let availableCount = 0
  let soldCount = 0
  let reservedCount = 0

  for (const u of importRows) {
    const key = `${u.unit_identifier}|${u.private_area}|${u.table_price || ''}|${u.sold_price || ''}`
    if (seen.has(key)) duplicates++
    else seen.add(key)
    const hasPrice = (u.table_price || 0) > 0 || (u.sold_price || 0) > 0
    if (!hasPrice || u.private_area <= 0) pendingCount++

    if (u.status === 'vendida') {
      soldCount++
    } else if (u.status === 'reservada') {
      reservedCount++
    } else {
      availableCount++
    }
  }

  // Linhas totalmente vazias (presentes na grade, sem célula preenchida)
  const discardedEmpty = grid.length - safeRows.length

  return {
    developmentName,
    cityName: '',
    mapping,
    units: importRows,
    pendingCount,
    discardedEmpty,
    discardedDuplicates: duplicates,
    totalRows: safeRows.length,
    availableCount,
    soldCount,
    reservedCount,
  }
}

/** Converte a prévia em unidades finais (já classificadas por status) */
export function previewToUnits(preview: ImportPreview): SalesUnitItem[] {
  return preview.units.map(({ rowNumber: _r, statusRaw: _s, ...rest }) => rest)
}

/**
 * Reconstrói a lista de unidades e contagens de uma prévia quando o mapeamento de colunas é alterado manualmente.
 */
export function recomputePreviewUnits(
  grid: string[][],
  headerRowIndex: number,
  mapping: ColumnMapping,
  defaultCategory = 'Residencial',
): Pick<
  ImportPreview,
  | 'units'
  | 'pendingCount'
  | 'discardedDuplicates'
  | 'totalRows'
  | 'availableCount'
  | 'soldCount'
  | 'reservedCount'
> {
  const safeRows = grid.filter((r) => Array.isArray(r) && r.some((c) => (c || '').trim()))
  const sheet = applyHeaderRow({ rows: safeRows }, headerRowIndex)
  const units = convertRowsToUnits(sheet.rows, mapping, defaultCategory, '')

  const importRows: ImportUnitRow[] = units.map((u, i) => {
    const rowData = sheet.rows[i]
    return {
      ...u,
      rowNumber: i + 1,
      statusRaw: rowData ? (rowData[mapping.status] || '').trim() : '',
    }
  })

  const seen = new Set<string>()
  let duplicates = 0
  let pendingCount = 0
  let availableCount = 0
  let soldCount = 0
  let reservedCount = 0

  for (const u of importRows) {
    const key = `${u.unit_identifier}|${u.private_area}|${u.table_price || ''}|${u.sold_price || ''}`
    if (seen.has(key)) duplicates++
    else seen.add(key)
    const hasPrice = (u.table_price || 0) > 0 || (u.sold_price || 0) > 0
    if (!hasPrice || u.private_area <= 0) pendingCount++

    if (u.status === 'vendida') {
      soldCount++
    } else if (u.status === 'reservada') {
      reservedCount++
    } else {
      availableCount++
    }
  }

  return {
    units: importRows,
    pendingCount,
    discardedDuplicates: duplicates,
    totalRows: safeRows.length,
    availableCount,
    soldCount,
    reservedCount,
  }
}

/** Conversão de número tolerante reexportada para uso no modal */
export { parseFlexibleNumber }
