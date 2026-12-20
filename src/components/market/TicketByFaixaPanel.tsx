// Aba "Ticket médio por faixa" da Inteligência de Mercado.
// Por cidade e região: ticket médio, R$/m², mín–máx, unidades e empreendimentos
// em cada faixa (1, 2, 3, 4), a partir da tabela de vendas vigente.
import { useEffect, useMemo, useState } from 'react'
import { Info, Loader2 } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { Development, DevelopmentSalesTable } from '@/types/market'
import { FAIXA_BUCKETS, type FaixaBucket, type MunicipalityCeilings } from '@/lib/faixas'
import {
  computeTicketByFaixa,
  fetchCeilingsForCities,
  type FaixaStats,
} from '@/services/ticketByFaixaService'

interface TicketByFaixaPanelProps {
  developments: Development[]
  salesTables: DevelopmentSalesTable[]
}

const brl = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const brlK = (v: number) =>
  v >= 1_000_000
    ? `R$ ${(v / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} mi`
    : `R$ ${Math.round(v / 1000).toLocaleString('pt-BR')} mil`

const PERIODS = [
  { value: '6', label: 'Tabelas dos últimos 6 meses' },
  { value: '12', label: 'Tabelas dos últimos 12 meses' },
  { value: '24', label: 'Tabelas dos últimos 24 meses' },
  { value: 'all', label: 'Todas as tabelas vigentes' },
]

function monthsAgoIso(months: number): string {
  const d = new Date()
  d.setMonth(d.getMonth() - months)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function formatRef(iso: string | null): string {
  if (!iso) return '—'
  const [y, m] = iso.split('-')
  return m && y ? `${m}/${y}` : iso
}

function Cell({ stats, strong }: { stats?: FaixaStats; strong?: boolean }) {
  if (!stats || !stats.units) {
    return <span className="text-slate-300">—</span>
  }
  const devs = stats.developmentIds.length
  return (
    <div
      className="flex flex-col items-end leading-tight"
      title={`Mín. ${brl(stats.minTicket)} · Máx. ${brl(stats.maxTicket)} · Mediana ${brl(stats.medianTicket)}`}
    >
      <span className={strong ? 'text-sm font-bold text-slate-900' : 'text-sm font-semibold text-slate-900'}>
        {brlK(stats.avgTicket)}
      </span>
      {stats.avgSqm != null && (
        <span className="text-[11px] text-slate-500 tabular-nums">
          {brl(stats.avgSqm)}/m²
        </span>
      )}
      <span className="text-[10px] text-slate-400">
        {stats.units} un · {devs} {devs === 1 ? 'emp.' : 'emps.'}
        {stats.estimatedUnits > 0 && (
          <span className="text-amber-700"> · {stats.estimatedUnits} pelo preço</span>
        )}
      </span>
    </div>
  )
}

export function TicketByFaixaPanel({ developments, salesTables }: TicketByFaixaPanelProps) {
  const [period, setPeriod] = useState('12')
  const [cityFilter, setCityFilter] = useState('all')
  const [ceilings, setCeilings] = useState<Map<string, MunicipalityCeilings> | null>(null)

  // Tetos MCMV dos municípios onde há empreendimentos
  const citiesKey = useMemo(
    () =>
      [...new Set(developments.map((d) => `${d.city}|${d.state || ''}`))].sort().join(';'),
    [developments],
  )
  useEffect(() => {
    let active = true
    setCeilings(null)
    void fetchCeilingsForCities(developments.map((d) => ({ city: d.city, state: d.state }))).then(
      (map) => {
        if (active) setCeilings(map)
      },
    )
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [citiesKey])

  const result = useMemo(() => {
    if (!ceilings) return null
    return computeTicketByFaixa(developments, salesTables, ceilings, {
      minReferenceDate: period === 'all' ? null : monthsAgoIso(Number(period)),
    })
  }, [developments, salesTables, ceilings, period])

  const visibleCities = useMemo(() => {
    if (!result) return []
    return cityFilter === 'all'
      ? result.cities
      : result.cities.filter((c) => `${c.city}|${c.state}` === cityFilter)
  }, [result, cityFilter])

  // Mostra a coluna "Faixa 1 ou 2 (pelo preço)" e "Acima do MCMV" só se houver dados
  const columns = useMemo(() => {
    const present = new Set<FaixaBucket>()
    for (const c of visibleCities)
      for (const k of Object.keys(c.total.byFaixa) as FaixaBucket[]) present.add(k)
    return FAIXA_BUCKETS.filter(
      (f) => ['F1', 'F2', 'F3', 'F4'].includes(f.key) || present.has(f.key),
    )
  }, [visibleCities])

  if (!result) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin" /> Calculando o ticket médio por faixa…
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 bg-white p-3 rounded-lg border border-slate-200">
        <Select value={cityFilter} onValueChange={setCityFilter}>
          <SelectTrigger className="w-60 h-9 text-sm">
            <SelectValue placeholder="Cidade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as cidades ({result.cities.length})</SelectItem>
            {result.cities.map((c) => (
              <SelectItem key={`${c.city}|${c.state}`} value={`${c.city}|${c.state}`}>
                {c.city}
                {c.state ? `/${c.state}` : ''}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="w-64 h-9 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PERIODS.map((p) => (
              <SelectItem key={p.value} value={p.value}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-xs text-slate-500">
          Tabelas de {formatRef(result.oldestReference)} a {formatRef(result.newestReference)}
        </span>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <p>
          Ticket = preço de tabela da unidade (as vendidas entram pelo preço de venda), na tabela vigente de cada empreendimento. A faixa vem
          da tabela de vendas; sem ela, é estimada pelo preço e pelos tetos MCMV do município. As
          Faixas 1 e 2 têm o mesmo teto de preço, por isso a estimativa as junta em{' '}
          <strong>Faixa 1 ou 2 (pelo preço)</strong>. Passe o mouse num valor para ver mínimo,
          máximo e mediana.
        </p>
      </div>

      {visibleCities.length === 0 && (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white py-12 text-center text-sm text-slate-500">
          Nenhum empreendimento com tabela de vendas no período escolhido.
        </div>
      )}

      {visibleCities.map((c) => (
        <div key={`${c.city}|${c.state}`} className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900">
              {c.city}
              {c.state ? `/${c.state}` : ''}
            </h3>
            <span className="text-[11px] text-slate-500">
              {c.ceilings
                ? `Tetos usados: F1/F2 ${brlK(c.ceilings.f12)} · F3 ${brlK(c.ceilings.f3)} · F4 ${brlK(c.ceilings.f4)}`
                : 'Município sem tetos MCMV cadastrados: só a faixa escrita na tabela é usada'}
            </span>
          </div>

          {/* Resumo da cidade por faixa */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 p-3 bg-slate-50/60">
            {columns.map((f) => {
              const s = c.total.byFaixa[f.key]
              return (
                <div key={f.key} className="rounded-lg bg-white border border-slate-200 px-3 py-2">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: f.color }} />
                    <span className="text-[11px] font-semibold text-slate-600">{f.label}</span>
                  </div>
                  <div className="mt-1 text-lg font-bold text-slate-900">
                    {s?.units ? brlK(s.avgTicket) : '—'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {s?.units
                      ? `${s.avgSqm != null ? `${brl(s.avgSqm)}/m² · ` : ''}${s.units} un`
                      : 'sem unidades'}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Por região */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wide text-slate-500 border-b border-slate-100">
                  <th className="text-left font-semibold px-4 py-2">Região</th>
                  {columns.map((f) => (
                    <th key={f.key} className="text-right font-semibold px-3 py-2 whitespace-nowrap">
                      {f.short}
                    </th>
                  ))}
                  <th className="text-right font-semibold px-4 py-2">Todas</th>
                </tr>
              </thead>
              <tbody>
                {[...c.rows, c.total].map((row, i) => {
                  const isTotal = i === c.rows.length
                  return (
                    <tr
                      key={row.region}
                      className={
                        isTotal
                          ? 'bg-slate-50 border-t border-slate-200'
                          : 'border-b border-slate-50'
                      }
                    >
                      <td className={`px-4 py-2 ${isTotal ? 'font-bold' : 'font-medium'} text-slate-800`}>
                        {row.region}
                      </td>
                      {columns.map((f) => (
                        <td key={f.key} className="px-3 py-2 text-right align-top">
                          <Cell stats={row.byFaixa[f.key]} strong={isTotal} />
                        </td>
                      ))}
                      <td className="px-4 py-2 text-right align-top">
                        <Cell stats={row.total} strong />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      {(result.unclassifiedUnits > 0 || result.developmentsWithoutTable > 0) && (
        <p className="text-xs text-slate-500">
          {result.unclassifiedUnits > 0 &&
            `${result.unclassifiedUnits} unidades ficaram de fora por não terem faixa na tabela e o município não ter tetos cadastrados. `}
          {result.developmentsWithoutTable > 0 &&
            `${result.developmentsWithoutTable} empreendimentos sem tabela de vendas no período.`}
        </p>
      )}
    </div>
  )
}
