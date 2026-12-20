import { useState, useEffect, useMemo } from 'react'
import {
  Users,
  Loader2,
  RefreshCw,
  Plus,
  ShieldCheck,
  FileSpreadsheet,
  Handshake,
  Users as UsersIcon,
  Mail,
  Phone,
  Building2,
  FileText,
  MoreVertical,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { PartnerImportModal } from '@/components/partners/PartnerImportModal'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useToast } from '@/hooks/use-toast'
import { usersAdminService, type TeamUser, type SimpleLevel } from '@/services/usersService'
import { formatDateBr } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'

const levelLabels: Record<string, string> = {
  admin: 'Administrador',
  gestor: 'Administrador',
  colaborador: 'Administrador',
  consulta: 'Visualizador',
  parceiro: 'Visualizador',
}

const emailOk = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())

export function UsersView() {
  const { toast } = useToast()
  const { user: me } = useAuth()
  const [users, setUsers] = useState<TeamUser[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [activeTab, setActiveTab] = useState<'equipe' | 'parceiros'>('equipe')
  const [partnerImportOpen, setPartnerImportOpen] = useState(false)
  const [search, setSearch] = useState('')

  // Modal de criar/editar
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<TeamUser | null>(null)
  const [formName, setFormName] = useState('')
  const [formEmail, setFormEmail] = useState('')
  const [formPassword, setFormPassword] = useState('')
  const [formLevel, setFormLevel] = useState<SimpleLevel>('visualizador')
  const [saving, setSaving] = useState(false)

  // Desativar / reativar
  const [confirmTarget, setConfirmTarget] = useState<{ user: TeamUser; active: boolean } | null>(
    null,
  )
  const [togglingId, setTogglingId] = useState<string | null>(null)

  // Excluir usuário (ação permanente, só Admin)
  const [deleteTarget, setDeleteTarget] = useState<TeamUser | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = async () => {
    setLoading(true)
    setLoadError('')
    try {
      setUsers(await usersAdminService.list())
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Falha ao carregar usuários.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const openCreate = () => {
    setEditing(null)
    setFormName('')
    setFormEmail('')
    setFormPassword('')
    setFormLevel('visualizador')
    setFormOpen(true)
  }

  const openEdit = (u: TeamUser) => {
    setEditing(u)
    setFormName(u.name)
    setFormEmail(u.email)
    setFormPassword('')
    setFormLevel(levelLabels[u.role] === 'Administrador' ? 'administrador' : 'visualizador')
    setFormOpen(true)
  }

  const handleSave = async () => {
    if (!formName.trim()) {
      toast({ variant: 'destructive', title: 'Informe o nome do usuário.' })
      return
    }
    if (!emailOk(formEmail)) {
      toast({ variant: 'destructive', title: 'Informe um e-mail válido.' })
      return
    }
    if (!editing && formPassword.length < 8) {
      toast({
        variant: 'destructive',
        title: 'A senha deve ter no mínimo 8 caracteres.',
      })
      return
    }
    if (editing && formPassword && formPassword.length < 8) {
      toast({
        variant: 'destructive',
        title: 'A nova senha deve ter no mínimo 8 caracteres.',
      })
      return
    }

    setSaving(true)
    try {
      if (editing) {
        await usersAdminService.update({
          id: editing.id,
          name: formName.trim(),
          email: formEmail.trim().toLowerCase(),
          password: formPassword || undefined,
          level: formLevel,
        })
        toast({ title: 'Usuário atualizado com sucesso.' })
      } else {
        await usersAdminService.create({
          name: formName.trim(),
          email: formEmail.trim().toLowerCase(),
          password: formPassword,
          level: formLevel,
        })
        toast({
          title: 'Usuário criado com sucesso.',
          description: 'Esta pessoa já pode entrar com o e-mail e a senha definidos.',
        })
      }
      setFormOpen(false)
      await load()
    } catch (err) {
      toast({
        variant: 'destructive',
        title: editing ? 'Falha ao atualizar usuário.' : 'Falha ao criar usuário.',
        description: err instanceof Error ? err.message : undefined,
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteUser = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const res = await usersAdminService.remove({ id: deleteTarget.id })
      setUsers((prev) => prev.filter((x) => x.id !== deleteTarget.id))
      toast({
        title: 'Usuário excluído',
        description: res.partner_unlinked
          ? 'O parceiro vinculado permaneceu cadastrado, apenas sem acesso de login.'
          : 'A ação é permanente. O histórico dele permanece no sistema.',
      })
      setDeleteTarget(null)
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Falha ao excluir usuário.',
        description: err instanceof Error ? err.message : undefined,
      })
    } finally {
      setDeleting(false)
    }
  }

  const handleToggleActive = async () => {
    if (!confirmTarget) return
    setTogglingId(confirmTarget.user.id)
    setConfirmTarget(null)
    try {
      await usersAdminService.setActive({
        id: confirmTarget.user.id,
        is_active: confirmTarget.active,
      })
      toast({
        title: confirmTarget.active ? 'Usuário reativado.' : 'Usuário desativado.',
        description: confirmTarget.active
          ? undefined
          : 'O histórico dele foi mantido e o login está bloqueado.',
      })
      await load()
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Falha ao alterar o status.',
        description: err instanceof Error ? err.message : undefined,
      })
    } finally {
      setTogglingId(null)
    }
  }

  // Separação em equipe interna e parceiros
  const teamUsers = useMemo(() => users.filter((u) => u.role !== 'parceiro'), [users])
  const partnerUsers = useMemo(() => users.filter((u) => u.role === 'parceiro'), [users])

  const currentList = activeTab === 'equipe' ? teamUsers : partnerUsers

  const filtered = useMemo(() => {
    if (!search.trim()) return currentList
    const q = search.toLowerCase()
    return currentList.filter((u) => {
      const matchName = u.name?.toLowerCase().includes(q)
      const matchEmail = u.email?.toLowerCase().includes(q)
      const matchCompany = u.company?.toLowerCase().includes(q)
      const matchCreci = u.creci?.toLowerCase().includes(q)
      return matchName || matchEmail || matchCompany || matchCreci
    })
  }, [currentList, search])

  const activeCount = currentList.filter((u) => u.is_active).length

  // Apenas Admin cria usuários (Gestor não cria usuários)
  const isAdmin = me?.role === 'admin' || me?.is_master

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold tracking-tight text-[#1C1C1C]">Usuários</h2>
            <Badge className="bg-[#1C1C1C] text-white border border-neutral-800 hover:bg-[#1C1C1C]">
              <ShieldCheck className="w-3 h-3 mr-1 text-brand-terracota" /> Acesso mãe
            </Badge>
          </div>
          <p className="text-xs text-brand-grafite-muted mt-0.5">
            Gestão da equipe e da rede de parceiros: níveis de acesso, senhas e status dos usuários
            do CRM.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={load}
            className="text-xs h-9 gap-1.5 border-brand-line bg-brand-surface text-brand-grafite hover:bg-brand-papel"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Atualizar
          </Button>

          {/* Botão Importar Planilha (visível na aba Parceiros, apenas para Admin) */}
          {isAdmin && activeTab === 'parceiros' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPartnerImportOpen(true)}
              className="border-brand-line bg-brand-surface text-brand-grafite hover:bg-brand-papel font-medium text-xs h-9 gap-1.5 shadow-2xs"
            >
              <FileSpreadsheet className="w-4 h-4 text-brand-terracota" />
              <span>Importar Planilha</span>
            </Button>
          )}

          {/* Botão Novo Usuário (apenas para Admin) */}
          {isAdmin && (
            <Button
              size="sm"
              onClick={openCreate}
              className="bg-[#1C1C1C] hover:bg-neutral-800 text-white font-semibold text-xs h-9 gap-1.5 shadow-2xs border border-neutral-800"
            >
              <Plus className="w-4 h-4 text-brand-terracota" /> Novo Usuário
            </Button>
          )}
        </div>
      </div>

      {/* Abas: Equipe Interna vs Parceiros */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          setActiveTab(v as 'equipe' | 'parceiros')
          setSearch('')
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1 border-b border-slate-200">
          <TabsList className="bg-slate-100 p-1 rounded-xl">
            <TabsTrigger
              value="equipe"
              className="text-xs font-semibold gap-1.5 px-3 py-1.5 data-[state=active]:bg-white data-[state=active]:text-slate-900"
            >
              <UsersIcon className="w-3.5 h-3.5" />
              <span>Equipe ({teamUsers.length})</span>
            </TabsTrigger>
            <TabsTrigger
              value="parceiros"
              className="text-xs font-semibold gap-1.5 px-3 py-1.5 data-[state=active]:bg-white data-[state=active]:text-indigo-700"
            >
              <Handshake className="w-3.5 h-3.5" />
              <span>Parceiros ({partnerUsers.length})</span>
            </TabsTrigger>
          </TabsList>

          {activeTab === 'parceiros' && (
            <p className="text-[11px] text-slate-500">
              Usuários cadastrados com papel de parceiro para acesso ao portal externo de terrenos.
            </p>
          )}
        </div>
      </Tabs>

      {/* Resumo */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
          <p className="text-xs font-semibold text-slate-500">
            {activeTab === 'equipe' ? 'Membros da equipe' : 'Parceiros cadastrados'}
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{currentList.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
          <p className="text-xs font-semibold text-slate-500">Ativos</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{activeCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs col-span-2 sm:col-span-1">
          <p className="text-xs font-semibold text-slate-500">Desativados</p>
          <p className="text-2xl font-bold text-slate-400 mt-1">
            {currentList.length - activeCount}
          </p>
        </div>
      </div>

      {/* Busca */}
      <Input
        placeholder={
          activeTab === 'equipe'
            ? 'Buscar por nome ou e-mail...'
            : 'Buscar por nome, e-mail, empresa ou CRECI...'
        }
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="bg-white border-slate-200 text-xs h-9 max-w-sm"
      />

      {/* Lista */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
        {loading ? (
          <div className="py-14 flex flex-col items-center gap-2 text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
            <p className="text-sm font-medium">Carregando usuários...</p>
          </div>
        ) : loadError ? (
          <div className="py-14 text-center space-y-3 px-4">
            <p className="text-sm text-red-600 font-medium">{loadError}</p>
            <Button variant="outline" size="sm" onClick={load}>
              Tentar novamente
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#1C1C1C] border-b border-neutral-800 text-white font-semibold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4">Nome</th>
                  <th className="py-3 px-4">E-mail de login</th>
                  <th className="py-3 px-4">Nível de acesso</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Criado em</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-line">
                {filtered.map((u) => {
                  const isMe = u.id === me?.id
                  const isMaster = u.is_master
                  return (
                    <tr
                      key={u.id}
                      className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0">
                            {u.name?.charAt(0).toUpperCase() || 'U'}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 truncate flex items-center gap-1.5">
                              {u.name || '—'}
                              {isMe && (
                                <span className="text-[10px] font-medium text-blue-700 bg-blue-50 border border-blue-100 px-1.5 py-0 rounded">
                                  você
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{u.email}</td>
                      <td className="py-3 px-4">
                        {isMaster ? (
                          <Badge className="bg-violet-100 text-violet-800 border border-violet-200 hover:bg-violet-100">
                            Acesso mãe
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className={
                              levelLabels[u.role] === 'Administrador'
                                ? 'bg-blue-50 text-blue-800 border-blue-200'
                                : 'bg-slate-50 text-slate-600 border-slate-200'
                            }
                          >
                            {levelLabels[u.role] || u.role}
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {isMaster ? (
                          <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-50">
                            Ativo
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className={
                              u.is_active
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-500 border-slate-200'
                            }
                          >
                            {u.is_active ? 'Ativo' : 'Inativo'}
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-500">{formatDateBr(u.created)}</td>
                      <td className="py-3 px-4 text-right">
                        {isMaster ? (
                          <span className="text-[11px] text-slate-400 italic">
                            Acesso protegido
                          </span>
                        ) : (
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openEdit(u)}
                              className="h-7 px-2.5 text-[11px] border-slate-200 text-slate-700 hover:bg-slate-100"
                            >
                              Editar
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={togglingId === u.id}
                              onClick={() => setConfirmTarget({ user: u, active: !u.is_active })}
                              className={
                                u.is_active
                                  ? 'h-7 px-2.5 text-[11px] border-red-200 text-red-700 hover:bg-red-50'
                                  : 'h-7 px-2.5 text-[11px] border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                              }
                            >
                              {togglingId === u.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : u.is_active ? (
                                'Desativar'
                              ) : (
                                'Reativar'
                              )}
                            </Button>
                            {isAdmin && (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    aria-label={`Ações para ${u.name || 'usuário'}`}
                                    className="h-7 w-7 p-0 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                                  >
                                    <MoreVertical className="w-4 h-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-44">
                                  <DropdownMenuItem
                                    onClick={() => setDeleteTarget(u)}
                                    className="text-red-600 focus:bg-red-50 focus:text-red-700 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 mr-2" />
                                    Excluir usuário
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      Nenhum usuário encontrado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Criar / Editar */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar usuário' : 'Novo usuário'}</DialogTitle>
            <DialogDescription>
              {editing
                ? 'Altere os dados, a senha de acesso ou o nível do usuário.'
                : 'Defina nome, e-mail de login, senha e nível de acesso. A pessoa já pode entrar com essas credenciais.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label htmlFor="user-name">Nome</Label>
              <Input
                id="user-name"
                placeholder="Nome completo"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="user-email">E-mail de login</Label>
              <Input
                id="user-email"
                type="email"
                placeholder="usuario@empresa.com"
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="user-password">
                {editing ? 'Nova senha (opcional — reset de acesso)' : 'Senha'}
              </Label>
              <Input
                id="user-password"
                type="password"
                placeholder="Mínimo de 8 caracteres"
                value={formPassword}
                onChange={(e) => setFormPassword(e.target.value)}
              />
              {editing && (
                <p className="text-[11px] text-slate-500">
                  Deixe em branco para manter a senha atual.
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Nível de acesso</Label>
              <RadioGroup
                value={formLevel}
                onValueChange={(v) => setFormLevel(v as SimpleLevel)}
                className="grid grid-cols-1 gap-2"
              >
                <label
                  htmlFor="level-admin"
                  className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer transition-colors ${
                    formLevel === 'administrador'
                      ? 'border-blue-400 bg-blue-50/60'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <RadioGroupItem value="administrador" id="level-admin" className="mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-slate-800">Administrador</p>
                    <p className="text-[11px] text-slate-500">
                      Acesso pleno: cadastra e edita terrenos, tarefas, documentos e envia
                      apresentações por e-mail.
                    </p>
                  </div>
                </label>
                <label
                  htmlFor="level-viewer"
                  className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer transition-colors ${
                    formLevel === 'visualizador'
                      ? 'border-blue-400 bg-blue-50/60'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <RadioGroupItem value="visualizador" id="level-viewer" className="mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-slate-800">Visualizador</p>
                    <p className="text-[11px] text-slate-500">
                      Somente consulta: acompanha o painel e os terrenos, sem editar nada e sem
                      enviar e-mails.
                    </p>
                  </div>
                </label>
              </RadioGroup>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button
              onClick={handleSave}
              disabled={saving}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {editing ? 'Salvar alterações' : 'Criar usuário'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmação de desativar/reativar */}
      <AlertDialog open={!!confirmTarget} onOpenChange={(o) => !o && setConfirmTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmTarget?.active ? 'Reativar usuário?' : 'Desativar usuário?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmTarget?.active
                ? `${confirmTarget?.user.name} voltará a entrar no sistema normalmente.`
                : `${confirmTarget?.user.name} perderá o acesso ao sistema, mas todo o histórico dele (terrenos, tarefas e e-mails) será mantido.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleToggleActive}
              className={
                confirmTarget?.active
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-red-600 hover:bg-red-700'
              }
            >
              {confirmTarget?.active ? 'Reativar' : 'Desativar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmação de Excluir usuário (permanente, com vínculo de parceiro apenas desvinculado) */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(o) => {
          if (!o && !deleting) setDeleteTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir usuário?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-slate-600">
                <p>
                  Você está excluindo <span className="font-semibold">{deleteTarget?.name}</span> (
                  {deleteTarget?.email}). Esta ação é{' '}
                  <span className="font-semibold text-red-600">permanente</span> e não pode ser
                  desfeita.
                </p>
                <p>
                  O histórico dele (tarefas, e-mails e terrenos) permanece registrado no sistema.
                </p>
                {deleteTarget?.partner_id && (
                  <p>
                    Este usuário tem vínculo com um parceiro: o parceiro continuará cadastrado,
                    apenas sem acesso de login.
                  </p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(ev) => {
                ev.preventDefault()
                handleDeleteUser()
              }}
              disabled={deleting}
              className="bg-red-600 text-white hover:bg-red-700 focus:ring-red-600"
            >
              {deleting && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
              {deleting ? 'Excluindo...' : 'Excluir definitivamente'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Modal de Importação de Parceiros em Lote via Planilha */}
      <PartnerImportModal
        isOpen={partnerImportOpen}
        onClose={() => setPartnerImportOpen(false)}
        onSuccess={() => {
          load()
        }}
      />
    </div>
  )
}
