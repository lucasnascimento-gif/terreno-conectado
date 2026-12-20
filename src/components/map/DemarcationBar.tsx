// Barra mostrada durante a demarcação por cliques: pontos, perímetro, área,
// Concluir / Desfazer / Cancelar, e uma faixa de instrução no topo do mapa.
import { Check, MapPin, Undo2, X } from 'lucide-react'
import { formatM2, formatMeters, type GeoMeasurement } from '@/lib/geoMeasure'

interface DemarcationBarProps {
  pointsCount: number
  lineLength: number
  measurement: GeoMeasurement | null
  onFinish: () => void
  onUndo: () => void
  onCancel: () => void
}

export function DemarcationBar({
  pointsCount,
  lineLength,
  measurement,
  onFinish,
  onUndo,
  onCancel,
}: DemarcationBarProps) {
  return (
    <div className="flex items-center gap-1.5 h-8 pl-2 pr-1 rounded-lg bg-yellow-300/25 border border-yellow-500/50">
      <span className="flex items-center gap-1 text-[11px] font-bold text-brand-grafite whitespace-nowrap">
        <span className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse" />
        {pointsCount} {pointsCount === 1 ? 'ponto' : 'pontos'}
      </span>
      {pointsCount >= 2 && (
        <span className="px-1.5 py-0.5 rounded-md bg-white/80 border border-brand-line text-[10px] font-semibold text-brand-grafite whitespace-nowrap">
          {formatMeters(measurement?.perimeter_m ?? lineLength)}
        </span>
      )}
      {measurement && (
        <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-300 text-[10px] font-bold text-emerald-800 whitespace-nowrap">
          {formatM2(measurement.area_sqm)}
        </span>
      )}
      <button
        type="button"
        onClick={onFinish}
        disabled={pointsCount < 3}
        className="h-6 px-2 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-[11px] font-bold flex items-center gap-1"
        title="Concluir a área (Enter)"
      >
        <Check className="w-3 h-3" /> Concluir
      </button>
      <button
        type="button"
        onClick={onUndo}
        className="h-6 px-2 rounded-md hover:bg-white/60 text-brand-grafite text-[11px] font-semibold flex items-center gap-1"
        title="Desfazer o último ponto (Backspace)"
      >
        <Undo2 className="w-3 h-3" /> Desfazer
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="h-6 w-6 rounded-md hover:bg-red-100 text-red-600 flex items-center justify-center"
        title="Cancelar a demarcação (Esc)"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}

export function DemarcationHint({ pointsCount }: { pointsCount: number }) {
  const text =
    pointsCount === 0
      ? 'Clique no mapa para marcar o primeiro ponto do terreno'
      : pointsCount < 3
        ? 'Continue clicando no contorno do terreno (mínimo de 3 pontos)'
        : 'Clique no primeiro ponto (verde) ou em "Concluir" para fechar a área'
  return (
    <div className="absolute top-[calc(var(--map-toolbar-bottom,64px)+68px)] left-1/2 -translate-x-1/2 z-[1000] pointer-events-none flex items-center gap-2 px-4 py-2 rounded-full bg-brand-grafite/90 text-yellow-200 text-xs font-semibold shadow-lg backdrop-blur">
      <MapPin className="w-3.5 h-3.5 text-yellow-300" />
      <span>{text}</span>
    </div>
  )
}
