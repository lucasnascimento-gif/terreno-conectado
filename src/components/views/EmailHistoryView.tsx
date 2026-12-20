import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Mail,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  Calendar,
  User,
  Paperclip,
  RefreshCw,
  ExternalLink,
} from 'lucide-react'
import { EmailSendRecord, Land } from '@/types/crm'
import { emailSendsService, landsService } from '@/services/crmService'
import { formatDateTimeBr } from '@/lib/formatters'

interface EmailHistoryViewProps {
  onSelectLand?: (landId: string) => void
}

export const EmailHistoryView: React.FC<EmailHistoryViewProps> = ({ onSelectLand }) => {
  const [records, setRecords] = useState<EmailSendRecord[]>([])
  const [lands, setLands] = useState<Land[]>([])
  const [loading, setLoading] = useState(true)

  // Filtros
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedLandId, setSelectedLandId] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [dateFilter, setDateFilter] = useState<string>('all')

  const fetchData = async () => {
    setLoading(true)
    try {
      const [res, allLands] = await Promise.all([
        emailSendsService.listAll({ perPage: 100 }),
        landsService.list(),
      ])
      setRecords(res.items)
      setLands(allLands)
    } catch {
      setRecords([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  // Filtragem no cliente para responsividade rápida e combinada
  const filteredRecords = records.filter((r) => {
    // Busca por termo (destinatário, assunto, código ou nome do terreno)
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      const inRecipient = r.recipients.some((em) => em.toLowerCase().includes(term))
      const inSubject = r.subject.toLowerCase().includes(term)
      const inLandName = r.land_name.toLowerCase().includes(term)
      const inLandCode = r.land_code.toLowerCase().includes(term)
      const inSender = r.sent_by_name.toLowerCase().includes(term)
      if (!inRecipient && !inSubject && !inLandName && !inLandCode && !inSender) {
        return false
      }
    }

    // Filtro por terreno
    if (selectedLandId !== 'all' && r.land_id !== selectedLandId) {
      return false
    }

    // Filtro por status
    if (statusFilter !== 'all' && r.status !== statusFilter) {
      return false
    }

    // Filtro por data
    if (dateFilter !== 'all') {
      const recordDate = new Date(r.created)
      const now = new Date()
      if (dateFilter === 'today') {
        const isToday =
          recordDate.getDate() === now.getDate() &&
          recordDate.getMonth() === now.getMonth() &&
          recordDate.getFullYear() === now.getFullYear()
        if (!isToday) return false
      } else if (dateFilter === '7days') {
        const diffDays = (now.getTime() - recordDate.getTime()) / (1000 * 3600 * 24)
        if (diffDays > 7) return false
      } else if (dateFilter === '30days') {
        const diffDays = (now.getTime() - recordDate.getTime()) / (1000 * 3600 * 24)
        if (diffDays > 30) return false
      }
    }

    return true
  })

  const getStatusBadge = (status: EmailSendRecord['status']) => {
    switch (status) {
      case 'enviado':
        return (
          <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 gap-1 hover:bg-emerald-100">
            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
            Enviado
          </Badge>
        )
      case 'falha':
        return (
          <Badge className="bg-red-100 text-red-800 border-red-200 gap-1 hover:bg-red-100">
            <XCircle className="h-3 w-3 text-red-600" />
            Falha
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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Histórico de E-mails</h1>
          <p className="text-sm text-slate-500">
            Rastreamento completo das apresentações de terrenos enviadas via Gmail corporativo.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={fetchData}
          disabled={loading}
          className="gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </Button>
      </div>

      {/* Barra de Filtros */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Busca textual */}
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Buscar por e-mail, assunto..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>

            {/* Filtro por Terreno */}
            <Select value={selectedLandId} onValueChange={setSelectedLandId}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Todos os Terrenos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os Terrenos</SelectItem>
                {lands.map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    {l.code} - {l.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Filtro por Status */}
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Todos os Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os Status</SelectItem>
                <SelectItem value="enviado">Enviado com sucesso</SelectItem>
                <SelectItem value="falha">Falha no envio</SelectItem>
                <SelectItem value="pendente">Pendente</SelectItem>
              </SelectContent>
            </Select>

            {/* Filtro por Período */}
            <Select value={dateFilter} onValueChange={setDateFilter}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Qualquer Período" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Qualquer Período</SelectItem>
                <SelectItem value="today">Hoje</SelectItem>
                <SelectItem value="7days">Últimos 7 dias</SelectItem>
                <SelectItem value="30days">Últimos 30 dias</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {(searchTerm ||
            selectedLandId !== 'all' ||
            statusFilter !== 'all' ||
            dateFilter !== 'all') && (
            <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t">
              <span>{filteredRecords.length} registro(s) encontrado(s)</span>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 text-xs text-blue-600 hover:text-blue-800 p-0"
                onClick={() => {
                  setSearchTerm('')
                  setSelectedLandId('all')
                  setStatusFilter('all')
                  setDateFilter('all')
                }}
              >
                Limpar todos os filtros
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Lista de Registros */}
      {loading ? (
        <div className="p-12 text-center text-slate-400 text-sm">Carregando histórico...</div>
      ) : filteredRecords.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="p-12 text-center space-y-3">
            <div className="mx-auto w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
              <Mail className="h-6 w-6" />
            </div>
            <h3 className="font-semibold text-slate-800">Nenhum envio de e-mail encontrado</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Nenhum registro corresponde aos filtros selecionados ou ainda não foram disparados
              e-mails de terrenos.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredRecords.map((item) => (
            <Card
              key={item.id}
              className="hover:border-slate-300 transition-colors shadow-none border"
            >
              <CardContent className="p-4 space-y-3 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900 text-sm">{item.subject}</span>
                      {onSelectLand && (
                        <button
                          type="button"
                          onClick={() => onSelectLand(item.land_id)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 hover:underline bg-blue-50 px-2 py-0.5 rounded"
                        >
                          Terreno: {item.land_code} - {item.land_name}
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-slate-500">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-slate-400" />
                        {formatDateTimeBr(item.created)}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <User className="h-3 w-3 text-slate-400" />
                        Disparado por:{' '}
                        <strong className="text-slate-700">{item.sent_by_name}</strong>
                        {item.sent_by_email ? ` (${item.sent_by_email})` : ''}
                      </span>
                    </div>
                  </div>
                  <div>{getStatusBadge(item.status)}</div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 p-2.5 bg-slate-50 rounded-lg text-[11px]">
                  <div>
                    <span className="text-slate-500 font-medium">Destinatário(s): </span>
                    <strong className="text-slate-800">{item.recipients.join(', ')}</strong>
                    {item.recipient_name && (
                      <span className="text-slate-500"> ({item.recipient_name})</span>
                    )}
                  </div>

                  {(item.cc && item.cc.length > 0) || (item.bcc && item.bcc.length > 0) ? (
                    <div>
                      {item.cc && item.cc.length > 0 && (
                        <div>
                          <span className="text-slate-500 font-medium">CC: </span>
                          <span className="text-slate-700">{item.cc.join(', ')}</span>
                        </div>
                      )}
                      {item.bcc && item.bcc.length > 0 && (
                        <div>
                          <span className="text-slate-500 font-medium">CCO: </span>
                          <span className="text-slate-700">{item.bcc.join(', ')}</span>
                        </div>
                      )}
                    </div>
                  ) : null}

                  {item.provider_message_id && (
                    <div className="col-span-full font-mono text-[10px] text-slate-500 truncate">
                      ID da Mensagem no Gmail: {item.provider_message_id}
                    </div>
                  )}

                  {item.error_message && (
                    <div className="col-span-full text-red-600 font-medium">
                      Erro de envio: {item.error_message}
                    </div>
                  )}
                </div>

                {item.message_notes && (
                  <div className="p-2.5 bg-blue-50/50 border border-blue-100 rounded text-slate-700 text-[11px]">
                    <span className="font-semibold text-blue-900 block mb-0.5">
                      Mensagem complementar:
                    </span>
                    {item.message_notes}
                  </div>
                )}

                {item.attached_docs && item.attached_docs.length > 0 && (
                  <div className="flex items-center gap-1.5 text-slate-600 text-[11px] pt-1 border-t border-slate-100">
                    <Paperclip className="h-3 w-3 text-blue-600" />
                    <span>
                      <strong>{item.attached_docs.length}</strong> anexo(s):{' '}
                      {item.attached_docs.map((d) => d.title || d.fileName).join(', ')}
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
