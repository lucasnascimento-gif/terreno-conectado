import pb from '@/lib/db'

// Serviço de gestão de usuários da equipe — endpoints restritos ao acesso mãe
// no backend (hooks /backend/v1/users-admin/*).

export type SimpleLevel = 'administrador' | 'visualizador'

export interface TeamUser {
  id: string
  name: string
  email: string
  role: string
  phone?: string
  company?: string
  creci?: string
  partner_id?: string
  is_active: boolean
  is_master: boolean
  created: string
}

export interface PartnerImportItem {
  name: string
  email: string
  phone?: string
  company?: string
  creci?: string
  partner_type?: string
}

export interface PartnerImportResult {
  success: boolean
  total: number
  created: number
  skipped: number
  errors: number
  details: Array<{
    row: number
    name: string
    email: string
    status: 'created' | 'skipped' | 'error'
    message?: string
    userId?: string
    partnerId?: string
  }>
}

function extractErrorMessage(err: unknown): string {
  const anyErr = err as {
    response?: { message?: string }
    data?: { message?: string }
    message?: string
  }
  return (
    anyErr?.response?.message ||
    anyErr?.data?.message ||
    (typeof anyErr?.message === 'string' && anyErr.message ? anyErr.message : '') ||
    'Falha na operação. Tente novamente.'
  )
}

async function post<T>(url: string, body: unknown): Promise<T> {
  try {
    return (await pb.send(url, {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'Content-Type': 'application/json' },
    })) as T
  } catch (err) {
    throw new Error(extractErrorMessage(err))
  }
}

export const usersAdminService = {
  async list(): Promise<TeamUser[]> {
    try {
      const res = await pb.send('/backend/v1/users-admin/list', { method: 'GET' })
      return ((res as { items?: TeamUser[] }).items || []) as TeamUser[]
    } catch (err) {
      throw new Error(extractErrorMessage(err))
    }
  },

  create: (params: { name: string; email: string; password: string; level: SimpleLevel }) =>
    post<{ success: boolean; id: string }>('/backend/v1/users-admin/create', params),

  update: (params: {
    id: string
    name?: string
    email?: string
    password?: string
    level?: SimpleLevel
  }) => post<{ success: boolean }>('/backend/v1/users-admin/update', params),

  setActive: (params: { id: string; is_active: boolean }) =>
    post<{ success: boolean; is_active: boolean }>('/backend/v1/users-admin/set-active', params),

  remove: (params: { id: string }) =>
    post<{ success: boolean; message: string; partner_unlinked: boolean }>(
      '/backend/v1/users-admin/delete',
      params,
    ),

  importPartners: (items: PartnerImportItem[]) =>
    post<PartnerImportResult>('/backend/v1/users-admin/import-partners', { items }),

  batchImportPartners: (params: {
    items: Array<{
      name: string
      contact_name?: string
      phone?: string
      whatsapp?: string
      email?: string
      notes?: string
      products?: string[]
      operating_regions?: string[]
      partner_type?: string
      is_active?: boolean
      has_login?: boolean
      default_permission?: string
    }>
    updates?: Array<{
      id: string
      name?: string
      contact_name?: string
      phone?: string
      whatsapp?: string
      email?: string
      notes?: string
      products?: string[]
      operating_regions?: string[]
    }>
  }) =>
    post<{
      success: boolean
      total: number
      created: number
      updated: number
      skipped: number
      errors: number
      details: Array<{
        name: string
        email: string
        status: 'created' | 'updated' | 'skipped' | 'error'
        message?: string
        partnerId?: string
      }>
    }>('/backend/v1/partners/batch-import', params),

  async getExistingEmails(): Promise<Set<string>> {
    try {
      const users = await pb.collection('users').getFullList<{ email: string }>({
        fields: 'email',
      })
      return new Set(users.map((u) => u.email.trim().toLowerCase()).filter(Boolean))
    } catch {
      return new Set()
    }
  },
}
