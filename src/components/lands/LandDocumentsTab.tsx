import React, { useState } from 'react'
import type { LandDocument } from '@/types/crm'
import { documentsService } from '@/services/crmService'
import { formatDateBr } from '@/lib/formatters'
import { notifyLandDocumentsChanged } from '@/services/landGeoDocumentsService'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { useFileAvailability } from '@/hooks/useFileAvailability'
import {
  FileText,
  UploadCloud,
  Download,
  Trash2,
  AlertCircle,
  Eye,
  Loader2,
  FileCheck,
  Plus,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'

interface LandDocumentsTabProps {
  landId: string
  landName: string
  documents: LandDocument[]
  onRefresh: () => Promise<void>
}

const DOCUMENT_CATEGORIES = [
  'Matrícula',
  'Ficha Técnica',
  'KMZ do Terreno',
  'Escritura',
  'Documentos do Proprietário',
  'Levantamento Topográfico',
  'Estudos de Massa',
  'Estudos de Viabilidade',
  'Consulta de Zoneamento',
  'Fotos do Terreno',
  'Propostas',
  'Contratos',
  'Minutas',
  'Outros Arquivos',
]

export function LandDocumentsTab({
  landId,
  landName,
  documents,
  onRefresh,
}: LandDocumentsTabProps) {
  const { user, isPartner, canEdit } = useAuth()
  const { toast } = useToast()
  // Parceiro pode anexar se o sistema permitir (ou equipe interna que tem canEdit)
  const canUpload = canEdit || isPartner

  const [isUploading, setIsUploading] = useState(false)
  const [showUploadForm, setShowUploadForm] = useState(false)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState(DOCUMENT_CATEGORIES[0])
  const [notes, setNotes] = useState('')
  const [isPending, setIsPending] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  // Arquivos apagados do storage: o registro continua, mas o link não funciona
  const availability = useFileAvailability(documents.map((doc) => documentsService.getFileUrl(doc)))

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0]
      setFile(selected)
      if (!title) {
        setTitle(selected.name.replace(/\.[^/.]+$/, ''))
      }
    }
  }

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      toast({ variant: 'destructive', title: 'Título obrigatório' })
      return
    }

    setIsUploading(true)
    try {
      const formData = new FormData()
      formData.append('land_id', landId)
      formData.append('title', title.trim())
      formData.append('category', category)
      formData.append('notes', notes.trim())
      formData.append('is_pending', String(isPending))
      formData.append('uploaded_by_name', user?.name || user?.email || 'Usuário')
      if (user?.id) {
        formData.append('uploaded_by_id', user.id)
      }
      if (file) {
        formData.append('file', file)
      }

      await documentsService.create(formData, user?.name || user?.email || 'Usuário', landName)
      notifyLandDocumentsChanged(landId)
      toast({
        title: 'Documento salvo',
        description: `O arquivo "${title}" foi registrado no sistema.`,
      })
      setTitle('')
      setNotes('')
      setFile(null)
      setIsPending(false)
      setShowUploadForm(false)
      await onRefresh()
    } catch (err: any) {
      console.error(err)
      toast({
        variant: 'destructive',
        title: 'Erro ao enviar arquivo',
        description: err.message || 'Falha ao salvar no storage da plataforma.',
      })
    } finally {
      setIsUploading(false)
    }
  }

  const handleDelete = async (doc: LandDocument) => {
    if (!confirm(`Deseja realmente excluir o documento "${doc.title}"?`)) return
    try {
      await documentsService.delete(doc.id, landId, doc.title, user?.name || user?.email || 'Usuário')
      notifyLandDocumentsChanged(landId)
      toast({ title: 'Documento excluído' })
      await onRefresh()
    } catch (err) {
      console.error(err)
      toast({ variant: 'destructive', title: 'Erro ao excluir' })
    }
  }

  return (
    <div className="space-y-4">
      {/* Header com Ação */}
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-sm font-bold text-slate-900">
            Armazenamento de Anexos e Documentos ({documents.length})
          </h4>
          <p className="text-xs text-slate-500">
            Armazenamento real seguro de certidões, matrículas, plantas e minutas contratuais.
          </p>
        </div>
        {canUpload && (
          <Button
            size="sm"
            onClick={() => setShowUploadForm(!showUploadForm)}
            className="text-xs h-8 gap-1.5 bg-brand-terracota hover:bg-brand-terracota-hover text-white shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>
              {showUploadForm
                ? 'Fechar Envio'
                : isPartner
                  ? 'Anexar Estudo / Arquivo'
                  : 'Novo Anexo'}
            </span>
          </Button>
        )}
      </div>

      {/* Formulário de Envio de Arquivo Real */}
      {showUploadForm && (
        <form
          onSubmit={handleUpload}
          className="p-4 bg-blue-50/50 border border-blue-200/80 rounded-2xl space-y-3"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-blue-900">
            <UploadCloud className="w-4 h-4 text-blue-600" />
            <span>Upload de Documento</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-slate-700 font-medium">Categoria do Documento *</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="h-8 text-xs bg-white border-slate-200">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOCUMENT_CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1 md:col-span-2">
              <Label className="text-xs text-slate-700 font-medium">
                Título / Identificação do Arquivo *
              </Label>
              <Input
                placeholder="Ex: Certidão Atualizada de Ônus Reais - Matrícula 145.892"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-8 text-xs bg-white border-slate-200"
                required
              />
            </div>

            <div className="space-y-1 md:col-span-2">
              <Label className="text-xs text-slate-700 font-medium">
                Arquivo para Upload (PDF, Imagens, DWG, DOCX)
              </Label>
              <Input
                type="file"
                onChange={handleFileChange}
                className="h-8 text-xs bg-white border-slate-200 cursor-pointer file:cursor-pointer file:text-xs file:font-medium"
              />
            </div>

            <div className="flex items-center gap-2 pt-6">
              <Switch checked={isPending} onCheckedChange={setIsPending} id="doc-pending" />
              <Label htmlFor="doc-pending" className="text-xs text-slate-700 cursor-pointer">
                Registrar como pendência futura
              </Label>
            </div>

            <div className="space-y-1 md:col-span-3">
              <Label className="text-xs text-slate-700 font-medium">
                Observações sobre este Documento
              </Label>
              <Input
                placeholder="Ex: Válida até 30/03/2025, emitido pelo 2º CRI de Campinas"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="h-8 text-xs bg-white border-slate-200"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowUploadForm(false)}
              className="text-xs h-8"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isUploading}
              className="text-xs h-8 bg-brand-terracota hover:bg-brand-terracota-hover text-white shadow-2xs"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  Enviando arquivo...
                </>
              ) : (
                'Salvar Documento'
              )}
            </Button>
          </div>
        </form>
      )}

      {/* Lista de Documentos */}
      {documents.length === 0 ? (
        <div className="p-8 text-center border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
          <FileText className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <p className="text-xs font-semibold text-slate-700">Nenhum documento anexado ainda</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Anexe matrículas, certidões, plantas topográficas ou fotos da área.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {documents.map((doc) => {
            const fileUrl = documentsService.getFileUrl(doc)
            const isImage = doc.file?.match(/\.(jpeg|jpg|gif|png|webp)$/i)
            const isPdf = doc.file?.match(/\.pdf$/i)

            return (
              <div
                key={doc.id}
                className="p-3 bg-white border border-slate-200 rounded-xl shadow-2xs hover:border-blue-300 transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                      {doc.category}
                    </span>
                    {doc.is_pending && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                        <AlertCircle className="w-3 h-3 text-amber-600" />
                        Pendente
                      </span>
                    )}
                  </div>

                  <h5 className="font-semibold text-xs text-slate-800 line-clamp-2 mb-1">
                    {doc.title}
                  </h5>

                  {doc.notes && (
                    <p className="text-[11px] text-slate-500 italic mb-2 line-clamp-2">
                      {doc.notes}
                    </p>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                  <div className="truncate max-w-[140px]">
                    {formatDateBr(doc.created)} • {doc.uploaded_by_name || 'Usuário'}
                  </div>

                  <div className="flex items-center gap-1">
                    {fileUrl && availability[fileUrl] === false && (
                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-neutral-600 bg-neutral-200 px-1.5 py-0.5 rounded border border-neutral-300"
                        title="O arquivo não foi encontrado no armazenamento. Reanexe o arquivo ou exclua o registro."
                      >
                        <AlertCircle className="w-3 h-3 text-amber-600" />
                        Arquivo indisponível — reanexar
                      </span>
                    )}
                    {fileUrl && availability[fileUrl] !== false && (
                      <>
                        <a
                          href={fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1 rounded text-slate-500 hover:text-blue-600 hover:bg-slate-50"
                          title="Visualizar documento"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </a>
                        <a
                          href={fileUrl}
                          download
                          className="p-1 rounded text-slate-500 hover:text-blue-600 hover:bg-slate-50"
                          title="Baixar arquivo"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                      </>
                    )}
                    {canEdit && (
                      <button
                        onClick={() => handleDelete(doc)}
                        className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50"
                        title="Excluir documento"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
