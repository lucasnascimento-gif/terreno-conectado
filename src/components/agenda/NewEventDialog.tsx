// Modal de criação de compromisso no Google Calendar do usuário conectado.
import React, { useState } from 'react'
import { Loader2, CalendarPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { createCalendarEvent } from '@/services/googleCalendarService'
import { useToast } from '@/hooks/use-toast'

export interface NewEventDialogProps {
  isOpen: boolean
  onClose: () => void
  /** ISO yyyy-mm-dd — data inicialmente selecionada na grade */
  initialDate?: string
  /** Contexto de terreno para vincular pelo título (regra: id/nome no título) */
  landContext?: { code: string; name: string }
  onCreated: () => void
}

const isValidEmail = (v: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())

export function NewEventDialog({
  isOpen,
  onClose,
  initialDate,
  landContext,
  onCreated,
}: NewEventDialogProps) {
  const { toast } = useToast()
  const today = new Date()
  const defaultDate =
    initialDate ||
    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

  const [title, setTitle] = useState('')
  const [date, setDate] = useState(defaultDate)
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('10:00')
  const [allDay, setAllDay] = useState(false)
  const [location, setLocation] = useState('')
  const [description, setDescription] = useState('')
  const [attendeesText, setAttendeesText] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const reset = () => {
    setTitle('')
    setLocation('')
    setDescription('')
    setAttendeesText('')
    setDate(defaultDate)
    setStartTime('09:00')
    setEndTime('10:00')
    setAllDay(false)
    setError(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!title.trim()) {
      setError('Informe o título do compromisso.')
      return
    }
    if (!date) {
      setError('Informe a data do compromisso.')
      return
    }

    const attendees = attendeesText
      .split(/[;,]/)
      .map((a) => a.trim())
      .filter(Boolean)
    const invalid = attendees.find((a) => !isValidEmail(a))
    if (invalid) {
      setError(`E-mail inválido: ${invalid}`)
      return
    }

    // Regra de vinculação: título leva o código/nome do terreno quando há contexto.
    const finalTitle = landContext
      ? landContext.code
        ? `[${landContext.code}] ${title.trim()}`
        : title.trim()
      : title.trim()

    setSaving(true)
    try {
      await createCalendarEvent({
        title: finalTitle,
        description: description.trim() || undefined,
        location: location.trim() || undefined,
        date,
        time: allDay ? undefined : startTime,
        endTime: allDay || !endTime ? undefined : endTime,
        attendees: attendees.length > 0 ? attendees : undefined,
      })
      toast({ title: 'Compromisso criado no Google Calendar' })
      reset()
      onCreated()
      onClose()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      setError(msg || 'Falha ao criar o evento no Google Calendar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
            <CalendarPlus className="w-4 h-4 text-blue-600" />
            Novo compromisso no Google Calendar
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            {landContext
              ? `O evento é criado na agenda do usuário conectado e vinculado ao terreno ${landContext.code} pelo título.`
              : 'O evento é criado na agenda principal do usuário conectado.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <Label className="text-xs font-medium text-slate-700">Título *</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                landContext ? 'Ex: Visita técnica ao terreno' : 'Ex: Reunião de alinhamento'
              }
              className="h-8 text-xs bg-brand-raised border-brand-line"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-slate-700">Data *</Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-8 text-xs bg-white border-slate-200"
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-slate-700">Início</Label>
              <Input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="h-8 text-xs bg-white border-slate-200"
                disabled={allDay}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-slate-700">Fim</Label>
              <Input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="h-8 text-xs bg-white border-slate-200"
                disabled={allDay}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={allDay}
              onChange={(e) => setAllDay(e.target.checked)}
              className="rounded border-slate-300"
            />
            Dia inteiro
          </label>

          <div className="space-y-1">
            <Label className="text-xs font-medium text-slate-700">Local</Label>
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ex: Escritório / Endereço do terreno"
              className="h-8 text-xs bg-white border-slate-200"
            />
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-medium text-slate-700">Participantes (e-mails)</Label>
            <Input
              value={attendeesText}
              onChange={(e) => setAttendeesText(e.target.value)}
              placeholder="exemplo@empresa.com; outro@empresa.com"
              className="h-8 text-xs bg-white border-slate-200"
            />
            <p className="text-[11px] text-slate-400">Separe por ponto e vírgula ou vírgula.</p>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-medium text-slate-700">Descrição</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detalhes, pauta ou orientações do compromisso"
              className="text-xs bg-white border-slate-200 min-h-16"
            />
          </div>

          {error && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-[11px] text-red-700 font-medium">
              {error}
            </div>
          )}

          <DialogFooter className="gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="text-xs h-8"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={saving}
              className="text-xs h-8 bg-brand-terracota hover:bg-brand-terracota-hover text-white gap-1.5 shadow-2xs"
            >
              {saving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Criando...
                </>
              ) : (
                <>
                  <CalendarPlus className="w-3.5 h-3.5" /> Criar evento
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
