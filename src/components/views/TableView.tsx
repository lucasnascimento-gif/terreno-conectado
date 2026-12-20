import React, { useState, useMemo } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import type { Land, Stage } from '@/types/crm'
import { formatCurrency, formatArea, formatDateBr } from '@/lib/formatters'
import {
  Search,
  Download,
  Filter,
  ArrowUpDown,
  Building2,
  ExternalLink,
  MapPin,
  AlertCircle,
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'

interface TableViewProps {
  lands: Land[]
  stages: Stage[]
  onSelectLand: (land: Land) => void
  onOpenNewLand: () => void
}

type SortField = 'code' | 'name' | 'city' | 'total_area' | 'total_price' | 'sqm_price' | 'updated'
type SortDir = 'asc' | 'desc'

export function TableView({ lands, stages, onSelectLand, onOpenNewLand }: TableViewProps) {
  const { isPartner, canEdit } = useAuth()
  const [search, setSearch] = useState('')
  const [stageFilter, setStageFilter] = useState('all')
  const [sortField, setSortField] = useState<SortField>('code')
  const [sortDir, setSortDir] = useState<SortDir>('asc')

  const stageMap = useMemo(() => {
    const map = new Map<string, Stage>()
    stages.forEach((s) => map.set(s.id, s))
    return map
  }, [stages])

  // Filtragem
  const filtered = useMemo(() => {
    return lands.filter((l) => {
      if (search) {
        const q = search.toLowerCase()
        const match =
          l.code?.toLowerCase().includes(q) ||
          l.name?.toLowerCase().includes(q) ||
          l.city?.toLowerCase().includes(q) ||
          l.main_owner_name?.toLowerCase().includes(q) ||
          l.main_partner_name?.toLowerCase().includes(q) ||
          l.registry_numbers?.toLowerCase().includes(q)
        if (!match) return false
      }
      if (stageFilter !== 'all' && l.stage_id !== stageFilter) {
        return false
      }
      return true
    })
  }, [lands, search, stageFilter])

  // Ordenação
  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      let valA: any = a[sortField]
      let valB: any = b[sortField]

      if (sortField === 'updated') {
        valA = a.updated || a.created || ''
        valB = b.updated || b.created || ''
      }

      if (valA === undefined || valA === null) valA = ''
      if (valB === undefined || valB === null) valB = ''

      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortDir === 'asc' ? valA - valB : valB - valA
      }

      return sortDir === 'asc'
        ? String(valA).localeCompare(String(valB))
        : String(valB).localeCompare(String(valA))
    })
  }, [filtered, sortField, sortDir])

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDir('asc')
    }
  }

  // Exportar para CSV nativo pt-BR
  const exportToCsv = () => {
    const headers = [
      'Código',
      'Nome do Terreno',
      'Etapa',
      'Cidade',
      'UF',
      'Bairro',
      'Área Total (m²)',
      'Valor Total (R$)',
      'Valor m² (R$)',
      'Proprietário Principal',
      'Possui Parceiro',
      'Parceiro',
      'Zoneamento',
      'Produto/Faixa',
      'Matrículas',
      'Responsável',
      'Data Atualização',
    ]

    const rows = sorted.map((l) => {
      const stName = stageMap.get(l.stage_id)?.name || ''
      return [
        `"${l.code || ''}"`,
        `"${(l.name || '').replace(/"/g, '""')}"`,
        `"${stName}"`,
        `"${l.city || ''}"`,
        `"${l.state || ''}"`,
        `"${l.neighborhood || ''}"`,
        l.total_area || '',
        l.total_price || '',
        l.sqm_price || '',
        `"${(l.main_owner_name || '').replace(/"/g, '""')}"`,
        l.has_partner ? 'Sim' : 'Não',
        `"${(l.main_partner_name || '').replace(/"/g, '""')}"`,
        `"${l.zoning || ''}"`,
        `"${(l.product_faixa_display || '').replace(/"/g, '""')}"`,
        `"${(l.registry_numbers || '').replace(/"/g, '""')}"`,
        `"${l.responsible_name || ''}"`,
        `"${formatDateBr(l.updated || l.created)}"`,
      ].join(';')
    })

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute(
      'download',
      `TerrenoConectado_Terrenos_${new Date().toISOString().slice(0, 10)}.csv`,
    )
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#1C1C1C]">
            Todos os Terrenos (Visão em Tabela)
          </h2>
          <p className="text-xs text-brand-grafite-muted mt-0.5">
            Planilha corporativa com ordenação, filtragem e exportação direta em CSV para Excel.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            onClick={exportToCsv}
            variant="outline"
            className="text-xs h-9 gap-1.5 border-brand-line bg-brand-surface text-brand-grafite hover:bg-brand-papel"
          >
            <Download className="w-3.5 h-3.5 text-brand-terracota" />
            Exportar CSV / Excel
          </Button>
          {!isPartner && canEdit && (
            <Button
              onClick={onOpenNewLand}
              className="bg-[#1C1C1C] hover:bg-neutral-800 text-white font-semibold text-xs h-9 gap-1.5 shadow-2xs border border-neutral-800"
            >
              <Building2 className="w-4 h-4 text-brand-terracota" /> Novo Terreno
            </Button>
          )}
        </div>
      </div>

      {/* Controles de Filtro e Busca */}
      <div className="bg-brand-surface p-3 border border-brand-line rounded-xl flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-brand-grafite-muted" />
          <Input
            placeholder="Pesquisar por código, nome, proprietário, parceiro..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 bg-brand-papel border-brand-line text-xs h-9 text-[#1C1C1C]"
          />
        </div>

        <div className="w-full sm:w-60">
          <Select value={stageFilter} onValueChange={setStageFilter}>
            <SelectTrigger className="h-9 text-xs bg-brand-papel border-brand-line text-[#1C1C1C]">
              <SelectValue placeholder="Filtrar por etapa" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as etapas</SelectItem>
              {stages.map((st) => (
                <SelectItem key={st.id} value={st.id}>
                  {st.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Tabela de Dados */}
      <div className="bg-brand-surface border border-brand-line rounded-2xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#1C1C1C] border-b border-neutral-800 text-white font-semibold uppercase tracking-wider text-[11px]">
                <th
                  onClick={() => toggleSort('code')}
                  className="py-3 px-3 cursor-pointer hover:bg-neutral-800 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>Código</span>
                    <ArrowUpDown className="w-3 h-3 text-neutral-400" />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort('name')}
                  className="py-3 px-3 cursor-pointer hover:bg-neutral-800 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>Identificação</span>
                    <ArrowUpDown className="w-3 h-3 text-neutral-400" />
                  </div>
                </th>
                <th className="py-3 px-3">Etapa Atual</th>
                <th
                  onClick={() => toggleSort('city')}
                  className="py-3 px-3 cursor-pointer hover:bg-neutral-800 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>Cidade / UF</span>
                    <ArrowUpDown className="w-3 h-3 text-neutral-400" />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort('total_area')}
                  className="py-3 px-3 cursor-pointer hover:bg-neutral-800 transition-colors text-right"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Área Total</span>
                    <ArrowUpDown className="w-3 h-3 text-neutral-400" />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort('total_price')}
                  className="py-3 px-3 cursor-pointer hover:bg-neutral-800 transition-colors text-right"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Valor Total</span>
                    <ArrowUpDown className="w-3 h-3 text-neutral-400" />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort('sqm_price')}
                  className="py-3 px-3 cursor-pointer hover:bg-neutral-800 transition-colors text-right"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>R$/m²</span>
                    <ArrowUpDown className="w-3 h-3 text-neutral-400" />
                  </div>
                </th>
                <th className="py-3 px-3">Proprietário</th>
                <th className="py-3 px-3">Parceiro</th>
                <th
                  onClick={() => toggleSort('updated')}
                  className="py-3 px-3 cursor-pointer hover:bg-neutral-800 transition-colors text-right"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Atualizado</span>
                    <ArrowUpDown className="w-3 h-3 text-neutral-400" />
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-line">
              {sorted.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-brand-grafite-muted">
                    Nenhum terreno encontrado com os filtros aplicados.
                  </td>
                </tr>
              ) : (
                sorted.map((land) => {
                  const stage = stageMap.get(land.stage_id)
                  return (
                    <tr
                      key={land.id}
                      onClick={() => onSelectLand(land)}
                      className="hover:bg-brand-papel/70 transition-colors cursor-pointer group"
                    >
                      <td className="py-2.5 px-3 font-mono font-bold text-brand-terracota">
                        {land.code}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-[#1C1C1C] group-hover:text-brand-terracota transition-colors">
                        <div className="flex items-center gap-1.5">
                          <span>{land.name}</span>
                          {land.has_pending_documents && (
                            <AlertCircle className="w-3 h-3 text-amber-500 shrink-0" />
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        {stage ? (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full"
                            style={{
                              backgroundColor: `${stage.color}15`,
                              color: stage.color,
                            }}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: stage.color }}
                            />
                            {stage.name}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {land.city}/{land.state}
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium text-slate-800">
                        {formatArea(land.total_area)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                        {formatCurrency(land.total_price)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-700">
                        {land.sqm_price ? `${formatCurrency(land.sqm_price)}/m²` : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 truncate max-w-[130px]">
                        {land.main_owner_name || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 truncate max-w-[130px]">
                        {land.has_partner && land.main_partner_name ? (
                          <span className="text-indigo-600 font-medium">
                            {land.main_partner_name}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-400 text-[11px]">
                        {formatDateBr(land.updated || land.created)}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="p-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-500 flex items-center justify-between">
          <span>
            Mostrando <strong>{sorted.length}</strong> de <strong>{lands.length}</strong> terrenos
          </span>
          <span className="text-[11px] text-slate-400">
            Clique em qualquer linha para abrir a ficha completa do terreno
          </span>
        </div>
      </div>
    </div>
  )
}
