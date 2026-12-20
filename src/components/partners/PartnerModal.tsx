import React, { useState } from 'react'
import type {
  PartnerRecord,
  Stage,
  Land,
  PartnerActionPermission,
  PartnerContactItem,
} from '@/types/crm'
import { safeJsonParse } from '@/lib/formatters'
import { partnersService, settingsService } from '@/services/crmService'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/contexts/AuthContext'
import {
  PartnerProfileSection,
  DEFAULT_PRODUCT_OPTIONS,
} from '@/components/partners/PartnerProfileSection'
import { MapPin, Plus, UserX, UserCheck } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Handshake,
  Shield,
  KeyRound,
  Check,
  Search,
  Layers,
  FileCheck2,
  MessageSquare,
  Paperclip,
  Eye,
  Loader2,
  Trash2,
  Users,
} from 'lucide-react'

interface PartnerModalProps {
  isOpen: boolean
  onClose: () => void
  onSaved: () => Promise<void>
  partner: PartnerRecord | null
  stages: Stage[]
  lands: Land[]
}

const PARTNER_TYPES = [
  'Co-incorporador',
  'Construtor / Construtora',
  'Corretor Parceiro',
  'Imobiliária Parceira',
  'Empresa de Engenharia',
  'Fundo de Investimento / Family Office',
  'Consultor Urbanístico / Jurídico',
  'Outro',
]

export function PartnerModal({
  isOpen,
  onClose,
  onSaved,
  partner,
  stages,
  lands,
}: PartnerModalProps) {
  const { toast } = useToast()
  const { role, canEdit: canEditProfile } = useAuth()
  const canManageAccess = role === 'admin' || role === 'gestor'
  const isEditing = Boolean(partner?.id)

  const [activeTab, setActiveTab] = useState<'info' | 'permissions' | 'access'>('info')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Dados Cadastrais
  const [name, setName] = useState('')
  const [partnerType, setPartnerType] = useState(PARTNER_TYPES[0])
  // Múltiplos Contatos
  const [contacts, setContacts] = useState<PartnerContactItem[]>([])
  const [notes, setNotes] = useState('')
  const [isActive, setIsActive] = useState(true)

  // Permissões
  const [defaultPermission, setDefaultPermission] = useState<PartnerActionPermission>('view')
  const [selectedStageIds, setSelectedStageIds] = useState<string[]>([])
  const [selectedLandIds, setSelectedLandIds] = useState<string[]>([])
  const [landSpecificPerms, setLandSpecificPerms] = useState<
    Record<string, PartnerActionPermission>
  >({})
  const [landSearchQuery, setLandSearchQuery] = useState('')

  // Acesso / Credenciais
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [isSavingUser, setIsSavingUser] = useState(false)

  // Perfil do Parceiro (listas múltiplas + praças)
  const [interestAreas, setInterestAreas] = useState<string[]>([])
  const [profileSegments, setProfileSegments] = useState<string[]>([])
  const [profileProducts, setProfileProducts] = useState<string[]>([])
  const [operatingRegions, setOperatingRegions] = useState<string[]>([])
  const [productOptions, setProductOptions] = useState<string[]>([...DEFAULT_PRODUCT_OPTIONS])

  // Carrega categorias de produto do CRM (mesma fonte usada pela análise de mercado)
  React.useEffect(() => {
    if (!isOpen) return
    let cancelled = false
    settingsService
      .getProductOptions()
      .then((opts) => {
        if (!cancelled && Array.isArray(opts?.categories) && opts.categories.length > 0) {
          setProductOptions(opts.categories)
        }
      })
      .catch(() => {
        /* mantém defaults */
      })
    return () => {
      cancelled = true
    }
  }, [isOpen])

  // Inicializar estado quando o modal abre ou parceiro muda
  React.useEffect(() => {
    if (isOpen) {
      if (partner) {
        setName(partner.name || '')
        setPartnerType(partner.partner_type || PARTNER_TYPES[0])

        // Parse dos contatos (contacts_data) ou fallback para contact_name/phone/email
        const parsedContacts = safeJsonParse<PartnerContactItem[]>(partner.contacts_data, [])
        if (Array.isArray(parsedContacts) && parsedContacts.length > 0) {
          setContacts(
            parsedContacts.map((c, i) => ({
              id: c.id || `c_${Date.now()}_${i}`,
              name: c.name || '',
              phone: c.phone || '',
              email: c.email || '',
              role: c.role || '',
            })),
          )
        } else if (partner.contact_name || partner.phone || partner.email || partner.whatsapp) {
          setContacts([
            {
              id: `c_legacy_${partner.id}`,
              name: partner.contact_name || '',
              phone: partner.phone || partner.whatsapp || '',
              email: partner.email || '',
              role: '',
            },
          ])
        } else {
          setContacts([
            {
              id: `c_${Date.now()}_0`,
              name: '',
              phone: '',
              email: '',
              role: '',
            },
          ])
        }

        setNotes(partner.notes || '')
        setIsActive(partner.is_active !== false)
        setDefaultPermission(partner.default_permission || 'view')

        const pAreas = safeJsonParse<string[]>(partner.interest_areas, [])
        const pSegments = safeJsonParse<string[]>(partner.segments, [])
        const pProducts = safeJsonParse<string[]>(partner.products, [])
        const pRegions = safeJsonParse<string[]>(partner.operating_regions, [])
        setInterestAreas(pAreas)
        setProfileSegments(pSegments)
        setProfileProducts(pProducts)
        setOperatingRegions(pRegions)

        const pStages = safeJsonParse<string[]>(partner.allowed_stages, [])
        const pLands = safeJsonParse<string[]>(partner.allowed_land_ids, [])
        const pPerms = safeJsonParse<Record<string, PartnerActionPermission>>(
          partner.land_permissions,
          {},
        )
        setSelectedStageIds(pStages)
        setSelectedLandIds(pLands)
        setLandSpecificPerms(pPerms)

        setLoginEmail(partner.login_email || partner.email || '')
        setLoginPassword('')
      } else {
        // Novo cadastro
        setName('')
        setPartnerType(PARTNER_TYPES[0])
        setContacts([
          {
            id: `c_${Date.now()}_0`,
            name: '',
            phone: '',
            email: '',
            role: '',
          },
        ])
        setNotes('')
        setIsActive(true)
        setDefaultPermission('view')
        setSelectedStageIds([])
        setSelectedLandIds([])
        setLandSpecificPerms({})
        setInterestAreas([])
        setProfileSegments([])
        setProfileProducts([])
        setOperatingRegions([])
        setLoginEmail('')
        setLoginPassword('')
      }
      setActiveTab('info')
      setLandSearchQuery('')
    }
  }, [isOpen, partner])

  // Helpers de múltiplos contatos
  const handleAddContact = () => {
    setContacts((prev) => [
      ...prev,
      {
        id: `c_${Date.now()}_${prev.length}`,
        name: '',
        phone: '',
        email: '',
        role: '',
      },
    ])
  }

  const handleUpdateContact = (
    index: number,
    field: keyof Omit<PartnerContactItem, 'id'>,
    value: string,
  ) => {
    setContacts((prev) => {
      const next = [...prev]
      if (!next[index]) return prev
      next[index] = { ...next[index], [field]: value }

      // Se for o primeiro contato e estiver mudando o email, sincroniza com loginEmail se loginEmail estava vazio ou igual ao anterior
      if (index === 0 && field === 'email' && !loginEmail) {
        setLoginEmail(value)
      }

      return next
    })
  }

  const handleRemoveContact = (index: number) => {
    setContacts((prev) => {
      if (prev.length <= 1) {
        // Se remover o único, limpa os campos em vez de deixar vazio
        return [{ id: `c_${Date.now()}_0`, name: '', phone: '', email: '', role: '' }]
      }
      return prev.filter((_, i) => i !== index)
    })
  }

  // Lógica de toggle de etapa (atalho opcional de lote)
  // Ao marcar uma etapa, sincroniza adicionando os terrenos daquela etapa na seleção individual.
  // Ao desmarcar uma etapa, remove apenas os terrenos pertencentes àquela etapa que não foram re-marcados.
  const toggleStage = (stageId: string) => {
    const isCurrentlySelected = selectedStageIds.includes(stageId)
    const landsInStage = lands.filter((l) => l.stage_id === stageId).map((l) => l.id)

    if (isCurrentlySelected) {
      // Desmarcando etapa
      setSelectedStageIds((prev) => prev.filter((id) => id !== stageId))
      setSelectedLandIds((prev) => prev.filter((id) => !landsInStage.includes(id)))
      setLandSpecificPerms((prev) => {
        const next = { ...prev }
        landsInStage.forEach((id) => delete next[id])
        return next
      })
    } else {
      // Marcando etapa: adiciona etapa e inclui seus terrenos na seleção individual
      setSelectedStageIds((prev) => [...prev, stageId])
      setSelectedLandIds((prev) => {
        const set = new Set([...prev, ...landsInStage])
        return Array.from(set)
      })
    }
  }

  // Lógica de toggle de terreno individual (CONTROLE PRINCIPAL)
  // Desmarcar um terreno remove imediatamente o acesso daquele terreno.
  // Se o terreno fazia parte de uma etapa marcada em lote, essa etapa é desmarcada para manter coerência.
  const toggleLand = (landId: string) => {
    setSelectedLandIds((prev) => {
      if (prev.includes(landId)) {
        const next = prev.filter((id) => id !== landId)
        const updatedPerms = { ...landSpecificPerms }
        delete updatedPerms[landId]
        setLandSpecificPerms(updatedPerms)

        // Se esse terreno pertencia a uma etapa marcada em lote, desmarca a etapa
        const targetLand = lands.find((l) => l.id === landId)
        if (targetLand && targetLand.stage_id && selectedStageIds.includes(targetLand.stage_id)) {
          setSelectedStageIds((stagesPrev) =>
            stagesPrev.filter((sid) => sid !== targetLand.stage_id),
          )
        }

        return next
      } else {
        return [...prev, landId]
      }
    })
  }

  // Marcar todos os filtrados
  const handleSelectAllFiltered = () => {
    const idsToAdd = filteredLands.map((l) => l.id)
    setSelectedLandIds((prev) => Array.from(new Set([...prev, ...idsToAdd])))
  }

  // Desmarcar todos os terrenos individuais
  const handleClearAllSelected = () => {
    setSelectedLandIds([])
    setSelectedStageIds([])
    setLandSpecificPerms({})
  }

  // Alterar permissão de um terreno
  const setPermissionForLand = (landId: string, perm: PartnerActionPermission) => {
    setLandSpecificPerms((prev) => ({
      ...prev,
      [landId]: perm,
    }))
  }

  // Salvar cadastro do parceiro
  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!name.trim()) {
      toast({ variant: 'destructive', title: 'Nome obrigatório' })
      return
    }

    setIsSubmitting(true)
    try {
      // Filtrar contatos não totalmente vazios
      const cleanContacts = contacts
        .map((c) => ({
          id: c.id,
          name: c.name.trim(),
          phone: (c.phone || '').trim(),
          email: (c.email || '').trim().toLowerCase(),
          role: (c.role || '').trim(),
        }))
        .filter((c) => c.name || c.phone || c.email || c.role)

      const primaryContact = cleanContacts[0] || {
        id: 'c_default',
        name: '',
        phone: '',
        email: '',
        role: '',
      }

      const payload: Partial<PartnerRecord> = {
        name: name.trim(),
        partner_type: partnerType,
        contact_name: primaryContact.name,
        phone: primaryContact.phone,
        whatsapp: primaryContact.phone,
        email: primaryContact.email,
        contacts_data: cleanContacts,
        notes: notes.trim(),
        is_active: isActive,
        default_permission: defaultPermission,
        allowed_stages: selectedStageIds,
        allowed_land_ids: selectedLandIds,
        land_permissions: landSpecificPerms,
        interest_areas: interestAreas,
        segments: profileSegments,
        products: profileProducts,
        operating_regions: operatingRegions,
      }

      let saved: PartnerRecord
      if (isEditing && partner) {
        saved = await partnersService.update(partner.id, payload)
        toast({ title: 'Parceiro atualizado com sucesso' })
      } else {
        saved = await partnersService.create(payload)
        toast({ title: 'Parceiro cadastrado com sucesso' })
      }

      // Se informou credenciais para criar login direto no cadastro novo
      if (!isEditing && loginEmail.trim() && loginPassword.trim()) {
        try {
          await partnersService.manageUserCredentials({
            partnerId: saved.id,
            email: loginEmail.trim().toLowerCase(),
            password: loginPassword.trim(),
            action: 'create',
          })
          toast({ title: 'Login do parceiro criado com sucesso' })
        } catch (err: any) {
          toast({
            variant: 'destructive',
            title: 'Parceiro salvo, mas erro ao criar login',
            description: err.message || 'Verifique o e-mail e tente novamente.',
          })
        }
      }

      await onSaved()
      onClose()
    } catch (err: any) {
      console.error(err)
      toast({
        variant: 'destructive',
        title: 'Erro ao salvar parceiro',
        description: err.message || 'Falha ao comunicar com o servidor.',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  // Criar, resetar, desativar ou reativar credenciais de acesso
  const handleManageCredentials = async (
    action: 'create' | 'reset_password' | 'deactivate' | 'reactivate',
  ) => {
    if (!canManageAccess) {
      toast({
        variant: 'destructive',
        title: 'Permissão insuficiente',
        description: 'Apenas Administradores e Gestores podem gerenciar logins e níveis de acesso.',
      })
      return
    }

    if (!partner?.id) {
      toast({
        variant: 'destructive',
        title: 'Salve o parceiro primeiro antes de gerenciar o login',
      })
      return
    }

    if (action === 'create' && !loginEmail.trim()) {
      toast({ variant: 'destructive', title: 'Informe o e-mail de acesso' })
      return
    }
    if (
      (action === 'create' || action === 'reset_password') &&
      (!loginPassword || loginPassword.length < 8)
    ) {
      toast({
        variant: 'destructive',
        title: 'A senha deve ter no mínimo 8 caracteres',
      })
      return
    }

    setIsSavingUser(true)
    try {
      await partnersService.manageUserCredentials({
        partnerId: partner.id,
        email: loginEmail.trim().toLowerCase(),
        password: loginPassword,
        action,
      })

      const messages: Record<string, string> = {
        create: 'Acesso de login criado com sucesso!',
        reset_password: 'Senha redefinida com sucesso!',
        deactivate: 'Login do parceiro desativado.',
        reactivate: 'Login do parceiro reativado com sucesso!',
      }

      toast({
        title: messages[action] || 'Acesso atualizado com sucesso!',
      })
      setLoginPassword('')
      await onSaved()
    } catch (err: any) {
      console.error(err)
      toast({
        variant: 'destructive',
        title: 'Erro ao gerenciar credenciais',
        description: err.message || 'Falha ao atualizar acesso.',
      })
    } finally {
      setIsSavingUser(false)
    }
  }

  // Excluir parceiro
  const handleDelete = async () => {
    if (!partner?.id) return
    if (!confirm(`Deseja realmente remover o parceiro "${partner.name}"?`)) return
    try {
      await partnersService.delete(partner.id)
      toast({ title: 'Parceiro excluído' })
      await onSaved()
      onClose()
    } catch (err) {
      toast({ variant: 'destructive', title: 'Erro ao excluir parceiro' })
    }
  }

  // Filtrar terrenos na busca da aba de permissões
  const filteredLands = lands.filter((l) => {
    if (!landSearchQuery) return true
    const q = landSearchQuery.toLowerCase()
    return (
      l.code?.toLowerCase().includes(q) ||
      l.name?.toLowerCase().includes(q) ||
      l.city?.toLowerCase().includes(q)
    )
  })

  // Terrenos cobertos por etapa
  const landsCoveredByStages = lands.filter((l) => selectedStageIds.includes(l.stage_id))

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl w-full max-h-[92vh] p-0 flex flex-col bg-white overflow-hidden">
        <DialogHeader className="p-5 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center border border-indigo-100">
                <Handshake className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-slate-900">
                  {isEditing ? `Editar Parceiro: ${partner.name}` : 'Adicionar Novo Parceiro'}
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500">
                  {isEditing
                    ? 'Gerencie dados cadastrais, controle de terrenos liberados e login de acesso.'
                    : 'Cadastre a empresa ou profissional parceiro para liberar acesso controlado à carteira.'}
                </DialogDescription>
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* Abas */}
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as any)}
          className="flex-1 flex flex-col overflow-hidden"
        >
          <div className="px-5 border-b border-slate-200 bg-white">
            <TabsList className="bg-transparent h-11 p-0 gap-2">
              <TabsTrigger
                value="info"
                className="data-[state=active]:bg-slate-100 text-xs font-semibold gap-1.5 h-8"
              >
                <Handshake className="w-3.5 h-3.5 text-indigo-600" />
                Dados do Parceiro
              </TabsTrigger>
              <TabsTrigger
                value="permissions"
                className="data-[state=active]:bg-slate-100 text-xs font-semibold gap-1.5 h-8"
              >
                <Shield className="w-3.5 h-3.5 text-blue-600" />
                Permissões de Carteira ({selectedStageIds.length} etapas, {selectedLandIds.length}{' '}
                ind.)
              </TabsTrigger>
              <TabsTrigger
                value="access"
                className="data-[state=active]:bg-slate-100 text-xs font-semibold gap-1.5 h-8"
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                Acesso & Login {partner?.has_login && '✓'}
              </TabsTrigger>
            </TabsList>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* ABA 1: DADOS GERAIS */}
            <TabsContent value="info" className="mt-0 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs font-medium text-slate-700">
                    Nome da Empresa / Parceiro *
                  </Label>
                  <Input
                    placeholder="Ex: Habita Engenharia e Desenvolvimento"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-9 text-xs"
                    required
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs font-medium text-slate-700">Tipo de Parceria</Label>
                  <Select value={partnerType} onValueChange={setPartnerType}>
                    <SelectTrigger className="h-9 text-xs bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PARTNER_TYPES.map((t) => (
                        <SelectItem key={t} value={t} className="text-xs">
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* MÚLTIPLOS CONTATOS */}
                <div className="sm:col-span-2 space-y-2.5 pt-1">
                  <div className="flex items-center justify-between pb-1 border-b border-slate-200">
                    <div className="flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-indigo-600" />
                      <Label className="text-xs font-bold text-slate-900">
                        Contatos do Parceiro ({contacts.length})
                      </Label>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleAddContact}
                      className="h-7 text-[11px] gap-1 px-2.5 border-dashed border-indigo-300 text-indigo-700 hover:bg-indigo-50"
                    >
                      <Plus className="w-3 h-3" /> Adicionar contato
                    </Button>
                  </div>

                  <div className="space-y-3">
                    {contacts.map((contact, idx) => (
                      <div
                        key={contact.id}
                        className="p-3 bg-slate-50/80 rounded-xl border border-slate-200 space-y-2 relative"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold text-slate-700">
                              {idx === 0 ? '★ Contato Principal' : `Contato ${idx + 1}`}
                            </span>
                            {idx === 0 && (
                              <span className="text-[10px] text-indigo-600 bg-indigo-50 px-1.5 py-0.2 rounded border border-indigo-100">
                                Exibido no card
                              </span>
                            )}
                          </div>
                          {contacts.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleRemoveContact(idx)}
                              className="h-6 w-6 p-0 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded"
                              title="Remover este contato"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <Label className="text-[11px] text-slate-600 mb-0.5 block">
                              Nome *
                            </Label>
                            <Input
                              placeholder="Nome completo"
                              value={contact.name}
                              onChange={(e) => handleUpdateContact(idx, 'name', e.target.value)}
                              className="h-8 text-xs bg-white"
                            />
                          </div>

                          <div>
                            <Label className="text-[11px] text-slate-600 mb-0.5 block">
                              Cargo / Função (opcional)
                            </Label>
                            <Input
                              placeholder="Ex: Novos Negócios, Diretor"
                              value={contact.role || ''}
                              onChange={(e) => handleUpdateContact(idx, 'role', e.target.value)}
                              className="h-8 text-xs bg-white"
                            />
                          </div>

                          <div>
                            <Label className="text-[11px] text-slate-600 mb-0.5 block">
                              Telefone / WhatsApp
                            </Label>
                            <Input
                              placeholder="(00) 90000-0000"
                              value={contact.phone || ''}
                              onChange={(e) => handleUpdateContact(idx, 'phone', e.target.value)}
                              className="h-8 text-xs bg-white"
                            />
                          </div>

                          <div>
                            <Label className="text-[11px] text-slate-600 mb-0.5 block">
                              E-mail
                            </Label>
                            <Input
                              type="email"
                              placeholder="contato@empresa.com.br"
                              value={contact.email || ''}
                              onChange={(e) => handleUpdateContact(idx, 'email', e.target.value)}
                              className="h-8 text-xs bg-white"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs font-medium text-slate-700">
                    Observações & Histórico
                  </Label>
                  <Textarea
                    placeholder="Histórico da parceria, perfil construtivo de interesse, regiões preferenciais..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                    className="text-xs"
                  />
                </div>

                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl sm:col-span-2 border border-slate-200">
                  <div>
                    <span className="text-xs font-semibold text-slate-800 block">
                      Parceiro Ativo
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Parceiros inativos não conseguem autenticar ou visualizar oportunidades.
                    </span>
                  </div>
                  <Switch checked={isActive} onCheckedChange={setIsActive} />
                </div>
              </div>

              {/* PERFIL DO PARCEIRO — áreas, segmentos, produtos e praças de atuação */}
              <div className="space-y-3 sm:col-span-2">
                <div className="flex items-center gap-2 pt-1">
                  <div className="w-7 h-7 rounded-lg bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">Perfil do Parceiro</h4>
                    <p className="text-[11px] text-slate-500">
                      Marque os tamanhos de área, segmentos e produtos de interesse e cadastre as
                      praças de atuação (cidades + estado).
                    </p>
                  </div>
                </div>
                <PartnerProfileSection
                  interestAreas={interestAreas}
                  segments={profileSegments}
                  products={profileProducts}
                  operatingRegions={operatingRegions}
                  onToggleArea={(v) =>
                    setInterestAreas((prev) =>
                      prev.includes(v) ? prev.filter((x) => x !== v) : [...prev, v],
                    )
                  }
                  onToggleSegment={(v) =>
                    setProfileSegments((prev) =>
                      prev.includes(v) ? prev.filter((x) => x !== v) : [...prev, v],
                    )
                  }
                  onToggleProduct={(v) =>
                    setProfileProducts((prev) =>
                      prev.includes(v) ? prev.filter((x) => x !== v) : [...prev, v],
                    )
                  }
                  onClearAreas={() => setInterestAreas([])}
                  onClearSegments={() => setProfileSegments([])}
                  onClearProducts={() => setProfileProducts([])}
                  onRegionsChange={setOperatingRegions}
                  productOptions={productOptions}
                  disabled={!canEditProfile}
                />
              </div>
            </TabsContent>

            {/* ABA 2: PERMISSÕES DE CARTEIRA (INDIVIDUAL COMO CONTROLE PRINCIPAL + ATALHO POR ETAPA) */}
            <TabsContent value="permissions" className="mt-0 space-y-4">
              {/* Nível de Ação Padrão */}
              <div className="p-3.5 bg-blue-50/60 border border-blue-200/80 rounded-xl space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-blue-900 flex items-center gap-1.5">
                      <Shield className="w-4 h-4 text-blue-600" /> O que o parceiro pode fazer nas
                      áreas liberadas:
                    </span>
                    <p className="text-[11px] text-blue-700 mt-0.5">
                      Define a permissão geral do parceiro (pode ser refinada área a área
                      individualmente abaixo).
                    </p>
                  </div>
                  <Select
                    value={defaultPermission}
                    onValueChange={(v) => setDefaultPermission(v as PartnerActionPermission)}
                  >
                    <SelectTrigger className="w-full sm:w-52 h-8 text-xs bg-white font-medium border-blue-200">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="view">Somente Consultar (visualizar)</SelectItem>
                      <SelectItem value="comment">Consultar e Comentar</SelectItem>
                      <SelectItem value="attach">Consultar, Comentar e Anexar</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* CONTROLE PRINCIPAL: Liberação Individual de Terrenos Específicos */}
              <div className="p-4 bg-white border-2 border-blue-200/90 rounded-xl space-y-3 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                      <FileCheck2 className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-bold text-slate-900">
                          Liberação Individual de Terrenos Específicos
                        </h4>
                        <span className="text-[10px] font-bold uppercase tracking-wider bg-blue-600 text-white px-2 py-0.5 rounded-full">
                          Controle Principal
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Marque exatamente os terrenos que este parceiro poderá ver. Desmarcar revoga
                        o acesso imediatamente.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className="text-[11px] font-semibold bg-blue-50 text-blue-800 border-blue-200"
                    >
                      {selectedLandIds.length} terreno(s) liberado(s)
                    </Badge>
                  </div>
                </div>

                {/* Barra de busca de terrenos e ações em massa */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <Input
                      placeholder="Buscar por código (ex: TRN-0001), nome ou cidade..."
                      value={landSearchQuery}
                      onChange={(e) => setLandSearchQuery(e.target.value)}
                      className="h-8 pl-8 text-xs bg-slate-50 border-slate-200 focus:bg-white"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleSelectAllFiltered}
                      className="h-8 text-[11px] px-2.5 text-slate-600 hover:text-slate-900"
                      title="Marcar todos os terrenos visíveis na busca"
                    >
                      Marcar Filtrados
                    </Button>
                    {selectedLandIds.length > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleClearAllSelected}
                        className="h-8 text-[11px] px-2.5 text-red-600 hover:bg-red-50 hover:text-red-700"
                        title="Desmarcar todos os terrenos"
                      >
                        Limpar Seleção
                      </Button>
                    )}
                  </div>
                </div>

                {/* Lista de seleção individual */}
                <div className="max-h-64 overflow-y-auto space-y-1 pr-1 border border-slate-100 rounded-lg p-1 bg-slate-50/40">
                  {filteredLands.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400">
                      Nenhum terreno encontrado para a busca &ldquo;{landSearchQuery}&rdquo;.
                    </div>
                  ) : (
                    filteredLands.map((l) => {
                      const isSelected = selectedLandIds.includes(l.id)
                      const currentPerm = landSpecificPerms[l.id] || defaultPermission
                      const landStage = stages.find((s) => s.id === l.stage_id)

                      return (
                        <div
                          key={l.id}
                          className={`p-2.5 rounded-lg flex items-center justify-between gap-2 text-xs transition-colors border ${
                            isSelected
                              ? 'bg-blue-50/90 border-blue-300 shadow-2xs'
                              : 'bg-white border-slate-200/80 hover:bg-slate-50'
                          }`}
                        >
                          <label className="flex items-center gap-3 min-w-0 cursor-pointer flex-1 select-none">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleLand(l.id)}
                              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-mono text-[11px] font-bold text-blue-700 bg-blue-100/80 px-1.5 py-0.5 rounded">
                                  {l.code}
                                </span>
                                <span className="font-semibold text-slate-900 truncate">
                                  {l.name}
                                </span>
                                <span className="text-[11px] text-slate-500">
                                  ({l.city}/{l.state})
                                </span>
                                {landStage && (
                                  <span
                                    className="text-[10px] px-1.5 py-0.2 rounded-full font-medium"
                                    style={{
                                      backgroundColor: `${landStage.color}15`,
                                      color: landStage.color,
                                    }}
                                  >
                                    {landStage.name}
                                  </span>
                                )}
                              </div>
                            </div>
                          </label>

                          {/* Seletor de permissão por terreno */}
                          {isSelected && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <Select
                                value={currentPerm}
                                onValueChange={(val) =>
                                  setPermissionForLand(l.id, val as PartnerActionPermission)
                                }
                              >
                                <SelectTrigger className="h-7 text-[11px] w-36 bg-white border-blue-200">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="view">Somente Consultar</SelectItem>
                                  <SelectItem value="comment">Comentar</SelectItem>
                                  <SelectItem value="attach">Anexar Documentos</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          )}
                        </div>
                      )
                    })
                  )}
                </div>
              </div>

              {/* ATALHO OPCIONAL: Liberação em Lote por Etapa */}
              <div className="p-4 bg-slate-50/70 border border-slate-200 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-indigo-600" />
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-bold text-slate-900">
                          Liberação em Lote por Etapa do Processo
                        </h4>
                        <span className="text-[10px] text-slate-500 font-medium bg-slate-100 px-1.5 py-0.2 rounded">
                          Atalho Opcional
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Atalho rápido para selecionar todos os terrenos pertencentes a uma etapa
                        específica.
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-[10px] font-semibold bg-white">
                    {selectedStageIds.length} etapa(s)
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-1">
                  {stages.map((st) => {
                    const isSelected = selectedStageIds.includes(st.id)
                    const countInStage = lands.filter((l) => l.stage_id === st.id).length
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => toggleStage(st.id)}
                        className={`p-2.5 rounded-lg border text-left flex items-center justify-between transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-50/90 border-indigo-400 text-indigo-950 font-semibold shadow-2xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: st.color }}
                          />
                          <span className="text-xs truncate">{st.name}</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] text-slate-400">({countInStage})</span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            </TabsContent>

            {/* ABA 3: ACESSO & LOGIN PRÓPRIO */}
            <TabsContent value="access" className="mt-0 space-y-4">
              {!canManageAccess && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                  <strong>Aviso:</strong> Apenas Administradores e Gestores têm permissão para criar
                  logins e alterar níveis de acesso.
                </div>
              )}

              {/* Status do Login do Parceiro */}
              <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-900 font-bold text-xs">
                    <KeyRound className="w-4 h-4 text-amber-600" />
                    <span>Status do Login de Acesso</span>
                  </div>
                  <div>
                    {partner?.has_login ? (
                      <span className="font-semibold text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200 inline-flex items-center gap-1">
                        <Check className="w-3 h-3 text-emerald-600" /> Ativo
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500 bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200">
                        Sem login
                      </span>
                    )}
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  O parceiro usará estas credenciais na tela de login do Terreno Conectado com papel{' '}
                  <code>parceiro</code>. Ao autenticar, ele acessa exclusivamente o Portal de
                  Parceiros com os terrenos e permissões definidos na aba Permissões.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div className="space-y-1">
                    <Label className="text-xs font-medium text-slate-700">
                      E-mail de Login do Parceiro
                    </Label>
                    <Input
                      type="email"
                      placeholder="usuario@parceiro.com.br"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      disabled={!canManageAccess}
                      className="h-9 text-xs bg-white"
                    />
                    <p className="text-[10px] text-slate-400">
                      Pré-preenchido automaticamente com o e-mail do contato principal.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-medium text-slate-700">
                      {partner?.has_login
                        ? 'Nova Senha (min. 8 caracteres)'
                        : 'Senha de Acesso (min. 8 caracteres)'}
                    </Label>
                    <Input
                      type="password"
                      placeholder="••••••••"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      disabled={!canManageAccess}
                      className="h-9 text-xs bg-white"
                    />
                    <p className="text-[10px] text-slate-400">
                      {partner?.has_login
                        ? 'Preencha apenas para alterar a senha atual.'
                        : 'Defina a senha inicial que o Admin repassará ao parceiro.'}
                    </p>
                  </div>
                </div>

                {isEditing && canManageAccess && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                    <div className="text-xs text-slate-600">
                      {partner.has_login && partner.login_email && (
                        <span>
                          Conta vinculada: <strong>{partner.login_email}</strong>
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {partner.has_login ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => handleManageCredentials('deactivate')}
                            disabled={isSavingUser}
                            className="text-xs h-8 text-red-600 border-red-200 hover:bg-red-50 gap-1.5"
                          >
                            <UserX className="w-3.5 h-3.5" />
                            Desativar Login
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleManageCredentials('reset_password')}
                            disabled={isSavingUser || !loginPassword}
                            className="text-xs h-8 bg-amber-600 hover:bg-amber-700 text-white font-medium gap-1.5"
                          >
                            {isSavingUser ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                Atualizando...
                              </>
                            ) : (
                              'Redefinir Senha'
                            )}
                          </Button>
                        </>
                      ) : partner.user_id ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => handleManageCredentials('reactivate')}
                            disabled={isSavingUser}
                            className="text-xs h-8 text-emerald-700 border-emerald-200 hover:bg-emerald-50 gap-1.5"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            Reativar Login
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleManageCredentials('create')}
                            disabled={isSavingUser || !loginPassword}
                            className="text-xs h-8 bg-amber-600 hover:bg-amber-700 text-white font-medium gap-1.5"
                          >
                            Criar Novo Login
                          </Button>
                        </>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleManageCredentials('create')}
                          disabled={isSavingUser || !loginEmail || !loginPassword}
                          className="text-xs h-8 bg-amber-600 hover:bg-amber-700 text-white font-medium gap-1.5"
                        >
                          {isSavingUser ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              Criando login...
                            </>
                          ) : (
                            'Criar Login do Parceiro'
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                )}

                {!isEditing && (
                  <p className="text-[11px] text-slate-500 italic pt-1">
                    * Ao salvar este novo parceiro com e-mail e senha informados, a conta de acesso
                    será criada automaticamente vinculada ao parceiro.
                  </p>
                )}
              </div>

              {/* Níveis de Acesso e O que o Parceiro Vê */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-xs">
                  <Shield className="w-4 h-4 text-blue-600" />
                  <span>Níveis de Acesso e Visibilidade ao Logar</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Defina o que o parceiro pode visualizar e fazer no Portal de Parceiros quando
                  estiver autenticado.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1.5">
                    <span className="text-xs font-semibold text-slate-800 block">
                      Permissão Geral Padrão
                    </span>
                    <Select
                      value={defaultPermission}
                      onValueChange={(v) => setDefaultPermission(v as PartnerActionPermission)}
                      disabled={!canManageAccess}
                    >
                      <SelectTrigger className="h-8 text-xs bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="view">Somente Consultar (visualizar)</SelectItem>
                        <SelectItem value="comment">Consultar e Comentar</SelectItem>
                        <SelectItem value="attach">Consultar, Comentar e Anexar</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-[10px] text-slate-400">
                      Nível de interação padrão para os terrenos liberados.
                    </p>
                  </div>

                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1.5">
                    <span className="text-xs font-semibold text-slate-800 block">
                      Terrenos Liberados à Visualização
                    </span>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600">Total liberado:</span>
                      <Badge variant="outline" className="bg-blue-50 text-blue-800 border-blue-200">
                        {selectedLandIds.length} terreno(s)
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Etapas em lote:</span>
                      <span>{selectedStageIds.length} etapa(s)</span>
                    </div>
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      onClick={() => setActiveTab('permissions')}
                      className="p-0 h-auto text-xs text-indigo-600 hover:text-indigo-800"
                    >
                      Gerenciar terrenos específicos na aba Permissões →
                    </Button>
                  </div>
                </div>
              </div>
            </TabsContent>
          </div>
        </Tabs>

        {/* Rodapé com Ações */}
        <DialogFooter className="p-4 border-t border-slate-100 bg-slate-50 flex flex-row items-center justify-between">
          <div>
            {isEditing && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleDelete}
                className="text-xs text-red-600 hover:bg-red-50 hover:text-red-700 gap-1.5 h-8"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Excluir Parceiro
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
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
              type="button"
              size="sm"
              onClick={() => handleSave()}
              disabled={isSubmitting}
              className="text-xs h-8 bg-indigo-600 hover:bg-indigo-700 text-white font-medium gap-1.5"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Salvando...
                </>
              ) : (
                'Salvar Parceiro'
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
