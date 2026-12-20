import pb from '@/lib/db'
import type {
  Development,
  DevelopmentSalesTable,
  CategoryRegionAnalysis,
  MetricSummary,
  SalesUnitItem,
} from '@/types/market'

// ==========================================
// Funções Estatísticas Puras (Média, Mediana, Mín, Máx)
// Regra: nunca misturar categorias nem inventar dados
// ==========================================

export function calculateMedian(values: number[]): number {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  if (sorted.length % 2 !== 0) {
    return sorted[mid]
  }
  return (sorted[mid - 1] + sorted[mid]) / 2
}

export function computeMetricSummary(
  samples: Array<{ sqmPrice: number; totalPrice: number; developmentId: string }>,
): MetricSummary | null {
  if (samples.length === 0) return null

  const sqmPrices = samples.map((s) => s.sqmPrice)
  const totalPrices = samples.map((s) => s.totalPrice)
  const devIds = new Set(samples.map((s) => s.developmentId))

  const count = sqmPrices.length
  const sumSqm = sqmPrices.reduce((acc, v) => acc + v, 0)
  const avgSqm = Math.round((sumSqm / count) * 100) / 100
  const medianSqm = Math.round(calculateMedian(sqmPrices) * 100) / 100
  const minSqm = Math.min(...sqmPrices)
  const maxSqm = Math.max(...sqmPrices)

  const sumTotal = totalPrices.reduce((acc, v) => acc + v, 0)
  const avgTotal = Math.round((sumTotal / count) * 100) / 100

  return {
    count,
    developmentsCount: devIds.size,
    avgSqm,
    medianSqm,
    minSqm,
    maxSqm,
    avgTotal,
  }
}

// ==========================================
// Resumo de preços de UM empreendimento
// (versão vigente da tabela — mesma regra e mesmo
// cálculo usados na Análise de Mercado)
// ==========================================

export interface DevelopmentPriceSummary {
  latestTable: DevelopmentSalesTable | null
  unitCount: number // unidades na versão vigente
  tableCount: number // unidades com preço de tabela (base dos números)
  tableAvg: number // valor médio de tabela
  tableAvgSqm: number // R$/m² médio de tabela
  tableMin: number // mínimo de tabela
  tableMax: number // máximo de tabela
  soldCount: number // unidades com preço vendido
  soldAvg: number // valor médio vendido
  soldAvgSqm: number // R$/m² médio vendido
}

/**
 * Calcula o resumo de valores do empreendimento a partir das versões da sua
 * tabela de vendas. A versão vigente é a de maior reference_date (mesma regra
 * de "onlyLatestPerDevelopment" da análise). Unidades sem preço são ignoradas;
 * reutiliza computeMetricSummary (o cálculo da Análise de Mercado).
 */
export function computeDevelopmentPriceSummary(
  tables: DevelopmentSalesTable[],
): DevelopmentPriceSummary | null {
  if (!tables || tables.length === 0) return null

  const latest = [...tables].sort((a, b) =>
    (b.reference_date || '').localeCompare(a.reference_date || ''),
  )[0]
  const units = Array.isArray(latest.units_data) ? latest.units_data : []
  if (units.length === 0) {
    return {
      latestTable: latest,
      unitCount: 0,
      tableCount: 0,
      tableAvg: 0,
      tableAvgSqm: 0,
      tableMin: 0,
      tableMax: 0,
      soldCount: 0,
      soldAvg: 0,
      soldAvgSqm: 0,
    }
  }

  // Mesmos critérios de amostra da análise: área > 0 e preço > 0
  const tableSamples = units
    .filter((u) => u.private_area > 0 && u.table_price > 0)
    .map((u) => ({
      sqmPrice: u.table_price / u.private_area,
      totalPrice: u.table_price,
      developmentId: '',
    }))
  const soldSamples = units
    .filter((u) => u.private_area > 0 && (u.sold_price ?? 0) > 0)
    .map((u) => ({
      sqmPrice: (u.sold_price as number) / u.private_area,
      totalPrice: u.sold_price as number,
      developmentId: '',
    }))

  const tableStats = computeMetricSummary(tableSamples)
  const soldStats = computeMetricSummary(soldSamples)

  return {
    latestTable: latest,
    unitCount: units.length,
    tableCount: tableStats?.count ?? 0,
    tableAvg: tableStats?.avgTotal ?? 0,
    tableAvgSqm: tableStats?.avgSqm ?? 0,
    tableMin: tableStats ? Math.min(...tableSamples.map((s) => s.totalPrice)) : 0,
    tableMax: tableStats ? Math.max(...tableSamples.map((s) => s.totalPrice)) : 0,
    soldCount: soldStats?.count ?? 0,
    soldAvg: soldStats?.avgTotal ?? 0,
    soldAvgSqm: soldStats?.avgSqm ?? 0,
  }
}

// ==========================================
// Serviço de Empreendimentos e Tabelas de Vendas
// ==========================================

export const developmentsService = {
  async getAll(): Promise<Development[]> {
    const list = await pb.collection('developments').getFullList<Development>({
      sort: '-created',
    })
    return list
  },

  async listAll(): Promise<Development[]> {
    return this.getAll()
  },

  async getById(id: string): Promise<Development> {
    return await pb.collection('developments').getOne<Development>(id)
  },

  async create(data: Partial<Development>, userName = 'Usuário'): Promise<Development> {
    const payload = {
      ...data,
      created_by_name: userName,
    }
    return await pb.collection('developments').create<Development>(payload)
  },

  async update(id: string, data: Partial<Development>): Promise<Development> {
    return await pb.collection('developments').update<Development>(id, data)
  },

  async delete(id: string): Promise<boolean> {
    return await pb.collection('developments').delete(id)
  },
}

export const developmentSalesTablesService = {
  async getByDevelopment(developmentId: string): Promise<DevelopmentSalesTable[]> {
    const list = await pb
      .collection('development_sales_tables')
      .getFullList<DevelopmentSalesTable>({
        filter: `development_id = "${developmentId}"`,
        sort: '-reference_date',
      })
    return list.map((item) => ({
      ...item,
      units_data:
        typeof item.units_data === 'string' ? JSON.parse(item.units_data) : item.units_data || [],
    }))
  },

  async getAllTables(): Promise<DevelopmentSalesTable[]> {
    const list = await pb
      .collection('development_sales_tables')
      .getFullList<DevelopmentSalesTable>({
        sort: '-reference_date',
      })
    return list.map((item) => ({
      ...item,
      units_data:
        typeof item.units_data === 'string' ? JSON.parse(item.units_data) : item.units_data || [],
    }))
  },

  async listAll(): Promise<DevelopmentSalesTable[]> {
    return this.getAllTables()
  },

  async create(
    data: Partial<DevelopmentSalesTable>,
    userName = 'Usuário',
  ): Promise<DevelopmentSalesTable> {
    const units = data.units_data || []
    const payload = {
      ...data,
      units_count: units.length,
      units_data: units,
      created_by_name: userName,
    }
    return await pb.collection('development_sales_tables').create<DevelopmentSalesTable>(payload)
  },

  async delete(id: string): Promise<boolean> {
    return await pb.collection('development_sales_tables').delete(id)
  },

  /** Guarda o arquivo original (PDF, Excel, print) numa versão da tabela */
  async attachSourceFile(id: string, file: File): Promise<DevelopmentSalesTable> {
    const form = new FormData()
    form.append('source_file', file)
    return await pb
      .collection('development_sales_tables')
      .update<DevelopmentSalesTable>(id, form)
  },

  /** Link temporário para abrir o arquivo original da versão */
  getSourceFileUrl(table: DevelopmentSalesTable): string {
    if (!table.source_file) return ''
    return pb.files.getURL(table as never, table.source_file)
  },
}

export const salesTablesService = developmentSalesTablesService

// ==========================================
// Serviço de Inteligência de Mercado
// ==========================================

export interface MarketFilter {
  city?: string
  neighborhood?: string
  category?: string
  stage?: string
  onlyLatestPerDevelopment?: boolean // se true, considera apenas a versão mais recente de tabela de cada empreendimento
}

export interface UnitSamplePoint {
  unit: SalesUnitItem
  developmentId: string
  developmentName: string
  city: string
  neighborhood: string
  stage?: string
  tableId: string
  tableName: string
  referenceDate: string
}

export function calculateMarketAnalysis(
  developments: Development[],
  tables: DevelopmentSalesTable[],
  filters: MarketFilter = {},
) {
  return marketIntelligenceService.buildAnalysis(developments, tables, filters)
}

export const marketIntelligenceService = {
  /**
   * Agrupa todas as unidades válidas cadastradas por categoria e região
   * e computa estatísticas separadas para Preço de Tabela, Preço Promocional e Preço Vendido.
   */
  buildAnalysis(
    developments: Development[],
    tables: DevelopmentSalesTable[],
    filters: MarketFilter = {},
  ): {
    groups: CategoryRegionAnalysis[]
    samples: UnitSamplePoint[]
    distinctCategories: string[]
    distinctCities: string[]
    distinctNeighborhoods: string[]
  } {
    const devMap = new Map<string, Development>()
    developments.forEach((d) => devMap.set(d.id, d))

    // Se solicitado filtrar apenas a última versão de cada empreendimento:
    const effectiveTables: DevelopmentSalesTable[] = []
    if (filters.onlyLatestPerDevelopment !== false) {
      // Ordena por reference_date decrescente e pega a primeira de cada dev
      const tablesByDev = new Map<string, DevelopmentSalesTable>()
      // Ordenar do mais novo para o mais antigo
      const sorted = [...tables].sort((a, b) =>
        (b.reference_date || '').localeCompare(a.reference_date || ''),
      )
      for (const t of sorted) {
        if (!tablesByDev.has(t.development_id)) {
          tablesByDev.set(t.development_id, t)
        }
      }
      tablesByDev.forEach((t) => effectiveTables.push(t))
    } else {
      effectiveTables.push(...tables)
    }

    const allSamples: UnitSamplePoint[] = []
    const catSet = new Set<string>()
    const citySet = new Set<string>()
    const neighSet = new Set<string>()

    for (const table of effectiveTables) {
      const dev = devMap.get(table.development_id)
      if (!dev) continue

      const units = Array.isArray(table.units_data) ? table.units_data : []
      for (const unit of units) {
        const cat = (unit.category || 'Geral').trim()
        const city = (dev.city || 'Não informada').trim()
        const neigh = (dev.neighborhood || '').trim()

        if (cat) catSet.add(cat)
        if (city) citySet.add(city)
        if (neigh) neighSet.add(neigh)

        // Aplicar filtros de busca
        if (filters.city && city.toLowerCase() !== filters.city.toLowerCase()) continue
        if (filters.neighborhood && neigh.toLowerCase() !== filters.neighborhood.toLowerCase())
          continue
        if (filters.category && cat.toLowerCase() !== filters.category.toLowerCase()) continue
        if (filters.stage && dev.stage !== filters.stage) continue

        allSamples.push({
          unit,
          developmentId: dev.id,
          developmentName: dev.name,
          city,
          neighborhood: neigh,
          stage: dev.stage,
          tableId: table.id,
          tableName: table.version_name,
          referenceDate: table.reference_date,
        })
      }
    }

    // Agrupar por [categoria + cidade + bairro]
    const groupedMap = new Map<string, UnitSamplePoint[]>()
    for (const s of allSamples) {
      const key = `${s.unit.category || 'Geral'}___${s.city}___${s.neighborhood || ''}`
      const arr = groupedMap.get(key) || []
      arr.push(s)
      groupedMap.set(key, arr)
    }

    const groups: CategoryRegionAnalysis[] = []

    groupedMap.forEach((points, key) => {
      const [category, city, neighborhood] = key.split('___')
      const devIds = new Set(points.map((p) => p.developmentId))

      // Encontrar a data de tabela mais recente deste grupo
      let latestDate = ''
      points.forEach((p) => {
        if (p.referenceDate && (!latestDate || p.referenceDate > latestDate)) {
          latestDate = p.referenceDate
        }
      })

      // Amostras para Preço de Tabela (deve ter área privativa > 0 e table_price > 0)
      const tableSamples = points
        .filter((p) => p.unit.private_area > 0 && p.unit.table_price > 0)
        .map((p) => ({
          sqmPrice: p.unit.table_price / p.unit.private_area,
          totalPrice: p.unit.table_price,
          developmentId: p.developmentId,
        }))

      // Amostras para Preço Promocional
      const promoSamples = points
        .filter((p) => p.unit.private_area > 0 && (p.unit.promotional_price ?? 0) > 0)
        .map((p) => ({
          sqmPrice: (p.unit.promotional_price as number) / p.unit.private_area,
          totalPrice: p.unit.promotional_price as number,
          developmentId: p.developmentId,
        }))

      // Amostras para Preço Vendido
      const soldSamples = points
        .filter((p) => p.unit.private_area > 0 && (p.unit.sold_price ?? 0) > 0)
        .map((p) => ({
          sqmPrice: (p.unit.sold_price as number) / p.unit.private_area,
          totalPrice: p.unit.sold_price as number,
          developmentId: p.developmentId,
        }))

      groups.push({
        category,
        city,
        neighborhood,
        latestTableDate: latestDate,
        developmentsCount: devIds.size,
        unitsCount: points.length,
        tablePriceStats: computeMetricSummary(tableSamples),
        promotionalPriceStats: computeMetricSummary(promoSamples),
        soldPriceStats: computeMetricSummary(soldSamples),
      })
    })

    // Ordenar grupos por cidade, depois bairro, depois categoria
    groups.sort((a, b) => {
      if (a.city !== b.city) return a.city.localeCompare(b.city)
      if (a.neighborhood !== b.neighborhood) return a.neighborhood.localeCompare(b.neighborhood)
      return a.category.localeCompare(b.category)
    })

    return {
      groups,
      samples: allSamples,
      distinctCategories: Array.from(catSet).sort(),
      distinctCities: Array.from(citySet).sort(),
      distinctNeighborhoods: Array.from(neighSet).sort(),
    }
  },
}
