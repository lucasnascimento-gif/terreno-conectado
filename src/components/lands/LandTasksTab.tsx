import React, { useState } from 'react'
import type { LandTask } from '@/types/crm'
import { tasksService } from '@/services/crmService'
import { formatDateBr } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import {
  CalendarCheck2,
  Plus,
  Trash2,
  Clock,
  CheckCircle2,
  Circle,
  AlertTriangle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface LandTasksTabProps {
  landId: string
  landCodeName: string
  tasks: LandTask[]
  onRefresh: () => Promise<void>
}

export function LandTasksTab({ landId, landCodeName, tasks, onRefresh }: LandTasksTabProps) {
  const { user, canEdit } = useAuth()
  const { toast } = useToast()
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(false)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [dueTime, setDueTime] = useState('')
  const [taskType, setTaskType] = useState('retorno')
  const [priority, setPriority] = useState('média')
  const [assignedTo, setAssignedTo] = useState(user?.name || user?.email || 'Usuário')

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return

    setLoading(true)
    try {
      await tasksService.create({
        land_id: landId,
        land_code_name: landCodeName,
        title: title.trim(),
        description: description.trim(),
        due_date: dueDate,
        due_time: dueTime,
        task_type: taskType,
        priority: priority,
        assigned_to_name: assignedTo.trim(),
        is_completed: false,
      })

      toast({ title: 'Tarefa / Lembrete agendado' })
      setTitle('')
      setDescription('')
      setDueDate('')
      setDueTime('')
      setShowForm(false)
      await onRefresh()
    } catch {
      toast({ variant: 'destructive', title: 'Erro ao salvar tarefa' })
    } finally {
      setLoading(false)
    }
  }

  const handleToggle = async (task: LandTask) => {
    try {
      await tasksService.toggleComplete(task.id, !task.is_completed)
      await onRefresh()
    } catch {
      toast({ variant: 'destructive', title: 'Erro ao atualizar status da tarefa' })
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await tasksService.delete(id)
      toast({ title: 'Tarefa removida' })
      await onRefresh()
    } catch {
      toast({ variant: 'destructive', title: 'Erro ao excluir tarefa' })
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-sm font-bold text-slate-900">
            Tarefas, Retornos e Agenda ({tasks.length})
          </h4>
          <p className="text-xs text-slate-500">
            Acompanhe prazos de cartório, reuniões agendadas e retornos para este terreno.
          </p>
        </div>
        {canEdit && (
          <Button
            size="sm"
            onClick={() => setShowForm(!showForm)}
            className="text-xs h-8 gap-1.5 bg-brand-terracota hover:bg-brand-terracota-hover text-white shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showForm ? 'Fechar' : 'Nova Tarefa'}</span>
          </Button>
        )}
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="p-4 bg-blue-50/50 border border-blue-200/80 rounded-2xl space-y-3"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-blue-900">
            <CalendarCheck2 className="w-4 h-4 text-blue-600" />
            <span>Agendar Tarefa / Lembrete</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            <div className="space-y-1 md:col-span-2">
              <Label className="text-xs text-slate-700 font-medium">Título da Ação *</Label>
              <Input
                placeholder="Ex: Cobrar minuta do advogado / Visita técnica com engenheiro"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-8 text-xs bg-white border-slate-200"
                required
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-slate-700 font-medium">Tipo</Label>
              <Select value={taskType} onValueChange={setTaskType}>
                <SelectTrigger className="h-8 text-xs bg-white border-slate-200">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="reunião">Reunião</SelectItem>
                  <SelectItem value="visita">Visita ao Local</SelectItem>
                  <SelectItem value="retorno">Retorno Telefônico</SelectItem>
                  <SelectItem value="pendência_documental">Pendência de Cartório</SelectItem>
                  <SelectItem value="análise">Análise Técnica</SelectItem>
                  <SelectItem value="outros">Outros</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-slate-700 font-medium">Data Limite</Label>
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-8 text-xs bg-white border-slate-200"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-slate-700 font-medium">Horário</Label>
              <Input
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="h-8 text-xs bg-white border-slate-200"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-slate-700 font-medium">Prioridade</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger className="h-8 text-xs bg-white border-slate-200">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="baixa">Baixa</SelectItem>
                  <SelectItem value="média">Média</SelectItem>
                  <SelectItem value="alta">Alta</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1 md:col-span-3">
              <Label className="text-xs text-slate-700 font-medium">Detalhes e Orientações</Label>
              <Input
                placeholder="Ex: Levar pauta de alinhamento com cópia da matrícula..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="h-8 text-xs bg-white border-slate-200"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowForm(false)}
              className="text-xs h-8"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={loading}
              className="text-xs h-8 bg-brand-terracota hover:bg-brand-terracota-hover text-white shadow-2xs"
            >
              {loading ? 'Salvando...' : 'Agendar Tarefa'}
            </Button>
          </div>
        </form>
      )}

      {/* Lista de Tarefas */}
      {tasks.length === 0 ? (
        <div className="p-8 text-center border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
          <CalendarCheck2 className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <p className="text-xs font-semibold text-slate-700">Nenhuma tarefa agendada</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Cadastre lembretes de retorno e reuniões para não perder o prazo com o proprietário.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {tasks.map((task) => (
            <div
              key={task.id}
              className={`p-3 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                task.is_completed
                  ? 'bg-slate-50/80 border-slate-200 opacity-70'
                  : 'bg-white border-slate-200 shadow-2xs hover:border-blue-300'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <button
                  onClick={() => handleToggle(task)}
                  className="mt-0.5 text-slate-400 hover:text-blue-600 transition-colors"
                >
                  {task.is_completed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Circle className="w-4 h-4" />
                  )}
                </button>
                <div className="min-w-0">
                  <p
                    className={`text-xs font-semibold leading-tight ${
                      task.is_completed ? 'line-through text-slate-500' : 'text-slate-800'
                    }`}
                  >
                    {task.title}
                  </p>
                  {task.description && (
                    <p className="text-[11px] text-slate-500 mt-0.5">{task.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] text-slate-400">
                    <span className="uppercase font-semibold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                      {task.task_type}
                    </span>
                    {task.due_date && (
                      <span className="flex items-center gap-1 font-medium text-slate-600">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {formatDateBr(task.due_date)} {task.due_time ? `às ${task.due_time}` : ''}
                      </span>
                    )}
                    {task.assigned_to_name && <span>Resp: {task.assigned_to_name}</span>}
                  </div>
                </div>
              </div>

              {canEdit && (
                <button
                  onClick={() => handleDelete(task.id)}
                  className="text-slate-400 hover:text-red-600 p-1 shrink-0"
                  title="Excluir tarefa"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
