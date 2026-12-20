import pb from '@/lib/db'
import type { GeoFeatureRecord, GeoFileRecord } from '@/types/geo'

// Serviço do Mapa de Terrenos (Fase 1): geometrias desenhadas e arquivos
// geográficos importados, sempre vinculados a terrenos existentes.
// Os tipos GeoFeature/GeoFile espelham o schema (land_id, label/geom_type/geometry/
// properties/area_sqm/perimeter_m/source e land_id/name/file/geojson/is_visible/
// feature_count/source_format).

export type { GeoFeatureRecord, GeoFileRecord } from '@/types/geo'

export const geoFeaturesService = {
  async list(filter = ''): Promise<GeoFeatureRecord[]> {
    return await pb.collection('geo_features').getFullList<GeoFeatureRecord>({
      filter,
      sort: '-created',
    })
  },

  async listAll(): Promise<GeoFeatureRecord[]> {
    return await pb.collection('geo_features').getFullList<GeoFeatureRecord>({
      sort: '-created',
    })
  },

  async listByLand(landId: string): Promise<GeoFeatureRecord[]> {
    return await pb.collection('geo_features').getFullList<GeoFeatureRecord>({
      filter: `land_id = "${landId}"`,
      sort: '-created',
    })
  },

  async create(data: Partial<GeoFeatureRecord>): Promise<GeoFeatureRecord> {
    return await pb.collection('geo_features').create<GeoFeatureRecord>(data)
  },

  async update(id: string, data: Partial<GeoFeatureRecord>): Promise<GeoFeatureRecord> {
    return await pb.collection('geo_features').update<GeoFeatureRecord>(id, data)
  },

  async delete(id: string): Promise<boolean> {
    return await pb.collection('geo_features').delete(id)
  },
}

export const geoFilesService = {
  async list(filter = ''): Promise<GeoFileRecord[]> {
    return await pb.collection('geo_files').getFullList<GeoFileRecord>({
      filter,
      sort: '-created',
    })
  },

  async listAll(): Promise<GeoFileRecord[]> {
    return await pb.collection('geo_files').getFullList<GeoFileRecord>({
      sort: '-created',
    })
  },

  async listByLand(landId: string): Promise<GeoFileRecord[]> {
    return await pb.collection('geo_files').getFullList<GeoFileRecord>({
      filter: `land_id = "${landId}"`,
      sort: '-created',
    })
  },

  async create(data: FormData | Partial<GeoFileRecord>): Promise<GeoFileRecord> {
    return await pb.collection('geo_files').create<GeoFileRecord>(data)
  },

  async update(id: string, data: Partial<GeoFileRecord>): Promise<GeoFileRecord> {
    return await pb.collection('geo_files').update<GeoFileRecord>(id, data)
  },

  async delete(id: string): Promise<boolean> {
    return await pb.collection('geo_files').delete(id)
  },

  getFileUrl(rec: GeoFileRecord): string {
    if (!rec.file) return ''
    return pb.files.getURL(rec as any, rec.file)
  },
}

// Acesso único do MapView aos dois serviços (evita importar os dois nomes longos)
export const geoService = {
  features: geoFeaturesService,
  files: geoFilesService,
}

// Geocodificação gratuita (Nominatim / OpenStreetMap) — sem chave de API
export interface GeocodeResult {
  display_name: string
  lat: number
  lon: number
  type: string
}

export async function geocodeAddress(query: string): Promise<GeocodeResult[]> {
  const url =
    'https://nominatim.openstreetmap.org/search?format=json&limit=6&addressdetails=1&q=' +
    encodeURIComponent(query)
  const res = await fetch(url, {
    headers: { 'Accept-Language': 'pt-BR,pt;q=0.9' },
  })
  if (!res.ok) {
    throw new Error('Falha na busca de endereço (Nominatim).')
  }
  const data = (await res.json()) as Array<{
    display_name: string
    lat: string
    lon: string
    type: string
  }>
  return data.map((d) => ({
    display_name: d.display_name,
    lat: parseFloat(d.lat),
    lon: parseFloat(d.lon),
    type: d.type || 'place',
  }))
}

// ---------------------------------------------------------------------------
// Busca de lugares para o mapa: CEP, endereço, bairro, cidade.
// Prioriza o Brasil e a região visível do mapa, e sugere um zoom por tipo.
// ---------------------------------------------------------------------------
export interface PlaceResult {
  label: string
  detail: string
  lat: number
  lon: number
  zoom: number
}

export interface PlaceSearchOptions {
  /** Região visível do mapa [oeste, sul, leste, norte] para priorizar resultados próximos */
  viewbox?: [number, number, number, number]
}

const CEP_REGEX = /^\d{5}-?\d{3}$/

function zoomForPlace(cls: string, type: string, addresstype?: string): number {
  const kind = addresstype || type
  if (['state', 'region'].includes(kind)) return 7
  if (['city', 'town', 'municipality', 'county'].includes(kind)) return 13
  if (['village', 'hamlet', 'suburb', 'neighbourhood', 'quarter', 'city_district'].includes(kind))
    return 15
  if (cls === 'highway' || kind === 'road') return 17
  if (['postcode'].includes(kind)) return 16
  if (cls === 'building' || kind === 'house' || kind === 'building') return 18
  return 16
}

export async function searchPlaces(
  query: string,
  options: PlaceSearchOptions = {},
): Promise<PlaceResult[]> {
  const q = query.trim()
  const params = new URLSearchParams({
    format: 'jsonv2',
    limit: '8',
    addressdetails: '1',
    countrycodes: 'br',
  })
  if (CEP_REGEX.test(q)) {
    params.set('postalcode', q.replace(/\D/g, '').replace(/^(\d{5})(\d{3})$/, '$1-$2'))
  } else {
    params.set('q', q)
  }
  if (options.viewbox) params.set('viewbox', options.viewbox.join(','))

  const res = await fetch('https://nominatim.openstreetmap.org/search?' + params.toString(), {
    headers: { 'Accept-Language': 'pt-BR,pt;q=0.9' },
  })
  if (!res.ok) throw new Error('Falha na busca de endereço.')
  const data = (await res.json()) as Array<{
    display_name: string
    name?: string
    lat: string
    lon: string
    category?: string
    class?: string
    type: string
    addresstype?: string
  }>

  return data.map((d) => {
    const parts = d.display_name.split(',').map((s) => s.trim())
    const label = d.name || parts[0]
    const detail = parts.filter((p) => p !== label).slice(0, 4).join(', ')
    return {
      label,
      detail,
      lat: parseFloat(d.lat),
      lon: parseFloat(d.lon),
      zoom: zoomForPlace(d.category || d.class || '', d.type, d.addresstype),
    }
  })
}

/** Lê "lat, lng" aceitando vírgula ou ponto decimal (ex.: "-23,55; -46,63" ou "-23.55, -46.63"). */
export function parseCoordinates(text: string): { lat: number; lng: number } | null {
  const t = text.trim()
  let m = t.match(/^(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)$/)
  if (!m) m = t.match(/^(-?\d+(?:,\d+)?)\s*[;\s]\s*(-?\d+(?:,\d+)?)$/)
  if (!m) return null
  const lat = parseFloat(m[1].replace(',', '.'))
  const lng = parseFloat(m[2].replace(',', '.'))
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
  return { lat, lng }
}
