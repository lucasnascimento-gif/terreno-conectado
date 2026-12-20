import React from 'react'
import { AlertTriangle, FileText, Paperclip } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { DocumentFileStatus } from '@/hooks/useDocumentFileStatus'
import { LandDocument } from '@/types/crm'
import { formatDateBr } from '@/lib/formatters'

export const formatSize = (bytes: number) => {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

/** Sem arquivo ou com o storage respondendo 404: não pode ser anexado. */
export const isDocUnavailable = (doc: LandDocument, status?: DocumentFileStatus) =>
  !doc.file || status?.exists === false

interface SendLandEmailAttachmentsProps {
  documents: LandDocument[]
  loading: boolean
  selectedDocIds: string[]
  statusById: Record<string, DocumentFileStatus | undefined>
  selectedCount: number
  totalSizeBytes: number
  unknownSizeCount: number
  hasSelectable: boolean
  allSelected: boolean
  maxMb: number
  isOverSizeLimit: boolean
  totalSizeMb: number
  onToggle: (id: string) => void
  onToggleAll: () => void
  onClearAll: () => void
}

export const SendLandEmailAttachments: React.FC<SendLandEmailAttachmentsProps> = ({
  documents,
  loading,
  selectedDocIds,
  statusById,
  selectedCount,
  totalSizeBytes,
  unknownSizeCount,
  hasSelectable,
  allSelected,
  maxMb,
  isOverSizeLimit,
  totalSizeMb,
  onToggle,
  onToggleAll,
  onClearAll,
}) => {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Paperclip className="h-4 w-4 text-brand-terracota" />
          <Label className="text-sm font-semibold text-slate-800">
            Documentos e Anexos da Ficha do Terreno
          </Label>
        </div>
        <div className="flex items-center gap-2">
          {hasSelectable && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-xs h-7 text-brand-terracota hover:text-brand-terracota"
              onClick={onToggleAll}
            >
              {allSelected ? 'Desmarcar todos' : 'Selecionar todos'}
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-xs h-7 text-slate-500 hover:text-slate-800"
            onClick={onClearAll}
          >
            Enviar sem anexos
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="p-4 text-center text-xs text-slate-500">
          Carregando documentos do terreno...
        </div>
      ) : documents.length === 0 ? (
        <div className="p-4 text-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-500 bg-slate-50">
          Nenhum documento cadastrado neste terreno. O e-mail será enviado apenas com a apresentação
          visual.
        </div>
      ) : (
        <div className="border rounded-lg divide-y max-h-56 overflow-y-auto">
          {documents.map((doc) => {
            const status = statusById[doc.id]
            const unavailable = isDocUnavailable(doc, status)
            const checking = !unavailable && !status
            const isSelected = !unavailable && selectedDocIds.includes(doc.id)
            const sizeLabel = status?.size != null ? ` • ${formatSize(status.size)}` : ''
            return (
              <div
                key={doc.id}
                onClick={() => {
                  if (!unavailable) onToggle(doc.id)
                }}
                className={`flex items-center justify-between p-3 text-xs transition-colors ${
                  unavailable
                    ? 'bg-slate-50 opacity-70 cursor-not-allowed'
                    : 'cursor-pointer hover:bg-slate-50'
                } ${isSelected ? 'bg-brand-papel/60' : ''}`}
              >
                <div className="flex items-center gap-3 min-w-0 pr-2">
                  <Checkbox
                    checked={isSelected}
                    disabled={unavailable}
                    onCheckedChange={() => onToggle(doc.id)}
                    onClick={(e) => e.stopPropagation()}
                  />
                  <FileText
                    className={`h-4 w-4 shrink-0 ${isSelected ? 'text-brand-terracota' : 'text-slate-400'}`}
                  />
                  <div className="min-w-0">
                    <p className="font-medium text-slate-800 truncate">{doc.title || doc.file}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {doc.category} • Incluído em {formatDateBr(doc.created)}
                      {sizeLabel}
                    </p>
                    {unavailable && (
                      <p className="text-[11px] text-amber-700 flex items-center gap-1 mt-0.5">
                        <AlertTriangle className="h-3 w-3 shrink-0" />
                        Arquivo não encontrado no armazenamento — não será anexado
                      </p>
                    )}
                  </div>
                </div>
                {unavailable ? (
                  <Badge
                    variant="outline"
                    className="text-[10px] shrink-0 font-normal bg-amber-50 text-amber-700 border-amber-200"
                  >
                    Indisponível
                  </Badge>
                ) : checking ? (
                  <Badge variant="outline" className="text-[10px] shrink-0 font-normal">
                    Verificando...
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px] shrink-0 font-normal">
                    Disponível
                  </Badge>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Resumo do tamanho dos anexos */}
      <div className="flex items-center justify-between pt-1 text-xs">
        <span className="text-slate-600">
          {selectedCount} arquivo(s) selecionado(s) •{' '}
          <strong className={isOverSizeLimit ? 'text-red-600' : 'text-slate-800'}>
            Tamanho total: {formatSize(totalSizeBytes)}
          </strong>
          {unknownSizeCount > 0 && ` (${unknownSizeCount} sem tamanho informado)`} (limite do Gmail:{' '}
          {maxMb} MB)
        </span>
      </div>

      {isOverSizeLimit && (
        <Alert variant="destructive" className="py-2 text-xs">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle className="font-semibold">Anexos ultrapassam o limite do Gmail</AlertTitle>
          <AlertDescription>
            O total selecionado é de {totalSizeMb.toFixed(1)} MB, acima do limite de {maxMb} MB. O
            envio está bloqueado. Desmarque alguns arquivos para continuar.
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}
