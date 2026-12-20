import React from 'react'
import type { Land, Stage } from '@/types/crm'
import { formatCurrency, formatArea, formatDateBr } from '@/lib/formatters'
import {
  MapPin,
  User,
  Handshake,
  Tag,
  AlertCircle,
  FileCheck2,
  CalendarClock,
  Mail,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'

interface LandCardProps {
  land: Land
  stage?: Stage
  onClick: () => void
  onDragStart: (e: React.DragEvent<HTMLDivElement>, landId: string) => void
  onSendEmail?: (land: Land) => void
}

export function LandCard({ land, stage, onClick, onDragStart, onSendEmail }: LandCardProps) {
  const { user, isPartner, canEdit } = useAuth()
  // Visualizador (consulta) não envia e-mails nem arrasta cards
  const canSendEmail = (user?.role === 'admin' || user?.role === 'gestor') && !isPartner && canEdit
  // Parsing de Produto/Faixa para exibição compacta
  const productDisplay =
    land.product_faixa_display ||
    (Array.isArray(land.product_categories) ? land.product_categories.join(', ') : '')

  const hasPendingDocs =
    land.has_pending_documents || land.documentation_status?.toLowerCase().includes('pendente')

  return (
    <div
      data-land-id={land.id}
      id={`land-card-${land.id}`}
      draggable={canEdit}
      onDragStart={(e) => onDragStart(e, land.id)}
      onClick={onClick}
      style={{
        borderLeftColor: stage?.color || '#B4552D',
        borderLeftWidth: '4px',
      }}
      className="group relative bg-white/95 rounded-xl border border-brand-line hover:border-brand-terracota hover:shadow-md p-3.5 pl-3 shadow-2xs transition-all duration-150 cursor-pointer select-none overflow-hidden"
    >
      {/* Top Header: Código e Marcador de Etapa / Indicador de Pendência */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[11px] font-bold text-brand-terracota bg-brand-terracota/10 px-2 py-0.5 rounded border border-brand-terracota/30">
            {land.code}
          </span>
          {hasPendingDocs && (
            <span
              title="Possui documentos pendentes"
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/80 px-1.5 py-0.5 rounded"
            >
              <AlertCircle className="w-3 h-3 text-amber-600" />
              Pendência
            </span>
          )}
        </div>

        {stage && (
          <span
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0"
            style={{
              backgroundColor: `${stage.color || '#B4552D'}18`,
              color: stage.color || '#B4552D',
              border: `1px solid ${stage.color || '#B4552D'}40`,
            }}
            title={`Etapa: ${stage.name}`}
          >
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: stage.color || '#B4552D' }}
            />
            <span className="truncate max-w-[110px]">{stage.name}</span>
          </span>
        )}
      </div>

      {/* Nome / Identificação do Terreno */}
      <h4 className="font-semibold text-[#1C1C1C] text-sm leading-snug line-clamp-2 mb-2 group-hover:text-brand-terracota transition-colors">
        {land.name}
      </h4>

      {/* Localização: Cidade/UF e Bairro */}
      <div className="flex items-center gap-1.5 text-xs text-brand-grafite-muted mb-3">
        <MapPin className="w-3.5 h-3.5 text-brand-grafite-muted shrink-0" />
        <span className="truncate">
          {land.city}/{land.state}
          {land.neighborhood ? ` • ${land.neighborhood}` : ''}
        </span>
      </div>

      {/* Métricas Principais: Área e Valor */}
      <div className="bg-brand-surface rounded-lg p-2 mb-3 border border-brand-line space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="text-brand-grafite-muted font-medium">Área total:</span>
          <span className="font-bold text-[#1C1C1C]">{formatArea(land.total_area)}</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-brand-grafite-muted font-medium">Valor total:</span>
          <span className="font-bold text-[#1C1C1C]">
            {land.total_price ? formatCurrency(land.total_price) : '—'}
            {land.is_estimated_price && (
              <span className="text-[10px] text-amber-700 font-normal ml-1">(est.)</span>
            )}
          </span>
        </div>
        {!!land.sqm_price && (
          <div className="flex items-center justify-between text-[11px] text-brand-grafite-muted pt-0.5 border-t border-brand-line">
            <span>Valor do m²:</span>
            <span className="font-medium text-brand-grafite">
              {formatCurrency(land.sqm_price)}/m²
            </span>
          </div>
        )}
      </div>

      {/* Entidades Relacionadas: Proprietário e Parceiro */}
      <div className="space-y-1 mb-2.5 text-[11px] text-slate-600">
        <div className="flex items-center gap-1.5 truncate">
          <User className="w-3 h-3 text-slate-400 shrink-0" />
          <span className="text-slate-500">Prop:</span>
          <span className="font-medium text-slate-700 truncate">
            {land.main_owner_name || 'Não informado'}
          </span>
        </div>

        {land.has_partner && land.main_partner_name && (
          <div className="flex items-center gap-1.5 truncate">
            <Handshake className="w-3 h-3 text-indigo-500 shrink-0" />
            <span className="text-slate-500">Parceiro:</span>
            <span className="font-medium text-indigo-700 truncate">{land.main_partner_name}</span>
          </div>
        )}

        {productDisplay && (
          <div className="flex items-center gap-1.5 truncate">
            <Tag className="w-3 h-3 text-slate-400 shrink-0" />
            <span className="text-slate-500 truncate">{productDisplay}</span>
          </div>
        )}
      </div>

      {/* Footer: Responsável e Atualização + Botão de Envio de E-mail */}
      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400 gap-1">
        <span className="truncate max-w-[90px]" title={land.responsible_name || 'Sem responsável'}>
          Resp: {land.responsible_name || 'Interno'}
        </span>

        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
          {canSendEmail && onSendEmail && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.stopPropagation()
                onSendEmail(land)
              }}
              className="h-5 px-1.5 text-[10px] text-blue-700 border-blue-200 hover:bg-blue-50 hover:text-blue-800 gap-1 font-medium"
              title="Enviar apresentação deste terreno por e-mail"
            >
              <Mail className="h-3 w-3 text-blue-600" />
              Enviar por e-mail
            </Button>
          )}

          <div className="flex items-center gap-1 text-[10px] text-slate-400 shrink-0">
            <CalendarClock className="w-3 h-3 text-slate-400" />
            <span>{formatDateBr(land.updated || land.created)}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
