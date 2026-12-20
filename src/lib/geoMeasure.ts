// Medidas geoespaciais no cliente (Turf.js) — área, perímetro, segmentos e vértices
import * as turf from '@turf/turf'
import type { Feature, Geometry } from 'geojson'

export interface SegmentMeasure {
  index: number
  from: [number, number] // [lng, lat]
  to: [number, number]
  distance_m: number
}

export interface VertexMeasure {
  index: number
  lat: number
  lng: number
}

export interface GeoMeasurement {
  area_sqm: number
  area_hectares: number
  perimeter_m: number
  segments: SegmentMeasure[]
  vertices: VertexMeasure[]
  line_length_m: number
  label: string
}

function round(n: number, decimals = 2): number {
  const factor = Math.pow(10, decimals)
  return Math.round(n * factor) / factor
}

export function formatM2(n: number): string {
  return round(n).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' m²'
}

export function formatHectares(n: number): string {
  return round(n, 4).toLocaleString('pt-BR', { maximumFractionDigits: 4 }) + ' ha'
}

export function formatMeters(n: number): string {
  if (n >= 1000) return round(n / 1000, 3).toLocaleString('pt-BR') + ' km'
  return round(n).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' m'
}

// Calcula todas as medidas de uma Feature GeoJSON
export function measureFeature(feature: Feature<Geometry>): GeoMeasurement {
  const geom = feature.geometry
  const result: GeoMeasurement = {
    area_sqm: 0,
    area_hectares: 0,
    perimeter_m: 0,
    segments: [],
    vertices: [],
    line_length_m: 0,
    label: '',
  }

  if (!geom) return result

  if (geom.type === 'Polygon' || geom.type === 'MultiPolygon') {
    result.area_sqm = round(turf.area(feature as any))
    result.area_hectares = round(result.area_sqm / 10000, 4)
    result.perimeter_m = round(turf.length(feature as any, { units: 'meters' }))
    result.label = `${formatM2(result.area_sqm)} • ${formatMeters(result.perimeter_m)}`
  } else if (geom.type === 'LineString' || geom.type === 'MultiLineString') {
    result.line_length_m = round(turf.length(feature as any, { units: 'meters' }))
    result.label = formatMeters(result.line_length_m)
  } else if (geom.type === 'Point') {
    result.label = 'Marcador'
  }

  // Segmentos e vértices (primeiro anel de Polygon ou a própria LineString)
  let ring: number[][] | null = null
  if (geom.type === 'Polygon') ring = geom.coordinates[0]
  else if (geom.type === 'LineString') ring = geom.coordinates

  if (ring && ring.length > 1) {
    for (let i = 0; i < ring.length - 1; i++) {
      const from = ring[i] as [number, number]
      const to = ring[i + 1] as [number, number]
      result.segments.push({
        index: i,
        from,
        to,
        distance_m: round(turf.distance(turf.point(from), turf.point(to), { units: 'meters' })),
      })
    }
    for (let i = 0; i < ring.length; i++) {
      result.vertices.push({
        index: i,
        lng: round(ring[i][0], 6),
        lat: round(ring[i][1], 6),
      })
    }
  }

  return result
}

// Converte um círculo (raio em metros) para Polygon GeoJSON
export function circleToPolygon(
  center: [number, number], // [lng, lat]
  radiusMeters: number,
  steps = 64,
): Feature<Geometry> {
  return turf.circle(center, radiusMeters, {
    steps,
    units: 'meters',
  }) as unknown as Feature<Geometry>
}

// Distância entre dois pontos [lng, lat] em metros
export function distanceMeters(a: [number, number], b: [number, number]): number {
  return round(turf.distance(turf.point(a), turf.point(b), { units: 'meters' }))
}
