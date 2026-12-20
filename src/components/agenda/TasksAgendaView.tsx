// Tela "Tarefas e Agenda": tarefas locais do CRM (inalteradas) + agenda Google do usuário conectado.
// Cada usuário conecta a PRÓPRIA conta (app connector googlecalendar) — nada de OAuth manual.
import { useEffect, useState, useCallback } from 'react'
import type { Land, LandTask } from '@/types/crm'
import { useAuth } from '@/contexts/AuthContext'
import { formatDateBr } from '@/lib/formatters'
import { Button } from '@/components/ui/button'
import { CalendarCheck2 } from 'lucide-react'
import {
  getGoogleCalendarStatus,
  listCalendarEvents,
  type AgendaEvent,
} from '@/services/googleCalendarService'
import { AgendaConnectPrompt } from './AgendaConnectPrompt'
import { AgendaHeader } from './AgendaHeader'
import { AgendaMonthGrid, AgendaWeekGrid } from './AgendaGrids'
import { AgendaListView } from './AgendaListView'
import { NewEventDialog } from './NewEventDialog'
import { periodLabel as buildPeriodLabel, visibleRange, type AgendaViewMode } from './agendaDates'

export function TasksView({
  tasks,
  onRefresh,
  onSelectLand,
  lands,
}: {
  tasks: LandTask[]
  onRefresh: () => Promise<void>
  onSelectLand: (land: Land) => void
  lands: Land[]
}) {
  const { canEdit, isPartner } = useAuth()

  // ---- Tarefas locais (comportamento atual preservado) ----
  const [filterType, setFilterType] = useState('all')

  const filteredTasks = tasks.filter((t) => {
    if (filterType === 'pending') return !t.is_completed
    if (filterType === 'completed') return t.is_completed
    return true
  })

  // ---- Agenda Google ----
  const [gcalStatus, setGcalStatus] = useState<string | null>(null)
  const connected = gcalStatus === 'connected'
  const canUseAgenda = !isPartner && canEdit // Admin/Gestor/Colaborador; Parceiro sem acesso

  const refreshStatus = useCallback(() => {
    getGoogleCalendarStatus()
      .then(setGcalStatus)
      .catch(() => setGcalStatus(null))
  }, [])

  useEffect(() => {
    if (canUseAgenda) refreshStatus()
  }, [canUseAgenda, refreshStatus])

  // Volta da janela de consentimento: revalida o status e carrega os eventos.
  useEffect(() => {
    if (!canUseAgenda) return
    const onFocus = () => refreshStatus()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [canUseAgenda, refreshStatus])

  const [view, setView] = useState<AgendaViewMode>('month')
  const [anchor, setAnchor] = useState(new Date())
  const [events, setEvents] = useState<AgendaEvent[]>([])
  const [loadingEvents, setLoadingEvents] = useState(false)
  const [eventsError, setEventsError] = useState<string | null>(null)
  const [isNewEventOpen, setIsNewEventOpen] = useState(false)
  const [selectedDate, setSelectedDate] = useState<string | undefined>(undefined)

  const loadEvents = useCallback(async (targetView: AgendaViewMode, targetAnchor: Date) => {
    setLoadingEvents(true)
    setEventsError(null)
    try {
      const range = visibleRange(targetView, targetAnchor)
      const list = await listCalendarEvents({ start: range.start, end: range.end })
      setEvents(list)
    } catch (err: unknown) {
      setEventsError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoadingEvents(false)
    }
  }, [])

  // Carrega quando conecta ou quando a visão/período muda.
  useEffect(() => {
    if (gcalStatus === 'connected') loadEvents(view, anchor)
  }, [gcalStatus, view, anchor, loadEvents])

  if (isPartner) return null

  return (
    <div className="space-y-4">
      {/* ---- Cabeçalho ---- */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#1C1C1C] flex items-center gap-2">
            <CalendarCheck2 className="w-5 h-5 text-brand-terracota" />
            Tarefas, Prazos & Agenda ({tasks.length})
          </h2>
          <p className="text-xs text-brand-grafite-muted mt-0.5">
            Lembretes de reuniões, visitas de campo, cobranças de cartório e prazos de análise.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant={filterType === 'all' ? 'default' : 'outline'}
            onClick={() => setFilterType('all')}
            className="text-xs h-8"
          >
            Todas ({tasks.length})
          </Button>
          <Button
            size="sm"
            variant={filterType === 'pending' ? 'default' : 'outline'}
            onClick={() => setFilterType('pending')}
            className="text-xs h-8"
          >
            Pendentes ({tasks.filter((t) => !t.is_completed).length})
          </Button>
          <Button
            size="sm"
            variant={filterType === 'completed' ? 'default' : 'outline'}
            onClick={() => setFilterType('completed')}
            className="text-xs h-8"
          >
            Concluídas
          </Button>
        </div>
      </div>

      {/* ---- Lista de tarefas locais (inalterada) ---- */}
      <div className="space-y-2.5">
        {filteredTasks.length === 0 ? (
          <div className="p-12 text-center border border-dashed border-slate-200 rounded-2xl bg-white">
            <CalendarCheck2 className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-xs text-slate-500">Nenhuma tarefa encontrada para este filtro.</p>
          </div>
        ) : (
          filteredTasks.map((task) => {
            const linkedLand = lands.find((l) => l.id === task.land_id)
            return (
              <div
                key={task.id}
                className="p-3.5 bg-white border border-slate-200 rounded-xl shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                      {task.task_type}
                    </span>
                    <span
                      className={`text-xs font-semibold ${task.is_completed ? 'line-through text-slate-400' : 'text-slate-800'}`}
                    >
                      {task.title}
                    </span>
                  </div>
                  {task.description && (
                    <p className="text-xs text-slate-500 mt-1">{task.description}</p>
                  )}
                  {task.land_code_name && (
                    <button
                      onClick={() => linkedLand && onSelectLand(linkedLand)}
                      className="text-[11px] text-blue-600 hover:underline mt-1 block font-medium"
                    >
                      Terreno: {task.land_code_name}
                    </button>
                  )}
                </div>

                <div className="text-right text-xs shrink-0">
                  <div className="font-semibold text-slate-700">
                    {formatDateBr(task.due_date)} {task.due_time ? `às ${task.due_time}` : ''}
                  </div>
                  <span className="text-[11px] text-slate-400">
                    Resp: {task.assigned_to_name || 'Interno'}
                  </span>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* ---- Agenda Google (cada usuário conecta a própria conta) ---- */}
      {canUseAgenda && (
        <section className="pt-3 border-t border-slate-100">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <CalendarCheck2 className="w-4 h-4 text-blue-600" />
                Agenda Google
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Compromissos da agenda Google do usuário conectado, junto às tarefas do CRM.
              </p>
            </div>
            {connected && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-200">
                Conectado
              </span>
            )}
          </div>

          {!connected ? (
            <AgendaConnectPrompt onConnected={refreshStatus} />
          ) : (
            <div className="space-y-3">
              <AgendaHeader
                view={view}
                onViewChange={setView}
                periodLabel={buildPeriodLabel(view, anchor)}
                onPrev={() =>
                  setAnchor((prev) => {
                    const d = new Date(prev)
                    if (view === 'week') d.setDate(d.getDate() - 7)
                    else d.setMonth(d.getMonth() - 1)
                    return d
                  })
                }
                onNext={() =>
                  setAnchor((prev) => {
                    const d = new Date(prev)
                    if (view === 'week') d.setDate(d.getDate() + 7)
                    else d.setMonth(d.getMonth() + 1)
                    return d
                  })
                }
                onToday={() => setAnchor(new Date())}
                onRefresh={() => loadEvents(view, anchor)}
                refreshing={loadingEvents}
                canEdit={canEdit}
                onNew={() => {
                  setSelectedDate(undefined)
                  setIsNewEventOpen(true)
                }}
              />

              {eventsError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-[11px] text-red-700 font-medium">
                  {eventsError}
                </div>
              )}

              {loadingEvents && events.length === 0 ? (
                <div className="p-10 text-center border border-slate-200 rounded-xl bg-white text-xs text-slate-500">
                  Carregando compromissos da sua agenda Google…
                </div>
              ) : view === 'month' ? (
                <AgendaMonthGrid
                  events={events}
                  anchor={anchor}
                  onDayClick={
                    canEdit
                      ? (d) => {
                          setSelectedDate(
                            `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
                          )
                          setIsNewEventOpen(true)
                        }
                      : undefined
                  }
                />
              ) : view === 'week' ? (
                <AgendaWeekGrid events={events} anchor={anchor} />
              ) : (
                <AgendaListView events={events} />
              )}
            </div>
          )}
        </section>
      )}

      <NewEventDialog
        isOpen={isNewEventOpen}
        onClose={() => setIsNewEventOpen(false)}
        initialDate={selectedDate}
        onCreated={() => {
          loadEvents(view, anchor)
          void onRefresh
        }}
      />
    </div>
  )
}
