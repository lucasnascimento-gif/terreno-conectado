// Bloco "Agenda do terreno": eventos do Google Calendar do usuário vinculados ao terreno.
// Vinculação pelo id/nome do terreno no TÍTULO do evento (padrão aceito pelo briefing).
import { useEffect, useState, useCallback } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import {
  getGoogleCalendarStatus,
  listCalendarEvents,
  findEventsForLand,
  type AgendaEvent,
} from '@/services/googleCalendarService'
import { AgendaConnectPrompt } from './AgendaConnectPrompt'
import { CalendarCheck2, CalendarPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { NewEventDialog } from './NewEventDialog'
import { formatEventTimeLabel } from './agendaDates'

export function LandAgendaSection({ land }: { land: { id: string; code: string; name: string } }) {
  const { canEdit, isPartner } = useAuth()
  const [status, setStatus] = useState<string | null>(null)
  const [events, setEvents] = useState<AgendaEvent[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isNewOpen, setIsNewOpen] = useState(false)

  const connected = status === 'connected'

  const refreshStatus = useCallback(() => {
    getGoogleCalendarStatus()
      .then(setStatus)
      .catch(() => setStatus(null))
  }, [])

  useEffect(() => {
    if (isPartner) return
    refreshStatus()
    const onFocus = () => refreshStatus()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [isPartner, refreshStatus])

  const loadEvents = useCallback(async () => {
    if (status !== 'connected') return
    setLoading(true)
    setError(null)
    try {
      // Janela mais ampla: últimos 3 meses e próximos 12, para achar vínculos antigos.
      const now = new Date()
      const start = new Date(now.getFullYear(), now.getMonth() - 3, 1)
      const end = new Date(now.getFullYear() + 1, now.getMonth(), 0)
      const list = await listCalendarEvents({ start, end })
      setEvents(findEventsForLand(list, land))
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }, [status, land])

  useEffect(() => {
    loadEvents()
  }, [loadEvents])

  // Sem a agenda Google ligada, a seção não aparece (não há como conectar por aqui)
  if (isPartner || !connected) return null

  return (
    <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
          <CalendarCheck2 className="w-3.5 h-3.5 text-blue-600" />
          Agenda do terreno
        </h4>
        {connected && canEdit && (
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-[11px] gap-1"
            onClick={() => setIsNewOpen(true)}
          >
            <CalendarPlus className="w-3 h-3" /> Novo
          </Button>
        )}
      </div>

      {!connected ? (
        <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-500">
          Conecte sua conta Google para ver os compromissos deste terreno na agenda.
        </div>
      ) : loading ? (
        <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-500">
          Carregando compromissos…
        </div>
      ) : error ? (
        <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-[11px] text-red-700 font-medium">
          {error}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-500">
          Nenhum compromisso vinculado a este terreno. Crie um evento no Google Calendar com o
          código <strong>{land.code}</strong> ou o nome <strong>{land.name}</strong> no título para
          vinculá-lo aqui.
        </div>
      ) : (
        <div className="space-y-2">
          {events.map((ev) => (
            <div
              key={ev.id}
              className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-start justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-slate-800 truncate">{ev.title}</div>
                <div className="text-[10px] text-slate-500">{formatEventTimeLabel(ev)}</div>
                {ev.location && (
                  <div className="text-[10px] text-slate-400 truncate mt-0.5">📍 {ev.location}</div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {canEdit && (
        <NewEventDialog
          isOpen={isNewOpen}
          onClose={() => setIsNewOpen(false)}
          landContext={{ code: land.code, name: land.name }}
          onCreated={() => {
            void loadEvents()
          }}
        />
      )}
    </div>
  )
}
