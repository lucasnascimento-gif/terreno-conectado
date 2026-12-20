import JSZip from 'jszip'
import type { SalesUnitItem } from '@/types/market'

export interface RawParsedSheet {
  headers: string[]
  rows: string[][]
}

export interface ColumnMapping {
  category: number // índice da coluna de categoria (-1 se não mapeado)
  typology: number // índice da tipologia
  private_area: number // índice da área privativa m²
  table_price: number // índice do preço de tabela
  promotional_price: number // índice do preço promocional
  sold_price: number // índice do preço vendido
  unit_identifier: number // índice do identificador (ex: Apto 101)
  status: number // índice do status
  block?: number // índice da coluna BLOCO/TORRE (opcional)
  development?: number // índice da coluna EMPREENDIMENTO (opcional)
  floor?: number // índice da coluna ANDAR (opcional; vazio repete o andar de cima)
  final?: number // índice da coluna FINAL (opcional; "1 e 8" = duas unidades)
}

/**
 * Converte valor textual brasileiro/americano em número de forma resiliente
 * Ex: "R$ 450.000,00" -> 450000; "212990" -> 212990; "40.78" -> 40.78;
 * "58,5" -> 58.5; "65.5 m²" -> 65.5
 */
export function parseFlexibleNumber(val: unknown): number {
  if (typeof val === 'number') return isNaN(val) ? 0 : val
  if (!val) return 0
  let str = String(val).trim()
  // Remover moeda, m², espaços
  str = str.replace(/[R$\s\u00A0m²]/gi, '')
  if (!str) return 0
  // Valores sem separador com 4+ dígitos não têm decimal (ex: "212990")
  const hasDot = str.includes('.')
  const hasComma = str.includes(',')
  if (hasDot && hasComma) {
    // O último separador encontrado é o decimal; os demais são milhar
    if (str.lastIndexOf(',') > str.lastIndexOf('.')) {
      // Formato BR: 450.000,00
      str = str.replace(/\./g, '').replace(/,/g, '.')
    } else {
      // Formato US: 1,234.56
      str = str.replace(/,/g, '')
    }
  } else if (hasComma) {
    // Apenas vírgula: 58,5 (decimal) — mas "1,234" com 3 dígitos após é milhar
    const parts = str.split(',')
    if (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3) {
      str = str.replace(/,/g, '')
    } else {
      str = str.replace(/,/g, '.')
    }
  } else if (hasDot) {
    // Apenas ponto: 40.78 (decimal) — mas "205.990" com exatamente 3 dígitos após é milhar
    const parts = str.split('.')
    if (parts.length === 2 && parts[1].length === 3 && /^\d+$/.test(parts[0])) {
      str = str.replace(/\./g, '')
    }
  }
  const num = parseFloat(str)
  return isNaN(num) ? 0 : num
}

/**
 * Parse simples e robusto de CSV suportando aspas e múltiplos delimitadores (; , \t)
 */
export function parseCsvGrid(text: string): string[][] {
  // Limpar BOM se houver
  const clean = text.replace(/^\uFEFF/, '')
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0)
  if (lines.length === 0) return []

  // Detectar delimitador baseado na primeira linha
  const firstLine = lines[0]
  const countSemi = (firstLine.match(/;/g) || []).length
  const countComma = (firstLine.match(/,/g) || []).length
  const countTab = (firstLine.match(/\t/g) || []).length

  let delim = ';'
  if (countTab > countSemi && countTab > countComma) delim = '\t'
  else if (countComma > countSemi) delim = ','

  const parseLine = (line: string): string[] => {
    const res: string[] = []
    let curr = ''
    let inQuotes = false

    for (let i = 0; i < line.length; i++) {
      const char = line[i]
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          curr += '"'
          i++
        } else {
          inQuotes = !inQuotes
        }
      } else if (char === delim && !inQuotes) {
        res.push(curr.trim())
        curr = ''
      } else {
        curr += char
      }
    }
    res.push(curr.trim())
    return res
  }

  return lines.map(parseLine)
}

export function parseCsvText(text: string, headerRowIndex?: number): RawParsedSheet {
  return applyHeaderRow({ rows: parseCsvGrid(text) }, headerRowIndex)
}

/** Normaliza texto para comparação de cabeçalhos (sem acento, minúsculo) */
export function normalizeHeader(s: string): string {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Termos conhecidos de cabeçalho de tabela de vendas (pt-BR).
 * Uma linha cujas células contenham vários desses termos é o cabeçalho real.
 */
export const HEADER_KEYWORDS = [
  'empreendimento',
  'unidade',
  'tipologia',
  'quarto',
  'dormitorio',
  'dorm',
  'm2',
  'area',
  'metragem',
  'status',
  'situacao',
  'preco',
  'valor',
  'bloco',
  'torre',
  'vaga',
  'categoria',
  'condicao',
  'tabela',
  'venda',
  'disponivel',
]

/** Heurística: quantos "pontos" uma linha tem para ser o cabeçalho */
function headerScore(cells: string[]): number {
  let score = 0
  let filled = 0
  cells.forEach((c) => {
    const v = String(c || '').trim()
    if (!v) return
    filled++
    if (v.length > 40) return
    if (HEADER_KEYWORDS.some((k) => normalizeHeader(v).includes(k))) score += 2
  })
  // Cabeçalho tem várias células curtas preenchidas, sem valores numéricos de preço
  if (filled >= 3) score += 1
  return score
}

/**
 * Detecta em qual linha (0-based) está o cabeçalho real da planilha.
 * Varre as primeiras linhas procurando termos conhecidos (EMPREENDIMENTO,
 * UNIDADE, Tipologia, m², Status, PREÇO...) — planilhas reais costumam ter
 * uma linha de título mesclada antes do cabeçalho.
 */
export function detectHeaderRowIndex(sheet: { rows: string[][] }): number {
  let bestIdx = 0
  let bestScore = -1
  const limit = Math.min(sheet.rows.length, 15)
  for (let i = 0; i < limit; i++) {
    const score = headerScore(sheet.rows[i])
    if (score > bestScore) {
      bestScore = score
      bestIdx = i
    }
  }
  return bestScore >= 3 ? bestIdx : 0
}

/**
 * Aplica a linha de cabeçalho escolhida em uma planilha já parseada.
 * Linhas anteriores ao cabeçalho são descartadas (títulos mesclados etc.);
 * headers = linha escolhida; rows = as linhas de dados seguintes.
 */
export function applyHeaderRow(
  sheet: { rows: string[][] },
  headerRowIndex?: number,
): RawParsedSheet {
  const rows = sheet.rows || []
  const idx = headerRowIndex !== undefined ? headerRowIndex : detectHeaderRowIndex({ rows })
  const safeIdx = Math.max(0, Math.min(idx, Math.max(rows.length - 1, 0)))
  const width = rows.reduce((m, r) => Math.max(m, r.length), 0)
  const headerLine = rows[safeIdx] || []
  const headers = Array.from({ length: width }, (_, i) => (headerLine[i] || '').trim())
  const dataRows = rows.slice(safeIdx + 1)
  return { headers, rows: dataRows }
}

/**
 * Leitor nativo de XLSX via JSZip e XML de planilhas Office Open XML
 * Sem dependências externas pesadas (usa apenas jszip já presente no package.json).
 */
export async function parseXlsxGrid(file: File): Promise<string[][]> {
  const arrayBuffer = await file.arrayBuffer()
  const zip = await JSZip.loadAsync(arrayBuffer)

  // 1. Ler sharedStrings.xml (se existir)
  const sharedStringsXml = await zip.file('xl/sharedStrings.xml')?.async('string')
  const sharedStrings: string[] = []
  if (sharedStringsXml) {
    const parser = new DOMParser()
    const doc = parser.parseFromString(sharedStringsXml, 'application/xml')
    const siElements = doc.getElementsByTagName('si')
    for (let i = 0; i < siElements.length; i++) {
      const si = siElements[i]
      const tElements = si.getElementsByTagName('t')
      let text = ''
      for (let j = 0; j < tElements.length; j++) {
        text += tElements[j].textContent || ''
      }
      sharedStrings.push(text)
    }
  }

  // 2. Ler primeira planilha: sheet1.xml
  const sheetXml =
    (await zip.file('xl/worksheets/sheet1.xml')?.async('string')) ||
    (await zip.file(/xl\/worksheets\/sheet.*\.xml/i)[0]?.async('string'))

  if (!sheetXml) {
    throw new Error('Nenhuma planilha encontrada dentro do arquivo Excel (.xlsx)')
  }

  const parser = new DOMParser()
  const doc = parser.parseFromString(sheetXml, 'application/xml')
  const rowElements = doc.getElementsByTagName('row')

  const parsedRows: string[][] = []

  const colLetterToIndex = (col: string): number => {
    let index = 0
    for (let i = 0; i < col.length; i++) {
      index = index * 26 + (col.charCodeAt(i) - 64)
    }
    return index - 1
  }

  for (let r = 0; r < rowElements.length; r++) {
    const rowEl = rowElements[r]
    const cElements = rowEl.getElementsByTagName('c')
    const rowValues: string[] = []

    for (let c = 0; c < cElements.length; c++) {
      const cell = cElements[c]
      const rAttr = cell.getAttribute('r') || ''
      const colLetters = rAttr.replace(/[0-9]/g, '')
      const colIdx = colLetters ? colLetterToIndex(colLetters) : c

      const type = cell.getAttribute('t')
      const vEl = cell.getElementsByTagName('v')[0]
      let value = vEl ? vEl.textContent || '' : ''

      if (type === 's') {
        const strIdx = parseInt(value, 10)
        value = sharedStrings[strIdx] !== undefined ? sharedStrings[strIdx] : value
      } else if (type === 'inlineStr') {
        const isEl = cell.getElementsByTagName('is')[0]
        value = isEl ? isEl.textContent || '' : ''
      }

      while (rowValues.length < colIdx) {
        rowValues.push('')
      }
      rowValues[colIdx] = value.trim()
    }

    if (rowValues.some((v) => v.length > 0)) {
      parsedRows.push(rowValues)
    }
  }

  return parsedRows
}

/** Lê o arquivo (XLSX ou CSV) devolvendo a grade bruta, sem definir cabeçalho */
export async function parseSpreadsheetFile(
  file: File,
): Promise<{ rows: string[][]; sourceType: 'import_csv' | 'import_excel' }> {
  if (/\.xlsx$/i.test(file.name)) {
    return { rows: await parseXlsxGrid(file), sourceType: 'import_excel' }
  }
  return { rows: parseCsvGrid(await file.text()), sourceType: 'import_csv' }
}

/**
 * Lê o XLSX aplicando a linha de cabeçalho (detectada automaticamente ou
 * indicada manualmente via headerRowIndex).
 */
export async function parseXlsxFile(file: File, headerRowIndex?: number): Promise<RawParsedSheet> {
  const grid = await parseXlsxGrid(file)
  if (grid.length === 0) return { headers: [], rows: [] }
  return applyHeaderRow({ rows: grid }, headerRowIndex)
}

/**
 * Sugere mapeamento inteligente com base nos nomes das colunas em português
 */
export function guessColumnMapping(headers: string[]): ColumnMapping {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '')

  const mapping: ColumnMapping = {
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
    floor: -1,
    final: -1,
  }

  // Colunas que têm "valor"/"preço" no nome mas não são o preço da unidade
  const NOT_UNIT_PRICE = /(m2|metro|fin|financ|dif|entrada|ato|parcela|mensal|anual|renda|bompagador|sinal|chaves|desconto|promo|avaliacao|vendido|imovel)/
  // Preço de tabela: primeiro um cabeçalho com "tabela" ou "valor total"; senão "valor"/"preço" genérico
  const norm0 = (s: string) =>
    String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '')
  const preferred = headers.findIndex((h) => {
    const n = norm0(h)
    return (n.includes('tabela') || n === 'valortotal' || n === 'precototal') && !NOT_UNIT_PRICE.test(n.replace('tabela', ''))
  })
  if (preferred >= 0) mapping.table_price = preferred

  headers.forEach((h, idx) => {
    if (idx === mapping.table_price) return
    const rawClean = String(h || '')
      .trim()
      .toLowerCase()
    const nh = norm(h)

    if (mapping.floor === -1 && (nh === 'andar' || nh === 'pavimento')) {
      mapping.floor = idx
      return
    }
    if (mapping.final === -1 && nh === 'final') {
      mapping.final = idx
      return
    }
    if (mapping.status === -1 && (nh === 'dispo' || nh.startsWith('disponib') || nh === 'disponivel')) {
      mapping.status = idx
      return
    }
    if (mapping.promotional_price === -1 && (nh.includes('comdesconto') || nh === 'valordoimovel')) {
      mapping.promotional_price = idx
      return
    }

    if (
      mapping.category === -1 &&
      (nh.includes('categoria') ||
        nh.includes('faixa') ||
        nh.includes('padrao') ||
        nh.includes('produto'))
    ) {
      mapping.category = idx
    } else if (
      mapping.typology === -1 &&
      (nh.includes('tipologia') ||
        nh.includes('tipo') ||
        nh.includes('dorms') ||
        nh.includes('dormitorio') ||
        nh.includes('planta'))
    ) {
      mapping.typology = idx
    } else if (
      mapping.private_area === -1 &&
      (nh === 'm2' ||
        rawClean === 'm²' ||
        rawClean.includes('m²') ||
        nh.includes('m2') ||
        nh.includes('areaprivativa') ||
        nh.includes('areautil') ||
        nh.includes('area') ||
        nh.includes('metragem'))
    ) {
      mapping.private_area = idx
    } else if (
      mapping.promotional_price === -1 &&
      (nh.includes('promocional') ||
        nh.includes('promo') ||
        (nh.includes('desconto') && nh !== 'desconto') ||
        nh.includes('condicional'))
    ) {
      mapping.promotional_price = idx
    } else if (
      mapping.sold_price === -1 &&
      (nh.includes('vendido') || nh.includes('realizado') || nh.includes('fechamento'))
    ) {
      mapping.sold_price = idx
    } else if (
      mapping.table_price === -1 &&
      (nh.includes('tabela') || nh.includes('valor') || nh.includes('preco')) &&
      !NOT_UNIT_PRICE.test(nh)
    ) {
      mapping.table_price = idx
    } else if (
      mapping.development !== undefined &&
      mapping.development === -1 &&
      (nh.includes('empreendimento') || nh.includes('condominio'))
    ) {
      mapping.development = idx
    } else if (
      mapping.block !== undefined &&
      mapping.block === -1 &&
      (nh.includes('bloco') || nh.includes('quadra'))
    ) {
      mapping.block = idx
    } else if (
      mapping.unit_identifier === -1 &&
      (nh.includes('unidade') ||
        nh.includes('apto') ||
        nh.includes('lote') ||
        nh.includes('identificador') ||
        nh.includes('torre') ||
        nh.includes('numero'))
    ) {
      mapping.unit_identifier = idx
    } else if (
      mapping.status === -1 &&
      (nh.includes('status') || nh.includes('situacao') || nh.includes('disponibilidade'))
    ) {
      mapping.status = idx
    }
  })

  // Só existe "Valor do Imóvel"/"com desconto": ele é o único preço da unidade
  if (mapping.table_price === -1 && mapping.promotional_price >= 0) {
    mapping.table_price = mapping.promotional_price
    mapping.promotional_price = -1
  }

  return mapping
}

/**
 * Converte linhas mapeadas em objetos SalesUnitItem válidos
 */
export function convertRowsToUnits(
  rows: string[][],
  mapping: ColumnMapping,
  defaultCategory = 'Residencial',
  sourceFileName = '',
): SalesUnitItem[] {
  const result: SalesUnitItem[] = []
  const fallbackDev = inferDevelopmentFromFileName(sourceFileName)

  let lastFloor = ''

  rows.forEach((row, rowIdx) => {
    const getVal = (idx: number | undefined) =>
      idx !== undefined && idx >= 0 && row[idx] !== undefined ? String(row[idx]).trim() : ''

    const cat = getVal(mapping.category) || defaultCategory
    const typology = expandTypology(getVal(mapping.typology) || 'Padrão')
    const area = parseAreaNumber(getVal(mapping.private_area))
    let tablePrice = parseFlexibleNumber(getVal(mapping.table_price))
    const promoPrice = parseFlexibleNumber(getVal(mapping.promotional_price))
    let soldPrice = parseFlexibleNumber(getVal(mapping.sold_price))
    const blockVal = getVal(mapping.block)
    const developmentVal = getVal(mapping.development)
    const rawUnitId = getVal(mapping.unit_identifier)

    // Andar: célula vazia repete o andar da linha de cima (planilhas por andar)
    const floorCell = getVal(mapping.floor)
    if (floorCell) lastFloor = floorCell.replace(/\.0+$/, '')
    const floor = mapping.floor !== undefined && mapping.floor >= 0 ? lastFloor : ''

    // Linhas sem área e sem preço (títulos, observações "*As condições...") não são unidades
    if (!(area > 0 || tablePrice > 0 || promoPrice > 0 || soldPrice > 0)) return

    const rawStatus = getVal(mapping.status)
    const normStatus = normalizeHeader(rawStatus)

    // Classificação estrita de status:
    // Apenas "VENDIDO" ou "VENDIDA" (com trim e sem case sensitivity) marca como vendida.
    // "RESERVADO" / "RESERVADA" marca como reservada.
    // Células vazias, "Disponível", números ou qualquer outro texto inesperado
    // são tratados como DISPONÍVEL, mantendo o preço em table_price.
    const isSold =
      normStatus === 'vendido' || normStatus === 'vendida' || /^vendid[oa]s?$/.test(normStatus)
    const isReserved =
      normStatus === 'reservado' ||
      normStatus === 'reservada' ||
      /^reservad[oa]s?$/.test(normStatus)

    // Sem coluna de preço vendido: status classifica o preço da tabela
    // (VENDIDO → preço vendido; Disponível/RESERVADO → preço de tabela)
    if (mapping.sold_price === -1 && mapping.table_price >= 0 && isSold) {
      soldPrice = tablePrice
      tablePrice = 0
    }

    let status: SalesUnitItem['status'] = 'disponivel'
    if (isSold) status = 'vendida'
    else if (isReserved) status = 'reservada'

    // Final "1 e 8" (ou "1/8", "1, 8") = a mesma linha vale para duas unidades
    const finalCell = getVal(mapping.final).replace(/\.0+$/, '')
    const finals = finalCell
      ? finalCell
          .split(/\s+e\s+|[/,;&]/i)
          .map((f) => f.trim())
          .filter(Boolean)
      : ['']

    finals.forEach((fin, k) => {
      let unitId = rawUnitId
      if (!unitId && fin) {
        // Andar + final: 16 + 1 → "161"; térreo/garden (texto ou 0) → "Gardens 1"
        if (/^\d+$/.test(floor) && Number(floor) > 0) unitId = `${floor}${fin}`
        else if (floor && floor !== '0') unitId = `${floor} ${fin}`
        else unitId = `Final ${fin}`
      }
      if (!unitId) unitId = `Unidade ${result.length + 1}`
      // Identificador com bloco/torre (ex.: "Torre A - A-101"; "Bloco 2 - 101")
      let fullUnitId = unitId
      if (blockVal) {
        const label = /^(bloco|torre|quadra|ed|edif)/i.test(blockVal) ? blockVal : `Bloco ${blockVal}`
        fullUnitId = `${label} - ${unitId}`
      }

      result.push({
        id: `unit_${Date.now()}_${rowIdx}_${k}_${Math.random().toString(36).slice(2, 6)}`,
        category: cat,
        typology: typology || `${area ? `${area} m²` : 'Padrão'}`,
        private_area: area,
        table_price: tablePrice,
        promotional_price: promoPrice > 0 ? promoPrice : undefined,
        sold_price: soldPrice > 0 ? soldPrice : undefined,
        unit_identifier: fullUnitId,
        status,
        notes: developmentVal || fallbackDev || undefined,
      })
    })
  })

  return result
}

/** Área: "65,380m²" é 65,38 m² (vírgula decimal), não 65.380 */
export function parseAreaNumber(val: unknown): number {
  const str = String(val ?? '').replace(/[m²\s\u00A0]/gi, '')
  if (/^\d+,\d+$/.test(str)) return parseFloat(str.replace(',', '.'))
  return parseFlexibleNumber(val)
}

/** "2Q" → "2 quartos"; "3D" → "3 dormitórios"; demais mantidos como estão */
export function expandTypology(raw: string): string {
  const t = String(raw || '').trim()
  const q = t.match(/^(\d+)\s*[qQ]$/)
  if (q) return `${q[1]} quartos`
  const d = t.match(/^(\d+)\s*[dD]$/)
  if (d) return `${d[1]} dormitórios`
  return t
}

/** Nome do empreendimento a partir do nome do arquivo (fallback), ex:
 *  "Tabela Preço - Miraggio-11f03.xlsx" → "Miraggio" */
export function inferDevelopmentFromFileName(fileName: string): string {
  if (!fileName) return ''
  const base = fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[-_ ]?\d+$/, '')
    .trim()
  const parts = base
    .split(/[-–_]/)
    .map((p) => p.trim())
    .filter(Boolean)
  const candidate = parts[parts.length - 1] || base
  return candidate.charAt(0).toUpperCase() + candidate.slice(1)
}
