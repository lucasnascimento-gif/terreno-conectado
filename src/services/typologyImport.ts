// Fluxo de import Mercado v2 — Etapa 1: extrai tipologias (e série mensal
// por tipologia) de uma lista de unidades de tabela de vendas
// (development_sales_tables.units_data) e grava em development_typologies +
// development_typology_monthly.
//
// - Idempotente por (fonte, source_hash): reimportar a MESMA planilha não
//   cria duplicatas (no-op).
// - Planilha nova da mesma fonte (hash diferente): ARQUIVA os registros
//   mensais anteriores das tipologias (is_archived + motivo/data) e insere
//   os novos — nunca DELETE.
// - Nada derivado é gravado (R$/m², deságio, VSO — Etapa 2).
// - NBR 12721: padrão do import é area_origem = 'total' (área de book já
//   inclui varanda → area_varanda = 0, nunca somada duas vezes).
import type { SalesUnitItem } from '@/types/market'
import pb from '@/lib/db'
import { normalizeMonthKey, stableHash } from '@/services/typologyService'

export interface TypologyMonthlyRow {
  mesReferencia: string
  preco_tabela?: number | null
  ticket_liquido?: number | null
  estoque?: number | null
  vendas_mes?: number | null
  lancadas_mes?: number | null
  distratos_mes?: number | null
}

export interface TypologyImportItem {
  name: string
  dormitorios?: number | null
  suites?: number | null
  vagas?: number | null
  area_coberta?: number | null
  area_origem?: 'coberta' | 'total'
  unidades_total?: number | null
  monthly: TypologyMonthlyRow[]
}

const DORM_RE = /(\d+)\s*(dormit[oó]rios?|dorms?|quartos?|su[ií]tes?|q)\b/i

/** "2026-03-15..." → "2026-03" (chave de mês, sem dia/hora) */
export function typologyMonthKey(dateIso: string): string {
  const d = new Date(dateIso)
  if (isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Infere dormitórios a partir do nome da tipologia ("2 dorms / 45 m²") */
export function inferDormitorios(name: string): number | null {
  const m = name.match(DORM_RE)
  if (!m) return null
  const n = parseInt(m[1], 10)
  return n > 0 && n < 20 ? n : null
}

/** Hash estável do conteúdo das unidades de uma tabela (idempotência) */
export function computeUnitsHash(units: SalesUnitItem[]): string {
  return stableHash(
    units
      .map((u) =>
        [
          u.typology || '',
          u.category || '',
          u.private_area ?? '',
          u.table_price ?? '',
          u.promotional_price ?? '',
          u.sold_price ?? '',
          u.status || '',
        ].join('|'),
      )
      .sort()
      .join(';'),
  )
}

/**
 * Agrupa unidades por tipologia e monta o payload de import para o mês de
 * referência da tabela. Não grava nada — só prepara os dados.
 */
export function buildTypologyImportPayload(
  units: SalesUnitItem[],
  referenceDate: string,
): TypologyImportItem[] {
  const month = typologyMonthKey(referenceDate)
  const groups: Record<string, SalesUnitItem[]> = {}
  for (const u of units) {
    const area = Number(u.private_area) || 0
    const name =
      String(u.typology || '').trim() ||
      (u.category ? String(u.category).trim() : '') ||
      (area > 0 ? `${area} m²` : 'Padrão')
    if (!groups[name]) groups[name] = []
    groups[name].push(u)
  }

  const out: TypologyImportItem[] = []
  for (const name in groups) {
    const g = groups[name]
    // Área representativa: menor área privativa positiva do grupo
    let area = 0
    let dorms = inferDormitorios(name)
    let vagas: number | null = null
    for (const u of g) {
      const a = Number(u.private_area) || 0
      if (a > 0 && (area === 0 || a < area)) area = a
      if (dorms === null) dorms = inferDormitorios(u.typology || '')
      const vMatch = String(u.typology || '').match(/(\d+)\s*vaga/i)
      if (vMatch && vagas === null) vagas = parseInt(vMatch[1], 10)
    }

    let preco = 0
    for (const u of g) {
      const p = Number(u.table_price) || 0
      if (p > 0 && (preco === 0 || p < preco)) preco = p
    }
    if (preco === 0) {
      // sem preço de tabela, usa o menor preço vendido (dado cru, não derivado)
      for (const u of g) {
        const p = Number(u.sold_price) || 0
        if (p > 0 && (preco === 0 || p < preco)) preco = p
      }
    }

    let estoque = 0
    let vendas = 0
    for (const u of g) {
      if (String(u.status || '') === 'vendida') vendas++
      else estoque++
    }

    out.push({
      name,
      dormitorios: dorms,
      vagas,
      area_coberta: area,
      area_origem: 'total', // NBR 12721: padrão do import
      unidades_total: g.length,
      monthly: [
        {
          mesReferencia: month,
          preco_tabela: preco,
          estoque,
          vendas_mes: vendas,
          lancadas_mes: g.length, // unidades lançadas desta tipologia na tabela
        },
      ],
    })
  }
  return out
}

/**
 * Grava tipologias + série mensal a partir de uma versão de tabela de vendas.
 *
 * - Mesma planilha reimportada (mesmo hash de conteúdo) → no-op.
 * - Planilha nova da mesma fonte (hash diferente) → arquiva todos os
 *   registros mensais ativos das tipologias afetadas e insere os novos.
 */
export interface ImportSalesTableUnitsOptions {
  developmentId: string
  sourceTableId: string
  sourceFileName: string
  referenceDate: string
  units: SalesUnitItem[]
}

export async function importSalesTableUnits(
  options: ImportSalesTableUnitsOptions,
): Promise<{ created: number; archived: number; skipped: boolean }> {
  if (!options.developmentId || !options.units.length) {
    return { created: 0, archived: 0, skipped: true }
  }

  const sourceHash = computeUnitsHash(options.units)
  const monthlyCol = pb.collection('development_typology_monthly')
  const typologiesCol = pb.collection('development_typologies')

  // Idempotência: já existe registro mensal ATIVO desta fonte+conteúdo?
  // (mesma planilha reimportada → nada a fazer)
  try {
    const devTypologies = await typologiesCol.getFullList<{ id: string }>({
      filter: `development_id = "${options.developmentId}"`,
      fields: 'id',
    })
    if (devTypologies.length > 0) {
      const typFilter = devTypologies.map((t) => `typology_id = "${t.id}"`).join(' || ')
      await monthlyCol.getFirstListItem(
        `(${typFilter}) && source_hash = "${sourceHash}" && is_archived = false`,
      )
      return { created: 0, archived: 0, skipped: true }
    }
  } catch {
    // sem registro dessa fonte → segue o import
  }

  const payload = buildTypologyImportPayload(options.units, options.referenceDate)
  if (!payload.length) return { created: 0, archived: 0, skipped: true }

  let created = 0
  let archived = 0
  const nowIso = new Date().toISOString()
  const archiveReason = `Substituído por nova importação (${options.sourceFileName || options.sourceTableId})`

  for (const typ of payload) {
    // Localiza (ou cria) a tipologia do empreendimento
    let typRecord: { id: string; is_archived?: boolean } | null = null
    try {
      typRecord = (await typologiesCol.getFirstListItem(
        `development_id = "${options.developmentId}" && name = "${typ.name.replace(/"/g, '\\"')}"`,
      )) as unknown as { id: string; is_archived?: boolean }
    } catch {
      typRecord = null
    }

    if (!typRecord) {
      typRecord = (await typologiesCol.create({
        development_id: options.developmentId,
        name: typ.name,
        dormitorios: typ.dormitorios ?? 0,
        suites: 0,
        vagas: typ.vagas ?? 0,
        area_coberta: typ.area_coberta ?? 0,
        area_varanda: 0, // NBR 12721: área 'total' nunca soma varanda 2x
        area_descoberta: 0,
        area_terreno: 0,
        area_origem: 'total',
        unidades_total: typ.unidades_total ?? 0,
        is_archived: false,
      })) as unknown as { id: string; is_archived?: boolean }
    } else if (typRecord.is_archived) {
      // reativa ao reimportar (nunca duplica a tipologia)
      await typologiesCol.update(typRecord.id, {
        is_archived: false,
        archived_at: null,
        archived_reason: '',
      })
    }
    const typId = typRecord.id

    // Planilha nova da mesma fonte: arquiva TODOS os mensais ativos da
    // tipologia (histórico da fonte anterior fica preservado, nunca DELETE)
    const previous = (await monthlyCol.getFullList({
      filter: `typology_id = "${typId}" && is_archived = false`,
    })) as unknown as Array<{ id: string; source_hash?: string }>
    for (const prev of previous) {
      if (prev.source_hash === sourceHash) continue // já é desta fonte
      await monthlyCol.update(prev.id, {
        is_archived: true,
        archived_at: nowIso,
        archived_reason: archiveReason,
      })
      archived++
    }

    for (const m of typ.monthly) {
      const monthIso = normalizeMonthKey(m.mesReferencia)
      await monthlyCol.create({
        typology_id: typId,
        mes_referencia: monthIso,
        preco_tabela: m.preco_tabela ?? 0,
        ticket_liquido: 0,
        estoque: m.estoque ?? 0,
        vendas_mes: m.vendas_mes ?? 0,
        lancadas_mes: m.lancadas_mes ?? 0,
        distratos_mes: 0,
        source_hash: sourceHash,
        source_file_name: options.sourceFileName,
        is_archived: false,
      })
      created++
    }
  }

  return { created, archived, skipped: false }
}
