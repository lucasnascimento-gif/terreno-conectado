// Adaptador com a mesma API que as rotas usavam no PocketBase (e.app.findRecordById,
// new Record(...), record.getString(...), e.app.save(...), e.json(...)), agora sobre
// o Supabase com a chave de serviço (SUPABASE_SERVICE_ROLE_KEY), só no servidor.
// Assim a lógica de negócio das rotas foi portada sem ser reescrita.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import nodemailer from 'nodemailer'

import { pbFilterToOr } from '../../../src/lib/pbFilter'
import { SCHEMA, FILE_COLUMNS, STORAGE_BUCKET } from '../../../src/lib/schema'
import { toDbRow } from '../../../src/lib/dbValues'

export const env = (key: string): string => process.env[key] || ''

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TABLE_ALIASES: Record<string, string> = { _pb_users_auth_: 'users' }
const tableName = (name: string) => TABLE_ALIASES[name] || name

export class NotFoundError extends Error {
  status = 404
  constructor(message = 'Registro não encontrado.') {
    super(message)
  }
}

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

type Row = Record<string, unknown>

export class PbRecord {
  table: string
  data: Row
  isNew: boolean
  authChanges: { email?: string; password?: string } = {}

  constructor(table: string, data?: Row) {
    this.table = tableName(table)
    this.data = data ? { ...data } : {}
    this.isNew = !data || !data.id
  }

  get id(): string {
    return this.data.id ? String(this.data.id) : ''
  }

  get(key: string): unknown {
    return this.data[key]
  }

  set(key: string, value: unknown) {
    this.data[key] = value
  }

  getString(key: string): string {
    const v = this.data[key]
    if (v === null || v === undefined) return ''
    if (typeof v === 'object') return JSON.stringify(v)
    // Datas no formato que as rotas esperavam do PocketBase: "AAAA-MM-DD HH:MM:SS.sssZ"
    if (SCHEMA[this.table]?.[key] === 'date') {
      const d = new Date(String(v))
      if (!Number.isNaN(d.getTime())) return d.toISOString().replace('T', ' ')
    }
    return String(v)
  }

  getBool(key: string): boolean {
    const v = this.data[key]
    return v === true || v === 'true'
  }

  getFloat(key: string): number {
    const n = Number(this.data[key])
    return Number.isFinite(n) ? n : 0
  }

  getInt(key: string): number {
    return Math.trunc(this.getFloat(key))
  }

  email(): string {
    return this.getString('email')
  }

  setEmail(email: string) {
    this.authChanges.email = email
    this.data.email = email
  }

  setPassword(password: string) {
    this.authChanges.password = password
  }

  setVerified(_v: boolean) {
    /* e-mails criados pelo administrador já nascem confirmados */
  }

  baseFilesPath(): string {
    return `${this.table}/${this.id}`
  }

  publicExport(): Row {
    return { ...this.data }
  }
}

function substituteParams(filter: string, params?: Record<string, unknown>): string {
  if (!params) return filter
  return filter.replace(/\{:(\w+)\}/g, (_m, key) => {
    const v = params[key]
    if (typeof v === 'number' || typeof v === 'boolean') return String(v)
    if (v === null || v === undefined) return 'null'
    return `"${String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
  })
}

export class App {
  sb: SupabaseClient

  constructor(sb: SupabaseClient) {
    this.sb = sb
  }

  findCollectionByNameOrId(name: string): string {
    const t = tableName(name)
    if (!SCHEMA[t] && t !== 'ai_land_conversations') throw new Error(`Tabela desconhecida: ${name}`)
    return t
  }

  private query(table: string, filter?: string, sort?: string, params?: Record<string, unknown>) {
    const t = tableName(table)
    let q = this.sb.from(t).select('*')
    const or = pbFilterToOr(substituteParams(filter || '', params), SCHEMA[t] || {})
    if (or) q = q.or(or)
    for (const s of (sort || '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)) {
      const col = s.replace(/^[-+]/, '')
      q = q.order(col, { ascending: !s.startsWith('-') })
    }
    return q
  }

  async findRecordsByFilter(
    table: string,
    filter = '',
    sort = '',
    limit = 0,
    offset = 0,
    params?: Record<string, unknown>,
  ): Promise<PbRecord[]> {
    const t = tableName(table)
    const out: PbRecord[] = []
    const page = 1000
    let from = offset
    for (;;) {
      const size = limit > 0 ? Math.min(page, limit - out.length) : page
      if (size <= 0) break
      const { data, error } = await this.query(t, filter, sort, params).range(from, from + size - 1)
      if (error) throw new Error(error.message)
      const rows = (data || []) as Row[]
      for (const r of rows) out.push(new PbRecord(t, r))
      if (rows.length < size) break
      from += size
    }
    return out
  }

  async findAllRecords(table: string): Promise<PbRecord[]> {
    return this.findRecordsByFilter(table)
  }

  async findFirstRecordByFilter(
    table: string,
    filter: string,
    params?: Record<string, unknown>,
  ): Promise<PbRecord> {
    const rows = await this.findRecordsByFilter(table, filter, '', 1, 0, params)
    if (!rows.length) throw new NotFoundError()
    return rows[0]
  }

  async findFirstRecordByData(table: string, field: string, value: unknown): Promise<PbRecord> {
    const t = tableName(table)
    let q = this.sb.from(t).select('*')
    q = value === null || value === '' ? q.is(field, null) : q.eq(field, value as string)
    const { data, error } = await q.limit(1)
    if (error) throw new Error(error.message)
    if (!data || !data.length) throw new NotFoundError()
    return new PbRecord(t, data[0] as Row)
  }

  async findRecordById(table: string, id: string): Promise<PbRecord> {
    const t = tableName(table)
    if (!id || !UUID_RE.test(id)) throw new NotFoundError()
    const { data, error } = await this.sb.from(t).select('*').eq('id', id).maybeSingle()
    if (error) throw new Error(error.message)
    if (!data) throw new NotFoundError()
    return new PbRecord(t, data as Row)
  }

  async findAuthRecordByEmail(_table: string, email: string): Promise<PbRecord> {
    const { data, error } = await this.sb
      .from('users')
      .select('*')
      .ilike('email', String(email).trim().toLowerCase())
      .limit(1)
    if (error) throw new Error(error.message)
    if (!data || !data.length) throw new NotFoundError()
    return new PbRecord('users', data[0] as Row)
  }

  async countRecords(
    table: string,
    filter = '',
    params?: Record<string, unknown>,
  ): Promise<number> {
    const t = tableName(table)
    let q = this.sb.from(t).select('id', { count: 'exact', head: true })
    const or = pbFilterToOr(substituteParams(filter, params), SCHEMA[t] || {})
    if (or) q = q.or(or)
    const { count, error } = await q
    if (error) throw new Error(error.message)
    return count || 0
  }

  private async saveUser(rec: PbRecord) {
    const profile = toDbRow('users', rec.data)
    delete profile.email
    if (rec.isNew) {
      const email = rec.authChanges.email || rec.getString('email')
      const { data, error } = await this.sb.auth.admin.createUser({
        email,
        password: rec.authChanges.password,
        email_confirm: true,
        user_metadata: { name: rec.getString('name') },
      })
      if (error || !data.user) throw new Error(error?.message || 'Falha ao criar o usuário.')
      rec.data.id = data.user.id
      rec.isNew = false
    } else if (rec.authChanges.email || rec.authChanges.password) {
      const { error } = await this.sb.auth.admin.updateUserById(rec.id, {
        ...(rec.authChanges.email ? { email: rec.authChanges.email, email_confirm: true } : {}),
        ...(rec.authChanges.password ? { password: rec.authChanges.password } : {}),
      })
      if (error) throw new Error(error.message)
    }
    if (rec.authChanges.email) profile.email = rec.authChanges.email
    rec.authChanges = {}
    const { data, error } = await this.sb
      .from('users')
      .update(profile)
      .eq('id', rec.id)
      .select('*')
      .single()
    if (error) throw new Error(error.message)
    rec.data = data as Row
  }

  async save(rec: PbRecord): Promise<void> {
    if (rec.table === 'users') return this.saveUser(rec)
    if (rec.table === 'ai_land_conversations') {
      const row: Row = { user_id: rec.data.user_id, messages: rec.data.messages }
      if (typeof row.messages === 'string') row.messages = JSON.parse(row.messages as string)
      const q = rec.isNew
        ? this.sb.from(rec.table).insert(row).select('*').single()
        : this.sb.from(rec.table).update(row).eq('id', rec.id).select('*').single()
      const { data, error } = await q
      if (error) throw new Error(error.message)
      rec.data = data as Row
      rec.isNew = false
      return
    }
    const row = toDbRow(rec.table, rec.data, { allowId: true })
    if (rec.isNew) {
      const { data, error } = await this.sb.from(rec.table).insert(row).select('*').single()
      if (error) throw new Error(error.message)
      rec.data = data as Row
      rec.isNew = false
    } else {
      delete row.id
      const { data, error } = await this.sb
        .from(rec.table)
        .update(row)
        .eq('id', rec.id)
        .select('*')
        .single()
      if (error) throw new Error(error.message)
      rec.data = data as Row
    }
  }

  async delete(rec: PbRecord): Promise<void> {
    if (rec.table === 'users') {
      const { error } = await this.sb.auth.admin.deleteUser(rec.id)
      if (error) throw new Error(error.message)
      return
    }
    const fileCols = FILE_COLUMNS[rec.table] || []
    const { error } = await this.sb.from(rec.table).delete().eq('id', rec.id)
    if (error) throw new Error(error.message)
    const paths = fileCols
      .map((c) => rec.getString(c))
      .filter(Boolean)
      .map((f) => `${rec.table}/${rec.id}/${f}`)
    if (paths.length) await this.sb.storage.from(STORAGE_BUCKET).remove(paths)
  }

  async runInTransaction<T>(fn: (tx: App) => Promise<T>): Promise<T> {
    return fn(this)
  }

  settings() {
    return {
      meta: {
        senderAddress: env('SMTP_SENDER_ADDRESS') || env('SMTP_USER'),
        senderName: env('SMTP_SENDER_NAME') || 'Terreno Conectado',
      },
    }
  }

  /** Baixa um arquivo do Storage (bucket anexos). */
  async readFile(path: string): Promise<Buffer> {
    const { data, error } = await this.sb.storage.from(STORAGE_BUCKET).download(path)
    if (error || !data) throw new Error(error?.message || 'Arquivo não encontrado.')
    return Buffer.from(await data.arrayBuffer())
  }

  async removeFiles(paths: string[]): Promise<void> {
    if (paths.length) await this.sb.storage.from(STORAGE_BUCKET).remove(paths)
  }
}

export interface MailMessage {
  from: { address: string; name?: string }
  to: { address: string }[]
  cc?: { address: string }[]
  bcc?: { address: string }[]
  subject: string
  html: string
  headers?: Record<string, string>
  attachments?: { filename: string; content: Buffer }[]
}

/** Envia e-mail pelo SMTP configurado nas variáveis SMTP_* da Netlify. */
export async function sendMail(msg: MailMessage): Promise<string> {
  const host = env('SMTP_HOST')
  const user = env('SMTP_USER')
  const pass = env('SMTP_PASSWORD')
  if (!host || !user || !pass) {
    throw new Error('Envio de e-mail não configurado (SMTP_HOST, SMTP_USER, SMTP_PASSWORD).')
  }
  const port = Number(env('SMTP_PORT') || 587)
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  })
  const fmt = (a: { address: string; name?: string }) =>
    a.name ? { name: a.name, address: a.address } : a.address
  const info = await transporter.sendMail({
    from: fmt(msg.from),
    to: msg.to.map(fmt),
    cc: (msg.cc || []).map(fmt),
    bcc: (msg.bcc || []).map(fmt),
    subject: msg.subject,
    html: msg.html,
    headers: msg.headers,
    replyTo: msg.headers?.['Reply-To'],
    attachments: msg.attachments,
  })
  return info.messageId || ''
}

export interface Reply {
  status: number
  body: unknown
}

export class RequestEvent {
  auth: PbRecord | null
  app: App
  body: Record<string, unknown>
  query: URLSearchParams
  request: { url: { query: () => { get: (k: string) => string } } }

  constructor(
    app: App,
    auth: PbRecord | null,
    body: Record<string, unknown>,
    query: URLSearchParams,
  ) {
    this.app = app
    this.auth = auth
    this.body = body
    this.query = query
    this.request = { url: { query: () => ({ get: (k: string) => query.get(k) || '' }) } }
  }

  requestInfo() {
    return { body: this.body, auth: this.auth, query: Object.fromEntries(this.query.entries()) }
  }

  json(status: number, body: unknown): Reply {
    return { status, body }
  }

  badRequestError(message: string): Reply {
    return { status: 400, body: { message, error: message } }
  }

  unauthorizedError(message: string): Reply {
    return { status: 401, body: { message, error: message } }
  }

  forbiddenError(message: string): Reply {
    return { status: 403, body: { message, error: message } }
  }

  hasSuperuserAuth(): boolean {
    return false
  }
}

export function serviceClient(): SupabaseClient {
  const url = env('SUPABASE_URL') || env('VITE_SUPABASE_URL')
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) {
    console.error('[config] faltando:', !url ? 'SUPABASE_URL' : '', !key ? 'SUPABASE_SERVICE_ROLE_KEY' : '')
    throw new Error('SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY não configuradas.')
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

/** Usuário do token (Authorization: Bearer). Desativado = sem acesso. */
export async function authFromRequest(app: App, req: Request): Promise<PbRecord | null> {
  const header = req.headers.get('authorization') || ''
  const token = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : ''
  if (!token) {
    console.warn('[auth] requisição sem token de acesso')
    return null
  }
  const { data, error } = await app.sb.auth.getUser(token)
  if (error || !data.user) {
    console.error('[auth] token recusado pelo Supabase Auth:', error?.status, error?.message)
    return null
  }
  try {
    const rec = await app.findRecordById('users', data.user.id)
    if (!rec.getBool('is_active')) console.warn('[auth] usuário desativado:', data.user.id)
    return rec.getBool('is_active') ? rec : null
  } catch (err) {
    console.error('[auth] perfil não lido em public.users:', (err as Error).message)
    return null
  }
}

export type Handler = (e: RequestEvent) => Promise<Reply>
export type RouteRegistrar = (method: string, path: string, handler: Handler) => void
