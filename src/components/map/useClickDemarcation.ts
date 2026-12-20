// Demarcação de área clicando no mapa, ponto a ponto.
// - cada clique adiciona um vértice; área e perímetro são recalculados ao vivo
// - com 3+ pontos, clicar no primeiro ponto (ou Enter) conclui
// - Backspace desfaz o último ponto; Esc cancela
// O mapa continua podendo ser arrastado e ampliado durante a demarcação.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type L from 'leaflet'
import type { Feature, Polygon } from 'geojson'
import { measureFeature, type GeoMeasurement } from '@/lib/geoMeasure'

const DRAW_COLOR = '#FACC15'

export interface ClickDemarcationResult {
  feature: Feature<Polygon>
  measurement: GeoMeasurement
}

function toPolygon(points: L.LatLng[]): Feature<Polygon> {
  const ring = points.map((p) => [p.lng, p.lat])
  ring.push([points[0].lng, points[0].lat])
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } }
}

function perimeterOpen(points: L.LatLng[]): number {
  let total = 0
  for (let i = 1; i < points.length; i++) total += points[i - 1].distanceTo(points[i])
  return total
}

export function useClickDemarcation(
  map: L.Map | null,
  Lm: typeof L | null,
  onFinish: (result: ClickDemarcationResult) => void,
) {
  const [active, setActive] = useState(false)
  const [points, setPoints] = useState<L.LatLng[]>([])
  const groupRef = useRef<L.LayerGroup | null>(null)
  const pointsRef = useRef<L.LatLng[]>([])
  pointsRef.current = points
  const onFinishRef = useRef(onFinish)
  onFinishRef.current = onFinish

  const measurement = useMemo(() => {
    if (points.length >= 3) return measureFeature(toPolygon(points))
    return null
  }, [points])
  const lineLength = useMemo(() => perimeterOpen(points), [points])

  const stop = useCallback(() => {
    setActive(false)
    setPoints([])
    groupRef.current?.clearLayers()
  }, [])

  const start = useCallback(() => {
    setPoints([])
    setActive(true)
  }, [])

  const undo = useCallback(() => {
    const prev = pointsRef.current
    if (prev.length <= 1) {
      stop()
      return
    }
    setPoints(prev.slice(0, -1))
  }, [stop])

  const finish = useCallback(() => {
    const prev = pointsRef.current
    if (prev.length < 3) return
    const feature = toPolygon(prev)
    stop()
    onFinishRef.current({ feature, measurement: measureFeature(feature) })
  }, [stop])

  // Cliques no mapa, cursor e teclado enquanto o modo está ativo
  useEffect(() => {
    if (!map || !active) return
    const container = map.getContainer()
    container.classList.add('map-demarcating')
    const hadDoubleClickZoom = map.doubleClickZoom.enabled()
    map.doubleClickZoom.disable()

    const onClick = (e: L.LeafletMouseEvent) => {
      setPoints((prev) => [...prev, e.latlng])
    }
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (e.key === 'Escape') stop()
      else if (e.key === 'Enter') finish()
      else if (e.key === 'Backspace') {
        e.preventDefault()
        undo()
      }
    }
    map.on('click', onClick)
    window.addEventListener('keydown', onKey)
    return () => {
      map.off('click', onClick)
      window.removeEventListener('keydown', onKey)
      container.classList.remove('map-demarcating')
      if (hadDoubleClickZoom) map.doubleClickZoom.enable()
    }
  }, [map, active, stop, finish, undo])

  // Prévia do desenho: vértices, linha/polígono tracejado
  useEffect(() => {
    if (!map || !Lm) return
    if (!groupRef.current) groupRef.current = Lm.layerGroup().addTo(map)
    const group = groupRef.current
    group.clearLayers()
    if (!active || points.length === 0) return

    const latlngs = points.map((p) => [p.lat, p.lng] as [number, number])
    if (points.length === 2) {
      Lm.polyline(latlngs, { color: DRAW_COLOR, weight: 3, dashArray: '6 6' }).addTo(group)
    } else if (points.length >= 3) {
      Lm.polygon(latlngs, {
        color: DRAW_COLOR,
        weight: 3,
        dashArray: '6 6',
        fillColor: DRAW_COLOR,
        fillOpacity: 0.3,
        interactive: false,
      }).addTo(group)
    }
    points.forEach((p, i) => {
      const first = i === 0
      const vertex = Lm.circleMarker(p, {
        radius: first ? 7 : 5,
        color: '#FFFFFF',
        weight: 2,
        fillColor: first ? '#22C55E' : DRAW_COLOR,
        fillOpacity: 1,
        bubblingMouseEvents: false,
      }).addTo(group)
      if (first && points.length >= 3) {
        vertex.bindTooltip('Clique aqui para fechar a área', {
          permanent: true,
          direction: 'top',
          offset: [0, -8],
        })
        vertex.on('click', () => finish())
      }
    })
  }, [map, Lm, active, points, finish])

  // Remove a camada de prévia ao desmontar
  useEffect(
    () => () => {
      groupRef.current?.remove()
      groupRef.current = null
    },
    [],
  )

  return { active, points, measurement, lineLength, start, cancel: stop, undo, finish }
}
