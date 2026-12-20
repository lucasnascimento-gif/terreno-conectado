// Importação e exportação de arquivos geográficos: KML, KMZ e GeoJSON
// KML/KMZ → GeoJSON no cliente (toGeoJSON); KMZ é um ZIP lido com JSZip.
import * as toGeoJSON from '@tmcw/togeojson'
import JSZip from 'jszip'
import * as turf from '@turf/turf'
import type { Feature, FeatureCollection, Geometry } from 'geojson'
import { measureFeature, formatM2, formatMeters, type GeoMeasurement } from '@/lib/geoMeasure'

export type GeoFileType = 'kml' | 'kmz' | 'geojson'

export interface ParsedGeoFile {
  type: GeoFileType
  collection: FeatureCollection<Geometry>
  elementsCount: number
  measurements: GeoMeasurement[]
}

function detectType(filename: string): GeoFileType | null {
  const lower = filename.toLowerCase()
  if (lower.endsWith('.kmz')) return 'kmz'
  if (lower.endsWith('.kml')) return 'kml'
  if (lower.endsWith('.json') || lower.endsWith('.geojson')) return 'geojson'
  return null
}

export function isSupportedGeoFile(filename: string): boolean {
  return detectType(filename) !== null
}

// Converte um documento KML (texto) em FeatureCollection usando DOMParser do browser
function parseKmlText(kmlText: string): FeatureCollection<Geometry> {
  const doc = new DOMParser().parseFromString(kmlText, 'text/xml')
  const fc = toGeoJSON.kml(doc)
  return fc as FeatureCollection<Geometry>
}

// Lê o arquivo enviado e devolve um FeatureCollection GeoJSON com medidas
export async function parseGeoFile(file: File): Promise<ParsedGeoFile> {
  const type = detectType(file.name)
  if (!type) {
    throw new Error('Formato não suportado. Envie KML, KMZ ou GeoJSON.')
  }

  let fc: FeatureCollection<Geometry>

  if (type === 'kmz') {
    const zip = await JSZip.loadAsync(await file.arrayBuffer())
    const kmlEntry = Object.keys(zip.files).find(
      (name) => name.toLowerCase().endsWith('.kml') && !name.startsWith('__MACOSX'),
    )
    if (!kmlEntry) {
      throw new Error('O arquivo KMZ não contém um .kml interno.')
    }
    const kmlText = await zip.files[kmlEntry].async('text')
    fc = parseKmlText(kmlText)
  } else if (type === 'kml') {
    fc = parseKmlText(await file.text())
  } else {
    try {
      const parsed = JSON.parse(await file.text())
      // Aceita FeatureCollection, Feature único ou geometria crua
      if (parsed.type === 'FeatureCollection') fc = parsed
      else if (parsed.type === 'Feature') fc = { type: 'FeatureCollection', features: [parsed] }
      else if (parsed.type && parsed.coordinates)
        fc = {
          type: 'FeatureCollection',
          features: [{ type: 'Feature', properties: {}, geometry: parsed }],
        }
      else throw new Error('GeoJSON sem geometrias reconhecíveis.')
    } catch (err) {
      if ((err as Error)?.message?.includes('GeoJSON')) throw err
      throw new Error('GeoJSON inválido ou corrompido.')
    }
  }

  // Remove features sem geometria e injeta nomes/descrições do KML
  const features = (fc.features || []).filter((f) => f.geometry)
  if (features.length === 0) {
    throw new Error('Nenhum elemento (polígono, linha ou ponto) encontrado no arquivo.')
  }

  const measurements: GeoMeasurement[] = []
  for (const f of features) {
    const name = (f.properties && (f.properties.name || f.properties.Name)) || 'Elemento'
    const description =
      (f.properties && (f.properties.description || f.properties.Description)) || ''
    f.properties = {
      name: String(name),
      description: String(description),
      ...((f.properties || {}) as object),
    }
    measurements.push(measureFeature(f as Feature<Geometry>))
  }

  return {
    type,
    collection: { type: 'FeatureCollection', features },
    elementsCount: features.length,
    measurements,
  }
}

// Resumo legível dos elementos (usado na lista e nas etiquetas)
export function summarizeElements(fc: FeatureCollection<Geometry>): string {
  const counts = { polygons: 0, lines: 0, points: 0 }
  for (const f of fc.features) {
    const g = f.geometry
    if (!g) continue
    if (g.type === 'Polygon' || g.type === 'MultiPolygon') counts.polygons++
    else if (g.type === 'LineString' || g.type === 'MultiLineString') counts.lines++
    else if (g.type === 'Point' || g.type === 'MultiPoint') counts.points++
  }
  const parts = []
  if (counts.polygons) parts.push(`${counts.polygons} polígono${counts.polygons > 1 ? 's' : ''}`)
  if (counts.lines) parts.push(`${counts.lines} linha${counts.lines > 1 ? 's' : ''}`)
  if (counts.points) parts.push(`${counts.points} ponto${counts.points > 1 ? 's' : ''}`)
  return parts.join(' • ') || 'vazio'
}

// Exporta um FeatureCollection de volta para KML (texto). Com filename, baixa o arquivo.
export function exportToKml(fc: FeatureCollection<Geometry>, filename?: string): string {
  const esc = (s: string) =>
    String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')

  const coordsToKml = (coords: unknown): string => {
    // Achata recursivamente para pares "lon,lat,0"
    const flat: string[] = []
    const walk = (c: unknown) => {
      if (typeof c === 'number') return
      if (Array.isArray(c) && typeof c[0] === 'number') {
        flat.push(`${c[0]},${c[1]},0`)
        return
      }
      if (Array.isArray(c)) for (const inner of c) walk(inner)
    }
    walk(coords)
    return flat.join(' ')
  }

  const geometryToKml = (g: Geometry): string => {
    switch (g.type) {
      case 'Point':
        return `<Point><coordinates>${coordsToKml(g.coordinates)}</coordinates></Point>`
      case 'LineString':
        return `<LineString><coordinates>${coordsToKml(g.coordinates)}</coordinates></LineString>`
      case 'Polygon':
        return `<Polygon><outerBoundaryIs><LinearRing><coordinates>${coordsToKml(
          g.coordinates,
        )}</coordinates></LinearRing></outerBoundaryIs></Polygon>`
      case 'MultiLineString':
        return `<MultiGeometry>${(g.coordinates as number[][][])
          .map((line) => `<LineString><coordinates>${coordsToKml(line)}</coordinates></LineString>`)
          .join('')}</MultiGeometry>`
      case 'MultiPolygon':
        return `<MultiGeometry>${(g.coordinates as number[][][][])
          .map(
            (poly) =>
              `<Polygon><outerBoundaryIs><LinearRing><coordinates>${coordsToKml(
                poly,
              )}</coordinates></LinearRing></outerBoundaryIs></Polygon>`,
          )
          .join('')}</MultiGeometry>`
      default:
        return ''
    }
  }

  let kml = `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document>\n`
  for (const f of fc.features) {
    const name = esc(String(f.properties?.name || 'Elemento'))
    const desc = f.properties?.description
      ? `<description>${esc(String(f.properties.description))}</description>`
      : ''
    const geom = geometryToKml(f.geometry)
    if (!geom) continue
    kml += `<Placemark><name>${name}</name>${desc}${geom}</Placemark>\n`
  }
  kml += `</Document></kml>`
  if (filename) {
    const blob = new Blob([kml], { type: 'application/vnd.google-earth.kml+xml' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${filename}.kml`
    a.click()
    URL.revokeObjectURL(url)
  }
  return kml
}

// Medidas agregadas de um arquivo (área total dos polígonos)
export function totalAreaSqm(fc: FeatureCollection<Geometry>): number {
  let total = 0
  for (const f of fc.features) {
    if (f.geometry && (f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon')) {
      total += turf.area(f as any)
    }
  }
  return Math.round(total)
}

export { formatM2, formatMeters, formatHectares } from '@/lib/geoMeasure'

/**
 * Gera um arquivo .kmz (KML compactado, padrão do Google Earth) a partir das áreas.
 * Usado quando o terreno é delimitado no mapa pelo cadastro: o arquivo vira anexo.
 */
export async function buildKmzFile(
  fc: FeatureCollection<Geometry>,
  baseName: string,
): Promise<File> {
  const kml = exportToKml(fc)
  const zip = new JSZip()
  zip.file('doc.kml', kml)
  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.google-earth.kmz',
    compression: 'DEFLATE',
  })
  const safe =
    baseName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9 _-]+/g, '')
      .trim()
      .replace(/\s+/g, '_') || 'terreno'
  return new File([blob], `${safe}.kmz`, { type: 'application/vnd.google-earth.kmz' })
}
