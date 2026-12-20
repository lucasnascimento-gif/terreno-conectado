import { useState, useMemo } from 'react'
import type { Land, PartnerRecord, Stage, PartnerContactItem } from '@/types/crm'
import { safeJsonParse } from '@/lib/formatters'
import { PartnerProfileSummary } from '@/components/partners/PartnerProfileSection'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Handshake,
  Plus,
  Phone,
  Mail,
  KeyRound,
  Shield,
  Layers,
  Search,
  ExternalLink,
  Edit2,
  CheckCircle2,
  AlertCircle,
  Building,
  FileSpreadsheet,
  Briefcase,
} from 'lucide-react'

interface PartnersViewProps {
  lands: Land[]
  partners: PartnerRecord[]
  stages: Stage[]
  onSelectLand: (land: Land) => void
  onOpenNewPartner: () => void
  onEditPartner: (partner: PartnerRecord) => void
  onOpenImportModal?: () => void
}

export function PartnersPortalView({
  lands,
  partners,
  stages,
  onSelectLand,
  onOpenNewPartner,
  onEditPartner,
  onOpenImportModal,
}: PartnersViewProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')

  // Mapear tipos únicos para o filtro
  const availableTypes = useMemo(() => {
    const set = new Set<string>()
    partners.forEach((p) => {
      if (p.partner_type) set.add(p.partner_type)
    })
    return Array.from(set)
  }, [partners])

  // Filtrar parceiros
  const filteredPartners = useMemo(() => {
    return partners.filter((p) => {
      if (typeFilter !== 'all' && p.partner_type !== typeFilter) return false
      if (!searchQuery) return true
      const q = searchQuery.toLowerCase()
      return (
        p.name?.toLowerCase().includes(q) ||
        p.contact_name?.toLowerCase().includes(q) ||
        p.email?.toLowerCase().includes(q) ||
        p.partner_type?.toLowerCase().includes(q)
      )
    })
  }, [partners, searchQuery, typeFilter])

  // Helper para obter terrenos visíveis por parceiro (liberados por lote de etapa ou individual)
  const getVisibleLandsForPartner = (partner: PartnerRecord): Land[] => {
    const allowedStages = safeJsonParse<string[]>(partner.allowed_stages, [])
    const allowedLandIds = safeJsonParse<string[]>(partner.allowed_land_ids, [])

    return lands.filter((land) => {
      const byStage = allowedStages.includes(land.stage_id)
      const byDirect = allowedLandIds.includes(land.id)
      return byStage || byDirect
    })
  }

  return (
    <div className="space-y-5">
      {/* Top Banner & Header com Botão "Adicionar Parceiro" */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center border border-indigo-100">
              <Handshake className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Portal e Rede de Parceiros ({partners.length})
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Cadastre parceiros, crie logins com acesso restrito e defina exatamente quais terrenos
            cada um pode visualizar, comentar ou anexar documentos.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
          {onOpenImportModal && (
            <Button
              variant="outline"
              onClick={onOpenImportModal}
              className="border-indigo-200 text-indigo-700 hover:bg-indigo-50 font-medium text-xs h-9 px-3.5 gap-1.5 shadow-2xs"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Importar Planilha</span>
            </Button>
          )}
          <Button
            onClick={onOpenNewPartner}
            className="bg-brand-terracota hover:bg-brand-terracota-hover text-white font-medium text-xs h-9 px-4 gap-2 shadow-2xs"
          >
            <Plus className="w-4 h-4" />
            <span>Adicionar Parceiro</span>
          </Button>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <Input
            placeholder="Buscar por parceiro, contato ou e-mail..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-8 pl-8 text-xs bg-white"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <Button
            size="sm"
            variant={typeFilter === 'all' ? 'default' : 'outline'}
            onClick={() => setTypeFilter('all')}
            className={`text-xs h-7 px-2.5 ${
              typeFilter === 'all'
                ? 'bg-brand-terracota hover:bg-brand-terracota-hover text-white'
                : ''
            }`}
          >
            Todos ({partners.length})
          </Button>
          {availableTypes.map((type) => (
            <Button
              key={type}
              size="sm"
              variant={typeFilter === type ? 'default' : 'outline'}
              onClick={() => setTypeFilter(type)}
              className={`text-xs h-7 px-2.5 shrink-0 ${
                typeFilter === type
                  ? 'bg-brand-terracota hover:bg-brand-terracota-hover text-white'
                  : ''
              }`}
            >
              {type}
            </Button>
          ))}
        </div>
      </div>

      {/* Grid de Cards de Parceiros */}
      {filteredPartners.length === 0 ? (
        <div className="p-12 text-center border border-dashed border-slate-200 rounded-2xl bg-white space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
            <Handshake className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800">Nenhum parceiro encontrado</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Clique em &quot;Adicionar Parceiro&quot; para cadastrar sua rede com controle de
              acesso.
            </p>
          </div>
          <Button
            size="sm"
            onClick={onOpenNewPartner}
            className="bg-brand-terracota hover:bg-brand-terracota-hover text-white text-xs h-8 shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5 mr-1.5" /> Adicionar Primeiro Parceiro
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPartners.map((partner) => {
            const visibleLands = getVisibleLandsForPartner(partner)
            const allowedStages = safeJsonParse<string[]>(partner.allowed_stages, [])
            const allowedLandIds = safeJsonParse<string[]>(partner.allowed_land_ids, [])

            // Resolução de múltiplos contatos: contacts_data ou fallback para dados legados
            const parsedContacts = safeJsonParse<PartnerContactItem[]>(partner.contacts_data, [])
            const contactList: PartnerContactItem[] =
              Array.isArray(parsedContacts) && parsedContacts.length > 0
                ? parsedContacts
                : partner.contact_name || partner.phone || partner.email || partner.whatsapp
                  ? [
                      {
                        id: 'legacy',
                        name: partner.contact_name || '',
                        phone: partner.phone || partner.whatsapp || '',
                        email: partner.email || '',
                      },
                    ]
                  : []

            const primaryContact = contactList[0] || null
            const extraContactsCount = Math.max(0, contactList.length - 1)

            return (
              <Card
                key={partner.id}
                onClick={() => onEditPartner(partner)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onEditPartner(partner)
                  }
                }}
                className="border-slate-200 shadow-2xs bg-white hover:border-indigo-400 hover:shadow-sm transition-all flex flex-col justify-between cursor-pointer select-none group"
              >
                <div>
                  <CardHeader className="p-4 pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-slate-900 group-hover:text-indigo-900 leading-tight block truncate transition-colors">
                          {partner.name}
                        </span>
                        {partner.partner_type && (
                          <CardDescription className="text-[11px] text-brand-terracota font-medium">
                            {partner.partner_type}
                          </CardDescription>
                        )}
                      </div>
                      <span className="text-[10px] font-semibold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded border border-indigo-100 shrink-0">
                        {visibleLands.length} {visibleLands.length === 1 ? 'área' : 'áreas'}
                      </span>
                    </div>
                  </CardHeader>

                  <CardContent className="p-4 pt-1 space-y-3 text-xs">
                    {/* Contatos */}
                    <div className="space-y-1 text-slate-600 text-[11px]">
                      <div className="flex items-center justify-between gap-1">
                        <div className="truncate">
                          Contato:{' '}
                          <strong>
                            {primaryContact?.name || partner.contact_name || 'Não informado'}
                          </strong>
                        </div>
                        {extraContactsCount > 0 && (
                          <Badge
                            variant="secondary"
                            className="text-[10px] h-4 px-1.5 font-bold shrink-0 bg-indigo-50 text-indigo-700 border border-indigo-200"
                            title={`${extraContactsCount} outro(s) contato(s) cadastrado(s)`}
                          >
                            +{extraContactsCount}
                          </Badge>
                        )}
                      </div>

                      {primaryContact?.role && (
                        <div className="flex items-center gap-1.5 text-slate-500 text-[10px] truncate">
                          <Briefcase className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{primaryContact.role}</span>
                        </div>
                      )}

                      {(primaryContact?.phone || partner.phone || partner.whatsapp) && (
                        <div className="flex items-center gap-1.5">
                          <Phone className="w-3 h-3 text-slate-400 shrink-0" />{' '}
                          {primaryContact?.phone || partner.whatsapp || partner.phone}
                        </div>
                      )}
                      {(primaryContact?.email || partner.email) && (
                        <div className="flex items-center gap-1.5 truncate">
                          <Mail className="w-3 h-3 text-slate-400 shrink-0" />{' '}
                          {primaryContact?.email || partner.email}
                        </div>
                      )}
                    </div>

                    {/* Status de Acesso e Permissão */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <KeyRound className="w-3 h-3 text-amber-600" />
                        <span className="text-slate-500">Login:</span>
                        {partner.has_login ? (
                          <span className="font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                            Ativo
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">Sem login</span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 text-slate-500">
                        <Shield className="w-3 h-3 text-blue-600" />
                        <span className="capitalize font-medium text-slate-700">
                          {partner.default_permission === 'attach'
                            ? 'Anexar'
                            : partner.default_permission === 'comment'
                              ? 'Comentar'
                              : 'Consultar'}
                        </span>
                      </div>
                    </div>

                    {/* Perfil do Parceiro (áreas, segmentos, produtos e praças) */}
                    <PartnerProfileSummary partner={partner} />

                    {/* Resumo de Liberação (Etapas + Individuais) */}
                    {(allowedStages.length > 0 || allowedLandIds.length > 0) && (
                      <div className="p-2 bg-slate-50 rounded-lg border border-slate-100 text-[10px] text-slate-600 space-y-1">
                        <div className="flex items-center gap-1 font-semibold text-slate-700">
                          <Layers className="w-3 h-3 text-indigo-600" /> Escopo Liberado:
                        </div>
                        {allowedStages.length > 0 && (
                          <div>
                            • <strong>{allowedStages.length}</strong> etapas em lote
                          </div>
                        )}
                        {allowedLandIds.length > 0 && (
                          <div>
                            • <strong>{allowedLandIds.length}</strong> terrenos avulsos
                          </div>
                        )}
                      </div>
                    )}

                    {/* Áreas com Parceria Liberadas */}
                    <div className="pt-2 border-t border-slate-100">
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide block mb-1">
                        Áreas Liberadas ao Parceiro ({visibleLands.length}):
                      </span>
                      {visibleLands.length === 0 ? (
                        <p className="text-[11px] text-slate-400 italic">
                          Nenhum terreno liberado ainda.
                        </p>
                      ) : (
                        <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                          {visibleLands.slice(0, 4).map((l) => (
                            <button
                              key={l.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                onSelectLand(l)
                              }}
                              className="w-full text-left p-1.5 rounded bg-slate-50 hover:bg-indigo-50 text-[11px] text-slate-700 hover:text-indigo-700 font-medium truncate block transition-colors cursor-pointer"
                            >
                              {l.code} • {l.name}
                            </button>
                          ))}
                          {visibleLands.length > 4 && (
                            <span className="text-[10px] text-slate-400 block pl-1">
                              + {visibleLands.length - 4} outras áreas
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </div>

                {/* Botão de Gestão do Parceiro */}
                <div
                  className="p-3 pt-0 border-t border-slate-100 bg-slate-50/50 flex justify-end"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={(e) => {
                      e.stopPropagation()
                      onEditPartner(partner)
                    }}
                    className="text-xs h-7 text-indigo-700 hover:text-indigo-800 hover:bg-indigo-50 gap-1.5 font-medium cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    Gerenciar Acesso & Ficha
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
