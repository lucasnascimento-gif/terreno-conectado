// Tipos do Mapa de Terrenos — fonte única compartilhada por serviços e componentes
import type { Geometry } from 'geojson'

// Registro de geometria desenhada/importada (coleção geo_features)
export interface GeoFeatureRecord {
  id: string
  land_id?: string | null
  label?: string
  geom_type: 'Polygon' | 'LineString' | 'Point'
  geometry: Geometry | unknown // GeoJSON Geometry (objeto ou string JSON)
  properties?: Record<string, unknown> | string
  area_sqm?: number | null
  perimeter_m?: number | null
  source?: 'draw' | 'import'
  notes?: string
  created_by_name?: string
  created: string
  updated: string
}

// Registro de arquivo geográfico importado (coleção geo_files)
export interface GeoFileRecord {
  id: string
  land_id?: string
  name: string
  file?: string
  geojson: unknown // GeoJSON FeatureCollection
  is_visible?: boolean
  feature_count?: number
  source_format?: 'kml' | 'kmz' | 'geojson'
  notes?: string
  created_by_name?: string
  created: string
  updated: string
}

// Ferramentas de desenho suportadas pelo Geoman
export type DrawTool = 'polygon' | 'rectangle' | 'circle' | 'line' | 'marker'

// Item resumido de terreno usado no painel do mapa
export interface MapLandItem {
  id: string
  code: string
  name: string
  city?: string
  stage_id?: string
}

// Representa uma demarcação originada de anexo da ficha de um terreno
export interface MapAttachedFileItem {
  documentId: string
  landId: string
  landName: string
  landCode?: string
  stageId?: string
  stageColor?: string
  stageName?: string
  fileName: string
  fileUrl?: string
  elementsCount: number
  totalAreaSqm: number
  features: Array<{
    id: string
    label: string
    areaSqm: number | null
    perimeterM: number | null
    geometry: Geometry
  }>
}

// Geometria desenhada no mapa repassada ao formulário de cadastro de terreno
export interface PendingMapGeometry {
  geometry: Geometry
  area_sqm: number
  perimeter_m?: number | null
  center?: [number, number] // [lat, lng] aproximado do desenho
  measurement?: import('@/lib/geoMeasure').GeoMeasurement
}
