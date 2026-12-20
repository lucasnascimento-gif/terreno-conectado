// Cálculos de data para a agenda (mês/semana/lista) — local time, sem dependências.
export type AgendaViewMode = 'month' | 'week' | 'list'

export const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

export const startOfDay = (d: Date): Date => {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

export const endOfDay = (d: Date): Date => {
  const x = new Date(d)
  x.setHours(23, 59, 59, 999)
  return x
}

export const addDays = (d: Date, n: number): Date => {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

export const addMonths = (d: Date, n: number): Date => {
  const x = new Date(d.getFullYear(), d.getMonth() + n, 1)
  return x
}

export const startOfWeek = (d: Date): Date => addDays(startOfDay(d), -d.getDay())

export const endOfWeek = (d: Date): Date => endOfDay(addDays(startOfWeek(d), 6))

export const MONTH_LABELS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

export const isSameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate()

export const formatTimeBr = (d: Date): string =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

export const formatEventTimeLabel = (ev: {
  start: Date | null
  end: Date | null
  allDay: boolean
}): string => {
  if (!ev.start) return ''
  if (ev.allDay) return 'Dia inteiro'
  const end =
    ev.end && !isSameDay(ev.start, ev.end)
      ? ` – ${formatDateShort(ev.end)}`
      : ev.end
        ? ` – ${formatTimeBr(ev.end)}`
        : ''
  return `${formatDateShort(ev.start)} ${formatTimeBr(ev.start)}${end}`
}

const formatDateShort = (d: Date): string =>
  `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`

/** 42 células (6 semanas) cobrindo o mês visível, domingo como primeiro dia. */
export const monthGridCells = (anchor: Date): Date[] => {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1)
  const gridStart = startOfWeek(first)
  return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
}

/** Rótulo do período: "Novembro 2025" / "24 – 30 nov 2025" / "Nov 2025". */
export const periodLabel = (view: AgendaViewMode, anchor: Date): string => {
  if (view === 'month') {
    return `${MONTH_LABELS[anchor.getMonth()]} ${anchor.getFullYear()}`
  }
  if (view === 'list') {
    return `${MONTH_LABELS[anchor.getMonth()]} ${anchor.getFullYear()}`
  }
  const s = startOfWeek(anchor)
  const e = endOfWeek(anchor)
  if (s.getMonth() === e.getMonth()) {
    return `${s.getDate()} – ${e.getDate()} ${MONTH_LABELS[e.getMonth()].slice(0, 3).toLowerCase()} ${e.getFullYear()}`
  }
  return `${s.getDate()} ${MONTH_LABELS[s.getMonth()].slice(0, 3).toLowerCase()} – ${e.getDate()} ${MONTH_LABELS[e.getMonth()].slice(0, 3).toLowerCase()} ${e.getFullYear()}`
}

/** Intervalo buscado no Google para a visão atual (com margem no mês). */
export const visibleRange = (view: AgendaViewMode, anchor: Date): { start: Date; end: Date } => {
  if (view === 'month') {
    const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1)
    return {
      start: startOfWeek(first),
      end: endOfWeek(new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0)),
    }
  }
  if (view === 'week') {
    return { start: startOfWeek(anchor), end: endOfWeek(anchor) }
  }
  // lista: mês inteiro
  return {
    start: new Date(anchor.getFullYear(), anchor.getMonth(), 1),
    end: endOfDay(new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0)),
  }
}
