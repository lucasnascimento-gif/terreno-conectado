import { normalizeHeader } from '@/services/salesTableImportService'
import type { PartnerRecord } from '@/types/crm'

export interface PartnerColumnMapping {
  company: number
  representative: number
  phone: number
  email: number
  site: number
  regions: number
  segment: number
  product: number
  product2: number
  product3: number
  creci: number
}

export type PartnerActionType = 'create' | 'update' | 'discard'

export interface PartnerRepresentativeInfo {
  name: string
  phone: string
  email: string
  sourceRow: number
}

export interface PartnerCompanyGroup {
  normalizedKey: string
  company: string
  contact_name: string
  phone: string
  whatsapp: string
  email: string
  site: string
  notes: string
  products: string[]
  operating_regions: string[]
  otherRepresentatives: PartnerRepresentativeInfo[]
  sourceRows: number[]
  action: PartnerActionType
  existingPartnerId?: string
  existingPartnerName?: string
  discardReason?: string
}

export interface PartnerFilePreview {
  mapping: PartnerColumnMapping
  headerRowIndex: number
  headers: string[]
  rawGrid: string[][]
  companies: PartnerCompanyGroup[]
  totalFileRows: number
  totalCompanies: number
  createCount: number
  updateCount: number
  discardCount: number
  discardedEmptyRows: number
}

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isEmailValid(email: string): boolean {
  return EMAIL_REGEX.test(email.trim().toLowerCase())
}

/** Normaliza string para comparação de nomes (sem acentos, pontuação ou espaços extras, uppercase) */
export function normalizeKey(text: string): string {
  return (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim()
}

/** Normaliza telefone mantendo apenas os dígitos */
export function normalizePhone(raw: string): string {
  if (!raw) return ''
  const digits = raw.replace(/\D/g, '')
  return digits
}

/**
 * Normaliza o valor de produtos segundo a regra de negócio:
 * - "Vertical_MCMV" → "Vertical MCMV"
 * - "Vertical_MCMV(fx.3)" → "Vertical MCMV (Faixa 3)"
 * - "Vertical_SBPE" → "Vertical SBPE"
 * - "Casas_Cond_MCMV" → "Casas/Cond. MCMV"
 * - "Condominio de Lotes" → "Condomínio de Lotes"
 * - "Loteamento aberto" → "Loteamento Aberto"
 * - "Loteamento_Industrial" → "Loteamento Industrial"
 */
export function normalizeProductValue(val: string): string {
  const trimmed = (val || '').trim()
  if (!trimmed) return ''

  const clean = trimmed.toLowerCase().replace(/\s+/g, ' ')

  if (
    clean === 'vertical_mcmv(fx.3)' ||
    clean === 'vertical_mcmv (fx.3)' ||
    clean.includes('fx.3') ||
    clean.includes('fx 3') ||
    clean.includes('faixa 3')
  ) {
    return 'Vertical MCMV (Faixa 3)'
  }
  if (clean === 'vertical_mcmv' || clean === 'vertical mcmv') {
    return 'Vertical MCMV'
  }
  if (clean === 'vertical_sbpe' || clean === 'vertical sbpe') {
    return 'Vertical SBPE'
  }
  if (
    clean === 'casas_cond_mcmv' ||
    clean === 'casas cond mcmv' ||
    clean === 'casas_condominio_mcmv'
  ) {
    return 'Casas/Cond. MCMV'
  }
  if (
    clean === 'condominio de lotes' ||
    clean === 'condomínio de lotes' ||
    clean === 'condominio_de_lotes'
  ) {
    return 'Condomínio de Lotes'
  }
  if (clean === 'loteamento aberto' || clean === 'loteamento_aberto') {
    return 'Loteamento Aberto'
  }
  if (clean === 'loteamento_industrial' || clean === 'loteamento industrial') {
    return 'Loteamento Industrial'
  }

  // Fallback: formatação amigável se for outro produto reconhecível
  return trimmed.replace(/_/g, ' ')
}

/**
 * Mapeamento conhecido de cidades brasileiras para suas respectivas UFs
 */
const CITY_TO_UF_MAP: Record<string, string> = {
  // Paraná (PR)
  londrina: 'PR',
  cambe: 'PR',
  maringa: 'PR',
  sarandi: 'PR',
  apucarana: 'PR',
  arapongas: 'PR',
  cascavel: 'PR',
  toledo: 'PR',
  'campo mourao': 'PR',
  cianorte: 'PR',
  umuarama: 'PR',
  paicandu: 'PR',
  'ponta grossa': 'PR',
  curitiba: 'PR',
  'foz do iguacu': 'PR',
  paranavai: 'PR',
  ibipora: 'PR',
  rolandia: 'PR',
  araucaria: 'PR',
  'sao jose dos pinhais': 'PR',
  colombo: 'PR',
  guarapuava: 'PR',
  castro: 'PR',
  telamaco: 'PR',
  'telemaco borba': 'PR',
  francisco: 'PR',
  'francisco beltrao': 'PR',
  'pato branco': 'PR',

  // São Paulo (SP)
  campinas: 'SP',
  sorocaba: 'SP',
  itu: 'SP',
  'ribeirao preto': 'SP',
  'sao jose do rio preto': 'SP',
  'sao paulo': 'SP',
  indaiatuba: 'SP',
  piracicaba: 'SP',
  bauru: 'SP',
  jundiai: 'SP',
  americana: 'SP',
  limeira: 'SP',
  santos: 'SP',
  marilia: 'SP',
  osasco: 'SP',
  guarulhos: 'SP',

  // Santa Catarina (SC)
  joinville: 'SC',
  florianopolis: 'SC',
  blumenau: 'SC',
  itajaí: 'SC',
  itajai: 'SC',
  chapeco: 'SC',
  criciuma: 'SC',
  'balneario camboriu': 'SC',

  // Mato Grosso / Mato Grosso do Sul (MT / MS)
  cuiaba: 'MT',
  varzea: 'MT',
  'varzea grande': 'MT',
  rondonopolis: 'MT',
  sinop: 'MT',
  'campo grande': 'MS',
  dourados: 'MS',

  // Rio Grande do Sul (RS)
  'porto alegre': 'RS',
  caxias: 'RS',
  'caxias do sul': 'RS',
  pelotas: 'RS',
  canoas: 'RS',
  'santa maria': 'RS',
  gravatai: 'RS',

  // Outras capitais/regiões comuns
  goiania: 'GO',
  brasilia: 'DF',
  'belo horizonte': 'MG',
  'rio de janeiro': 'RJ',
}

/** Normaliza string para chave de busca de cidade */
function cleanCityKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Normaliza uma string de região/cidades em lista de "Cidade/UF"
 * Trata caso especial: "PARANA (Cidades acima de 20.000 habitantes)" -> "PR (cidades acima de 20 mil hab.)"
 */
export function normalizeOperatingRegions(raw: string): string[] {
  if (!raw) return []
  const text = raw.trim()
  if (!text) return []

  // Caso especial: Parana (cidades acima de 20.000 hab...)
  const textNorm = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

  if (textNorm.includes('parana') && textNorm.includes('20')) {
    return ['PR (cidades acima de 20 mil hab.)']
  }

  // Divisão por vírgula, ponto e vírgula, barra ou quebra de linha
  const parts = text
    .split(/[,;\n\r/]+/)
    .map((p) => p.trim())
    .filter(Boolean)

  const result: string[] = []
  const seen = new Set<string>()

  for (const part of parts) {
    if (!part) continue

    // Se já contém UF explícita no formato "Cidade/UF" ou "Cidade - UF"
    const slashMatch = part.match(/^([^/-]+)[/-]\s*([a-zA-Z]{2})$/)
    if (slashMatch) {
      const city = slashMatch[1].trim()
      const uf = slashMatch[2].toUpperCase()
      const formatted = `${city}/${uf}`
      if (!seen.has(formatted.toLowerCase())) {
        seen.add(formatted.toLowerCase())
        result.push(formatted)
      }
      continue
    }

    const key = cleanCityKey(part)
    const inferredUf = CITY_TO_UF_MAP[key]

    let formatted = part
    if (inferredUf) {
      formatted = `${part}/${inferredUf}`
    }

    if (!seen.has(formatted.toLowerCase())) {
      seen.add(formatted.toLowerCase())
      result.push(formatted)
    }
  }

  return result
}

// Palavras-chave de detecção de cabeçalho
const COMPANY_KEYWORDS = [
  'empresa',
  'construtora',
  'incorporadora',
  'razao',
  'fantasia',
  'company',
  'imobiliaria',
]
const REP_KEYWORDS = ['representante', 'contato', 'responsavel', 'responsável', 'nome', 'corretor']
const PHONE_KEYWORDS = ['telefone', 'celular', 'fone', 'tel', 'whatsapp', 'phone']
const EMAIL_KEYWORDS = ['email', 'e-mail', 'mail', 'correio']
const SITE_KEYWORDS = ['site', 'website', 'url', 'pagina', 'página']
const REGION_KEYWORDS = [
  'regiao',
  'região',
  'atuacao',
  'atuação',
  'cidades',
  'cidade',
  'praca',
  'praça',
]
const PROD_02_KEYWORDS = ['prod_02', 'prod02', 'produto2', 'produto_2', 'produto 02']
const PROD_03_KEYWORDS = ['prod_03', 'prod03', 'produto3', 'produto_3', 'produto 03']
const PRODUCT_KEYWORDS = ['produto', 'produtos']
const SEGMENT_KEYWORDS = ['segmento', 'segmentos']
const CRECI_KEYWORDS = ['creci', 'registro']

/** Detecta automaticamente a linha de cabeçalho varrendo as primeiras 15 linhas */
export function detectPartnerHeaderRow(grid: string[][]): number {
  let bestIdx = 0
  let bestScore = -1
  const limit = Math.min(grid.length, 15)

  for (let r = 0; r < limit; r++) {
    const row = grid[r] || []
    let score = 0
    let filled = 0

    for (const cell of row) {
      const val = normalizeHeader(cell)
      if (!val) continue
      filled++
      if (val.length > 50) continue

      if (COMPANY_KEYWORDS.some((k) => val === k || val.includes(k))) score += 4
      if (REP_KEYWORDS.some((k) => val === k || val.includes(k))) score += 3
      if (PHONE_KEYWORDS.some((k) => val === k || val.includes(k))) score += 3
      if (EMAIL_KEYWORDS.some((k) => val === k || val.includes(k))) score += 3
      if (SITE_KEYWORDS.some((k) => val === k || val.includes(k))) score += 2
      if (REGION_KEYWORDS.some((k) => val === k || val.includes(k))) score += 3
      if (PROD_02_KEYWORDS.some((k) => val === k || val.includes(k))) score += 3
      if (PROD_03_KEYWORDS.some((k) => val === k || val.includes(k))) score += 3
    }

    if (filled >= 3) score += 2

    if (score > bestScore) {
      bestScore = score
      bestIdx = r
    }
  }

  return bestScore >= 4 ? bestIdx : 0
}

/** Sugere mapeamento de colunas com base nos nomes das colunas da planilha */
export function guessPartnerColumnMapping(headers: string[]): PartnerColumnMapping {
  const mapping: PartnerColumnMapping = {
    company: -1,
    representative: -1,
    phone: -1,
    email: -1,
    site: -1,
    regions: -1,
    segment: -1,
    product: -1,
    product2: -1,
    product3: -1,
    creci: -1,
  }

  headers.forEach((header, idx) => {
    const h = normalizeHeader(header)
    if (!h) return

    // Priorizar PROD_02 e PROD_03 antes de PRODUCT genérico
    if (mapping.product2 === -1 && PROD_02_KEYWORDS.some((k) => h === k || h.includes(k))) {
      mapping.product2 = idx
      return
    }
    if (mapping.product3 === -1 && PROD_03_KEYWORDS.some((k) => h === k || h.includes(k))) {
      mapping.product3 = idx
      return
    }
    if (mapping.site === -1 && SITE_KEYWORDS.some((k) => h === k || h.includes(k))) {
      mapping.site = idx
      return
    }
    if (mapping.regions === -1 && REGION_KEYWORDS.some((k) => h === k || h.includes(k))) {
      mapping.regions = idx
      return
    }
    if (mapping.company === -1 && COMPANY_KEYWORDS.some((k) => h === k || h.includes(k))) {
      mapping.company = idx
      return
    }
    if (mapping.representative === -1 && REP_KEYWORDS.some((k) => h === k || h.includes(k))) {
      mapping.representative = idx
      return
    }
    if (mapping.phone === -1 && PHONE_KEYWORDS.some((k) => h === k || h.includes(k))) {
      mapping.phone = idx
      return
    }
    if (mapping.email === -1 && EMAIL_KEYWORDS.some((k) => h === k || h.includes(k))) {
      mapping.email = idx
      return
    }
    if (mapping.segment === -1 && SEGMENT_KEYWORDS.some((k) => h === k || h.includes(k))) {
      mapping.segment = idx
      return
    }
    if (mapping.product === -1 && PRODUCT_KEYWORDS.some((k) => h === k || h.includes(k))) {
      mapping.product = idx
      return
    }
    if (mapping.creci === -1 && CRECI_KEYWORDS.some((k) => h === k || h.includes(k))) {
      mapping.creci = idx
      return
    }
  })

  // Fallbacks razoáveis caso seja formato clássico (Nome, Email, Tel...)
  if (mapping.company === -1 && mapping.representative >= 0) {
    mapping.company = mapping.representative
  } else if (mapping.company === -1 && headers.length > 0) {
    mapping.company = 0
  }
  if (mapping.representative === -1 && mapping.company >= 0) {
    mapping.representative = mapping.company
  }

  return mapping
}

/**
 * Monta o campo notes combinando o Site no início e outros representantes
 */
export function buildPartnerNotes(
  site: string,
  otherReps: PartnerRepresentativeInfo[],
  existingNotes = '',
): string {
  const parts: string[] = []

  const cleanSite = (site || '').trim()
  if (cleanSite) {
    parts.push(`Site: ${cleanSite}`)
  }

  if (otherReps.length > 0) {
    const formattedReps = otherReps
      .map((r) => {
        const details: string[] = []
        if (r.phone) details.push(r.phone)
        if (r.email) details.push(r.email)
        return details.length > 0 ? `${r.name} (${details.join(', ')})` : r.name
      })
      .filter(Boolean)

    if (formattedReps.length > 0) {
      parts.push(`Outros representantes: ${formattedReps.join('; ')}`)
    }
  }

  // Preserva notas antigas se houver
  const cleanExisting = (existingNotes || '').trim()
  if (
    cleanExisting &&
    !cleanExisting.startsWith('Site:') &&
    !cleanExisting.includes('Outros representantes:')
  ) {
    parts.push(cleanExisting)
  }

  return parts.join('\n\n')
}

/**
 * Constrói a prévia do arquivo parseado:
 * - Agrupa linhas repetidas por EMPRESA (normalizando trim/maiúsculas/acentos)
 * - 1 parceiro por empresa
 * - Representante da 1ª linha vira contact_name; demais representantes vão para o notes
 * - Telefone/whatsapp normalizado (somente dígitos)
 * - Email: o da 1ª linha que tiver
 * - Site: "Site: url" no início do notes
 * - PROD_02 e PROD_03 -> products normalizados
 * - REGIÃO DE ATUAÇÃO -> operating_regions (Cidade/UF)
 * - Duplicidade detectada contra existingPartners (normalizada)
 */
export function buildPartnerPreview(
  rawGrid: string[][],
  headerRowIndex: number,
  mapping: PartnerColumnMapping,
  existingPartners: PartnerRecord[] = [],
): PartnerFilePreview {
  const safeHeaderIdx = Math.max(0, Math.min(headerRowIndex, Math.max(rawGrid.length - 1, 0)))
  const headerLine = rawGrid[safeHeaderIdx] || []
  const width = rawGrid.reduce((m, r) => Math.max(m, r.length), 0)
  const headers = Array.from({ length: width }, (_, i) => (headerLine[i] || '').trim())

  const rawDataRows = rawGrid.slice(safeHeaderIdx + 1)

  // Mapa de parceiros existentes no banco por chave normalizada do nome
  const existingByNormName = new Map<string, PartnerRecord>()
  existingPartners.forEach((p) => {
    const k = normalizeKey(p.name)
    if (k) existingByNormName.set(k, p)
  })

  // Agrupamento em ordem de aparição no arquivo
  const groupedMap = new Map<
    string,
    {
      company: string
      rows: Array<{
        rowNum: number
        rep: string
        phone: string
        email: string
        site: string
        regions: string
        prod2: string
        prod3: string
        segment: string
        prod: string
      }>
    }
  >()

  let discardedEmptyRows = 0

  for (let i = 0; i < rawDataRows.length; i++) {
    const row = rawDataRows[i] || []
    const rowNum = safeHeaderIdx + 2 + i

    const companyRaw = (mapping.company >= 0 ? row[mapping.company] : '')?.trim() || ''
    const repRaw = (mapping.representative >= 0 ? row[mapping.representative] : '')?.trim() || ''
    const phoneRaw = (mapping.phone >= 0 ? row[mapping.phone] : '')?.trim() || ''
    const emailRaw = (mapping.email >= 0 ? row[mapping.email] : '')?.trim() || ''
    const siteRaw = (mapping.site >= 0 ? row[mapping.site] : '')?.trim() || ''
    const regionsRaw = (mapping.regions >= 0 ? row[mapping.regions] : '')?.trim() || ''
    const prod2Raw = (mapping.product2 >= 0 ? row[mapping.product2] : '')?.trim() || ''
    const prod3Raw = (mapping.product3 >= 0 ? row[mapping.product3] : '')?.trim() || ''
    const segRaw = (mapping.segment >= 0 ? row[mapping.segment] : '')?.trim() || ''
    const prodRaw = (mapping.product >= 0 ? row[mapping.product] : '')?.trim() || ''

    const isCompletelyEmpty =
      !companyRaw &&
      !repRaw &&
      !phoneRaw &&
      !emailRaw &&
      !siteRaw &&
      !regionsRaw &&
      !prod2Raw &&
      !prod3Raw

    if (isCompletelyEmpty) {
      discardedEmptyRows++
      continue
    }

    if (!companyRaw) {
      // Se não tem empresa mas tem rep, usa rep como nome provisório ou descarta se não tiver identificação
      if (!repRaw) {
        discardedEmptyRows++
        continue
      }
    }

    const companyName = companyRaw || repRaw
    const groupKey = normalizeKey(companyName)
    if (!groupKey) {
      discardedEmptyRows++
      continue
    }

    if (!groupedMap.has(groupKey)) {
      groupedMap.set(groupKey, {
        company: companyName,
        rows: [],
      })
    }

    groupedMap.get(groupKey)!.rows.push({
      rowNum,
      rep: repRaw,
      phone: phoneRaw,
      email: emailRaw,
      site: siteRaw,
      regions: regionsRaw,
      prod2: prod2Raw,
      prod3: prod3Raw,
      segment: segRaw,
      prod: prodRaw,
    })
  }

  const companies: PartnerCompanyGroup[] = []
  let createCount = 0
  let updateCount = 0
  let discardCount = 0

  for (const [normKey, group] of groupedMap.entries()) {
    const sourceRows = group.rows.map((r) => r.rowNum)

    // Representante da 1ª linha vira contact_name
    const firstRepRow = group.rows.find((r) => r.rep.trim())
    const contactName = firstRepRow ? firstRepRow.rep.trim() : ''

    // Outros representantes (linhas subsequentes com nome de representante distinto)
    const otherRepresentatives: PartnerRepresentativeInfo[] = []
    const seenRepNames = new Set<string>()
    if (contactName) {
      seenRepNames.add(normalizeKey(contactName))
    }

    group.rows.forEach((r) => {
      const cleanRep = r.rep.trim()
      if (!cleanRep) return
      const k = normalizeKey(cleanRep)
      if (seenRepNames.has(k)) return
      seenRepNames.add(k)
      otherRepresentatives.push({
        name: cleanRep,
        phone: normalizePhone(r.phone),
        email: r.email.trim(),
        sourceRow: r.rowNum,
      })
    })

    // Telefone da 1ª linha que tiver telefone
    const phoneRow = group.rows.find((r) => normalizePhone(r.phone).length > 0)
    const phoneDigits = phoneRow ? normalizePhone(phoneRow.phone) : ''

    // E-mail da 1ª linha que tiver e-mail
    const emailRow = group.rows.find((r) => isEmailValid(r.email) || r.email.trim().length > 0)
    const email = emailRow ? emailRow.email.trim().toLowerCase() : ''

    // Site da 1ª linha que tiver site
    const siteRow = group.rows.find((r) => r.site.trim().length > 0)
    const site = siteRow ? siteRow.site.trim() : ''

    // Produtos acumulados e normalizados de prod2 e prod3
    const productSet = new Set<string>()
    group.rows.forEach((r) => {
      const p2 = normalizeProductValue(r.prod2)
      if (p2) productSet.add(p2)
      const p3 = normalizeProductValue(r.prod3)
      if (p3) productSet.add(p3)
      const p = normalizeProductValue(r.prod)
      if (p) productSet.add(p)
    })
    const products = Array.from(productSet)

    // Regiões de atuação acumuladas e normalizadas
    const regionSet = new Set<string>()
    group.rows.forEach((r) => {
      const list = normalizeOperatingRegions(r.regions)
      list.forEach((reg) => regionSet.add(reg))
    })
    const operating_regions = Array.from(regionSet)

    // Montar notes (Site: url no início + Outros representantes)
    const existing = existingByNormName.get(normKey)
    const notes = buildPartnerNotes(site, otherRepresentatives, '')

    // Determinar ação: update vs create vs discard
    let action: PartnerActionType = 'create'
    let discardReason: string | undefined

    if (!group.company.trim()) {
      action = 'discard'
      discardReason = 'Nome da empresa vazio'
      discardCount++
    } else if (existing) {
      action = 'update'
      updateCount++
    } else {
      action = 'create'
      createCount++
    }

    companies.push({
      normalizedKey: normKey,
      company: group.company.trim(),
      contact_name: contactName,
      phone: phoneDigits,
      whatsapp: phoneDigits,
      email,
      site,
      notes,
      products,
      operating_regions,
      otherRepresentatives,
      sourceRows,
      action,
      existingPartnerId: existing?.id,
      existingPartnerName: existing?.name,
      discardReason,
    })
  }

  return {
    mapping,
    headerRowIndex: safeHeaderIdx,
    headers,
    rawGrid,
    companies,
    totalFileRows: rawDataRows.length,
    totalCompanies: companies.length,
    createCount,
    updateCount,
    discardCount,
    discardedEmptyRows,
  }
}
