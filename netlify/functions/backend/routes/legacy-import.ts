// Importação do sistema antigo: registros que o app não grava direto.
// O registro de e-mails enviados (email_sends) só é gravado pelo servidor;
// na importação, o app envia os envios antigos já com o id novo do terreno.
// Só administrador. Não duplica (mesmo terreno + mesma data de envio).
import { PbRecord, type RouteRegistrar } from '../compat'
import { toDbRow } from '../../../../src/lib/dbValues'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function registerLegacyImport(route: RouteRegistrar) {
  route('POST', '/backend/v1/legacy-import/email-sends', async (e) => {
    const auth = e.auth as PbRecord | null
    if (!auth) return e.json(401, { error: 'Faça login para continuar.' })
    if (auth.getString('role') !== 'admin') {
      return e.json(403, { error: 'Só administrador pode importar.' })
    }
    const body = e.requestInfo().body as { rows?: Record<string, unknown>[] }
    const rows = Array.isArray(body.rows) ? body.rows.slice(0, 2000) : []
    if (!rows.length) return e.json(200, { created: 0, skipped: 0 })

    const landIds = [...new Set(rows.map((r) => String(r.land_id || '')))].filter((id) =>
      UUID_RE.test(id),
    )
    // Só terrenos que existem; e o que já foi importado (mesmo terreno + data) é pulado
    const { data: lands } = await e.app.sb.from('lands').select('id').in('id', landIds)
    const validLands = new Set((lands || []).map((l: { id: string }) => l.id))
    const { data: existing } = await e.app.sb
      .from('email_sends')
      .select('land_id, created')
      .in('land_id', landIds)
    const seen = new Set(
      (existing || []).map(
        (x: { land_id: string; created: string }) =>
          `${x.land_id}|${new Date(x.created).toISOString()}`,
      ),
    )

    const toInsert: Record<string, unknown>[] = []
    let skipped = 0
    for (const r of rows) {
      const landId = String(r.land_id || '')
      const created = new Date(String(r.created || '').replace(' ', 'T'))
      if (!validLands.has(landId) || Number.isNaN(created.getTime())) {
        skipped++
        continue
      }
      const key = `${landId}|${created.toISOString()}`
      if (seen.has(key)) {
        skipped++
        continue
      }
      seen.add(key)
      const row = toDbRow('email_sends', { ...r, sent_by_id: null })
      row.land_id = landId
      row.created = created.toISOString()
      toInsert.push(row)
    }
    if (toInsert.length) {
      const { error } = await e.app.sb.from('email_sends').insert(toInsert)
      if (error) return e.json(500, { error: `Falha ao gravar os envios: ${error.message}` })
    }
    return e.json(200, { created: toInsert.length, skipped })
  })
}
