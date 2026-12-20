import React, { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Upload, FileSpreadsheet, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react'
import type { SalesTableSourceType, SalesUnitItem } from '@/types/market'
import {
  parseCsvText,
  parseXlsxFile,
  guessColumnMapping,
  convertRowsToUnits,
  type RawParsedSheet,
  type ColumnMapping,
} from '@/services/salesTableImportService'
import { toast } from '@/hooks/use-toast'
import { formatCurrency } from '@/lib/formatters'
import { DEVELOPMENT_CATEGORY_COLORS } from '@/lib/developmentCategoryColors'
import { CategoryDot, CategoryBadge } from '@/components/market/CategoryColorBadge'
import { AI_SALES_TABLE_EXTENSIONS, readSalesTableWithAi } from '@/services/salesTableAiService'
import { MCMV_FAIXA_PELO_PRECO } from '@/lib/faixas'

interface SalesTableImportModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImportComplete: (
    units: SalesUnitItem[],
    fileName: string,
    sourceType: SalesTableSourceType,
    referenceDate?: string,
    sourceFile?: File,
  ) => void
  categories: string[]
}

export function SalesTableImportModal({
  open,
  onOpenChange,
  onImportComplete,
  categories,
}: SalesTableImportModalProps) {
  const [step, setStep] = useState<'upload' | 'mapping' | 'preview'>('upload')
  const [fileName, setFileName] = useState('')
  const [sourceType, setSourceType] = useState<SalesTableSourceType>('import_csv')
  // Leitura por IA (PDF/print): data da tabela e aviso devolvidos pela IA
  const [aiReferenceDate, setAiReferenceDate] = useState('')
  const [aiNote, setAiNote] = useState('')
  // Arquivo escolhido: guardado como original da tabela ao salvar a versão
  const [pickedFile, setPickedFile] = useState<File | null>(null)
  const [parsedSheet, setParsedSheet] = useState<RawParsedSheet | null>(null)
  const [mapping, setMapping] = useState<ColumnMapping>({
    category: -1,
    typology: -1,
    private_area: -1,
    table_price: -1,
    promotional_price: -1,
    sold_price: -1,
    unit_identifier: -1,
    status: -1,
  })
  const [defaultCategory, setDefaultCategory] = useState<string>(
    categories[0] || Object.keys(DEVELOPMENT_CATEGORY_COLORS)[0],
  )
  const [previewUnits, setPreviewUnits] = useState<SalesUnitItem[]>([])
  const [loading, setLoading] = useState(false)

  const handleReset = () => {
    setStep('upload')
    setFileName('')
    setParsedSheet(null)
    setPreviewUnits([])
    setMapping({
      category: -1,
      typology: -1,
      private_area: -1,
      table_price: -1,
      promotional_price: -1,
      sold_price: -1,
      unit_identifier: -1,
      status: -1,
    })
  }

  const handleFileUpload = async (file: File) => {
    setLoading(true)
    setFileName(file.name)
    setPickedFile(file)
    setAiReferenceDate('')
    setAiNote('')
    const lower = file.name.toLowerCase()
    const isXlsx = lower.endsWith('.xlsx')
    const isAi = AI_SALES_TABLE_EXTENSIONS.test(lower)
    setSourceType(
      isAi ? (lower.endsWith('.pdf') ? 'import_pdf' : 'import_imagem') : isXlsx ? 'import_excel' : 'import_csv',
    )

    try {
      let sheet: RawParsedSheet
      if (isAi) {
        const ai = await readSalesTableWithAi(file)
        sheet = ai.sheet
        setAiReferenceDate(ai.referenceDate)
        setAiNote(ai.note)
      } else if (isXlsx) {
        sheet = await parseXlsxFile(file)
      } else {
        const text = await file.text()
        sheet = parseCsvText(text)
      }

      if (!sheet.headers.length || !sheet.rows.length) {
        throw new Error('O arquivo não contém cabeçalhos ou linhas de dados suficientes.')
      }

      setParsedSheet(sheet)
      const guessed = guessColumnMapping(sheet.headers)
      setMapping(guessed)
      setStep('mapping')
    } catch (err: unknown) {
      toast({
        title: 'Falha ao processar arquivo',
        description:
          err instanceof Error
            ? err.message
            : 'Verifique se o arquivo está no formato CSV ou XLSX válido.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  const handleProceedToPreview = () => {
    if (!parsedSheet) return
    const units = convertRowsToUnits(parsedSheet.rows, mapping, defaultCategory)
    if (units.length === 0) {
      toast({
        title: 'Nenhuma unidade identificada',
        description:
          'Verifique se as colunas de valor ou área privativa foram mapeadas corretamente.',
        variant: 'destructive',
      })
      return
    }
    setPreviewUnits(units)
    setStep('preview')
  }

  const handleConfirmImport = () => {
    onImportComplete(
      previewUnits,
      fileName,
      sourceType,
      aiReferenceDate || undefined,
      pickedFile || undefined,
    )
    onOpenChange(false)
    handleReset()
    toast({
      title: 'Importação concluída',
      description: `${previewUnits.length} unidades importadas para a tabela de vendas.`,
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => {
        if (!val) handleReset()
        onOpenChange(val)
      }}
    >
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-indigo-600" />
            Importar Tabela de Vendas (Excel, CSV, PDF ou print)
          </DialogTitle>
        </DialogHeader>

        {/* Etapa 1: Upload */}
        {step === 'upload' && (
          <div className="py-6 space-y-4">
            <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-8 text-center hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
              <Upload className="w-12 h-12 text-slate-400 mx-auto mb-3" />
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Selecione a tabela de vendas
              </h3>
              <p className="text-xs text-slate-500 mt-1 mb-4 max-w-sm mx-auto">
                Planilha Excel (<strong>.xlsx</strong>) ou <strong>.csv</strong>, ou a tabela em{' '}
                <strong>PDF</strong> ou <strong>print/foto</strong> (PNG, JPG): nesse caso a IA lê
                a tabela e você confere tudo na prévia antes de salvar.
              </p>
              <label>
                <input
                  type="file"
                  accept=".csv,.xlsx,.pdf,.png,.jpg,.jpeg,.webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) handleFileUpload(file)
                  }}
                  disabled={loading}
                />
                <Button
                  type="button"
                  variant="default"
                  className="bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                  asChild
                >
                  <span>
                    {loading
                      ? AI_SALES_TABLE_EXTENSIONS.test(fileName)
                        ? 'A IA está lendo a tabela… (até 1 minuto)'
                        : 'Lendo arquivo...'
                      : 'Escolher Arquivo do Computador'}
                  </span>
                </Button>
              </label>
            </div>

            <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <strong>Dica:</strong> A primeira linha deve conter os cabeçalhos das colunas (ex.:{' '}
                <em>Unidade, Categoria, Tipologia, Área Privativa, Preço Tabela, Preço Vendido</em>
                ).
              </div>
            </div>
          </div>
        )}

        {/* Etapa 2: Mapeamento de Colunas */}
        {step === 'mapping' && parsedSheet && (
          <div className="py-2 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Arquivo: <strong>{fileName}</strong> ({parsedSheet.rows.length} linhas detectadas)
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setStep('upload')}
                className="h-7 text-xs"
              >
                Trocar Arquivo
              </Button>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">
                Categoria padrão caso a linha não tenha categoria definida:
              </Label>
              <Select value={defaultCategory} onValueChange={setDefaultCategory}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={MCMV_FAIXA_PELO_PRECO} className="text-xs">
                    {MCMV_FAIXA_PELO_PRECO}
                  </SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c} value={c} className="text-xs">
                      <span className="flex items-center gap-2">
                        <CategoryDot category={c} />
                        {c}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-slate-500">
                &quot;{MCMV_FAIXA_PELO_PRECO}&quot; deixa a faixa ser estimada pelo preço e pelos
                tetos MCMV do município no Ticket Médio por Faixa.
              </p>
            </div>

            {(aiReferenceDate || aiNote) && (
              <div className="p-2.5 rounded-lg border border-indigo-200 bg-indigo-50 text-xs text-indigo-900 space-y-0.5">
                <p className="font-semibold">Tabela lida pela IA: confira as linhas na prévia.</p>
                {aiReferenceDate && <p>Data da tabela encontrada: {aiReferenceDate.split('-').reverse().join('/')}</p>}
                {aiNote && <p>Aviso da leitura: {aiNote}</p>}
              </div>
            )}

            <p className="text-xs text-slate-600 dark:text-slate-400">
              Associe as colunas da sua planilha aos campos da tabela de vendas:
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-900/60 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
              {/* Unidade / Identificador */}
              <div className="space-y-1">
                <Label className="text-xs">Identificador da Unidade (ex.: Torre/Apto)</Label>
                <Select
                  value={mapping.unit_identifier >= 0 ? String(mapping.unit_identifier) : 'none'}
                  onValueChange={(val) =>
                    setMapping({
                      ...mapping,
                      unit_identifier: val === 'none' ? -1 : parseInt(val, 10),
                    })
                  }
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Selecione a coluna" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">-- Não mapear (gerar automático) --</SelectItem>
                    {parsedSheet.headers.map((h, i) => (
                      <SelectItem key={i} value={String(i)} className="text-xs">
                        Coluna {i + 1}: {h || `(Sem nome ${i + 1})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Andar (vazio repete o andar de cima)</Label>
                <Select
                  value={(mapping.floor ?? -1) >= 0 ? String(mapping.floor) : 'none'}
                  onValueChange={(val) =>
                    setMapping({ ...mapping, floor: val === 'none' ? -1 : parseInt(val, 10) })
                  }
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Selecione a coluna" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">-- Sem coluna de andar --</SelectItem>
                    {parsedSheet.headers.map((h, i) => (
                      <SelectItem key={i} value={String(i)} className="text-xs">
                        Coluna {i + 1}: {h || `(Sem nome ${i + 1})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Final (ex.: "1 e 8" vira 2 unidades)</Label>
                <Select
                  value={(mapping.final ?? -1) >= 0 ? String(mapping.final) : 'none'}
                  onValueChange={(val) =>
                    setMapping({ ...mapping, final: val === 'none' ? -1 : parseInt(val, 10) })
                  }
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Selecione a coluna" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">-- Sem coluna de final --</SelectItem>
                    {parsedSheet.headers.map((h, i) => (
                      <SelectItem key={i} value={String(i)} className="text-xs">
                        Coluna {i + 1}: {h || `(Sem nome ${i + 1})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Categoria do Produto */}
              <div className="space-y-1">
                <Label className="text-xs">Categoria do Produto</Label>
                <Select
                  value={mapping.category >= 0 ? String(mapping.category) : 'none'}
                  onValueChange={(val) =>
                    setMapping({ ...mapping, category: val === 'none' ? -1 : parseInt(val, 10) })
                  }
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Selecione a coluna" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">
                      -- Usar categoria padrão ({defaultCategory}) --
                    </SelectItem>
                    {parsedSheet.headers.map((h, i) => (
                      <SelectItem key={i} value={String(i)} className="text-xs">
                        Coluna {i + 1}: {h || `(Sem nome ${i + 1})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Tipologia */}
              <div className="space-y-1">
                <Label className="text-xs">Tipologia (ex: 2 dorms / 1 vaga)</Label>
                <Select
                  value={mapping.typology >= 0 ? String(mapping.typology) : 'none'}
                  onValueChange={(val) =>
                    setMapping({ ...mapping, typology: val === 'none' ? -1 : parseInt(val, 10) })
                  }
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Selecione a coluna" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">-- Não mapear --</SelectItem>
                    {parsedSheet.headers.map((h, i) => (
                      <SelectItem key={i} value={String(i)} className="text-xs">
                        Coluna {i + 1}: {h || `(Sem nome ${i + 1})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Área Privativa m² */}
              <div className="space-y-1">
                <Label className="text-xs">Área Privativa (m²)</Label>
                <Select
                  value={mapping.private_area >= 0 ? String(mapping.private_area) : 'none'}
                  onValueChange={(val) =>
                    setMapping({
                      ...mapping,
                      private_area: val === 'none' ? -1 : parseInt(val, 10),
                    })
                  }
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Selecione a coluna" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">-- Não mapear --</SelectItem>
                    {parsedSheet.headers.map((h, i) => (
                      <SelectItem key={i} value={String(i)} className="text-xs">
                        Coluna {i + 1}: {h || `(Sem nome ${i + 1})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Preço de Tabela */}
              <div className="space-y-1">
                <Label className="text-xs">Preço de Tabela, cheio (R$) · usado no ticket</Label>
                <Select
                  value={mapping.table_price >= 0 ? String(mapping.table_price) : 'none'}
                  onValueChange={(val) =>
                    setMapping({ ...mapping, table_price: val === 'none' ? -1 : parseInt(val, 10) })
                  }
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Selecione a coluna" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">-- Não mapear --</SelectItem>
                    {parsedSheet.headers.map((h, i) => (
                      <SelectItem key={i} value={String(i)} className="text-xs">
                        Coluna {i + 1}: {h || `(Sem nome ${i + 1})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Preço Promocional */}
              <div className="space-y-1">
                <Label className="text-xs">Preço com Desconto (R$) · só referência</Label>
                <Select
                  value={
                    mapping.promotional_price >= 0 ? String(mapping.promotional_price) : 'none'
                  }
                  onValueChange={(val) =>
                    setMapping({
                      ...mapping,
                      promotional_price: val === 'none' ? -1 : parseInt(val, 10),
                    })
                  }
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Selecione a coluna" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">-- Não mapear --</SelectItem>
                    {parsedSheet.headers.map((h, i) => (
                      <SelectItem key={i} value={String(i)} className="text-xs">
                        Coluna {i + 1}: {h || `(Sem nome ${i + 1})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Preço Vendido */}
              <div className="space-y-1">
                <Label className="text-xs">Preço Vendido (R$)</Label>
                <Select
                  value={mapping.sold_price >= 0 ? String(mapping.sold_price) : 'none'}
                  onValueChange={(val) =>
                    setMapping({ ...mapping, sold_price: val === 'none' ? -1 : parseInt(val, 10) })
                  }
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Selecione a coluna" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">-- Não mapear --</SelectItem>
                    {parsedSheet.headers.map((h, i) => (
                      <SelectItem key={i} value={String(i)} className="text-xs">
                        Coluna {i + 1}: {h || `(Sem nome ${i + 1})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Status */}
              <div className="space-y-1">
                <Label className="text-xs">Status da Unidade</Label>
                <Select
                  value={mapping.status >= 0 ? String(mapping.status) : 'none'}
                  onValueChange={(val) =>
                    setMapping({ ...mapping, status: val === 'none' ? -1 : parseInt(val, 10) })
                  }
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Selecione a coluna" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">-- Padrão: Disponível --</SelectItem>
                    {parsedSheet.headers.map((h, i) => (
                      <SelectItem key={i} value={String(i)} className="text-xs">
                        Coluna {i + 1}: {h || `(Sem nome ${i + 1})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setStep('upload')}>
                Voltar
              </Button>
              <Button
                type="button"
                onClick={handleProceedToPreview}
                className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5"
              >
                <span>Avançar para Pré-visualização</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </DialogFooter>
          </div>
        )}

        {/* Etapa 3: Prévia antes de confirmar */}
        {step === 'preview' && (
          <div className="py-2 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Prévia: {previewUnits.length} unidades identificadas prontas para importar
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setStep('mapping')}
                className="h-7 text-xs"
              >
                Ajustar Mapeamento
              </Button>
            </div>

            {/* Tabela de prévia (primeiras 10 linhas) */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto max-h-72">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold sticky top-0">
                  <tr>
                    <th className="p-2 border-b">Unidade</th>
                    <th className="p-2 border-b">Categoria</th>
                    <th className="p-2 border-b">Tipologia</th>
                    <th className="p-2 border-b text-right">Área (m²)</th>
                    <th className="p-2 border-b text-right">Preço Tabela</th>
                    <th className="p-2 border-b text-right">Promocional</th>
                    <th className="p-2 border-b text-right">Vendido</th>
                    <th className="p-2 border-b">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {previewUnits.slice(0, 15).map((u, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="p-2 font-medium">{u.unit_identifier}</td>
                      <td className="p-2">
                        <CategoryBadge category={u.category} className="text-[10px]" />
                      </td>
                      <td className="p-2 text-slate-600 dark:text-slate-400">{u.typology}</td>
                      <td className="p-2 text-right">
                        {u.private_area ? `${u.private_area} m²` : '-'}
                      </td>
                      <td className="p-2 text-right font-medium text-slate-900 dark:text-slate-100">
                        {u.table_price ? formatCurrency(u.table_price) : '-'}
                      </td>
                      <td className="p-2 text-right text-amber-600 dark:text-amber-400">
                        {u.promotional_price ? formatCurrency(u.promotional_price) : '-'}
                      </td>
                      <td className="p-2 text-right text-emerald-600 dark:text-emerald-400 font-medium">
                        {u.sold_price ? formatCurrency(u.sold_price) : '-'}
                      </td>
                      <td className="p-2">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            u.status === 'vendida'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : u.status === 'reservada'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                          }`}
                        >
                          {u.status || 'disponível'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {previewUnits.length > 15 && (
              <p className="text-[11px] text-slate-500 text-center">
                Exibindo as primeiras 15 de um total de {previewUnits.length} unidades.
              </p>
            )}

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setStep('mapping')}>
                Voltar
              </Button>
              <Button
                type="button"
                onClick={handleConfirmImport}
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                Confirmar Importação de {previewUnits.length} Unidades
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
