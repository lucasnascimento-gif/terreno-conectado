import pb from '@/lib/db'
import type {
  Stage,
  Land,
  LandDocument,
  LandHistory,
  LandProposal,
  LandTask,
  ProductOptionsSetting,
  PartnerRecord,
  EmailSendRecord,
  SendLandEmailPayload,
} from '@/types/crm'
import { safeJsonParse } from '@/lib/formatters'
import { supabase } from '@/lib/supabase'

// Dados sensíveis dos proprietários (CPF/CNPJ, telefone, WhatsApp, e-mail,
// endereço, % de participação, observações e preferências) ficam em
// land_private, que parceiro não lê. Para a equipe, voltam para owners_data.
// owners_private vem da migração 20261220000700; antes dela, só owners_documents.
async function mergeOwnerDocuments(lands: Land[]): Promise<Land[]> {
  const ids = lands.map((l) => l.id).filter(Boolean)
  if (ids.length === 0) return lands
  const docsByLand: Record<string, unknown[]> = {}
  const privByLand: Record<string, unknown[]> = {}
  let withPrivate = true
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200)
    let rows: { land_id: string; owners_documents?: unknown; owners_private?: unknown }[] = []
    if (withPrivate) {
      const res = await supabase
        .from('land_private')
        .select('land_id, owners_documents, owners_private')
        .in('land_id', chunk)
      if (res.error) withPrivate = false // banco ainda sem a coluna nova
      else rows = res.data || []
    }
    if (!withPrivate) {
      const res = await supabase
        .from('land_private')
        .select('land_id, owners_documents')
        .in('land_id', chunk)
      rows = res.data || []
    }
    for (const row of rows) {
      if (Array.isArray(row.owners_documents)) docsByLand[row.land_id] = row.owners_documents
      if (Array.isArray(row.owners_private)) privByLand[row.land_id] = row.owners_private
    }
  }
  for (const land of lands) {
    const docs = docsByLand[land.id]
    const privs = privByLand[land.id]
    if (!docs && !privs) continue
    const owners = safeJsonParse<Record<string, unknown>[]>(land.owners_data, [])
    if (!Array.isArray(owners)) continue
    ;(land as { owners_data: unknown }).owners_data = owners.map((o, idx) => {
      let merged = o
      const priv = privs?.[idx]
      if (priv && typeof priv === 'object') merged = { ...merged, ...(priv as object) }
      const doc = docs?.[idx]
      if (!merged.document_id && doc && typeof doc === 'string') merged = { ...merged, document_id: doc }
      return merged
    })
  }
  return lands
}

export const stagesService = {
  async list(): Promise<Stage[]> {
    const records = await pb.collection('stages').getFullList<Stage>({
      sort: 'order',
      filter: 'is_active = true',
    })
    return records
  },

  async listAll(): Promise<Stage[]> {
    return await pb.collection('stages').getFullList<Stage>({
      sort: 'order',
    })
  },

  async create(data: Partial<Stage>): Promise<Stage> {
    return await pb.collection('stages').create<Stage>(data)
  },

  async update(id: string, data: Partial<Stage>): Promise<Stage> {
    return await pb.collection('stages').update<Stage>(id, data)
  },

  async delete(id: string): Promise<boolean> {
    return await pb.collection('stages').delete(id)
  },
}

export const landsService = {
  async list(filter = '', sort = '-created'): Promise<Land[]> {
    const records = await pb.collection('lands').getFullList<Land>({
      sort,
      filter: filter || 'is_archived = false',
      expand: 'stage_id',
    })
    return mergeOwnerDocuments(records)
  },

  async getById(id: string): Promise<Land> {
    const land = await pb.collection('lands').getOne<Land>(id, {
      expand: 'stage_id',
    })
    const [merged] = await mergeOwnerDocuments([land])
    return merged
  },

  async checkDuplicate(
    code: string,
    name: string,
    registry: string,
    excludeId?: string,
  ): Promise<{ isDuplicate: boolean; reason?: string }> {
    try {
      const lands = await pb.collection('lands').getFullList<Land>({
        fields: 'id,code,name,registry_numbers',
      })
      for (const item of lands) {
        if (excludeId && item.id === excludeId) continue
        if (item.code && item.code.trim().toLowerCase() === code.trim().toLowerCase()) {
          return {
            isDuplicate: true,
            reason: `Já existe um terreno com o código único "${item.code}".`,
          }
        }
        if (item.name && item.name.trim().toLowerCase() === name.trim().toLowerCase()) {
          return {
            isDuplicate: true,
            reason: `Já existe um terreno com a identificação "${item.name}".`,
          }
        }
        if (registry && item.registry_numbers) {
          const incomingRegs = registry
            .split(/[,;\s]+/)
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean)
          const currentRegs = item.registry_numbers
            .split(/[,;\s]+/)
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean)
          const overlap = incomingRegs.filter((r) => currentRegs.includes(r))
          if (overlap.length > 0) {
            return {
              isDuplicate: true,
              reason: `A matrícula "${overlap[0]}" já está cadastrada no terreno "${item.name}" (${item.code}).`,
            }
          }
        }
      }
    } catch (e) {
      console.warn('Erro ao checar duplicidade:', e)
    }
    return { isDuplicate: false }
  },

  async create(data: Partial<Land>, userName = 'Usuário'): Promise<Land> {
    const created = await pb.collection('lands').create<Land>(data)

    // Registrar no histórico
    try {
      await pb.collection('land_history').create({
        land_id: created.id,
        action_type: 'creation',
        description: `Cadastro inicial do terreno "${created.name}" (${created.code})`,
        user_name: userName,
      })
    } catch (err) {
      console.error('Falha ao gravar histórico de criação:', err)
    }

    return created
  },

  async update(
    id: string,
    data: Partial<Land>,
    userName = 'Usuário',
    actionDescription?: string,
  ): Promise<Land> {
    const old = await pb.collection('lands').getOne<Land>(id)
    const updated = await pb.collection('lands').update<Land>(id, data)

    // Detectar mudança de etapa
    if (data.stage_id && old.stage_id !== data.stage_id) {
      try {
        const oldStage = old.stage_id
          ? await pb
              .collection('stages')
              .getOne<Stage>(old.stage_id)
              .catch(() => null)
          : null
        const newStage = await pb
          .collection('stages')
          .getOne<Stage>(data.stage_id)
          .catch(() => null)
        await pb.collection('land_history').create({
          land_id: id,
          action_type: 'stage_change',
          description: `Mudança de etapa para "${newStage?.name || 'Nova Etapa'}"`,
          previous_stage: oldStage?.name || 'Sem etapa',
          new_stage: newStage?.name || '',
          user_name: userName,
        })
      } catch (err) {
        console.error('Falha ao gravar histórico de mudança de etapa:', err)
      }
    } else if (actionDescription) {
      try {
        await pb.collection('land_history').create({
          land_id: id,
          action_type: 'update',
          description: actionDescription,
          user_name: userName,
        })
      } catch {
        /* intentionally ignored */
      }
    }

    return updated
  },

  async archive(id: string, userName = 'Usuário', archive = true): Promise<Land> {
    const updated = await pb.collection('lands').update<Land>(id, { is_archived: archive })
    try {
      await pb.collection('land_history').create({
        land_id: id,
        action_type: archive ? 'archive' : 'unarchive',
        description: archive ? 'Terreno arquivado' : 'Terreno desarquivado',
        user_name: userName,
      })
    } catch {
      /* intentionally ignored */
    }
    return updated
  },

  async delete(id: string): Promise<boolean> {
    return await pb.collection('lands').delete(id)
  },

  async generateNextCode(): Promise<string> {
    try {
      const records = await pb.collection('lands').getFullList<Land>({
        fields: 'code',
        sort: '-created',
      })
      let maxNum = 0
      for (const r of records) {
        const m = r.code?.match(/TRN-(\d+)/i)
        if (m) {
          const num = parseInt(m[1], 10)
          if (num > maxNum) maxNum = num
        }
      }
      return `TRN-${String(maxNum + 1).padStart(4, '0')}`
    } catch {
      return `TRN-0001`
    }
  },
}

export const documentsService = {
  async listByLand(landId: string): Promise<LandDocument[]> {
    return await pb.collection('land_documents').getFullList<LandDocument>({
      filter: `land_id = "${landId}"`,
      sort: '-created',
    })
  },

  async create(formData: FormData, userName = 'Usuário', landName = ''): Promise<LandDocument> {
    const rec = await pb.collection('land_documents').create<LandDocument>(formData)
    try {
      await pb.collection('land_history').create({
        land_id: rec.land_id,
        action_type: 'document_add',
        description: `Novo documento anexado: "${rec.title}" (${rec.category})`,
        user_name: userName,
      })
    } catch {
      /* intentionally ignored */
    }
    return rec
  },

  async update(id: string, data: Partial<LandDocument>): Promise<LandDocument> {
    return await pb.collection('land_documents').update<LandDocument>(id, data)
  },

  async delete(
    id: string,
    landId: string,
    docTitle: string,
    userName = 'Usuário',
  ): Promise<boolean> {
    const res = await pb.collection('land_documents').delete(id)
    try {
      await pb.collection('land_history').create({
        land_id: landId,
        action_type: 'document_delete',
        description: `Documento removido: "${docTitle}"`,
        user_name: userName,
      })
    } catch {
      /* intentionally ignored */
    }
    return res
  },

  getFileUrl(doc: LandDocument): string {
    if (!doc.file) return ''
    return pb.files.getURL(doc as any, doc.file)
  },
}

export const historyService = {
  async listByLand(landId: string): Promise<LandHistory[]> {
    return await pb.collection('land_history').getFullList<LandHistory>({
      filter: `land_id = "${landId}"`,
      sort: '-created',
    })
  },

  async addNote(landId: string, note: string, userName = 'Usuário'): Promise<LandHistory> {
    return await pb.collection('land_history').create<LandHistory>({
      land_id: landId,
      action_type: 'note',
      description: note,
      user_name: userName,
    })
  },
}

export const proposalsService = {
  async listByLand(landId: string): Promise<LandProposal[]> {
    return await pb.collection('land_proposals').getFullList<LandProposal>({
      filter: `land_id = "${landId}"`,
      sort: '-created',
    })
  },

  async create(data: Partial<LandProposal>, userName = 'Usuário'): Promise<LandProposal> {
    const rec = await pb.collection('land_proposals').create<LandProposal>(data)
    try {
      await pb.collection('land_history').create({
        land_id: rec.land_id,
        action_type: 'proposal',
        description: `Nova ${rec.proposal_type || 'Proposta'} cadastrada: ${rec.proponent_name} no valor de R$ ${rec.amount.toLocaleString('pt-BR')}`,
        user_name: userName,
      })
    } catch {
      /* intentionally ignored */
    }
    return rec
  },

  async update(id: string, data: Partial<LandProposal>): Promise<LandProposal> {
    return await pb.collection('land_proposals').update<LandProposal>(id, data)
  },

  async delete(id: string): Promise<boolean> {
    return await pb.collection('land_proposals').delete(id)
  },
}

export const tasksService = {
  async list(filter = '', sort = 'due_date'): Promise<LandTask[]> {
    return await pb.collection('land_tasks').getFullList<LandTask>({
      filter,
      sort,
    })
  },

  async create(data: Partial<LandTask>): Promise<LandTask> {
    return await pb.collection('land_tasks').create<LandTask>(data)
  },

  async update(id: string, data: Partial<LandTask>): Promise<LandTask> {
    return await pb.collection('land_tasks').update<LandTask>(id, data)
  },

  async toggleComplete(id: string, isCompleted: boolean): Promise<LandTask> {
    return await pb.collection('land_tasks').update<LandTask>(id, { is_completed: isCompleted })
  },

  async delete(id: string): Promise<boolean> {
    return await pb.collection('land_tasks').delete(id)
  },
}

export const partnersService = {
  async list(): Promise<PartnerRecord[]> {
    return await pb.collection('partners').getFullList<PartnerRecord>({
      sort: 'name',
    })
  },

  async getById(id: string): Promise<PartnerRecord> {
    return await pb.collection('partners').getOne<PartnerRecord>(id)
  },

  async create(data: Partial<PartnerRecord>): Promise<PartnerRecord> {
    const payload: any = { ...data }
    if (payload.allowed_stages && typeof payload.allowed_stages !== 'string') {
      payload.allowed_stages = JSON.stringify(payload.allowed_stages)
    }
    if (payload.allowed_land_ids && typeof payload.allowed_land_ids !== 'string') {
      payload.allowed_land_ids = JSON.stringify(payload.allowed_land_ids)
    }
    if (payload.land_permissions && typeof payload.land_permissions !== 'string') {
      payload.land_permissions = JSON.stringify(payload.land_permissions)
    }
    if (payload.contacts_data && typeof payload.contacts_data !== 'string') {
      payload.contacts_data = JSON.stringify(payload.contacts_data)
    }
    for (const f of ['interest_areas', 'segments', 'products', 'operating_regions'] as const) {
      if (Array.isArray(payload[f])) {
        payload[f] = JSON.stringify(payload[f])
      }
    }
    return await pb.collection('partners').create<PartnerRecord>(payload)
  },

  async update(id: string, data: Partial<PartnerRecord>): Promise<PartnerRecord> {
    const payload: any = { ...data }
    if (payload.allowed_stages && typeof payload.allowed_stages !== 'string') {
      payload.allowed_stages = JSON.stringify(payload.allowed_stages)
    }
    if (payload.allowed_land_ids && typeof payload.allowed_land_ids !== 'string') {
      payload.allowed_land_ids = JSON.stringify(payload.allowed_land_ids)
    }
    if (payload.land_permissions && typeof payload.land_permissions !== 'string') {
      payload.land_permissions = JSON.stringify(payload.land_permissions)
    }
    if (payload.contacts_data && typeof payload.contacts_data !== 'string') {
      payload.contacts_data = JSON.stringify(payload.contacts_data)
    }
    for (const f of ['interest_areas', 'segments', 'products', 'operating_regions'] as const) {
      if (Array.isArray(payload[f])) {
        payload[f] = JSON.stringify(payload[f])
      }
    }
    return await pb.collection('partners').update<PartnerRecord>(id, payload)
  },

  async delete(id: string): Promise<boolean> {
    return await pb.collection('partners').delete(id)
  },

  async manageUserCredentials(params: {
    partnerId: string
    email?: string
    password?: string
    action: 'create' | 'reset_password' | 'deactivate' | 'reactivate'
  }): Promise<{ success: boolean; message?: string }> {
    return await pb.send('/backend/v1/partner-portal/manage-user', {
      method: 'POST',
      body: params,
    })
  },
}

export const emailSendsService = {
  listByLand: async (landId: string): Promise<EmailSendRecord[]> => {
    const records = await pb.collection('email_sends').getFullList<Record<string, unknown>>({
      filter: `land_id = "${landId}"`,
      sort: '-created',
    })
    return records.map(mapEmailSendRecord)
  },

  listAll: async (options?: {
    filter?: string
    sort?: string
    page?: number
    perPage?: number
  }): Promise<{ items: EmailSendRecord[]; totalItems: number; totalPages: number }> => {
    const page = options?.page || 1
    const perPage = options?.perPage || 20
    const res = await pb.collection('email_sends').getList<Record<string, unknown>>(page, perPage, {
      filter: options?.filter || '',
      sort: options?.sort || '-created',
    })
    return {
      items: res.items.map(mapEmailSendRecord),
      totalItems: res.totalItems,
      totalPages: res.totalPages,
    }
  },

  sendPresentation: async (
    payload: SendLandEmailPayload,
  ): Promise<{ success: boolean; message: string; providerMessageId?: string }> => {
    const res = await pb.send('/backend/v1/emails/send-presentation', {
      method: 'POST',
      body: payload,
    })
    return res as { success: boolean; message: string; providerMessageId?: string }
  },
}

function mapEmailSendRecord(r: Record<string, unknown>): EmailSendRecord {
  const parseJsonArray = (val: unknown): string[] => {
    if (Array.isArray(val)) return val as string[]
    if (typeof val === 'string') {
      try {
        const parsed = JSON.parse(val)
        if (Array.isArray(parsed)) return parsed as string[]
      } catch {
        /* intentionally ignored */
      }
    }
    return []
  }

  const parseAttachedDocs = (val: unknown) => {
    if (Array.isArray(val)) return val
    if (typeof val === 'string') {
      try {
        const parsed = JSON.parse(val)
        if (Array.isArray(parsed)) return parsed
      } catch {
        /* intentionally ignored */
      }
    }
    return []
  }

  return {
    id: r.id as string,
    land_id: r.land_id as string,
    land_code: (r.land_code as string) || '',
    land_name: (r.land_name as string) || '',
    recipients: parseJsonArray(r.recipients),
    cc: parseJsonArray(r.cc),
    bcc: parseJsonArray(r.bcc),
    recipient_name: (r.recipient_name as string) || '',
    subject: (r.subject as string) || '',
    message_notes: (r.message_notes as string) || '',
    sent_by_id: (r.sent_by_id as string) || '',
    sent_by_name: (r.sent_by_name as string) || '',
    sent_by_email: (r.sent_by_email as string) || '',
    attached_docs: parseAttachedDocs(r.attached_docs),
    attachments_count: typeof r.attachments_count === 'number' ? r.attachments_count : 0,
    attachments_size_bytes:
      typeof r.attachments_size_bytes === 'number' ? r.attachments_size_bytes : 0,
    status: (r.status as 'enviado' | 'falha' | 'pendente') || 'pendente',
    provider_message_id: (r.provider_message_id as string) || '',
    error_message: (r.error_message as string) || '',
    created: r.created as string,
    updated: r.updated as string,
  }
}

export const settingsService = {
  async getProductOptions(): Promise<ProductOptionsSetting> {
    try {
      const rec = await pb.collection('settings_crm').getFirstListItem('key = "product_options"')
      return safeJsonParse<ProductOptionsSetting>(rec.data, {
        categories: [
          'Residencial',
          'Condomínio',
          'Loteamento',
          'Vertical',
          'Minha Casa Minha Vida',
          'Comercial',
          'Misto',
          'Outros',
        ],
        tiers: ['Econômica', 'Média', 'Média-Alta', 'Alto Padrão'],
      })
    } catch {
      return {
        categories: [
          'Residencial',
          'Condomínio',
          'Loteamento',
          'Vertical',
          'Minha Casa Minha Vida',
          'Comercial',
          'Misto',
          'Outros',
        ],
        tiers: ['Econômica', 'Média', 'Média-Alta', 'Alto Padrão'],
      }
    }
  },

  async saveProductOptions(options: ProductOptionsSetting): Promise<void> {
    try {
      const rec = await pb
        .collection('settings_crm')
        .getFirstListItem<{ id: string }>('key = "product_options"')
      await pb.collection('settings_crm').update(rec.id, {
        data: JSON.stringify(options),
      })
    } catch {
      await pb.collection('settings_crm').create({
        key: 'product_options',
        description: 'Categorias de produtos e faixas de padrão para terrenos',
        data: JSON.stringify(options),
      })
    }
  },
}
