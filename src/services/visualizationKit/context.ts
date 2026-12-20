/* Kit de Visualização do Terreno — contexto do terreno: monta o endereço
   completo, cidade/UF, áreas, zoneamento, restrições e lat/lng para
   pré-preencher os slots dos prompts. */

import { formatArea } from '@/lib/formatters'

export interface LandContextInput {
  address?: string
  address_number?: string
  complement?: string
  neighborhood?: string
  city?: string
  state?: string
  total_area?: number
  usable_area?: number
  zoning?: string
  environmental_restrictions?: string
  urban_restrictions?: string
  map_lat?: number
  map_lng?: number
}

export interface LandContext {
  fullAddress: string
  shortAddress: string
  cityUf: string
  totalArea?: string
  usableArea?: string
  zoning: string
  restrictions: string
  latLng: string
}

/** Restrições para slot editável: se vazio, o slot some do prompt final. */
function joinRestrictions(environmental?: string, urban?: string): string {
  return [environmental?.trim(), urban?.trim()].filter(Boolean).join(' | ')
}

export function buildLandContext(land: LandContextInput): LandContext {
  const street = [land.address?.trim(), land.address_number?.trim()].filter(Boolean).join(', ')
  const fullAddress = [street, land.complement?.trim(), land.neighborhood?.trim()]
    .filter(Boolean)
    .join(' - ')
  const cityUf = [land.city?.trim(), land.state?.trim()].filter(Boolean).join('/')
  const lat =
    typeof land.map_lat === 'number' && Number.isFinite(land.map_lat) ? String(land.map_lat) : ''
  const lng =
    typeof land.map_lng === 'number' && Number.isFinite(land.map_lng) ? String(land.map_lng) : ''

  return {
    fullAddress,
    shortAddress: street,
    cityUf,
    totalArea: land.total_area ? formatArea(land.total_area) : undefined,
    usableArea: land.usable_area ? formatArea(land.usable_area) : undefined,
    zoning: land.zoning?.trim() || '',
    restrictions: joinRestrictions(land.environmental_restrictions, land.urban_restrictions),
    latLng: lat && lng ? `${lat}, ${lng}` : '',
  }
}

/** Defaults de slots a partir do contexto do terreno (vazio = slot some). */
export function landSlotDefaults(ctx: LandContext): Record<string, string> {
  const areaParts = [
    ctx.totalArea ? `total ${ctx.totalArea}` : '',
    ctx.usableArea ? `aproveitável ${ctx.usableArea}` : '',
  ]
    .filter(Boolean)
    .join(' / ')

  return {
    endereço: ctx.fullAddress,
    cidade: ctx.cityUf,
    'área do terreno': areaParts,
    zoneamento: ctx.zoning,
    restrições: ctx.restrictions,
    'lat, lng': ctx.latLng,
  }
}

/** Defaults de slots de um prompt: nada pré-preenchido além do terreno. */
export function promptSlotDefaults(prompt: {
  slots?: { label: string }[]
}): Record<string, string> {
  const defaults: Record<string, string> = {}
  for (const slot of prompt.slots || []) {
    defaults[slot.label] = ''
  }
  return defaults
}
