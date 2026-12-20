// Camada de desenho/edição do mapa — Leaflet-Geoman + medidas Turf.js
import { useEffect, useRef, useState } from 'react'
import * as L from 'leaflet'
import type { Feature, Geometry } from 'geojson'
import { measureFeature, circleToPolygon, type GeoMeasurement } from '@/lib/geoMeasure'
import { layerToFeature, type DrawLayerInfo } from '@/components/map/geoLayerUtils'
import '@/styles/geoman.css'
import '@geoman-io/leaflet-geoman-free'

export function useGeoman({
  map,
  onCreate,
  onEdit,
  onDelete,
}: {
  map: L.Map | null
  onCreate?: (info: DrawLayerInfo) => void
  onEdit?: (info: DrawLayerInfo) => void
  onDelete?: (layerId: number) => void
}) {
  const [activeMeasure, setActiveMeasure] = useState<GeoMeasurement | null>(null)
  const [drawing, setDrawing] = useState(false)
  const layersRef = useRef<Map<number, DrawLayerInfo>>(new Map())
  const handlersRef = useRef({ onCreate, onEdit, onDelete })
  handlersRef.current = { onCreate, onEdit, onDelete }

  // Configura o Geoman e os eventos uma vez por mapa
  useEffect(() => {
    if (!map || !(map as any).pm) return
    const pm = (map as any).pm

    pm.addControls({
      position: 'topleft',
      drawMarker: true,
      drawCircleMarker: false,
      drawPolyline: true,
      drawPolygon: true,
      drawRectangle: true,
      drawCircle: true,
      editMode: true,
      dragMode: true,
      cutPolygon: false,
      removalMode: true,
      rotateMode: false,
      oneBlock: true,
    })
    pm.setPathOptions({
      color: '#2563eb',
      fillColor: '#3b82f6',
      fillOpacity: 0.25,
      weight: 2,
    })

    // Converte círculos (Point + raio) em Polygon real para medição/armazenamento
    const normalizeFeature = (
      layer: any,
      raw: Feature<Geometry> | null,
    ): Feature<Geometry> | null => {
      if (!raw) return null
      if (typeof layer.getRadius === 'function' && raw.geometry.type === 'Point') {
        const center = layer.getLatLng()
        const poly = circleToPolygon([center.lng, center.lat], layer.getRadius())
        return {
          type: 'Feature',
          properties: { ...(raw.properties || {}), radius_m: layer.getRadius() },
          geometry: poly.geometry,
        }
      }
      return raw
    }

    const onCreateEnd = (e: any) => {
      const layer = e.layer
      const feature = normalizeFeature(layer, layerToFeature(layer))
      if (!feature) return
      const measurement = measureFeature(feature as Feature<Geometry>)
      const info: DrawLayerInfo = {
        layer,
        feature,
        measurement,
        layerId: (layer as any)._leaflet_id,
      }
      layersRef.current.set(info.layerId, info)
      setActiveMeasure(measurement)
      handlersRef.current.onCreate?.(info)
    }

    const onLayerEdit = (e: any) => {
      const layer = e.layer
      const id = (layer as any)._leaflet_id
      const existing = layersRef.current.get(id)
      const feature = normalizeFeature(layer, layerToFeature(layer))
      if (!feature) return
      const measurement = measureFeature(feature as Feature<Geometry>)
      if (existing) {
        existing.feature = feature
        existing.measurement = measurement
      }
      setActiveMeasure(measurement)
      handlersRef.current.onEdit?.({ layer, feature, measurement, layerId: id })
    }

    const onLayerRemove = (e: any) => {
      const id = (e.layer as any)._leaflet_id
      layersRef.current.delete(id)
      handlersRef.current.onDelete?.(id)
    }

    const drawStart = () => setDrawing(true)
    const drawEnd = () => setDrawing(false)

    map.on('pm:create', onCreateEnd)
    map.on('pm:edit', onLayerEdit)
    map.on('pm:remove', onLayerRemove)
    map.on('pm:drawstart', drawStart)
    map.on('pm:drawend', drawEnd)

    return () => {
      map.off('pm:create', onCreateEnd)
      map.off('pm:edit', onLayerEdit)
      map.off('pm:remove', onLayerRemove)
      map.off('pm:drawstart', drawStart)
      map.off('pm:drawend', drawEnd)
    }
  }, [map])

  return { activeMeasure, drawing, layersRef, setActiveMeasure }
}
