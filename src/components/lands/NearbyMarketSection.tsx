// Quadro "Preço de mercado da região" na ficha do terreno: ticket médio e R$/m²
// por faixa das tabelas de vendas das incorporadoras ao redor do terreno, com
// destaque para a faixa do produto do terreno, e os concorrentes do entorno.
// Localização: coordenadas do terreno; sem elas, o centro da área delimitada ou
// do KMZ anexado; sem nada disso, os empreendimentos da mesma cidade.
import { useEffect, useMemo, useState } from 'react'
import { Building, Loader2, MapPin } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { Land } from '@/types/crm'
import type { Development, DevelopmentSalesTable } from '@/types/market'
import { developmentsService, developmentSalesTablesService } from '@/services/developmentService'
import {
  FAIXA_BUCKETS,
  faixaFromCategory,
  type FaixaBucket,
  type MunicipalityCeilings,
} from '@/lib/faixas'
import { geoService } from '@/services/geoService'
import { loadGeoAttachmentsForLands } from '@/services/landGeoDocumentsService'
import { computeNearbyMarket, fetchCeilingsForCities } from '@/services/ticketByFaixaService'

const brl = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const brlK = (v: number) => `R$ ${Math.round(v / 1000).toLocaleString('pt-BR')} mil`

const RADII = [2, 5, 10, 20]

function monthsAgoIso(months: number): string {
  const d = new Date()
  d.setMonth(d.getMonth() - months)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Faixas MCMV do produto do terreno (aba G do cadastro) */
function landTargetFaixas(land: Land): FaixaBucket[] {
  const asList = (v: unknown): string[] => {
    if (Array.isArray(v)) return v.map(String)
    if (typeof v === 'string' && v.trim()) {
      try {
        const parsed = JSON.parse(v)
        if (Array.isArray(parsed)) return parsed.map(String)
      } catch {
        /* texto simples */
      }
      return v.split(/[,/]/)
    }
    return []
  }
  const out = new Set<FaixaBucket>()
  for (const item of [
    ...asList(land.product_tiers),
    ...asList(land.product_categories),
    ...asList(land.product_faixa_display),
  ]) {
    const n = faixaFromCategory(item)
    if (n) out.add(`F${n}` as FaixaBucket)
  }
  return [...out].sort()
}

/** Centro do desenho do terreno (área delimitada ou KMZ anexado) */
async function landShapeCenter(landId: string): Promise<{ lat: number; lng: number } | null> {
  const { centroid } = await import('@turf/turf')
  const geoms: GeoJSON.Feature[] = []
  try {
    for (const f of await geoService.features.listByLand(landId)) {
      const g = typeof f.geometry === 'string' ? JSON.parse(f.geometry) : f.geometry
      if (g?.type) geoms.push({ type: 'Feature', properties: {}, geometry: g })
    }
  } catch {
    /* sem áreas salvas */
  }
  if (!geoms.length) {
    try {
      for (const att of await loadGeoAttachmentsForLands([landId])) {
        for (const f of att.features)
          if (f.geometry) geoms.push({ type: 'Feature', properties: {}, geometry: f.geometry })
      }
    } catch {
      /* sem KMZ anexado */
    }
  }
  if (!geoms.length) return null
  const c = centroid({ type: 'FeatureCollection', features: geoms }).geometry.coordinates
  return Number.isFinite(c[0]) && Number.isFinite(c[1]) ? { lat: c[1], lng: c[0] } : null
}

export function NearbyMarketSection({ land }: { land: Land }) {
  const [radius, setRadius] = useState(5)
  const [shapeCenter, setShapeCenter] = useState<{ lat: number; lng: number } | null>(null)
  const targetFaixas = useMemo(() => landTargetFaixas(land), [land])
  const [data, setData] = useState<{
    developments: Development[]
    tables: DevelopmentSalesTable[]
    ceilings: Map<string, MunicipalityCeilings>
  } | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setData(null)
    setError('')
    void (async () => {
      try {
        const [developments, tables] = await Promise.all([
          developmentsService.listAll(),
          developmentSalesTablesService.getAllTables(),
        ])
        const ceilings = await fetchCeilingsForCities([
          { city: land.city, state: land.state },
          ...developments.map((d) => ({ city: d.city, state: d.state })),
        ])
        if (active) setData({ developments, tables, ceilings })
      } catch {
        if (active) setError('Não foi possível carregar os dados de mercado.')
      }
    })()
    return () => {
      active = false
    }
  }, [land.id, land.city, land.state])

  const hasOwnCoords =
    typeof land.map_lat === 'number' &&
    typeof land.map_lng === 'number' &&
    (land.map_lat !== 0 || land.map_lng !== 0)

  // Sem coordenadas: tenta o centro da área delimitada ou do KMZ do terreno
  useEffect(() => {
    let active = true
    setShapeCenter(null)
    if (hasOwnCoords) return
    void landShapeCenter(land.id).then((c) => {
      if (active) setShapeCenter(c)
    })
    return () => {
      active = false
    }
  }, [land.id, hasOwnCoords])

  const center = hasOwnCoords
    ? { lat: land.map_lat as number, lng: land.map_lng as number }
    : shapeCenter
  const hasCoords = !!center

  const result = useMemo(() => {
    if (!data) return null
    return computeNearbyMarket(
      { lat: center?.lat, lng: center?.lng, city: land.city, state: land.state },
      radius,
      data.developments,
      data.tables,
      data.ceilings,
      { minReferenceDate: monthsAgoIso(24) },
    )
  }, [data, center?.lat, center?.lng, land.city, land.state, radius])

  return (
    <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
          <Building className="w-3.5 h-3.5 text-blue-600" />
          Preço de mercado da região
        </h4>
        {hasCoords ? (
          <Select value={String(radius)} onValueChange={(v) => setRadius(Number(v))}>
            <SelectTrigger className="h-7 w-32 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RADII.map((r) => (
                <SelectItem key={r} value={String(r)} className="text-xs">
                  Raio de {r} km
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <span className="text-[11px] text-slate-500">
            Sem localização do terreno: empreendimentos de {land.city || 'mesma cidade'}
          </span>
        )}
      </div>

      {error && <p className="text-xs text-red-700">{error}</p>}
      {!error && !result && (
        <p className="flex items-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Buscando empreendimentos ao redor…
        </p>
      )}

      {result && result.developments.length === 0 && (
        <p className="text-xs text-slate-500">
          Nenhum empreendimento com tabela de vendas dos últimos 24 meses{' '}
          {hasCoords ? `num raio de ${radius} km.` : 'nesta cidade.'} Cadastre concorrentes na
          Inteligência de Mercado.
        </p>
      )}

      {result && result.developments.length > 0 && (
        <>
          {/* Destaque: faixa do produto do terreno */}
          {targetFaixas.length > 0 ? (
            targetFaixas.map((k) => {
              const f = FAIXA_BUCKETS.find((b) => b.key === k)!
              const s = result.byFaixa[k]
              return (
                <div
                  key={k}
                  className="rounded-lg border-2 px-3 py-2.5"
                  style={{ borderColor: f.color, backgroundColor: `${f.color}0D` }}
                >
                  <p className="text-[11px] font-semibold text-slate-600">
                    Produto do terreno: {f.label}
                  </p>
                  {s ? (
                    <p className="text-sm text-slate-900">
                      Ticket médio <strong className="text-base">{brl(s.avgTicket)}</strong>
                      {s.avgSqm != null && (
                        <>
                          {' '}
                          · <strong>{brl(s.avgSqm)}/m²</strong>
                        </>
                      )}{' '}
                      <span className="text-xs text-slate-500">
                        ({brl(s.minTicket)} a {brl(s.maxTicket)} · {s.units} unidades em{' '}
                        {s.developmentIds.length}{' '}
                        {s.developmentIds.length === 1 ? 'empreendimento' : 'empreendimentos'})
                      </span>
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Nenhuma unidade dessa faixa{' '}
                      {hasCoords ? `num raio de ${radius} km` : 'nesta cidade'}. Veja as outras
                      faixas abaixo ou aumente o raio.
                    </p>
                  )}
                </div>
              )
            })
          ) : (
            <p className="text-[11px] text-slate-500">
              Para destacar a faixa do terreno, marque a <strong>Faixa MCMV do produto</strong> na
              aba G do cadastro.
            </p>
          )}

          {/* Ticket por faixa no entorno */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {FAIXA_BUCKETS.filter(
              (f) => ['F1', 'F2', 'F3', 'F4'].includes(f.key) || result.byFaixa[f.key],
            ).map((f) => {
              const s = result.byFaixa[f.key]
              return (
                <div
                  key={f.key}
                  className={`rounded-lg border px-2.5 py-2 ${
                    targetFaixas.includes(f.key)
                      ? 'border-slate-400 bg-white shadow-sm'
                      : 'border-slate-200 bg-slate-50/60'
                  }`}
                  title={
                    s
                      ? `Mín. ${brl(s.minTicket)} · Máx. ${brl(s.maxTicket)} · Mediana ${brl(s.medianTicket)}`
                      : undefined
                  }
                >
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: f.color }} />
                    <span className="text-[10px] font-semibold text-slate-600">{f.label}</span>
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-slate-900">
                    {s ? brlK(s.avgTicket) : '—'}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {s
                      ? `${s.avgSqm != null ? `${brl(s.avgSqm)}/m² · ` : ''}${s.units} un`
                      : 'sem unidades'}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Concorrentes */}
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-100">
            {result.developments.slice(0, 8).map((d) => (
              <li key={d.development.id} className="flex items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    {d.development.name}
                    {d.development.builder ? (
                      <span className="font-normal text-slate-500"> · {d.development.builder}</span>
                    ) : null}
                  </p>
                  <p className="text-[11px] text-slate-500 flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {d.distanceKm != null
                      ? `${d.distanceKm.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km`
                      : d.development.neighborhood || d.development.city}
                    {d.faixas.length > 0 &&
                      ` · ${FAIXA_BUCKETS.filter((f) => d.faixas.includes(f.key))
                        .map((f) => f.short)
                        .join(', ')}`}
                    {d.referenceDate &&
                      ` · tabela ${d.referenceDate.split('-').slice(0, 2).reverse().join('/')}`}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-bold text-slate-900">
                    {d.avgTicket ? brlK(d.avgTicket) : '—'}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {d.avgSqm != null ? `${brl(d.avgSqm)}/m²` : `${d.units} un`}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          {result.developments.length > 8 && (
            <p className="text-[11px] text-slate-500">
              e mais {result.developments.length - 8} empreendimentos no entorno.
            </p>
          )}
          <p className="text-[10px] text-slate-400">
            Tabelas vigentes dos últimos 24 meses. Faixa da tabela de vendas ou, sem ela, estimada
            pelo preço e pelos tetos MCMV do município.
          </p>
        </>
      )}
    </div>
  )
}
