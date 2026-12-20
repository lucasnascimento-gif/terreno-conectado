// Faixas do Minha Casa Minha Vida usadas na Inteligência de Mercado.
//
// Regra do programa (2026): Faixas 1 e 2 têm o MESMO teto de valor do imóvel
// (R$ 210 mil a R$ 275 mil, conforme o município); a diferença entre elas é a
// renda da família. Faixa 3 vai até R$ 400 mil e Faixa 4 até R$ 600 mil.
// Por isso, pelo preço dá para separar 3 e 4, mas não 1 de 2.
//
// Prioridade: a faixa escrita na tabela de vendas (categoria da unidade).
// Só quando ela não vem, a faixa é estimada pelo preço e pelos tetos do município.

export type FaixaBucket = 'F1' | 'F2' | 'F12' | 'F3' | 'F4' | 'FORA'

export interface FaixaInfo {
  key: FaixaBucket
  label: string
  short: string
  color: string
}

export const FAIXA_BUCKETS: FaixaInfo[] = [
  { key: 'F1', label: 'Faixa 1', short: 'F1', color: '#2E7D32' },
  { key: 'F2', label: 'Faixa 2', short: 'F2', color: '#1565C0' },
  { key: 'F12', label: 'Faixa 1 ou 2 (pelo preço)', short: 'F1/2', color: '#5C6BC0' },
  { key: 'F3', label: 'Faixa 3', short: 'F3', color: '#6A1B9A' },
  { key: 'F4', label: 'Faixa 4', short: 'F4', color: '#C2410C' },
  { key: 'FORA', label: 'Acima do MCMV', short: 'Acima', color: '#475569' },
]

/** Teto da Faixa 4 usado quando o município não tem valor próprio (regra 2026) */
export const MCMV_FAIXA4_TETO_PADRAO = 600000
/** Teto da Faixa 3 usado quando o município não tem valor próprio (regra 2026) */
export const MCMV_FAIXA3_TETO_PADRAO = 400000

/** Categoria para unidades MCMV sem faixa definida: a faixa é estimada pelo preço */
export const MCMV_FAIXA_PELO_PRECO = 'MCMV (faixa pelo preço)'

export interface MunicipalityCeilings {
  /** Teto das Faixas 1 e 2 (mesmo valor no programa) */
  f12: number
  f3: number
  f4: number
}

/** Lê a faixa escrita na categoria da unidade: "MCMV Faixa 2", "Faixa 3", "F4", "fx.1"… */
export function faixaFromCategory(category?: string | null): 1 | 2 | 3 | 4 | null {
  if (!category) return null
  const text = category
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
  const m =
    /faixa\s*([1-4])\b/.exec(text) ||
    /\bfx\.?\s*([1-4])\b/.exec(text) ||
    /\bf\s*([1-4])\b/.exec(text)
  if (!m) return null
  return Number(m[1]) as 1 | 2 | 3 | 4
}

/** Categoria escrita que claramente não é MCMV (SBPE, médio/alto padrão, comercial, loteamento) */
export function isNonMcmvCategory(category?: string | null): boolean {
  if (!category) return false
  const text = category
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
  if (/mcmv|minha casa|faixa|\bhis\b|\bhmp\b/.test(text)) return false
  return /sbpe|medio padrao|alto padrao|luxo|comercial|sala|loja|loteamento|lote\b/.test(text)
}

export interface UnitFaixa {
  bucket: FaixaBucket
  /** true quando a faixa veio do preço, e não da tabela de vendas */
  estimated: boolean
}

/**
 * Classifica uma unidade. Retorna null quando não há como classificar
 * (sem faixa escrita, categoria fora do MCMV ausente e sem tetos do município).
 */
export function classifyUnit(
  category: string | undefined,
  price: number,
  ceilings: MunicipalityCeilings | null,
): UnitFaixa | null {
  const written = faixaFromCategory(category)
  if (written) return { bucket: `F${written}` as FaixaBucket, estimated: false }
  if (isNonMcmvCategory(category)) return { bucket: 'FORA', estimated: false }
  if (!(price > 0) || !ceilings || !(ceilings.f12 > 0)) return null
  if (price <= ceilings.f12) return { bucket: 'F12', estimated: true }
  if (price <= ceilings.f3) return { bucket: 'F3', estimated: true }
  if (price <= ceilings.f4) return { bucket: 'F4', estimated: true }
  return { bucket: 'FORA', estimated: true }
}

/** Chave para casar cidade do empreendimento com o município cadastrado */
export function cityKey(city?: string | null, uf?: string | null): string {
  const norm = (s?: string | null) =>
    (s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
  return `${norm(city)}|${norm(uf)}`
}
