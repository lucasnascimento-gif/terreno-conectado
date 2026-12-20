import { useState, useMemo } from 'react'
import type { Land, Stage } from '@/types/crm'
import { KanbanColumn } from './KanbanColumn'
import { FilterBar, type FilterState } from './FilterBar'
import { landsService } from '@/services/crmService'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { Loader2, Plus, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface KanbanBoardProps {
  stages: Stage[]
  lands: Land[]
  isLoading: boolean
  onRefresh: () => Promise<void>
  onLandClick: (land: Land) => void
  onOpenNewLandModal: (defaultStageId?: string) => void
  onOpenAiLandModal?: () => void
  onSendEmail?: (land: Land) => void
}

const initialFilters: FilterState = {
  search: '',
  stageId: 'all',
  city: 'all',
  productCategory: 'all',
  hasPendingDocs: 'all',
  hasPartner: 'all',
  minArea: '',
  maxPrice: '',
}

export function KanbanBoard({
  stages,
  lands,
  isLoading,
  onRefresh,
  onLandClick,
  onOpenNewLandModal,
  onOpenAiLandModal,
  onSendEmail,
}: KanbanBoardProps) {
  const { user, isPartner, canEdit } = useAuth()
  const { toast } = useToast()
  const [filters, setFilters] = useState<FilterState>(initialFilters)
  const [movingLandId, setMovingLandId] = useState<string | null>(null)

  // Extrair cidades disponíveis únicas
  const availableCities = useMemo(() => {
    const set = new Set<string>()
    lands.forEach((l) => {
      if (l.city) set.add(l.city)
    })
    return Array.from(set).sort()
  }, [lands])

  // Extrair categorias disponíveis
  const availableCategories = useMemo(() => {
    const set = new Set<string>()
    lands.forEach((l) => {
      if (Array.isArray(l.product_categories)) {
        l.product_categories.forEach((c) => set.add(c))
      }
    })
    return Array.from(set).sort()
  }, [lands])

  // Filtragem dos terrenos
  const filteredLands = useMemo(() => {
    return lands.filter((land) => {
      // Busca textual global
      if (filters.search) {
        const query = filters.search.toLowerCase()
        const matchCode = land.code?.toLowerCase().includes(query)
        const matchName = land.name?.toLowerCase().includes(query)
        const matchCity = land.city?.toLowerCase().includes(query)
        const matchAddress = land.address?.toLowerCase().includes(query)
        const matchOwner = land.main_owner_name?.toLowerCase().includes(query)
        const matchPartner = land.main_partner_name?.toLowerCase().includes(query)
        const matchZoning = land.zoning?.toLowerCase().includes(query)
        if (
          !matchCode &&
          !matchName &&
          !matchCity &&
          !matchAddress &&
          !matchOwner &&
          !matchPartner &&
          !matchZoning
        ) {
          return false
        }
      }

      // Etapa
      if (filters.stageId !== 'all' && land.stage_id !== filters.stageId) {
        return false
      }

      // Cidade
      if (filters.city !== 'all' && land.city !== filters.city) {
        return false
      }

      // Produto
      if (filters.productCategory !== 'all') {
        const cats = Array.isArray(land.product_categories) ? land.product_categories : []
        if (!cats.includes(filters.productCategory)) return false
      }

      // Pendência
      if (filters.hasPendingDocs === 'yes' && !land.has_pending_documents) return false
      if (filters.hasPendingDocs === 'no' && land.has_pending_documents) return false

      // Parceiro
      if (filters.hasPartner === 'yes' && !land.has_partner) return false
      if (filters.hasPartner === 'no' && land.has_partner) return false

      // Metragem
      if (filters.minArea) {
        const min = parseFloat(filters.minArea)
        if (!isNaN(min) && (land.total_area || 0) < min) return false
      }

      return true
    })
  }, [lands, filters])

  // Manipulador de drag and drop entre colunas
  const handleDropLand = async (landId: string, targetStageId: string) => {
    const targetLand = lands.find((l) => l.id === landId)
    if (!targetLand || targetLand.stage_id === targetStageId) return

    setMovingLandId(landId)
    try {
      await landsService.update(
        landId,
        { stage_id: targetStageId },
        user?.name || user?.email || 'Usuário',
      )
      toast({
        title: 'Etapa atualizada com sucesso',
        description: `O terreno ${targetLand.code} foi transferido.`,
      })
      await onRefresh()
    } catch (err) {
      console.error(err)
      toast({
        variant: 'destructive',
        title: 'Falha ao movimentar',
        description: 'Não foi possível salvar a nova etapa do terreno.',
      })
    } finally {
      setMovingLandId(null)
    }
  }

  // Agrupar terrenos por etapa
  const landsByStage = useMemo(() => {
    const map: Record<string, Land[]> = {}
    stages.forEach((st) => {
      map[st.id] = []
    })
    filteredLands.forEach((land) => {
      if (land.stage_id && map[land.stage_id]) {
        map[land.stage_id].push(land)
      } else if (stages.length > 0) {
        // Fallback caso não tenha etapa definida
        const firstStage = stages[0].id
        if (!map[firstStage]) map[firstStage] = []
        map[firstStage].push(land)
      }
    })
    return map
  }, [stages, filteredLands])

  // Etapas a exibir (se filtrar por etapa, exibe só ela, ou todas)
  const displayedStages = useMemo(() => {
    if (filters.stageId !== 'all') {
      return stages.filter((s) => s.id === filters.stageId)
    }
    return stages
  }, [stages, filters.stageId])

  if (isLoading && lands.length === 0) {
    return (
      <div className="h-96 flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <p className="text-sm font-medium">Carregando painel de terrenos...</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header com Título e Ação */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold tracking-tight text-[#1C1C1C]">
              {isPartner ? 'Carteira Liberada' : 'Painel de Terrenos'}
            </h2>
            <span className="text-xs font-semibold bg-[#1C1C1C] text-white px-2 py-0.5 rounded-full">
              {isPartner ? 'Portal do Parceiro' : 'Kanban'}
            </span>
          </div>
          <p className="text-xs text-brand-grafite-muted mt-0.5">
            {isPartner
              ? 'Terrenos e oportunidades liberadas para sua visualização e análise técnica.'
              : 'Acompanhe o funil de prospecção, estudos técnicos, negociação e landbank.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!isPartner && canEdit && onOpenAiLandModal && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onOpenAiLandModal()}
              className="border-brand-line bg-brand-surface text-brand-grafite hover:bg-brand-papel hover:text-brand-terracota font-medium text-xs h-8 px-3 gap-1.5 shadow-2xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-brand-terracota" />
              <span>Cadastrar com IA</span>
            </Button>
          )}
          {!isPartner && canEdit && (
            <Button
              size="sm"
              onClick={() => onOpenNewLandModal()}
              className="bg-[#1C1C1C] hover:bg-neutral-800 text-white font-semibold text-xs h-8 px-3 gap-1.5 shadow-2xs border border-neutral-800"
            >
              <Plus className="w-3.5 h-3.5 text-brand-terracota" />
              <span>Novo Terreno</span>
            </Button>
          )}
        </div>
      </div>

      {/* Barra de Filtros */}
      <FilterBar
        filters={filters}
        stages={stages}
        availableCities={availableCities}
        availableCategories={availableCategories}
        onChange={setFilters}
        onReset={() => setFilters(initialFilters)}
        totalCount={lands.length}
        filteredCount={filteredLands.length}
      />

      {/* Board Kanban Horizontal com Scroll */}
      <div className="relative">
        {movingLandId && (
          <div className="absolute top-2 right-4 z-30 bg-brand-terracota text-white text-xs px-3 py-1 rounded-full shadow-md flex items-center gap-1.5 animate-pulse">
            <Sparkles className="w-3.5 h-3.5" />
            Salvando nova etapa...
          </div>
        )}

        <div className="flex items-start gap-3.5 overflow-x-auto pb-6 pt-1 min-h-[500px]">
          {displayedStages.map((stage) => (
            <KanbanColumn
              key={stage.id}
              stage={stage}
              stages={stages}
              lands={landsByStage[stage.id] || []}
              onLandClick={onLandClick}
              onAddLandInStage={(stId) => onOpenNewLandModal(stId)}
              onDropLand={handleDropLand}
              onSendEmail={onSendEmail}
            />
          ))}

          {stages.length === 0 && (
            <div className="w-full text-center py-16 bg-brand-surface rounded-2xl border border-brand-line">
              <p className="text-brand-grafite-muted text-sm mb-3">
                Nenhuma etapa configurada no sistema.
              </p>
              <Button onClick={onRefresh} variant="outline" size="sm">
                Recarregar Etapas
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
