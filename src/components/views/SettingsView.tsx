import React, { useState } from 'react'
import type { Stage, ProductOptionsSetting } from '@/types/crm'
import { stagesService, settingsService } from '@/services/crmService'
import { useAuth } from '@/contexts/AuthContext'
import { LegacyImportSection } from '@/components/settings/LegacyImportSection'
import { useToast } from '@/hooks/use-toast'
import {
  Settings,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Layers,
  Tag,
  Shield,
  Save,
  Loader2,
  Check,
  Mail,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'

interface SettingsViewProps {
  stages: Stage[]
  productOptions: ProductOptionsSetting
  onRefreshStages: () => Promise<void>
  onRefreshOptions: () => Promise<void>
}

export function SettingsView({
  stages,
  productOptions,
  onRefreshStages,
  onRefreshOptions,
}: SettingsViewProps) {
  const { user, role, canEdit } = useAuth()
  const { toast } = useToast()

  // Estados das Etapas
  const [stageList, setStageList] = useState<Stage[]>(stages)
  const [newStageName, setNewStageName] = useState('')
  const [newStageColor, setNewStageColor] = useState('#3B82F6')
  const [savingStages, setSavingStages] = useState(false)

  // Estados dos Produtos
  const [categories, setCategories] = useState<string[]>(productOptions.categories)
  const [tiers, setTiers] = useState<string[]>(productOptions.tiers)
  const [newCategory, setNewCategory] = useState('')
  const [newTier, setNewTier] = useState('')
  const [savingProducts, setSavingProducts] = useState(false)

  // Configurações Corporativas de E-mail
  const [emailSenderName, setEmailSenderName] = useState(() => {
    try {
      const saved = localStorage.getItem('soma_email_settings')
      if (saved) return JSON.parse(saved).senderName || ''
    } catch {
      /* ignore */
    }
    return user?.name || 'Terreno Conectado'
  })

  const [emailDefaultSignature, setEmailDefaultSignature] = useState(() => {
    try {
      const saved = localStorage.getItem('soma_email_settings')
      if (saved) return JSON.parse(saved).defaultSignature || ''
    } catch {
      /* ignore */
    }
    return `${user?.name || user?.email || 'Usuário'}\nTerreno Conectado — Conectamos potencial. Revelamos valor\ncontato@empresa.com.br`
  })

  const [emailMaxAttachmentsMb, setEmailMaxAttachmentsMb] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('soma_email_settings')
      if (saved) return Number(JSON.parse(saved).maxAttachmentsMb) || 25
    } catch {
      /* ignore */
    }
    return 25
  })

  const [savingEmailSettings, setSavingEmailSettings] = useState(false)

  const handleSaveEmailSettings = () => {
    setSavingEmailSettings(true)
    try {
      localStorage.setItem(
        'soma_email_settings',
        JSON.stringify({
          senderName: emailSenderName,
          defaultSignature: emailDefaultSignature,
          maxAttachmentsMb: emailMaxAttachmentsMb,
        }),
      )
      toast({
        title: 'Configurações de e-mail salvas',
        description: 'Assinatura padrão, remetente e limite de anexos atualizados com sucesso.',
      })
    } catch {
      toast({
        title: 'Erro ao salvar configurações',
        variant: 'destructive',
      })
    } finally {
      setSavingEmailSettings(false)
    }
  }

  // Atualizar lista se prop mudar
  React.useEffect(() => {
    setStageList(stages)
  }, [stages])

  React.useEffect(() => {
    setCategories(productOptions.categories)
    setTiers(productOptions.tiers)
  }, [productOptions])

  // Gerenciamento de Etapas
  const handleAddStage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newStageName.trim()) return

    setSavingStages(true)
    try {
      const nextOrder = stageList.length > 0 ? Math.max(...stageList.map((s) => s.order)) + 1 : 1
      await stagesService.create({
        name: newStageName.trim(),
        color: newStageColor,
        order: nextOrder,
        is_active: true,
      })
      toast({ title: 'Etapa adicionada com sucesso' })
      setNewStageName('')
      await onRefreshStages()
    } catch {
      toast({ variant: 'destructive', title: 'Erro ao criar etapa' })
    } finally {
      setSavingStages(false)
    }
  }

  const handleToggleStageActive = async (stage: Stage) => {
    try {
      await stagesService.update(stage.id, { is_active: !stage.is_active })
      toast({ title: `Etapa ${stage.is_active ? 'desativada' : 'ativada'}` })
      await onRefreshStages()
    } catch {
      toast({ variant: 'destructive', title: 'Erro ao atualizar etapa' })
    }
  }

  const handleMoveOrder = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1
    if (targetIndex < 0 || targetIndex >= stageList.length) return

    const current = stageList[index]
    const target = stageList[targetIndex]

    try {
      await Promise.all([
        stagesService.update(current.id, { order: target.order }),
        stagesService.update(target.id, { order: current.order }),
      ])
      await onRefreshStages()
    } catch {
      toast({ variant: 'destructive', title: 'Erro ao reordenar etapas' })
    }
  }

  const handleDeleteStage = async (id: string, name: string) => {
    if (
      !confirm(`Deseja realmente excluir a etapa "${name}"? Os terrenos continuarão preservados.`)
    )
      return
    try {
      await stagesService.delete(id)
      toast({ title: 'Etapa removida' })
      await onRefreshStages()
    } catch {
      toast({ variant: 'destructive', title: 'Erro ao excluir etapa' })
    }
  }

  // Gerenciamento de Produtos / Faixas
  const handleAddCategory = () => {
    if (newCategory.trim() && !categories.includes(newCategory.trim())) {
      setCategories([...categories, newCategory.trim()])
      setNewCategory('')
    }
  }

  const handleRemoveCategory = (cat: string) => {
    setCategories(categories.filter((c) => c !== cat))
  }

  const handleAddTier = () => {
    if (newTier.trim() && !tiers.includes(newTier.trim())) {
      setTiers([...tiers, newTier.trim()])
      setNewTier('')
    }
  }

  const handleRemoveTier = (tier: string) => {
    setTiers(tiers.filter((t) => t !== tier))
  }

  const handleSaveProducts = async () => {
    setSavingProducts(true)
    try {
      await settingsService.saveProductOptions({ categories, tiers })
      toast({ title: 'Configurações de Produto/Faixa salvas com sucesso' })
      await onRefreshOptions()
    } catch {
      toast({ variant: 'destructive', title: 'Erro ao salvar opções de produto' })
    } finally {
      setSavingProducts(false)
    }
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <Settings className="w-5 h-5 text-blue-600" />
          Configurações do CRM Imobiliário
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Personalize as etapas do processo imobiliário, vocações de produtos e faixas de padrão.
        </p>
      </div>

      {/* Importação do sistema antigo (só administrador) */}
      {role === 'admin' && (
        <LegacyImportSection
          onImported={() => {
            onRefreshStages()
            onRefreshOptions()
          }}
        />
      )}

      {/* SEÇÃO 1: GERENCIAMENTO DE ETAPAS DO KANBAN */}
      <Card className="border-slate-200 shadow-2xs bg-white">
        <CardHeader className="p-4 sm:p-5 pb-3">
          <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-600" />
            Etapas do Processo Imobiliário (Kanban)
          </CardTitle>
          <CardDescription className="text-xs text-slate-500">
            Adicione, renomeie, reordene ou desative etapas sem perder o histórico ou vínculos dos
            terrenos.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 sm:p-5 pt-0 space-y-4">
          {/* Formulário de Nova Etapa */}
          {canEdit && (
            <form
              onSubmit={handleAddStage}
              className="flex flex-wrap items-end gap-2.5 p-3 bg-slate-50 border border-slate-200 rounded-xl"
            >
              <div className="space-y-1 flex-1 min-w-[200px]">
                <Label className="text-xs text-slate-700 font-medium">Nome da Nova Etapa</Label>
                <Input
                  placeholder="Ex: Assinatura de Contrato Definitivo"
                  value={newStageName}
                  onChange={(e) => setNewStageName(e.target.value)}
                  className="h-8 text-xs bg-white border-slate-200"
                  required
                />
              </div>

              <div className="space-y-1 w-32">
                <Label className="text-xs text-slate-700 font-medium">Cor Identificadora</Label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={newStageColor}
                    onChange={(e) => setNewStageColor(e.target.value)}
                    className="w-8 h-8 rounded border border-slate-200 p-0.5 cursor-pointer bg-white"
                  />
                  <span className="font-mono text-xs text-slate-600">{newStageColor}</span>
                </div>
              </div>

              <Button
                type="submit"
                size="sm"
                disabled={savingStages || !newStageName.trim()}
                className="h-8 text-xs bg-[#1C1C1C] hover:bg-neutral-800 text-white font-semibold gap-1 border border-neutral-800"
              >
                <Plus className="w-3.5 h-3.5 text-brand-terracota" /> Adicionar Etapa
              </Button>
            </form>
          )}

          {/* Lista de Etapas Existentes */}
          <div className="space-y-2">
            {stageList.map((stage, idx) => (
              <div
                key={stage.id}
                className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-xl hover:border-slate-300 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0"
                    style={{ backgroundColor: stage.color || '#3B82F6' }}
                  />
                  <div>
                    <p className="text-xs font-bold text-slate-800">{stage.name}</p>
                    <span className="text-[10px] text-slate-400">Ordem: {stage.order}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveOrder(idx, 'up')}
                      className="p-1 rounded text-slate-400 hover:text-slate-700 disabled:opacity-30"
                      title="Mover para cima"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === stageList.length - 1}
                      onClick={() => handleMoveOrder(idx, 'down')}
                      className="p-1 rounded text-slate-400 hover:text-slate-700 disabled:opacity-30"
                      title="Mover para baixo"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1 text-xs text-slate-600 pl-2 border-l border-slate-200">
                    <span className="text-[11px]">{stage.is_active ? 'Ativa' : 'Inativa'}</span>
                    <Switch
                      checked={stage.is_active}
                      onCheckedChange={() => handleToggleStageActive(stage)}
                    />
                  </div>

                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => handleDeleteStage(stage.id, stage.name)}
                      className="p-1 text-slate-400 hover:text-red-600 ml-1"
                      title="Excluir etapa"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* SEÇÃO 2: PRODUTO / FAIXA EDITÁVEL */}
      <Card className="border-slate-200 shadow-2xs bg-white">
        <CardHeader className="p-4 sm:p-5 pb-3">
          <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Tag className="w-4 h-4 text-indigo-600" />
            Configuração de Produto / Vocação & Faixas
          </CardTitle>
          <CardDescription className="text-xs text-slate-500">
            Defina as categorias e padrões exibidos nas fichas e no filtro de busca.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 sm:p-5 pt-0 space-y-5">
          {/* Categorias */}
          <div>
            <Label className="text-xs font-semibold text-slate-700 block mb-1.5">
              Categorias de Vocação do Imóvel
            </Label>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {categories.map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1.5 text-xs bg-slate-100 text-slate-800 px-2.5 py-1 rounded-lg border border-slate-200"
                >
                  {cat}
                  <button
                    type="button"
                    onClick={() => handleRemoveCategory(cat)}
                    className="text-slate-400 hover:text-red-600"
                  >
                    &times;
                  </button>
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2 max-w-sm">
              <Input
                placeholder="Nova categoria..."
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="h-8 text-xs bg-slate-50 border-slate-200"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddCategory}
                className="h-8 text-xs"
              >
                Adicionar
              </Button>
            </div>
          </div>

          {/* Faixas */}
          <div className="pt-3 border-t border-slate-100">
            <Label className="text-xs font-semibold text-slate-700 block mb-1.5">
              Faixas de Padrão do Empreendimento
            </Label>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {tiers.map((tier) => (
                <span
                  key={tier}
                  className="inline-flex items-center gap-1.5 text-xs bg-indigo-50 text-indigo-800 px-2.5 py-1 rounded-lg border border-indigo-200"
                >
                  {tier}
                  <button
                    type="button"
                    onClick={() => handleRemoveTier(tier)}
                    className="text-indigo-400 hover:text-red-600"
                  >
                    &times;
                  </button>
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2 max-w-sm">
              <Input
                placeholder="Nova faixa..."
                value={newTier}
                onChange={(e) => setNewTier(e.target.value)}
                className="h-8 text-xs bg-slate-50 border-slate-200"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddTier}
                className="h-8 text-xs"
              >
                Adicionar
              </Button>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-end">
            <Button
              onClick={handleSaveProducts}
              disabled={savingProducts}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs h-9 gap-1.5"
            >
              {savingProducts ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Salvando...
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" /> Salvar Categorias e Faixas
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* SEÇÃO 2.5: CONFIGURAÇÕES DE E-MAIL (GMAIL POR USUÁRIO & POLÍTICAS) */}
      <Card className="border-slate-200 shadow-2xs bg-white">
        <CardHeader className="p-4 sm:p-5 pb-3">
          <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Mail className="w-4 h-4 text-blue-600" />
            Configurações de E-mail (Apresentação de Terrenos)
          </CardTitle>
          <CardDescription className="text-xs text-slate-500">
            Envio pelo e-mail do sistema, assinatura corporativa padrão e limite de tamanho de
            anexos.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 sm:p-5 pt-0 space-y-5">
          {/* Conexão com Gmail */}
          <div className="p-4 bg-blue-50/60 border border-blue-200 rounded-xl space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-blue-950 block">
                  Conexão de E-mail do Usuário Logado
                </span>
                <p className="text-xs text-blue-800/80 mt-0.5 max-w-lg">
                  Os e-mails de apresentação saem pelo <strong>e-mail do sistema</strong>{' '}
                  (configurado no servidor). O nome de quem envia aparece no remetente e as
                  respostas do parceiro chegam direto no seu e-mail.
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-blue-200/60 flex items-center gap-2 text-[11px] text-blue-900">
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>
                Usuário atual: <strong>{user?.name}</strong> ({user?.email}) • Perfil:{' '}
                <strong className="uppercase">{user?.role}</strong>
              </span>
            </div>
          </div>

          {/* Permissão de envio por perfil */}
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs space-y-1 text-amber-900">
            <p className="font-semibold flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-amber-700" />
              Política de Permissão de Disparo
            </p>
            <p className="text-amber-800 text-[11px]">
              Apenas usuários com perfil <strong>Administrador</strong> e <strong>Gestor</strong>{' '}
              têm autorização para disparar apresentações de terrenos por e-mail. Usuários
              Colaboradores, Consultas e Parceiros possuem bloqueio no frontend e validação
              restritiva em tempo de execução no backend.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label className="text-xs font-semibold text-slate-700 block mb-1">
                Nome de Exibição do Remetente
              </Label>
              <Input
                placeholder="Ex: Seu Nome | Terreno Conectado"
                value={emailSenderName}
                onChange={(e) => setEmailSenderName(e.target.value)}
                className="h-8 text-xs bg-slate-50 border-slate-200"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Identificação do remetente exibida nos e-mails gerados.
              </p>
            </div>

            <div>
              <Label className="text-xs font-semibold text-slate-700 block mb-1">
                Limite Máximo de Anexos (MB)
              </Label>
              <Input
                type="number"
                min={1}
                max={25}
                value={emailMaxAttachmentsMb}
                onChange={(e) => setEmailMaxAttachmentsMb(Number(e.target.value) || 25)}
                className="h-8 text-xs bg-slate-50 border-slate-200"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Padrão recomendado: <strong>25 MB</strong> (limite prático suportado pelo Gmail).
              </p>
            </div>

            <div className="sm:col-span-2">
              <Label className="text-xs font-semibold text-slate-700 block mb-1">
                Assinatura Padrão de E-mail
              </Label>
              <Textarea
                rows={3}
                placeholder="Nome, cargo e contatos institucionais..."
                value={emailDefaultSignature}
                onChange={(e) => setEmailDefaultSignature(e.target.value)}
                className="text-xs bg-slate-50 border-slate-200"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Inserida automaticamente no rodapé das apresentações de terrenos enviadas aos
                clientes.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-end">
            <Button
              onClick={handleSaveEmailSettings}
              disabled={savingEmailSettings}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs h-9 gap-1.5"
            >
              <Save className="w-3.5 h-3.5" /> Salvar Configurações de E-mail
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* SEÇÃO 3: SEGURANÇA E BACKUP NATIVO */}
      <Card className="border-slate-200 shadow-2xs bg-white">
        <CardHeader className="p-4 sm:p-5 pb-3">
          <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-600" />
            Segurança, Perfis de Usuário & Backup da Plataforma
          </CardTitle>
          <CardDescription className="text-xs text-slate-500">
            Políticas de controle de acesso ativas e persistência em nuvem.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 sm:p-5 pt-0 space-y-3 text-xs text-slate-600">
          <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-xl space-y-1">
            <p className="font-semibold text-emerald-900">Perfis de Acesso Suportados:</p>
            <ul className="list-disc list-inside space-y-0.5 text-slate-700">
              <li>
                <strong>Administrador:</strong> Acesso irrestrito a configurações, dados sensíveis
                (CPF/CNPJ) e relatórios.
              </li>
              <li>
                <strong>Gestor:</strong> Gestão completa de terrenos, propostas e movimentações de
                funil.
              </li>
              <li>
                <strong>Colaborador:</strong> Cadastro de terrenos, inclusão de anexos e anotações
                de reuniões.
              </li>
              <li>
                <strong>Consulta:</strong> Acesso somente-leitura com mascaramento de documentos
                societários.
              </li>
            </ul>
          </div>
          <p className="text-[11px] text-slate-500">
            * Os dados ficam no Supabase (PostgreSQL), com regras de acesso por perfil e anexos
            guardados na pasta privada do sistema.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
