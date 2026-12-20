import React, { useState } from 'react'
import { Building2, Eye, EyeOff, Filter, Check } from 'lucide-react'
import type { Development } from '@/types/market'
import { CategoryDot } from '@/components/market/CategoryColorBadge'

interface DevelopmentsMapLayerControlProps {
  developments: Development[]
  visible: boolean
  onToggleVisible: () => void
  selectedCategory: string
  onSelectCategory: (cat: string) => void
  availableCategories: string[]
  onFocusDevelopment: (dev: Development) => void
}

export function DevelopmentsMapLayerControl({
  developments,
  visible,
  onToggleVisible,
  selectedCategory,
  onSelectCategory,
  availableCategories,
  onFocusDevelopment,
}: DevelopmentsMapLayerControlProps) {
  const [openFilter, setOpenFilter] = useState(false)

  const devsWithCoords = developments.filter((d) => d.lat && d.lng)

  return (
    <div className="relative">
      <div className="flex items-center h-10 p-1 rounded-xl bg-brand-papel-light/95 backdrop-blur border border-brand-line shadow-md">
        <button
          type="button"
          onClick={onToggleVisible}
          className={`h-8 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap border ${
            visible
              ? 'bg-brand-terracota/12 border-brand-terracota/40 text-brand-terracota'
              : 'bg-white/60 border-brand-line text-brand-grafite-muted hover:text-brand-grafite'
          }`}
          title={
            visible
              ? 'Ocultar marcadores de empreendimentos'
              : 'Exibir marcadores de empreendimentos'
          }
        >
          <Building2 className="w-3.5 h-3.5 text-brand-terracota" />
          <span>Empreendimentos ({devsWithCoords.length})</span>
          {visible ? (
            <Eye className="w-3 h-3 text-brand-terracota" />
          ) : (
            <EyeOff className="w-3 h-3 text-brand-grafite-muted" />
          )}
        </button>

        {visible && (
          <button
            type="button"
            onClick={() => setOpenFilter((v) => !v)}
            className={`h-8 w-8 ml-1 rounded-lg flex items-center justify-center transition-colors border ${
              selectedCategory !== 'all'
                ? 'bg-brand-terracota text-white border-brand-terracota'
                : 'bg-white/60 border-brand-line text-brand-grafite hover:bg-brand-papel'
            }`}
            title="Filtrar empreendimentos por categoria"
          >
            <Filter className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Popover flutuante de filtro de categorias */}
      {visible && openFilter && (
        <div className="absolute top-12 right-0 z-[1100] w-64 p-2.5 rounded-xl bg-brand-papel-light/98 backdrop-blur border border-brand-line shadow-2xl text-xs text-brand-grafite">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-brand-line text-brand-grafite font-semibold">
            <span>Filtrar por Categoria</span>
            <button
              type="button"
              onClick={() => setOpenFilter(false)}
              className="text-brand-grafite-muted hover:text-brand-grafite text-xs px-1"
            >
              ✕
            </button>
          </div>

          <div className="space-y-1 max-h-56 overflow-y-auto">
            <button
              type="button"
              onClick={() => {
                onSelectCategory('all')
                setOpenFilter(false)
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-brand-terracota text-white font-medium'
                  : 'text-brand-grafite hover:bg-brand-papel'
              }`}
            >
              <span>Todas as categorias</span>
              {selectedCategory === 'all' && <Check className="w-3.5 h-3.5" />}
            </button>

            {availableCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  onSelectCategory(cat)
                  setOpenFilter(false)
                }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                  selectedCategory === cat
                    ? 'bg-brand-terracota text-white font-medium'
                    : 'text-brand-grafite hover:bg-brand-papel'
                }`}
              >
                <span className="flex items-center gap-2 truncate pr-2">
                  <CategoryDot category={cat} />
                  {cat}
                </span>
                {selectedCategory === cat && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>
            ))}
          </div>

          {devsWithCoords.length > 0 && (
            <div className="mt-2 pt-2 border-t border-brand-line">
              <span className="text-[10px] text-brand-grafite-muted block mb-1">
                Localizar no mapa:
              </span>
              <div className="max-h-28 overflow-y-auto space-y-0.5">
                {devsWithCoords.slice(0, 8).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      onFocusDevelopment(d)
                      setOpenFilter(false)
                    }}
                    className="w-full text-left truncate px-2 py-1 rounded text-[11px] text-brand-grafite-muted hover:bg-brand-papel hover:text-brand-grafite"
                  >
                    • {d.name} ({d.city})
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
