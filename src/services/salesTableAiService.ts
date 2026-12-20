// Leitura de tabela de vendas em PDF ou print/foto pela IA (servidor).
// O arquivo sobe para a pasta temporária do usuário (ai-temp/<id>/) e o
// servidor devolve as linhas, que entram na mesma prévia da importação de Excel.
import pb, { sanitizeFileName } from '@/lib/db'
import { supabase } from '@/lib/supabase'
import { STORAGE_BUCKET } from '@/lib/schema'
import type { RawParsedSheet } from '@/services/salesTableImportService'

export const AI_SALES_TABLE_EXTENSIONS = /\.(pdf|png|jpe?g|webp|gif)$/i
const MAX_BYTES = 10 * 1024 * 1024

export interface AiSalesTableResult {
  sheet: RawParsedSheet
  development: string
  builder: string
  city: string
  referenceDate: string
  note: string
}

/** Cabeçalhos reconhecidos pelo mapeamento automático de colunas */
const HEADERS = [
  'Unidade',
  'Bloco/Torre',
  'Tipologia',
  'Área Privativa (m²)',
  'Preço Tabela',
  'Categoria',
  'Status',
  'Valor com desconto',
]

function fmt(n: number | null, decimals: number): string {
  if (n == null || !Number.isFinite(n)) return ''
  return n.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: false,
  })
}

export async function readSalesTableWithAi(file: File): Promise<AiSalesTableResult> {
  if (!AI_SALES_TABLE_EXTENSIONS.test(file.name)) {
    throw new Error('Envie a tabela em PDF ou imagem (PNG, JPG, WEBP).')
  }
  if (file.size > MAX_BYTES) throw new Error('Arquivo muito grande (limite de 10 MB).')

  const { data: sessionData } = await supabase.auth.getSession()
  const uid = sessionData.session?.user.id
  if (!uid) throw new Error('Sessão expirada. Entre novamente.')

  const path = `ai-temp/${uid}/${Date.now()}-tabela-${sanitizeFileName(file.name)}`
  const { error: upErr } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type || undefined })
  if (upErr) throw new Error('Não foi possível enviar o arquivo para leitura.')

  let res: {
    rows: [string, string, string, number | null, number | null, string, string, (number | null)?][]
    development: string
    builder: string
    city: string
    reference_date: string
    note: string
  }
  try {
    res = await pb.send('/backend/v1/market/sales-table/read', {
      method: 'POST',
      body: JSON.stringify({ name: file.name, size: file.size, path }),
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (err) {
    const body = (err as { response?: { error?: string }; data?: { error?: string } }) || {}
    throw new Error(
      body.response?.error || body.data?.error || 'A IA não conseguiu ler este arquivo.',
    )
  }

  const rows = (res.rows || []).map((r) => [
    r[0] || '',
    r[1] || '',
    r[2] || '',
    fmt(r[3], 2),
    fmt(r[4], 2),
    r[5] || '',
    r[6] || '',
    fmt(r[7] ?? null, 2),
  ])
  return {
    sheet: { headers: HEADERS, rows },
    development: res.development || '',
    builder: res.builder || '',
    city: res.city || '',
    referenceDate: res.reference_date || '',
    note: res.note || '',
  }
}
