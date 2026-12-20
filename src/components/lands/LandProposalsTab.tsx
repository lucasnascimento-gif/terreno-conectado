import React, { useState } from 'react'
import type { LandProposal } from '@/types/crm'
import { proposalsService } from '@/services/crmService'
import { formatCurrency, formatDateBr } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { HandCoins, Plus, Trash2, CheckCircle2, Clock, XCircle, ArrowRightLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface LandProposalsTabProps {
  landId: string
  proposals: LandProposal[]
  onRefresh: () => Promise<void>
}

const PROPOSAL_STATUSES = ['Em Análise', 'Aceita', 'Recusada', 'Contraproposta Enviada']

export function LandProposalsTab({ landId, proposals, onRefresh }: LandProposalsTabProps) {
  const { user, canEdit } = useAuth()
  const { toast } = useToast()
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(false)

  const [proponentName, setProponentName] = useState('')
  const [proposalType, setProposalType] = useState('Proposta')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(new Intl.DateTimeFormat('pt-BR').format(new Date()))
  const [status, setStatus] = useState('Em Análise')
  const [terms, setTerms] = useState('')
  const [notes, setNotes] = useState('')

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!proponentName.trim() || !amount) {
      toast({ variant: 'destructive', title: 'Preencha proponente e valor' })
      return
    }

    setLoading(true)
    try {
      await proposalsService.create(
        {
          land_id: landId,
          proponent_name: proponentName.trim(),
          proposal_type: proposalType,
          amount: parseFloat(amount),
          date: date.trim(),
          status: status,
          terms_and_conditions: terms.trim(),
          notes: notes.trim(),
          created_by_name: user?.name || user?.email || 'Usuário',
        },
        user?.name || user?.email || 'Usuário',
      )

      toast({ title: 'Proposta registrada com sucesso' })
      setProponentName('')
      setAmount('')
      setTerms('')
      setNotes('')
      setShowForm(false)
      await onRefresh()
    } catch (err: any) {
      console.error(err)
      toast({ variant: 'destructive', title: 'Erro ao registrar proposta' })
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Deseja realmente remover esta proposta?')) return
    try {
      await proposalsService.delete(id)
      toast({ title: 'Proposta removida' })
      await onRefresh()
    } catch {
      toast({ variant: 'destructive', title: 'Erro ao excluir proposta' })
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-sm font-bold text-slate-900">
            Registro de Propostas e Negociação ({proposals.length})
          </h4>
          <p className="text-xs text-slate-500">
            Acompanhamento de propostas, contrapropostas e termos comerciais oferecidos por
            construtores.
          </p>
        </div>
        {canEdit && (
          <Button
            size="sm"
            onClick={() => setShowForm(!showForm)}
            className="text-xs h-8 gap-1.5 bg-brand-terracota hover:bg-brand-terracota-hover text-white shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showForm ? 'Fechar' : 'Nova Proposta'}</span>
          </Button>
        )}
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="p-4 bg-emerald-50/40 border border-emerald-200/80 rounded-2xl space-y-3"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
            <HandCoins className="w-4 h-4 text-emerald-600" />
            <span>Cadastrar Nova Proposta / Contraproposta</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-slate-700 font-medium">Tipo *</Label>
              <Select value={proposalType} onValueChange={setProposalType}>
                <SelectTrigger className="h-8 text-xs bg-white border-slate-200">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Proposta">Proposta Formal</SelectItem>
                  <SelectItem value="Contraproposta">Contraproposta dos Proprietários</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-slate-700 font-medium">
                Nome do Proponente / Construtora *
              </Label>
              <Input
                placeholder="Ex: Even Construtora / Cyrela"
                value={proponentName}
                onChange={(e) => setProponentName(e.target.value)}
                className="h-8 text-xs bg-white border-slate-200"
                required
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-slate-700 font-medium">
                Valor Total Ofertado (R$) *
              </Label>
              <Input
                type="number"
                step="any"
                placeholder="Ex: 25000000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="h-8 text-xs bg-white border-slate-200 font-semibold"
                required
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-slate-700 font-medium">Data da Proposta</Label>
              <Input
                placeholder="dd/mm/aaaa"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-8 text-xs bg-white border-slate-200"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-slate-700 font-medium">Status da Proposta</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="h-8 text-xs bg-white border-slate-200">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROPOSAL_STATUSES.map((st) => (
                    <SelectItem key={st} value={st}>
                      {st}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1 sm:col-span-3">
              <Label className="text-xs text-slate-700 font-medium">
                Termos e Condições Comerciais
              </Label>
              <Textarea
                rows={2}
                placeholder="Ex: Entrada de R$ 10MM + 3 parcelas semestrais + 10% permuta financeira..."
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
                className="text-xs bg-white border-slate-200 resize-none"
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
              className="text-xs h-8 bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {loading ? 'Salvando...' : 'Salvar Proposta'}
            </Button>
          </div>
        </form>
      )}

      {/* Lista de Propostas */}
      {proposals.length === 0 ? (
        <div className="p-8 text-center border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
          <HandCoins className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <p className="text-xs font-semibold text-slate-700">Nenhuma proposta cadastrada ainda</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Registre aqui os valores e condições negociados com construtores e loteadores.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {proposals.map((prop) => (
            <div
              key={prop.id}
              className="p-3.5 bg-white border border-slate-200 rounded-xl shadow-2xs space-y-2"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900">{prop.proponent_name}</span>
                  <span className="text-[10px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                    {prop.proposal_type || 'Proposta'}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                      prop.status === 'Aceita'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : prop.status === 'Recusada'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {prop.status}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-emerald-700">
                    {formatCurrency(prop.amount)}
                  </span>
                  {canEdit && (
                    <button
                      onClick={() => handleDelete(prop.id)}
                      className="text-slate-400 hover:text-red-600 p-1"
                      title="Excluir proposta"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {prop.terms_and_conditions && (
                <p className="text-xs text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-100">
                  {prop.terms_and_conditions}
                </p>
              )}

              <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
                <span>Data: {formatDateBr(prop.date)}</span>
                <span>Registrado por: {prop.created_by_name || 'Usuário'}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
