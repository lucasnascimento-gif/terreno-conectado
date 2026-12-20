import React, { useState, useRef, useEffect, useMemo } from 'react'
import {
  Upload,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ArrowRight,
  RefreshCw,
  Building2,
  Mail,
  User,
  Phone,
  FileText,
  AlertCircle,
  Layers,
  Globe,
  MapPin,
  Package,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { useToast } from '@/hooks/use-toast'
import { parseSpreadsheetFile } from '@/services/salesTableImportService'
import {
  type PartnerColumnMapping,
  type PartnerFilePreview,
  type PartnerCompanyGroup,
  detectPartnerHeaderRow,
  guessPartnerColumnMapping,
  buildPartnerPreview,
  normalizeProductValue,
  normalizeOperatingRegions,
  normalizePhone,
  buildPartnerNotes,
} from '@/services/partnerImportParser'
import { usersAdminService, type PartnerImportResult } from '@/services/usersService'
import { partnersService } from '@/services/crmService'
import type { PartnerRecord } from '@/types/crm'

interface PartnerImportModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: (result: PartnerImportResult) => void
}

export function PartnerImportModal({ isOpen, onClose, onSuccess }: PartnerImportModalProps) {
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [file, setFile] = useState<File | null>(null)
  const [loadingFile, setLoadingFile] = useState(false)
  const [rawGrid, setRawGrid] = useState<string[][]>([])
  const [headerRowIdx, setHeaderRowIdx] = useState(0)
  const [mapping, setMapping] = useState<PartnerColumnMapping>({
    company: -1,
    representative: -1,
    phone: -1,
    email: -1,
    site: -1,
    regions: -1,
    segment: -1,
    product: -1,
    product2: -1,
    product3: -1,
    creci: -1,
  })

  const [existingDbPartners, setExistingDbPartners] = useState<PartnerRecord[]>([])
  const [editableCompanies, setEditableCompanies] = useState<PartnerCompanyGroup[]>([])
  const [importing, setImporting] = useState(false)
  const [importSummary, setImportSummary] = useState<{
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
    }>
  } | null>(null)

  // Carregar parceiros já existentes no banco quando abrir o modal
  useEffect(() => {
    if (isOpen) {
      partnersService
        .list()
        .then(setExistingDbPartners)
        .catch(() => {})
      setImportSummary(null)
    }
  }, [isOpen])

  const handleReset = () => {
    setFile(null)
    setRawGrid([])
    setHeaderRowIdx(0)
    setMapping({
      company: -1,
      representative: -1,
      phone: -1,
      email: -1,
      site: -1,
      regions: -1,
      segment: -1,
      product: -1,
      product2: -1,
      product3: -1,
      creci: -1,
    })
    setEditableCompanies([])
    setImportSummary(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleClose = () => {
    handleReset()
    onClose()
  }

  const handleFileChange = async (selectedFile: File) => {
    if (!selectedFile) return
    const isCsv = /\.csv$/i.test(selectedFile.name)
    const isXlsx = /\.xlsx$/i.test(selectedFile.name)
    if (!isCsv && !isXlsx) {
      toast({
        variant: 'destructive',
        title: 'Formato não suportado',
        description: 'Envie um arquivo no formato Excel (.xlsx) ou CSV.',
      })
      return
    }

    setFile(selectedFile)
    setLoadingFile(true)
    try {
      const parsed = await parseSpreadsheetFile(selectedFile)
      if (parsed.rows.length === 0) {
        throw new Error('A planilha está vazia ou não pôde ser lida.')
      }
      setRawGrid(parsed.rows)

      const detectedHeader = detectPartnerHeaderRow(parsed.rows)
      setHeaderRowIdx(detectedHeader)

      const headerLine = parsed.rows[detectedHeader] || []
      const guessed = guessPartnerColumnMapping(headerLine)
      setMapping(guessed)

      const preview = buildPartnerPreview(parsed.rows, detectedHeader, guessed, existingDbPartners)
      setEditableCompanies(preview.companies)

      toast({
        title: 'Planilha processada',
        description: `Cabeçalho na linha ${detectedHeader + 1}. ${preview.companies.length} empresas identificadas agrupando ${preview.totalFileRows} linhas.`,
      })
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Erro ao processar arquivo',
        description: err instanceof Error ? err.message : 'Falha ao ler planilha.',
      })
      handleReset()
    } finally {
      setLoadingFile(false)
    }
  }

  // Recalcular quando mapeamento ou headerRowIdx mudar
  const previewData: PartnerFilePreview | null = useMemo(() => {
    if (rawGrid.length === 0) return null
    return buildPartnerPreview(rawGrid, headerRowIdx, mapping, existingDbPartners)
  }, [rawGrid, headerRowIdx, mapping, existingDbPartners])

  // Manter editableCompanies sincronizado ao recalcular mapeamento
  useEffect(() => {
    if (previewData) {
      setEditableCompanies(previewData.companies)
    }
  }, [previewData])

  const handleUpdateCompanyCell = (
    index: number,
    field: keyof PartnerCompanyGroup,
    value: string,
  ) => {
    setEditableCompanies((prev) => {
      const copy = [...prev]
      const target = { ...copy[index] }

      if (field === 'company') {
        target.company = value
        if (!value.trim()) {
          target.action = 'discard'
          target.discardReason = 'Nome da empresa vazio'
        } else if (target.existingPartnerId) {
          target.action = 'update'
          target.discardReason = undefined
        } else {
          target.action = 'create'
          target.discardReason = undefined
        }
      } else if (field === 'phone') {
        const digits = normalizePhone(value)
        target.phone = digits
        target.whatsapp = digits
      } else if (field === 'email') {
        target.email = value.trim().toLowerCase()
      } else if (field === 'contact_name') {
        target.contact_name = value
      } else if (field === 'site') {
        target.site = value
        target.notes = buildPartnerNotes(value, target.otherRepresentatives, target.notes)
      } else if (field === 'notes') {
        target.notes = value
      }

      copy[index] = target
      return copy
    })
  }

  // Estatísticas calculadas
  const stats = useMemo(() => {
    let toCreate = 0
    let toUpdate = 0
    let toDiscard = 0

    editableCompanies.forEach((c) => {
      if (c.action === 'create') toCreate++
      else if (c.action === 'update') toUpdate++
      else toDiscard++
    })

    return {
      totalCompanies: editableCompanies.length,
      toCreate,
      toUpdate,
      toDiscard,
      discardedEmptyRows: previewData?.discardedEmptyRows || 0,
    }
  }, [editableCompanies, previewData])

  const handleConfirmImport = async () => {
    const validToProcess = editableCompanies.filter(
      (c) => c.action === 'create' || c.action === 'update',
    )

    if (validToProcess.length === 0) {
      toast({
        variant: 'destructive',
        title: 'Nenhuma empresa para importar',
        description: 'Todas as empresas da planilha estão marcadas para descarte.',
      })
      return
    }

    setImporting(true)
    try {
      const itemsToCreate = validToProcess
        .filter((c) => c.action === 'create')
        .map((c) => ({
          name: c.company.trim(),
          contact_name: c.contact_name.trim(),
          phone: c.phone,
          whatsapp: c.whatsapp,
          email: c.email,
          notes: c.notes,
          products: c.products,
          operating_regions: c.operating_regions,
          partner_type: 'Construtor / Construtora',
          is_active: true,
          has_login: false,
          default_permission: 'view',
        }))

      const itemsToUpdate = validToProcess
        .filter((c) => c.action === 'update' && c.existingPartnerId)
        .map((c) => ({
          id: c.existingPartnerId!,
          name: c.company.trim(),
          contact_name: c.contact_name.trim(),
          phone: c.phone,
          whatsapp: c.whatsapp,
          email: c.email,
          notes: c.notes,
          products: c.products,
          operating_regions: c.operating_regions,
        }))

      const res = await usersAdminService.batchImportPartners({
        items: itemsToCreate,
        updates: itemsToUpdate,
      })

      setImportSummary({
        total: res.total,
        created: res.created,
        updated: res.updated,
        skipped: res.skipped,
        errors: res.errors,
        details: res.details,
      })

      toast({
        title: 'Importação concluída',
        description: `${res.created} cadastrados, ${res.updated} atualizados, ${res.skipped + stats.toDiscard} descartados/pulados.`,
      })

      // Notificar callback externo
      onSuccess({
        success: true,
        total: res.total,
        created: res.created,
        skipped: res.skipped + res.updated,
        errors: res.errors,
        details: res.details.map((d, i) => ({
          row: i + 1,
          name: d.name,
          email: d.email,
          status: d.status === 'updated' ? 'skipped' : d.status,
          message: d.status === 'updated' ? 'Atualizado com sucesso' : d.message,
          partnerId: d.partnerId,
        })),
      })
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Falha na importação',
        description: err instanceof Error ? err.message : 'Erro ao importar construtoras.',
      })
    } finally {
      setImporting(false)
    }
  }

  const headerOptions = useMemo(() => {
    if (!previewData?.headers) return []
    return previewData.headers.map((h, i) => ({
      index: i,
      label: h ? `Col ${i + 1}: ${h}` : `Col ${i + 1} (vazia)`,
    }))
  }, [previewData?.headers])

  return (
    <Dialog open={isOpen} onOpenChange={(open) => (!open ? handleClose() : null)}>
      <DialogContent className="max-w-5xl w-[96vw] max-h-[92vh] flex flex-col p-0 overflow-hidden bg-[#E5E0D5] border-stone-300 text-stone-900">
        <DialogHeader className="p-5 pb-3 border-b border-stone-300/80 bg-[#D6CFC0]/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#B4552D]/15 text-[#B4552D] flex items-center justify-center border border-[#B4552D]/30 shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-stone-900">
                Importar Construtoras e Parceiros via Planilha
              </DialogTitle>
              <DialogDescription className="text-xs text-stone-600">
                Lê planilhas com colunas de Empresa, Representantes, Telefones, Produtos e Regiões
                de Atuação. Agrupa automaticamente por construtora.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          {/* Se exibindo resumo pós-importação */}
          {importSummary ? (
            <div className="space-y-4 py-2">
              <div className="p-5 rounded-xl border border-emerald-300 bg-emerald-50/80 text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto shadow-2xs">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-stone-900">
                  Importação de Construtoras Concluída
                </h3>
                <p className="text-xs text-stone-600 max-w-md mx-auto">
                  As empresas foram processadas no banco de parceiros. Nenhuma construtora existente
                  foi duplicada.
                </p>
              </div>

              {/* Cards de Resumo: X novos cadastrados, Y atualizados, Z descartados/erros */}
              <div className="grid grid-cols-4 gap-3">
                <div className="p-3.5 rounded-lg border border-emerald-300 bg-emerald-50 text-center">
                  <div className="text-2xl font-bold text-emerald-700">{importSummary.created}</div>
                  <div className="text-xs font-semibold text-emerald-900 mt-0.5">
                    Novos Cadastrados
                  </div>
                  <div className="text-[10px] text-emerald-700">Construtoras novas inseridas</div>
                </div>
                <div className="p-3.5 rounded-lg border border-blue-300 bg-blue-50 text-center">
                  <div className="text-2xl font-bold text-blue-700">{importSummary.updated}</div>
                  <div className="text-xs font-semibold text-blue-900 mt-0.5">Atualizados</div>
                  <div className="text-[10px] text-blue-700">Registros existentes enriquecidos</div>
                </div>
                <div className="p-3.5 rounded-lg border border-stone-300 bg-stone-100/80 text-center">
                  <div className="text-2xl font-bold text-stone-700">
                    {importSummary.skipped + stats.toDiscard}
                  </div>
                  <div className="text-xs font-semibold text-stone-800 mt-0.5">
                    Descartados / Pulados
                  </div>
                  <div className="text-[10px] text-stone-600">Linhas vazias ou sem empresa</div>
                </div>
                <div className="p-3.5 rounded-lg border border-rose-300 bg-rose-50 text-center">
                  <div className="text-2xl font-bold text-rose-700">{importSummary.errors}</div>
                  <div className="text-xs font-semibold text-rose-900 mt-0.5">Com Erro</div>
                  <div className="text-[10px] text-rose-700">Falhas de validação</div>
                </div>
              </div>

              {/* Detalhamento */}
              {importSummary.details.length > 0 && (
                <div className="space-y-1.5 border border-stone-300 rounded-lg overflow-hidden bg-white/70">
                  <div className="bg-stone-200/80 px-3.5 py-2 font-semibold text-stone-800 text-xs flex justify-between items-center">
                    <span>Detalhes das empresas processadas ({importSummary.details.length})</span>
                  </div>
                  <div className="max-h-56 overflow-y-auto divide-y divide-stone-200/60">
                    {importSummary.details.map((d, i) => (
                      <div
                        key={i}
                        className="px-3.5 py-2 flex items-center justify-between text-[11px]"
                      >
                        <div className="flex items-center gap-2 truncate">
                          {d.status === 'created' && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          )}
                          {d.status === 'updated' && (
                            <RefreshCw className="w-4 h-4 text-blue-600 shrink-0" />
                          )}
                          {d.status === 'skipped' && (
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          )}
                          {d.status === 'error' && (
                            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          )}
                          <span className="font-semibold text-stone-900 truncate">{d.name}</span>
                          {d.email && (
                            <span className="text-stone-500 text-[10px]">({d.email})</span>
                          )}
                        </div>
                        <div className="shrink-0 font-medium">
                          {d.status === 'created' && (
                            <span className="text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-full text-[10px]">
                              Novo parceiro
                            </span>
                          )}
                          {d.status === 'updated' && (
                            <span className="text-blue-700 bg-blue-100/80 px-2 py-0.5 rounded-full text-[10px]">
                              Atualizado
                            </span>
                          )}
                          {d.status === 'skipped' && (
                            <span className="text-amber-700 bg-amber-100/80 px-2 py-0.5 rounded-full text-[10px]">
                              {d.message || 'Pulado'}
                            </span>
                          )}
                          {d.status === 'error' && (
                            <span className="text-rose-700 bg-rose-100/80 px-2 py-0.5 rounded-full text-[10px]">
                              {d.message || 'Erro'}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Passo 1: Upload ou arquivo carregado */}
              {!file ? (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-stone-400/70 hover:border-[#B4552D] rounded-xl p-8 text-center cursor-pointer transition-colors bg-[#EAE6DF]/60 hover:bg-[#F2EFE8] space-y-3"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.csv"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) handleFileChange(f)
                    }}
                  />
                  <div className="w-12 h-12 rounded-2xl bg-[#B4552D]/15 text-[#B4552D] flex items-center justify-center mx-auto shadow-2xs border border-[#B4552D]/20">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-stone-900">
                      Clique para escolher a planilha ou arraste o arquivo aqui
                    </p>
                    <p className="text-xs text-stone-600 mt-1 max-w-md mx-auto">
                      Suporte à planilha de construtoras (aba CONSTRUTORAS): colunas EMPRESA,
                      REPRESENTANTE, TELEFONE, EMAIL, PROD_02, PROD_03, SITE e REGIÃO DE ATUAÇÃO
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-[11px] text-stone-500">
                    <Badge
                      variant="outline"
                      className="font-normal text-[10px] bg-white/60 border-stone-300"
                    >
                      Excel (.xlsx) ou CSV
                    </Badge>
                    <Badge
                      variant="outline"
                      className="font-normal text-[10px] bg-white/60 border-stone-300"
                    >
                      Agrupamento por construtora
                    </Badge>
                    <Badge
                      variant="outline"
                      className="font-normal text-[10px] bg-white/60 border-stone-300"
                    >
                      Detecção de duplicados
                    </Badge>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between p-3 rounded-lg border border-stone-300 bg-[#EAE6DF]/80">
                  <div className="flex items-center gap-2.5 truncate">
                    <FileSpreadsheet className="w-5 h-5 text-[#B4552D] shrink-0" />
                    <div className="truncate">
                      <div className="font-bold text-stone-900 truncate">{file.name}</div>
                      <div className="text-[11px] text-stone-600">
                        {(file.size / 1024).toFixed(1)} KB • {rawGrid.length} linhas lidas •{' '}
                        {stats.totalCompanies} empresas identificadas
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleReset}
                    className="text-xs text-stone-600 hover:text-rose-700 hover:bg-rose-50"
                  >
                    Trocar planilha
                  </Button>
                </div>
              )}

              {/* Passo 2: Mapeamento de Colunas */}
              {rawGrid.length > 0 && (
                <div className="space-y-3 p-4 rounded-xl border border-stone-300 bg-[#EAE6DF]/70 shadow-2xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-stone-300/70">
                    <div>
                      <h4 className="font-bold text-stone-900 flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-[#B4552D]" />
                        Mapeamento de Colunas Detectado
                      </h4>
                      <p className="text-[11px] text-stone-600">
                        Verifique o alinhamento das colunas da sua planilha com os campos do
                        parceiro.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Label className="text-xs text-stone-700 whitespace-nowrap font-medium">
                        Linha de Cabeçalho:
                      </Label>
                      <Select
                        value={String(headerRowIdx)}
                        onValueChange={(val) => setHeaderRowIdx(Number(val))}
                      >
                        <SelectTrigger className="h-8 w-28 text-xs bg-white border-stone-300">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {rawGrid.slice(0, 10).map((_, i) => (
                            <SelectItem key={i} value={String(i)}>
                              Linha {i + 1}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 pt-1">
                    <div>
                      <Label className="text-[11px] text-stone-800 flex items-center gap-1 mb-1 font-semibold">
                        <Building2 className="w-3 h-3 text-[#B4552D]" />
                        Empresa *
                      </Label>
                      <Select
                        value={String(mapping.company)}
                        onValueChange={(v) => setMapping((m) => ({ ...m, company: Number(v) }))}
                      >
                        <SelectTrigger className="h-8 text-xs bg-white border-stone-300">
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="-1">Não mapear</SelectItem>
                          {headerOptions.map((opt) => (
                            <SelectItem key={opt.index} value={String(opt.index)}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label className="text-[11px] text-stone-800 flex items-center gap-1 mb-1 font-semibold">
                        <User className="w-3 h-3 text-[#B4552D]" />
                        Representante
                      </Label>
                      <Select
                        value={String(mapping.representative)}
                        onValueChange={(v) =>
                          setMapping((m) => ({ ...m, representative: Number(v) }))
                        }
                      >
                        <SelectTrigger className="h-8 text-xs bg-white border-stone-300">
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="-1">Não mapear</SelectItem>
                          {headerOptions.map((opt) => (
                            <SelectItem key={opt.index} value={String(opt.index)}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label className="text-[11px] text-stone-800 flex items-center gap-1 mb-1 font-semibold">
                        <Phone className="w-3 h-3 text-[#B4552D]" />
                        Telefone
                      </Label>
                      <Select
                        value={String(mapping.phone)}
                        onValueChange={(v) => setMapping((m) => ({ ...m, phone: Number(v) }))}
                      >
                        <SelectTrigger className="h-8 text-xs bg-white border-stone-300">
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="-1">Não mapear</SelectItem>
                          {headerOptions.map((opt) => (
                            <SelectItem key={opt.index} value={String(opt.index)}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label className="text-[11px] text-stone-800 flex items-center gap-1 mb-1 font-semibold">
                        <Mail className="w-3 h-3 text-[#B4552D]" />
                        E-mail
                      </Label>
                      <Select
                        value={String(mapping.email)}
                        onValueChange={(v) => setMapping((m) => ({ ...m, email: Number(v) }))}
                      >
                        <SelectTrigger className="h-8 text-xs bg-white border-stone-300">
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="-1">Não mapear</SelectItem>
                          {headerOptions.map((opt) => (
                            <SelectItem key={opt.index} value={String(opt.index)}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label className="text-[11px] text-stone-800 flex items-center gap-1 mb-1 font-semibold">
                        <Globe className="w-3 h-3 text-[#B4552D]" />
                        Site
                      </Label>
                      <Select
                        value={String(mapping.site)}
                        onValueChange={(v) => setMapping((m) => ({ ...m, site: Number(v) }))}
                      >
                        <SelectTrigger className="h-8 text-xs bg-white border-stone-300">
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="-1">Não mapear</SelectItem>
                          {headerOptions.map((opt) => (
                            <SelectItem key={opt.index} value={String(opt.index)}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label className="text-[11px] text-stone-800 flex items-center gap-1 mb-1 font-semibold">
                        <Package className="w-3 h-3 text-[#B4552D]" />
                        PROD_02
                      </Label>
                      <Select
                        value={String(mapping.product2)}
                        onValueChange={(v) => setMapping((m) => ({ ...m, product2: Number(v) }))}
                      >
                        <SelectTrigger className="h-8 text-xs bg-white border-stone-300">
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="-1">Não mapear</SelectItem>
                          {headerOptions.map((opt) => (
                            <SelectItem key={opt.index} value={String(opt.index)}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label className="text-[11px] text-stone-800 flex items-center gap-1 mb-1 font-semibold">
                        <Package className="w-3 h-3 text-[#B4552D]" />
                        PROD_03
                      </Label>
                      <Select
                        value={String(mapping.product3)}
                        onValueChange={(v) => setMapping((m) => ({ ...m, product3: Number(v) }))}
                      >
                        <SelectTrigger className="h-8 text-xs bg-white border-stone-300">
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="-1">Não mapear</SelectItem>
                          {headerOptions.map((opt) => (
                            <SelectItem key={opt.index} value={String(opt.index)}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="col-span-2">
                      <Label className="text-[11px] text-stone-800 flex items-center gap-1 mb-1 font-semibold">
                        <MapPin className="w-3 h-3 text-[#B4552D]" />
                        Região de Atuação
                      </Label>
                      <Select
                        value={String(mapping.regions)}
                        onValueChange={(v) => setMapping((m) => ({ ...m, regions: Number(v) }))}
                      >
                        <SelectTrigger className="h-8 text-xs bg-white border-stone-300">
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="-1">Não mapear</SelectItem>
                          {headerOptions.map((opt) => (
                            <SelectItem key={opt.index} value={String(opt.index)}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label className="text-[11px] text-stone-800 flex items-center gap-1 mb-1 font-semibold">
                        <FileText className="w-3 h-3 text-[#B4552D]" />
                        CRECI
                      </Label>
                      <Select
                        value={String(mapping.creci)}
                        onValueChange={(v) => setMapping((m) => ({ ...m, creci: Number(v) }))}
                      >
                        <SelectTrigger className="h-8 text-xs bg-white border-stone-300">
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="-1">Não mapear</SelectItem>
                          {headerOptions.map((opt) => (
                            <SelectItem key={opt.index} value={String(opt.index)}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              )}

              {/* Indicadores de status da prévia */}
              {rawGrid.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Badge
                    variant="outline"
                    className="bg-emerald-100/90 text-emerald-900 border-emerald-300 font-semibold"
                  >
                    <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-700" />
                    {stats.toCreate} construtoras novas a cadastrar
                  </Badge>

                  {stats.toUpdate > 0 && (
                    <Badge
                      variant="outline"
                      className="bg-blue-100/90 text-blue-900 border-blue-300 font-semibold"
                    >
                      <RefreshCw className="w-3 h-3 mr-1 text-blue-700" />
                      {stats.toUpdate} já no banco (serão atualizadas sem duplicar)
                    </Badge>
                  )}

                  {stats.toDiscard > 0 && (
                    <Badge
                      variant="outline"
                      className="bg-stone-200/90 text-stone-800 border-stone-300 font-normal"
                    >
                      <AlertCircle className="w-3 h-3 mr-1 text-stone-600" />
                      {stats.toDiscard} descartadas (sem nome)
                    </Badge>
                  )}

                  {stats.discardedEmptyRows > 0 && (
                    <Badge
                      variant="outline"
                      className="bg-stone-200/90 text-stone-700 border-stone-300 font-normal"
                    >
                      {stats.discardedEmptyRows} linhas vazias ignoradas
                    </Badge>
                  )}
                </div>
              )}

              {/* Tabela de Prévia Agrupada por Empresa */}
              {editableCompanies.length > 0 && (
                <div className="border border-stone-300 rounded-xl overflow-hidden shadow-2xs bg-white">
                  <div className="bg-stone-200/70 px-3.5 py-2 font-bold text-stone-800 text-xs flex items-center justify-between">
                    <span>
                      Prévia Agrupada por Construtora ({editableCompanies.length} empresas
                      encontradas)
                    </span>
                    <span className="text-[11px] font-normal text-stone-600">
                      1 parceiro por empresa • Demais representantes salvos nas notas
                    </span>
                  </div>

                  <div className="max-h-72 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-[#EAE6DF] text-stone-700 sticky top-0 border-b border-stone-300 z-10 font-semibold">
                        <tr>
                          <th className="py-2 px-2.5 w-10 text-center text-stone-500">#</th>
                          <th className="py-2 px-2.5 min-w-[180px]">Empresa (Construtora) *</th>
                          <th className="py-2 px-2.5 min-w-[140px]">1º Representante</th>
                          <th className="py-2 px-2.5 min-w-[120px]">Telefone</th>
                          <th className="py-2 px-2.5 min-w-[140px]">E-mail</th>
                          <th className="py-2 px-2.5 min-w-[140px]">Produtos</th>
                          <th className="py-2 px-2.5 min-w-[150px]">Praças (Cidade/UF)</th>
                          <th className="py-2 px-2.5 w-28 text-center">Ação</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200">
                        {editableCompanies.map((c, idx) => {
                          let rowClass = 'hover:bg-stone-50'
                          if (c.action === 'discard') {
                            rowClass = 'bg-stone-100/70 hover:bg-stone-100 text-stone-400'
                          } else if (c.action === 'update') {
                            rowClass = 'bg-blue-50/40 hover:bg-blue-50/70'
                          } else {
                            rowClass = 'bg-emerald-50/30 hover:bg-emerald-50/60'
                          }

                          return (
                            <tr key={idx} className={rowClass}>
                              <td className="py-1 px-2.5 text-center text-stone-400 font-mono text-[10px]">
                                {idx + 1}
                              </td>
                              <td className="py-1 px-1.5">
                                <Input
                                  value={c.company}
                                  onChange={(e) =>
                                    handleUpdateCompanyCell(idx, 'company', e.target.value)
                                  }
                                  className="h-7 text-xs bg-white border-stone-300 font-medium"
                                  placeholder="Nome da construtora"
                                />
                                {c.sourceRows.length > 1 && (
                                  <span className="text-[10px] text-stone-500 block mt-0.5">
                                    Agrupa {c.sourceRows.length} linhas (linhas{' '}
                                    {c.sourceRows.join(', ')})
                                  </span>
                                )}
                              </td>
                              <td className="py-1 px-1.5">
                                <Input
                                  value={c.contact_name}
                                  onChange={(e) =>
                                    handleUpdateCompanyCell(idx, 'contact_name', e.target.value)
                                  }
                                  className="h-7 text-xs bg-white border-stone-300"
                                  placeholder="Nome do contato"
                                />
                                {c.otherRepresentatives.length > 0 && (
                                  <span className="text-[10px] text-stone-500 block mt-0.5">
                                    + {c.otherRepresentatives.length} outro(s) rep. nas notas
                                  </span>
                                )}
                              </td>
                              <td className="py-1 px-1.5">
                                <Input
                                  value={c.phone}
                                  onChange={(e) =>
                                    handleUpdateCompanyCell(idx, 'phone', e.target.value)
                                  }
                                  className="h-7 text-xs bg-white border-stone-300"
                                  placeholder="Apenas dígitos"
                                />
                              </td>
                              <td className="py-1 px-1.5">
                                <Input
                                  value={c.email}
                                  onChange={(e) =>
                                    handleUpdateCompanyCell(idx, 'email', e.target.value)
                                  }
                                  className="h-7 text-xs bg-white border-stone-300"
                                  placeholder="email@empresa.com"
                                />
                              </td>
                              <td className="py-1 px-2">
                                {c.products.length > 0 ? (
                                  <div className="flex flex-wrap gap-1 max-w-[200px]">
                                    {c.products.map((p, pi) => (
                                      <Badge
                                        key={pi}
                                        variant="outline"
                                        className="text-[9px] px-1 py-0 bg-white border-blue-200 text-blue-900 font-normal"
                                      >
                                        {p}
                                      </Badge>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-stone-400 italic text-[11px]">-</span>
                                )}
                              </td>
                              <td className="py-1 px-2">
                                {c.operating_regions.length > 0 ? (
                                  <div
                                    className="text-[11px] text-stone-700 max-w-[220px] truncate"
                                    title={c.operating_regions.join(', ')}
                                  >
                                    {c.operating_regions.join(', ')}
                                  </div>
                                ) : (
                                  <span className="text-stone-400 italic text-[11px]">-</span>
                                )}
                              </td>
                              <td className="py-1 px-2 text-center whitespace-nowrap">
                                {c.action === 'discard' ? (
                                  <span className="inline-flex items-center text-[10px] text-stone-600 bg-stone-200/80 px-2 py-0.5 rounded-full font-medium">
                                    <XCircle className="w-3 h-3 mr-1 text-stone-500" /> Descartado
                                  </span>
                                ) : c.action === 'update' ? (
                                  <span
                                    className="inline-flex items-center text-[10px] text-blue-800 bg-blue-100 px-2 py-0.5 rounded-full font-semibold border border-blue-200"
                                    title={`Já existe como: ${c.existingPartnerName}`}
                                  >
                                    <RefreshCw className="w-3 h-3 mr-1 text-blue-600" /> Atualizar
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center text-[10px] text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full font-semibold border border-emerald-200">
                                    <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" /> Novo
                                  </span>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <DialogFooter className="p-4 border-t border-stone-300 bg-[#D6CFC0]/70 flex items-center justify-between sm:justify-between">
          <Button
            variant="outline"
            size="sm"
            onClick={handleClose}
            disabled={importing}
            className="border-stone-300 bg-white hover:bg-stone-100 text-stone-800"
          >
            {importSummary ? 'Fechar' : 'Cancelar'}
          </Button>

          {!importSummary && (
            <div className="flex items-center gap-2">
              <Button
                onClick={handleConfirmImport}
                disabled={
                  importing || (stats.toCreate === 0 && stats.toUpdate === 0) || loadingFile
                }
                className="bg-[#B4552D] hover:bg-[#9C4520] text-white text-xs h-9 gap-1.5 shadow-xs font-semibold px-4"
              >
                {importing ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Importando...
                  </>
                ) : (
                  <>
                    <span>
                      Confirmar Importação ({stats.toCreate} novos, {stats.toUpdate} atualizar)
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </Button>
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
