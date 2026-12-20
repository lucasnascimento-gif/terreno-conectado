// Badge discreto da região (Norte/Sul/Leste/Oeste/Centro) do empreendimento.
// Paleta do rebrand: contorno grafite translúcido sobre fundo papel.
import { cn } from '@/lib/utils'
import { isKnownDevelopmentRegion } from '@/lib/developmentRegions'

export function RegionBadge({ region, className }: { region?: string | null; className?: string }) {
  if (!isKnownDevelopmentRegion(region)) return null
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium border border-brand-line-strong bg-brand-papel-light text-brand-grafite whitespace-nowrap',
        className,
      )}
      title={`Região ${region}`}
    >
      {region}
    </span>
  )
}
