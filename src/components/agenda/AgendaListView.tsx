// Visualização em lista (agrupada por dia) da agenda Google.
import { CalendarDays, MapPin, Users } from 'lucide-react'
import type { AgendaEvent } from '@/services/googleCalendarService'
import { WEEKDAY_LABELS, isSameDay, formatTimeBr } from './agendaDates'

const formatDayLabel = (d: Date): string => {
  const today = new Date()
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const base = `${WEEKDAY_LABELS[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
  if (isSameDay(d, today)) return `${base} • Hoje`
  if (isSameDay(d, tomorrow)) return `${base} • Amanhã`
  return base
}

export function AgendaListView({ events }: { events: AgendaEvent[] }) {
  if (events.length === 0) {
    return (
      <div className="p-10 text-center border border-dashed border-slate-200 rounded-2xl bg-white">
        <CalendarDays className="w-8 h-8 text-slate-400 mx-auto mb-2" />
        <p className="text-xs font-semibold text-slate-700">Nenhum compromisso neste mês</p>
        <p className="text-[11px] text-slate-500 mt-0.5">
          Os eventos criados aqui aparecem no Google Calendar da conta conectada.
        </p>
      </div>
    )
  }

  const byDay = new Map<string, { day: Date; events: AgendaEvent[] }>()
  for (const ev of events) {
    if (!ev.start) continue
    const key = ev.start.toDateString()
    if (!byDay.has(key)) byDay.set(key, { day: ev.start, events: [] })
    byDay.get(key)!.events.push(ev)
  }

  return (
    <div className="space-y-3">
      {Array.from(byDay.values()).map(({ day, events: dayEvents }) => (
        <div
          key={day.toISOString()}
          className="bg-white border border-slate-200 rounded-xl overflow-hidden"
        >
          <div className="px-3 py-2 bg-slate-50 border-b border-slate-100 text-[11px] font-bold text-slate-700 uppercase tracking-wide">
            {formatDayLabel(day)}
          </div>
          <div className="divide-y divide-slate-100">
            {dayEvents.map((ev) => (
              <div
                key={ev.id}
                className="px-3 py-2.5 flex items-start gap-3 hover:bg-slate-50/60 transition-colors"
              >
                <div className="shrink-0 w-24 text-[11px] font-semibold text-slate-600 pt-0.5">
                  {ev.allDay ? 'Dia inteiro' : formatTimeBr(ev.start!)}
                  {ev.allDay && ev.start && (
                    <div className="text-[10px] text-slate-400 font-normal">
                      {formatTimeBr(ev.start)}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-800 truncate">{ev.title}</p>
                  {ev.location && (
                    <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" /> {ev.location}
                    </p>
                  )}
                  {ev.description && (
                    <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                      {ev.description}
                    </p>
                  )}
                  {ev.attendees.length > 0 && (
                    <p className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                      <Users className="w-3 h-3" /> {ev.attendees.join(', ')}
                    </p>
                  )}
                </div>
                {ev.htmlLink && (
                  <a
                    href={ev.htmlLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] text-blue-600 hover:underline shrink-0 pt-0.5"
                  >
                    Abrir no Google
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
