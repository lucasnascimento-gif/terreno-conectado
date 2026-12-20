// Endereço do empreendimento: CEP → rua/bairro/cidade, e endereço → ponto no mapa.
// Serviços gratuitos e sem chave: ViaCEP (com BrasilAPI de reserva) e Nominatim (OpenStreetMap).

export interface CepAddress {
  cep: string
  street: string
  neighborhood: string
  city: string
  state: string
  /** Algumas bases já trazem o ponto do CEP */
  lat?: number
  lng?: number
}

export const onlyDigits = (s: string) => (s || '').replace(/\D/g, '')

/** "86010000" → "86010-000" (aceita parcial enquanto digita) */
export function formatCep(value: string): string {
  const d = onlyDigits(value).slice(0, 8)
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d
}

async function fetchJson(url: string, timeoutMs = 6000): Promise<any> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  } finally {
    clearTimeout(t)
  }
}

/** Consulta o CEP. Retorna null quando o CEP não existe ou os serviços não respondem. */
export async function lookupCep(cep: string): Promise<CepAddress | null> {
  const d = onlyDigits(cep)
  if (d.length !== 8) return null

  const via = await fetchJson(`https://viacep.com.br/ws/${d}/json/`)
  if (via && !via.erro && via.localidade) {
    return {
      cep: formatCep(d),
      street: via.logradouro || '',
      neighborhood: via.bairro || '',
      city: via.localidade || '',
      state: via.uf || '',
    }
  }

  const br = await fetchJson(`https://brasilapi.com.br/api/cep/v2/${d}`)
  if (br && br.city) {
    const coords = br.location?.coordinates
    const lat = coords?.latitude ? parseFloat(coords.latitude) : NaN
    const lng = coords?.longitude ? parseFloat(coords.longitude) : NaN
    return {
      cep: formatCep(d),
      street: br.street || '',
      neighborhood: br.neighborhood || '',
      city: br.city || '',
      state: br.state || '',
      ...(Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : {}),
    }
  }
  return null
}

// ---------------------------------------------------------------------------
// Rua e número: guardados juntos no campo "address" ("Av. Brasil, 1200"),
// editados em dois campos no formulário.
// ---------------------------------------------------------------------------
const NUMBER_TAIL = /^(.*?)[,\s]+(?:n[ºo°.]?\s*)?(\d+[a-zA-Z]?|s\/?n)\s*$/i

export function splitStreetNumber(address: string): { street: string; number: string } {
  const a = (address || '').trim()
  const m = a.match(NUMBER_TAIL)
  if (m && m[1].trim()) {
    const streetPart = m[1].trim().replace(/,$/, '')
    // Sem vírgula, "Rua 15" é o nome da rua, não rua + número
    const hasComma = /,\s*(?:n[ºo°.]?\s*)?\S+\s*$/i.test(a)
    if (hasComma || streetPart.split(/\s+/).length >= 2) {
      return { street: streetPart, number: m[2].toUpperCase() === 'SN' ? 'S/N' : m[2] }
    }
  }
  return { street: a, number: '' }
}

export function joinStreetNumber(street: string, number: string): string {
  const s = (street || '').trim()
  const n = (number || '').trim()
  if (!s) return n ? `Nº ${n}` : ''
  return n ? `${s}, ${n}` : s
}

// ---------------------------------------------------------------------------
// Localizar o ponto: tenta do mais exato ao mais genérico.
// ---------------------------------------------------------------------------
export type LocatePrecision = 'numero' | 'rua' | 'cep' | 'bairro' | 'cidade'

export const PRECISION_LABEL: Record<LocatePrecision, string> = {
  numero: 'no número do endereço',
  rua: 'na rua (sem o número exato)',
  cep: 'pelo CEP',
  bairro: 'no centro do bairro',
  cidade: 'no centro da cidade',
}

export interface LocateInput {
  street?: string
  number?: string
  neighborhood?: string
  city?: string
  state?: string
  cep?: string
}

export interface LocateResult {
  lat: number
  lng: number
  precision: LocatePrecision
  label: string
}

interface NominatimHit {
  lat: string
  lon: string
  display_name: string
  address?: Record<string, string>
}

async function nominatim(params: Record<string, string>): Promise<NominatimHit | null> {
  const p = new URLSearchParams({
    format: 'jsonv2',
    limit: '1',
    addressdetails: '1',
    countrycodes: 'br',
    ...params,
  })
  const res = await fetch('https://nominatim.openstreetmap.org/search?' + p.toString(), {
    headers: { 'Accept-Language': 'pt-BR,pt;q=0.9' },
  }).catch(() => null)
  if (!res || !res.ok) return null
  const data = (await res.json().catch(() => [])) as NominatimHit[]
  return data[0] ?? null
}

const norm = (s: string) =>
  (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()

/** O resultado está na cidade pedida? (evita pin numa rua homônima de outra cidade) */
function inCity(hit: NominatimHit, city?: string): boolean {
  if (!city) return true
  const a = hit.address || {}
  const names = [a.city, a.town, a.municipality, a.village, a.city_district, a.county].filter(Boolean)
  if (names.length === 0) return norm(hit.display_name).includes(norm(city))
  return names.some((n) => norm(n as string) === norm(city)) || norm(hit.display_name).includes(norm(city))
}

const toResult = (hit: NominatimHit, precision: LocatePrecision): LocateResult => ({
  lat: Math.round(parseFloat(hit.lat) * 1e6) / 1e6,
  lng: Math.round(parseFloat(hit.lon) * 1e6) / 1e6,
  precision,
  label: hit.display_name,
})

/**
 * Procura o ponto do endereço, do mais exato para o mais genérico:
 * número → rua → CEP → bairro → cidade. Retorna null se nada for encontrado.
 */
export async function locateAddress(input: LocateInput): Promise<LocateResult | null> {
  const street = (input.street || '').trim()
  const number = (input.number || '').trim()
  const city = (input.city || '').trim()
  const state = (input.state || '').trim()
  const neighborhood = (input.neighborhood || '').trim()
  const cep = onlyDigits(input.cep || '')
  const place = { ...(city ? { city } : {}), ...(state ? { state } : {}), country: 'Brasil' }
  const validNumber = /^\d+[a-zA-Z]?$/.test(number)

  if (street && validNumber) {
    const hit = await nominatim({ street: `${number} ${street}`, ...place })
    if (hit && inCity(hit, city)) {
      // Só conta como "no número" se a base conhece aquele número
      return toResult(hit, hit.address?.house_number ? 'numero' : 'rua')
    }
  }
  if (street) {
    const hit = await nominatim({ street, ...place })
    if (hit && inCity(hit, city)) return toResult(hit, 'rua')
  }
  if (cep.length === 8) {
    const hit = await nominatim({ postalcode: formatCep(cep), country: 'Brasil' })
    if (hit && inCity(hit, city)) return toResult(hit, 'cep')
  }
  if (neighborhood && city) {
    const hit = await nominatim({ q: `${neighborhood}, ${city}${state ? ' - ' + state : ''}` })
    if (hit && inCity(hit, city)) return toResult(hit, 'bairro')
  }
  if (city) {
    const hit = await nominatim({ city, ...(state ? { state } : {}), country: 'Brasil' })
    if (hit) return toResult(hit, 'cidade')
  }
  return null
}
