import React, { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Mail, CheckCircle2, XCircle, Clock, User, Paperclip, Calendar, Send } from 'lucide-react'
import { EmailSendRecord } from '@/types/crm'
import { emailSendsService } from '@/services/crmService'
import { formatDateTimeBr } from '@/lib/formatters'

interface LandEmailHistoryTabProps {
  landId: string
  onOpenSendModal?: () => void
  canSendEmail: boolean
}

export const LandEmailHistoryTab: React.FC<LandEmailHistoryTabProps> = ({
  landId,
  onOpenSendModal,
  canSendEmail,
}) => {
  const [history, setHistory] = useState<EmailSendRecord[]>([])
  const [loading, setLoading] = useState(true)

  const fetchHistory = async () => {
    setLoading(true)
    try {
      const records = await emailSendsService.listByLand(landId)
      setHistory(records)
    } catch {
      setHistory([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchHistory()
  }, [landId])

  const getStatusBadge = (status: EmailSendRecord['status']) => {
    switch (status) {
      case 'enviado':
        return (
          <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 gap-1 hover:bg-emerald-100">
            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
            Enviado com sucesso
          </Badge>
        )
      case 'falha':
        return (
          <Badge className="bg-red-100 text-red-800 border-red-200 gap-1 hover:bg-red-100">
            <XCircle className="h-3 w-3 text-red-600" />
            Falha no envio
          </Badge>
        )
      default:
        return (
          <Badge className="bg-amber-100 text-amber-800 border-amber-200 gap-1 hover:bg-amber-100">
            <Clock className="h-3 w-3 text-amber-600" />
            Pendente
          </Badge>
        )
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between pb-2 border-b">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Histórico de Disparos de E-mail</h3>
          <p className="text-xs text-slate-500">
            Acompanhe todas as apresentações enviadas por e-mail para este terreno.
          </p>
        </div>
        {canSendEmail && onOpenSendModal && (
          <Button
            size="sm"
            onClick={onOpenSendModal}
            className="bg-blue-700 hover:bg-blue-800 text-white gap-1.5 h-8 text-xs"
          >
            <Send className="h-3.5 w-3.5" />
            Novo Envio por E-mail
          </Button>
        )}
      </div>

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-400">
          Carregando histórico de e-mails...
        </div>
      ) : history.length === 0 ? (
        <Card className="border-dashed bg-slate-50/50">
          <CardContent className="p-8 text-center space-y-3">
            <div className="mx-auto w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-800">Nenhum e-mail enviado ainda</p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Utilize o botão "Novo Envio por E-mail" para apresentar a ficha e os documentos
                deste terreno para clientes e incorporadoras.
              </p>
            </div>
            {canSendEmail && onOpenSendModal && (
              <Button
                size="sm"
                variant="outline"
                onClick={onOpenSendModal}
                className="text-xs gap-1.5"
              >
                <Send className="h-3.5 w-3.5" />
                Enviar Apresentação
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {history.map((record) => (
            <Card
              key={record.id}
              className="border shadow-none hover:border-slate-300 transition-colors"
            >
              <CardContent className="p-4 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <p className="font-semibold text-slate-900 text-sm">{record.subject}</p>
                    <div className="flex flex-wrap items-center gap-2 text-slate-500">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-slate-400" />
                        {formatDateTimeBr(record.created)}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <User className="h-3 w-3 text-slate-400" />
                        Enviado por:{' '}
                        <strong className="text-slate-700">{record.sent_by_name}</strong>
                      </span>
                    </div>
                  </div>
                  {getStatusBadge(record.status)}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 bg-slate-50 rounded-lg text-[11px]">
                  <div>
                    <span className="text-slate-500 font-medium">Destinatário(s): </span>
                    <span className="text-slate-800 font-semibold">
                      {record.recipients.join(', ')}
                    </span>
                    {record.recipient_name && (
                      <span className="text-slate-500"> ({record.recipient_name})</span>
                    )}
                  </div>

                  {(record.cc && record.cc.length > 0) || (record.bcc && record.bcc.length > 0) ? (
                    <div>
                      {record.cc && record.cc.length > 0 && (
                        <div>
                          <span className="text-slate-500 font-medium">CC: </span>
                          <span className="text-slate-700">{record.cc.join(', ')}</span>
                        </div>
                      )}
                      {record.bcc && record.bcc.length > 0 && (
                        <div>
                          <span className="text-slate-500 font-medium">CCO: </span>
                          <span className="text-slate-700">{record.bcc.join(', ')}</span>
                        </div>
                      )}
                    </div>
                  ) : null}

                  {record.provider_message_id && (
                    <div className="col-span-full font-mono text-[10px] text-slate-500 truncate">
                      ID Provedor (Gmail): {record.provider_message_id}
                    </div>
                  )}

                  {record.error_message && (
                    <div className="col-span-full text-red-600 font-medium">
                      Motivo da falha: {record.error_message}
                    </div>
                  )}
                </div>

                {record.message_notes && (
                  <div className="p-2 bg-blue-50/50 border border-blue-100 rounded text-slate-700 text-[11px]">
                    <span className="font-semibold text-blue-900 block mb-0.5">
                      Mensagem complementar:
                    </span>
                    {record.message_notes}
                  </div>
                )}

                {record.attached_docs && record.attached_docs.length > 0 && (
                  <div className="flex items-center gap-1.5 text-slate-600 text-[11px] pt-1 border-t border-slate-100">
                    <Paperclip className="h-3 w-3 text-blue-600" />
                    <span>
                      <strong>{record.attached_docs.length}</strong> documento(s) anexado(s):{' '}
                      {record.attached_docs.map((d) => d.title || d.fileName).join(', ')}
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
