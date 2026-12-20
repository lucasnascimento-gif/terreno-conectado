// Cabeçalho de navegação da agenda Google (mês/semana/lista).
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  LayoutList,
  Columns3,
  RefreshCw,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { AgendaViewMode } from './agendaDates'

const VIEW_LABELS: { id: AgendaViewMode; label: string; icon: typeof CalendarDays }[] = [
  { id: 'month', label: 'Mês', icon: CalendarDays },
  { id: 'week', label: 'Semana', icon: Columns3 },
  { id: 'list', label: 'Lista', icon: LayoutList },
]

export function AgendaHeader({
  view,
  onViewChange,
  periodLabel,
  onPrev,
  onNext,
  onToday,
  onRefresh,
  refreshing,
  canEdit,
  onNew,
}: {
  view: AgendaViewMode
  onViewChange: (v: AgendaViewMode) => void
  periodLabel: string
  onPrev: () => void
  onNext: () => void
  onToday: () => void
  onRefresh: () => void
  refreshing: boolean
  canEdit: boolean
  onNew: () => void
}) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden bg-white">
          <Button variant="ghost" size="sm" onClick={onPrev} className="h-8 w-8 p-0">
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onToday}
            className="h-8 text-xs font-semibold border-x border-slate-200 rounded-none"
          >
            Hoje
          </Button>
          <Button variant="ghost" size="sm" onClick={onNext} className="h-8 w-8 p-0">
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
        <div className="text-sm font-bold text-slate-900 min-w-40">{periodLabel}</div>
        <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden bg-white">
          {VIEW_LABELS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => onViewChange(id)}
              className={`px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1 transition-colors ${
                view === id ? 'bg-brand-terracota text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={refreshing}
          className="h-8 text-xs gap-1"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
        </Button>
      </div>
      {canEdit && (
        <Button
          size="sm"
          onClick={onNew}
          className="text-xs h-8 gap-1.5 bg-brand-terracota hover:bg-brand-terracota-hover text-white shadow-2xs"
        >
          + Novo compromisso
        </Button>
      )}
    </div>
  )
}
