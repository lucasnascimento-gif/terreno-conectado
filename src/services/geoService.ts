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
