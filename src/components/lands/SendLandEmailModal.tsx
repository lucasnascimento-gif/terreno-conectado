import React, { useState, useEffect, useMemo } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Mail, Send, CheckCircle2, Eye, ArrowLeft, Loader2, Lock } from 'lucide-react'
import { Land, LandDocument } from '@/types/crm'
import { documentsService, emailSendsService } from '@/services/crmService'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { formatArea, formatCurrency } from '@/lib/formatters'
import { useDocumentFileStatus, DocumentFileStatus } from '@/hooks/useDocumentFileStatus'
import {
  SendLandEmailAttachments,
  formatSize,
  isDocUnavailable,
} from '@/components/lands/SendLandEmailAttachments'
import {
  PartnerRecipientSelect,
  buildPartnerEmailOptions,
  PartnerEmailOption,
} from '@/components/lands/PartnerRecipientSelect'
import { partnersService } from '@/services/crmService'
import type { PartnerRecord } from '@/types/crm'

interface SendLandEmailModalProps {
  land: Land | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
  onNavigateToSettings?: () => void
}

/* Anexos bloqueados: apenas executáveis/scripts que o Gmail recusa.
   KMZ/KML/ZIP (mapas), CSV/TXT/OFX (dados) e demais documentos entram normalmente. */
const BLOCKED_ATTACHMENT_EXTENSIONS = new Set([
  '.exe',
  '.msi',
  '.bat',
  '.cmd',
  '.com',
  '.scr',
  '.sh',
  '.js',
  '.jar',
  '.apk',
  '.vbs',
  '.ps1',
])

export const SendLandEmailModal: React.FC<SendLandEmailModalProps> = ({
  land,
  open,
  onOpenChange,
  onSuccess,
  onNavigateToSettings,
}) => {
  const { user } = useAuth()
  const { toast } = useToast()

  const [step, setStep] = useState<'form' | 'preview'>('form')

  // Destinatários (seleção restrita aos parceiros cadastrados)
  const [recipients, setRecipients] = useState<PartnerEmailOption[]>([])
  const [recipientName, setRecipientName] = useState('')
  const [partners, setPartners] = useState<PartnerRecord[]>([])
  const [loadingPartners, setLoadingPartners] = useState(false)

  // CC e CCO
  const [showCc, setShowCc] = useState(false)
  const [showBcc, setShowBcc] = useState(false)
  const [ccList, setCcList] = useState<PartnerEmailOption[]>([])
  const [bccList, setBccList] = useState<PartnerEmailOption[]>([])

  // Conteúdo
  const [subject, setSubject] = useState('')
  const [complementaryMessage, setComplementaryMessage] = useState('')

  // Documentos
  const [documents, setDocuments] = useState<LandDocument[]>([])
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([])
  const [loadingDocs, setLoadingDocs] = useState(false)

  // Status de envio e conectividade
  const [isSending, setIsSending] = useState(false)

  // Configurações do localStorage (remetente, assinatura, limite)
  const [settings, setSettings] = useState({
    senderName: '',
    defaultSignature: '',
    maxAttachmentsMb: 25,
  })

  // Carregar configurações locais
  useEffect(() => {
    try {
      const saved = localStorage.getItem('soma_email_settings')
      if (saved) {
        const parsed = JSON.parse(saved)
        setSettings({
          senderName: parsed.senderName || '',
          defaultSignature: parsed.defaultSignature || '',
          maxAttachmentsMb: Number(parsed.maxAttachmentsMb) || 25,
        })
      }
    } catch {
      /* ignore */
    }
  }, [open])

  // Carregar parceiros cadastrados (única fonte de destinatários permitida)
  useEffect(() => {
    if (!open) return
    let isMounted = true
    setLoadingPartners(true)
    partnersService
      .list()
      .then((list) => {
        if (isMounted) setPartners(list)
      })
      .catch(() => {
        if (isMounted) setPartners([])
      })
      .finally(() => {
        if (isMounted) setLoadingPartners(false)
      })
    return () => {
      isMounted = false
    }
  }, [open])

  // Quando o terreno muda ou modal abre, inicializar valores
  useEffect(() => {
    if (!land || !open) return

    setStep('form')
    setRecipients([])
    setRecipientName('')
    setCcList([])
    setBccList([])
    setShowCc(false)
    setShowBcc(false)
    setComplementaryMessage('')

    // Assunto pré-preenchido editável
    const locationStr = land.city && land.state ? ` – ${land.city}/${land.state}` : ''
    const initialSubject = `Terreno Conectado | Apresentação de Terreno – ${land.name}${locationStr}`
    setSubject(initialSubject)

    // Carregar documentos do terreno
    setLoadingDocs(true)
    documentsService
      .listByLand(land.id)
      .then((docs) => {
        // O Gmail aceita praticamente qualquer anexo (KMZ/KML/ZIP são zip, CSV/TXT/OFX são texto):
        // bloquear apenas executáveis/scripts; todo documento com arquivo entra na seleção.
        const compatibleDocs = docs.filter((d) => {
          const fn = (d.file || '').toLowerCase()
          const ext = fn.slice(fn.lastIndexOf('.'))
          return !BLOCKED_ATTACHMENT_EXTENSIONS.has(ext)
        })
        setDocuments(compatibleDocs)
        // Todos os documentos compatíveis vêm marcados; indisponíveis saem da seleção na verificação
        setSelectedDocIds(compatibleDocs.map((d) => d.id))
      })
      .catch(() => {
        setDocuments([])
      })
      .finally(() => {
        setLoadingDocs(false)
      })
  }, [land, open])

  // E-mails efetivos a partir das seleções de parceiros
  const recipientEmails = useMemo(() => recipients.map((r) => r.email), [recipients])
  const ccEmails = useMemo(() => ccList.map((r) => r.email), [ccList])
  const bccEmails = useMemo(() => bccList.map((r) => r.email), [bccList])

  // Toggle documentos
  const toggleDoc = (id: string) => {
    setSelectedDocIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]))
  }

  // Verificação de existência/tamanho no storage (HEAD por arquivo, com cache)
  const docUrls = useMemo(() => documents.map((d) => documentsService.getFileUrl(d)), [documents])
  const fileStatusByUrl = useDocumentFileStatus(docUrls)
  const docStatusById = useMemo(() => {
    const map: Record<string, DocumentFileStatus | undefined> = {}
    documents.forEach((d) => {
      const url = documentsService.getFileUrl(d)
      map[d.id] = url ? fileStatusByUrl[url] : undefined
    })
    return map
  }, [documents, fileStatusByUrl])

  // Documentos disponíveis no storage e seleção efetiva (indisponíveis nunca entram no envio)
  const availableDocs = useMemo(
    () => documents.filter((d) => !isDocUnavailable(d, docStatusById[d.id])),
    [documents, docStatusById],
  )
  const effectiveSelectedIds = useMemo(
    () => selectedDocIds.filter((id) => availableDocs.some((d) => d.id === id)),
    [selectedDocIds, availableDocs],
  )
  const allSelected =
    availableDocs.length > 0 && effectiveSelectedIds.length === availableDocs.length
  const selectedDocs = documents.filter((d) => effectiveSelectedIds.includes(d.id))
  const checkingAttachments = selectedDocs.some((d) => !docStatusById[d.id])

  // Tamanho somado a partir do Content-Length; arquivo sem tamanho informado conta como 0 (sinalizado na UI)
  const totalSizeBytes = selectedDocs.reduce(
    (acc, doc) => acc + (docStatusById[doc.id]?.size ?? 0),
    0,
  )
  const unknownSizeCount = selectedDocs.filter((d) => docStatusById[d.id]?.size == null).length

  const toggleSelectAll = () => {
    setSelectedDocIds(allSelected ? [] : availableDocs.map((d) => d.id))
  }

  const totalSizeMb = totalSizeBytes / (1024 * 1024)
  const isOverSizeLimit = totalSizeMb > settings.maxAttachmentsMb

  // Validação para avançar para a pré-visualização
  const handleProceedToPreview = () => {
    if (recipients.length === 0) {
      toast({
        title: 'Destinatário obrigatório',
        description: 'Selecione pelo menos um parceiro cadastrado no campo Destinatários (Para).',
        variant: 'destructive',
      })
      return
    }

    if (!subject.trim()) {
      toast({
        title: 'Assunto obrigatório',
        description: 'O assunto do e-mail não pode ficar em branco.',
        variant: 'destructive',
      })
      return
    }

    if (isOverSizeLimit) {
      toast({
        title: 'Limite de anexos excedido',
        description: `O total de anexos selecionados (${totalSizeMb.toFixed(1)} MB) excede o limite prático do Gmail (${settings.maxAttachmentsMb} MB). Selecione menos arquivos.`,
        variant: 'destructive',
      })
      return
    }

    setStep('preview')
  }

  // Envio do e-mail
  const handleSendEmail = async () => {
    if (!land) return

    if (isOverSizeLimit) {
      toast({
        title: 'Tamanho de anexos excedido',
        description: `Reduza a quantidade de arquivos para ficar abaixo de ${settings.maxAttachmentsMb} MB.`,
        variant: 'destructive',
      })
      return
    }

    setIsSending(true)

    try {
      const res = await emailSendsService.sendPresentation({
        landId: land.id,
        partnerIds: recipients.map((r) => r.partnerId),
        recipients: recipientEmails,
        cc: ccEmails,
        bcc: bccEmails,
        recipientName: recipientName.trim(),
        subject: subject.trim(),
        complementaryMessage: complementaryMessage.trim(),
        selectedDocIds: effectiveSelectedIds,
        customSignature: settings.defaultSignature,
        maxAttachmentsMb: settings.maxAttachmentsMb,
      })

      if (res.success) {
        toast({
          title: 'E-mail enviado com sucesso!',
          description: `Apresentação de "${land.name}" enviada para ${recipientEmails.join(', ')} com ${effectiveSelectedIds.length} anexo(s).`,
        })
        onOpenChange(false)
        if (onSuccess) onSuccess()
      } else {
        toast({
          title: 'Falha no envio',
          description: res.message || 'Não foi possível disparar o e-mail.',
          variant: 'destructive',
        })
      }
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Erro inesperado ao enviar e-mail.'
      toast({
        title: 'Erro ao enviar e-mail',
        description: errorMsg,
        variant: 'destructive',
      })
    } finally {
      setIsSending(false)
    }
  }

  const isRoleAllowed = user?.role === 'admin' || user?.role === 'gestor'

  return (
    <Dialog open={open} onOpenChange={(v) => !isSending && onOpenChange(v)}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
        <DialogHeader className="p-6 pb-4 border-b bg-slate-50/80 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-blue-100 text-blue-700">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-slate-900">
                  {step === 'form'
                    ? 'Enviar Apresentação por E-mail'
                    : 'Pré-visualização do E-mail'}
                </DialogTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Terreno: <strong className="text-slate-800">{land?.name}</strong> ({land?.code})
                </p>
              </div>
            </div>
            <Badge
              variant="outline"
              className="bg-emerald-50 text-emerald-700 border-emerald-200 gap-1.5 py-1"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Envio pelo e-mail do sistema
            </Badge>
          </div>
        </DialogHeader>

        {!isRoleAllowed ? (
          <div className="p-8 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center">
              <Lock className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Permissão Insuficiente</h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto mt-1">
                Apenas usuários com perfil <strong>Administrador</strong> ou <strong>Gestor</strong>{' '}
                têm autorização para enviar e-mails de terrenos. Seu perfil atual é{' '}
                <strong>{user?.role}</strong>.
              </p>
            </div>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Fechar
            </Button>
          </div>
        ) : (
          <>
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-6">
              {step === 'form' ? (
                <div className="space-y-6">
                  {/* Destinatários */}
                  <div className="space-y-3">
                    <Label className="text-sm font-semibold text-slate-800 flex items-center justify-between">
                      <span>Destinatários (Parceiros) *</span>
                      <span className="text-xs font-normal text-slate-500">
                        Selecione na lista de parceiros cadastrados
                      </span>
                    </Label>

                    <PartnerRecipientSelect
                      partners={partners}
                      selected={recipients}
                      onChange={setRecipients}
                      disabled={loadingPartners || isSending}
                      placeholder={
                        loadingPartners
                          ? 'Carregando parceiros...'
                          : 'Buscar parceiro por nome ou e-mail...'
                      }
                      emptyMessage="Nenhum parceiro cadastrado com e-mail ainda."
                    />
                    <p className="text-[11px] text-slate-500">
                      O envio é restrito aos parceiros/empresas parceiras cadastrados. Digitação
                      livre de e-mail não é permitida.
                    </p>

                    <div className="flex items-center gap-3 pt-1 text-xs text-slate-600">
                      {!showCc && (
                        <button
                          type="button"
                          onClick={() => setShowCc(true)}
                          className="text-blue-600 hover:underline font-medium"
                        >
                          + Adicionar CC
                        </button>
                      )}
                      {!showBcc && (
                        <button
                          type="button"
                          onClick={() => setShowBcc(true)}
                          className="text-blue-600 hover:underline font-medium"
                        >
                          + Adicionar CCO
                        </button>
                      )}
                    </div>

                    {/* CC */}
                    {showCc && (
                      <div className="space-y-1.5 pt-2 border-t border-slate-100">
                        <Label className="text-xs font-medium text-slate-700">
                          Com Cópia (CC) — parceiros cadastrados:
                        </Label>
                        <PartnerRecipientSelect
                          partners={partners}
                          selected={ccList}
                          onChange={setCcList}
                          disabled={loadingPartners || isSending}
                          size="sm"
                          placeholder={
                            loadingPartners
                              ? 'Carregando parceiros...'
                              : 'Buscar parceiro por nome ou e-mail...'
                          }
                        />
                      </div>
                    )}

                    {/* CCO */}
                    {showBcc && (
                      <div className="space-y-1.5 pt-2 border-t border-slate-100">
                        <Label className="text-xs font-medium text-slate-700">
                          Cópia Oculta (CCO) — parceiros cadastrados:
                        </Label>
                        <PartnerRecipientSelect
                          partners={partners}
                          selected={bccList}
                          onChange={setBccList}
                          disabled={loadingPartners || isSending}
                          size="sm"
                          placeholder={
                            loadingPartners
                              ? 'Carregando parceiros...'
                              : 'Buscar parceiro por nome ou e-mail...'
                          }
                        />
                      </div>
                    )}

                    {/* Nome do destinatário */}
                    <div className="pt-2">
                      <Label className="text-xs font-medium text-slate-700">
                        Nome do Destinatário (opcional)
                      </Label>
                      <Input
                        placeholder="Ex: Dr. Roberto / Incorporadora Aliança"
                        value={recipientName}
                        onChange={(e) => setRecipientName(e.target.value)}
                        className="mt-1"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">
                        Usado na saudação personalizada do e-mail.
                      </p>
                    </div>
                  </div>

                  <Separator />

                  {/* Assunto e Mensagem */}
                  <div className="space-y-4">
                    <div>
                      <Label className="text-sm font-semibold text-slate-800">
                        Assunto do E-mail *
                      </Label>
                      <Input
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        className="mt-1 font-medium"
                      />
                    </div>

                    <div>
                      <Label className="text-sm font-semibold text-slate-800">
                        Mensagem Complementar (opcional)
                      </Label>
                      <Textarea
                        placeholder="Insira observações particulares, contexto da reunião, destaques do zoneamento ou proposta para o cliente..."
                        value={complementaryMessage}
                        onChange={(e) => setComplementaryMessage(e.target.value)}
                        rows={3}
                        className="mt-1 text-sm"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">
                        Aparecerá com destaque visual no corpo do e-mail, logo acima do resumo do
                        terreno.
                      </p>
                    </div>
                  </div>

                  <Separator />

                  {/* Seleção de Anexos */}
                  <SendLandEmailAttachments
                    documents={documents}
                    loading={loadingDocs}
                    selectedDocIds={effectiveSelectedIds}
                    statusById={docStatusById}
                    selectedCount={selectedDocs.length}
                    totalSizeBytes={totalSizeBytes}
                    unknownSizeCount={unknownSizeCount}
                    hasSelectable={availableDocs.length > 0}
                    allSelected={allSelected}
                    maxMb={settings.maxAttachmentsMb}
                    isOverSizeLimit={isOverSizeLimit}
                    totalSizeMb={totalSizeMb}
                    onToggle={toggleDoc}
                    onToggleAll={toggleSelectAll}
                    onClearAll={() => setSelectedDocIds([])}
                  />
                </div>
              ) : (
                /* STEP: PREVIEW */
                <div className="space-y-6">
                  <div className="p-4 bg-blue-50/60 border border-blue-200 rounded-lg text-xs space-y-1.5 text-blue-900">
                    <p className="font-semibold text-sm text-blue-950 flex items-center gap-1.5">
                      <Eye className="h-4 w-4 text-blue-700" />
                      Revisão dos Dados Antes do Envio
                    </p>
                    <p>
                      Verifique cuidadosamente os destinatários e o resumo do e-mail. O disparo real
                      ocorrerá imediatamente após clicar em <strong>Enviar e-mail</strong>.
                    </p>
                  </div>

                  {/* Metadados de Envio */}
                  <div className="bg-slate-50 p-4 rounded-lg border space-y-2 text-xs">
                    <div className="grid grid-cols-4 gap-2">
                      <span className="font-semibold text-slate-500">Para:</span>
                      <span className="col-span-3 font-medium text-slate-900">
                        {recipientEmails.join(', ')} {recipientName ? `(${recipientName})` : ''}
                      </span>
                    </div>
                    {ccList.length > 0 && (
                      <div className="grid grid-cols-4 gap-2">
                        <span className="font-semibold text-slate-500">CC:</span>
                        <span className="col-span-3 text-slate-700">{ccEmails.join(', ')}</span>
                      </div>
                    )}
                    {bccList.length > 0 && (
                      <div className="grid grid-cols-4 gap-2">
                        <span className="font-semibold text-slate-500">CCO:</span>
                        <span className="col-span-3 text-slate-700">{bccEmails.join(', ')}</span>
                      </div>
                    )}
                    <div className="grid grid-cols-4 gap-2">
                      <span className="font-semibold text-slate-500">Assunto:</span>
                      <span className="col-span-3 font-medium text-slate-900">{subject}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      <span className="font-semibold text-slate-500">Remetente:</span>
                      <span className="col-span-3 text-slate-700">
                        {user?.name || 'Terreno Conectado'} — respostas vão para {user?.email}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      <span className="font-semibold text-slate-500">Anexos:</span>
                      <span className="col-span-3 text-slate-700">
                        {selectedDocs.length > 0
                          ? `${selectedDocs.length} ${selectedDocs.length === 1 ? 'arquivo' : 'arquivos'} + apresentação (${formatSize(totalSizeBytes)})`
                          : 'Sem anexos (apenas apresentação)'}
                      </span>
                    </div>
                  </div>

                  {/* Simulação do E-mail HTML */}
                  <div className="border rounded-xl overflow-hidden shadow-sm bg-white">
                    {/* Header */}
                    <div className="bg-brand-grafite text-white p-5">
                      <span className="text-[10px] uppercase font-bold tracking-wider text-brand-terracota">
                        Terreno Conectado • Conectamos potencial. Revelamos valor
                      </span>
                      <h2 className="text-lg font-bold mt-1 text-white">Apresentação de Terreno</h2>
                    </div>

                    <div className="p-6 space-y-5 text-sm text-slate-800">
                      <p className="text-slate-600">
                        Olá, <strong>{recipientName || 'Prezado(a)'}</strong>,
                      </p>

                      <p className="text-slate-600">
                        Apresentamos a seguir o resumo executivo e os dados consolidados do terreno{' '}
                        <strong>{land?.name}</strong> sob gestão da Terreno Conectado.
                      </p>

                      {complementaryMessage && (
                        <div className="p-3.5 bg-brand-papel border-l-4 border-brand-terracota rounded text-xs space-y-1">
                          <span className="font-bold text-brand-terracota uppercase tracking-wide text-[10px] block">
                            Mensagem de Acompanhamento
                          </span>
                          <p className="text-slate-700 whitespace-pre-wrap">
                            {complementaryMessage}
                          </p>
                        </div>
                      )}

                      {/* Resumo técnico */}
                      <div className="border border-brand-line rounded-lg overflow-hidden text-xs">
                        <div className="bg-brand-papel p-2.5 font-bold text-brand-terracota border-b border-brand-line uppercase tracking-wider text-[11px]">
                          Resumo Executivo do Terreno
                        </div>
                        <div className="divide-y">
                          <div className="flex p-2.5 bg-white">
                            <span className="w-1/3 text-slate-500 font-medium">Identificação</span>
                            <span className="w-2/3 font-semibold text-slate-900">
                              {land?.name} ({land?.code})
                            </span>
                          </div>
                          {(land?.address || land?.neighborhood) && (
                            <div className="flex p-2.5 bg-slate-50/50">
                              <span className="w-1/3 text-slate-500 font-medium">Endereço</span>
                              <span className="w-2/3 font-semibold text-slate-900">
                                {[land.address, land.address_number, land.neighborhood]
                                  .filter(Boolean)
                                  .join(', ')}
                              </span>
                            </div>
                          )}
                          {(land?.city || land?.state) && (
                            <div className="flex p-2.5 bg-white">
                              <span className="w-1/3 text-slate-500 font-medium">
                                Cidade / Estado
                              </span>
                              <span className="w-2/3 font-semibold text-slate-900">
                                {land.city}
                                {land.city && land.state ? '/' : ''}
                                {land.state}
                              </span>
                            </div>
                          )}
                          <div className="flex p-2.5 bg-slate-50/50">
                            <span className="w-1/3 text-slate-500 font-medium">Metragem Total</span>
                            <span className="w-2/3 font-semibold text-slate-900">
                              {land?.total_area ? formatArea(land.total_area) : 'Não informado'}
                            </span>
                          </div>
                          <div className="flex p-2.5 bg-white">
                            <span className="w-1/3 text-slate-500 font-medium">
                              Valor Total Pretendido
                            </span>
                            <span className="w-2/3 font-semibold text-slate-900">
                              {land?.total_price
                                ? formatCurrency(land.total_price)
                                : 'Não informado'}
                            </span>
                          </div>
                          {land?.sqm_price && land.sqm_price > 0 && (
                            <div className="flex p-2.5 bg-slate-50/50">
                              <span className="w-1/3 text-slate-500 font-medium">Valor do m²</span>
                              <span className="w-2/3 font-semibold text-slate-900">
                                {formatCurrency(land.sqm_price)}/m²
                              </span>
                            </div>
                          )}
                          {land?.product_faixa_display && (
                            <div className="flex p-2.5 bg-white">
                              <span className="w-1/3 text-slate-500 font-medium">
                                Tipo de Produto / Faixa
                              </span>
                              <span className="w-2/3 font-semibold text-slate-900">
                                {land.product_faixa_display}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Lista de anexos reais */}
                      {selectedDocs.length > 0 && (
                        <div className="p-3 bg-blue-50/80 border border-blue-200 rounded-lg text-xs space-y-2">
                          <span className="font-bold text-blue-900 uppercase tracking-wide text-[10px] block">
                            Documentos Anexados ao E-mail ({selectedDocs.length})
                          </span>
                          <ul className="list-disc pl-4 space-y-1 text-blue-900">
                            {selectedDocs.map((d) => (
                              <li key={d.id}>
                                <strong>{d.title || d.file}</strong> ({d.category})
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Assinatura */}
                      <div className="pt-3 border-t text-xs text-slate-600">
                        <p className="text-slate-500 mb-1">Atenciosamente,</p>
                        <p className="font-semibold text-slate-900">
                          {user?.name || 'Terreno Conectado'}
                        </p>
                        <p className="text-slate-600">
                          Terreno Conectado — Conectamos potencial. Revelamos valor
                        </p>
                      </div>
                    </div>

                    <div className="bg-slate-50 p-3 border-t text-center text-[10px] text-slate-400">
                      Terreno Conectado — by SOMA Inteligência Imobiliária
                    </div>
                  </div>
                </div>
              )}
            </div>

            <DialogFooter className="p-4 border-t bg-slate-50 shrink-0 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              {step === 'form' ? (
                <>
                  <Button variant="outline" onClick={() => onOpenChange(false)}>
                    Cancelar
                  </Button>
                  <Button
                    type="button"
                    onClick={handleProceedToPreview}
                    disabled={isOverSizeLimit || checkingAttachments}
                    className="bg-blue-700 hover:bg-blue-800 gap-1.5"
                  >
                    <Eye className="h-4 w-4" />
                    Pré-visualizar E-mail
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="outline"
                    onClick={() => setStep('form')}
                    disabled={isSending}
                    className="gap-1.5"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Voltar e editar
                  </Button>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      onClick={() => onOpenChange(false)}
                      disabled={isSending}
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="button"
                      onClick={handleSendEmail}
                      disabled={isSending || isOverSizeLimit}
                      className="bg-emerald-700 hover:bg-emerald-800 gap-1.5 text-white"
                    >
                      {isSending ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Enviando...
                        </>
                      ) : (
                        <>
                          <Send className="h-4 w-4" />
                          Enviar e-mail
                        </>
                      )}
                    </Button>
                  </div>
                </>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
