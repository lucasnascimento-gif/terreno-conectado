// Serviço para sincronizar arquivos geográficos anexados a terrenos (KML, KMZ, GeoJSON)
// com o Mapa de Terrenos sem necessidade de re-upload manual.
import pb from '@/lib/db'
import { documentsService } from '@/services/crmService'
import { isSupportedGeoFile, parseGeoFile, type ParsedGeoFile } from '@/services/geoImportExport'
import type { LandDocument } from '@/types/crm'
import type { FeatureCollection, Geometry } from 'geojson'
import { measureFeature } from '@/lib/geoMeasure'

export interface AttachedFeature {
  id: string
  geometry: Geometry
  properties: Record<string, unknown>
  label: string
  areaSqm: number | null
  perimeterM: number | null
}

export interface LandGeoAttachment {
  documentId: string
  landId: string
  fileName: string
  fileUrl: string
  updated: string
  collection: FeatureCollection<Geometry>
  features: AttachedFeature[]
  elementsCount: number
  totalAreaSqm: number
}

// Cache em memória para evitar baixar e parsear repetidamente anexos inalterados
const cache = new Map<string, { updated: string; attachment: LandGeoAttachment }>()

/**
 * Limpa o nome do arquivo, priorizando o título fornecido pelo usuário caso
 * possua extensão geográfica, ou derivando do nome salvo no storage.
 */
export function resolveGeoFileName(doc: LandDocument): string {
  const title = (doc.title || '').trim()
  if (isSupportedGeoFile(title)) return title

  const rawFile = doc.file || ''
  if (!rawFile) return title || 'anexo.kmz'

  // PocketBase pode adicionar sufixo aleatório: "meu_terreno_abcdef1234.kmz"
  // Usa a extensão real do arquivo (um PDF continua sendo PDF, não vira .kmz)
  const extMatch = rawFile.match(/\.[a-z0-9]+$/i)
  const ext = extMatch ? extMatch[0].toLowerCase() : ''

  if (title) {
    return `${title}${ext}`
  }
  return rawFile
}

/**
 * Busca todos os documentos geográficos anexados aos terrenos informados
 * e processa seu conteúdo KML/KMZ/GeoJSON no cliente.
 */
export async function loadGeoAttachmentsForLands(landIds: string[]): Promise<LandGeoAttachment[]> {
  if (!landIds.length) return []

  try {
    // Busca os documentos vinculados aos terrenos da lista
    const docs = await pb.collection('land_documents').getFullList<LandDocument>({
      filter: 'file != ""',
      sort: '-created',
    })

    const landIdSet = new Set(landIds)
    const geoDocs = docs.filter((doc) => {
      if (!landIdSet.has(doc.land_id)) return false
      const name = resolveGeoFileName(doc)
      return isSupportedGeoFile(name) || (doc.file ? isSupportedGeoFile(doc.file) : false)
    })

    // Remove do cache documentos excluídos
    const currentDocIds = new Set(geoDocs.map((d) => d.id))
    for (const cachedId of cache.keys()) {
      if (!currentDocIds.has(cachedId)) {
        cache.delete(cachedId)
      }
    }

    const results: LandGeoAttachment[] = []

    for (const doc of geoDocs) {
      const cached = cache.get(doc.id)
      if (cached && cached.updated === doc.updated) {
        results.push(cached.attachment)
        continue
      }

      const fileUrl = documentsService.getFileUrl(doc)
      if (!fileUrl) continue

      const fileName = resolveGeoFileName(doc)

      try {
        const resp = await fetch(fileUrl)
        if (!resp.ok) continue
        const blob = await resp.blob()
        const fileObj = new File([blob], fileName, {
          type: blob.type || 'application/octet-stream',
        })

        const parsed: ParsedGeoFile = await parseGeoFile(fileObj)
        let totalAreaSqm = 0

        const features: AttachedFeature[] = parsed.collection.features.map((f, idx) => {
          const m = measureFeature(f)
          if (m.area_sqm) totalAreaSqm += m.area_sqm
          const name = (f.properties?.name as string) || (f.properties?.Name as string) || ''
          return {
            id: `${doc.id}-f${idx}`,
            geometry: f.geometry,
            properties: (f.properties || {}) as Record<string, unknown>,
            label: name,
            areaSqm: m.area_sqm || null,
            perimeterM: m.perimeter_m || m.line_length_m || null,
          }
        })

        const attachment: LandGeoAttachment = {
          documentId: doc.id,
          landId: doc.land_id,
          fileName,
          fileUrl,
          updated: doc.updated,
          collection: parsed.collection,
          features,
          elementsCount: features.length,
          totalAreaSqm,
        }

        cache.set(doc.id, { updated: doc.updated, attachment })
        results.push(attachment)
      } catch (err) {
        console.warn(
          `[landGeoDocumentsService] Falha ao processar anexo ${fileName} (${doc.id}):`,
          err,
        )
      }
    }

    return results
  } catch (err) {
    console.error('[landGeoDocumentsService] Falha ao carregar documentos geográficos:', err)
    return []
  }
}

/**
 * Notifica os componentes interessados (ex: MapView) que documentos de terrenos mudaram.
 */
export function notifyLandDocumentsChanged(landId?: string) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('land-documents-changed', { detail: { landId } }))
  }
}
