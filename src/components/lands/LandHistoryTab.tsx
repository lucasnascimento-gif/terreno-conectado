import React, { useState } from 'react'
import type { LandHistory } from '@/types/crm'
import { historyService } from '@/services/crmService'
import { formatDateTimeBr } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { History, MessageSquarePlus, Clock, ArrowRight, UserCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

interface LandHistoryTabProps {
  landId: string
  history: LandHistory[]
  onRefresh: () => Promise<void>
}

export function LandHistoryTab({ landId, history, onRefresh }: LandHistoryTabProps) {
  const { user } = useAuth()
  const { toast } = useToast()
  const [comment, setComment] = useState('')
  const [loading, setLoading] = useState(false)

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!comment.trim()) return

    setLoading(true)
    try {
      await historyService.addNote(landId, comment.trim(), user?.name || user?.email || 'Usuário')
      toast({ title: 'Anotação registrada no histórico' })
      setComment('')
      await onRefresh()
    } catch {
      toast({ variant: 'destructive', title: 'Erro ao registrar anotação' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Formulário de Novo Comentário / Registro de Reunião */}
      <form
        onSubmit={handleAddComment}
        className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5"
      >
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
          <MessageSquarePlus className="w-4 h-4 text-blue-600" />
          <span>Registrar Reunião, Contato ou Comentário Interno</span>
        </div>
        <Textarea
          rows={2}
          placeholder="Ex: Reunião realizada com o construtor X na data de hoje. Aguardam certidão de diretrizes..."
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          className="text-xs bg-white border-slate-200 resize-none"
        />
        <div className="flex justify-end">
          <Button
            type="submit"
            size="sm"
            disabled={loading || !comment.trim()}
            className="text-xs h-8 bg-brand-terracota hover:bg-brand-terracota-hover text-white shadow-2xs"
          >
            {loading ? 'Salvando...' : 'Salvar no Histórico'}
          </Button>
        </div>
      </form>

      {/* Linha do Tempo Cronológica */}
      <div className="space-y-3">
        <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
          Histórico Cronológico de Auditoria ({history.length})
        </h4>

        {history.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
            <History className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-xs text-slate-500">Nenhum evento registrado ainda.</p>
          </div>
        ) : (
          <div className="relative pl-6 border-l-2 border-slate-200 space-y-4">
            {history.map((item) => (
              <div key={item.id} className="relative group">
                {/* Marcador na linha */}
                <div className="absolute -left-[31px] top-1 w-3.5 h-3.5 rounded-full bg-brand-terracota border-2 border-white ring-2 ring-slate-100" />

                <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-2xs space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="font-semibold text-slate-700 flex items-center gap-1">
                      <UserCheck className="w-3 h-3 text-blue-600" />
                      {item.user_name || 'Sistema'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDateTimeBr(item.created)}
                    </span>
                  </div>

                  <p className="text-xs text-slate-800 leading-relaxed font-medium">
                    {item.description}
                  </p>

                  {item.previous_stage && item.new_stage && (
                    <div className="inline-flex items-center gap-1 text-[11px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100 mt-1">
                      <span>{item.previous_stage}</span>
                      <ArrowRight className="w-3 h-3 text-blue-500" />
                      <span className="font-bold">{item.new_stage}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
