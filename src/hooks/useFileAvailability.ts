import { useEffect, useState } from 'react'

/* Cache por URL: cada arquivo é verificado uma única vez por sessão. */
const cache = new Map<string, Promise<boolean>>()

/** Só 404 conta como indisponível; falhas de rede/CORS não escondem o anexo. */
function checkFileExists(url: string): Promise<boolean> {
  let pending = cache.get(url)
  if (!pending) {
    pending = fetch(url, { method: 'HEAD' })
      .then((res) => res.status !== 404)
      .catch(() => true)
    cache.set(url, pending)
  }
  return pending
}

/**
 * Verifica se os arquivos de anexos existem no storage.
 * Retorna um mapa url -> true/false; enquanto a checagem não termina, a URL fica ausente (undefined).
 */
export function useFileAvailability(urls: string[]): Record<string, boolean> {
  const [status, setStatus] = useState<Record<string, boolean>>({})
  const key = urls.join('|')

  useEffect(() => {
    let active = true
    urls.filter(Boolean).forEach((url) => {
      checkFileExists(url).then((ok) => {
        if (active) setStatus((prev) => ({ ...prev, [url]: ok }))
      })
    })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return status
}
