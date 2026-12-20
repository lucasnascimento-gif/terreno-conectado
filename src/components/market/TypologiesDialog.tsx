// Modal "Tipologias e Estoque Mensal" — Etapa 1 do "Mercado v2" + KPIs da Etapa 2.
// Mostra as tipologias (nome, dormitórios, área) de um empreendimento, o
// estoque/preço por mês de cada uma (dados brutos) e o R$/m² por tipologia
// calculado no servidor (função /backend/v1/market/kpis) pela area_base do perfil — apartamento nunca
// é misturado com lote (NBR 12721: area_origem 'total' → varanda nunca 2x).
import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ScrollArea } from '@/components/ui/scroll-area'
import { AlertTriangle, Archive, Layers } from 'lucide-react'
import type { Development, TypologyMonthlyRecord, TypologyRecord } from '@/types/market'
import { typologyService, typologyMonthlyService } from '@/services/typologyService'
import {
  fetchMarketKpis,
  type DevelopmentKpis,
  type TypologyKpi,
} from '@/services/marketKpiService'
import { formatCurrency } from '@/lib/formatters'

interface TypologiesDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  development: Development | null
  includeStale: boolean
  onIncludeStaleChange: (v: boolean) => void
}

const MONTH_LABELS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
]

function formatMonthLabel(iso: string): string {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return iso
  return `${MONTH_LABELS[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`
}

function formatArea(area?: number): string {
  if (!area || area <= 0) return '—'
  return `${area.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} m²`
}

function formatValorM2(v: number | null | undefined): string {
  if (v === null || v === undefined || isNaN(v) || v <= 0) return '—'
  return `R$ ${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`
}

export function TypologiesDialog({
  open,
  onOpenChange,
  development,
  includeStale,
  onIncludeStaleChange,
}: TypologiesDialogProps) {
  const [loading, setLoading] = useState(false)
  const [typologies, setTypologies] = useState<TypologyRecord[]>([])
  const [monthlyByTyp, setMonthlyByTyp] = useState<Record<string, TypologyMonthlyRecord[]>>({})
  const [devKpis, setDevKpis] = useState<DevelopmentKpis | null>(null)
  const [kpisLoading, setKpisLoading] = useState(false)

  useEffect(() => {
    if (!open || !development) return
    let cancelled = false
    setLoading(true)
    ;(async () => {
      try {
        const typs = await typologyService.list(development.id, true)
        const active = typs.filter((t) => !t.is_archived)
        const pairs = await Promise.all(
          active.map(async (t) => [t.id, await typologyMonthlyService.list(t.id, false)] as const),
        )
        if (cancelled) return
        setTypologies(active)
        setMonthlyByTyp(Object.fromEntries(pairs))
      } catch (e) {
        console.error('Falha ao carregar tipologias', e)
        if (!cancelled) {
          setTypologies([])
          setMonthlyByTyp({})
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [open, development])

  // KPIs por tipologia — calculados SEMPRE no backend
  useEffect(() => {
    if (!open || !development) return
    let cancelled = false
    setKpisLoading(true)
    ;(async () => {
      try {
        const res = await fetchMarketKpis({
          developmentId: development.id,
          includeStale,
        })
        if (!cancelled) setDevKpis(res.developments[development.id] || null)
      } catch (e) {
        console.error('Falha ao calcular KPIs', e)
        if (!cancelled) setDevKpis(null)
      } finally {
        if (!cancelled) setKpisLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [open, development, includeStale])

  const kpiByTyp = new Map<string, TypologyKpi>()
  if (devKpis) for (const t of devKpis.typologies) kpiByTyp.set(t.id, t)

  const archivedCount = typologies.filter((t) => t.is_archived).length

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Layers className="h-5 w-5" />
            Tipologias — {development?.name || ''}
          </DialogTitle>
          <DialogDescription>
            Planta por tipologia, estoque/preço por mês (dados brutos) e R$/m² por tipologia
            calculado pela área base do perfil.
          </DialogDescription>
        </DialogHeader>

        {/* Defasagem e toggle de inclusão */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-amber-50/60 dark:bg-amber-950/20 px-3 py-2">
          <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
            {kpisLoading
              ? 'Calculando métricas…'
              : devKpis && devKpis.is_stale
                ? 'Dados defasados: linha mensal mais recente tem mais de 90 dias — excluída da consolidação.'
                : 'Cálculo considera tipologias com registro mensal dos últimos 90 dias.'}
          </p>
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <Switch
              id="typ-include-stale"
              checked={includeStale}
              onCheckedChange={onIncludeStaleChange}
            />
            <label htmlFor="typ-include-stale" className="cursor-pointer select-none">
              Incluir defasados
            </label>
          </div>
        </div>

        {/* KPIs consolidados do empreendimento (backend) */}
        {devKpis && devKpis.has_active_data ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              {
                label: 'VGV em oferta',
                value:
                  devKpis.kpis.vgv_oferta !== null ? formatCurrency(devKpis.kpis.vgv_oferta) : '—',
              },
              {
                label: 'VSO do mês',
                value:
                  devKpis.kpis.vso_mes !== null
                    ? `${devKpis.kpis.vso_mes.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
                    : '—',
              },
              {
                label: 'R$/m² médio',
                value: formatValorM2(devKpis.kpis.valor_m2_medio),
              },
              {
                label: 'Deságio médio',
                value:
                  devKpis.kpis.desagio_medio_pct !== null
                    ? `${devKpis.kpis.desagio_medio_pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
                    : '—',
              },
            ].map((item) => (
              <div key={item.label} className="rounded-md border bg-muted/30 px-2.5 py-1.5">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  {item.label}
                </p>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        ) : null}

        <ScrollArea className="flex-1 min-h-0 -mx-2 px-2">
          {loading ? (
            <p className="text-sm text-muted-foreground py-8 text-center">Carregando…</p>
          ) : typologies.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              Nenhuma tipologia registrada. Importe a tabela de vendas deste empreendimento para
              preencher automaticamente.
            </p>
          ) : (
            <div className="space-y-6 py-2">
              {typologies.map((typ) => {
                const monthly = monthlyByTyp[typ.id] || []
                const kpi = kpiByTyp.get(typ.id)
                return (
                  <div key={typ.id} className="rounded-lg border">
                    <div className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-3 py-2">
                      <span className="font-medium text-sm">{typ.name}</span>
                      {typ.dormitorios ? (
                        <Badge variant="outline" className="text-xs">
                          {typ.dormitorios} dorm.
                        </Badge>
                      ) : null}
                      {typ.suites ? (
                        <Badge variant="outline" className="text-xs">
                          {typ.suites} suíte{typ.suites > 1 ? 's' : ''}
                        </Badge>
                      ) : null}
                      {typ.vagas ? (
                        <Badge variant="outline" className="text-xs">
                          {typ.vagas} vaga{typ.vagas > 1 ? 's' : ''}
                        </Badge>
                      ) : null}
                      <Badge variant="outline" className="text-xs">
                        {formatArea(typ.area_coberta)}
                        {typ.area_origem === 'total' ? ' (total)' : ' (coberta)'}
                      </Badge>
                      {typ.area_varanda && typ.area_varanda > 0 ? (
                        <Badge variant="outline" className="text-xs">
                          varanda {formatArea(typ.area_varanda)}
                        </Badge>
                      ) : null}
                      <span className="ml-auto text-xs text-muted-foreground">
                        {typ.unidades_total || 0} un.
                      </span>
                    </div>

                    {kpi ? (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b px-3 py-1.5 text-xs">
                        <span className="text-muted-foreground">
                          Área base (
                          {kpi.perfil === 'lote'
                            ? 'lote'
                            : typ.area_origem === 'total'
                              ? 'apto, book inclui varanda'
                              : 'apto'}
                          ):
                          <span className="ml-1 font-medium text-slate-700 dark:text-slate-200">
                            {formatArea(kpi.area_base)}
                          </span>
                        </span>
                        <span className="text-muted-foreground">
                          R$/m²:
                          <span className="ml-1 font-semibold text-brand-terracota">
                            {formatValorM2(kpi.valor_m2)}
                          </span>
                        </span>
                        <span className="text-muted-foreground">
                          VGV tipologia:
                          <span className="ml-1 font-medium text-slate-700 dark:text-slate-200">
                            {kpi.vgv_tipologia !== null ? formatCurrency(kpi.vgv_tipologia) : '—'}
                          </span>
                        </span>
                        <span className="text-muted-foreground">
                          VSO:
                          <span className="ml-1 font-medium text-slate-700 dark:text-slate-200">
                            {kpi.vso !== null
                              ? `${kpi.vso.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
                              : '—'}
                          </span>
                        </span>
                        {kpi.is_stale ? (
                          <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-px text-[10px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                            <AlertTriangle className="h-3 w-3" />
                            defasado ({kpi.days_old !== null ? `${kpi.days_old} dias` : 's/ data'})
                            {!kpi.included ? ' — fora da consolidação' : ' — incluído'}
                          </span>
                        ) : null}
                      </div>
                    ) : kpisLoading ? (
                      <div className="border-b px-3 py-1.5 text-xs text-muted-foreground">
                        Calculando métricas da tipologia…
                      </div>
                    ) : null}

                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-28">Mês</TableHead>
                          <TableHead className="text-right">Preço tabela</TableHead>
                          <TableHead className="text-right">Ticket líq.</TableHead>
                          <TableHead className="text-right">Estoque</TableHead>
                          <TableHead className="text-right">Vendas</TableHead>
                          <TableHead className="text-right">Lançadas</TableHead>
                          <TableHead className="text-right">Distratos</TableHead>
                          <TableHead>Fonte</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {monthly.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={8} className="text-center text-muted-foreground">
                              Sem registros mensais
                            </TableCell>
                          </TableRow>
                        ) : (
                          monthly.map((m) => (
                            <TableRow key={m.id}>
                              <TableCell className="font-medium">
                                {formatMonthLabel(m.mes_referencia)}
                                {m.is_archived ? (
                                  <span
                                    className="ml-1 inline-flex items-center text-muted-foreground"
                                    title={m.archived_reason || 'Arquivado'}
                                  >
                                    <Archive className="h-3 w-3" />
                                  </span>
                                ) : null}
                              </TableCell>
                              <TableCell className="text-right">
                                {m.preco_tabela ? formatCurrency(m.preco_tabela) : '—'}
                              </TableCell>
                              <TableCell className="text-right">
                                {m.ticket_liquido ? formatCurrency(m.ticket_liquido) : '—'}
                              </TableCell>
                              <TableCell className="text-right">{m.estoque ?? 0}</TableCell>
                              <TableCell className="text-right">{m.vendas_mes ?? 0}</TableCell>
                              <TableCell className="text-right">{m.lancadas_mes ?? 0}</TableCell>
                              <TableCell className="text-right">{m.distratos_mes ?? 0}</TableCell>
                              <TableCell className="max-w-40 truncate text-xs text-muted-foreground">
                                {m.source_file_name || '—'}
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                )
              })}

              {archivedCount > 0 ? (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Archive className="h-3 w-3" />
                  {archivedCount} tipologia(s) arquivada(s) preservada(s) no histórico.
                </p>
              ) : null}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
