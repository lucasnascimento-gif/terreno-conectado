// Painel "Terrenos neste local": ao clicar num ponto do mapa, lista todos os
// terrenos cujas áreas demarcadas cobrem aquele ponto, do mais recente para o
// mais antigo (o mesmo terreno pode ter chegado mais de uma vez).
import { ExternalLink, MapPin, X } from 'lucide-react'
import type { Land, Stage } from '@/types/crm'

export interface PointLandEntry {
  land: Land
  areaLabels: string[]
}

interface PointLandsPanelProps {
  entries: PointLandEntry[]
  stageById: Record<string, Stage>
  onOpenLand: (land: Land) => void
  onClose: () => void
}

function formatDate(value: string): string {
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('pt-BR')
}

export function PointLandsPanel({ entries, stageById, onOpenLand, onClose }: PointLandsPanelProps) {
  return (
    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-[1000] w-[calc(100%-1.5rem)] max-w-md rounded-2xl bg-brand-papel-light/95 backdrop-blur border border-brand-line shadow-xl">
      <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-brand-line">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-brand-terracota" />
          <span className="text-xs font-bold text-brand-grafite">
            {entries.length === 1
              ? '1 terreno neste local'
              : `${entries.length} terrenos neste local · mais recente primeiro`}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-6 h-6 rounded-md hover:bg-brand-papel flex items-center justify-center text-brand-grafite-muted"
          title="Fechar"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <ul className="max-h-64 overflow-y-auto p-2 space-y-1.5">
        {entries.map(({ land, areaLabels }) => {
          const stage = land.stage_id ? stageById[land.stage_id] : undefined
          const date = formatDate(land.created)
          return (
            <li
              key={land.id}
              className="flex items-center gap-2 rounded-xl bg-white/70 border border-brand-line px-3 py-2"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-brand-grafite truncate" title={land.name}>
                  <span className="mr-1 font-mono text-[11px] text-brand-terracota">
                    {land.code}
                  </span>
                  {land.name}
                </p>
                <p className="text-[11px] text-brand-grafite-muted truncate">
                  {[land.city, stage?.name, date && `cadastrado em ${date}`]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                {areaLabels.length > 0 && (
                  <p className="text-[10px] text-brand-grafite-muted truncate">
                    Área: {areaLabels.join(', ')}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onOpenLand(land)}
                className="h-8 px-2.5 shrink-0 rounded-lg bg-brand-terracota hover:bg-brand-terracota-hover text-white text-[11px] font-bold flex items-center gap-1"
              >
                <ExternalLink className="w-3 h-3" /> Ir para o card
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
