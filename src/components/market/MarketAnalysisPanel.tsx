import { useState, useMemo } from 'react'
import type {
  Development,
  DevelopmentSalesTable,
  CategoryRegionAnalysis,
  MetricSummary,
} from '@/types/market'
import { calculateMarketAnalysis } from '@/services/developmentService'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  BarChart3,
  Building2,
  Calendar,
  Layers,
  MapPin,
  TrendingUp,
  Tag,
  CheckCircle2,
  DollarSign,
  Search,
  Filter,
} from 'lucide-react'
import { formatDateBr } from '@/lib/formatters'
import { CategoryDot } from '@/components/market/CategoryColorBadge'
import { getDevelopmentCategoryColor } from '@/lib/developmentCategoryColors'

export interface MarketAnalysisFilter {
  city?: string | null
  neighborhood?: string | null
}

interface MarketAnalysisPanelProps {
  developments: Development[]
  salesTables: DevelopmentSalesTable[]
  availableCategories?: string[]
  initialFilter?: MarketAnalysisFilter | null
}

export function MarketAnalysisPanel({
  developments,
  salesTables,
  availableCategories = [],
  initialFilter,
}: MarketAnalysisPanelProps) {
  // Filtros de seleção (podem vir pré-aplicados de uma importação de planilha)
  const [selectedCity, setSelectedCity] = useState<string>(initialFilter?.city || 'all')
  const [selectedNeighborhood, setSelectedNeighborhood] = useState<string>(
    initialFilter?.neighborhood || 'all',
  )
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [onlyLatestTable, setOnlyLatestTable] = useState(true)

  // Cidades presentes nos dados
  const cities = useMemo(() => {
    const set = new Set<string>()
    developments.forEach((d) => {
      if (d.city?.trim()) set.add(d.city.trim())
    })
    return Array.from(set).sort()
  }, [developments])

  // Bairros presentes na cidade selecionada (ou em todas)
  const neighborhoods = useMemo(() => {
    const set = new Set<string>()
    developments
      .filter((d) => selectedCity === 'all' || d.city?.toLowerCase() === selectedCity.toLowerCase())
      .forEach((d) => {
        if (d.neighborhood?.trim()) set.add(d.neighborhood.trim())
      })
    return Array.from(set).sort()
  }, [developments, selectedCity])

  // Todas as categorias presentes nas tabelas
  const allCategories = useMemo(() => {
    const set = new Set<string>(availableCategories)
    salesTables.forEach((t) => {
      ;(t.units_data || []).forEach((u) => {
        if (u.category?.trim()) set.add(u.category.trim())
      })
    })
    return Array.from(set).sort()
  }, [availableCategories, salesTables])

  // Cálculo rigoroso da inteligência de mercado: NUNCA mistura categorias diferentes numa média
  const analysisResult = useMemo(() => {
    const res = calculateMarketAnalysis(developments, salesTables, {
      city: selectedCity !== 'all' ? selectedCity : undefined,
      neighborhood: selectedNeighborhood !== 'all' ? selectedNeighborhood : undefined,
      category: selectedCategory !== 'all' ? selectedCategory : undefined,
      onlyLatestPerDevelopment: onlyLatestTable,
    })

    const filtered = res.groups.filter((g) => {
      if (!searchTerm.trim()) return true
      const q = searchTerm.toLowerCase()
      return (
        g.category.toLowerCase().includes(q) ||
        g.city.toLowerCase().includes(q) ||
        (g.neighborhood && g.neighborhood.toLowerCase().includes(q))
      )
    })

    return {
      groups: filtered,
      samples: res.samples,
    }
  }, [
    developments,
    salesTables,
    selectedCity,
    selectedNeighborhood,
    selectedCategory,
    searchTerm,
    onlyLatestTable,
  ])

  // Totais consolidados apenas informativos
  const totalUnits = useMemo(() => {
    return analysisResult.groups.reduce((acc, g) => acc + g.unitsCount, 0)
  }, [analysisResult.groups])

  const totalDevs = useMemo(() => {
    return analysisResult.groups.reduce((acc, g) => acc + g.developmentsCount, 0)
  }, [analysisResult.groups])

  return (
    <div className="space-y-6">
      {/* Barra de Filtros e Pesquisa */}
      <Card className="border-slate-200 dark:border-slate-800 shadow-xs">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-indigo-600" />
                Painel de Inteligência de Mercado: Valores Médios da Região por Categoria
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Cálculo isolado por categoria de produto e recorte geográfico (cidade/bairro). Regra
                rígida: nunca mistura categorias numa média.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Badge variant="outline" className="font-mono text-xs">
                {analysisResult.groups.length} agrupamento(s)
              </Badge>
              <Badge variant="outline" className="font-mono text-xs">
                {totalUnits} unidade(s) amostradas
              </Badge>
              <Badge variant="outline" className="font-mono text-xs">
                {totalDevs} empreendimento(s)
              </Badge>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {/* Filtro Cidade */}
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Cidade
              </label>
              <Select
                value={selectedCity}
                onValueChange={(val) => {
                  setSelectedCity(val)
                  setSelectedNeighborhood('all')
                }}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Todas as cidades" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as Cidades ({cities.length})</SelectItem>
                  {cities.map((city) => (
                    <SelectItem key={city} value={city}>
                      {city}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Filtro Bairro */}
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Bairro
              </label>
              <Select
                value={selectedNeighborhood}
                onValueChange={setSelectedNeighborhood}
                disabled={neighborhoods.length === 0}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue
                    placeholder={
                      neighborhoods.length === 0 ? 'Sem bairros cadastrados' : 'Todos os bairros'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os Bairros ({neighborhoods.length})</SelectItem>
                  {neighborhoods.map((n) => (
                    <SelectItem key={n} value={n}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Filtro Categoria */}
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Categoria de Produto
              </label>
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Todas as categorias" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as Categorias ({allCategories.length})</SelectItem>
                  {allCategories.map((c) => (
                    <SelectItem key={c} value={c}>
                      <span className="flex items-center gap-2">
                        <CategoryDot category={c} />
                        {c}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Busca textual */}
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Buscar
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                <Input
                  className="h-8 text-xs pl-8"
                  placeholder="Filtrar por nome ou região..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1 text-xs">
            <label className="flex items-center gap-2 cursor-pointer text-slate-600 dark:text-slate-400">
              <input
                type="checkbox"
                checked={onlyLatestTable}
                onChange={(e) => setOnlyLatestTable(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Considerar apenas a versão de tabela mais recente de cada empreendimento</span>
            </label>

            {(selectedCity !== 'all' ||
              selectedNeighborhood !== 'all' ||
              selectedCategory !== 'all' ||
              searchTerm.trim()) && (
              <Button
                variant="ghost"
                size="sm"
                className="h-6 text-xs text-slate-500 hover:text-slate-900"
                onClick={() => {
                  setSelectedCity('all')
                  setSelectedNeighborhood('all')
                  setSelectedCategory('all')
                  setSearchTerm('')
                }}
              >
                Limpar filtros
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Grid de Análises por Categoria e Região */}
      {analysisResult.groups.length === 0 ? (
        <Card className="border-dashed border-slate-300 dark:border-slate-800">
          <CardContent className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto text-slate-400">
              <Filter className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              Nenhuma amostra encontrada para este recorte
            </h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Cadastre empreendimentos com cidade/bairro e insira tabelas de vendas com a categoria
              do produto, área privativa e valores para alimentar os indicadores automaticamente.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {analysisResult.groups.map((group, idx) => (
            <AnalysisCard
              key={`${group.category}-${group.city}-${group.neighborhood}-${idx}`}
              group={group}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function AnalysisCard({ group }: { group: CategoryRegionAnalysis }) {
  const tableStats = group.tablePriceStats
  const promoStats = group.promotionalPriceStats
  const soldStats = group.soldPriceStats

  return (
    <Card className="border-slate-200 dark:border-slate-800 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between">
      <CardHeader className="p-4 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge
                className="text-white font-medium text-xs border-0"
                style={{ backgroundColor: getDevelopmentCategoryColor(group.category) }}
              >
                <CategoryDot category={group.category} className="bg-white/80" />
                {group.category}
              </Badge>
              <span className="text-xs text-slate-500 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-rose-500" />
                <strong>{group.city}</strong>
                {group.neighborhood ? ` • ${group.neighborhood}` : ' • Toda a Cidade'}
              </span>
            </div>
            <CardTitle className="text-base font-bold mt-2 text-slate-900 dark:text-slate-100 flex items-center gap-2">
              R${' '}
              {(tableStats?.medianSqm || 0).toLocaleString('pt-BR', {
                minimumFractionDigits: 0,
                maximumFractionDigits: 0,
              })}
              <span className="text-xs font-normal text-slate-500">/ m² (mediana de tabela)</span>
            </CardTitle>
          </div>

          <div className="text-right">
            <span className="text-[11px] font-medium text-slate-500 block">
              Tabela mais recente:
            </span>
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-end gap-1 mt-0.5">
              <Calendar className="w-3 h-3 text-slate-400" />
              {group.latestTableDate ? formatDateBr(group.latestTableDate) : '-'}
            </span>
          </div>
        </div>

        {/* Amostras e empreendimentos envolvidos */}
        <div className="flex flex-wrap items-center gap-2 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
          <span className="font-semibold text-indigo-700 dark:text-indigo-400">
            {group.unitsCount} unidade(s) amostradas
          </span>
          <span>em</span>
          <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
            <Building2 className="w-3 h-3 text-slate-400" />
            {group.developmentsCount} empreendimento(s)
          </span>
        </div>
      </CardHeader>

      <CardContent className="p-4 space-y-4 flex-1 flex flex-col justify-between">
        {/* Bloco 1: Indicadores por m² (Preço de Tabela) */}
        <div>
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 flex items-center justify-between">
            <span>Preço de Tabela por m²</span>
            <span className="text-[10px] font-normal text-slate-500 lowercase">
              base: {tableStats?.count || 0} unidade(s)
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2 bg-slate-50 dark:bg-slate-900/60 p-2.5 rounded-lg border border-slate-200/80 dark:border-slate-800">
            <div className="text-center">
              <span className="text-[10px] text-slate-500 block">Mediana / m²</span>
              <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                {tableStats?.medianSqm ? `R$ ${tableStats.medianSqm.toLocaleString('pt-BR')}` : '-'}
              </span>
            </div>
            <div className="text-center">
              <span className="text-[10px] text-slate-500 block">Média / m²</span>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {tableStats?.avgSqm ? `R$ ${tableStats.avgSqm.toLocaleString('pt-BR')}` : '-'}
              </span>
            </div>
            <div className="text-center">
              <span className="text-[10px] text-slate-500 block">Mínimo / m²</span>
              <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {tableStats?.minSqm ? `R$ ${tableStats.minSqm.toLocaleString('pt-BR')}` : '-'}
              </span>
            </div>
            <div className="text-center">
              <span className="text-[10px] text-slate-500 block">Máximo / m²</span>
              <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {tableStats?.maxSqm ? `R$ ${tableStats.maxSqm.toLocaleString('pt-BR')}` : '-'}
              </span>
            </div>
          </div>
        </div>

        {/* Bloco 2: Preços Promocionais e Vendidos */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          {/* Promocional */}
          <div className="p-2 bg-amber-50/50 dark:bg-amber-950/20 rounded border border-amber-200/50 dark:border-amber-900/40 text-xs">
            <div className="flex items-center justify-between text-[11px] font-semibold text-amber-900 dark:text-amber-300">
              <span>Preço Promocional</span>
              <span className="text-[10px] font-normal">{promoStats?.count || 0} unidade(s)</span>
            </div>
            {promoStats && promoStats.count > 0 ? (
              <div className="mt-1 flex items-baseline justify-between text-xs">
                <span className="text-slate-500 text-[10px]">Mediana m²:</span>
                <span className="font-bold text-amber-700 dark:text-amber-400">
                  R$ {promoStats.medianSqm.toLocaleString('pt-BR')}
                </span>
              </div>
            ) : (
              <span className="text-[10px] text-slate-400 block mt-1">
                Sem unidades promocionais
              </span>
            )}
          </div>

          {/* Vendido */}
          <div className="p-2 bg-emerald-50/50 dark:bg-emerald-950/20 rounded border border-emerald-200/50 dark:border-emerald-900/40 text-xs">
            <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-900 dark:text-emerald-300">
              <span>Preço Vendido</span>
              <span className="text-[10px] font-normal">{soldStats?.count || 0} unidade(s)</span>
            </div>
            {soldStats && soldStats.count > 0 ? (
              <div className="mt-1 flex items-baseline justify-between text-xs">
                <span className="text-slate-500 text-[10px]">Mediana m²:</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                  R$ {soldStats.medianSqm.toLocaleString('pt-BR')}
                </span>
              </div>
            ) : (
              <span className="text-[10px] text-slate-400 block mt-1">Sem registro de venda</span>
            )}
          </div>
        </div>

        {/* Rodapé: Valor total médio */}
        {tableStats?.avgTotal ? (
          <div className="text-[11px] text-slate-500 flex items-center justify-between pt-1">
            <span>Ticket médio total por unidade:</span>
            <strong className="text-slate-800 dark:text-slate-200">
              R$ {tableStats.avgTotal.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
            </strong>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
