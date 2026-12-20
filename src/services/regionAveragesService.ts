// Média de R$/m² por Região + Categoria dos empreendimentos (marcos no Mapa).
// Mesma fórmula do R$/m² do popup (computeMetricSummary: unidades da versão
// vigente da development_sales_tables — private_area > 0 e table_price > 0).
// Sem dado de exemplo: região/categoria/tabela vêm do banco.

import type { Development, DevelopmentSalesTable } from '@/types/market'
import { normalizeDevelopmentRegion } from '@/lib/developmentRegions'

export interface RegionCategoryAverage {
  region: string
  category: string
  avgSqm: number
  developmentsCount: number
  unitsCount: number
  minSqm: number
  maxSqm: number
}

export interface RegionAverageMarker {
  region: string
  lat: number
  lng: number
  developmentsCount: number
  categories: RegionCategoryAverage[]
}

export function buildRegionAverages(
  developments: Development[],
  tables: DevelopmentSalesTable[],
): RegionAverageMarker[] {
  // Versão vigente de cada empreendimento (maior reference_date — mesma regra
  // de onlyLatestPerDevelopment / computeDevelopmentPriceSummary).
  const latestByDev = new Map<string, DevelopmentSalesTable>()
  for (const t of [...tables].sort((a, b) =>
    (b.reference_date || '').localeCompare(a.reference_date || ''),
  )) {
    if (!latestByDev.has(t.development_id)) latestByDev.set(t.development_id, t)
  }

  // Agrupa empreendimentos elegíveis: região preenchida + categoria definida
  // + tabela vigente com unidades com preço de tabela.
  // key = região normalizada + categoria principal do empreendimento.
  const groups = new Map<
    string,
    { region: string; category: string; devs: Development[]; sqmSamples: number[] }
  >()

  for (const dev of developments) {
    const region = normalizeDevelopmentRegion(dev.region)
    if (!region) continue
    const table = latestByDev.get(dev.id)
    if (!table) continue
    const units = Array.isArray(table.units_data) ? table.units_data : []
    if (!units.length) continue

    const counts = new Map<string, number>()
    for (const u of units) {
      const cat = (u.category || '').trim()
      if (cat) counts.set(cat, (counts.get(cat) || 0) + 1)
    }
    let best = ''
    let bestCount = 0
    for (const [c, n] of counts) {
      if (n > bestCount || (n === bestCount && (!best || c < best))) {
        best = c
        bestCount = n
      }
    }
    if (!best) continue

    const samples = units
      .filter((u) => u.private_area > 0 && u.table_price > 0)
      .map((u) => u.table_price / u.private_area)
    if (!samples.length) continue

    const key = `${region}|||${best}`
    const entry = groups.get(key) || { region, category: best, devs: [], sqmSamples: [] }
    entry.devs.push(dev)
    entry.sqmSamples.push(...samples)
    groups.set(key, entry)
  }

  // Centroide por região (média simples das posições dos empreendimentos
  // elegíveis daquela região, qualquer categoria).
  const byRegion = new Map<string, Development[]>()
  groups.forEach((g) => {
    const arr = byRegion.get(g.region) || []
    byRegion.set(g.region, [...arr, ...g.devs])
  })

  const markers: RegionAverageMarker[] = []
  byRegion.forEach((devs, region) => {
    const withCoords = devs.filter((d) => typeof d.lat === 'number' && typeof d.lng === 'number')
    const lat = withCoords.reduce((acc, d) => acc + (d.lat as number), 0) / (withCoords.length || 1)
    const lng = withCoords.reduce((acc, d) => acc + (d.lng as number), 0) / (withCoords.length || 1)
    if (!withCoords.length) return

    const categories: RegionCategoryAverage[] = Array.from(groups.values())
      .filter((g) => g.region === region)
      .map((g) => ({
        region,
        category: g.category,
        developmentsCount: g.devs.length,
        unitsCount: g.sqmSamples.length,
        avgSqm:
          Math.round((g.sqmSamples.reduce((a, v) => a + v, 0) / g.sqmSamples.length) * 100) / 100,
        minSqm: Math.round(Math.min(...g.sqmSamples) * 100) / 100,
        maxSqm: Math.round(Math.max(...g.sqmSamples) * 100) / 100,
      }))
      .sort((a, b) => b.avgSqm - a.avgSqm)

    markers.push({ region, lat, lng, developmentsCount: withCoords.length, categories })
  })

  return markers.sort((a, b) => a.region.localeCompare(b.region))
}
