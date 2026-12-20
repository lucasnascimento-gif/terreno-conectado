// Importação do sistema antigo (Skip / PocketBase) a partir do pacote .zip
// exportado: dados/<tabela>.json + arquivos/<tabela>/<id antigo>/<arquivo>.
//
// - Os ids antigos (texto de 15 caracteres) viram uuids novos; todas as
//   referências (etapa, terreno, empreendimento, tipologia, carteira dos
//   parceiros) são refeitas com o mapa de ids.
// - Não duplica: terreno com o mesmo código e nome, parceiro com o mesmo nome,
//   empreendimento com o mesmo nome e cidade e município com o mesmo nome e UF
//   já existentes são reaproveitados, e o que pertence a eles não é reimportado.
// - Logins (usuários e senhas) não são migrados: o parceiro mantém o e-mail de
//   login no cadastro para o acesso ser recriado.
// - Os contatos e CPFs dos proprietários são separados pelo próprio banco ao
//   gravar o terreno (área protegida que parceiro não lê).
import JSZip from 'jszip'
import { supabase } from '@/lib/supabase'
import { toDbRow } from '@/lib/dbValues'
import pb, { sanitizeFileName } from '@/lib/db'
import { STORAGE_BUCKET } from '@/lib/schema'

type Rec = Record<string, unknown> & { id: string }

const TABLES = [
  'stages',
  'lands',
  'land_documents',
  'land_history',
  'land_proposals',
  'land_tasks',
  'settings_crm',
  'partners',
  'email_sends',
  'developments',
  'development_sales_tables',
  'development_typologies',
  'development_typology_monthly',
  'municipalities',
  'users',
] as const

export interface LegacyPackage {
  exportedAt: string
  data: Record<string, Rec[]>
  zip: JSZip
}

export interface ImportOptions {
  includeExamples: boolean
  /** Troca o autor "Ricardo Martins" (nome padrão do sistema antigo) pelo usuário real */
  fixAuthor: boolean
}

const WRONG_AUTHOR = 'Ricardo Martins'
const AUTHOR_FIELDS = [
  'user_name',
  'uploaded_by_name',
  'sent_by_name',
  'created_by_name',
  'responsible_name',
  'assigned_to',
]

/** Nome do usuário do sistema antigo (o único que existia lá) */
function legacyUserName(pkg: LegacyPackage): string {
  const users = pkg.data.users || []
  return users.length === 1 ? String(users[0].name || '').trim() : ''
}

/** Corrige o autor nos campos de nome, mantendo sufixos como "(Administrador)" */
function withAuthor(rec: Rec, realName: string): Rec {
  if (!realName) return rec
  const out: Rec = { ...rec }
  for (const f of AUTHOR_FIELDS) {
    const v = out[f]
    if (typeof v === 'string' && v.includes(WRONG_AUTHOR)) out[f] = v.split(WRONG_AUTHOR).join(realName)
  }
  return out
}

export interface LegacyPlan {
  /** Contagens por tabela: novos a criar e já existentes (pulados) */
  rows: { label: string; total: number; create: number; skip: number }[]
  exampleLands: { code: string; name: string }[]
  /** Terrenos cujo código já está em uso por outro terreno (vão com código novo) */
  codeConflicts: { code: string; name: string }[]
  files: number
  partnersWithLogin: { name: string; email: string }[]
  /** Quantos registros têm o autor "Ricardo Martins" e o nome real para corrigir */
  wrongAuthor: { count: number; realName: string }
}

export interface LegacyReport {
  created: Record<string, number>
  skipped: Record<string, number>
  renamedCodes: { from: string; to: string; name: string }[]
  fileFailures: string[]
  partnersToRecreateLogin: { name: string; email: string }[]
}

const norm = (v: unknown) =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

const MIME: Record<string, string> = {
  pdf: 'application/pdf',
  kmz: 'application/vnd.google-earth.kmz',
  kml: 'application/vnd.google-earth.kml+xml',
  geojson: 'application/geo+json',
  json: 'application/json',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv',
  txt: 'text/plain',
  zip: 'application/zip',
}
const mimeOf = (name: string) =>
  MIME[(name.split('.').pop() || '').toLowerCase()] || 'application/octet-stream'

const isExample = (l: Rec) => /\(exemplo\)/i.test(String(l.name || ''))

/** Datas do PocketBase ("2026-11-13 12:00:00.123Z") para ISO */
function isoDate(v: unknown): string | undefined {
  const s = String(v || '').trim()
  if (!s) return undefined
  const d = new Date(s.replace(' ', 'T'))
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
}

async function fetchAll<T = Record<string, unknown>>(table: string, columns: string): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .range(from, from + 999)
    if (error) throw new Error(`Não foi possível ler ${table}: ${error.message}`)
    out.push(...((data || []) as T[]))
    if (!data || data.length < 1000) break
  }
  return out
}

async function insertRows(table: string, rows: Record<string, unknown>[]) {
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await supabase.from(table).insert(rows.slice(i, i + 500))
    if (error) throw new Error(`Falha ao gravar ${table}: ${error.message}`)
  }
}

/** Converte um registro antigo em linha do banco novo (id e datas preservados) */
function row(table: string, rec: Rec, newId: string, overrides: Record<string, unknown> = {}) {
  const r = toDbRow(table, { ...rec, ...overrides, id: newId }, { allowId: true })
  const created = isoDate(rec.created)
  if (created) r.created = created
  return r
}

export async function readLegacyPackage(file: File): Promise<LegacyPackage> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(file)
  } catch {
    throw new Error('Arquivo inválido: escolha o .zip exportado do sistema antigo.')
  }
  const manifest = zip.file('manifesto.json')
  if (!manifest || !zip.file('dados/lands.json')) {
    throw new Error('Este .zip não é uma exportação do sistema antigo (falta o manifesto).')
  }
  const meta = JSON.parse(await manifest.async('string')) as { exportado_em?: string }
  const data: Record<string, Rec[]> = {}
  for (const t of TABLES) {
    const f = zip.file(`dados/${t}.json`)
    data[t] = f ? (JSON.parse(await f.async('string')) as Rec[]) : []
  }
  return { exportedAt: meta.exportado_em || '', data, zip }
}

/** Chave de um registro filho: pai novo + data original (preservada na importação) */
const childKey = (parentId: string, created: unknown) => `${parentId}|${isoDate(created) || ''}`

async function existingChildKeys(table: string, fk: string, parentIds: string[]): Promise<Set<string>> {
  const out = new Set<string>()
  for (let i = 0; i < parentIds.length; i += 150) {
    const { data, error } = await supabase
      .from(table)
      .select(`${fk},created`)
      .in(fk, parentIds.slice(i, i + 150))
    if (error) throw new Error(`Não foi possível ler ${table}: ${error.message}`)
    for (const r of (data || []) as unknown as Record<string, string>[]) {
      out.add(childKey(r[fk], r.created))
    }
  }
  return out
}

const LAND_CHILDREN = ['land_documents', 'land_history', 'land_proposals', 'land_tasks', 'email_sends'] as const

/**
 * Estado da importação, calculado sem gravar nada: para cada registro do
 * pacote, se ele já existe no sistema novo (e com qual id) ou se será criado
 * (e com qual id novo). A prévia e a gravação usam o mesmo estado.
 */
interface ImportState {
  stageMap: Map<string, string>
  newStages: Rec[]
  lands: Rec[]
  landMap: Map<string, string>
  newLands: { rec: Rec; code: string }[]
  renamedCodes: { from: string; to: string; name: string }[]
  newPartners: Rec[]
  matchedPartners: number
  children: Record<(typeof LAND_CHILDREN)[number], Rec[]>
  devMap: Map<string, string>
  newDevs: Rec[]
  newSalesTables: Rec[]
  typMap: Map<string, string>
  newTypologies: Rec[]
  newMonthly: Rec[]
  newMunicipalities: Rec[]
  exampleCount: number
}

async function buildState(pkg: LegacyPackage, opts: ImportOptions): Promise<ImportState> {
  const d = pkg.data
  const uuid = () => crypto.randomUUID()
  const [stages, landsDb, partners, devsDb, municipalities] = await Promise.all([
    fetchAll<{ id: string; name: string }>('stages', 'id,name'),
    fetchAll<{ id: string; code: string; name: string }>('lands', 'id,code,name'),
    fetchAll<{ id: string; name: string }>('partners', 'id,name'),
    fetchAll<{ id: string; name: string; city: string }>('developments', 'id,name,city'),
    fetchAll<{ name: string; uf: string }>('municipalities', 'name,uf'),
  ])

  // Etapas: pelo nome
  const stageByName = new Map(stages.map((s) => [norm(s.name), s.id]))
  const stageMap = new Map<string, string>()
  const newStages: Rec[] = []
  for (const s of d.stages) {
    const hit = stageByName.get(norm(s.name))
    if (hit) stageMap.set(s.id, hit)
    else {
      const id = uuid()
      stageMap.set(s.id, id)
      newStages.push({ ...s, __newId: id })
    }
  }

  // Terrenos: mesmo código e nome = já importado; código ocupado por outro = código novo
  const landByCode = new Map(landsDb.filter((l) => l.code).map((l) => [l.code.toUpperCase(), l]))
  const lands = d.lands.filter((l) => opts.includeExamples || !isExample(l))
  const landMap = new Map<string, string>()
  const newLands: { rec: Rec; code: string }[] = []
  const renamedCodes: { from: string; to: string; name: string }[] = []
  let maxNum = 0
  for (const c of [...landByCode.keys(), ...d.lands.map((l) => String(l.code || '').toUpperCase())]) {
    const m = /^TRN-(\d+)$/.exec(c)
    if (m) maxNum = Math.max(maxNum, Number(m[1]))
  }
  for (const l of lands) {
    const hit = landByCode.get(String(l.code || '').toUpperCase())
    if (hit && norm(hit.name) === norm(l.name)) {
      landMap.set(l.id, hit.id)
      continue
    }
    let code = String(l.code || '')
    if (hit || !code) {
      code = `TRN-${String(++maxNum).padStart(4, '0')}`
      renamedCodes.push({ from: String(l.code || '(sem código)'), to: code, name: String(l.name) })
    }
    const id = uuid()
    landMap.set(l.id, id)
    newLands.push({ rec: { ...l, __newId: id }, code })
  }

  // Parceiros: pelo nome
  const partnerNames = new Set(partners.map((p) => norm(p.name)))
  const newPartners = d.partners.filter((p) => !partnerNames.has(norm(p.name)))

  // Filhos dos terrenos: um a um, pela data original
  const landIds = [...new Set(landMap.values())]
  const children = {} as ImportState['children']
  for (const table of LAND_CHILDREN) {
    const have = await existingChildKeys(table, 'land_id', landIds)
    children[table] = d[table].filter((r) => {
      const parent = landMap.get(String(r.land_id))
      return parent && !have.has(childKey(parent, r.created))
    })
  }

  // Empreendimentos (nome + cidade) e o que pertence a eles
  const devByKey = new Map(devsDb.map((x) => [`${norm(x.name)}|${norm(x.city)}`, x.id]))
  const devMap = new Map<string, string>()
  const newDevs: Rec[] = []
  for (const dev of d.developments) {
    const hit = devByKey.get(`${norm(dev.name)}|${norm(dev.city)}`)
    if (hit) devMap.set(dev.id, hit)
    else {
      const id = uuid()
      devMap.set(dev.id, id)
      newDevs.push({ ...dev, __newId: id })
    }
  }
  const devIds = [...new Set(devMap.values())]
  const haveTables = await existingChildKeys('development_sales_tables', 'development_id', devIds)
  const newSalesTables = d.development_sales_tables.filter((t) => {
    const parent = devMap.get(String(t.development_id))
    return parent && !haveTables.has(childKey(parent, t.created))
  })
  // Tipologias: as que já existem são reaproveitadas (para ligar o mês a mês)
  const typMap = new Map<string, string>()
  const newTypologies: Rec[] = []
  const existingTyp = new Map<string, string>()
  for (let i = 0; i < devIds.length; i += 150) {
    const { data } = await supabase
      .from('development_typologies')
      .select('id,development_id,created')
      .in('development_id', devIds.slice(i, i + 150))
    for (const t of (data || []) as { id: string; development_id: string; created: string }[]) {
      existingTyp.set(childKey(t.development_id, t.created), t.id)
    }
  }
  for (const t of d.development_typologies) {
    const parent = devMap.get(String(t.development_id))
    if (!parent) continue
    const hit = existingTyp.get(childKey(parent, t.created))
    if (hit) typMap.set(t.id, hit)
    else {
      const id = uuid()
      typMap.set(t.id, id)
      newTypologies.push({ ...t, __newId: id })
    }
  }
  const haveMonthly = await existingChildKeys(
    'development_typology_monthly',
    'typology_id',
    [...new Set(typMap.values())],
  )
  const newMonthly = d.development_typology_monthly.filter((m) => {
    const parent = typMap.get(String(m.typology_id))
    return parent && !haveMonthly.has(childKey(parent, m.created))
  })

  // Municípios: nome + UF
  const seen = new Set(municipalities.map((m) => `${norm(m.name)}|${norm(m.uf)}`))
  const newMunicipalities: Rec[] = []
  for (const m of d.municipalities) {
    const key = `${norm(m.name)}|${norm(m.uf)}`
    if (seen.has(key)) continue
    seen.add(key)
    newMunicipalities.push(m)
  }

  return {
    stageMap,
    newStages,
    lands,
    landMap,
    newLands,
    renamedCodes,
    newPartners,
    matchedPartners: d.partners.length - newPartners.length,
    children,
    devMap,
    newDevs,
    newSalesTables,
    typMap,
    newTypologies,
    newMonthly,
    newMunicipalities,
    exampleCount: d.lands.length - lands.length,
  }
}

/** Prévia: o que será criado e o que já existe, sem gravar nada */
export async function planLegacyImport(
  pkg: LegacyPackage,
  opts: ImportOptions,
): Promise<LegacyPlan> {
  const st = await buildState(pkg, opts)
  const d = pkg.data
  const inScope = (t: string) => d[t].filter((r) => st.landMap.has(String(r.land_id))).length
  const line = (label: string, total: number, create: number) => ({
    label,
    total,
    create,
    skip: total - create,
  })
  return {
    rows: [
      line('Etapas do funil', d.stages.length, st.newStages.length),
      line('Terrenos', st.lands.length, st.newLands.length),
      line('Anexos (arquivos)', inScope('land_documents'), st.children.land_documents.length),
      line('Histórico', inScope('land_history'), st.children.land_history.length),
      line('Propostas', inScope('land_proposals'), st.children.land_proposals.length),
      line('Tarefas', inScope('land_tasks'), st.children.land_tasks.length),
      line('Envios de e-mail', inScope('email_sends'), st.children.email_sends.length),
      line('Parceiros', d.partners.length, st.newPartners.length),
      line('Empreendimentos', d.developments.length, st.newDevs.length),
      line('Tabelas de vendas', d.development_sales_tables.length, st.newSalesTables.length),
      line('Tipologias', d.development_typologies.length, st.newTypologies.length),
      line('Tipologias mês a mês', d.development_typology_monthly.length, st.newMonthly.length),
      line('Municípios (tetos MCMV)', d.municipalities.length, st.newMunicipalities.length),
    ],
    exampleLands: d.lands.filter(isExample).map((l) => ({ code: String(l.code), name: String(l.name) })),
    codeConflicts: st.renamedCodes.map((r) => ({ code: r.from, name: r.name })),
    files: st.children.land_documents.length,
    partnersWithLogin: st.newPartners
      .filter((p) => p.has_login || p.login_email)
      .map((p) => ({ name: String(p.name), email: String(p.login_email || p.email || '') })),
    wrongAuthor: {
      count: [
        ...st.newLands.map((x) => x.rec),
        ...Object.values(st.children).flat(),
      ].filter((r) => AUTHOR_FIELDS.some((f) => String(r[f] || '').includes(WRONG_AUTHOR))).length,
      realName: legacyUserName(pkg),
    },
  }
}

/** Grava tudo no sistema novo. onProgress recebe mensagens curtas para a tela. */
export async function runLegacyImport(
  pkg: LegacyPackage,
  opts: ImportOptions,
  onProgress: (msg: string) => void,
): Promise<LegacyReport> {
  onProgress('Conferindo o que já existe…')
  const st = await buildState(pkg, opts)
  const author = opts.fixAuthor ? legacyUserName(pkg) : ''
  const fix = (r: Rec) => withAuthor(r, author)
  const d = pkg.data
  const uuid = () => crypto.randomUUID()
  const report: LegacyReport = {
    created: {},
    skipped: {},
    renamedCodes: st.renamedCodes,
    fileFailures: [],
    partnersToRecreateLogin: [],
  }
  const created = (t: string, n: number) => {
    if (n) report.created[t] = (report.created[t] || 0) + n
  }

  // 1. Etapas
  onProgress('Etapas do funil…')
  await insertRows('stages', st.newStages.map((s) => row('stages', s, String(s.__newId))))
  created('stages', st.newStages.length)

  // 2. Terrenos (um por vez: cada um passa pela separação dos dados dos proprietários)
  onProgress('Terrenos…')
  for (const { rec, code } of st.newLands) {
    await insertRows('lands', [
      row('lands', fix(rec), String(rec.__newId), {
        code,
        stage_id: st.stageMap.get(String(rec.stage_id)) || null,
        responsible_id: null,
      }),
    ])
  }
  created('lands', st.newLands.length)

  // 3. Parceiros (carteira liberada refeita com os ids novos)
  onProgress('Parceiros…')
  const partnerRows: Record<string, unknown>[] = []
  for (const p of st.newPartners) {
    const allowedLands = (Array.isArray(p.allowed_land_ids) ? p.allowed_land_ids : [])
      .map((x) => st.landMap.get(String(x)))
      .filter(Boolean)
    const allowedStages = (Array.isArray(p.allowed_stages) ? p.allowed_stages : [])
      .map((x) => st.stageMap.get(String(x)))
      .filter(Boolean)
    const perms: Record<string, string> = {}
    const oldPerms = (p.land_permissions && typeof p.land_permissions === 'object'
      ? p.land_permissions
      : {}) as Record<string, string>
    for (const [k, v] of Object.entries(oldPerms)) {
      const nk = st.landMap.get(k)
      if (nk) perms[nk] = v
    }
    if (p.has_login || p.login_email) {
      report.partnersToRecreateLogin.push({
        name: String(p.name),
        email: String(p.login_email || p.email || ''),
      })
    }
    partnerRows.push(
      row('partners', p, uuid(), {
        user_id: null,
        has_login: false,
        allowed_land_ids: allowedLands,
        allowed_stages: allowedStages,
        land_permissions: perms,
      }),
    )
  }
  await insertRows('partners', partnerRows)
  created('partners', partnerRows.length)

  // 4. Anexos: arquivo no Storage + registro
  onProgress('Anexos…')
  for (const doc of st.children.land_documents) {
    const id = uuid()
    const oldName = String(doc.file || '')
    let fileName = ''
    if (oldName) {
      const entry = pkg.zip.file(`arquivos/land_documents/${doc.id}/${oldName}`)
      if (!entry) {
        report.fileFailures.push(`${doc.title || oldName}: arquivo não está no pacote`)
      } else {
        fileName = sanitizeFileName(oldName)
        const bytes = await entry.async('arraybuffer')
        const { error } = await supabase.storage
          .from(STORAGE_BUCKET)
          .upload(`land_documents/${id}/${fileName}`, new Blob([bytes], { type: mimeOf(fileName) }), {
            upsert: true,
            contentType: mimeOf(fileName),
          })
        if (error) {
          report.fileFailures.push(`${doc.title || oldName}: ${error.message}`)
          fileName = ''
        }
      }
    }
    await insertRows('land_documents', [
      row('land_documents', fix(doc), id, {
        land_id: st.landMap.get(String(doc.land_id)),
        uploaded_by_id: null,
        file: fileName,
        // KMZ/KML/GeoJSON vão para "KMZ do Terreno" (no antigo ficavam em "Outros Arquivos")
        category:
          /\.(kmz|kml|geojson)$/i.test(oldName) && ['', 'outros arquivos'].includes(norm(doc.category))
            ? 'KMZ do Terreno'
            : doc.category,
      }),
    ])
  }
  created('land_documents', st.children.land_documents.length)

  // 5. Histórico, propostas e tarefas
  onProgress('Histórico, propostas e tarefas…')
  const extras: Record<string, Record<string, unknown>> = {
    land_history: { user_id: null },
    land_proposals: {},
    land_tasks: {},
  }
  for (const [table, extra] of Object.entries(extras)) {
    const rows = st.children[table as keyof ImportState['children']].map((r) =>
      row(table, fix(r), uuid(), { ...extra, land_id: st.landMap.get(String(r.land_id)) }),
    )
    await insertRows(table, rows)
    created(table, rows.length)
  }

  // 6. Envios de e-mail: gravados pelo servidor (o app não grava esse registro)
  if (st.children.email_sends.length) {
    onProgress('Envios de e-mail…')
    const res = await pb.send<{ created: number }>('/backend/v1/legacy-import/email-sends', {
      method: 'POST',
      body: JSON.stringify({
        rows: st.children.email_sends.map((r) => {
          const { id: _old, collectionId: _c, collectionName: _n, ...rest } = fix(r)
          return { ...rest, land_id: st.landMap.get(String(r.land_id)) }
        }),
      }),
      headers: { 'Content-Type': 'application/json' },
    })
    created('email_sends', res.created || 0)
  }

  // 7. Empreendimentos, tabelas de vendas e tipologias
  onProgress('Empreendimentos e tabelas de vendas…')
  await insertRows('developments', st.newDevs.map((x) => row('developments', x, String(x.__newId))))
  created('developments', st.newDevs.length)
  const tableRows = st.newSalesTables.map((t) =>
    row('development_sales_tables', t, uuid(), { development_id: st.devMap.get(String(t.development_id)) }),
  )
  await insertRows('development_sales_tables', tableRows)
  created('development_sales_tables', tableRows.length)
  const typRows = st.newTypologies.map((t) =>
    row('development_typologies', t, String(t.__newId), {
      development_id: st.devMap.get(String(t.development_id)),
    }),
  )
  await insertRows('development_typologies', typRows)
  created('development_typologies', typRows.length)
  const monthRows = st.newMonthly.map((m) =>
    row('development_typology_monthly', m, uuid(), { typology_id: st.typMap.get(String(m.typology_id)) }),
  )
  await insertRows('development_typology_monthly', monthRows)
  created('development_typology_monthly', monthRows.length)

  // 8. Municípios (só os que faltam)
  onProgress('Municípios e tetos MCMV…')
  await insertRows('municipalities', st.newMunicipalities.map((m) => row('municipalities', m, uuid())))
  created('municipalities', st.newMunicipalities.length)

  // 9. Opções de produto (categorias e faixas): junta com as atuais
  onProgress('Configurações…')
  const oldOpts = d.settings_crm.find((s) => s.key === 'product_options')
  if (oldOpts) {
    const parse = (v: unknown) => {
      try {
        return (typeof v === 'string' ? JSON.parse(v) : v || {}) as { categories?: string[]; tiers?: string[] }
      } catch {
        return {}
      }
    }
    const incoming = parse(oldOpts.data)
    const { data: cur } = await supabase
      .from('settings_crm')
      .select('id,data')
      .eq('key', 'product_options')
      .maybeSingle()
    const current = parse(cur?.data)
    const union = (a?: string[], b?: string[]) => [...new Set([...(a || []), ...(b || [])])]
    const merged = {
      categories: union(current.categories, incoming.categories),
      tiers: union(current.tiers, incoming.tiers),
    }
    if (cur?.id) {
      const { error } = await supabase.from('settings_crm').update({ data: merged }).eq('id', cur.id)
      if (error) throw new Error(`Falha ao gravar configurações: ${error.message}`)
    } else {
      await insertRows('settings_crm', [{ key: 'product_options', data: merged }])
    }
  }

  if (st.exampleCount) report.skipped.lands_exemplo = st.exampleCount
  onProgress('Concluído.')
  return report
}
