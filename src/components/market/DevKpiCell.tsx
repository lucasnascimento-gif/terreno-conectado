// Coluna "Mercado (KPIs)" da aba Empreendimentos — Etapa 2 do "Mercado v2".
// Mostra VGV em oferta, VSO do mês e R$/m² médio do empreendimento (calculados
// no backend), o selo de defasagem (>90 dias) e o estado de vazio quando o
// empreendimento não tem tipologias com dados.
import { AlertTriangle } from 'lucide-react'
import type { DevelopmentKpis } from '@/services/marketKpiService'
import { formatCurrency, formatCurrencyCompact } from '@/lib/formatters'

/** "2026-03-01..." → "03/2026" */
export function formatMesReferencia(iso: string): string {
  if (!iso) return ''
  const m = iso.match(/^(\d{4})-(\d{2})/)
  if (!m) return iso.slice(0, 10)
  return `${m[2]}/${m[1]}`
}

function fmtPct(v: number | null): string {
  if (v === null || v === undefined || isNaN(v)) return '—'
  return `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
}

function fmtM2(v: number | null): string {
  if (v === null || v === undefined || isNaN(v) || v <= 0) return '—'
  return `R$ ${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`
}

export interface DevKpiCellProps {
  kpis: DevelopmentKpis | undefined
  loading: boolean
  /** true = usuário pediu para incluir defasados (selo some, mas segue marcado) */
  includeStale: boolean
  onOpenTypologies?: () => void
}

export function DevKpiCell({ kpis, loading, includeStale, onOpenTypologies }: DevKpiCellProps) {
  if (loading) {
    return <span className="text-[11px] text-slate-400">…</span>
  }

  if (!kpis || !kpis.has_typologies) {
    return (
      <span className="text-[11px] text-slate-400 italic">
        Sem tipologias
        {onOpenTypologies ? (
          <button
            type="button"
            className="ml-1 text-brand-terracota hover:underline"
            onClick={onOpenTypologies}
          >
            (ver)
          </button>
        ) : null}
      </span>
    )
  }

  const k = kpis.kpis
  const semDados = !kpis.has_active_data

  return (
    <div className="space-y-0.5">
      <div className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300">
        <span className="font-semibold text-slate-800 dark:text-slate-100">
          VGV {k.vgv_oferta !== null ? formatCurrencyCompact(k.vgv_oferta) : '—'}
        </span>
        {kpis.is_stale && (
          <span
            className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1 py-px text-[10px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300"
            title={
              includeStale
                ? 'Dados defasados (>90 dias) — INCLUÍDOS por sua escolha'
                : 'Dados defasados (>90 dias) — fora da consolidação'
            }
          >
            <AlertTriangle className="h-3 w-3" />
            defasado
          </span>
        )}
      </div>
      {semDados ? (
        <div className="text-[10px] text-slate-400">Sem dados mensais ativos</div>
      ) : (
        <div className="text-[10px] text-slate-500 dark:text-slate-400">
          <div>VSO: {fmtPct(k.vso_mes)}</div>
          <div>R$/m²: {k.valor_m2_medio !== null ? fmtM2(k.valor_m2_medio) : '—'}</div>
        </div>
      )}
      {kpis.latest_mes ? (
        <div className="text-[10px] text-slate-400">
          Ref.: {formatMesReferencia(kpis.latest_mes)}
        </div>
      ) : null}
    </div>
  )
}

/** Painel resumo usado em cima da tabela (opcional) — total consolidado simples. */
export function KpisSummaryLine({ count, vgvTotal }: { count: number; vgvTotal: number | null }) {
  if (count === 0) return null
  return (
    <p className="text-[11px] text-slate-500 dark:text-slate-400">
      {count} empreendimento(s) com KPIs calculados
      {vgvTotal !== null ? ` — VGV somado: ${formatCurrency(vgvTotal)}` : ''}
    </p>
  )
}
