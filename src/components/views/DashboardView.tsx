import React, { useMemo } from 'react'
import type { Land, Stage, LandTask } from '@/types/crm'
import { formatCurrency, formatArea, formatDateBr, formatCurrencyCompact } from '@/lib/formatters'
import {
  Building2,
  TrendingUp,
  MapPin,
  CalendarCheck2,
  AlertCircle,
  FileCheck2,
  Clock,
  Layers,
  ArrowUpRight,
} from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

interface DashboardViewProps {
  lands: Land[]
  stages: Stage[]
  tasks: LandTask[]
  onSelectLand: (land: Land) => void
  onOpenNewLand: () => void
}

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#06B6D4', '#64748B']

export function DashboardView({
  lands,
  stages,
  tasks,
  onSelectLand,
  onOpenNewLand,
}: DashboardViewProps) {
  // Cálculos consolidados sem duplicidade
  const activeLands = useMemo(() => lands.filter((l) => !l.is_archived), [lands])

  const totalLandsCount = activeLands.length

  const totalPortfolioArea = useMemo(
    () => activeLands.reduce((acc, curr) => acc + (curr.total_area || 0), 0),
    [activeLands],
  )

  const totalPortfolioPrice = useMemo(
    () => activeLands.reduce((acc, curr) => acc + (curr.total_price || 0), 0),
    [activeLands],
  )

  // Valor médio ponderado do m² da carteira (Total de Preço de terrenos com preço e área / Total de área desses terrenos)
  const weightedSqmAverage = useMemo(() => {
    let priceSum = 0
    let areaSum = 0
    activeLands.forEach((l) => {
      if (l.total_price && l.total_area && l.total_area > 0) {
        priceSum += l.total_price
        areaSum += l.total_area
      }
    })
    if (areaSum === 0) return 0
    return Math.round(priceSum / areaSum)
  }, [activeLands])

  // Terrenos em negociação (etapas como "Negociação", "Apresentação de Propostas", "Jurídico")
  const inNegotiationCount = useMemo(() => {
    return activeLands.filter((l) => {
      const stageName = stages.find((s) => s.id === l.stage_id)?.name?.toLowerCase() || ''
      return (
        stageName.includes('negociação') ||
        stageName.includes('propostas') ||
        stageName.includes('jurídico')
      )
    }).length
  }, [activeLands, stages])

  // Terrenos com pendências documentais
  const pendingDocsCount = useMemo(() => {
    return activeLands.filter(
      (l) => l.has_pending_documents || l.documentation_status?.toLowerCase().includes('pendente'),
    ).length
  }, [activeLands])

  // Dados para Gráfico de Distribuição por Etapa
  const stageChartData = useMemo(() => {
    return stages.map((st) => {
      const count = activeLands.filter((l) => l.stage_id === st.id).length
      return {
        name: st.name,
        quantidade: count,
        color: st.color || '#3B82F6',
      }
    })
  }, [stages, activeLands])

  // Dados para Gráfico por Cidade
  const cityChartData = useMemo(() => {
    const cityMap: Record<string, number> = {}
    activeLands.forEach((l) => {
      const city = l.city || 'Não informada'
      cityMap[city] = (cityMap[city] || 0) + 1
    })
    return Object.entries(cityMap)
      .map(([name, count]) => ({ name, quantidade: count }))
      .sort((a, b) => b.quantidade - a.quantidade)
      .slice(0, 6)
  }, [activeLands])

  // Dados para Distribuição por Produto/Faixa
  const productChartData = useMemo(() => {
    const catMap: Record<string, number> = {}
    activeLands.forEach((l) => {
      if (Array.isArray(l.product_categories)) {
        l.product_categories.forEach((cat) => {
          catMap[cat] = (catMap[cat] || 0) + 1
        })
      }
    })
    return Object.entries(catMap).map(([name, value]) => ({ name, value }))
  }, [activeLands])

  // Próximas Reuniões e Retornos
  const upcomingTasks = useMemo(() => {
    return tasks
      .filter((t) => !t.is_completed && t.due_date)
      .sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''))
      .slice(0, 5)
  }, [tasks])

  // Últimos terrenos atualizados
  const recentLands = useMemo(() => {
    return [...activeLands]
      .sort((a, b) => (b.updated || b.created).localeCompare(a.updated || a.created))
      .slice(0, 5)
  }, [activeLands])

  return (
    <div className="space-y-6">
      {/* Título & Boas-vindas */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#1C1C1C]">
            Dashboard Gerencial da Carteira
          </h2>
          <p className="text-xs text-brand-grafite-muted mt-0.5">
            Métricas consolidadas, áreas totais e evolução do pipeline de terrenos da SOMA
            Inteligência Imobiliária.
          </p>
        </div>
        <Button
          onClick={onOpenNewLand}
          className="bg-[#1C1C1C] hover:bg-neutral-800 text-white font-semibold text-xs h-9 gap-1.5 shadow-2xs border border-neutral-800"
        >
          <Building2 className="w-4 h-4 text-brand-terracota" /> Cadastrar Terreno
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card className="border-brand-line shadow-2xs bg-brand-surface">
          <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between space-y-0">
            <span className="text-xs font-semibold text-brand-grafite-muted">
              Terrenos na Carteira
            </span>
            <Building2 className="w-4 h-4 text-brand-terracota" />
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold text-[#1C1C1C]">{totalLandsCount}</div>
            <p className="text-[11px] text-brand-grafite-muted mt-1">
              {inNegotiationCount} terrenos em fase avançada de negociação
            </p>
          </CardContent>
        </Card>

        <Card className="border-brand-line shadow-2xs bg-brand-surface">
          <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between space-y-0">
            <span className="text-xs font-semibold text-brand-grafite-muted">
              Área Total Gerenciada
            </span>
            <Layers className="w-4 h-4 text-brand-terracota" />
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold text-[#1C1C1C]">
              {formatArea(totalPortfolioArea)}
            </div>
            <p className="text-[11px] text-brand-grafite-muted mt-1">
              {(totalPortfolioArea / 10000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}{' '}
              hectares totais
            </p>
          </CardContent>
        </Card>

        <Card className="border-brand-line shadow-2xs bg-brand-surface">
          <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between space-y-0">
            <span className="text-xs font-semibold text-brand-grafite-muted">
              Valor Pretendido Global
            </span>
            <TrendingUp className="w-4 h-4 text-emerald-800" />
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold text-[#1C1C1C]">
              {formatCurrencyCompact(totalPortfolioPrice)}
            </div>
            <p className="text-[11px] text-brand-grafite-muted mt-1">
              {formatCurrency(totalPortfolioPrice)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-brand-line shadow-2xs bg-brand-surface">
          <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between space-y-0">
            <span className="text-xs font-semibold text-brand-grafite-muted">
              Valor Médio Ponderado m²
            </span>
            <ArrowUpRight className="w-4 h-4 text-brand-terracota" />
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold text-[#1C1C1C]">
              {weightedSqmAverage > 0 ? `${formatCurrency(weightedSqmAverage)}/m²` : '—'}
            </div>
            <p className="text-[11px] text-brand-grafite-muted mt-1">
              Calculado ponderando área × valor real cadastrado
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Gráficos de Distribuição */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Distribuição por Etapa */}
        <Card className="border-brand-line shadow-2xs bg-brand-surface">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-sm font-bold text-[#1C1C1C]">
              Distribuição por Etapa do Funil
            </CardTitle>
            <CardDescription className="text-xs text-brand-grafite-muted">
              Quantidade de áreas ativas em cada momento do processo imobiliário
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stageChartData} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <XAxis type="number" allowDecimals={false} fontSize={11} stroke="#1C1C1C" />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={130}
                    fontSize={10}
                    stroke="#1C1C1C"
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(val) => [`${val} terreno(s)`, 'Quantidade']}
                    contentStyle={{
                      borderRadius: 8,
                      fontSize: 12,
                      backgroundColor: '#E5E0D5',
                      borderColor: '#D6CFC0',
                    }}
                  />
                  <Bar dataKey="quantidade" fill="#B4552D" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Distribuição por Cidade e Produto */}
        <div className="space-y-4">
          <Card className="border-brand-line shadow-2xs bg-brand-surface">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-sm font-bold text-[#1C1C1C]">
                Top Cidades com Mais Áreas
              </CardTitle>
              <CardDescription className="text-xs text-brand-grafite-muted">
                Concentração geográfica da carteira de terrenos
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-2">
              <div className="space-y-2">
                {cityChartData.map((item, idx) => (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <span className="font-medium text-brand-grafite flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-brand-terracota" />
                      {item.name}
                    </span>
                    <span className="font-bold text-[#1C1C1C] bg-brand-papel border border-brand-line px-2 py-0.5 rounded-full">
                      {item.quantidade} {item.quantidade === 1 ? 'terreno' : 'terrenos'}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Alertas de Pendências e Retornos */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 bg-brand-surface border border-brand-line rounded-xl">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 mb-1">
                <AlertCircle className="w-4 h-4 text-amber-700" />
                Pendências Documentais
              </div>
              <div className="text-xl font-extrabold text-[#1C1C1C]">{pendingDocsCount}</div>
              <p className="text-[10px] text-brand-grafite-muted mt-0.5">
                Imóveis aguardando regularização ou certidões
              </p>
            </div>

            <div className="p-3 bg-brand-surface border border-brand-line rounded-xl">
              <div className="flex items-center gap-1.5 text-xs font-bold text-brand-grafite mb-1">
                <CalendarCheck2 className="w-4 h-4 text-brand-terracota" />
                Retornos Agendados
              </div>
              <div className="text-xl font-extrabold text-[#1C1C1C]">{upcomingTasks.length}</div>
              <p className="text-[10px] text-brand-grafite-muted mt-0.5">
                Próximas reuniões e contatos pendentes
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabelas de Acompanhamento Rápido */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Próximas Reuniões e Retornos */}
        <Card className="border-brand-line shadow-2xs bg-brand-surface">
          <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-bold text-[#1C1C1C] flex items-center gap-2">
              <CalendarCheck2 className="w-4 h-4 text-brand-terracota" />
              Próximas Reuniões & Retornos
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1">
            {upcomingTasks.length === 0 ? (
              <p className="text-xs text-brand-grafite-muted py-4 text-center">
                Nenhum retorno ou reunião agendada no momento.
              </p>
            ) : (
              <div className="space-y-2">
                {upcomingTasks.map((t) => (
                  <div
                    key={t.id}
                    className="p-2.5 rounded-lg border border-brand-line bg-brand-papel/50 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#1C1C1C]">{t.title}</p>
                      <p className="text-[11px] text-brand-grafite-muted mt-0.5">
                        {t.land_code_name}
                      </p>
                    </div>
                    <div className="text-right text-[11px] font-medium text-brand-terracota">
                      {formatDateBr(t.due_date)} {t.due_time ? `• ${t.due_time}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Últimos Terrenos Atualizados */}
        <Card className="border-brand-line shadow-2xs bg-brand-surface">
          <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-bold text-[#1C1C1C] flex items-center gap-2">
              <Clock className="w-4 h-4 text-brand-terracota" />
              Últimos Terrenos Atualizados
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1">
            <div className="space-y-2">
              {recentLands.map((land) => (
                <div
                  key={land.id}
                  onClick={() => onSelectLand(land)}
                  className="p-2.5 rounded-lg border border-brand-line hover:border-brand-terracota hover:bg-brand-papel/60 transition-all flex items-center justify-between text-xs cursor-pointer"
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-[10px] text-brand-terracota bg-brand-terracota/10 border border-brand-terracota/30 px-1.5 py-0.5 rounded">
                        {land.code}
                      </span>
                      <p className="font-semibold text-[#1C1C1C] truncate">{land.name}</p>
                    </div>
                    <p className="text-[11px] text-brand-grafite-muted mt-0.5">
                      {land.city}/{land.state} • {formatArea(land.total_area)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-bold text-[#1C1C1C] block">
                      {formatCurrency(land.total_price)}
                    </span>
                    <span className="text-[10px] text-brand-grafite-muted">
                      {formatDateBr(land.updated || land.created)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
