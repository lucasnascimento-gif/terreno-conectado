// Serviço de tipologias — Etapa 1 do "Mercado v2".
// Leitura/gravação em development_typologies + development_typology_monthly.
// Nada derivado (R$/m², deságio, VSO) é calculado aqui — isso é a Etapa 2.
import pb from '@/lib/db'
import type { TypologyMonthlyRecord, TypologyRecord } from '@/types/market'

export type { TypologyMonthlyRecord, TypologyRecord }

/** "2026-03" | "2026-03-15..." | "03/2026" → "2026-03-01" (dia 1 do mês) */
export function normalizeMonthKey(input: string): string {
  const s = String(input || '').trim()
  let m = s.match(/^(\d{4})-(\d{1,2})/)
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-01`
  m = s.match(/^(\d{1,2})\/(\d{4})$/)
  if (m) return `${m[2]}-${m[1].padStart(2, '0')}-01`
  const d = new Date(s)
  if (!isNaN(d.getTime())) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
  }
  return ''
}

/** Hash estável (FNV-1a 32 bits em hex) para idempotência de import */
export function stableHash(text: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = (h * 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

export const typologyService = {
  async list(developmentId: string, includeArchived = false): Promise<TypologyRecord[]> {
    return pb.collection('development_typologies').getFullList({
      filter:
        `development_id = "${developmentId}"` + (includeArchived ? '' : ' && is_archived = false'),
      sort: 'name',
    }) as unknown as Promise<TypologyRecord[]>
  },

  async create(data: Partial<TypologyRecord>): Promise<TypologyRecord> {
    // NBR 12721: ao salvar com area_origem = 'total', a varanda nunca é
    // somada duas vezes — é zerada no servidor de dados da ficha.
    const payload = { ...data }
    if (payload.area_origem === 'total') payload.area_varanda = 0
    return pb.collection('development_typologies').create(payload) as unknown as TypologyRecord
  },

  async update(id: string, data: Partial<TypologyRecord>): Promise<TypologyRecord> {
    const payload = { ...data }
    if (payload.area_origem === 'total') payload.area_varanda = 0
    return pb.collection('development_typologies').update(id, payload) as unknown as TypologyRecord
  },

  async archive(id: string, reason: string): Promise<void> {
    await pb.collection('development_typologies').update(id, {
      is_archived: true,
      archived_at: new Date().toISOString(),
      archived_reason: reason,
    })
  },
}

export const typologyMonthlyService = {
  async list(typologyId: string, includeArchived = false): Promise<TypologyMonthlyRecord[]> {
    return pb.collection('development_typology_monthly').getFullList({
      filter: `typology_id = "${typologyId}"` + (includeArchived ? '' : ' && is_archived = false'),
      sort: 'mes_referencia',
    }) as unknown as Promise<TypologyMonthlyRecord[]>
  },

  async create(data: Partial<TypologyMonthlyRecord>): Promise<TypologyMonthlyRecord> {
    // Validação de negócio: ticket_liquido <= preco_tabela quando ambos > 0
    const ticket = Number(data.ticket_liquido) || 0
    const preco = Number(data.preco_tabela) || 0
    if (ticket > 0 && preco > 0 && ticket > preco) {
      throw new Error('Ticket líquido não pode ser maior que o preço de tabela.')
    }
    return pb
      .collection('development_typology_monthly')
      .create(data) as unknown as TypologyMonthlyRecord
  },
}
