// Google Calendar — integração DESATIVADA após a saída do Skip.
// Os conectores do Skip não existem mais; para reativar, implemente um login
// Google (OAuth) próprio e substitua `execute` abaixo. O restante do código
// (normalização de eventos, filtros) foi mantido para essa reativação.

export type ConnectorStatus = 'connected' | 'not_connected' | 'expired'

export const GOOGLE_CALENDAR_ENABLED = false

interface ExecuteResult {
  successful: boolean
  data: unknown
  error: string | null
}

async function execute(_action: string, _args: Record<string, unknown>): Promise<ExecuteResult> {
  return {
    successful: false,
    data: null,
    error: 'Integração com o Google Agenda desativada nesta versão.',
  }
}

export const GOOGLE_CALENDAR_TOOLKIT = 'googlecalendar'

export interface AgendaEvent {
  id: string
  title: string
  description: string
  location: string
  start: Date | null
  end: Date | null
  allDay: boolean
  attendees: string[]
  htmlLink: string
}

export interface CreateEventInput {
  title: string
  description?: string
  location?: string
  /** YYYY-MM-DD */
  date: string
  /** HH:mm — vazio cria evento de dia inteiro */
  time?: string
  /** HH:mm */
  endTime?: string
  attendees?: string[]
}

export interface ListEventsOptions {
  start: Date
  end: Date
  maxResults?: number
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const unexpected = (what: string, data: unknown): never => {
  const keys = isRecord(data) ? Object.keys(data).join(', ') : typeof data
  throw new Error(`Resposta inesperada do Google Calendar (${what}): ${keys}`)
}

const pickString = (raw: Record<string, unknown>, keys: string[]): string => {
  for (const k of keys) {
    const v = raw[k]
    if (typeof v === 'string' && v.trim()) return v
  }
  return ''
}

const parseDate = (raw: Record<string, unknown>, keys: string[]): Date | null => {
  for (const k of keys) {
    const v = raw[k]
    if (typeof v === 'string' && v.trim()) {
      const d = new Date(v)
      if (!Number.isNaN(d.getTime())) return d
    }
  }
  return null
}

const parseAttendees = (value: unknown): string[] => {
  if (!Array.isArray(value)) return []
  return value
    .map((a) => {
      if (typeof a === 'string') return a.trim()
      if (isRecord(a)) return pickString(a, ['email', 'email_address', 'display_email'])
      return ''
    })
    .filter(Boolean)
}

// O Google devolve {start:{dateTime|date}}; o connector pode achatar para
// start_datetime/start_date. Aceitamos as duas formas.
const normalizeEvent = (raw: unknown): AgendaEvent | null => {
  if (!isRecord(raw)) return null
  const startSub = isRecord(raw.start) ? raw.start : {}
  const endSub = isRecord(raw.end) ? raw.end : {}

  const startDateTime =
    parseDate(raw, ['start_datetime', 'start_date_time']) ??
    parseDate(startSub, ['dateTime', 'datetime', 'date_time'])
  const startDateStr = pickString(raw, ['start_date']) || pickString(startSub, ['date'])
  const allDay = !startDateTime && Boolean(startDateStr)

  const start = startDateTime ?? (startDateStr ? parseDate({ d: startDateStr }, ['d']) : null)

  let end =
    parseDate(raw, ['end_datetime', 'end_date_time']) ??
    parseDate(endSub, ['dateTime', 'datetime', 'date_time']) ??
    (pickString(raw, ['end_date']) || pickString(endSub, ['date'])
      ? parseDate({ d: pickString(raw, ['end_date']) || pickString(endSub, ['date']) }, ['d'])
      : null)
  if (!end && start) {
    end = allDay ? start : new Date(start.getTime() + 60 * 60 * 1000)
  }

  const id = pickString(raw, ['id', 'event_id']) || (typeof raw.id === 'string' ? raw.id : '')
  return {
    id,
    title: pickString(raw, ['summary', 'title', 'name']) || '(sem título)',
    description: pickString(raw, ['description', 'details']),
    location: pickString(raw, ['location', 'place']),
    start,
    end,
    allDay,
    attendees: parseAttendees(raw.attendees),
    htmlLink: pickString(raw, ['htmlLink', 'html_link', 'link', 'url']),
  }
}

// A lista pode vir em {items:[...]}, {event_data:[...]}, {event_data:{event_data:[...]}}
// ou como array puro — verificado na ordem; o que não encaixa é um erro, nunca lista vazia.
const extractEventArray = (data: unknown): unknown[] => {
  if (Array.isArray(data)) return data
  if (!isRecord(data)) return unexpected('lista de eventos', data)
  // O wrapper pode vir como {response_data:{items|event_data:[...]}}
  const wrapper = isRecord(data.response_data) ? data.response_data : null
  if (wrapper) {
    const inner = extractEventArray(wrapper)
    return inner.length > 0 || Object.keys(wrapper).length > 0 ? inner : []
  }
  for (const key of ['items', 'event_data', 'events', 'results', 'data']) {
    const v = data[key]
    if (Array.isArray(v)) return v
    if (isRecord(v) && Array.isArray(v.event_data)) return v.event_data
    if (isRecord(v) && Array.isArray(v.items)) return v.items
  }
  return unexpected('lista de eventos', data)
}

const rfc3339 = (d: Date): string => d.toISOString()

/** Status da conexão Google Calendar do usuário logado. */
export async function getGoogleCalendarStatus(): Promise<ConnectorStatus> {
  return 'not_connected'
}

/** Lista eventos da agenda principal do usuário dentro do intervalo informado. */
export async function listCalendarEvents({
  start,
  end,
  maxResults = 250,
}: ListEventsOptions): Promise<AgendaEvent[]> {
  const r = await execute('GOOGLECALENDAR_EVENTS_LIST', {
    calendarId: 'primary',
    timeMin: rfc3339(start),
    timeMax: rfc3339(end),
    singleEvents: true,
    orderBy: 'startTime',
    maxResults,
  })
  if (!r.successful) {
    throw new Error(r.error ?? 'Falha ao ler os eventos do Google Calendar')
  }
  const arr = extractEventArray(r.data)
  const events: AgendaEvent[] = []
  for (const raw of arr) {
    const ev = normalizeEvent(raw)
    // Sem data válida o evento não tem onde aparecer: registramos o problema
    // em vez de descobrir silenciosamente depois.
    if (!ev) continue
    if (!ev.start) {
      console.warn('Evento do Google Calendar sem data utilizável:', Object.keys(raw))
      continue
    }
    if (ev.start < start || ev.start > end) continue
    events.push(ev)
  }
  return events.sort((a, b) => (a.start?.getTime() ?? 0) - (b.start?.getTime() ?? 0))
}

/** Filtra eventos vinculados a um terreno (id ou código/nome no título/descrição). */
export function findEventsForLand(
  events: AgendaEvent[],
  land: { id: string; code: string; name: string },
): AgendaEvent[] {
  const tokens = [land.id, land.code, land.name]
    .map((t) => (t ?? '').toString().trim().toLowerCase())
    .filter(Boolean)
  if (tokens.length === 0) return []
  return events.filter((ev) => {
    const haystack = `${ev.title} ${ev.description}`.toLowerCase()
    return tokens.some((t) => haystack.includes(t))
  })
}

/** Cria um evento na agenda principal do usuário conectado. */
export async function createCalendarEvent(input: CreateEventInput): Promise<AgendaEvent | null> {
  const allDay = !input.time
  const startDate = new Date(`${input.date}T${input.time || '09:00'}:00`)
  if (Number.isNaN(startDate.getTime())) throw new Error('Data ou horário inválido')

  let endDatetime: string | undefined
  let endDate: string | undefined
  if (!allDay) {
    const endSource = input.endTime
      ? new Date(`${input.date}T${input.endTime}:00`)
      : new Date(startDate.getTime() + 60 * 60 * 1000)
    endDatetime = rfc3339(
      Number.isNaN(endSource.getTime()) ? new Date(startDate.getTime() + 3600000) : endSource,
    )
  } else {
    const nextDay = new Date(startDate.getTime() + 24 * 60 * 60 * 1000)
    endDate = nextDay.toISOString().slice(0, 10)
  }

  const args: Record<string, unknown> = {
    calendar_id: 'primary',
    summary: input.title,
    description: input.description || undefined,
    location: input.location || undefined,
    send_updates: 'all',
  }
  if (allDay) {
    args.start_date = input.date
    args.end_date = endDate
  } else {
    args.start_datetime = rfc3339(startDate)
    args.end_datetime = endDatetime
  }
  if (input.attendees && input.attendees.length > 0) {
    args.attendees = input.attendees
  }

  const r = await execute('GOOGLECALENDAR_CREATE_EVENT', args)
  if (!r.successful) {
    throw new Error(r.error ?? 'Falha ao criar o evento no Google Calendar')
  }
  if (!isRecord(r.data)) return null
  const payload = isRecord(r.data.response_data)
    ? r.data.response_data
    : isRecord(r.data.event)
      ? r.data.event
      : r.data
  return normalizeEvent(payload)
}
