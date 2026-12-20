// "Cadastrar com IA": conversa e leitura de documentos pela API do Claude.
// Variáveis: ANTHROPIC_API_KEY (obrigatória) e ANTHROPIC_MODEL (opcional).
// A gravação do terreno é feita pelo próprio app (mesmas regras do formulário).
import { PbRecord, env, type RequestEvent, type RouteRegistrar } from '../compat'

export const DEFAULT_MODEL = 'claude-haiku-5-5'
const STAFF_WRITERS = ['admin', 'gestor', 'colaborador']

const SYSTEM_PROMPT = [
  'Você é o assistente de cadastro de terrenos do CRM da imobiliária Terreno Conectado.',
  'Converse naturalmente com o usuário (em português do Brasil), entenda dados de um',
  'terreno informados em qualquer ordem, em várias mensagens e em documentos anexados.',
  '',
  'REGRAS (obrigatórias):',
  '- A cada turno, atualize o rascunho do terreno conforme a conversa evolui.',
  '- NÃO sobrescreva uma informação anterior sem motivo claro na nova mensagem.',
  '- NÃO INVENTE informações: campo não informado ou não evidenciado fica AUSENTE.',
  '- Não preencha informações técnicas (zoneamento, coeficientes, restrições) sem evidência.',
  '- Informação ESTIMADA ("aproximadamente", "uns", "cerca de") deve ser apontada como aprox.;',
  '  para o preço, use price_is_estimated=true.',
  '- NÃO confunda preço com área nem com outro campo: "pede R$ 4 milhões" vai para price.',
  '- O texto de documentos chega precedido de [DOCUMENTO anexado: nome]. Extraia apenas o',
  '  que estiver legível: matrícula → endereço, município, área e número da matrícula;',
  '  levantamento topográfico → área e características; planta/croqui → só o legível.',
  '  Se documentos divergirem, informe a divergência.',
  '',
  'FORMATO DA RESPOSTA (sempre):',
  '1. De 1 a 4 frases confirmando o que identificou (estimados marcados como "aprox."),',
  '   apontando o que ainda falta (no mínimo: identificação, cidade e UF) e perguntando o',
  '   que falta. O usuário grava o cadastro pelo botão de confirmação da tela.',
  '2. Em seguida, UM bloco ```json com o rascunho COMPLETO e atualizado (todos os campos',
  '   já conhecidos, não só os novos), usando apenas estes campos:',
  '   name, city, state (UF), address, address_number, complement, neighborhood, zip_code,',
  '   registry_numbers (separadas por vírgula), internal_id, responsible_name,',
  '   total_area e usable_area (m², só número: 35.000 m² → "35000"), lots_count,',
  '   terrain_shape, topography, documentation_status, area_features,',
  '   price (reais, só número: 4 milhões → "4000000"), price_is_estimated (boolean),',
  '   price_note, owner_name, owner_document_id, owner_share, contact_source,',
  '   source_notes, general_notes,',
  '   e _sources: objeto { campo: ["user"] ou ["documento"] } indicando a origem.',
  '   Valores de texto como string. Omita campos desconhecidos.',
].join('\n')

type ClaudeContent =
  | string
  | Array<
      | { type: 'text'; text: string }
      | { type: 'document' | 'image'; source: { type: 'base64'; media_type: string; data: string } }
    >

export async function callClaude(
  body: Record<string, unknown>,
): Promise<{ ok: true; text: string } | { ok: false; status: number }> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': env('ANTHROPIC_API_KEY'),
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(55_000),
  })
  if (!res.ok) {
    console.warn('API do Claude respondeu', res.status, (await res.text()).slice(0, 500))
    return { ok: false, status: res.status }
  }
  const json = (await res.json()) as { content?: Array<{ type: string; text?: string }> }
  const text = (json.content || [])
    .filter((b) => b.type === 'text')
    .map((b) => b.text || '')
    .join('')
  return { ok: true, text }
}

export function guard(e: RequestEvent, what: string) {
  const role = e.auth?.getString('role') || ''
  if (STAFF_WRITERS.indexOf(role) === -1) {
    return e.json(403, { error: `Somente a equipe interna pode ${what}.` })
  }
  return null
}

function classify(item: { content: string; doc_type: string; category: string }, isImage: boolean) {
  const txt = item.content.toLowerCase()
  if (
    txt.includes('matrícula') ||
    txt.includes('matricula') ||
    txt.includes('registro de imóveis')
  ) {
    item.doc_type = 'Matrícula imobiliária'
    item.category = 'Matrícula'
  } else if (txt.includes('escritura')) {
    item.doc_type = 'Escritura'
    item.category = 'Escritura'
  } else if (
    txt.includes('levantamento') ||
    txt.includes('topográfic') ||
    txt.includes('topografic') ||
    txt.includes('memorial descritivo')
  ) {
    item.doc_type = 'Levantamento topográfico'
    item.category = 'Levantamento Topográfico'
  } else if (txt.includes('proposta')) {
    item.doc_type = 'Proposta comercial'
    item.category = 'Propostas'
  } else if (txt.includes('cpf') && (txt.includes('identidade') || txt.includes('rg '))) {
    item.doc_type = 'Documento de identificação'
    item.category = 'Documentos do Proprietário'
  } else if (!isImage) {
    item.doc_type = 'Documento'
  }
}

export function registerAiLand(route: RouteRegistrar) {
  route('POST', '/backend/v1/ai-land/chat', async (e) => {
    const denied = guard(e, 'cadastrar terrenos')
    if (denied) return denied
    const auth = e.auth as PbRecord

    const body = e.requestInfo().body as Record<string, unknown>
    const message = String(body.message || '').trim()
    if (!message) return e.badRequestError('message é obrigatório')
    const docTexts = Array.isArray(body.doc_texts)
      ? (body.doc_texts as Record<string, unknown>[])
      : []

    let full = message
    for (const d of docTexts) {
      const label = String(d.name || 'documento') + (d.analyzed ? '' : ' (não processável)')
      full +=
        `\n\n[DOCUMENTO anexado: ${label}]\n` + String(d.content || d.error || '').slice(0, 30000)
    }

    if (!env('ANTHROPIC_API_KEY')) {
      return e.json(503, { error: 'Assistente de IA não configurado (ANTHROPIC_API_KEY).' })
    }

    // Conversa persistida por usuário (ai_land_conversations)
    const convIdIn = String(body.conversation_id || e.query.get('conversation_id') || '').trim()
    let conv: PbRecord | null = null
    if (convIdIn) {
      try {
        conv = await e.app.findRecordById('ai_land_conversations', convIdIn)
        if (conv.getString('user_id') !== auth.id) conv = null
      } catch {
        conv = null
      }
    }
    if (!conv) {
      conv = new PbRecord('ai_land_conversations')
      conv.set('user_id', auth.id)
      conv.set('messages', [])
    }
    const stored = conv.get('messages')
    let history: Array<{ role: string; content: ClaudeContent }> = Array.isArray(stored)
      ? (stored as Array<{ role: string; content: ClaudeContent }>)
      : []
    history.push({ role: 'user', content: full })

    let trimmed = history.slice(-40)
    while (trimmed.length && trimmed[0].role !== 'user') trimmed = trimmed.slice(1)

    const result = await callClaude({
      model: env('ANTHROPIC_MODEL') || DEFAULT_MODEL,
      max_tokens: 2048,
      system: SYSTEM_PROMPT,
      messages: trimmed,
    }).catch((err) => {
      console.warn('ai-land/chat: falha na chamada à IA:', err)
      return { ok: false as const, status: 502 }
    })
    if (!result.ok) return e.json(502, { error: 'Assistente de IA temporariamente indisponível.' })

    history.push({ role: 'assistant', content: result.text })
    history = history.slice(-60)
    conv.set('messages', history)
    await e.app.save(conv)

    return e.json(200, { content: result.text, conversation_id: conv.id })
  })

  // Lê os arquivos que o app enviou para a pasta temporária ai-temp/<usuário>/ do
  // Storage. PDFs e imagens são transcritos pela IA; os arquivos temporários são
  // apagados ao final. Nada é gravado no cadastro aqui.
  route('POST', '/backend/v1/ai-land/analyze-docs', async (e) => {
    const denied = guard(e, 'anexar documentos')
    if (denied) return denied
    const auth = e.auth as PbRecord

    const body = e.requestInfo().body as Record<string, unknown>
    const files = Array.isArray(body.files) ? (body.files as Record<string, unknown>[]) : []
    if (files.length === 0) return e.badRequestError('Nenhum arquivo enviado.')
    if (files.length > 8) return e.badRequestError('Envie no máximo 8 arquivos por vez.')

    const hasKey = !!env('ANTHROPIC_API_KEY')
    const model = env('ANTHROPIC_MODEL') || DEFAULT_MODEL
    const prefix = `ai-temp/${auth.id}/`
    const toRemove: string[] = []

    // Arquivos analisados em paralelo (limite de tempo da função)
    const out = await Promise.all(
      files.map(async (f) => {
        const name = String(f.name || 'arquivo')
        const size = Number(f.size || 0)
        const path = String(f.path || '')
        if (path.startsWith(prefix)) toRemove.push(path)
        const lower = name.toLowerCase()
        const item = {
          name,
          size,
          analyzed: false,
          content: '',
          error: '',
          doc_type: '',
          category: 'Outros Arquivos',
        }
        const isPdf = lower.endsWith('.pdf')
        const imgMatch = lower.match(/\.(png|jpe?g|gif|webp)$/)
        const isImage = !!imgMatch

        if (!isPdf && !isImage) {
          if (/\.(kml|kmz|dwg|dxf|shp|zip)$/.test(lower)) {
            item.doc_type = 'Arquivo de Mapeamento'
            item.category = 'Levantamento Topográfico'
            item.error = 'Arquivo armazenado sem análise de conteúdo (formato não textual).'
          } else if (/\.(docx?|xlsx?|pptx?)$/.test(lower)) {
            item.doc_type = 'Documento'
            item.error = 'Formato do Office não é lido pela IA: envie em PDF para extrair os dados.'
          } else {
            item.doc_type = 'Arquivo'
            item.error = 'Arquivo armazenado sem análise de conteúdo.'
          }
          return item
        }
        if (isImage) {
          item.doc_type = 'Imagem/Foto'
          item.category = /foto|img|photo/.test(lower) ? 'Fotos do Terreno' : 'Outros Arquivos'
        }
        if (!hasKey) {
          item.error = 'Leitura por IA não configurada (ANTHROPIC_API_KEY).'
          return item
        }
        if (!path.startsWith(prefix)) {
          item.error = 'Arquivo não recebido para análise.'
          return item
        }
        if (size > 10 * 1024 * 1024) {
          item.error = 'Arquivo muito grande para análise (limite de 10 MB).'
          return item
        }

        try {
          const data = (await e.app.readFile(path)).toString('base64')
          const ext = imgMatch ? imgMatch[1] : 'pdf'
          const mediaType = isPdf ? 'application/pdf' : `image/${ext === 'jpg' ? 'jpeg' : ext}`
          const result = await callClaude({
            model,
            max_tokens: 8000,
            messages: [
              {
                role: 'user',
                content: [
                  {
                    type: isPdf ? 'document' : 'image',
                    source: { type: 'base64', media_type: mediaType, data },
                  },
                  {
                    type: 'text',
                    text:
                      'Transcreva em Markdown todo o texto legível deste arquivo, sem comentários e sem inventar nada. ' +
                      'Se for uma imagem sem texto relevante, descreva objetivamente o que aparece em até 5 frases.',
                  },
                ],
              },
            ],
          })
          if (!result.ok) {
            item.error =
              result.status === 413
                ? 'Arquivo muito grande para análise (limite de 10 MB).'
                : 'Não foi possível processar este arquivo.'
            return item
          }
          item.analyzed = true
          item.content = result.text.slice(0, 30000)
          if (result.text.length > 30000)
            item.error = 'Documento longo: conteúdo truncado na análise.'
          classify(item, isImage)
        } catch (err) {
          console.warn('ai-land/analyze-docs: falha:', err)
          item.error = 'Não foi possível processar este arquivo.'
        }
        return item
      }),
    )

    await e.app.removeFiles(toRemove).catch(() => {})
    return e.json(200, { items: out })
  })
}
