// Janela "Delimitar no mapa" do cadastro do terreno.
// Abre um mapa com busca (CEP, endereço, coordenadas) e fundos de mapa; o usuário
// clica ponto a ponto no contorno do terreno e confirma. A área volta para o
// formulário e é gravada junto com o terreno ao salvar.
import { useCallback, useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { Feature, Polygon } from 'geojson'
import { Check, MousePointerClick, RotateCcw } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { formatM2, formatMeters, type GeoMeasurement } from '@/lib/geoMeasure'
import { MapSearchBar, type MapSearchPick } from '@/components/map/MapSearchBar'
import { BaseMapPicker } from '@/components/map/BaseMapPicker'
import { createBaseMapLayers, DEFAULT_AREA_COLOR, type BaseMapId } from '@/components/map/basemaps'
import { useClickDemarcation, type ClickDemarcationResult } from '@/components/map/useClickDemarcation'
import { DemarcationBar, DemarcationHint } from '@/components/map/DemarcationBar'

export interface DelimitedArea {
  feature: Feature<Polygon>
  measurement: GeoMeasurement
}

interface LandAreaPickerDialogProps {
  open: boolean
  onClose: () => void
  onConfirm: (area: DelimitedArea) => void
  /** Área já delimitada (para mostrar e refazer) */
  initialArea?: DelimitedArea | null
  /** Ponto para centralizar ao abrir ([lat, lng]) */
  initialCenter?: [number, number] | null
  /** Texto para buscar automaticamente ao abrir (ex.: "Rua X, Campinas - SP") */
  initialQuery?: string
}

const BRAZIL_CENTER: [number, number] = [-15.7942, -47.8822]

export function LandAreaPickerDialog({
  open,
  onClose,
  onConfirm,
  initialArea,
  initialCenter,
  initialQuery,
}: LandAreaPickerDialogProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [map, setMap] = useState<L.Map | null>(null)
  const [baseMap, setBaseMap] = useState<BaseMapId>('satellite')
  const [area, setArea] = useState<DelimitedArea | null>(initialArea ?? null)
  const areaLayerRef = useRef<L.GeoJSON | null>(null)
  const pinRef = useRef<L.Marker | null>(null)

  useEffect(() => {
    if (open) setArea(initialArea ?? null)
  }, [open, initialArea])

  // Cria o mapa quando a janela abre (o container só existe com a janela aberta)
  const attachContainer = useCallback(
    (el: HTMLDivElement | null) => {
      containerRef.current = el
      if (!el || !open) return
      const m = L.map(el, {
        center: initialCenter ?? BRAZIL_CENTER,
        zoom: initialCenter ? 17 : 4,
        zoomControl: false,
        attributionControl: true,
      })
      // Zoom no canto inferior direito: o topo fica para a busca e os botões
      L.control.zoom({ position: 'bottomright' }).addTo(m)
      setMap(m)
      // A janela anima ao abrir: recalcula o tamanho depois
      setTimeout(() => m.invalidateSize(), 250)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open],
  )

  // Remove o mapa ao fechar
  useEffect(() => {
    if (open || !map) return
    map.remove()
    setMap(null)
    areaLayerRef.current = null
    pinRef.current = null
  }, [open, map])

  // Fundo do mapa
  useEffect(() => {
    if (!map) return
    const layers = createBaseMapLayers(L, baseMap)
    layers.forEach((l) => l.addTo(map))
    return () => {
      layers.forEach((l) => l.remove())
    }
  }, [map, baseMap])

  // Área delimitada desenhada no mapa
  useEffect(() => {
    if (!map) return
    areaLayerRef.current?.remove()
    areaLayerRef.current = null
    if (!area) return
    areaLayerRef.current = L.geoJSON(area.feature, {
      style: {
        color: DEFAULT_AREA_COLOR,
        weight: 3,
        fillColor: DEFAULT_AREA_COLOR,
        fillOpacity: 0.3,
      },
      interactive: false,
    }).addTo(map)
  }, [map, area])

  // Ao abrir com uma área existente, enquadra; senão, busca o endereço do cadastro
  const didInitialFocus = useRef(false)
  useEffect(() => {
    if (!open) {
      didInitialFocus.current = false
      return
    }
    if (!map || didInitialFocus.current) return
    didInitialFocus.current = true
    if (initialArea) {
      const b = L.geoJSON(initialArea.feature).getBounds()
      if (b.isValid()) map.fitBounds(b, { padding: [60, 60], maxZoom: 18 })
    }
  }, [open, map, initialArea])

  const handleDone = useCallback((result: ClickDemarcationResult) => {
    setArea({ feature: result.feature, measurement: result.measurement })
  }, [])
  const demarcation = useClickDemarcation(map, L, handleDone)

  const handleSearchPick = (pick: MapSearchPick) => {
    if (!map) return
    pinRef.current?.remove()
    pinRef.current = L.marker([pick.lat, pick.lng], {
      icon: L.divIcon({
        className: 'map-search-pin',
        html: '<span class="map-search-pin__dot"></span>',
        iconSize: [22, 22],
        iconAnchor: [11, 22],
      }),
      keyboard: false,
      interactive: false,
    }).addTo(map)
    map.flyTo([pick.lat, pick.lng], Math.max(pick.zoom, 16), { duration: 0.8 })
  }

  const startDrawing = () => {
    setArea(null)
    demarcation.start()
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          demarcation.cancel()
          onClose()
        }
      }}
    >
      <DialogContent
        overlayClassName="z-[1300]"
        className="z-[1310] sm:max-w-5xl w-[calc(100vw-1.5rem)] h-[calc(100vh-3rem)] max-h-[860px] p-0 gap-0 flex flex-col overflow-hidden bg-brand-papel-light border-brand-line text-brand-grafite"
        onEscapeKeyDown={(e) => {
          // Esc cancela a demarcação em andamento, não fecha a janela
          if (demarcation.active) e.preventDefault()
        }}
      >
        <DialogHeader className="px-5 pt-4 pb-3 border-b border-brand-line space-y-1">
          <DialogTitle className="text-base">Delimitar o terreno no mapa</DialogTitle>
          <p className="text-xs text-brand-grafite-muted">
            Busque o endereço, o CEP ou as coordenadas, clique em <strong>Marcar no mapa</strong> e
            vá clicando no contorno do terreno.
          </p>
        </DialogHeader>

        <div className="relative flex-1 min-h-0">
          <div ref={attachContainer} className="absolute inset-0 z-0" />

          <MapSearchBar
            onResult={handleSearchPick}
            onClear={() => {
              pinRef.current?.remove()
              pinRef.current = null
            }}
            initialQuery={initialQuery}
            getViewbox={() => {
              const b = map?.getBounds()
              return b ? [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()] : undefined
            }}
          />

          <div className="absolute top-3 right-3 z-[1000] flex items-center gap-2">
            {demarcation.active ? (
              <div className="bg-brand-papel-light/95 rounded-xl p-1 shadow-lg border border-brand-line">
                <DemarcationBar
                  pointsCount={demarcation.points.length}
                  lineLength={demarcation.lineLength}
                  measurement={demarcation.measurement}
                  onFinish={demarcation.finish}
                  onUndo={demarcation.undo}
                  onCancel={demarcation.cancel}
                />
              </div>
            ) : (
              <>
                <div className="bg-brand-papel-light/95 rounded-lg shadow-lg">
                  <BaseMapPicker value={baseMap} onChange={setBaseMap} />
                </div>
                <button
                  type="button"
                  onClick={startDrawing}
                  className="h-8 px-3 rounded-lg bg-brand-terracota hover:bg-brand-terracota-hover text-white text-xs font-bold flex items-center gap-1.5 shadow-lg"
                >
                  {area ? (
                    <>
                      <RotateCcw className="w-3.5 h-3.5" /> Refazer
                    </>
                  ) : (
                    <>
                      <MousePointerClick className="w-3.5 h-3.5" /> Marcar no mapa
                    </>
                  )}
                </button>
              </>
            )}
          </div>

          {demarcation.active && <DemarcationHint pointsCount={demarcation.points.length} />}
        </div>

        <div className="px-5 py-3 border-t border-brand-line flex flex-wrap items-center gap-3 justify-between">
          <div className="text-xs">
            {area ? (
              <span className="font-semibold text-brand-grafite">
                Área delimitada: {formatM2(area.measurement.area_sqm)} ·{' '}
                {formatMeters(area.measurement.perimeter_m)} de perímetro
              </span>
            ) : (
              <span className="text-brand-grafite-muted">Nenhuma área delimitada ainda.</span>
            )}
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                demarcation.cancel()
                onClose()
              }}
              className="border-brand-line"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={!area || demarcation.active}
              onClick={() => area && onConfirm(area)}
              className="bg-brand-terracota hover:bg-brand-terracota-hover text-white gap-1.5"
            >
              <Check className="w-4 h-4" /> Usar esta área
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
