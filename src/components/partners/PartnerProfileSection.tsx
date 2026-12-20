import { useMemo, useState } from 'react'
import type { PartnerRecord } from '@/types/crm'
import { safeJsonParse } from '@/lib/formatters'
import { MapPin } from 'lucide-react'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Plus, X } from 'lucide-react'
import { MunicipalityAutocomplete } from '@/components/municipalities/MunicipalityAutocomplete'

// Perfil do Parceiro — grupos de seleção múltipla (checkbox) + praças de atuação.
// Usado no PartnerModal e na exibição de resumo em listagens/detalhes.

export const AREA_OPTIONS = [
  'Até 1 ha',
  '1 a 5 ha',
  '5 a 10 ha',
  '10 a 50 ha',
  'Acima de 50 ha',
] as const

export const SEGMENT_OPTIONS = [
  'Residencial',
  'Comercial',
  'Misto',
  'Loteamento',
  'Condomínio fechado',
  'Industrial/Logístico',
] as const

/** Categorias de produto padrão do CRM (fallback quando settings_crm não tem registro). */
export const DEFAULT_PRODUCT_OPTIONS = [
  'MCMV Faixa 1',
  'MCMV Faixa 2',
  'MCMV Faixa 3',
  'SBPE Econômico',
  'Médio Padrão',
  'Alto Padrão',
  'Loteamento Aberto',
  'Loteamento Fechado',
  'Comercial',
] as const

interface CheckGroupProps {
  label: string
  options: readonly string[]
  selected: string[]
  onToggle: (value: string) => void
  onClear: () => void
  disabled?: boolean
}

function CheckGroup({ label, options, selected, onToggle, onClear, disabled }: CheckGroupProps) {
  return (
    <div className="p-3 bg-slate-50/70 border border-slate-200 rounded-xl space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label className="text-xs font-semibold text-slate-700">{label}</Label>
        {selected.length > 0 && !disabled && (
          <button
            type="button"
            onClick={onClear}
            className="text-[11px] text-slate-400 hover:text-red-600 transition-colors"
          >
            Limpar ({selected.length})
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
        {options.map((opt) => (
          <label
            key={opt}
            className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs transition-colors border ${
              selected.includes(opt)
                ? 'bg-white border-indigo-300 shadow-2xs font-medium text-slate-900'
                : 'bg-white/70 border-slate-200 text-slate-600 hover:bg-white'
            } ${disabled ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            <Checkbox
              checked={selected.includes(opt)}
              onCheckedChange={() => !disabled && onToggle(opt)}
              disabled={disabled}
              className="h-3.5 w-3.5"
            />
            <span className="truncate">{opt}</span>
          </label>
        ))}
      </div>
    </div>
  )
}

interface PartnerProfileSectionProps {
  interestAreas: string[]
  segments: string[]
  products: string[]
  operatingRegions: string[]
  onToggleArea: (v: string) => void
  onToggleSegment: (v: string) => void
  onToggleProduct: (v: string) => void
  onClearAreas: () => void
  onClearSegments: () => void
  onClearProducts: () => void
  onRegionsChange: (regions: string[]) => void
  productOptions: readonly string[]
  disabled?: boolean
}

export function PartnerProfileSection({
  interestAreas,
  segments,
  products,
  operatingRegions,
  onToggleArea,
  onToggleSegment,
  onToggleProduct,
  onClearAreas,
  onClearSegments,
  onClearProducts,
  onRegionsChange,
  productOptions,
  disabled,
}: PartnerProfileSectionProps) {
  const [newRegion, setNewRegion] = useState('')

  const handleAddRegion = () => {
    const value = newRegion.trim()
    if (!value) return
    if (operatingRegions.some((r) => r.toLowerCase() === value.toLowerCase())) {
      setNewRegion('')
      return
    }
    onRegionsChange([...operatingRegions, value])
    setNewRegion('')
  }

  const handleRemoveRegion = (region: string) => {
    onRegionsChange(operatingRegions.filter((r) => r !== region))
  }

  const addInputValid = useMemo(() => newRegion.trim().length > 0, [newRegion])

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <CheckGroup
          label="ÁREAS (tamanho de área de interesse)"
          options={AREA_OPTIONS}
          selected={interestAreas}
          onToggle={onToggleArea}
          onClear={onClearAreas}
          disabled={disabled}
        />
        <CheckGroup
          label="SEGMENTOS (tipo de empreendimento)"
          options={SEGMENT_OPTIONS}
          selected={segments}
          onToggle={onToggleSegment}
          onClear={onClearSegments}
          disabled={disabled}
        />
        <CheckGroup
          label="PRODUTOS"
          options={productOptions}
          selected={products}
          onToggle={onToggleProduct}
          onClear={onClearProducts}
          disabled={disabled}
        />

        {/* Praças de atuação — lista editável de cidades + estado */}
        <div className="p-3 bg-slate-50/70 border border-slate-200 rounded-xl space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-xs font-semibold text-slate-700">
              PRAÇAS DE ATUAÇÃO (cidades + estado)
            </Label>
          </div>
          {!disabled && (
            <div className="flex items-center gap-1.5">
              <MunicipalityAutocomplete
                placeholder="Ex: Curitiba/PR"
                value={newRegion}
                onInputChange={setNewRegion}
                onSelect={(name, pickedUf) => {
                  const value = pickedUf ? `${name}/${pickedUf}` : name
                  if (!operatingRegions.some((r) => r.toLowerCase() === value.toLowerCase())) {
                    onRegionsChange([...operatingRegions, value])
                  }
                  setNewRegion('')
                }}
                className="flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddRegion}
                disabled={!addInputValid}
                className="h-8 px-2.5 text-[11px] gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar
              </Button>
            </div>
          )}
          {operatingRegions.length === 0 ? (
            <p className="text-[11px] text-slate-400 italic">
              Nenhuma praça adicionada. Use o formato &ldquo;Cidade/UF&rdquo;.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {operatingRegions.map((region) => (
                <Badge
                  key={region}
                  variant="outline"
                  className="text-[11px] bg-white border-indigo-200 text-indigo-800 font-medium gap-1 pr-1"
                >
                  {region}
                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => handleRemoveRegion(region)}
                      className="ml-0.5 text-indigo-400 hover:text-red-600 transition-colors"
                      aria-label={`Remover ${region}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </div>
      {disabled && (
        <p className="text-[11px] text-slate-400 italic">
          Somente leitura — seu perfil de acesso não permite editar o perfil do parceiro.
        </p>
      )}
    </div>
  )
}

/** Resumo em badges do perfil do parceiro (usado em listagens/cartões). */
export function PartnerProfileSummary({ partner }: { partner: PartnerRecord }) {
  const areas = safeJsonParse<string[]>(partner.interest_areas, [])
  const segments = safeJsonParse<string[]>(partner.segments, [])
  const products = safeJsonParse<string[]>(partner.products, [])
  const regions = safeJsonParse<string[]>(partner.operating_regions, [])

  const hasAnything = areas.length + segments.length + products.length + regions.length > 0
  if (!hasAnything) return null

  return (
    <div className="p-2 bg-violet-50/60 rounded-lg border border-violet-100 text-[10px] text-slate-600 space-y-1.5">
      <div className="flex items-center gap-1 font-semibold text-violet-800">
        <MapPin className="w-3 h-3 text-violet-600" /> Perfil:
      </div>
      {areas.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {areas.map((a) => (
            <Badge
              key={`a-${a}`}
              variant="outline"
              className="text-[10px] px-1.5 py-0 bg-white border-violet-200 text-violet-800 font-medium"
            >
              {a}
            </Badge>
          ))}
        </div>
      )}
      {segments.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {segments.map((s) => (
            <Badge
              key={`s-${s}`}
              variant="outline"
              className="text-[10px] px-1.5 py-0 bg-white border-slate-200 text-slate-700 font-medium"
            >
              {s}
            </Badge>
          ))}
        </div>
      )}
      {products.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {products.map((p) => (
            <Badge
              key={`p-${p}`}
              variant="outline"
              className="text-[10px] px-1.5 py-0 bg-white border-blue-200 text-blue-800 font-medium"
            >
              {p}
            </Badge>
          ))}
        </div>
      )}
      {regions.length > 0 && (
        <div className="flex items-start gap-1 pt-0.5 text-[10px] text-violet-800">
          <span className="font-semibold shrink-0">Praças:</span>
          <span className="text-slate-600">{regions.join(', ')}</span>
        </div>
      )}
    </div>
  )
}
