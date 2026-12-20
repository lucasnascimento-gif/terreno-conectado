import React, { useState, useEffect, useRef } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { MapPin, Building2, ExternalLink, Loader2, LocateFixed, CheckCircle2, AlertTriangle } from 'lucide-react'
import type { Development, DevelopmentStage } from '@/types/market'
import {
  formatCep,
  joinStreetNumber,
  locateAddress,
  lookupCep,
  onlyDigits,
  PRECISION_LABEL,
  splitStreetNumber,
  type LocatePrecision,
} from '@/services/addressService'
import { DevelopmentLocationMap } from './DevelopmentLocationMap'
import { MunicipalityAutocomplete } from '@/components/municipalities/MunicipalityAutocomplete'
import { toast } from '@/hooks/use-toast'
import { DEVELOPMENT_REGIONS } from '@/lib/developmentRegions'

interface DevelopmentModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  development?: Development | null
  onSave: (data: Partial<Development>) => Promise<void>
  onOpenMapWithCoordinates?: (lat: number, lng: number, name: string) => void
}

export function DevelopmentModal({
  open,
  onOpenChange,
  development,
  onSave,
  onOpenMapWithCoordinates,
}: DevelopmentModalProps) {
  const [formData, setFormData] = useState<Partial<Development>>({
    name: '',
    builder: '',
    developer: '',
    city: '',
    neighborhood: '',
    address: '',
    state: '',
    zip_code: '',
    region: '',
    lat: null,
    lng: null,
    stage: 'lancamento' as DevelopmentStage,
    launch_year: new Date().getFullYear(),
    delivery_date: '',
    notes: '',
    website_url: '',
  })

  const [saving, setSaving] = useState(false)
  const [geocoding, setGeocoding] = useState(false)
  // Rua e número são editados separados e gravados juntos em "address"
  const [street, setStreet] = useState('')
  const [number, setNumber] = useState('')
  const [cepStatus, setCepStatus] = useState<'idle' | 'loading' | 'ok' | 'notfound'>('idle')
  /** De onde veio o pin: busca automática (com a precisão), ajuste manual ou cadastro salvo */
  const [pinSource, setPinSource] = useState<LocatePrecision | 'manual' | 'saved' | null>(null)
  const lastCepRef = useRef('')
  const locateSeq = useRef(0)

  useEffect(() => {
    if (development) {
      setFormData({
        name: development.name || '',
        builder: development.builder || '',
        developer: development.developer || '',
        city: development.city || '',
        neighborhood: development.neighborhood || '',
        address: development.address || '',
        state: development.state || '',
        zip_code: development.zip_code || '',
        region: development.region || '',
        lat: development.lat ?? null,
        lng: development.lng ?? null,
        stage: development.stage || 'lancamento',
        launch_year: development.launch_year ?? null,
        delivery_date: development.delivery_date || '',
        notes: development.notes || '',
        website_url: development.website_url || '',
      })
      const parts = splitStreetNumber(development.address || '')
      setStreet(parts.street)
      setNumber(parts.number)
      setPinSource(development.lat != null && development.lng != null ? 'saved' : null)
      lastCepRef.current = onlyDigits(development.zip_code || '')
    } else {
      setFormData({
        name: '',
        builder: '',
        developer: '',
        city: '',
        neighborhood: '',
        address: '',
        state: '',
        zip_code: '',
        region: '',
        lat: null,
        lng: null,
        stage: 'lancamento',
        launch_year: new Date().getFullYear(),
        delivery_date: '',
        notes: '',
        website_url: '',
      })
      setStreet('')
      setNumber('')
      setPinSource(null)
      lastCepRef.current = ''
    }
    setCepStatus('idle')
  }, [development, open])

  /** Busca o ponto do endereço. "force" refaz mesmo se o pin foi ajustado à mão. */
  const runLocate = async (
    over: Partial<{ street: string; number: string; neighborhood: string; city: string; state: string; cep: string }> = {},
    opts: { force?: boolean; quiet?: boolean } = {},
  ) => {
    if (!opts.force && pinSource === 'manual') return null
    const input = {
      street: over.street ?? street,
      number: over.number ?? number,
      neighborhood: over.neighborhood ?? formData.neighborhood ?? '',
      city: over.city ?? formData.city ?? '',
      state: over.state ?? formData.state ?? '',
      cep: over.cep ?? formData.zip_code ?? '',
    }
    if (!input.street && !input.city && onlyDigits(input.cep).length !== 8) {
      if (!opts.quiet)
        toast({
          title: 'Endereço insuficiente',
          description: 'Preencha o CEP, a rua ou a cidade para localizar o empreendimento.',
          variant: 'destructive',
        })
      return null
    }
    const seq = ++locateSeq.current
    setGeocoding(true)
    try {
      const found = await locateAddress(input)
      if (seq !== locateSeq.current) return null // outra busca mais nova já foi feita
      if (found) {
        setFormData((prev) => ({ ...prev, lat: found.lat, lng: found.lng }))
        setPinSource(found.precision)
      } else if (!opts.quiet) {
        toast({
          title: 'Endereço não localizado',
          description: 'Clique no ponto do empreendimento no mapa para marcar a localização.',
          variant: 'destructive',
        })
      }
      return found
    } catch {
      if (!opts.quiet)
        toast({ title: 'Erro na busca', description: 'Falha ao buscar o endereço no mapa.', variant: 'destructive' })
      return null
    } finally {
      if (seq === locateSeq.current) setGeocoding(false)
    }
  }

  const handleCepChange = async (value: string) => {
    const cep = formatCep(value)
    setFormData((prev) => ({ ...prev, zip_code: cep }))
    const digits = onlyDigits(cep)
    if (digits.length !== 8) {
      setCepStatus('idle')
      return
    }
    if (digits === lastCepRef.current) return
    lastCepRef.current = digits
    setCepStatus('loading')
    const addr = await lookupCep(digits)
    if (onlyDigits(lastCepRef.current) !== digits) return // CEP mudou enquanto buscava
    if (!addr) {
      setCepStatus('notfound')
      return
    }
    setCepStatus('ok')
    const next = {
      street: addr.street || street,
      neighborhood: addr.neighborhood || formData.neighborhood || '',
      city: addr.city || formData.city || '',
      state: addr.state || formData.state || '',
    }
    setStreet(next.street)
    setFormData((prev) => ({
      ...prev,
      zip_code: addr.cep,
      neighborhood: next.neighborhood,
      city: next.city,
      state: next.state,
    }))
    if (pinSource === 'manual') return
    if (addr.lat != null && addr.lng != null && !number) {
      setFormData((prev) => ({ ...prev, lat: addr.lat as number, lng: addr.lng as number }))
      setPinSource('cep')
      return
    }
    await runLocate({ ...next, cep: addr.cep }, { quiet: true })
  }

  /** Ao sair do campo de rua ou número, reposiciona o pin (se não foi ajustado à mão) */
  const relocateOnBlur = () => {
    if (pinSource === 'manual') return
    if (!street.trim()) return
    void runLocate({}, { quiet: true })
  }

  const handleMapPick = (lat: number, lng: number) => {
    locateSeq.current++ // descarta uma busca que ainda esteja em andamento
    setGeocoding(false)
    setFormData((prev) => ({ ...prev, lat, lng }))
    setPinSource('manual')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name?.trim()) {
      toast({
        title: 'Campo obrigatório',
        description: 'Informe o nome do empreendimento.',
        variant: 'destructive',
      })
      return
    }
    if (!formData.city?.trim()) {
      toast({
        title: 'Campo obrigatório',
        description: 'Informe a cidade do empreendimento.',
        variant: 'destructive',
      })
      return
    }

    setSaving(true)
    try {
      const data: Partial<Development> = { ...formData, address: joinStreetNumber(street, number) }
      let located: Awaited<ReturnType<typeof locateAddress>> = null
      if (data.lat == null || data.lng == null) {
        // Sem pin: localiza pelo endereço antes de gravar, para o empreendimento aparecer no mapa
        located = await runLocate({}, { force: true, quiet: true })
        if (located) {
          data.lat = located.lat
          data.lng = located.lng
        }
      }
      await onSave(data)
      if (located && located.precision !== 'numero') {
        toast({
          title: 'Pin colocado ' + PRECISION_LABEL[located.precision],
          description: 'Se quiser ajustar, abra o empreendimento e arraste o pin no mapa.',
        })
      } else if (data.lat == null || data.lng == null) {
        toast({
          title: 'Empreendimento salvo sem localização',
          description: 'O endereço não foi encontrado. Abra o cadastro e clique no ponto certo do mapa.',
          variant: 'destructive',
        })
      }
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-indigo-600" />
            {development ? 'Editar Empreendimento' : 'Novo Empreendimento'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          {/* Linha 1: Nome e Estágio */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2 space-y-1">
              <Label htmlFor="dev-name">Nome do Empreendimento *</Label>
              <Input
                id="dev-name"
                value={formData.name || ''}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Ex.: Reserva dos Bosques"
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dev-stage">Estágio de Obra</Label>
              <Select
                value={formData.stage || 'lancamento'}
                onValueChange={(val) =>
                  setFormData({ ...formData, stage: val as DevelopmentStage })
                }
              >
                <SelectTrigger id="dev-stage">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="futuro_lancamento">Futuro Lançamento</SelectItem>
                  <SelectItem value="lancamento">Lançamento</SelectItem>
                  <SelectItem value="em_obras">Em Obras</SelectItem>
                  <SelectItem value="pronto">Pronto para Morar</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Linha 2: Construtora e Incorporadora */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="dev-builder">Construtora</Label>
              <Input
                id="dev-builder"
                value={formData.builder || ''}
                onChange={(e) => setFormData({ ...formData, builder: e.target.value })}
                placeholder="Ex.: Tenda, MRV, Cury, Trisul..."
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dev-developer">Incorporadora</Label>
              <Input
                id="dev-developer"
                value={formData.developer || ''}
                onChange={(e) => setFormData({ ...formData, developer: e.target.value })}
                placeholder="Ex.: Incorporadora responsável"
              />
            </div>
          </div>

          {/* Localização: CEP preenche o endereço; o pin aparece no mapinha */}
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
              <div className="md:col-span-2 space-y-1">
                <Label htmlFor="dev-zip">CEP</Label>
                <div className="relative">
                  <Input
                    id="dev-zip"
                    inputMode="numeric"
                    value={formData.zip_code || ''}
                    onChange={(e) => void handleCepChange(e.target.value)}
                    placeholder="00000-000"
                    className="pr-8"
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2">
                    {cepStatus === 'loading' && <Loader2 className="w-4 h-4 animate-spin text-slate-400" />}
                    {cepStatus === 'ok' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                    {cepStatus === 'notfound' && <AlertTriangle className="w-4 h-4 text-amber-600" />}
                  </span>
                </div>
                {cepStatus === 'notfound' && (
                  <p className="text-[11px] text-amber-700">CEP não encontrado. Preencha o endereço à mão.</p>
                )}
              </div>
              <div className="md:col-span-3 space-y-1">
                <Label htmlFor="dev-address">Rua / Avenida</Label>
                <Input
                  id="dev-address"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  onBlur={relocateOnBlur}
                  placeholder="Ex.: Av. Brasil"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="dev-number">Número</Label>
                <Input
                  id="dev-number"
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  onBlur={relocateOnBlur}
                  placeholder="1200"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
              <div className="md:col-span-2 space-y-1">
                <Label htmlFor="dev-neighborhood">Bairro</Label>
                <Input
                  id="dev-neighborhood"
                  value={formData.neighborhood || ''}
                  onChange={(e) => setFormData({ ...formData, neighborhood: e.target.value })}
                  placeholder="Ex.: Gleba Palhano"
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <Label htmlFor="dev-city">Cidade *</Label>
                <MunicipalityAutocomplete
                  id="dev-city"
                  value={formData.city || ''}
                  uf={formData.state || undefined}
                  onInputChange={(v) => setFormData({ ...formData, city: v })}
                  onSelect={(name, pickedUf) =>
                    setFormData({ ...formData, city: name, state: pickedUf })
                  }
                  placeholder="Ex.: Londrina"
                  inputClassName="h-10 text-sm px-3"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="dev-state">UF</Label>
                <Input
                  id="dev-state"
                  value={formData.state || ''}
                  maxLength={2}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value.toUpperCase() })}
                  placeholder="PR"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="dev-region">Região</Label>
                <Select
                  value={formData.region || ''}
                  onValueChange={(val) => setFormData({ ...formData, region: val })}
                >
                  <SelectTrigger id="dev-region">
                    <SelectValue placeholder="Norte, Sul..." />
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

            {/* Mapinha com o pin: arraste ou clique para ajustar */}
            <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-emerald-600" />
                  Localização no Mapa de Terrenos
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void runLocate({}, { force: true })}
                  disabled={geocoding}
                  className="h-7 text-xs gap-1.5"
                >
                  {geocoding ? <Loader2 className="w-3 h-3 animate-spin" /> : <LocateFixed className="w-3 h-3" />}
                  Localizar pelo endereço
                </Button>
              </div>

              <DevelopmentLocationMap
                lat={formData.lat}
                lng={formData.lng}
                onPick={handleMapPick}
                focusZoom={
                  pinSource === 'cidade' ? 13 : pinSource === 'bairro' ? 15 : pinSource === 'cep' || pinSource === 'rua' ? 16 : 17
                }
              />

              <p className="text-[11px] text-slate-600 dark:text-slate-400" data-testid="dev-pin-status">
                {geocoding
                  ? 'Procurando o endereço no mapa…'
                  : pinSource === 'manual'
                    ? 'Pin ajustado por você. Ele não muda mais sozinho; use "Localizar pelo endereço" para buscar de novo.'
                    : pinSource === 'saved'
                      ? 'Localização salva. Arraste o pin ou clique no mapa para ajustar.'
                      : pinSource
                        ? `Pin colocado ${PRECISION_LABEL[pinSource]}. ${pinSource === 'numero' ? 'Confira e, se precisar, arraste para o ponto exato.' : 'Arraste o pin ou clique no ponto exato do empreendimento.'}`
                        : 'Ao salvar, o pin é colocado automaticamente pelo endereço.'}
              </p>

              <div className="flex flex-wrap items-end justify-between gap-2">
                <div className="flex gap-2">
                  <div className="space-y-0.5">
                    <Label htmlFor="dev-lat" className="text-[10px] text-slate-500">
                      Latitude
                    </Label>
                    <Input
                      id="dev-lat"
                      type="number"
                      step="any"
                      value={formData.lat !== null && formData.lat !== undefined ? formData.lat : ''}
                      onChange={(e) => {
                        setFormData({ ...formData, lat: e.target.value ? parseFloat(e.target.value) : null })
                        setPinSource('manual')
                      }}
                      placeholder="-23.3045"
                      className="h-7 w-32 text-[11px] font-mono"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="dev-lng" className="text-[10px] text-slate-500">
                      Longitude
                    </Label>
                    <Input
                      id="dev-lng"
                      type="number"
                      step="any"
                      value={formData.lng !== null && formData.lng !== undefined ? formData.lng : ''}
                      onChange={(e) => {
                        setFormData({ ...formData, lng: e.target.value ? parseFloat(e.target.value) : null })
                        setPinSource('manual')
                      }}
                      placeholder="-51.1696"
                      className="h-7 w-32 text-[11px] font-mono"
                    />
                  </div>
                </div>
                {formData.lat != null && formData.lng != null && onOpenMapWithCoordinates && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      onOpenMapWithCoordinates(formData.lat as number, formData.lng as number, formData.name || '')
                    }
                    className="text-xs text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 h-7 gap-1"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Ver no Mapa de Terrenos
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Linha 6: Ano de lançamento e Entrega */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="dev-year">Ano de Lançamento</Label>
              <Input
                id="dev-year"
                type="number"
                value={formData.launch_year || ''}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    launch_year: e.target.value ? parseInt(e.target.value, 10) : null,
                  })
                }
                placeholder="2025"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dev-delivery">Previsão / Data de Entrega</Label>
              {(() => {
                const v = formData.delivery_date || ''
                // Seletor de mês (AAAA-MM) quando o valor é vazio ou já está nesse formato;
                // texto livre para valores antigos já digitados (ex.: "Dezembro/2027").
                const useMonthInput = !v.trim() || /^\d{4}-\d{2}$/.test(v.trim())
                return (
                  <Input
                    id="dev-delivery"
                    type={useMonthInput ? 'month' : 'text'}
                    value={v}
                    onChange={(e) => setFormData({ ...formData, delivery_date: e.target.value })}
                    placeholder="Ex.: 2027-12"
                  />
                )
              })()}
            </div>
          </div>

          {/* Linha 7: Observações e Link */}
          <div className="space-y-1">
            <Label htmlFor="dev-url">Website / Link Comercial</Label>
            <Input
              id="dev-url"
              value={formData.website_url || ''}
              onChange={(e) => setFormData({ ...formData, website_url: e.target.value })}
              placeholder="https://..."
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="dev-notes">Observações Gerais</Label>
            <Textarea
              id="dev-notes"
              value={formData.notes || ''}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Diferenciais, condições comerciais, concorrentes diretos..."
              rows={3}
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : null}
              {development ? 'Salvar Alterações' : 'Cadastrar Empreendimento'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
