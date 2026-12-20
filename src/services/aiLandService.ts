import pb, { sanitizeFileName } from '@/lib/db'
import { supabase } from '@/lib/supabase'
import { STORAGE_BUCKET } from '@/lib/schema'
import { landsService, stagesService } from '@/services/crmService'
import type { Land } from '@/types/crm'

// Cliente do "Cadastrar com IA" — conversa com a API do Claude (via backend)
// e grava o terreno nas MESMAS coleções do formulário convencional.

export interface AiDraft {
  name?: string
  city?: string
  state?: string
  address?: string
  address_number?: string
  complement?: string
  neighborhood?: string
  zip_code?: string
  registry_numbers?: string
  internal_id?: string
  responsible_name?: string
  total_area?: string
  usable_area?: string
  lots_count?: string
  terrain_shape?: string
  topography?: string
  documentation_status?: string
  area_features?: string
  price?: string
  price_is_estimated?: boolean
  price_note?: string
  owner_name?: string
  owner_document_id?: string
  owner_share?: string
  contact_source?: string
  source_notes?: string
  general_notes?: string
  _sources?: Record<string, ('user' | 'documento')[]>
}

export interface AiAttachedDoc {
  id: string
  name: string
  size: number
  analyzed: boolean
  content: string
  error: string
  doc_type: string
  category: string
}

export interface AiLandCreated {
  land: Land
  code: string
  stage_name: string
  attached_documents: number
  failed_documents: number
  attachment_errors: string[]
}

const MAX_FILE_BYTES = 10 * 1024 * 1024 // 10 MB por arquivo (limite da análise)
const ACCEPTED_EXTENSIONS =
  '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.gif,.kml,.kmz,.txt,.csv'

export { ACCEPTED_EXTENSIONS, MAX_FILE_BYTES }

function asString(v: unknown): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'number') {
    // Evita notação científica/precisão exagerada em números vindos do modelo.
    return String(v)
  }
  return String(v)
}

export function normalizeDraft(raw: unknown): AiDraft {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const d: AiDraft = {}
  const strFields: Array<keyof AiDraft> = [
    'name',
    'city',
    'state',
    'address',
    'address_number',
    'complement',
    'neighborhood',
    'zip_code',
    'registry_numbers',
    'internal_id',
    'responsible_name',
    'total_area',
    'usable_area',
    'lots_count',
    'terrain_shape',
    'topography',
    'documentation_status',
    'area_features',
    'price',
    'price_note',
    'owner_name',
    'owner_document_id',
    'owner_share',
    'contact_source',
    'source_notes',
    'general_notes',
  ]
  for (const f of strFields) {
    const v = obj[f as string]
    if (v === null || v === undefined) continue
    const s = asString(v).trim()
    if (s) (d[f] as unknown as string) = s
  }
  if (obj.price_is_estimated === true) d.price_is_estimated = true
  const src = obj._sources
  if (src && typeof src === 'object') {
    const clean: Record<string, ('user' | 'documento')[]> = {}
    for (const k of Object.keys(src as Record<string, unknown>)) {
      const arr = (src as Record<string, unknown>)[k]
      if (Array.isArray(arr)) {
        const vals = arr
          .filter((x) => x === 'user' || x === 'documento')
          .map((x) => x as 'user' | 'documento')
        if (vals.length) clean[k] = vals
      }
    }
    if (Object.keys(clean).length) d._sources = clean
  }
  return d
}

// Extrai o JSON de draft que o agente emite (```json ... ``` ou objeto solto).
export function extractDraftFromText(text: string): AiDraft | null {
  if (!text) return null
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  const candidates: string[] = []
  if (fenced) candidates.push(fenced[1])
  // último objeto JSON na mensagem
  const start = text.lastIndexOf('{')
  if (start !== -1) {
    let depth = 0
    for (let i = start; i < text.length; i++) {
      if (text[i] === '{') depth++
      else if (text[i] === '}') {
        depth--
        if (depth === 0) {
          candidates.push(text.slice(start, i + 1))
          break
        }
      }
    }
  }
  for (const c of candidates) {
    try {
      const parsed = JSON.parse(c)
      if (parsed && typeof parsed === 'object') {
        const d = normalizeDraft(parsed)
        if (Object.keys(d).length > 0) return d
      }
    } catch {
      // tenta o próximo candidato
    }
  }
  return null
}

// pb.send lança ClientResponseError em 4xx/5xx — extrai o JSON do corpo.
function extractErrorBody(err: unknown): Record<string, unknown> | null {
  const anyErr = err as { response?: unknown; data?: unknown; status?: number } | null
  if (anyErr && typeof anyErr === 'object') {
    const body = anyErr.response ?? anyErr.data
    if (body && typeof body === 'object') return body as Record<string, unknown>
  }
  return null
}

const AI_READABLE = /\.(pdf|png|jpe?g|gif|webp)$/i

// Analisa os arquivos anexados na conversa: PDFs e imagens sobem para a pasta
// temporária do usuário (ai-temp/<id>/) e o servidor pede à IA a transcrição.
export async function analyzeDocuments(files: File[]): Promise<AiAttachedDoc[]> {
  if (files.length === 0) return []
  const { data: sessionData } = await supabase.auth.getSession()
  const uid = sessionData.session?.user.id
  if (!uid) throw new Error('Sessão expirada. Entre novamente.')
  const payload = await Promise.all(
    files.map(async (f, idx) => {
      let path = ''
      if (AI_READABLE.test(f.name) && f.size <= MAX_FILE_BYTES) {
        const candidate = `ai-temp/${uid}/${Date.now()}-${idx}-${sanitizeFileName(f.name)}`
        const { error } = await supabase.storage
          .from(STORAGE_BUCKET)
          .upload(candidate, f, { upsert: true, contentType: f.type || undefined })
        if (!error) path = candidate
      }
      return { name: f.name, size: f.size, path }
    }),
  )
  try {
    const res = await pb.send('/backend/v1/ai-land/analyze-docs', {
      method: 'POST',
      body: JSON.stringify({ files: payload }),
      headers: { 'Content-Type': 'application/json' },
    })
    return (res?.items || []) as AiAttachedDoc[]
  } catch (err) {
    throw new Error(
      (extractErrorBody(err)?.error as string) || 'Falha ao analisar os documentos anexados.',
    )
  }
}

// Remove o bloco JSON do rascunho do texto mostrado ao usuário.
function displayText(text: string): string {
  return text.replace(/```(?:json)?\s*[\s\S]*?```/g, '').trim()
}

// Envia uma mensagem (com o conteúdo já extraído dos anexos) ao agente e faz o
// stream da resposta. Retorna o draft atualizado (parse do JSON do agente).
export async function sendChatMessage(
  message: string,
  conversationId: string | null,
  docs: AiAttachedDoc[],
  handlers: {
    onChunk?: (delta: string, acc: string) => void
    onProcessingChange?: (processing: boolean) => void
  },
): Promise<{ draft: AiDraft; conversationId: string }> {
  const docTexts = docs.map((d) => ({
    name: d.name,
    content: d.content,
    analyzed: d.analyzed,
    error: d.error,
  }))
  let res: { content?: string; conversation_id?: string }
  try {
    res = await pb.send('/backend/v1/ai-land/chat', {
      method: 'POST',
      body: JSON.stringify({ message, doc_texts: docTexts, conversation_id: conversationId }),
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (err) {
    throw new Error(
      (extractErrorBody(err)?.error as string) || 'Não consegui processar a mensagem.',
    )
  }
  const content = res?.content || ''
  const shown = displayText(content) || 'Dados atualizados no rascunho.'
  handlers.onChunk?.(shown, shown)
  const draft = extractDraftFromText(content) || {}
  return { draft, conversationId: res?.conversation_id || conversationId || '' }
}

// Confirmação: grava o terreno (mesmas regras do formulário) e anexa os
// arquivos da conversa aos documentos. Roda no app, sob as regras de acesso.
function toNumber(v: unknown): number | undefined {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined
  const n = parseFloat(
    String(v ?? '')
      .replace(/\s/g, '')
      .replace(/\.(?=\d{3}\b)/g, '')
      .replace(',', '.'),
  )
  return Number.isNaN(n) ? undefined : n
}

export async function confirmLand(params: {
  draft: AiDraft
  conversationId: string
  defaultStageId?: string
  files: File[]
  docMeta: Array<{ name: string; title?: string; category?: string }>
  force?: boolean
  userName?: string
  userId?: string
}): Promise<{ ok: true; result: AiLandCreated } | { ok: false; duplicate: string }> {
  const draft = params.draft || {}
  const name = (draft.name || '').trim()
  const city = (draft.city || '').trim()
  const state = (draft.state || '').trim().toUpperCase()
  if (!name) throw new Error('Informe a identificação do terreno antes de cadastrar.')
  if (!city) throw new Error('Informe a cidade do terreno antes de cadastrar.')
  if (!state) throw new Error('Informe a UF do terreno antes de cadastrar.')

  // Duplicidade por nome ou matrícula (terrenos não arquivados)
  if (!params.force) {
    const wanted = name.toLowerCase()
    const incomingRegs = (draft.registry_numbers || '')
      .split(/[,;\s]+/)
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean)
    const existing = await pb.collection('lands').getFullList<Land>({
      filter: 'is_archived != true',
      fields: 'id,code,name,registry_numbers',
    })
    for (const r of existing) {
      const rName = (r.name || '').trim().toLowerCase()
      const rRegs = (r.registry_numbers || '')
        .split(/[,;\s]+/)
        .map((x) => x.trim().toLowerCase())
        .filter(Boolean)
      const reason =
        wanted && rName === wanted
          ? 'nome'
          : incomingRegs.some((reg) => rRegs.includes(reg))
            ? 'matrícula'
            : ''
      if (reason) {
        return {
          ok: false,
          duplicate: `Possível cadastro duplicado (${reason}): já existe o terreno "${r.name}" (${r.code}). Revise ou confirme novamente para cadastrar assim mesmo.`,
        }
      }
    }
  }

  // Etapa inicial
  const stages = await stagesService.list()
  const stage = stages.find((st) => st.id === params.defaultStageId) || stages[0]
  if (!stage) throw new Error('Nenhuma etapa ativa configurada no sistema.')

  const price = toNumber(draft.price)
  const totalArea = toNumber(draft.total_area)
  const lots = toNumber(draft.lots_count)
  const owner = draft.owner_name
    ? [
        {
          name: draft.owner_name,
          document_id: draft.owner_document_id || '',
          share_percent: toNumber(draft.owner_share),
        },
      ]
    : []
  const notesFromChat = [
    draft.contact_source ? `Origem do contato: ${draft.contact_source}` : '',
    draft.source_notes || '',
  ]
    .filter(Boolean)
    .join(' — ')
  const code = await landsService.generateNextCode()
  const userName = params.userName || 'Assistente IA'

  const land = await landsService.create(
    {
      code,
      name,
      address: (draft.address || '').trim(),
      address_number: (draft.address_number || '').trim(),
      complement: (draft.complement || '').trim(),
      neighborhood: (draft.neighborhood || '').trim(),
      city,
      state,
      zip_code: (draft.zip_code || '').trim(),
      registry_numbers: (draft.registry_numbers || '').trim(),
      internal_id: (draft.internal_id || '').trim(),
      stage_id: stage.id,
      responsible_name: (draft.responsible_name || params.userName || '').trim(),
      responsible_id: params.userId || '',
      total_area: totalArea,
      usable_area: toNumber(draft.usable_area),
      lots_count: lots ? Math.trunc(lots) : undefined,
      terrain_shape: (draft.terrain_shape || '').trim(),
      topography: (draft.topography || '').trim(),
      documentation_status: (draft.documentation_status || '').trim(),
      area_features: (draft.area_features || '').trim(),
      total_price: price,
      sqm_price: price && totalArea ? price / totalArea : undefined,
      is_estimated_price: !!draft.price_is_estimated,
      financial_notes: draft.price_note || '',
      owners_data: owner.length ? JSON.stringify(owner) : '',
      main_owner_name: draft.owner_name || '',
      general_notes: [draft.general_notes, notesFromChat].filter(Boolean).join('\n'),
      cadastro_origem: 'Assistente IA',
    } as unknown as Partial<Land>,
    `${userName} (Assistente IA)`,
  )

  let attached = 0
  let failed = 0
  const attachErrors: string[] = []
  for (const f of params.files) {
    const meta: { title?: string; category?: string } =
      params.docMeta.find((m) => m.name === f.name) || {}
    const title = (meta.title || f.name || 'Documento').replace(/\.[^/.]+$/, '')
    const category = meta.category || 'Outros Arquivos'
    try {
      const fd = new FormData()
      fd.append('land_id', land.id)
      fd.append('title', title)
      fd.append('category', category)
      fd.append('notes', 'Enviado via Assistente IA de cadastro')
      fd.append('uploaded_by_name', userName)
      if (params.userId) fd.append('uploaded_by_id', params.userId)
      fd.append('file', f)
      await pb.collection('land_documents').create(fd)
      await pb
        .collection('land_history')
        .create({
          land_id: land.id,
          action_type: 'document_add',
          description: `Novo documento anexado via Assistente IA: "${title}" (${category})`,
          user_id: params.userId || '',
          user_name: userName,
        })
        .catch(() => undefined)
      attached++
    } catch (err) {
      failed++
      attachErrors.push(`${f.name}: ${err instanceof Error ? err.message : 'falha ao salvar'}`)
    }
  }

  return {
    ok: true,
    result: {
      land: { ...land, expand: { stage_id: stage } } as Land,
      code,
      stage_name: stage.name,
      attached_documents: attached,
      failed_documents: failed,
      attachment_errors: attachErrors,
    },
  }
}
