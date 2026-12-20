// "Mercado v2" — Etapa 2: cliente do cálculo executivo de KPIs.
// O cálculo vive SEMPRE no backend (função /backend/v1/market/kpis na Netlify) — aqui só
// chamamos a rota e tipamos a resposta. Nada derivado é gravado no banco.
import pb from '@/lib/db'

export interface TypologyKpi {
  id: string
  name: string
  perfil: 'apartamento' | 'lote'
  area_base: number
  area_origem?: string
  unidades_total: number
  latest_mes: string // "AAAA-MM-DD" (dia 1) — linha mensal mais recente
  days_old: number | null
  is_stale: boolean
  included: boolean
  preco_tabela: number
  ticket_liquido: number
  estoque: number
  vendas_mes: number
  vgv_tipologia: number | null
  ticket_medio: number | null
  valor_m2: number | null
  vso: number | null
  desagio_pct: number | null
}

export interface DevelopmentKpis {
  development_id: string
  has_typologies: boolean
  has_active_data: boolean
  is_stale: boolean
  latest_mes: string
  kpis: {
    vgv_oferta: number | null
    ticket_medio_ponderado: number | null
    valor_m2_medio: number | null
    vso_mes: number | null // percentual 0–100, null quando sem base de cálculo
    area_media_ponderada: number | null
    desagio_medio_pct: number | null
    tipologias_consolidadas: number
    tipologias_total: number
  }
  typologies: TypologyKpi[]
}

export interface MarketKpisResponse {
  include_stale: boolean
  mes_referencia: string
  generated_at: string
  developments: Record<string, DevelopmentKpis>
}

/** Busca os KPIs de um empreendimento (ou de todos, quando sem id). */
export async function fetchMarketKpis(params: {
  developmentId?: string
  includeStale?: boolean
  mesReferencia?: string
}): Promise<MarketKpisResponse> {
  const body: Record<string, unknown> = {
    include_stale: params.includeStale === true,
  }
  if (params.developmentId) body.development_id = params.developmentId
  if (params.mesReferencia) body.mes_referencia = params.mesReferencia

  return (await pb.send('/backend/v1/market/kpis', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  })) as MarketKpisResponse
}
