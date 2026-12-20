// Regiões fixas do seletor de empreendimentos (pedido do usuário:
// "seletor, para escolher a região, Norte, Sul, Leste, Oeste").
// Fonte única — usada no import de planilha, na prévia, no modal do
// empreendimento e nos badges de exibição. Sem dado de exemplo.

export const DEVELOPMENT_REGIONS = ['Norte', 'Sul', 'Leste', 'Oeste', 'Centro'] as const

export type DevelopmentRegion = (typeof DEVELOPMENT_REGIONS)[number]

export function isKnownDevelopmentRegion(value?: string | null): value is DevelopmentRegion {
  if (!value) return false
  return DEVELOPMENT_REGIONS.some((r) => r.toLowerCase() === value.trim().toLowerCase())
}

export function normalizeDevelopmentRegion(value?: string | null): string {
  if (!value) return ''
  const found = DEVELOPMENT_REGIONS.find((r) => r.toLowerCase() === value.trim().toLowerCase())
  return found || value.trim()
}
