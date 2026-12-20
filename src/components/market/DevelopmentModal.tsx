import React, { useState, useEffect } from 'react'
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
import { MapPin, Building2, ExternalLink, Loader2 } from 'lucide-react'
import type { Development, DevelopmentStage } from '@/types/market'
import { geocodeAddress } from '@/services/geoService'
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
    state: 'SP',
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

  useEffect(() => {
    if (development) {
      setFormData({
        name: development.name || '',
        builder: development.builder || '',
        developer: development.developer || '',
        city: development.city || '',
        neighborhood: development.neighborhood || '',
        address: development.address || '',
        state: development.state || 'SP',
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
    } else {
      setFormData({
        name: '',
        builder: '',
        developer: '',
        city: '',
        neighborhood: '',
        address: '',
        state: 'SP',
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
    }
  }, [development, open])

  const handleGeocode = async () => {
    const query = [formData.address, formData.neighborhood, formData.city, formData.state]
      .filter(Boolean)
      .join(', ')

    if (!query) {
      toast({
        title: 'Endereço insuficiente',
        description: 'Preencha cidade, bairro ou endereço para buscar as coordenadas.',
        variant: 'destructive',
      })
      return
    }

    setGeocoding(true)
    try {
      const results = await geocodeAddress(query)
      if (results && results.length > 0) {
        const first = results[0]
        setFormData((prev) => ({
          ...prev,
          lat: Math.round(first.lat * 1000000) / 1000000,
          lng: Math.round(first.lon * 1000000) / 1000000,
        }))
        toast({
          title: 'Coordenadas localizadas',
          description: `Lat: ${first.lat.toFixed(6)}, Lng: ${first.lon.toFixed(6)}`,
        })
      } else {
        toast({
          title: 'Não localizado',
          description: 'Não foi possível encontrar as coordenadas para este endereço.',
          variant: 'destructive',
        })
      }
    } catch {
      toast({
        title: 'Erro na busca',
        description: 'Falha ao buscar coordenadas no mapa.',
        variant: 'destructive',
      })
    } finally {
      setGeocoding(false)
    }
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
      await onSave(formData)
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

          {/* Linha 3: Localização */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label htmlFor="dev-city">Cidade *</Label>
              <MunicipalityAutocomplete
                id="dev-city"
                value={formData.city || ''}
                uf={formData.state || undefined}
                onInputChange={(v) => setFormData({ ...formData, city: v })}
                onSelect={(name, pickedUf) =>
                  setFormData({ ...formData, city: name, state: pickedUf })
                }
                placeholder="Ex.: Campinas"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dev-neighborhood">Bairro</Label>
              <Input
                id="dev-neighborhood"
                value={formData.neighborhood || ''}
                onChange={(e) => setFormData({ ...formData, neighborhood: e.target.value })}
                placeholder="Ex.: Cambuí, Barão Geraldo..."
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dev-state">Estado</Label>
              <Input
                id="dev-state"
                value={formData.state || 'SP'}
                onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                placeholder="SP"
              />
            </div>
          </div>

          {/* Linha 4: Endereço completo */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2 space-y-1">
              <Label htmlFor="dev-address">Endereço / Logradouro</Label>
              <Input
                id="dev-address"
                value={formData.address || ''}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="Ex.: Av. Brasil, 1200"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dev-zip">CEP</Label>
              <Input
                id="dev-zip"
                value={formData.zip_code || ''}
                onChange={(e) => setFormData({ ...formData, zip_code: e.target.value })}
                placeholder="00000-000"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dev-region">Região</Label>
              <Select
                value={formData.region || ''}
                onValueChange={(val) => setFormData({ ...formData, region: val })}
              >
                <SelectTrigger id="dev-region">
                  <SelectValue placeholder="Norte, Sul, Leste, Oeste..." />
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

          {/* Linha 5: Coordenadas e Botão de Marcar no Mapa */}
          <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-lg border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-emerald-600" />
                Coordenadas Geográficas (Plotagem no Mapa de Terrenos)
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleGeocode}
                disabled={geocoding}
                className="h-7 text-xs gap-1.5"
              >
                {geocoding ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <MapPin className="w-3 h-3" />
                )}
                Buscar Coordenadas por Endereço
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="dev-lat" className="text-xs">
                  Latitude
                </Label>
                <Input
                  id="dev-lat"
                  type="number"
                  step="any"
                  value={formData.lat !== null && formData.lat !== undefined ? formData.lat : ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      lat: e.target.value ? parseFloat(e.target.value) : null,
                    })
                  }
                  placeholder="-22.9056"
                  className="h-8 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="dev-lng" className="text-xs">
                  Longitude
                </Label>
                <Input
                  id="dev-lng"
                  type="number"
                  step="any"
                  value={formData.lng !== null && formData.lng !== undefined ? formData.lng : ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      lng: e.target.value ? parseFloat(e.target.value) : null,
                    })
                  }
                  placeholder="-47.0608"
                  className="h-8 text-xs font-mono"
                />
              </div>
            </div>

            {formData.lat && formData.lng && onOpenMapWithCoordinates && (
              <div className="flex justify-end pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    onOpenMapWithCoordinates(
                      formData.lat as number,
                      formData.lng as number,
                      formData.name || '',
                    )
                  }
                  className="text-xs text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 h-7 gap-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  Visualizar este ponto no Mapa de Terrenos
                </Button>
              </div>
            )}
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
