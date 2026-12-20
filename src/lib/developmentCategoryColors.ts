// Cor por categoria de empreendimento (Inteligência de Mercado + Mapa).
// Fonte única: usada pelo dropdown "Categoria padrão", badges de categoria,
// tabelas de vendas e pelo pin do MapView. Matizes claramente distintos
// (mesmo critério dos pontos das etapas do funil), harmônicos com a paleta
// Papel #F2EFE8 / Grafite #1C1C1C / Terracota #B4552D (terracota em uma delas).

export interface DevelopmentCategoryColor {
  hex: string
  label: string
}

export function getMainCategoryOfDevelopment(units: Array<{ category?: string | null }>): string {
  const counts = new Map<string, number>()
  for (const u of units) {
    const c = (u.category || '').trim()
    if (!c) continue
    counts.set(c, (counts.get(c) || 0) + 1)
  }
  let best = ''
  let bestCount = 0
  for (const [c, n] of counts) {
    if (n > bestCount || (n === bestCount && (!best || c < best))) {
      best = c
      bestCount = n
    }
  }
  return best
}

export const DEVELOPMENT_CATEGORY_COLORS: Record<string, DevelopmentCategoryColor> = {
  'MCMV Faixa 1': { hex: '#2E7D32', label: 'MCMV Faixa 1' },
  'MCMV Faixa 2': { hex: '#1565C0', label: 'MCMV Faixa 2' },
  'MCMV Faixa 3': { hex: '#6A1B9A', label: 'MCMV Faixa 3' },
  'MCMV Faixa 4': { hex: '#C2410C', label: 'MCMV Faixa 4' },
  'SBPE Econômico': { hex: '#B4552D', label: 'SBPE Econômico' },
  'Médio Padrão': { hex: '#00838F', label: 'Médio Padrão' },
  'Alto Padrão': { hex: '#B8860B', label: 'Alto Padrão' },
  'Loteamento Aberto': { hex: '#558B2F', label: 'Loteamento Aberto' },
  'Loteamento Fechado': { hex: '#283593', label: 'Loteamento Fechado' },
  Comercial: { hex: '#AD1457', label: 'Comercial' },
}

export const DEV_CATEGORY_FALLBACK_COLOR = '#8C8C8C'

export function getDevelopmentCategoryColor(category?: string | null): string {
  if (!category) return DEV_CATEGORY_FALLBACK_COLOR
  const key = Object.keys(DEVELOPMENT_CATEGORY_COLORS).find(
    (k) => k.toLowerCase() === category.trim().toLowerCase(),
  )
  return key ? DEVELOPMENT_CATEGORY_COLORS[key].hex : DEV_CATEGORY_FALLBACK_COLOR
}
