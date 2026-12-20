/* Kit de Visualização do Terreno — UI do Passo 3 (Rua/Volumetria + extras +
   biblioteca): navegação por grupos/categorias com lista de prompts. */

import { useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { PromptGroup, PromptTemplate } from '@/services/visualizationKit'
import { PromptCard } from './PromptCard'

interface VisualizationLibraryProps {
  groups: PromptGroup[]
  valuesByPrompt: Record<string, Record<string, string>>
  onSlotChange: (promptId: string, label: string, value: string) => void
  getValues: (prompt: PromptTemplate) => Record<string, string>
}

export function VisualizationLibrary({
  groups,
  valuesByPrompt,
  onSlotChange,
  getValues,
}: VisualizationLibraryProps) {
  const [activeGroupId, setActiveGroupId] = useState(groups[0]?.id || '')
  const [openPrompts, setOpenPrompts] = useState<Record<string, boolean>>({})

  const activeGroup = useMemo(
    () => groups.find((g) => g.id === activeGroupId) || groups[0],
    [groups, activeGroupId],
  )

  const togglePrompt = (id: string) => {
    setOpenPrompts((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const totalPrompts = groups.reduce((acc, g) => acc + g.prompts.length, 0)

  return (
    <div className="space-y-4">
      {/* Navegação por categoria */}
      <div className="flex flex-wrap gap-2">
        {groups.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setActiveGroupId(g.id)}
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors',
              g.id === activeGroup?.id
                ? 'bg-[#B4552D] text-white border-[#B4552D]'
                : 'bg-white text-[#1C1C1C] border-[#E2DDD2] hover:border-[#B4552D]',
            )}
          >
            {g.title}
          </button>
        ))}
      </div>

      {activeGroup && (
        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xs text-[#6B675F]">{activeGroup.description}</p>
            <span className="text-[10px] font-semibold text-[#8A857B] whitespace-nowrap">
              {activeGroup.prompts.length} de {totalPrompts}
            </span>
          </div>

          {activeGroup.prompts.map((p) => (
            <div key={p.id} className="border border-[#E2DDD2] rounded-xl bg-white overflow-hidden">
              <button
                type="button"
                onClick={() => togglePrompt(p.id)}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#F8F6F1] transition-colors"
              >
                <div className="min-w-0">
                  <span className="block text-sm font-semibold text-[#1C1C1C]">{p.title}</span>
                  <span className="block text-[11px] text-[#6B675F] truncate">{p.useFor}</span>
                </div>
                <ChevronDown
                  className={cn(
                    'w-4 h-4 text-[#8A857B] shrink-0 transition-transform',
                    openPrompts[p.id] && 'rotate-180',
                  )}
                />
              </button>
              {openPrompts[p.id] && (
                <div className="px-4 pb-4 pt-1 border-t border-[#F0EDE6]">
                  <PromptCard
                    prompt={p}
                    values={valuesByPrompt[p.id] || getValues(p)}
                    onSlotChange={(label, value) => onSlotChange(p.id, label, value)}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
