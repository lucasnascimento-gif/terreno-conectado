import React from 'react'
import { Search, X, SlidersHorizontal, RotateCcw } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { Stage } from '@/types/crm'

export interface FilterState {
  search: string
  stageId: string
  city: string
  productCategory: string
  hasPendingDocs: string // 'all' | 'yes' | 'no'
  hasPartner: string // 'all' | 'yes' | 'no'
  minArea: string
  maxPrice: string
}

interface FilterBarProps {
  filters: FilterState
  stages: Stage[]
  availableCities: string[]
  availableCategories: string[]
  onChange: (filters: FilterState) => void
  onReset: () => void
  totalCount: number
  filteredCount: number
}

export function FilterBar({
  filters,
  stages,
  availableCities,
  availableCategories,
  onChange,
  onReset,
  totalCount,
  filteredCount,
}: FilterBarProps) {
  const [showAdvanced, setShowAdvanced] = React.useState(false)

  const isFiltered =
    filters.search ||
    filters.stageId !== 'all' ||
    filters.city !== 'all' ||
    filters.productCategory !== 'all' ||
    filters.hasPendingDocs !== 'all' ||
    filters.hasPartner !== 'all' ||
    filters.minArea ||
    filters.maxPrice

  return (
    <div className="bg-brand-surface border border-brand-line rounded-2xl p-3 shadow-2xs mb-4 space-y-3">
      {/* Linha Principal de Busca e Filtros Imediatos */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
        {/* Barra de Pesquisa Global */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-brand-grafite-muted" />
          <Input
            placeholder="Buscar por código, nome, endereço, cidade, proprietário ou parceiro..."
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            className="pl-9 bg-white/90 border-brand-line text-sm h-9 text-brand-grafite placeholder:text-brand-grafite-muted/60"
          />
          {filters.search && (
            <button
              onClick={() => onChange({ ...filters, search: '' })}
              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filtro Rápido de Etapa */}
        <div className="w-full md:w-52">
          <Select
            value={filters.stageId}
            onValueChange={(val) => onChange({ ...filters, stageId: val })}
          >
            <SelectTrigger className="h-9 text-xs bg-slate-50 border-slate-200">
              <SelectValue placeholder="Todas as etapas" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as etapas ({totalCount})</SelectItem>
              {stages.map((st) => (
                <SelectItem key={st.id} value={st.id}>
                  {st.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Filtro Rápido de Cidade */}
        <div className="w-full md:w-44">
          <Select value={filters.city} onValueChange={(val) => onChange({ ...filters, city: val })}>
            <SelectTrigger className="h-9 text-xs bg-slate-50 border-slate-200">
              <SelectValue placeholder="Todas as cidades" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as cidades</SelectItem>
              {availableCities.map((city) => (
                <SelectItem key={city} value={city}>
                  {city}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Botão de Filtros Avançados */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowAdvanced(!showAdvanced)}
          className={`h-9 px-3 gap-1.5 text-xs font-medium ${
            showAdvanced ? 'bg-blue-50 border-blue-200 text-blue-700' : 'text-slate-600'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Filtros {isFiltered ? '•' : ''}
        </Button>

        {/* Limpar Filtros */}
        {isFiltered && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onReset}
            className="h-9 px-2 text-xs text-slate-500 hover:text-red-600 gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Limpar
          </Button>
        )}
      </div>

      {/* Linha Avançada de Filtros */}
      {showAdvanced && (
        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
          {/* Categoria de Produto */}
          <div>
            <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
              Produto / Vocação
            </label>
            <Select
              value={filters.productCategory}
              onValueChange={(val) => onChange({ ...filters, productCategory: val })}
            >
              <SelectTrigger className="h-8 text-xs bg-slate-50 border-slate-200">
                <SelectValue placeholder="Todos os produtos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os produtos</SelectItem>
                {availableCategories.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Documentação Pendente */}
          <div>
            <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
              Situação Documental
            </label>
            <Select
              value={filters.hasPendingDocs}
              onValueChange={(val) => onChange({ ...filters, hasPendingDocs: val })}
            >
              <SelectTrigger className="h-8 text-xs bg-slate-50 border-slate-200">
                <SelectValue placeholder="Todas as situações" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as situações</SelectItem>
                <SelectItem value="yes">Apenas com pendência</SelectItem>
                <SelectItem value="no">Sem pendência conhecida</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Parceiro */}
          <div>
            <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
              Parceria Envolvida
            </label>
            <Select
              value={filters.hasPartner}
              onValueChange={(val) => onChange({ ...filters, hasPartner: val })}
            >
              <SelectTrigger className="h-8 text-xs bg-slate-50 border-slate-200">
                <SelectValue placeholder="Todos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os terrenos</SelectItem>
                <SelectItem value="yes">Com parceiro envolvido</SelectItem>
                <SelectItem value="no">Sem parceiro</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Faixa de Metragem Mínima */}
          <div>
            <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
              Área Mínima (m²)
            </label>
            <Input
              type="number"
              placeholder="Ex: 5000"
              value={filters.minArea}
              onChange={(e) => onChange({ ...filters, minArea: e.target.value })}
              className="h-8 text-xs bg-slate-50 border-slate-200"
            />
          </div>
        </div>
      )}

      {/* Indicador de Quantidade Filtrada */}
      {isFiltered && (
        <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
          <span>
            Exibindo <strong>{filteredCount}</strong> de <strong>{totalCount}</strong> terrenos
            cadastrados
          </span>
        </div>
      )}
    </div>
  )
}
