import { useState, useMemo, useRef, useEffect } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  FileSpreadsheet,
  Upload,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Building2,
  ArrowRight,
  ArrowLeft,
  Info,
} from 'lucide-react'
import { geocodeAddress } from '@/services/geoService'
import { developmentsService } from '@/services/developmentService'
import {
  buildImportPreview,
  previewToUnits,
  recomputePreviewUnits,
  detectHeaderRow,
  parseFlexibleNumber,
  type ImportPreview,
} from '@/services/spreadsheetImportService'
import type { Development, SalesUnitItem } from '@/types/market'
import { useAuth } from '@/contexts/AuthContext'
import { toast } from '@/hooks/use-toast'
import { DEVELOPMENT_CATEGORY_COLORS } from '@/lib/developmentCategoryColors'
import { CategoryDot } from '@/components/market/CategoryColorBadge'
import { DEVELOPMENT_REGIONS } from '@/lib/developmentRegions'

interface SpreadsheetImportModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  developments: Development[]
  /** Categorias disponíveis no sistema (uso futuro no mapeamento) */
  categories?: string[]
  onConfirm: (payload: {
    developmentName: string
    city: string
    neighborhood: string
    state: string
    region: string
    address: string
    lat: number | null
    lng: number | null
    existingDevelopmentId: string | null
    sourceType: 'import_csv' | 'import_excel'
    fileName: string
    units: SalesUnitItem[]
    pendingCount: number
    discardedEmpty: number
    discardedDuplicates: number
  }) => Promise<void>
}

interface PendingFile {
  file: File
  sourceType: 'import_csv' | 'import_excel'
  grid: string[][]
}

export function SpreadsheetImportModal({
  open,
  onOpenChange,
  developments,
  categories,
  onConfirm,
}: SpreadsheetImportModalProps) {
  const { user } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Etapa 1: upload + identificação | Etapa 2: prévia editável
  const [step, setStep] = useState<1 | 2>(1)
  const [pendingFile, setPendingFile] = useState<PendingFile | null>(null)
  const [parsing, setParsing] = useState(false)
  const [confirming, setConfirming] = useState(false)

  // Identificação (etapa 1)
  const [city, setCity] = useState('')
  const [neighborhood, setNeighborhood] = useState('')
  const [state, setState] = useState('')
  const [region, setRegion] = useState('')
  const [address, setAddress] = useState('')
  const [geocoding, setGeocoding] = useState(false)
  const [geocodeInfo, setGeocodeInfo] = useState<string | null>(null)

  // Prévia (etapa 2) — editáveis
  const [headerRowIndex, setHeaderRowIndex] = useState(0)
  const [developmentName, setDevelopmentName] = useState('')
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [defaultCategory, setDefaultCategory] = useState(
    Object.keys(DEVELOPMENT_CATEGORY_COLORS)[0],
  )
  const [duplicateChoice, setDuplicateChoice] = useState<'new' | 'existing'>('new')
  const [existingDevelopmentId, setExistingDevelopmentId] = useState('')

  // Reset ao fechar
  useEffect(() => {
    if (!open) {
      setStep(1)
      setPendingFile(null)
      setParsing(false)
      setConfirming(false)
      setCity('')
      setNeighborhood('')
      setState('')
      setRegion('')
      setAddress('')
      setGeocodeInfo(null)
      setHeaderRowIndex(0)
      setDevelopmentName('')
      setPreview(null)
      setDefaultCategory(Object.keys(DEVELOPMENT_CATEGORY_COLORS)[0])
      setDuplicateChoice('new')
      setExistingDevelopmentId('')
    }
  }, [open])

  // Etapa 1: ler o arquivo (grade bruta, sem assumir cabeçalho)
  const handleFile = async (file: File) => {
    setParsing(true)
    try {
      const { parseSpreadsheetFile } = await import('@/services/salesTableImportService')
      const { rows, sourceType } = await parseSpreadsheetFile(file)
      if (rows.length === 0) {
        toast({
          title: 'Planilha vazia',
          description: 'O arquivo não contém linhas legíveis.',
          variant: 'destructive',
        })
        return
      }
      setPendingFile({ file, sourceType, grid: rows })
      // Detecta automaticamente a linha de cabeçalho real (pode ter título mesclado antes)
      setHeaderRowIndex(detectHeaderRow(rows))
    } catch (err) {
      console.error(err)
      toast({
        title: 'Erro ao ler planilha',
        description: 'Verifique se o arquivo é um .xlsx ou .csv válido.',
        variant: 'destructive',
      })
    } finally {
      setParsing(false)
    }
  }

  const onFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) void handleFile(f)
    e.target.value = ''
  }

  // Geocodificação do endereço informado (opcional)
  const handleGeocode = async () => {
    if (!address.trim()) return
    setGeocoding(true)
    setGeocodeInfo(null)
    try {
      const results = await geocodeAddress(`${address}, ${city || ''}, ${state || ''}`)
      if (results.length > 0) {
        setGeocodeInfo(
          `Coordenadas encontradas: ${results[0].lat.toFixed(6)}, ${results[0].lon.toFixed(6)}`,
        )
      } else {
        setGeocodeInfo('Não foi possível geocodificar o endereço — sem coordenadas.')
      }
    } catch {
      setGeocodeInfo('Falha na geocodificação — o empreendimento será criado sem coordenadas.')
    } finally {
      setGeocoding(false)
    }
  }

  const canAdvanceToPreview = Boolean(pendingFile && city.trim() && region)

  // Etapa 2: montar a prévia a partir da grade + linha de cabeçalho
  useEffect(() => {
    if (step !== 2 || !pendingFile) return
    const p = buildImportPreview(pendingFile.grid, headerRowIndex, defaultCategory)
    setPreview(p)
    if (!developmentName.trim() || developmentName === 'Empreendimento') {
      setDevelopmentName(p.developmentName)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, headerRowIndex, defaultCategory])

  const handleConfirm = async () => {
    if (!preview || !pendingFile || confirming) return
    if (duplicateChoice === 'existing' && !existingDevelopmentId) {
      toast({
        title: 'Escolha o empreendimento',
        description: 'Selecione para qual empreendimento existente somar a nova versão de tabela.',
        variant: 'destructive',
      })
      return
    }
    setConfirming(true)
    try {
      let lat: number | null = null
      let lng: number | null = null
      if (address.trim() && duplicateChoice === 'new') {
        try {
          const results = await geocodeAddress(`${address}, ${city}, ${state}`)
          if (results.length > 0) {
            lat = results[0].lat
            lng = results[0].lon
          }
        } catch {
          /* segue sem coordenadas */
        }
      }
      await onConfirm({
        developmentName: developmentName.trim() || preview.developmentName,
        city: city.trim(),
        neighborhood: neighborhood.trim(),
        state: state.trim(),
        region,
        address: address.trim(),
        lat,
        lng,
        existingDevelopmentId: duplicateChoice === 'existing' ? existingDevelopmentId : null,
        sourceType: pendingFile.sourceType,
        fileName: pendingFile.file.name,
        units: previewToUnits(preview),
        pendingCount: preview.pendingCount,
        discardedEmpty: preview.discardedEmpty,
        discardedDuplicates: preview.discardedDuplicates,
      })
      onOpenChange(false)
    } catch (err) {
      console.error(err)
      toast({
        title: 'Erro na importação',
        description: err instanceof Error ? err.message : 'Falha ao gravar os dados importados.',
        variant: 'destructive',
      })
    } finally {
      setConfirming(false)
    }
  }

  const existingMatch = useMemo(() => {
    if (!preview || !developments.length) return null
    const norm = (s: string) =>
      s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]/g, '')
    const target = norm(developmentName || preview.developmentName)
    return (
      developments.find((d) => norm(d.name) === target) ||
      // Duplicidade = mesmo nome normalizado dentro da mesma cidade
      developments.find(
        (d) =>
          norm(d.name) === target && city && d.city?.toLowerCase() === city.toLowerCase().trim(),
      ) ||
      null
    )
  }, [preview, developments, developmentName, city])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            Importar Planilha de Vendas
          </DialogTitle>
          <DialogDescription className="text-xs">
            Suba a planilha de vendas do empreendimento — o sistema detecta o cabeçalho, infere o
            nome e prepara a Análise de Mercado. Somente Admin/Gestor.
          </DialogDescription>
        </DialogHeader>

        {/* ===== ETAPA 1: Upload + identificação ===== */}
        {step === 1 && (
          <div className="space-y-4 overflow-y-auto pr-1">
            <div
              className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-lg p-6 text-center cursor-pointer hover:border-emerald-500 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 transition-colors"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const f = e.dataTransfer.files?.[0]
                if (f) void handleFile(f)
              }}
            >
              {parsing ? (
                <Loader2 className="w-8 h-8 mx-auto text-emerald-600 animate-spin" />
              ) : pendingFile ? (
                <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-600" />
              ) : (
                <Upload className="w-8 h-8 mx-auto text-slate-400" />
              )}
              <p className="text-sm font-medium mt-2 text-slate-800 dark:text-slate-200">
                {parsing
                  ? 'Lendo planilha...'
                  : pendingFile
                    ? pendingFile.file.name
                    : 'Clique ou arraste a planilha (.xlsx ou .csv)'}
              </p>
              {pendingFile && (
                <p className="text-xs text-slate-500 mt-1">
                  {pendingFile.grid.length} linha(s) lidas. Cabeçalho detectado na linha{' '}
                  {headerRowIndex + 1} (ajustável na prévia).
                </p>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="hidden"
                onChange={onFileInput}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Cidade *</Label>
                <Input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Ex.: Maringá"
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Bairro</Label>
                <Input
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  placeholder="Opcional"
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Estado (UF)</Label>
                <Input
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="Ex.: PR"
                  maxLength={2}
                  className="h-9 text-sm uppercase"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Região *</Label>
                <Select value={region} onValueChange={setRegion}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {DEVELOPMENT_REGIONS.map((r) => (
                      <SelectItem key={r} value={r}>
                        {r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Endereço (para geolocalizar no mapa)</Label>
              <div className="flex gap-2">
                <Input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Rua, número — opcional"
                  className="h-9 text-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1"
                  disabled={!address.trim() || geocoding}
                  onClick={handleGeocode}
                >
                  {geocoding ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <MapPin className="w-4 h-4" />
                  )}
                  Localizar
                </Button>
              </div>
              {geocodeInfo && <p className="text-xs text-slate-500">{geocodeInfo}</p>}
            </div>
          </div>
        )}

        {/* ===== ETAPA 2: Prévia editável ===== */}
        {step === 2 && preview && (
          <div className="space-y-4 overflow-y-auto pr-1">
            {/* Aviso de duplicidade */}
            {existingMatch && duplicateChoice === 'new' && (
              <Alert>
                <AlertTriangle className="w-4 h-4" />
                <AlertDescription className="text-xs">
                  Já existe um empreendimento chamado "{existingMatch.name}"
                  {existingMatch.city ? ` em ${existingMatch.city}` : ''}. Você pode somar como nova
                  versão da tabela dele ou criar um novo.
                </AlertDescription>
              </Alert>
            )}

            {/* Nome + região + escolha de duplicidade */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Nome do Empreendimento (inferido)</Label>
                <Input
                  value={developmentName}
                  onChange={(e) => setDevelopmentName(e.target.value)}
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Região do empreendimento *</Label>
                <Select value={region} onValueChange={setRegion}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {DEVELOPMENT_REGIONS.map((r) => (
                      <SelectItem key={r} value={r}>
                        {r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Destino da tabela</Label>
                <Select
                  value={duplicateChoice}
                  onValueChange={(v) => setDuplicateChoice(v as 'new' | 'existing')}
                >
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="new">Criar novo empreendimento</SelectItem>
                    <SelectItem value="existing" disabled={!developments.length}>
                      Somar a empreendimento existente
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {duplicateChoice === 'existing' && (
              <div className="space-y-1">
                <Label className="text-xs">Empreendimento existente</Label>
                <Select value={existingDevelopmentId} onValueChange={setExistingDevelopmentId}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {developments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                        {d.city ? ` — ${d.city}` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Linha de cabeçalho + mapeamento de colunas */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs flex items-center gap-1">
                  <Info className="w-3 h-3 text-slate-400" />
                  Linha do cabeçalho
                </Label>
                <Select
                  value={String(headerRowIndex)}
                  onValueChange={(v) => setHeaderRowIndex(parseInt(v, 10))}
                >
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {pendingFile!.grid.slice(0, 15).map((row, i) => (
                      <SelectItem key={i} value={String(i)}>
                        Linha {i + 1}:{' '}
                        {row.filter(Boolean).slice(0, 4).join(' | ').slice(0, 60) || '(vazia)'}
                        {i === detectHeaderRow(pendingFile!.grid) ? ' ✓' : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Categoria padrão (quando a planilha não traz)</Label>
                {categories && categories.length > 0 ? (
                  <Select value={defaultCategory} onValueChange={setDefaultCategory}>
                    <SelectTrigger className="h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => (
                        <SelectItem key={c} value={c}>
                          <span className="flex items-center gap-2">
                            <CategoryDot category={c} />
                            {c}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input className="h-9 text-sm" value={defaultCategory} disabled />
                )}
              </div>
            </div>

            {/* Mapeamento: cada campo → coluna */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  ['empreendimento', 'Empreendimento'],
                  ['bloco', 'Bloco'],
                  ['unit_identifier', 'Unidade'],
                  ['typology', 'Tipologia'],
                  ['private_area', 'm²'],
                  ['status', 'Status'],
                  ['table_price', 'Preço de Tabela'],
                  ['promotional_price', 'Preço Promocional'],
                  ['sold_price', 'Preço Vendido'],
                  ['category', 'Categoria'],
                ] as const
              ).map(([field, label]) => (
                <div key={field} className="space-y-1">
                  <Label className="text-[11px] text-slate-500">{label}</Label>
                  <Select
                    value={String(preview.mapping[field] ?? -1)}
                    onValueChange={(v) => {
                      const idx = v === 'none' ? -1 : parseInt(v, 10)
                      setPreview((prev) => {
                        if (!prev || !pendingFile) return prev
                        const updatedMapping = { ...prev.mapping, [field]: idx }
                        const recomputed = recomputePreviewUnits(
                          pendingFile.grid,
                          headerRowIndex,
                          updatedMapping,
                          defaultCategory,
                        )
                        return {
                          ...prev,
                          mapping: updatedMapping,
                          ...recomputed,
                        }
                      })
                    }}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— não usar —</SelectItem>
                      {preview.mapping[field] === undefined && null}
                      {pendingFile!.grid[headerRowIndex]?.map((h, i) => (
                        <SelectItem key={i} value={String(i)}>
                          {h.trim() || `Coluna ${i + 1}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>

            {/* Prévia da tabela */}
            <div className="border rounded-lg">
              <ScrollArea className="h-52">
                <Table>
                  <TableHeader className="sticky top-0 bg-white dark:bg-slate-900">
                    <TableRow>
                      <TableHead className="text-xs">Linha</TableHead>
                      <TableHead className="text-xs">Unidade</TableHead>
                      <TableHead className="text-xs">Tipologia</TableHead>
                      <TableHead className="text-xs">m²</TableHead>
                      <TableHead className="text-xs">Status</TableHead>
                      <TableHead className="text-xs">Preço Tabela</TableHead>
                      <TableHead className="text-xs">Preço Vendido</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.units.slice(0, 50).map((u) => (
                      <TableRow key={u.id}>
                        <TableCell className="text-xs text-slate-400">{u.rowNumber}</TableCell>
                        <TableCell className="text-xs">{u.unit_identifier}</TableCell>
                        <TableCell className="text-xs">{u.typology}</TableCell>
                        <TableCell className="text-xs">{u.private_area || '-'}</TableCell>
                        <TableCell className="text-xs">
                          <Badge
                            className={
                              u.status === 'vendida'
                                ? 'bg-emerald-100 text-emerald-800'
                                : u.status === 'reservada'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-100 text-slate-700'
                            }
                          >
                            {u.statusRaw || u.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          {u.table_price
                            ? parseFlexibleNumber(u.table_price).toLocaleString('pt-BR')
                            : '-'}
                        </TableCell>
                        <TableCell className="text-xs">
                          {u.sold_price
                            ? parseFlexibleNumber(u.sold_price).toLocaleString('pt-BR')
                            : '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            </div>

            {/* Resumo de contagens */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge variant="outline" className="font-mono">
                {preview.totalRows} linha(s) de dados
              </Badge>
              <Badge
                variant="outline"
                className="bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
              >
                {preview.availableCount} disponível(is)
              </Badge>
              {preview.soldCount > 0 && (
                <Badge
                  variant="outline"
                  className="bg-blue-50 text-blue-800 border-blue-300 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800"
                >
                  {preview.soldCount} vendida(s)
                </Badge>
              )}
              {preview.reservedCount > 0 && (
                <Badge
                  variant="outline"
                  className="bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800"
                >
                  {preview.reservedCount} reservada(s)
                </Badge>
              )}
              {preview.pendingCount > 0 && (
                <Badge variant="outline" className="text-amber-600 border-amber-300">
                  {preview.pendingCount} pendente(s) (sem preço ou sem m²)
                </Badge>
              )}
              {preview.discardedDuplicates > 0 && (
                <Badge variant="outline" className="text-orange-600 border-orange-300">
                  {preview.discardedDuplicates} duplicada(s)
                </Badge>
              )}
              {preview.discardedEmpty > 0 && (
                <Badge variant="outline" className="text-slate-500">
                  {preview.discardedEmpty} vazia(s) ignorada(s)
                </Badge>
              )}
            </div>
          </div>
        )}

        <DialogFooter className="gap-2">
          {step === 1 ? (
            <>
              <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button
                size="sm"
                onClick={() => setStep(2)}
                disabled={!canAdvanceToPreview || parsing}
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
              >
                Ver prévia
                <ArrowRight className="w-4 h-4" />
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setStep(1)}
                disabled={confirming}
                className="gap-1"
              >
                <ArrowLeft className="w-4 h-4" />
                Voltar
              </Button>
              <Button
                size="sm"
                onClick={handleConfirm}
                disabled={confirming || !preview}
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
              >
                {confirming ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Building2 className="w-4 h-4" />
                )}
                {duplicateChoice === 'existing' ? 'Somar como nova versão' : 'Criar e importar'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
