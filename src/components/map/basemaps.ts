// Fundos de mapa disponíveis na tela "Mapa de Terrenos".
// Todos de uso livre: Esri (imagens e rótulos), CARTO e OpenStreetMap.
import L from 'leaflet'

export type BaseMapId = 'satellite' | 'satellite-labels' | 'dark' | 'streets'

export interface BaseMapOption {
  id: BaseMapId
  name: string
  description: string
}

export const BASE_MAPS: BaseMapOption[] = [
  {
    id: 'satellite',
    name: 'Satélite HD',
    description: 'Imagem de satélite de alta resolução',
  },
  {
    id: 'satellite-labels',
    name: 'Satélite com ruas',
    description: 'Satélite com nomes de ruas, bairros e cidades',
  },
  {
    id: 'dark',
    name: 'Escuro',
    description: 'Fundo escuro de alto contraste para analisar as áreas',
  },
  {
    id: 'streets',
    name: 'Ruas',
    description: 'Mapa urbano com logradouros e bairros (OpenStreetMap)',
  },
]

const ESRI_IMAGERY =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
const ESRI_ROADS =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}'
const ESRI_PLACES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'

/** Cria as camadas de um fundo de mapa (algumas são satélite + rótulos por cima). */
export function createBaseMapLayers(Lm: typeof L, id: BaseMapId): L.TileLayer[] {
  const esriAttribution = 'Esri, Maxar, Earthstar Geographics'
  switch (id) {
    case 'satellite-labels':
      return [
        Lm.tileLayer(ESRI_IMAGERY, { maxZoom: 20, maxNativeZoom: 19, attribution: esriAttribution }),
        Lm.tileLayer(ESRI_ROADS, { maxZoom: 20, maxNativeZoom: 19, opacity: 0.9 }),
        Lm.tileLayer(ESRI_PLACES, { maxZoom: 20, maxNativeZoom: 19 }),
      ]
    case 'dark':
      return [
        Lm.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
          maxZoom: 20,
          subdomains: 'abcd',
          attribution: '© OpenStreetMap contributors © CARTO',
        }),
      ]
    case 'streets':
      return [
        Lm.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '© OpenStreetMap contributors',
        }),
      ]
    default:
      return [
        Lm.tileLayer(ESRI_IMAGERY, { maxZoom: 20, maxNativeZoom: 19, attribution: esriAttribution }),
      ]
  }
}

/** Cores para as áreas demarcadas. A primeira (amarelo) é a padrão. */
export const AREA_COLORS = [
  '#FACC15',
  '#F97316',
  '#EF4444',
  '#EC4899',
  '#8B5CF6',
  '#3B82F6',
  '#06B6D4',
  '#10B981',
  '#FFFFFF',
]
export const DEFAULT_AREA_COLOR = AREA_COLORS[0]
