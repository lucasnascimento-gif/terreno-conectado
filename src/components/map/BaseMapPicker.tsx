// Seletor do fundo do mapa (satélite, satélite com ruas, escuro, ruas).
import { Check, Layers } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { BASE_MAPS, type BaseMapId } from './basemaps'

interface BaseMapPickerProps {
  value: BaseMapId
  onChange: (id: BaseMapId) => void
}

export function BaseMapPicker({ value, onChange }: BaseMapPickerProps) {
  const current = BASE_MAPS.find((b) => b.id === value) ?? BASE_MAPS[0]
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="h-8 px-3 rounded-lg bg-white/70 border border-brand-line hover:bg-brand-papel text-brand-grafite text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
          title="Escolher o fundo do mapa"
        >
          <Layers className="w-4 h-4 text-brand-terracota" />
          <span className="hidden sm:inline">{current.name}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="z-[1200] w-72 bg-brand-papel-light border-brand-line text-brand-grafite"
      >
        {BASE_MAPS.map((b) => (
          <DropdownMenuItem
            key={b.id}
            onSelect={() => onChange(b.id)}
            className="flex items-start gap-2 py-2 cursor-pointer"
          >
            <span className="w-4 pt-0.5 shrink-0">
              {b.id === value && <Check className="w-4 h-4 text-brand-terracota" />}
            </span>
            <span className="flex flex-col">
              <span className="text-xs font-semibold">{b.name}</span>
              <span className="text-[11px] text-brand-grafite-muted">{b.description}</span>
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
