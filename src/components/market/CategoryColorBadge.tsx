// Bolinha colorida da categoria (dropdowns, filtros e listas) e badge completa
// (tabelas de vendas, ficha do empreendimento e popup do mapa). A cor vem da
// constante compartilhada em developmentCategoryColors.ts.
import { cn } from '@/lib/utils'
import { getDevelopmentCategoryColor } from '@/lib/developmentCategoryColors'

export function CategoryDot({
  category,
  className,
}: {
  category?: string | null
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      className={cn('inline-block w-2 h-2 rounded-full shrink-0', className)}
      style={{ backgroundColor: getDevelopmentCategoryColor(category) }}
    />
  )
}

export function CategoryBadge({
  category,
  className,
}: {
  category?: string | null
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border max-w-full',
        className,
      )}
      style={{
        color: getDevelopmentCategoryColor(category),
        borderColor: `${getDevelopmentCategoryColor(category)}55`,
        backgroundColor: `${getDevelopmentCategoryColor(category)}14`,
      }}
    >
      <CategoryDot category={category} className="w-1.5 h-1.5" />
      <span className="truncate">{category || 'Sem categoria'}</span>
    </span>
  )
}
