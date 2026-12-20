// Grade mensal e semanal da agenda Google (intervalos de 1h, arrastar não suportado).
import type { AgendaEvent } from '@/services/googleCalendarService'
import {
  WEEKDAY_LABELS,
  monthGridCells,
  addDays,
  startOfWeek,
  endOfWeek,
  startOfDay,
  isSameDay,
  formatTimeBr,
} from './agendaDates'

interface DayEvent {
  ev: AgendaEvent
  startHour: number
  endHour: number
  allDay: boolean
}

const toDayEvent = (ev: AgendaEvent, day: Date): DayEvent | null => {
  if (!ev.start) return null
  if (!isSameDay(ev.start, day)) {
    // evento multidiário: aparece em todos os dias que ele cobre
    if (!(ev.end && ev.start < day && ev.end >= startOfDay(day))) return null
  }
  if (ev.allDay) return { ev, startHour: 0, endHour: 24, allDay: true }
  const startHour = ev.start.getHours() + ev.start.getMinutes() / 60
  const end = ev.end ?? new Date(ev.start.getTime() + 3600000)
  const endHour = Math.max(startHour + 0.5, end.getHours() + end.getMinutes() / 60)
  return { ev, startHour, endHour, allDay: false }
}

const HOUR_H = 44 // px por hora na grade

const DayEventsList = ({ events }: { events: DayEvent[] }) => (
  <div className="px-1.5 py-1 space-y-1 min-h-6">
    {events.map(({ ev }) => (
      <div
        key={ev.id}
        title={ev.title}
        className="text-[10px] leading-tight px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 border border-blue-200 truncate font-medium"
      >
        {ev.allDay ? '' : `${formatTimeBr(ev.start!)} `}
        {ev.title}
      </div>
    ))}
  </div>
)

export function AgendaMonthGrid({
  events,
  anchor,
  onDayClick,
}: {
  events: AgendaEvent[]
  anchor: Date
  onDayClick?: (day: Date) => void
}) {
  const cells = monthGridCells(anchor)
  const today = new Date()

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
        {WEEKDAY_LABELS.map((w) => (
          <div
            key={w}
            className="text-center text-[10px] font-bold text-slate-500 py-1.5 uppercase tracking-wide"
          >
            {w}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((day) => {
          const dayEvents = events
            .map((ev) => toDayEvent(ev, day))
            .filter((x): x is DayEvent => x !== null)
            .sort((a, b) => a.startHour - b.startHour)
          const isToday = isSameDay(day, today)
          const isCurrentMonth = day.getMonth() === anchor.getMonth()
          return (
            <div
              key={day.toISOString()}
              onClick={onDayClick ? () => onDayClick(day) : undefined}
              role={onDayClick ? 'button' : undefined}
              className={`min-h-24 border-b border-r border-slate-100 ${isCurrentMonth ? '' : 'bg-slate-50/50'} max-h-48 overflow-y-auto ${onDayClick ? 'cursor-pointer hover:bg-blue-50/40 transition-colors' : ''}`}
            >
              <div
                className={`text-[10px] font-semibold pt-1 px-1.5 ${isToday ? 'text-blue-700' : isCurrentMonth ? 'text-slate-700' : 'text-slate-400'}`}
              >
                <span
                  className={
                    isToday
                      ? 'bg-brand-terracota text-white rounded-full w-5 h-5 inline-flex items-center justify-center'
                      : ''
                  }
                >
                  {day.getDate()}
                </span>
              </div>
              <DayEventsList events={dayEvents} />
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function AgendaWeekGrid({ events, anchor }: { events: AgendaEvent[]; anchor: Date }) {
  const weekStart = startOfWeek(anchor)
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const today = new Date()
  const hours = Array.from({ length: 24 }, (_, i) => i)

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="grid grid-cols-[44px_repeat(7,1fr)] border-b border-slate-200 bg-slate-50">
        <div />
        {days.map((day) => (
          <div key={day.toISOString()} className="text-center py-1.5 border-l border-slate-100">
            <div className="text-[10px] font-bold text-slate-500 uppercase">
              {WEEKDAY_LABELS[day.getDay()]}
            </div>
            <div
              className={`text-xs font-bold ${isSameDay(day, today) ? 'text-blue-700' : 'text-slate-800'}`}
            >
              {day.getDate()}
            </div>
          </div>
        ))}
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[640px] relative">
          {hours.map((h) => (
            <div
              key={h}
              className="grid grid-cols-[44px_repeat(7,1fr)] border-b border-slate-100"
              style={{ height: HOUR_H }}
            >
              <div className="text-[9px] text-slate-400 text-right pr-1 -mt-1 select-none">
                {String(h).padStart(2, '0')}h
              </div>
              {days.map((day) => (
                <div key={`${day.toISOString()}-${h}`} className="border-l border-slate-100" />
              ))}
            </div>
          ))}
          {days.map((day, dayIdx) => {
            const dayEvents = events
              .map((ev) => toDayEvent(ev, day))
              .filter((x): x is DayEvent => x !== null)
            return (
              <div
                key={`col-${day.toISOString()}`}
                className="absolute top-0 bottom-0"
                style={{
                  left: `calc(44px + ${dayIdx} * ((100% - 44px) / 7))`,
                  width: `calc((100% - 44px) / 7)`,
                }}
              >
                {dayEvents
                  .filter((de) => de.allDay)
                  .map(({ ev }) => (
                    <div
                      key={ev.id}
                      className="mx-1 mt-1 text-[10px] px-1 py-0.5 rounded bg-blue-100 text-blue-800 border border-blue-200 truncate font-medium"
                    >
                      ☀ {ev.title}
                    </div>
                  ))}
                {dayEvents
                  .filter((de) => !de.allDay)
                  .map(({ ev, startHour, endHour }) => (
                    <div
                      key={ev.id}
                      title={ev.title}
                      className="absolute left-0.5 right-0.5 rounded bg-brand-terracota/90 text-white text-[10px] px-1 py-0.5 overflow-hidden font-medium"
                      style={{
                        top: `${startHour * HOUR_H}px`,
                        height: `${Math.max(endHour - startHour, 0.5) * HOUR_H - 2}px`,
                      }}
                    >
                      <div className="truncate font-semibold">
                        {formatTimeBr(ev.start!)} {ev.title}
                      </div>
                    </div>
                  ))}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export const _unusedWeekEnd = endOfWeek
