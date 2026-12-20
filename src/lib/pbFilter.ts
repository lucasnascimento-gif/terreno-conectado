// Tradutor dos filtros no formato antigo (PocketBase), ainda usados pelos
// serviços, para o formato do Supabase/PostgREST. Ex.:
//   `land_id = "abc" && is_archived = false`  →  and(land_id.eq."abc",is_archived.eq.false)
// Suporta: = != > >= < <= ~ (contém) !~ (não contém), &&, ||, parênteses,
// textos entre aspas, números, true/false/null.
import type { ColumnKind } from './schema'

type Leaf = { kind: 'leaf'; field: string; op: string; value: string | number | boolean | null }
type Node = { kind: 'and' | 'or'; items: Ast[] }
type Ast = Leaf | Node

type Token =
  | { t: 'ident'; v: string }
  | { t: 'str'; v: string }
  | { t: 'num'; v: number }
  | { t: 'op'; v: string }
  | { t: 'and' }
  | { t: 'or' }
  | { t: 'lp' }
  | { t: 'rp' }

const OPS = ['!=', '>=', '<=', '!~', '?=', '?~', '=', '>', '<', '~']

function tokenize(src: string): Token[] {
  const out: Token[] = []
  let i = 0
  while (i < src.length) {
    const c = src[i]
    if (/\s/.test(c)) {
      i++
      continue
    }
    if (src.startsWith('&&', i)) {
      out.push({ t: 'and' })
      i += 2
      continue
    }
    if (src.startsWith('||', i)) {
      out.push({ t: 'or' })
      i += 2
      continue
    }
    if (c === '(') {
      out.push({ t: 'lp' })
      i++
      continue
    }
    if (c === ')') {
      out.push({ t: 'rp' })
      i++
      continue
    }
    if (c === '"' || c === "'") {
      let j = i + 1
      let s = ''
      while (j < src.length && src[j] !== c) {
        if (src[j] === '\\' && j + 1 < src.length) {
          s += src[j + 1]
          j += 2
          continue
        }
        s += src[j]
        j++
      }
      out.push({ t: 'str', v: s })
      i = j + 1
      continue
    }
    const op = OPS.find((o) => src.startsWith(o, i))
    if (op) {
      out.push({ t: 'op', v: op.replace('?', '') })
      i += op.length
      continue
    }
    const num = /^-?\d+(\.\d+)?/.exec(src.slice(i))
    if (num && (out.length === 0 || out[out.length - 1].t === 'op')) {
      out.push({ t: 'num', v: Number(num[0]) })
      i += num[0].length
      continue
    }
    const id = /^[A-Za-z_@][\w.@]*/.exec(src.slice(i))
    if (id) {
      out.push({ t: 'ident', v: id[0] })
      i += id[0].length
      continue
    }
    throw new Error(`Filtro inválido perto de: ${src.slice(i, i + 20)}`)
  }
  return out
}

function parse(src: string): Ast | null {
  const tokens = tokenize(src)
  if (tokens.length === 0) return null
  let pos = 0
  const peek = () => tokens[pos]

  const parseOr = (): Ast => {
    const items = [parseAnd()]
    while (peek()?.t === 'or') {
      pos++
      items.push(parseAnd())
    }
    return items.length === 1 ? items[0] : { kind: 'or', items }
  }
  const parseAnd = (): Ast => {
    const items = [parseAtom()]
    while (peek()?.t === 'and') {
      pos++
      items.push(parseAtom())
    }
    return items.length === 1 ? items[0] : { kind: 'and', items }
  }
  const parseValue = (): Leaf['value'] => {
    const tk = tokens[pos++]
    if (!tk) throw new Error('Filtro incompleto')
    if (tk.t === 'str') return tk.v
    if (tk.t === 'num') return tk.v
    if (tk.t === 'ident') {
      if (tk.v === 'true') return true
      if (tk.v === 'false') return false
      if (tk.v === 'null') return null
      return tk.v
    }
    throw new Error('Valor de filtro inválido')
  }
  const parseAtom = (): Ast => {
    const tk = tokens[pos]
    if (tk?.t === 'lp') {
      pos++
      const inner = parseOr()
      if (tokens[pos]?.t !== 'rp') throw new Error('Parêntese não fechado no filtro')
      pos++
      return inner
    }
    if (tk?.t !== 'ident') throw new Error('Campo esperado no filtro')
    pos++
    const opTk = tokens[pos++]
    if (!opTk || opTk.t !== 'op') throw new Error('Operador esperado no filtro')
    return { kind: 'leaf', field: tk.v, op: opTk.v, value: parseValue() }
  }

  const ast = parseOr()
  if (pos !== tokens.length) throw new Error('Filtro com sobra de termos')
  return ast
}

const quote = (v: string) => `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function leafToString(leaf: Leaf, columns: Record<string, ColumnKind>): string {
  const field = leaf.field === 'order' ? '"order"' : leaf.field
  const kind = columns[leaf.field]
  const v = leaf.value
  const isEmpty = v === '' || v === null
  // Relações vazias: no banco são NULL
  if (kind === 'uuid') {
    if (isEmpty) return leaf.op === '!=' ? `${field}.not.is.null` : `${field}.is.null`
    if (typeof v === 'string' && !UUID_RE.test(v)) {
      // id que não existe no formato do banco: nunca casa
      return leaf.op === '!=' ? `${field}.not.is.null` : `id.is.null`
    }
  }
  if (v === null) return leaf.op === '!=' ? `${field}.not.is.null` : `${field}.is.null`
  if (typeof v === 'boolean') {
    if (leaf.op === '=') return v ? `${field}.is.true` : `or(${field}.is.false,${field}.is.null)`
    if (leaf.op === '!=') return v ? `or(${field}.is.false,${field}.is.null)` : `${field}.is.true`
  }
  if (v === '' && (kind === 'text' || kind === undefined)) {
    if (leaf.op === '=') return `or(${field}.eq."",${field}.is.null)`
    if (leaf.op === '!=') return `and(${field}.neq."",${field}.not.is.null)`
  }
  const val = typeof v === 'number' ? String(v) : quote(String(v))
  switch (leaf.op) {
    case '=':
      return `${field}.eq.${val}`
    case '!=':
      return `${field}.neq.${val}`
    case '>':
      return `${field}.gt.${val}`
    case '>=':
      return `${field}.gte.${val}`
    case '<':
      return `${field}.lt.${val}`
    case '<=':
      return `${field}.lte.${val}`
    case '~':
      return kind === 'json'
        ? `${field}.cs.${quote(JSON.stringify([v]))}`
        : `${field}.ilike.${quote(`*${String(v)}*`)}`
    case '!~':
      return `${field}.not.ilike.${quote(`*${String(v)}*`)}`
    default:
      throw new Error(`Operador de filtro não suportado: ${leaf.op}`)
  }
}

function toPostgrest(ast: Ast, columns: Record<string, ColumnKind>): string {
  if (ast.kind === 'leaf') return leafToString(ast, columns)
  return `${ast.kind}(${ast.items.map((i) => toPostgrest(i, columns)).join(',')})`
}

/**
 * Converte o filtro antigo numa expressão para `query.or(...)` do supabase-js.
 * Retorna null para filtro vazio.
 */
export function pbFilterToOr(
  filter: string | undefined,
  columns: Record<string, ColumnKind>,
): string | null {
  if (!filter || !filter.trim()) return null
  const ast = parse(filter)
  if (!ast) return null
  // `.or(x)` com um único item equivale a aplicar x.
  return ast.kind === 'or'
    ? ast.items.map((i) => toPostgrest(i, columns)).join(',')
    : toPostgrest(ast, columns)
}
