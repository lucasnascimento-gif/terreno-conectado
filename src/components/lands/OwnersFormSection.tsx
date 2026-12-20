import { useState } from 'react'
import type { OwnerItem } from '@/types/crm'
import { Plus, Trash2, User, Phone, Mail, Building, MapPin } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

interface OwnersFormSectionProps {
  owners: OwnerItem[]
  onChange: (owners: OwnerItem[]) => void
  canViewCpf: boolean
}

export function OwnersFormSection({ owners, onChange, canViewCpf }: OwnersFormSectionProps) {
  const addOwner = () => {
    onChange([
      ...owners,
      {
        id: Math.random().toString(36).substring(2, 9),
        name: '',
        document_id: '',
        phone: '',
        whatsapp: '',
        email: '',
        address: '',
        share_percent: owners.length === 0 ? 100 : undefined,
        notes: '',
        preferences: '',
      },
    ])
  }

  const removeOwner = (index: number) => {
    const updated = owners.filter((_, i) => i !== index)
    onChange(updated)
  }

  const updateOwner = (index: number, field: keyof OwnerItem, value: any) => {
    const updated = [...owners]
    updated[index] = { ...updated[index], [field]: value }
    onChange(updated)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-sm font-semibold text-slate-800">
            Proprietários / Terrenistas ({owners.length})
          </h4>
          <p className="text-xs text-slate-500">
            Permite múltiplos proprietários com percentual de participação e preferências de
            negociação.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={addOwner}
          className="h-8 text-xs gap-1 text-blue-600 border-blue-200 hover:bg-blue-50"
        >
          <Plus className="w-3.5 h-3.5" /> Adicionar Proprietário
        </Button>
      </div>

      {owners.length === 0 && (
        <div className="p-4 border border-dashed border-slate-200 rounded-xl text-center bg-slate-50/50">
          <p className="text-xs text-slate-500 mb-2">Nenhum proprietário cadastrado ainda.</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={addOwner}
            className="text-xs h-7"
          >
            + Cadastrar 1º Proprietário
          </Button>
        </div>
      )}

      {owners.map((owner, idx) => (
        <div
          key={owner.id || idx}
          className="p-3.5 bg-slate-50/70 border border-slate-200 rounded-xl space-y-3 relative group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-blue-600" />
              Proprietário #{idx + 1}
            </span>
            <button
              type="button"
              onClick={() => removeOwner(idx)}
              className="text-slate-400 hover:text-red-600 p-1 rounded transition-colors"
              title="Remover proprietário"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            <div className="space-y-1 md:col-span-2">
              <Label className="text-xs text-slate-600 font-medium">
                Nome Completo ou Razão Social *
              </Label>
              <Input
                placeholder="Ex: Espólio de Maria da Silva / Agropecuária Santa Luzia"
                value={owner.name}
                onChange={(e) => updateOwner(idx, 'name', e.target.value)}
                className="h-8 text-xs bg-white border-slate-200"
                required
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-slate-600 font-medium">
                CPF / CNPJ {canViewCpf ? '(restrito)' : '(sem permissão)'}
              </Label>
              <Input
                placeholder={canViewCpf ? '000.000.000-00' : '••••••••••••••'}
                disabled={!canViewCpf}
                value={owner.document_id || ''}
                onChange={(e) => updateOwner(idx, 'document_id', e.target.value)}
                className="h-8 text-xs bg-white border-slate-200"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-slate-600 font-medium">Telefone</Label>
              <Input
                placeholder="(00) 0000-0000"
                value={owner.phone || ''}
                onChange={(e) => updateOwner(idx, 'phone', e.target.value)}
                className="h-8 text-xs bg-white border-slate-200"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-slate-600 font-medium">WhatsApp</Label>
              <Input
                placeholder="(00) 90000-0000"
                value={owner.whatsapp || ''}
                onChange={(e) => updateOwner(idx, 'whatsapp', e.target.value)}
                className="h-8 text-xs bg-white border-slate-200"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-slate-600 font-medium">E-mail</Label>
              <Input
                type="email"
                placeholder="email@exemplo.com.br"
                value={owner.email || ''}
                onChange={(e) => updateOwner(idx, 'email', e.target.value)}
                className="h-8 text-xs bg-white border-slate-200"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-slate-600 font-medium">Participação na Área (%)</Label>
              <Input
                type="number"
                min="0"
                max="100"
                placeholder="Ex: 50"
                value={owner.share_percent ?? ''}
                onChange={(e) =>
                  updateOwner(
                    idx,
                    'share_percent',
                    e.target.value === '' ? undefined : parseFloat(e.target.value),
                  )
                }
                className="h-8 text-xs bg-white border-slate-200"
              />
            </div>

            <div className="space-y-1 md:col-span-2">
              <Label className="text-xs text-slate-600 font-medium">
                Endereço de Correspondência
              </Label>
              <Input
                placeholder="Rua, número, complemento, bairro, cidade/UF"
                value={owner.address || ''}
                onChange={(e) => updateOwner(idx, 'address', e.target.value)}
                className="h-8 text-xs bg-white border-slate-200"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1">
              <Label className="text-[11px] text-slate-500">
                Preferências e Condições de Negociação
              </Label>
              <Textarea
                rows={2}
                placeholder="Ex: Quer permuta no local, não aceita prazo longo, exige aporte inicial..."
                value={owner.preferences || ''}
                onChange={(e) => updateOwner(idx, 'preferences', e.target.value)}
                className="text-xs bg-white border-slate-200 resize-none"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-[11px] text-slate-500">Observações sobre o Proprietário</Label>
              <Textarea
                rows={2}
                placeholder="Ex: Advogado representante, situação familiar ou inventário..."
                value={owner.notes || ''}
                onChange={(e) => updateOwner(idx, 'notes', e.target.value)}
                className="text-xs bg-white border-slate-200 resize-none"
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
