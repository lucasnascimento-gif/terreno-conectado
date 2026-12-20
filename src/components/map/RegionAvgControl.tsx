// Controle do painel do mapa para ligar/desligar os marcos de média de R$/m²
// por Região. Visual alinhado ao DevelopmentsMapLayerControl (paleta rebrand).
import { CircleDashed, Eye, EyeOff } from 'lucide-react'

interface RegionAvgControlProps {
  visible: boolean
  onToggleVisible: () => void
  regionsCount: number
  developmentsCount: number
}

export function RegionAvgControl({
  visible,
  onToggleVisible,
  regionsCount,
  developmentsCount,
}: RegionAvgControlProps) {
  return (
    <button
      type="button"
      onClick={onToggleVisible}
      className={`h-10 px-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap border shadow-md backdrop-blur ${
        visible
          ? 'bg-brand-terracota/12 border-brand-terracota/40 text-brand-terracota'
          : 'bg-brand-papel-light/95 border-brand-line text-brand-grafite-muted hover:text-brand-grafite'
      }`}
      title={
        visible
          ? `Ocultar marcos de média por região (${developmentsCount} empreendimentos)`
          : `Exibir marcos de média de R$/m² por região (${developmentsCount} empreendimentos)`
      }
    >
      <CircleDashed className="w-3.5 h-3.5 text-brand-terracota" />
      <span className="hidden sm:inline">Média por Região</span>
      <span className="sm:hidden">Região</span>
      <span className="text-[10px] font-mono opacity-70">({regionsCount})</span>
      {visible ? (
        <Eye className="w-3 h-3 text-brand-terracota" />
      ) : (
        <EyeOff className="w-3 h-3 text-brand-grafite-muted" />
      )}
    </button>
  )
}
