import type { PartnerItem } from '@/types/crm'
import { Plus, Trash2, Handshake } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'

interface PartnersFormSectionProps {
  hasPartner: boolean
  onToggleHasPartner: (value: boolean) => void
  partners: PartnerItem[]
  onChange: (partners: PartnerItem[]) => void
}

export function PartnersFormSection({
  hasPartner,
  onToggleHasPartner,
  partners,
  onChange,
}: PartnersFormSectionProps) {
  const addPartner = () => {
    onChange([
      ...partners,
      {
        id: Math.random().toString(36).substring(2, 9),
        partner_name: '',
        contact_name: '',
        phone: '',
        email: '',
        partner_type: '',
        share_percent: undefined,
        commercial_terms: '',
        notes: '',
      },
    ])
  }

  const removePartner = (index: number) => {
    const updated = partners.filter((_, i) => i !== index)
    onChange(updated)
  }

  const updatePartner = (index: number, field: keyof PartnerItem, value: any) => {
    const updated = [...partners]
    updated[index] = { ...updated[index], [field]: value }
    onChange(updated)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl">
        <div className="flex items-center gap-2.5">
          <Handshake className="w-4 h-4 text-indigo-600" />
          <div>
            <Label className="text-xs font-semibold text-slate-800 cursor-pointer">
              Possui parceiro envolvido nesta área?
            </Label>
            <p className="text-[11px] text-slate-500">
              Corretores parceiros, co-incorporadores, empresas de engenharia ou facilitadores.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-600">{hasPartner ? 'Sim' : 'Não'}</span>
          <Switch
            checked={hasPartner}
            onCheckedChange={(checked) => {
              onToggleHasPartner(checked)
              if (checked && partners.length === 0) {
                addPartner()
              }
            }}
          />
        </div>
      </div>

      {hasPartner && (
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">
              Parceiros Cadastrados ({partners.length})
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addPartner}
              className="h-8 text-xs gap-1 text-indigo-600 border-indigo-200 hover:bg-indigo-50"
            >
              <Plus className="w-3.5 h-3.5" /> Adicionar Outro Parceiro
            </Button>
          </div>

          <p className="text-[11px] text-slate-500 italic">
            * Nota de conformidade: percentuais são cadastrados individualmente para cada parceiro e
            nunca são somados ou tratados automaticamente como comissões.
          </p>

          {partners.map((partner, idx) => (
            <div
              key={partner.id || idx}
              className="p-3.5 bg-slate-50/70 border border-slate-200 rounded-xl space-y-3 relative group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Handshake className="w-3.5 h-3.5 text-indigo-600" />
                  Parceiro #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => removePartner(idx)}
                  className="text-slate-400 hover:text-red-600 p-1 rounded transition-colors"
                  title="Remover parceiro"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs text-slate-600 font-medium">
                    Nome do Parceiro / Empresa *
                  </Label>
                  <Input
                    placeholder="Ex: Prime Empreendimentos"
                    value={partner.partner_name}
                    onChange={(e) => updatePartner(idx, 'partner_name', e.target.value)}
                    className="h-8 text-xs bg-white border-slate-200"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-slate-600 font-medium">Nome do Contato</Label>
                  <Input
                    placeholder="Ex: Carlos Eduardo"
                    value={partner.contact_name || ''}
                    onChange={(e) => updatePartner(idx, 'contact_name', e.target.value)}
                    className="h-8 text-xs bg-white border-slate-200"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-slate-600 font-medium">Tipo de Parceria</Label>
                  <Input
                    placeholder="Ex: Co-corretagem, Co-incorporação, Engenharia"
                    value={partner.partner_type || ''}
                    onChange={(e) => updatePartner(idx, 'partner_type', e.target.value)}
                    className="h-8 text-xs bg-white border-slate-200"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-slate-600 font-medium">Telefone / WhatsApp</Label>
                  <Input
                    placeholder="(00) 90000-0000"
                    value={partner.phone || ''}
                    onChange={(e) => updatePartner(idx, 'phone', e.target.value)}
                    className="h-8 text-xs bg-white border-slate-200"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-slate-600 font-medium">E-mail</Label>
                  <Input
                    type="email"
                    placeholder="parceiro@exemplo.com.br"
                    value={partner.email || ''}
                    onChange={(e) => updatePartner(idx, 'email', e.target.value)}
                    className="h-8 text-xs bg-white border-slate-200"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-slate-600 font-medium">
                    Participação Individual (%)
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    placeholder="Ex: 10"
                    value={partner.share_percent ?? ''}
                    onChange={(e) =>
                      updatePartner(
                        idx,
                        'share_percent',
                        e.target.value === '' ? undefined : parseFloat(e.target.value),
                      )
                    }
                    className="h-8 text-xs bg-white border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <Label className="text-[11px] text-slate-500">
                    Condições Comerciais da Parceria
                  </Label>
                  <Textarea
                    rows={2}
                    placeholder="Ex: Remuneração condicionada ao fechamento com a construtora X..."
                    value={partner.commercial_terms || ''}
                    onChange={(e) => updatePartner(idx, 'commercial_terms', e.target.value)}
                    className="text-xs bg-white border-slate-200 resize-none"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] text-slate-500">Observações Gerais</Label>
                  <Textarea
                    rows={2}
                    placeholder="Outros detalhes relevantes sobre o parceiro..."
                    value={partner.notes || ''}
                    onChange={(e) => updatePartner(idx, 'notes', e.target.value)}
                    className="text-xs bg-white border-slate-200 resize-none"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
