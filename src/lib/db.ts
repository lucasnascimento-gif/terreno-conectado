// Camada de acesso a dados sobre o Supabase com a MESMA interface que o app
// usava com o PocketBase (collection().getFullList/getOne/create/update/delete,
// files.getURL, send). Assim os serviços e telas continuam iguais.
//
// - Filtros no formato antigo são traduzidos por pbFilter.ts.
// - Valores são convertidos por dbValues.ts (null ↔ '' / 0 / false, JSON).
// - Arquivos vão para o Storage (bucket "anexos", pasta <tabela>/<id>/).
// - `send()` chama as funções do servidor na Netlify (/backend/v1/...).
import type { RealtimeChannel } from '@supabase/supabase-js'

import { supabase } from './supabase'
import { pbFilterToOr } from './pbFilter'
import { columnsOf, fromDbRow, toDbRow } from './dbValues'
import { FILE_COLUMNS, RELATIONS, STORAGE_BUCKET } from './schema'

export class DbError extends Error {
  status: number
  response: Record<string, unknown>
  data: Record<string, unknown>
  constructor(status: number, message: string, response: Record<string, unknown> = {}) {
    super(message)
    this.name = 'DbError'
    this.status = status
    this.response = { message, ...response }
    this.data = this.response
  }
}

interface ListOptions {
  filter?: string
  sort?: string
  expand?: string
  fields?: string
  batch?: number
}

export interface ListResult<T> {
  page: number
  perPage: number
  totalItems: number
  totalPages: number
  items: T[]
}

export interface RealtimeEvent<T> {
  action: 'create' | 'update' | 'delete'
  record: T
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TABLE_ALIASES: Record<string, string> = { _pb_users_auth_: 'users' }

function errorStatus(code: string | undefined, httpStatus?: number): number {
  if (code === 'PGRST116') return 404
  if (code === '42501') return 403
  if (code === '23505' || code === '23503' || code === '23502' || code === '22P02') return 400
  return httpStatus && httpStatus >= 400 ? httpStatus : 400
}

function friendlyMessage(code: string | undefined, message: string): string {
  if (code === '42501') return 'Você não tem permissão para esta ação.'
  if (code === '23505') return 'Já existe um registro com estes dados.'
  return message
}

function raise(
  error: { code?: string; message: string; details?: string | null },
  status?: number,
): never {
  throw new DbError(errorStatus(error.code, status), friendlyMessage(error.code, error.message), {
    code: error.code,
    details: error.details,
  })
}

export function sanitizeFileName(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w.-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
  return base || 'arquivo'
}

const filePath = (table: string, id: string, file: string) => `${table}/${id}/${file}`

async function attachSignedUrls(table: string, rows: Record<string, unknown>[]) {
  const fileCols = FILE_COLUMNS[table]
  if (!fileCols || rows.length === 0) return
  const paths: string[] = []
  for (const r of rows) {
    for (const c of fileCols) {
      const f = r[c]
      if (typeof f === 'string' && f) paths.push(filePath(table, String(r.id), f))
    }
  }
  if (paths.length === 0) return
  const urls: Record<string, string> = {}
  for (let i = 0; i < paths.length; i += 500) {
    const chunk = paths.slice(i, i + 500)
    const { data } = await supabase.storage
      .from(STORAGE_BUCKET)
      .createSignedUrls(chunk, 60 * 60 * 6)
    for (const item of data || []) {
      if (item.path && item.signedUrl) urls[item.path] = item.signedUrl
    }
  }
  for (const r of rows) {
    const map: Record<string, string> = {}
    for (const c of fileCols) {
      const f = r[c]
      if (typeof f === 'string' && f) {
        const u = urls[filePath(table, String(r.id), f)]
        if (u) map[f] = u
      }
    }
    r.__file_urls = map
  }
}

function splitPayload(table: string, data: Record<string, unknown> | FormData) {
  const fileCols = FILE_COLUMNS[table] || []
  const files: Record<string, File> = {}
  const plain: Record<string, unknown> = {}
  if (data instanceof FormData) {
    for (const [key, value] of data.entries()) {
      if (typeof value !== 'string') {
        if (fileCols.includes(key)) files[key] = value as File
        continue
      }
      plain[key] = value
    }
  } else {
    for (const [key, value] of Object.entries(data)) {
      if (fileCols.includes(key) && typeof File !== 'undefined' && value instanceof File) {
        files[key] = value
        continue
      }
      plain[key] = value
    }
  }
  for (const [key, file] of Object.entries(files)) plain[key] = sanitizeFileName(file.name)
  return { plain, files }
}

class Collection<TDefault = Record<string, unknown>> {
  readonly table: string

  constructor(name: string) {
    this.table = TABLE_ALIASES[name] || name
    columnsOf(this.table)
  }

  private selectClause(opts: ListOptions = {}): string {
    const cols = columnsOf(this.table)
    let base = '*'
    if (opts.fields) {
      const wanted = opts.fields
        .split(',')
        .map((f) => f.trim())
        .filter((f) => f && (cols[f] || f === 'id'))
      if (!wanted.includes('id')) wanted.unshift('id')
      base = wanted.map((f) => (f === 'order' ? '"order"' : f)).join(',')
    }
    const rels = RELATIONS[this.table] || {}
    const embeds = (opts.expand || '')
      .split(',')
      .map((f) => f.trim())
      .filter((f) => rels[f])
      .map((f) => `__exp_${f}:${rels[f]}!${this.table}_${f}_fkey(*)`)
    return [base, ...embeds].join(',')
  }

  private async finish<T>(rows: Record<string, unknown>[], opts: ListOptions = {}): Promise<T[]> {
    const rels = RELATIONS[this.table] || {}
    const out = rows.map((row) => {
      const expand: Record<string, unknown> = {}
      for (const key of Object.keys(row)) {
        if (!key.startsWith('__exp_')) continue
        const field = key.slice(6)
        const target = rels[field]
        const val = row[key]
        if (val && target) expand[field] = fromDbRow(target, val as Record<string, unknown>)
        delete row[key]
      }
      const rec = fromDbRow<Record<string, unknown>>(this.table, row)
      if (opts.expand) rec.expand = expand
      return rec
    })
    await attachSignedUrls(this.table, out)
    return out as T[]
  }

  private buildQuery(opts: ListOptions, count = false) {
    let q = supabase
      .from(this.table)
      .select(this.selectClause(opts), count ? { count: 'exact' } : undefined)
    const or = pbFilterToOr(opts.filter, columnsOf(this.table))
    if (or) q = q.or(or)
    const sort = (opts.sort || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    for (const s of sort) {
      const desc = s.startsWith('-')
      const col = s.replace(/^[-+]/, '')
      if (!columnsOf(this.table)[col] && col !== 'id') continue
      q = q.order(col, { ascending: !desc })
    }
    return q
  }

  async getFullList<T = TDefault>(opts: ListOptions = {}): Promise<T[]> {
    const size = 1000
    const all: Record<string, unknown>[] = []
    for (let from = 0; ; from += size) {
      const { data, error, status } = await this.buildQuery(opts).range(from, from + size - 1)
      if (error) raise(error, status)
      const rows = (data || []) as unknown as Record<string, unknown>[]
      all.push(...rows)
      if (rows.length < size) break
    }
    return this.finish<T>(all, opts)
  }

  async getList<T = TDefault>(
    page = 1,
    perPage = 30,
    opts: ListOptions = {},
  ): Promise<ListResult<T>> {
    const from = (page - 1) * perPage
    const { data, error, status, count } = await this.buildQuery(opts, true).range(
      from,
      from + perPage - 1,
    )
    if (error) raise(error, status)
    const items = await this.finish<T>((data || []) as unknown as Record<string, unknown>[], opts)
    const totalItems = count ?? items.length
    return { page, perPage, totalItems, totalPages: Math.ceil(totalItems / perPage), items }
  }

  async getOne<T = TDefault>(id: string, opts: ListOptions = {}): Promise<T> {
    if (!UUID_RE.test(id)) throw new DbError(404, 'Registro não encontrado.')
    const { data, error, status } = await supabase
      .from(this.table)
      .select(this.selectClause(opts))
      .eq('id', id)
      .maybeSingle()
    if (error) raise(error, status)
    if (!data) throw new DbError(404, 'Registro não encontrado.')
    const [rec] = await this.finish<T>([data as unknown as Record<string, unknown>], opts)
    return rec
  }

  async getFirstListItem<T = TDefault>(filter: string, opts: ListOptions = {}): Promise<T> {
    const { data, error, status } = await this.buildQuery({ ...opts, filter }).range(0, 0)
    if (error) raise(error, status)
    const rows = (data || []) as unknown as Record<string, unknown>[]
    if (rows.length === 0) throw new DbError(404, 'Registro não encontrado.')
    const [rec] = await this.finish<T>(rows, opts)
    return rec
  }

  private async uploadFiles(id: string, files: Record<string, File>) {
    for (const file of Object.values(files)) {
      const { error } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(filePath(this.table, id, sanitizeFileName(file.name)), file, {
          upsert: true,
          contentType: file.type || undefined,
        })
      if (error)
        throw new DbError(400, `Falha ao enviar o arquivo "${file.name}": ${error.message}`)
    }
  }

  async create<T = TDefault>(data: Record<string, unknown> | FormData): Promise<T> {
    const { plain, files } = splitPayload(this.table, data)
    const row = toDbRow(this.table, plain, { allowId: true })
    const {
      data: created,
      error,
      status,
    } = await supabase.from(this.table).insert(row).select('*').single()
    if (error) raise(error, status)
    const id = String((created as Record<string, unknown>).id)
    if (Object.keys(files).length > 0) {
      try {
        await this.uploadFiles(id, files)
      } catch (err) {
        await supabase.from(this.table).delete().eq('id', id)
        throw err
      }
    }
    const [rec] = await this.finish<T>([created as Record<string, unknown>])
    return rec
  }

  async update<T = TDefault>(id: string, data: Record<string, unknown> | FormData): Promise<T> {
    if (!UUID_RE.test(id)) throw new DbError(404, 'Registro não encontrado.')
    const { plain, files } = splitPayload(this.table, data)
    let previous: Record<string, unknown> | null = null
    if (Object.keys(files).length > 0) {
      const { data: prev } = await supabase.from(this.table).select('*').eq('id', id).maybeSingle()
      previous = (prev as Record<string, unknown>) || null
      await this.uploadFiles(id, files)
    }
    const row = toDbRow(this.table, plain)
    const {
      data: updated,
      error,
      status,
    } = await supabase.from(this.table).update(row).eq('id', id).select('*').maybeSingle()
    if (error) raise(error, status)
    if (!updated) throw new DbError(404, 'Registro não encontrado ou sem permissão.')
    if (previous) {
      const stale: string[] = []
      for (const col of Object.keys(files)) {
        const oldName = previous[col]
        if (typeof oldName === 'string' && oldName && oldName !== plain[col]) {
          stale.push(filePath(this.table, id, oldName))
        }
      }
      if (stale.length) await supabase.storage.from(STORAGE_BUCKET).remove(stale)
    }
    const [rec] = await this.finish<T>([updated as Record<string, unknown>])
    return rec
  }

  async delete(id: string): Promise<boolean> {
    if (!UUID_RE.test(id)) throw new DbError(404, 'Registro não encontrado.')
    const fileCols = FILE_COLUMNS[this.table]
    let paths: string[] = []
    if (fileCols) {
      const { data: prev } = await supabase.from(this.table).select('*').eq('id', id).maybeSingle()
      const p = (prev as Record<string, unknown>) || {}
      paths = fileCols
        .map((c) => p[c])
        .filter((f): f is string => typeof f === 'string' && !!f)
        .map((f) => filePath(this.table, id, f))
    }
    const { data, error, status } = await supabase
      .from(this.table)
      .delete()
      .eq('id', id)
      .select('id')
    if (error) raise(error, status)
    if (!data || data.length === 0)
      throw new DbError(404, 'Registro não encontrado ou sem permissão.')
    if (paths.length) await supabase.storage.from(STORAGE_BUCKET).remove(paths)
    return true
  }

  async subscribe<T = TDefault>(
    _topic: string,
    callback: (e: RealtimeEvent<T>) => void,
  ): Promise<() => Promise<void>> {
    const channel: RealtimeChannel = supabase
      .channel(`rt:${this.table}:${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: this.table }, (payload) => {
        const action =
          payload.eventType === 'INSERT'
            ? 'create'
            : payload.eventType === 'UPDATE'
              ? 'update'
              : 'delete'
        const raw = (payload.eventType === 'DELETE' ? payload.old : payload.new) as Record<
          string,
          unknown
        >
        callback({ action, record: fromDbRow<T>(this.table, raw || {}) })
      })
      .subscribe()
    return async () => {
      await supabase.removeChannel(channel)
    }
  }
}

async function send<T = any>(
  path: string,
  opts: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<T> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  const headers: Record<string, string> = { ...(opts.headers || {}) }
  if (token) headers.Authorization = `Bearer ${token}`
  let body: BodyInit | undefined
  if (opts.body instanceof FormData) {
    body = opts.body
    delete headers['Content-Type']
  } else if (typeof opts.body === 'string') {
    body = opts.body
    headers['Content-Type'] = headers['Content-Type'] || 'application/json'
  } else if (opts.body !== undefined) {
    body = JSON.stringify(opts.body)
    headers['Content-Type'] = 'application/json'
  }
  const res = await fetch(path, { method: opts.method || 'GET', headers, body })
  const text = await res.text()
  let json: Record<string, unknown> = {}
  try {
    json = text ? JSON.parse(text) : {}
  } catch {
    json = { message: text }
  }
  if (!res.ok) {
    const msg =
      (typeof json.message === 'string' && json.message) ||
      (typeof json.error === 'string' && json.error) ||
      `Falha na requisição (${res.status}).`
    throw new DbError(res.status, msg, json)
  }
  return json as T
}

export const db = {
  collection<T = Record<string, unknown>>(name: string) {
    return new Collection<T>(name)
  },
  files: {
    /** URL assinada (válida por 6 h) do arquivo de um registro já carregado. */
    getURL(
      record: { __file_urls?: Record<string, string> } | Record<string, unknown>,
      filename: string,
    ) {
      const map = (record as { __file_urls?: Record<string, string> }).__file_urls
      return (map && map[filename]) || ''
    },
  },
  send,
}

export default db
