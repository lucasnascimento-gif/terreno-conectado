// Camada Leaflet para uma Feature GeoJSON importada (arquivo geográfico ou área delimitada)
import L from 'leaflet'
import type { Feature, Geometry } from 'geojson'

const IMPORTED_STYLE = { color: '#f97316', fillColor: '#fb923c', fillOpacity: 0.25, weight: 2 }

export interface ImportedLayerRef {
  layer: L.Layer
  featureId: string
  fileRecordId?: string
}

// Adiciona uma Feature ao mapa com estilo de importação e etiqueta opcional
export function addImportedFeature(
  map: L.Map,
  feature: Feature<Geometry>,
  opts: {
    layerGroup?: L.LayerGroup
    label?: string
    style?: L.PathOptions
    customPopupHtml?: string
    onPopupOpen?: () => void
    onClick?: () => void
  } = {},
): L.Layer | null {
  const geoLayer = L.geoJSON(feature as any, {
    style: opts.style || IMPORTED_STYLE,
    pointToLayer: (_f, latlng) =>
      L.marker(latlng, {
        icon: L.divIcon({
          className: 'geo-import-marker',
          html: `<div class="geo-pin" style="${opts.style?.color ? `background:${opts.style.color}` : ''}"></div>`,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        }),
      }),
  })
  const layer = geoLayer.getLayers()[0]
  if (!layer) return null

  const isArea = feature.geometry?.type === 'Polygon' || feature.geometry?.type === 'MultiPolygon'
  if (opts.label && 'setStyle' in layer) {
    // Áreas: etiqueta fixa com nome/medida. Linhas (ex.: curvas de nível): só ao passar o mouse
    ;(layer as any).bindTooltip?.(opts.label, {
      permanent: isArea,
      sticky: !isArea,
      direction: isArea ? 'center' : 'top',
      className: 'geo-label',
    })
  } else if (opts.label) {
    ;(layer as any).bindTooltip?.(opts.label, {
      permanent: true,
      direction: 'top',
      className: 'geo-label',
    })
  }

  if (opts.customPopupHtml) {
    ;(layer as any).bindPopup?.(opts.customPopupHtml, {
      className: 'land-map-popup',
      offset: [0, -5],
    })
    if (opts.onPopupOpen) {
      ;(layer as any).on?.('popupopen', () => {
        opts.onPopupOpen?.()
      })
    }
  } else {
    ;(layer as any).bindPopup?.(featureLabelHtml(feature, opts.label))
  }

  if (opts.onClick) {
    ;(layer as any).on?.('click', () => {
      opts.onClick?.()
    })
  }

  if (opts.layerGroup) {
    opts.layerGroup.addLayer(layer)
  } else {
    layer.addTo(map)
  }
  return layer
}

function featureLabelHtml(feature: Feature<Geometry>, label?: string): string {
  const name = (feature.properties?.name as string) || label || 'Elemento'
  const desc = feature.properties?.description as string | undefined
  return `<div class="geo-popup"><strong>${escapeHtml(name)}</strong>${
    desc ? `<br><span class="text-[10px]">${escapeHtml(desc)}</span>` : ''
  }</div>`
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}
