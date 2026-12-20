import { cn } from '@/lib/utils'

interface LogoMarkProps {
  className?: string
  /** Cor dos traços (quadrados + linha). Padrão: grafite oficial da marca. */
  strokeColor?: string
  /** Cor do ponto final da linha. Padrão: terracota oficial da marca (#B4552D). */
  dotColor?: string
  title?: string
}

/**
 * Marca "Terreno Conectado": quadrado delimitado por linhas finas,
 * dividido por uma linha vertical, com uma linha horizontal que se estende
 * para fora e termina num ponto terracota sólido (#B4552D).
 */
export function LogoMark({
  className,
  strokeColor = '#1C1C1C',
  dotColor = '#B4552D',
  title,
}: LogoMarkProps) {
  return (
    <svg
      viewBox="0 0 40 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={title ?? 'Terreno Conectado'}
      className={cn('shrink-0', className)}
    >
      {title ? <title>{title}</title> : null}
      <rect x="0.75" y="0.75" width="26.5" height="26.5" stroke={strokeColor} strokeWidth="1.5" />
      <line x1="9.5" y1="0" x2="9.5" y2="28" stroke={strokeColor} strokeWidth="1.5" />
      <line x1="9.5" y1="16" x2="34.5" y2="16" stroke={strokeColor} strokeWidth="1.5" />
      <circle cx="36.5" cy="16" r="2.6" fill={dotColor} />
    </svg>
  )
}

/** Slogan oficial da marca, exibido junto ao wordmark em usos institucionais. */
export const BRAND_SLOGAN = 'Conectamos potencial. Revelamos valor'

/** Logo completa: marca + tipografia espaçada + slogan. */
export function LogoLockup({
  className,
  compact = false,
  inverse = false,
}: {
  className?: string
  compact?: boolean
  inverse?: boolean
}) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <LogoMark
        className="h-7 w-auto"
        strokeColor={inverse ? '#F2EFE8' : '#1C1C1C'}
        dotColor="#B4552D"
      />
      <div className="flex flex-col">
        <span
          className={cn(
            'font-semibold uppercase tracking-[0.35em] leading-tight',
            inverse ? 'text-brand-papel' : 'text-brand-grafite',
            compact ? 'text-sm' : 'text-base',
          )}
        >
          Terreno
          <br />
          Conectado
        </span>
        {!compact ? (
          <span
            className={cn(
              'mt-1 text-[10px] tracking-wide',
              inverse ? 'text-brand-papel/70' : 'text-brand-grafite/60',
            )}
          >
            {BRAND_SLOGAN}
          </span>
        ) : null}
      </div>
    </div>
  )
}
