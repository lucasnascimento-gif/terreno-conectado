// Utilitários de camada Leaflet ↔ GeoJSON e duplicação de desenhos
import L from 'leaflet'
import type { Feature, Geometry } from 'geojson'
import { measureFeature, type GeoMeasurement } from '@/lib/geoMeasure'

export interface DrawLayerInfo {
  layer: L.Layer
  feature: Feature<Geometry>
  measurement: GeoMeasurement
  layerId: number
}

// Converte uma camada Leaflet em Feature GeoJSON (com nome quando existir)
export function layerToFeature(layer: L.Layer): Feature<Geometry> | null {
  const geo = (layer as any).toGeoJSON?.()
  if (!geo || geo.type !== 'Feature' || !geo.geometry) return null
  const props = { ...(geo.properties || {}) }
  if (!props.name && (layer as any).options?.title) {
    props.name = (layer as any).options.title
  }
  return { type: 'Feature', properties: props, geometry: geo.geometry } as Feature<Geometry>
}

// Duplica uma camada com deslocamento fixo (~50 m) e devolve a nova Feature
export function duplicateLayer(
  map: L.Map,
  layer: L.Layer,
): { layer: L.Layer; feature: Feature<Geometry> } | null {
  const source = layerToFeature(layer)
  if (!source) return null
  const offset = 0.0005

  let newLayer: L.Layer | null = null
  const g = source.geometry

  if (g.type === 'Point') {
    const [lng, lat] = g.coordinates as [number, number]
    newLayer = L.marker([lat + offset, lng + offset])
  } else if (g.type === 'LineString') {
    const latlngs = (g.coordinates as [number, number][]).map(([lng, lat]) => [
      lat + offset,
      lng + offset,
    ])
    newLayer = L.polyline(latlngs as L.LatLngExpression[])
  } else if (g.type === 'Polygon') {
    const rings = (g.coordinates as number[][][]).map((ring) =>
      ring.map(([lng, lat]) => [lat + offset, lng + offset]),
    )
    newLayer = L.polygon(rings as L.LatLngExpression[][])
  } else if (g.type === 'MultiPolygon') {
    const polys = (g.coordinates as number[][][][]).map((poly) =>
      poly.map((ring) => ring.map(([lng, lat]) => [lat + offset, lng + offset])),
    )
    newLayer = L.polygon(polys as L.LatLngExpression[][][])
  } else if (g.type === 'MultiLineString') {
    const lines = (g.coordinates as number[][][]).map((line) =>
      line.map(([lng, lat]) => [lat + offset, lng + offset]),
    )
    newLayer = L.polyline(lines as L.LatLngExpression[][])
  }

  if (!newLayer) return null
  newLayer.addTo(map)
  newLayer.setStyle?.({ color: '#2563eb', fillColor: '#3b82f6', fillOpacity: 0.25, weight: 2 })
  // Copia o nome do original
  ;(newLayer as any).options = {
    ...((newLayer as any).options || {}),
    title: source.properties?.name,
  }
  const feature = layerToFeature(newLayer)
  if (!feature) {
    map.removeLayer(newLayer)
    return null
  }
  return { layer: newLayer, feature }
}
