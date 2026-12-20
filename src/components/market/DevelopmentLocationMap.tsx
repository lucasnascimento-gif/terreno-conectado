// Mapinha do cadastro de empreendimento: mostra onde o pin caiu.
// Dá para arrastar o pin ou clicar no ponto certo do mapa.
import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { createBaseMapLayers, type BaseMapId } from '@/components/map/basemaps'

interface DevelopmentLocationMapProps {
  lat: number | null | undefined
  lng: number | null | undefined
  /** Chamado quando o usuário arrasta o pin ou clica no mapa */
  onPick: (lat: number, lng: number) => void
  /** Zoom ao mostrar um ponto novo (mais perto quando o ponto é exato) */
  focusZoom?: number
}

const BRAZIL_CENTER: [number, number] = [-15.7942, -47.8822]
const round6 = (n: number) => Math.round(n * 1e6) / 1e6

const pinIcon = L.divIcon({
  className: 'dev-location-pin',
  html:
    '<svg width="30" height="40" viewBox="0 0 30 40" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M15 39s13-13.2 13-23.5C28 7.5 22.2 2 15 2S2 7.5 2 15.5C2 25.8 15 39 15 39z" fill="#C2552F" stroke="#fff" stroke-width="2.5"/>' +
    '<circle cx="15" cy="15.5" r="5" fill="#fff"/></svg>',
  iconSize: [30, 40],
  iconAnchor: [15, 39],
})

const VIEWS: { id: BaseMapId; name: string }[] = [
  { id: 'satellite-labels', name: 'Satélite' },
  { id: 'streets', name: 'Ruas' },
]

export function DevelopmentLocationMap({ lat, lng, onPick, focusZoom = 17 }: DevelopmentLocationMapProps) {
  const elRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markerRef = useRef<L.Marker | null>(null)
  const onPickRef = useRef(onPick)
  onPickRef.current = onPick
  const [view, setView] = useState<BaseMapId>('satellite-labels')
  const [ready, setReady] = useState(false)

  const hasPoint = typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)

  // Cria o mapa uma vez
  useEffect(() => {
    if (!elRef.current || mapRef.current) return
    const m = L.map(elRef.current, {
      center: hasPoint ? [lat as number, lng as number] : BRAZIL_CENTER,
      zoom: hasPoint ? focusZoom : 4,
      zoomControl: true,
      attributionControl: true,
      scrollWheelZoom: false,
    })
    m.on('click', (e: L.LeafletMouseEvent) => onPickRef.current(round6(e.latlng.lat), round6(e.latlng.lng)))
    mapRef.current = m
    setReady(true)
    // A janela anima ao abrir: recalcula o tamanho depois
    const t = setTimeout(() => m.invalidateSize(), 250)
    return () => {
      clearTimeout(t)
      m.remove()
      mapRef.current = null
      markerRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Fundo do mapa
  useEffect(() => {
    const m = mapRef.current
    if (!m || !ready) return
    const layers = createBaseMapLayers(L, view)
    layers.forEach((l) => l.addTo(m))
    return () => layers.forEach((l) => l.remove())
  }, [view, ready])

  // Pin: cria, move ou remove conforme as coordenadas do formulário
  useEffect(() => {
    const m = mapRef.current
    if (!m || !ready) return
    if (!hasPoint) {
      markerRef.current?.remove()
      markerRef.current = null
      return
    }
    const pos = L.latLng(lat as number, lng as number)
    if (!markerRef.current) {
      const mk = L.marker(pos, { icon: pinIcon, draggable: true, autoPan: true }).addTo(m)
      mk.on('dragend', () => {
        const p = mk.getLatLng()
        onPickRef.current(round6(p.lat), round6(p.lng))
      })
      markerRef.current = mk
      m.setView(pos, Math.max(m.getZoom(), focusZoom))
      return
    }
    const cur = markerRef.current.getLatLng()
    if (cur.lat !== pos.lat || cur.lng !== pos.lng) {
      markerRef.current.setLatLng(pos)
      // Só recentraliza se o ponto saiu da área visível
      if (!m.getBounds().pad(-0.15).contains(pos)) m.setView(pos, Math.max(m.getZoom(), focusZoom))
    }
  }, [lat, lng, hasPoint, ready, focusZoom])

  // Ao trocar a precisão (novo endereço buscado), aproxima no zoom indicado
  useEffect(() => {
    const m = mapRef.current
    if (!m || !ready || !hasPoint) return
    m.setView([lat as number, lng as number], focusZoom)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusZoom])

  return (
    <div className="relative rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800">
      <div ref={elRef} className="h-56 w-full bg-slate-100" data-testid="dev-location-map" />
      <div className="absolute top-2 right-2 z-[500] flex rounded-md overflow-hidden border border-slate-300 bg-white/90 text-[11px] font-semibold shadow-sm">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            onClick={() => setView(v.id)}
            className={`px-2 py-1 ${view === v.id ? 'bg-slate-800 text-white' : 'text-slate-700 hover:bg-slate-100'}`}
          >
            {v.name}
          </button>
        ))}
      </div>
      {!hasPoint && (
        <div className="absolute inset-x-0 bottom-0 z-[500] bg-white/90 px-3 py-1.5 text-[11px] text-slate-600 border-t border-slate-200">
          Sem localização ainda. Preencha o CEP ou o endereço, ou clique no ponto do empreendimento no mapa.
        </div>
      )}
    </div>
  )
}
