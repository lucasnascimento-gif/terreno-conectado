// Ticket médio por cidade, região e faixa (Inteligência de Mercado).
//
// Unidade a unidade da tabela de vendas VIGENTE de cada empreendimento
// (maior data de referência). Ticket = preço de tabela. R$/m² = preço ÷ área
// privativa (só unidades com área). A faixa vem da tabela; sem ela, é estimada
// pelo preço e pelos tetos MCMV do município (ver lib/faixas.ts).
// Unidades vendidas entram pelo preço de venda.

import type { Development, DevelopmentSalesTable } from '@/types/market'
import { normalizeDevelopmentRegion } from '@/lib/developmentRegions'
import {
  classifyUnit,
  cityKey,
  MCMV_FAIXA3_TETO_PADRAO,
  MCMV_FAIXA4_TETO_PADRAO,
  type FaixaBucket,
  type MunicipalityCeilings,
} from '@/lib/faixas'
import { listMunicipalities } from '@/services/municipalitiesService'

export interface FaixaStats {
  units: number
  estimatedUnits: number
  developmentIds: string[]
  avgTicket: number
  medianTicket: number
  minTicket: number
  maxTicket: number
  /** R$/m² médio (null quando nenhuma unidade tem área) */
  avgSqm: number | null
}

export interface RegionFaixaRow {
  region: string
  byFaixa: Partial<Record<FaixaBucket, FaixaStats>>
  total: FaixaStats
}

export interface CityFaixaGroup {
  city: string
  state: string
  ceilings: MunicipalityCeilings | null
  rows: RegionFaixaRow[]
  total: RegionFaixaRow
}

export interface TicketByFaixaResult {
  cities: CityFaixaGroup[]
  /** Unidades que não deu para classificar (sem faixa e sem teto do município) */
  unclassifiedUnits: number
  /** Empreendimentos sem tabela vigente dentro do período */
  developmentsWithoutTable: number
  oldestReference: string | null
  newestReference: string | null
}

const NO_REGION = 'Sem região'

class Acc {
  prices: number[] = []
  sqm: number[] = []
  devs = new Set<string>()
  estimated = 0
  add(price: number, area: number, devId: string, estimated: boolean) {
    this.prices.push(price)
    if (area > 0) this.sqm.push(price / area)
    this.devs.add(devId)
    if (estimated) this.estimated++
  }
  stats(): FaixaStats {
    const sorted = [...this.prices].sort((a, b) => a - b)
    const n = sorted.length
    const sum = sorted.reduce((s, v) => s + v, 0)
    const median = n === 0 ? 0 : n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2
    return {
      units: n,
      estimatedUnits: this.estimated,
      developmentIds: [...this.devs],
      avgTicket: n ? sum / n : 0,
      medianTicket: median,
      minTicket: n ? sorted[0] : 0,
      maxTicket: n ? sorted[n - 1] : 0,
      avgSqm: this.sqm.length ? this.sqm.reduce((s, v) => s + v, 0) / this.sqm.length : null,
    }
  }
}

/** Tabela vigente (maior data de referência) de cada empreendimento */
export function latestTableByDevelopment(
  tables: DevelopmentSalesTable[],
): Map<string, DevelopmentSalesTable> {
  const out = new Map<string, DevelopmentSalesTable>()
  for (const t of tables) {
    const cur = out.get(t.development_id)
    if (!cur || (t.reference_date || '') > (cur.reference_date || '')) out.set(t.development_id, t)
  }
  return out
}

export function computeTicketByFaixa(
  developments: Development[],
  tables: DevelopmentSalesTable[],
  ceilingsByCity: Map<string, MunicipalityCeilings>,
  options: { minReferenceDate?: string | null } = {},
): TicketByFaixaResult {
  const latest = latestTableByDevelopment(tables)
  // cidade → região → faixa → acumulador
  const tree = new Map<
    string,
    { city: string; state: string; regions: Map<string, Map<FaixaBucket | 'ALL', Acc>> }
  >()
  let unclassified = 0
  let withoutTable = 0
  let oldest: string | null = null
  let newest: string | null = null

  for (const dev of developments) {
    const table = latest.get(dev.id)
    const ref = table?.reference_date || ''
    if (!table || (options.minReferenceDate && ref && ref < options.minReferenceDate)) {
      withoutTable++
      continue
    }
    if (ref) {
      if (!oldest || ref < oldest) oldest = ref
      if (!newest || ref > newest) newest = ref
    }
    const city = (dev.city || '').trim() || 'Cidade não informada'
    const state = (dev.state || '').trim()
    const key = cityKey(city, state)
    const ceilings = ceilingsByCity.get(key) ?? null
    const region = normalizeDevelopmentRegion(dev.region) || NO_REGION

    let cityNode = tree.get(key)
    if (!cityNode) {
      cityNode = { city, state, regions: new Map() }
      tree.set(key, cityNode)
    }
    let regionNode = cityNode.regions.get(region)
    if (!regionNode) {
      regionNode = new Map()
      cityNode.regions.set(region, regionNode)
    }

    const units = Array.isArray(table.units_data) ? table.units_data : []
    for (const u of units) {
      // Preço de tabela; unidade vendida entra pelo preço de venda (o sistema
      // zera o preço de tabela quando a unidade é marcada como vendida)
      const price = Number(u.table_price) || Number(u.sold_price) || 0
      if (!(price > 0)) continue
      const faixa = classifyUnit(u.category, price, ceilings)
      if (!faixa) {
        unclassified++
        continue
      }
      const area = Number(u.private_area) || 0
      for (const k of [faixa.bucket, 'ALL'] as const) {
        let acc = regionNode.get(k)
        if (!acc) {
          acc = new Acc()
          regionNode.set(k, acc)
        }
        acc.add(price, area, dev.id, faixa.estimated)
      }
    }
  }

  const cities: CityFaixaGroup[] = []
  for (const [key, node] of tree) {
    const cityTotals = new Map<FaixaBucket | 'ALL', Acc>()
    const rows: RegionFaixaRow[] = []
    for (const [region, accs] of node.regions) {
      if (!accs.size) continue
      const byFaixa: Partial<Record<FaixaBucket, FaixaStats>> = {}
      for (const [k, acc] of accs) {
        // Soma no total da cidade
        let total = cityTotals.get(k)
        if (!total) {
          total = new Acc()
          cityTotals.set(k, total)
        }
        total.prices.push(...acc.prices)
        total.sqm.push(...acc.sqm)
        acc.devs.forEach((d) => total!.devs.add(d))
        total.estimated += acc.estimated
        if (k !== 'ALL') byFaixa[k] = acc.stats()
      }
      rows.push({ region, byFaixa, total: accs.get('ALL')!.stats() })
    }
    if (!rows.length) continue
    rows.sort((a, b) =>
      a.region === NO_REGION ? 1 : b.region === NO_REGION ? -1 : a.region.localeCompare(b.region),
    )
    const totalByFaixa: Partial<Record<FaixaBucket, FaixaStats>> = {}
    for (const [k, acc] of cityTotals) if (k !== 'ALL') totalByFaixa[k] = acc.stats()
    cities.push({
      city: node.city,
      state: node.state,
      ceilings: ceilingsByCity.get(key) ?? null,
      rows,
      total: { region: 'Cidade toda', byFaixa: totalByFaixa, total: cityTotals.get('ALL')!.stats() },
    })
  }
  cities.sort((a, b) => b.total.total.units - a.total.total.units)

  return {
    cities,
    unclassifiedUnits: unclassified,
    developmentsWithoutTable: withoutTable,
    oldestReference: oldest,
    newestReference: newest,
  }
}

/** Busca os tetos MCMV dos municípios das cidades informadas (cadastro de Municípios). */
export async function fetchCeilingsForCities(
  cities: { city: string; state?: string }[],
): Promise<Map<string, MunicipalityCeilings>> {
  const out = new Map<string, MunicipalityCeilings>()
  const unique = new Map<string, { city: string; state?: string }>()
  for (const c of cities) {
    if (c.city?.trim()) unique.set(cityKey(c.city, c.state), c)
  }
  await Promise.all(
    [...unique.entries()].map(async ([key, c]) => {
      try {
        const res = await listMunicipalities({
          search: c.city.trim(),
          uf: c.state?.trim() || undefined,
          page: 1,
          perPage: 10,
        })
        const match = res.items.find((m) => cityKey(m.name, m.uf) === key) ||
          res.items.find((m) => cityKey(m.name, '') === cityKey(c.city, ''))
        if (match && match.mcmv_faixa2_limit > 0) {
          out.set(key, {
            f12: match.mcmv_faixa2_limit,
            f3: match.mcmv_faixa3_limit > 0 ? match.mcmv_faixa3_limit : MCMV_FAIXA3_TETO_PADRAO,
            f4: match.mcmv_faixa4_limit > 0 ? match.mcmv_faixa4_limit : MCMV_FAIXA4_TETO_PADRAO,
          })
        }
      } catch {
        /* sem tetos para esta cidade: a faixa só vem da tabela de vendas */
      }
    }),
  )
  return out
}

// ---------------------------------------------------------------------------
// Mercado próximo de um terreno: concorrentes num raio e ticket por faixa.
// ---------------------------------------------------------------------------

export interface NearbyDevelopment {
  development: Development
  /** Distância em km (null quando o empreendimento não tem coordenadas) */
  distanceKm: number | null
  referenceDate: string
  units: number
  avgTicket: number | null
  avgSqm: number | null
  /** Faixas presentes na tabela vigente (escritas ou estimadas) */
  faixas: FaixaBucket[]
}

export interface NearbyMarketResult {
  byFaixa: Partial<Record<FaixaBucket, FaixaStats>>
  total: FaixaStats | null
  developments: NearbyDevelopment[]
}

/** Distância em km entre dois pontos (fórmula de Haversine) */
export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(bLat - aLat)
  const dLng = toRad(bLng - aLng)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

const hasCoords = (lat?: number | null, lng?: number | null) =>
  typeof lat === 'number' && typeof lng === 'number' && (lat !== 0 || lng !== 0)

/**
 * Concorrentes ao redor de um ponto. Com coordenadas do terreno: raio em km.
 * Sem coordenadas: empreendimentos da mesma cidade (distância não calculada).
 */
export function computeNearbyMarket(
  center: { lat?: number | null; lng?: number | null; city?: string; state?: string },
  radiusKm: number,
  developments: Development[],
  tables: DevelopmentSalesTable[],
  ceilingsByCity: Map<string, MunicipalityCeilings>,
  options: { minReferenceDate?: string | null } = {},
): NearbyMarketResult {
  const latest = latestTableByDevelopment(tables)
  const useRadius = hasCoords(center.lat, center.lng)
  const sameCity = cityKey(center.city, '')
  const byFaixa = new Map<FaixaBucket, Acc>()
  const all = new Acc()
  const list: NearbyDevelopment[] = []

  for (const dev of developments) {
    let dist: number | null = null
    if (useRadius) {
      if (!hasCoords(dev.lat, dev.lng)) continue
      dist = distanceKm(center.lat!, center.lng!, dev.lat!, dev.lng!)
      if (dist > radiusKm) continue
    } else if (cityKey(dev.city, '') !== sameCity) {
      continue
    }
    const table = latest.get(dev.id)
    const ref = table?.reference_date || ''
    if (!table || (options.minReferenceDate && ref && ref < options.minReferenceDate)) continue

    const ceilings = ceilingsByCity.get(cityKey(dev.city, dev.state)) ?? null
    const devAcc = new Acc()
    const faixas = new Set<FaixaBucket>()
    for (const u of Array.isArray(table.units_data) ? table.units_data : []) {
      const price = Number(u.table_price) || Number(u.sold_price) || 0
      if (!(price > 0)) continue
      const area = Number(u.private_area) || 0
      devAcc.add(price, area, dev.id, false)
      const faixa = classifyUnit(u.category, price, ceilings)
      if (!faixa) continue
      faixas.add(faixa.bucket)
      let acc = byFaixa.get(faixa.bucket)
      if (!acc) {
        acc = new Acc()
        byFaixa.set(faixa.bucket, acc)
      }
      acc.add(price, area, dev.id, faixa.estimated)
      all.add(price, area, dev.id, faixa.estimated)
    }
    if (!devAcc.prices.length) continue
    const st = devAcc.stats()
    list.push({
      development: dev,
      distanceKm: dist,
      referenceDate: ref,
      units: st.units,
      avgTicket: st.avgTicket,
      avgSqm: st.avgSqm,
      faixas: [...faixas],
    })
  }

  list.sort((a, b) =>
    a.distanceKm != null && b.distanceKm != null
      ? a.distanceKm - b.distanceKm
      : a.development.name.localeCompare(b.development.name),
  )
  const out: Partial<Record<FaixaBucket, FaixaStats>> = {}
  for (const [k, acc] of byFaixa) out[k] = acc.stats()
  return { byFaixa: out, total: all.prices.length ? all.stats() : null, developments: list }
}
