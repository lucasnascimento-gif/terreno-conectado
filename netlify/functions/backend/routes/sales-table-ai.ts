// Leitura de tabela de vendas em PDF ou print (foto) pela IA do Claude.
// O app envia o arquivo para ai-temp/<usuário>/ no Storage; aqui ele é lido,
// a IA devolve as linhas da tabela e o arquivo temporário é apagado.
// Nada é gravado: o app mostra a prévia para conferência antes de salvar.
import { PbRecord, env, type RouteRegistrar } from '../compat'
import { DEFAULT_MODEL, callClaude, guard } from './ai-land'

const MAX_BYTES = 10 * 1024 * 1024

const PROMPT = [
  'Este arquivo é uma tabela de vendas de um empreendimento imobiliário (incorporadora).',
  'Extraia TODAS as unidades/linhas da tabela, sem inventar nada e sem pular linhas.',
  '',
  'Responda SOMENTE com um JSON válido, sem texto antes ou depois, neste formato:',
  '{',
  '  "empreendimento": "nome do empreendimento, se aparecer, senão vazio",',
  '  "construtora": "incorporadora/construtora, se aparecer, senão vazio",',
  '  "cidade": "cidade, se aparecer, senão vazio",',
  '  "data_referencia": "AAAA-MM-DD da tabela, se aparecer, senão vazio",',
  '  "observacao": "aviso curto se algo ficou ilegível ou ambíguo, senão vazio",',
  '  "linhas": [',
  '    ["unidade", "bloco/torre", "tipologia", area_privativa, preco_tabela, "categoria", "status", preco_com_desconto]',
  '  ]',
  '}',
  '',
  'Regras de cada linha:',
  '- unidade: número/identificação (ex.: "104"); vazio se a tabela não lista unidades.',
  '- tipologia: ex.: "2 dorms", "2 dorms c/ suíte", "Studio"; vazio se não houver.',
  '- area_privativa: número em m² com ponto decimal (ex.: 45.32), ou null.',
  '- preco_tabela: preço CHEIO de tabela da unidade em reais (o "Valor total", "Valor Tabela"),',
  '  SEM desconto, número com ponto decimal, sem "R$" nem separador de milhar (ex.: 259900.00).',
  '  Se houver mais de um preço (à vista, tabela, financiado, com desconto), use o de tabela/total',
  '  cheio. Nunca use preço por m², parcela, entrada, desconto ou valor com desconto aqui.',
  '- categoria: se a tabela indicar a faixa do Minha Casa Minha Vida (da unidade ou do',
  '  empreendimento inteiro), escreva "MCMV Faixa N"; se indicar SBPE/médio/alto padrão,',
  '  escreva isso; senão vazio. Não deduza a faixa pelo preço.',
  '- status: "disponível", "vendida" ou "reservada" se a tabela indicar; senão vazio.',
  '- preco_com_desconto: o "valor com desconto" / "valor do imóvel" da unidade, se a tabela',
  '  tiver essa coluna, no mesmo formato do preco_tabela; senão null.',
  '- Se uma linha vale para mais de uma unidade (ex.: final "1 e 8"), gere uma linha por unidade.',
  '- Se a tabela agrupa por tipologia sem unidades (ex.: "2 dorms 45 m² a partir de',
  '  R$ 250 mil"), gere uma linha por tipologia com unidade vazia.',
].join('\n')

type Row = [string, string, string, number | null, number | null, string, string, number | null]

function toNumber(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string') {
    // Aceita "249900.00", "249.900,00", "249900", "R$ 249.900" e "45,32"
    let t = v.replace(/[^\d.,-]/g, '')
    if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '')
    const n = Number(t)
    return Number.isFinite(n) && n !== 0 ? n : null
  }
  return null
}

function parseJson(text: string): Record<string, unknown> | null {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start === -1 || end <= start) return null
  try {
    return JSON.parse(text.slice(start, end + 1))
  } catch {
    return null
  }
}

export function registerSalesTableAi(route: RouteRegistrar) {
  route('POST', '/backend/v1/market/sales-table/read', async (e) => {
    const denied = guard(e, 'importar tabelas de vendas')
    if (denied) return denied
    const auth = e.auth as PbRecord

    const body = e.requestInfo().body as Record<string, unknown>
    const name = String(body.name || 'arquivo')
    const size = Number(body.size || 0)
    const path = String(body.path || '')
    const prefix = `ai-temp/${auth.id}/`
    if (!path.startsWith(prefix)) return e.badRequestError('Arquivo não recebido para leitura.')

    const cleanup = () => e.app.removeFiles([path]).catch(() => {})
    if (!env('ANTHROPIC_API_KEY')) {
      await cleanup()
      return e.json(503, {
        error: 'Leitura por IA não configurada (falta a chave ANTHROPIC_API_KEY na Netlify).',
      })
    }
    if (size > MAX_BYTES) {
      await cleanup()
      return e.badRequestError('Arquivo muito grande para leitura (limite de 10 MB).')
    }

    const lower = name.toLowerCase()
    const isPdf = lower.endsWith('.pdf')
    const img = lower.match(/\.(png|jpe?g|gif|webp)$/)
    if (!isPdf && !img) {
      await cleanup()
      return e.badRequestError('Envie a tabela em PDF ou imagem (PNG, JPG, WEBP).')
    }

    try {
      const data = (await e.app.readFile(path)).toString('base64')
      const mediaType = isPdf ? 'application/pdf' : `image/${img![1] === 'jpg' ? 'jpeg' : img![1]}`
      const result = await callClaude({
        model: env('ANTHROPIC_MODEL') || DEFAULT_MODEL,
        max_tokens: 16000,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: isPdf ? 'document' : 'image',
                source: { type: 'base64', media_type: mediaType, data },
              },
              { type: 'text', text: PROMPT },
            ],
          },
        ],
      })
      if (!result.ok) {
        return e.json(502, {
          error:
            result.status === 413
              ? 'Arquivo muito grande para leitura (limite de 10 MB).'
              : 'A IA não conseguiu ler este arquivo. Tente de novo ou envie em Excel.',
        })
      }
      const parsed = parseJson(result.text)
      const rawRows = Array.isArray(parsed?.linhas) ? (parsed!.linhas as unknown[]) : []
      const rows: Row[] = []
      for (const r of rawRows) {
        if (!Array.isArray(r)) continue
        const row: Row = [
          String(r[0] ?? '').trim(),
          String(r[1] ?? '').trim(),
          String(r[2] ?? '').trim(),
          toNumber(r[3]),
          toNumber(r[4]),
          String(r[5] ?? '').trim(),
          String(r[6] ?? '').trim(),
          toNumber(r[7]),
        ]
        if (row[4] == null && !row[2] && !row[0]) continue
        rows.push(row)
      }
      if (!rows.length) {
        return e.json(422, {
          error: 'Nenhuma linha de tabela de vendas foi encontrada neste arquivo.',
        })
      }
      return e.json(200, {
        rows,
        development: String(parsed?.empreendimento || ''),
        builder: String(parsed?.construtora || ''),
        city: String(parsed?.cidade || ''),
        reference_date: /^\d{4}-\d{2}-\d{2}$/.test(String(parsed?.data_referencia || ''))
          ? String(parsed!.data_referencia)
          : '',
        note: String(parsed?.observacao || ''),
      })
    } catch (err) {
      console.warn('market/sales-table/read: falha:', err)
      return e.json(500, { error: 'Não foi possível ler este arquivo.' })
    } finally {
      await cleanup()
    }
  })
}
