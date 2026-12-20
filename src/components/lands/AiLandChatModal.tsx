import React, { useEffect, useMemo, useRef, useState } from 'react'
import type { Land, Stage } from '@/types/crm'
import {
  analyzeDocuments,
  confirmLand,
  sendChatMessage,
  normalizeDraft,
  ACCEPTED_EXTENSIONS,
  MAX_FILE_BYTES,
  type AiDraft,
  type AiAttachedDoc,
} from '@/services/aiLandService'
import { formatArea, formatCurrency } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Bot,
  User,
  Send,
  Paperclip,
  FileText,
  Loader2,
  Sparkles,
  X,
  ArrowLeft,
  MessageSquare,
  FileWarning,
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Ruler,
  Wallet,
  Building2,
  StickyNote,
} from 'lucide-react'

interface AiLandChatModalProps {
  isOpen: boolean
  onClose: () => void
  onCreated: (land: Land) => Promise<void>
  stages: Stage[]
  defaultStageId?: string
}

interface ChatMsg {
  id: string
  role: 'user' | 'assistant'
  content: string
  error?: boolean
  docs?: string[]
}

const DRAFT_FIELDS: Array<{
  section: string
  icon: React.ElementType
  fields: Array<{ key: keyof AiDraft; label: string; kind?: 'area' | 'currency' }>
}> = [
  {
    section: 'Identificação',
    icon: Building2,
    fields: [
      { key: 'name', label: 'Identificação do terreno' },
      { key: 'internal_id', label: 'Cadastro interno' },
      { key: 'responsible_name', label: 'Responsável interno' },
    ],
  },
  {
    section: 'Localização',
    icon: MapPin,
    fields: [
      { key: 'address', label: 'Endereço' },
      { key: 'address_number', label: 'Número' },
      { key: 'complement', label: 'Complemento (km, gleba, lote)' },
      { key: 'neighborhood', label: 'Bairro' },
      { key: 'city', label: 'Cidade' },
      { key: 'state', label: 'UF' },
      { key: 'zip_code', label: 'CEP' },
      { key: 'registry_numbers', label: 'Matrículas' },
    ],
  },
  {
    section: 'Área e características',
    icon: Ruler,
    fields: [
      { key: 'total_area', label: 'Área total (m²)', kind: 'area' },
      { key: 'usable_area', label: 'Área aproveitável (m²)', kind: 'area' },
      { key: 'lots_count', label: 'Qtd. de lotes/matrículas' },
      { key: 'terrain_shape', label: 'Formato/configuração' },
      { key: 'topography', label: 'Topografia' },
      { key: 'documentation_status', label: 'Situação da documentação' },
      { key: 'area_features', label: 'Características adicionais' },
    ],
  },
  {
    section: 'Negociação e contato',
    icon: Wallet,
    fields: [
      { key: 'price', label: 'Preço pedido', kind: 'currency' },
      { key: 'owner_name', label: 'Proprietário' },
      { key: 'contact_source', label: 'Origem do contato' },
      { key: 'general_notes', label: 'Observações' },
    ],
  },
]

const FIELD_LABELS: Partial<Record<keyof AiDraft, string>> = Object.fromEntries(
  DRAFT_FIELDS.flatMap((s) => s.fields.map((f) => [f.key, f.label])),
) as Partial<Record<keyof AiDraft, string>>

const ESTIMATABLE = new Set<keyof AiDraft>([
  'total_area',
  'usable_area',
  'lots_count',
  'price',
  'owner_share',
])

export function AiLandChatModal({
  isOpen,
  onClose,
  onCreated,
  stages,
  defaultStageId,
}: AiLandChatModalProps) {
  const { user } = useAuth()
  const { toast } = useToast()
  const resetKey = useRef(0)

  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [draft, setDraft] = useState<AiDraft>({})
  const [convId, setConvId] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [docInfos, setDocInfos] = useState<AiAttachedDoc[]>([])
  const [analyzing, setAnalyzing] = useState(false)
  const [view, setView] = useState<'chat' | 'review'>('chat')
  const [confirming, setConfirming] = useState(false)
  const [dupMessage, setDupMessage] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const initialStage = useMemo(
    () => stages.find((s) => s.id === defaultStageId) || stages[0],
    [stages, defaultStageId],
  )

  // Reset a cada abertura: conversa nova, rascunho novo.
  useEffect(() => {
    if (isOpen) {
      resetKey.current += 1
      setMessages([
        {
          id: 'welcome',
          role: 'assistant',
          content:
            'Olá! Vou ajudar você a cadastrar um terreno. Me conte os dados do jeito que preferir — tudo de uma vez ou aos poucos — e anexe documentos (matrículas, levantamentos, croquis…) se tiver. Quando tudo estiver certo, confirme o resumo para eu gravar o cadastro.',
        },
      ])
      setDraft({})
      setConvId('')
      setInput('')
      setFiles([])
      setDocInfos([])
      setView('chat')
      setDupMessage(null)
    }
  }, [isOpen])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, sending])

  const canConfirm = Boolean(draft.name && draft.city && draft.state)

  // ---- Anexos ----
  const handleFilesPicked = async (list: FileList | null) => {
    if (!list || list.length === 0) return
    const picked = Array.from(list)
    const valid: File[] = []
    for (const f of picked) {
      if (f.size > MAX_FILE_BYTES) {
        toast({
          variant: 'destructive',
          title: 'Arquivo muito grande',
          description: `"${f.name}" passa de 10 MB e não foi anexado.`,
        })
      } else {
        valid.push(f)
      }
    }
    if (valid.length === 0) return

    const next = [...files, ...valid]
    setFiles(next)
    setAnalyzing(true)
    try {
      const infos = await analyzeDocuments(valid)
      setDocInfos((prev) => [...prev, ...infos])
      const failed = infos.filter((i) => !i.analyzed)
      if (failed.length > 0) {
        toast({
          title: 'Alguns arquivos não puderam ser analisados',
          description: failed.map((f) => f.name).join(', '),
        })
      }
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Falha ao analisar documentos',
        description: err instanceof Error ? err.message : 'Tente novamente.',
      })
      // Mantém os arquivos: eles ainda serão vinculados ao terreno no confirm.
    } finally {
      setAnalyzing(false)
    }
  }

  const removeFile = (name: string) => {
    setFiles((prev) => prev.filter((f) => f.name !== name))
    setDocInfos((prev) => prev.filter((d) => d.name !== name))
  }

  // ---- Envio de mensagem ----
  const handleSend = async () => {
    const text = input.trim()
    if (!text || sending) return
    const docsNow = files.map((f) => f.name)
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', content: text, docs: docsNow },
    ])
    setInput('')
    setSending(true)
    const assistantId = `a-${Date.now()}`
    setMessages((prev) => [...prev, { id: assistantId, role: 'assistant', content: '' }])
    try {
      const analyzedDocs = docInfos.filter((d) => d.analyzed)
      const { draft: newDraft, conversationId: cid } = await sendChatMessage(
        text,
        convId,
        analyzedDocs,
        {
          onChunk: (_delta, acc) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, content: acc } : m)),
            )
          },
        },
      )
      if (cid) setConvId(cid)
      // Atualiza o rascunho sem descartar o que já estava preenchido.
      setDraft((prev) => ({ ...prev, ...normalizeDraft(newDraft) }))
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content:
                  (err instanceof Error ? err.message : '') ||
                  'Não consegui processar a mensagem. Tente enviar novamente.',
                error: true,
              }
            : m,
        ),
      )
    } finally {
      setSending(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  // ---- Confirmação ----
  const handleConfirm = async (force = false) => {
    if (!canConfirm) {
      toast({
        variant: 'destructive',
        title: 'Dados mínimos incompletos',
        description: 'Informe pelo menos identificação, cidade e UF antes de cadastrar.',
      })
      return
    }
    setConfirming(true)
    setDupMessage(null)
    try {
      const res = await confirmLand({
        draft,
        conversationId: convId,
        defaultStageId: defaultStageId || stages[0]?.id,
        files,
        docMeta: docInfos.map((d) => ({ name: d.name, title: d.name, category: d.category })),
        force,
        userName: user?.name,
        userId: user?.id,
      })
      if (res.ok === false) {
        const dup = res.duplicate || 'Cadastro duplicado.'
        setDupMessage(dup)
        toast({
          variant: 'destructive',
          title: 'Possível cadastro duplicado',
          description: dup,
        })
        return
      }
      const r = res.result
      toast({
        title: 'Terreno cadastrado via Assistente IA',
        description: `Código ${r.code} · etapa "${r.stage_name}"${
          r.failed_documents > 0
            ? ` · atenção: ${r.failed_documents} anexo(s) não puderam ser vinculados`
            : r.attached_documents > 0
              ? ` · ${r.attached_documents} documento(s) vinculado(s)`
              : ''
        }`,
      })
      await onCreated(r.land)
      onClose()
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Falha ao cadastrar o terreno',
        description: err instanceof Error ? err.message : 'Tente novamente.',
      })
    } finally {
      setConfirming(false)
    }
  }

  const formatValue = (key: keyof AiDraft, value: string) => {
    if (key === 'total_area' || key === 'usable_area') {
      const n = parseFloat(value.replace(/\./g, '').replace(',', '.'))
      return isNaN(n) ? value : formatArea(n)
    }
    if (key === 'price') {
      const n = parseFloat(value.replace(/\./g, '').replace(',', '.'))
      return isNaN(n) ? value : formatCurrency(n)
    }
    return value
  }

  const sourceIcon = (key: keyof AiDraft) => {
    const srcs = draft._sources?.[key as string]
    if (srcs?.includes('documento'))
      return (
        <span title="Extraído de documento">
          <FileText className="w-3 h-3 text-emerald-600" />
        </span>
      )
    if (srcs?.includes('user'))
      return (
        <span title="Informado na conversa">
          <MessageSquare className="w-3 h-3 text-blue-600" />
        </span>
      )
    return null
  }

  // ==================== VISÃO: RESUMO ====================
  if (view === 'review') {
    const resumeSections = DRAFT_FIELDS
    return (
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-3xl w-full h-[85vh] p-0 flex flex-col overflow-hidden">
          <DialogHeader className="px-5 py-4 border-b border-slate-200 bg-slate-50/70">
            <DialogTitle className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <Sparkles className="w-5 h-5 text-violet-600" />
              Resumo do terreno
            </DialogTitle>
          </DialogHeader>

          <ScrollArea className="flex-1 px-5 py-4">
            <div className="space-y-4">
              {dupMessage && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-semibold">{dupMessage}</p>
                    <p className="text-xs mt-0.5">
                      Confirme novamente para cadastrar assim mesmo ou volte e ajuste os dados.
                    </p>
                  </div>
                </div>
              )}

              {resumeSections.map((sec) => {
                const Icon = sec.icon
                const filled = sec.fields.filter((f) => {
                  const v = draft[f.key]
                  return typeof v === 'string' ? v.trim() : Boolean(v)
                })
                return (
                  <div
                    key={sec.section}
                    className="rounded-xl border border-slate-200 bg-white p-4"
                  >
                    <div className="flex items-center gap-2 mb-3">
                      <Icon className="w-4 h-4 text-slate-500" />
                      <h3 className="text-sm font-bold text-slate-800">{sec.section}</h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
                      {sec.fields.map((f) => {
                        const v = draft[f.key]
                        const str = typeof v === 'string' ? v.trim() : ''
                        const filledNow = str !== ''
                        const estimated =
                          ESTIMATABLE.has(f.key) && draft.price_is_estimated && f.key === 'price'
                        return (
                          <div key={String(f.key)} className="min-w-0">
                            <p className="text-[11px] uppercase tracking-wide text-slate-400 font-semibold flex items-center gap-1">
                              {f.label}
                              {filledNow && sourceIcon(f.key)}
                            </p>
                            <p
                              className={`text-sm break-words ${
                                filledNow ? 'text-slate-900 font-medium' : 'text-slate-300 italic'
                              }`}
                            >
                              {filledNow ? formatValue(f.key, str) : 'não informado'}
                            </p>
                            {estimated && (
                              <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                                ≈ valor estimado
                              </span>
                            )}
                          </div>
                        )
                      })}
                    </div>
                    {filled.length === 0 && (
                      <p className="text-xs text-slate-400 italic mt-2">
                        Nenhuma informação desta seção foi identificada ainda.
                      </p>
                    )}
                  </div>
                )
              })}

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-2 mb-3">
                  <FileText className="w-4 h-4 text-slate-500" />
                  <h3 className="text-sm font-bold text-slate-800">
                    Documentos identificados ({files.length})
                  </h3>
                </div>
                {files.length === 0 ? (
                  <p className="text-sm text-slate-400 italic">
                    Nenhum documento anexado na conversa.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {files.map((f) => {
                      const info = docInfos.find((d) => d.name === f.name)
                      return (
                        <li
                          key={f.name}
                          className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {info && !info.analyzed ? (
                              <FileWarning className="w-4 h-4 text-amber-500 shrink-0" />
                            ) : (
                              <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-800 truncate">
                                {f.name}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {info?.doc_type || 'Arquivo'}
                                {info && !info.analyzed ? ' · não processável para leitura' : ''}
                                {' · será vinculado aos documentos do terreno'}
                              </p>
                            </div>
                          </div>
                          {info?.analyzed ? (
                            <Badge
                              variant="outline"
                              className="text-[10px] border-emerald-200 text-emerald-700 bg-emerald-50 shrink-0"
                            >
                              dados extraídos
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] shrink-0">
                              armazenar
                            </Badge>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
                <Separator className="my-3" />
                <p className="text-xs text-slate-500">
                  Etapa inicial:{' '}
                  <span className="font-semibold text-slate-700">{initialStage?.name || '—'}</span>
                  {' · '}Origem: <span className="font-semibold text-slate-700">Assistente IA</span>
                  {' · '}Código único gerado automaticamente pelo sistema.
                </p>
              </div>
            </div>
          </ScrollArea>

          <div className="border-t border-slate-200 bg-slate-50/70 px-5 py-3 flex flex-col sm:flex-row items-center justify-between gap-2">
            <Button
              variant="ghost"
              onClick={() => setView('chat')}
              className="text-slate-600 gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              Continuar informando
            </Button>
            <Button
              onClick={() => handleConfirm(!!dupMessage)}
              disabled={confirming}
              className="bg-violet-600 hover:bg-violet-700 text-white gap-2 font-semibold"
            >
              {confirming ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Cadastrando…
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  {dupMessage ? 'Confirmar mesmo assim' : 'Confirmar e cadastrar'}
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  // ==================== VISÃO: CONVERSA ====================
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-6xl w-full h-[85vh] p-0 flex flex-col overflow-hidden">
        <DialogHeader className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex-row items-center justify-between space-y-0">
          <DialogTitle className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <span className="w-8 h-8 rounded-lg bg-violet-100 flex items-center justify-center">
              <Bot className="w-5 h-5 text-violet-600" />
            </span>
            Cadastrar com IA
            <Badge
              variant="outline"
              className="text-[10px] font-semibold border-violet-200 text-violet-700 bg-violet-50"
            >
              Assistente IA
            </Badge>
          </DialogTitle>
          <Button
            size="sm"
            onClick={() => setView('review')}
            disabled={!canConfirm}
            className="bg-violet-600 hover:bg-violet-700 text-white text-xs gap-1.5"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Revisar e cadastrar
          </Button>
        </DialogHeader>

        <div className="flex flex-1 min-h-0 flex-col lg:flex-row">
          {/* Conversa */}
          <div className="flex flex-1 min-h-0 flex-col border-b lg:border-b-0 lg:border-r border-slate-200">
            <div
              ref={scrollRef}
              className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-3 bg-slate-50/50"
            >
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex gap-2 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {m.role === 'assistant' && (
                    <span className="w-7 h-7 rounded-lg bg-violet-100 flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-4 h-4 text-violet-600" />
                    </span>
                  )}
                  <div className={`max-w-[78%] ${m.role === 'user' ? 'order-first' : ''}`}>
                    {m.docs && m.docs.length > 0 && (
                      <div className="flex flex-wrap gap-1 mb-1 justify-end">
                        {m.docs.map((d) => (
                          <span
                            key={d}
                            className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-600 bg-white border border-slate-200 rounded px-1.5 py-0.5 max-w-[180px]"
                          >
                            <FileText className="w-3 h-3 shrink-0" />
                            <span className="truncate">{d}</span>
                          </span>
                        ))}
                      </div>
                    )}
                    <div
                      className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                        m.role === 'user'
                          ? 'bg-blue-600 text-white rounded-br-sm'
                          : m.error
                            ? 'bg-red-50 text-red-800 border border-red-200 rounded-bl-sm'
                            : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm shadow-xs'
                      }`}
                    >
                      {m.content || (m.role === 'assistant' && sending ? '' : '')}
                      {m.role === 'assistant' &&
                        sending &&
                        m.id === messages[messages.length - 1]?.id &&
                        !m.content && (
                          <span className="inline-flex gap-1 py-1" title="Processando…">
                            <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-bounce" />
                            <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-bounce [animation-delay:150ms]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-bounce [animation-delay:300ms]" />
                          </span>
                        )}
                    </div>
                  </div>
                  {m.role === 'user' && (
                    <span className="w-7 h-7 rounded-lg bg-blue-100 flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-4 h-4 text-blue-700" />
                    </span>
                  )}
                </div>
              ))}
              {sending &&
                messages[messages.length - 1]?.role === 'assistant' &&
                messages[messages.length - 1]?.content && (
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400 pl-9">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Assistente processando…
                  </div>
                )}
            </div>

            {/* Anexos */}
            {(files.length > 0 || analyzing) && (
              <div className="px-4 pt-2 flex flex-wrap gap-1.5 border-t border-slate-100 bg-white">
                {analyzing && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-violet-700 bg-violet-50 border border-violet-200 rounded-full px-2 py-1">
                    <Loader2 className="w-3 h-3 animate-spin" /> Analisando documento(s)…
                  </span>
                )}
                {files.map((f) => {
                  const info = docInfos.find((d) => d.name === f.name)
                  return (
                    <span
                      key={f.name}
                      className={`inline-flex items-center gap-1.5 text-[11px] rounded-full px-2 py-1 border max-w-[240px] ${
                        info && !info.analyzed
                          ? 'text-amber-700 bg-amber-50 border-amber-200'
                          : 'text-slate-600 bg-slate-100 border-slate-200'
                      }`}
                    >
                      {info && !info.analyzed ? (
                        <FileWarning className="w-3 h-3 shrink-0" />
                      ) : (
                        <FileText className="w-3 h-3 shrink-0" />
                      )}
                      <span className="truncate">{f.name}</span>
                      <button
                        type="button"
                        onClick={() => removeFile(f.name)}
                        className="text-slate-400 hover:text-red-600 shrink-0"
                        title="Remover anexo"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )
                })}
              </div>
            )}

            {/* Entrada */}
            <div className="p-3 border-t border-slate-200 bg-white">
              <div className="flex items-end gap-2">
                <label
                  className="shrink-0 w-9 h-9 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center cursor-pointer text-slate-500"
                  title="Anexar documentos (matrículas, fotos, PDFs…)"
                >
                  {analyzing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Paperclip className="w-4 h-4" />
                  )}
                  <input
                    type="file"
                    multiple
                    accept={ACCEPTED_EXTENSIONS}
                    className="hidden"
                    disabled={analyzing}
                    onChange={(e) => {
                      void handleFilesPicked(e.target.files)
                      e.target.value = ''
                    }}
                  />
                </label>
                <Textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ex.: Tenho uma área em Cambé, próximo à PR-445, com uns 35 mil m²…"
                  className="min-h-[42px] max-h-32 resize-none text-sm"
                  rows={1}
                  disabled={sending}
                />
                <Button
                  size="icon"
                  onClick={handleSend}
                  disabled={!input.trim() || sending}
                  className="shrink-0 h-9 w-9 bg-blue-600 hover:bg-blue-700 text-white"
                  title="Enviar mensagem"
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </Button>
              </div>
              <p className="text-[10px] text-slate-400 mt-1.5 px-1">
                Informe os dados em qualquer ordem e em várias mensagens — a IA atualiza o resumo ao
                lado sem inventar campos. {user?.name ? `Cadastro em nome de ${user.name}.` : ''}
              </p>
            </div>
          </div>

          {/* Dados identificados */}
          <div className="w-full lg:w-[340px] shrink-0 flex flex-col min-h-0 bg-white">
            <div className="px-4 py-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-violet-600" />
                Dados identificados
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Atualizados conforme a conversa evolui
              </p>
            </div>
            <ScrollArea className="flex-1 min-h-0 px-4 py-3">
              <div className="space-y-4">
                {DRAFT_FIELDS.map((sec) => {
                  const Icon = sec.icon
                  return (
                    <div key={sec.section}>
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <Icon className="w-3.5 h-3.5 text-slate-400" />
                        <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                          {sec.section}
                        </span>
                      </div>
                      <div className="space-y-1">
                        {sec.fields.map((f) => {
                          const v = draft[f.key]
                          const str = typeof v === 'string' ? v.trim() : ''
                          const estimated = f.key === 'price' && draft.price_is_estimated
                          return (
                            <div
                              key={String(f.key)}
                              className="flex items-start justify-between gap-2 text-xs"
                            >
                              <span className="text-slate-500 shrink-0">{f.label}</span>
                              <span
                                className={`text-right font-medium break-words min-w-0 ${
                                  str ? 'text-slate-900' : 'text-slate-300'
                                }`}
                              >
                                {str ? (
                                  <span className="inline-flex items-center gap-1 justify-end flex-wrap">
                                    {formatValue(f.key, str)}
                                    {estimated && (
                                      <span className="text-[9px] text-amber-700 font-semibold">
                                        (≈)
                                      </span>
                                    )}
                                    {sourceIcon(f.key)}
                                  </span>
                                ) : (
                                  '—'
                                )}
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
                <div className="flex items-start gap-2 rounded-lg bg-slate-50 border border-slate-100 p-2.5 text-[11px] text-slate-500">
                  <StickyNote className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
                  <span>
                    Etapa inicial: <b className="text-slate-700">{initialStage?.name || '—'}</b>.
                    Código único e histórico serão gerados pelo sistema no momento da confirmação,
                    igual ao cadastro convencional.
                  </span>
                </div>
              </div>
            </ScrollArea>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
