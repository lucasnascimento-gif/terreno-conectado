import { useEffect, useState } from 'react'

export interface DocumentFileStatus {
  /** false apenas quando o storage responde 404 (registro existe, arquivo sumiu) */
  exists: boolean
  /** tamanho em bytes segundo o Content-Length; null quando o servidor não informa */
  size: number | null
}

/* Cache por URL: cada arquivo é consultado uma única vez por sessão. */
const cache = new Map<string, Promise<DocumentFileStatus>>()

/** Falhas de rede/CORS não escondem o anexo: só 404 conta como indisponível. */
function probeDocumentFile(url: string): Promise<DocumentFileStatus> {
  let pending = cache.get(url)
  if (!pending) {
    pending = fetch(url, { method: 'HEAD' })
      .then((res): DocumentFileStatus => {
        if (res.status === 404) return { exists: false, size: null }
        const length = Number(res.headers.get('content-length'))
        return { exists: true, size: Number.isFinite(length) && length > 0 ? length : null }
      })
      .catch((): DocumentFileStatus => ({ exists: true, size: null }))
    cache.set(url, pending)
  }
  return pending
}

/**
 * Verifica existência e tamanho dos arquivos de anexos no storage.
 * Retorna um mapa url -> status; enquanto a checagem não termina, a URL fica ausente (undefined).
 */
export function useDocumentFileStatus(urls: string[]): Record<string, DocumentFileStatus> {
  const [status, setStatus] = useState<Record<string, DocumentFileStatus>>({})
  const key = urls.join('|')

  useEffect(() => {
    let active = true
    urls.filter(Boolean).forEach((url) => {
      probeDocumentFile(url).then((s) => {
        if (active) setStatus((prev) => ({ ...prev, [url]: s }))
      })
    })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return status
}
