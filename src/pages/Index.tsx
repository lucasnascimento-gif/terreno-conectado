import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { LoginScreen } from '@/components/LoginScreen'
import { AppSidebar, type NavTab } from '@/components/AppSidebar'
import { KanbanBoard } from '@/components/kanban/KanbanBoard'
import { LandFormModal } from '@/components/lands/LandFormModal'
import { LandDetailsSheet } from '@/components/lands/LandDetailsSheet'
import { DashboardView } from '@/components/views/DashboardView'
import { TableView } from '@/components/views/TableView'
import { MarketIntelligenceView } from '@/components/views/MarketIntelligenceView'
import { SettingsView } from '@/components/views/SettingsView'
import { OwnersView, ReportsView } from '@/components/views/OtherViews'
import { TasksView } from '@/components/agenda/TasksAgendaView'
import { EmailHistoryView } from '@/components/views/EmailHistoryView'
import { UsersView } from '@/components/views/UsersView'
import { MunicipalitiesView } from '@/components/views/MunicipalitiesView'
import { PartnersPortalView } from '@/components/views/PartnersPortalView'
import { PartnerModal } from '@/components/partners/PartnerModal'
import { PartnerImportModal } from '@/components/partners/PartnerImportModal'
import { SendLandEmailModal } from '@/components/lands/SendLandEmailModal'
import { AiLandChatModal } from '@/components/lands/AiLandChatModal'
import { MapView } from '@/components/map/MapView'
import {
  stagesService,
  landsService,
  tasksService,
  settingsService,
  partnersService,
} from '@/services/crmService'
import type { Land, Stage, LandTask, ProductOptionsSetting, PartnerRecord } from '@/types/crm'
import type { PendingMapGeometry } from '@/types/geo'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function Index() {
  const { user, isLoading: authLoading, isPartner, isMaster, canEdit } = useAuth()
  const canSendEmail = user?.role === 'admin' || user?.role === 'gestor'

  // Navegação
  const [currentTab, setCurrentTab] = useState<NavTab>('kanban')

  // Estado dos dados
  const [stages, setStages] = useState<Stage[]>([])
  const [lands, setLands] = useState<Land[]>([])
  const [tasks, setTasks] = useState<LandTask[]>([])
  const [partners, setPartners] = useState<PartnerRecord[]>([])
  const [productOptions, setProductOptions] = useState<ProductOptionsSetting>({
    categories: [
      'Residencial',
      'Condomínio',
      'Loteamento',
      'Vertical',
      'Minha Casa Minha Vida',
      'Comercial',
      'Misto',
      'Outros',
    ],
    tiers: ['Econômica', 'Média', 'Média-Alta', 'Alto Padrão'],
  })
  const [dataLoading, setDataLoading] = useState(true)

  // Estado dos Modais
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingLand, setEditingLand] = useState<Land | null>(null)
  const [defaultStageIdForNew, setDefaultStageIdForNew] = useState<string | undefined>(undefined)

  // Modal "Cadastrar com IA" (conversa com o assistente nativo)
  const [isAiChatOpen, setIsAiChatOpen] = useState(false)

  // Geometria vinda do Mapa para pré-preencher o cadastro de terreno novo
  const [pendingMapGeometry, setPendingMapGeometry] = useState<PendingMapGeometry | null>(null)

  // Modal de Parceiro
  const [isPartnerModalOpen, setIsPartnerModalOpen] = useState(false)
  const [editingPartner, setEditingPartner] = useState<PartnerRecord | null>(null)
  const [isPartnerImportModalOpen, setIsPartnerImportModalOpen] = useState(false)

  // Ficha Detalhada (Painel Lateral Amplo)
  const [selectedLandForDetails, setSelectedLandForDetails] = useState<Land | null>(null)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)

  // Modal Corporativo de Envio de E-mail
  const [isSendEmailModalOpen, setIsSendEmailModalOpen] = useState(false)
  const [emailTargetLand, setEmailTargetLand] = useState<Land | null>(null)

  const handleOpenSendEmail = (land: Land) => {
    setEmailTargetLand(land)
    setIsSendEmailModalOpen(true)
  }

  // Coordenadas pendentes para o mapa (ao clicar em "Ver no mapa" a partir da Inteligência de Mercado)
  // devId opcional: quando presente, o mapa também abre o popup do pin do empreendimento.
  const [targetMapLocation, setTargetMapLocation] = useState<{
    lat: number
    lng: number
    name: string
    devId?: string
  } | null>(null)

  // Carregar dados centrais
  const loadInitialData = useCallback(async () => {
    if (!user) return
    setDataLoading(true)
    try {
      let currentLands: Land[] = []
      // Se for parceiro, carrega apenas o que tem permissão
      if (isPartner) {
        const [stagesData, landsData] = await Promise.all([
          stagesService.list(),
          landsService.list(),
        ])
        currentLands = landsData
        setStages(stagesData)
        setLands(landsData)
        setTasks([])
        setPartners([])
      } else {
        const [stagesData, landsData, tasksData, prodData, partnersData] = await Promise.all([
          stagesService.list(),
          landsService.list(),
          tasksService.list(),
          settingsService.getProductOptions(),
          partnersService.list(),
        ])
        currentLands = landsData
        setStages(stagesData)
        setLands(landsData)
        setTasks(tasksData)
        setProductOptions(prodData)
        setPartners(partnersData)
      }

      // Se havia um terreno aberto nos detalhes, atualizar seus dados
      if (selectedLandForDetails) {
        const fresh = currentLands.find((l) => l.id === selectedLandForDetails.id)
        if (fresh) {
          setSelectedLandForDetails(fresh)
        } else {
          // Se o terreno não está mais acessível pelo parceiro, fecha a ficha
          setSelectedLandForDetails(null)
          setIsDetailsOpen(false)
        }
      }
    } catch (err) {
      console.error('Falha ao carregar dados do CRM:', err)
    } finally {
      setDataLoading(false)
    }
  }, [user, selectedLandForDetails?.id])

  useEffect(() => {
    if (user) {
      loadInitialData()
    }
  }, [user])

  // Abertura do Modal de Novo Terreno
  const handleOpenNewLand = (defaultStageId?: string) => {
    if (isPartner) return
    setEditingLand(null)
    setDefaultStageIdForNew(defaultStageId)
    setIsFormOpen(true)
  }

  // Abertura do assistente de cadastro por IA
  const handleOpenAiLand = () => {
    if (isPartner) return
    setIsAiChatOpen(true)
  }

  // Abertura de Edição
  const handleEditLand = (land: Land) => {
    if (isPartner) return
    setEditingLand(land)
    setIsFormOpen(true)
  }

  // Abertura da Ficha Completa com verificação no backend
  const handleSelectLand = async (land: Land) => {
    try {
      // Re-busca no backend para validar se o parceiro tem permissão de leitura
      const fresh = await landsService.getById(land.id)
      setSelectedLandForDetails(fresh)
      setIsDetailsOpen(true)
    } catch (err: any) {
      console.error('Acesso negado ao abrir terreno:', err)
      setSelectedLandForDetails(null)
      setIsDetailsOpen(false)
      alert('Acesso negado: Este terreno não está liberado para o seu perfil de parceiro.')
    }
  }

  // Navegar do mapa para o painel de terrenos (Kanban) e abrir a ficha destacando o card
  const handleNavigateToLand = async (land: Land) => {
    setCurrentTab('kanban')
    await handleSelectLand(land)

    // Rola suavemente até o elemento do card correspondente após a transição de aba
    setTimeout(() => {
      const el =
        document.querySelector(`[data-land-id="${land.id}"]`) ||
        document.querySelector(`#land-card-${land.id}`)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        el.classList.add('ring-2', 'ring-blue-500', 'ring-offset-2', 'transition-all')
        setTimeout(() => {
          el.classList.remove('ring-2', 'ring-blue-500', 'ring-offset-2')
        }, 3000)
      }
    }, 150)
  }

  // Gestão de Parceiros
  const handleOpenNewPartner = () => {
    setEditingPartner(null)
    setIsPartnerModalOpen(true)
  }

  const handleEditPartner = (partner: PartnerRecord) => {
    setEditingPartner(partner)
    setIsPartnerModalOpen(true)
  }

  // Se não autenticado, renderizar Login corporativo
  if (authLoading) {
    return (
      <div className="min-h-screen bg-brand-papel flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-brand-terracota" />
      </div>
    )
  }

  if (!user) {
    return <LoginScreen />
  }

  const pendingTasksCount = tasks.filter((t) => !t.is_completed).length

  return (
    <div className="flex h-screen bg-brand-papel overflow-hidden font-sans antialiased text-brand-grafite">
      {/* Barra Lateral Corporativa */}
      <AppSidebar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        onOpenNewLandModal={() => handleOpenNewLand()}
        landsCount={lands.filter((l) => !l.is_archived).length}
        pendingTasksCount={pendingTasksCount}
      />

      {/* Conteúdo Principal com Barra de Rolagem */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {/* Mapa em tela cheia, fora do container com padding/margem */}
        {currentTab === 'lands_map' && (
          <div className="flex-1 min-h-0 relative overflow-hidden">
            <MapView
              lands={lands.filter((l) => !l.is_archived)}
              stages={stages}
              onSelectLand={handleSelectLand}
              onNavigateToLand={handleNavigateToLand}
              onOpenNewLand={(geom) => {
                setEditingLand(null)
                setDefaultStageIdForNew(undefined)
                setPendingMapGeometry(geom)
                setIsFormOpen(true)
              }}
              onSelectDevelopment={() => {
                setCurrentTab('market_intelligence')
              }}
              focusTarget={targetMapLocation}
              onFocusTargetConsumed={() => setTargetMapLocation(null)}
            />
          </div>
        )}

        <div
          className={cn(
            'p-4 sm:p-6 lg:p-8 max-w-[1700px] w-full mx-auto',
            currentTab === 'lands_map' && 'hidden',
          )}
        >
          {currentTab === 'market_intelligence' && !isPartner && (
            <MarketIntelligenceView
              onOpenMapWithCoordinates={(lat, lng, name, devId) => {
                setTargetMapLocation({ lat, lng, name, devId })
                setCurrentTab('lands_map')
              }}
              onNavigateToMap={() => {
                setCurrentTab('lands_map')
              }}
            />
          )}

          {currentTab === 'kanban' && (
            <KanbanBoard
              stages={stages}
              lands={lands.filter((l) => !l.is_archived)}
              isLoading={dataLoading}
              onRefresh={loadInitialData}
              onLandClick={handleSelectLand}
              onOpenNewLandModal={canEdit ? handleOpenNewLand : undefined}
              onOpenAiLandModal={canEdit ? handleOpenAiLand : undefined}
              onSendEmail={canSendEmail ? handleOpenSendEmail : undefined}
            />
          )}

          {currentTab === 'all_lands' && (
            <TableView
              lands={lands}
              stages={stages}
              onSelectLand={handleSelectLand}
              onOpenNewLand={canEdit ? () => handleOpenNewLand() : undefined}
            />
          )}

          {currentTab === 'dashboard' && (
            <DashboardView
              lands={lands}
              stages={stages}
              tasks={tasks}
              onSelectLand={handleSelectLand}
              onOpenNewLand={canEdit ? () => handleOpenNewLand() : undefined}
            />
          )}

          {currentTab === 'owners' && (
            <OwnersView
              lands={lands.filter((l) => !l.is_archived)}
              onSelectLand={handleSelectLand}
            />
          )}

          {currentTab === 'partners' && !isPartner && (
            <PartnersPortalView
              lands={lands.filter((l) => !l.is_archived)}
              partners={partners}
              stages={stages}
              onSelectLand={handleSelectLand}
              onOpenNewPartner={handleOpenNewPartner}
              onEditPartner={handleEditPartner}
              onOpenImportModal={canEdit ? () => setIsPartnerImportModalOpen(true) : undefined}
            />
          )}

          {currentTab === 'tasks' && (
            <TasksView
              tasks={tasks}
              onRefresh={loadInitialData}
              onSelectLand={handleSelectLand}
              lands={lands}
            />
          )}

          {currentTab === 'reports' && (
            <ReportsView
              lands={lands.filter((l) => !l.is_archived)}
              onSelectLand={handleSelectLand}
            />
          )}

          {currentTab === 'email_history' && !isPartner && (
            <EmailHistoryView
              onSelectLand={(landId) => {
                const target = lands.find((l) => l.id === landId)
                if (target) {
                  handleSelectLand(target)
                }
              }}
            />
          )}

          {currentTab === 'settings' && (
            <SettingsView
              stages={stages}
              productOptions={productOptions}
              onRefreshStages={loadInitialData}
              onRefreshOptions={loadInitialData}
            />
          )}

          {currentTab === 'users' && isMaster && <UsersView />}

          {currentTab === 'municipalities' && !isPartner && <MunicipalitiesView />}
        </div>
      </main>

      {/* Modal de Cadastro e Gestão de Parceiros */}
      <PartnerModal
        isOpen={isPartnerModalOpen}
        onClose={() => setIsPartnerModalOpen(false)}
        onSaved={loadInitialData}
        partner={editingPartner}
        stages={stages}
        lands={lands}
      />

      {/* Modal de Importação de Parceiros em Lote via Planilha */}
      <PartnerImportModal
        isOpen={isPartnerImportModalOpen}
        onClose={() => setIsPartnerImportModalOpen(false)}
        onSuccess={() => {
          loadInitialData()
        }}
      />

      {/* Modal Completo de Cadastro / Edição de Terrenos (8 Seções) */}
      <LandFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSaved={loadInitialData}
        initialData={editingLand}
        defaultStageId={defaultStageIdForNew}
        stages={stages}
        productCategories={productOptions.categories}
        productTiers={productOptions.tiers}
        mapGeometry={pendingMapGeometry}
        onMapGeometryConsumed={() => setPendingMapGeometry(null)}
      />

      {/* Modal "Cadastrar com IA" — conversa que alimenta as mesmas coleções do formulário */}
      <AiLandChatModal
        isOpen={isAiChatOpen}
        onClose={() => setIsAiChatOpen(false)}
        onCreated={loadInitialData}
        stages={stages}
        defaultStageId={defaultStageIdForNew}
      />

      {/* Ficha Completa do Terreno (Painel Lateral Amplo com Anexos, Propostas, Tarefas e Histórico) */}
      <LandDetailsSheet
        land={selectedLandForDetails}
        isOpen={isDetailsOpen}
        onClose={() => setIsDetailsOpen(false)}
        onEdit={(landToEdit) => {
          setIsDetailsOpen(false)
          handleEditLand(landToEdit)
        }}
        onRefreshBoard={loadInitialData}
        stages={stages}
        onSendEmail={canSendEmail ? handleOpenSendEmail : undefined}
        onNavigateToSettings={() => setCurrentTab('settings')}
      />

      {/* Modal de Envio de E-mail da Apresentação */}
      {emailTargetLand && (
        <SendLandEmailModal
          land={emailTargetLand}
          open={isSendEmailModalOpen}
          onOpenChange={setIsSendEmailModalOpen}
          onSuccess={() => {
            loadInitialData()
          }}
          onNavigateToSettings={() => setCurrentTab('settings')}
        />
      )}
    </div>
  )
}
