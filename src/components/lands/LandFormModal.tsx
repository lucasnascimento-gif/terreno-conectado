import React, { useState, useEffect } from 'react'
import type { Land, Stage, OwnerItem, PartnerItem } from '@/types/crm'
import { landsService } from '@/services/crmService'
import { calculateSqmPrice, calculateReferencePrice, safeJsonParse } from '@/lib/formatters'
import { OwnersFormSection } from './OwnersFormSection'
import { PartnersFormSection } from './PartnersFormSection'
import { MunicipalityAutocomplete } from '@/components/municipalities/MunicipalityAutocomplete'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Building2,
  MapPin,
  DollarSign,
  Users,
  Handshake,
  Compass,
  Tag,
  FileText,
  Loader2,
  AlertTriangle,
  Map as MapIcon,
} from 'lucide-react'
import type { PendingMapGeometry } from '@/types/geo'
import type { GeoMeasurement } from '@/lib/geoMeasure'
import { formatM2 } from '@/lib/geoMeasure'

interface LandFormModalProps {
  isOpen: boolean
  onClose: () => void
  onSaved: () => Promise<void>
  initialData?: Land | null
  defaultStageId?: string
  stages: Stage[]
  productCategories: string[]
  productTiers: string[]
  mapGeometry?: PendingMapGeometry | null
  onMapGeometryConsumed?: () => void
}

export function LandFormModal({
  isOpen,
  onClose,
  onSaved,
  initialData,
  defaultStageId,
  stages,
  productCategories,
  productTiers,
  mapGeometry,
  onMapGeometryConsumed,
}: LandFormModalProps) {
  const { user, canViewSensitiveDocs } = useAuth()
  const { toast } = useToast()
  const [activeTab, setActiveTab] = useState('identification')
  const [loading, setLoading] = useState(false)
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null)

  // Estados dos campos
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [addressNumber, setAddressNumber] = useState('')
  const [complement, setComplement] = useState('')
  const [neighborhood, setNeighborhood] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('SP')
  const [zipCode, setZipCode] = useState('')
  const [mapsUrl, setMapsUrl] = useState('')
  const [registryNumbers, setRegistryNumbers] = useState('')
  const [taxIdIptu, setTaxIdIptu] = useState('')
  const [internalId, setInternalId] = useState('')
  const [stageId, setStageId] = useState('')
  const [responsibleName, setResponsibleName] = useState('')

  // Área
  const [totalArea, setTotalArea] = useState<string>('')
  const [usableArea, setUsableArea] = useState<string>('')
  const [lotsCount, setLotsCount] = useState<string>('')
  const [terrainShape, setTerrainShape] = useState('')
  const [topography, setTopography] = useState('')
  const [docStatus, setDocStatus] = useState('')
  const [areaFeatures, setAreaFeatures] = useState('')
  const [origin, setOrigin] = useState('')
  const [mapLat, setMapLat] = useState('')
  const [mapLng, setMapLng] = useState('')

  // Financeiro
  const [totalPrice, setTotalPrice] = useState<string>('')
  const [regionalSqmPrice, setRegionalSqmPrice] = useState<string>('')
  const [regionalPriceSource, setRegionalPriceSource] = useState('')
  const [priceResearchDate, setPriceResearchDate] = useState('')
  const [manualEstimatedPrice, setManualEstimatedPrice] = useState<string>('')
  const [isEstimatedPrice, setIsEstimatedPrice] = useState(false)
  const [financialNotes, setFinancialNotes] = useState('')

  // Proprietários & Parceiros
  const [owners, setOwners] = useState<OwnerItem[]>([])
  const [hasPartner, setHasPartner] = useState(false)
  const [partners, setPartners] = useState<PartnerItem[]>([])

  // Urbanístico / Zoneamento
  const [zoning, setZoning] = useState('')
  const [urbanParameters, setUrbanParameters] = useState('')
  const [utilizationCoeff, setUtilizationCoeff] = useState<string>('')
  const [occupancyRate, setOccupancyRate] = useState<string>('')
  const [permeabilityRate, setPermeabilityRate] = useState<string>('')
  const [maxHeight, setMaxHeight] = useState('')
  const [setbacks, setSetbacks] = useState('')
  const [estimatedPotential, setEstimatedPotential] = useState('')
  const [envRestrictions, setEnvRestrictions] = useState('')
  const [urbanRestrictions, setUrbanRestrictions] = useState('')
  const [needsPublicConsultation, setNeedsPublicConsultation] = useState(false)
  const [zoningUrl, setZoningUrl] = useState('')
  const [zoningDate, setZoningDate] = useState('')
  const [zoningSource, setZoningSource] = useState('')
  const [technicalNotes, setTechnicalNotes] = useState('')

  // Produto / Faixa
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  const [selectedTiers, setSelectedTiers] = useState<string[]>([])
  const [customCategoryInput, setCustomCategoryInput] = useState('')

  // Observações
  const [generalNotes, setGeneralNotes] = useState('')
  const [nextAction, setNextAction] = useState('')
  const [returnDate, setReturnDate] = useState('')
  const [nextActionResponsible, setNextActionResponsible] = useState('')
  const [pendingIssues, setPendingIssues] = useState('')
  const [hasPendingDocuments, setHasPendingDocuments] = useState(false)

  // Carregar dados ou gerar código automático
  useEffect(() => {
    if (!isOpen) return

    if (initialData) {
      setCode(initialData.code || '')
      setName(initialData.name || '')
      setAddress(initialData.address || '')
      setAddressNumber(initialData.address_number || '')
      setComplement(initialData.complement || '')
      setNeighborhood(initialData.neighborhood || '')
      setCity(initialData.city || '')
      setState(initialData.state || 'SP')
      setZipCode(initialData.zip_code || '')
      setMapsUrl(initialData.maps_url || '')
      setRegistryNumbers(initialData.registry_numbers || '')
      setTaxIdIptu(initialData.tax_id_iptu || '')
      setInternalId(initialData.internal_id || '')
      setStageId(initialData.stage_id || stages[0]?.id || '')
      setResponsibleName(initialData.responsible_name || user?.name || '')

      setTotalArea(initialData.total_area ? String(initialData.total_area) : '')
      setUsableArea(initialData.usable_area ? String(initialData.usable_area) : '')
      setLotsCount(initialData.lots_count ? String(initialData.lots_count) : '')
      setTerrainShape(initialData.terrain_shape || '')
      setTopography(initialData.topography || '')
      setDocStatus(initialData.documentation_status || '')
      setAreaFeatures(initialData.area_features || '')

      setTotalPrice(initialData.total_price ? String(initialData.total_price) : '')
      setRegionalSqmPrice(
        initialData.regional_sqm_price ? String(initialData.regional_sqm_price) : '',
      )
      setRegionalPriceSource(initialData.regional_price_source || '')
      setPriceResearchDate(initialData.price_research_date || '')
      setManualEstimatedPrice(
        initialData.reference_price ? String(initialData.reference_price) : '',
      )
      setIsEstimatedPrice(Boolean(initialData.is_estimated_price))
      setFinancialNotes(initialData.financial_notes || '')

      setOwners(safeJsonParse<OwnerItem[]>(initialData.owners_data, []))
      setHasPartner(Boolean(initialData.has_partner))
      setPartners(safeJsonParse<PartnerItem[]>(initialData.partners_data, []))

      setZoning(initialData.zoning || '')
      setUrbanParameters(initialData.urban_parameters || '')
      setUtilizationCoeff(
        initialData.utilization_coefficient ? String(initialData.utilization_coefficient) : '',
      )
      setOccupancyRate(initialData.occupancy_rate ? String(initialData.occupancy_rate) : '')
      setPermeabilityRate(
        initialData.permeability_rate ? String(initialData.permeability_rate) : '',
      )
      setMaxHeight(initialData.max_height || '')
      setSetbacks(initialData.setbacks || '')
      setEstimatedPotential(initialData.estimated_building_potential || '')
      setEnvRestrictions(initialData.environmental_restrictions || '')
      setUrbanRestrictions(initialData.urban_restrictions || '')
      setNeedsPublicConsultation(Boolean(initialData.needs_public_consultation))
      setZoningUrl(initialData.zoning_consultation_url || '')
      setZoningDate(initialData.zoning_consultation_date || '')
      setZoningSource(initialData.zoning_source || '')
      setTechnicalNotes(initialData.technical_notes || '')

      setSelectedCategories(safeJsonParse<string[]>(initialData.product_categories, []))
      setSelectedTiers(safeJsonParse<string[]>(initialData.product_tiers, []))

      setGeneralNotes(initialData.general_notes || '')
      setNextAction(initialData.next_action || '')
      setReturnDate(initialData.return_date || '')
      setNextActionResponsible(initialData.next_action_responsible || '')
      setPendingIssues(initialData.pending_issues || '')
      setHasPendingDocuments(Boolean(initialData.has_pending_documents))
      setDuplicateWarning(null)
    } else {
      // Criação de novo terreno
      setName('')
      setAddress('')
      setAddressNumber('')
      setComplement('')
      setNeighborhood('')
      setCity('')
      setState('SP')
      setZipCode('')
      setMapsUrl('')
      setRegistryNumbers('')
      setTaxIdIptu('')
      setInternalId('')
      setStageId(defaultStageId || stages[0]?.id || '')
      setResponsibleName(user?.name || 'Ricardo Martins')

      setTotalArea('')
      setUsableArea('')
      setLotsCount('')
      setTerrainShape('')
      setTopography('')
      setDocStatus('')
      setAreaFeatures('')

      setTotalPrice('')
      setRegionalSqmPrice('')
      setRegionalPriceSource('')
      setPriceResearchDate('')
      setManualEstimatedPrice('')
      setIsEstimatedPrice(false)
      setFinancialNotes('')

      setOwners([])
      setHasPartner(false)
      setPartners([])

      setZoning('')
      setUrbanParameters('')
      setUtilizationCoeff('')
      setOccupancyRate('')
      setPermeabilityRate('')
      setMaxHeight('')
      setSetbacks('')
      setEstimatedPotential('')
      setEnvRestrictions('')
      setUrbanRestrictions('')
      setNeedsPublicConsultation(false)
      setZoningUrl('')
      setZoningDate('')
      setZoningSource('')
      setTechnicalNotes('')

      setSelectedCategories([])
      setSelectedTiers([])

      setGeneralNotes('')
      setNextAction('')
      setReturnDate('')
      setNextActionResponsible(user?.name || '')
      setPendingIssues('')
      setHasPendingDocuments(false)
      setDuplicateWarning(null)

      // Gerar código único automático
      landsService.generateNextCode().then((nextCode) => {
        setCode(nextCode)
      })
    }

    // Pré-preenchimento a partir da geometria desenhada no mapa (Fase 1 — Mapa de Terrenos):
    // a área medida entra como "Área Delimitada (mapa)" nas Características; a área
    // oficial da matrícula (total_area) NUNCA é sobrescrita pelo desenho.
    if (isOpen && mapGeometry && !initialData) {
      const geomArea = mapGeometry.measurement?.area_sqm ?? 0
      if (geomArea > 0) {
        setAreaFeatures(
          (prev) => `Área Delimitada (mapa): ${formatM2(geomArea)}${prev ? ` | ${prev}` : ''}`,
        )
      }
      setOrigin('Mapa')
      if (mapGeometry.center) {
        setMapLat(String(mapGeometry.center[0]))
        setMapLng(String(mapGeometry.center[1]))
      }
      onMapGeometryConsumed?.()
    }
  }, [isOpen, initialData, defaultStageId, stages, user, mapGeometry, onMapGeometryConsumed])

  // Cálculos Automáticos Financeiros
  const numTotalArea = parseFloat(totalArea) || 0
  const numTotalPrice = parseFloat(totalPrice) || 0
  const numRegionalSqmPrice = parseFloat(regionalSqmPrice) || 0

  const calculatedSqmPrice = calculateSqmPrice(numTotalPrice, numTotalArea)
  const calculatedRefPrice = calculateReferencePrice(numRegionalSqmPrice, numTotalArea)

  // Validação de Duplicidade ao digitar
  const handleCheckDuplicate = async () => {
    if (!code && !name && !registryNumbers) return
    const dup = await landsService.checkDuplicate(code, name, registryNumbers, initialData?.id)
    if (dup.isDuplicate) {
      setDuplicateWarning(dup.reason || 'Registro em duplicidade encontrado.')
    } else {
      setDuplicateWarning(null)
    }
  }

  // Submissão do Formulário
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!code.trim()) {
      toast({
        variant: 'destructive',
        title: 'Código obrigatório',
        description: 'Informe o código do terreno.',
      })
      setActiveTab('identification')
      return
    }
    if (!name.trim()) {
      toast({
        variant: 'destructive',
        title: 'Nome obrigatório',
        description: 'Informe o nome/identificação do terreno.',
      })
      setActiveTab('identification')
      return
    }
    if (!city.trim() || !state.trim()) {
      toast({
        variant: 'destructive',
        title: 'Localização incompleta',
        description: 'Cidade e UF são obrigatórios.',
      })
      setActiveTab('identification')
      return
    }

    setLoading(true)
    try {
      // Checar duplicidade antes de salvar
      const dup = await landsService.checkDuplicate(code, name, registryNumbers, initialData?.id)
      if (dup.isDuplicate) {
        setDuplicateWarning(dup.reason || 'Duplicidade detectada.')
        toast({
          variant: 'destructive',
          title: 'Cadastro Duplicado',
          description: dup.reason,
        })
        setLoading(false)
        setActiveTab('identification')
        return
      }

      // Preparar campos derivados
      const mainOwner = owners.length > 0 ? owners[0].name : ''
      const mainPartner = hasPartner && partners.length > 0 ? partners[0].partner_name : ''

      const displayParts: string[] = []
      if (selectedCategories.length > 0) displayParts.push(selectedCategories.join(', '))
      if (selectedTiers.length > 0) displayParts.push(selectedTiers.join(', '))
      const productFaixaDisplay = displayParts.join(' / ')

      const payload: Partial<Land> = {
        code: code.trim(),
        name: name.trim(),
        address: address.trim(),
        address_number: addressNumber.trim(),
        complement: complement.trim(),
        neighborhood: neighborhood.trim(),
        city: city.trim(),
        state: state.trim().toUpperCase(),
        zip_code: zipCode.trim(),
        maps_url: mapsUrl.trim(),
        registry_numbers: registryNumbers.trim(),
        tax_id_iptu: taxIdIptu.trim(),
        internal_id: internalId.trim(),
        stage_id: stageId || stages[0]?.id,
        responsible_name: responsibleName.trim(),

        total_area: numTotalArea || undefined,
        usable_area: parseFloat(usableArea) || undefined,
        lots_count: parseInt(lotsCount, 10) || undefined,
        terrain_shape: terrainShape.trim(),
        topography: topography.trim(),
        documentation_status: docStatus.trim(),
        area_features: areaFeatures.trim(),
        cadastro_origem: origin.trim(),
        map_lat: parseFloat(mapLat) || undefined,
        map_lng: parseFloat(mapLng) || undefined,

        total_price: numTotalPrice || undefined,
        sqm_price: calculatedSqmPrice || undefined,
        regional_sqm_price: numRegionalSqmPrice || undefined,
        regional_price_source: regionalPriceSource.trim(),
        price_research_date: priceResearchDate.trim(),
        reference_price: manualEstimatedPrice
          ? parseFloat(manualEstimatedPrice)
          : calculatedRefPrice,
        is_estimated_price: isEstimatedPrice,
        financial_notes: financialNotes.trim(),

        owners_data: JSON.stringify(owners),
        main_owner_name: mainOwner,

        has_partner: hasPartner,
        partners_data: JSON.stringify(hasPartner ? partners : []),
        main_partner_name: mainPartner,

        zoning: zoning.trim(),
        urban_parameters: urbanParameters.trim(),
        utilization_coefficient: parseFloat(utilizationCoeff) || undefined,
        occupancy_rate: parseFloat(occupancyRate) || undefined,
        permeability_rate: parseFloat(permeabilityRate) || undefined,
        max_height: maxHeight.trim(),
        setbacks: setbacks.trim(),
        estimated_building_potential: estimatedPotential.trim(),
        environmental_restrictions: envRestrictions.trim(),
        urban_restrictions: urbanRestrictions.trim(),
        needs_public_consultation: needsPublicConsultation,
        zoning_consultation_url: zoningUrl.trim(),
        zoning_consultation_date: zoningDate.trim(),
        zoning_source: zoningSource.trim(),
        technical_notes: technicalNotes.trim(),

        product_categories: JSON.stringify(selectedCategories),
        product_tiers: JSON.stringify(selectedTiers),
        product_faixa_display: productFaixaDisplay,

        general_notes: generalNotes.trim(),
        next_action: nextAction.trim(),
        return_date: returnDate.trim(),
        next_action_responsible: nextActionResponsible.trim(),
        pending_issues: pendingIssues.trim(),
        has_pending_documents: hasPendingDocuments,
      }

      if (initialData?.id) {
        await landsService.update(
          initialData.id,
          payload,
          user?.name || 'Ricardo Martins',
          'Edição completa das informações do terreno',
        )
        toast({
          title: 'Terreno atualizado',
          description: `As alterações em "${payload.name}" foram salvas.`,
        })
      } else {
        await landsService.create(payload, user?.name || 'Ricardo Martins')
        toast({
          title: 'Terreno cadastrado com sucesso',
          description: `O terreno ${payload.code} foi inserido no sistema.`,
        })
      }

      await onSaved()
      onClose()
    } catch (err: any) {
      console.error(err)
      toast({
        variant: 'destructive',
        title: 'Erro ao salvar terreno',
        description: err.message || 'Ocorreu um erro ao persistir as informações.',
      })
    } finally {
      setLoading(false)
    }
  }

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    )
  }

  const toggleTier = (tier: string) => {
    setSelectedTiers((prev) =>
      prev.includes(tier) ? prev.filter((t) => t !== tier) : [...prev, tier],
    )
  }

  const addCustomCategory = () => {
    if (customCategoryInput.trim() && !selectedCategories.includes(customCategoryInput.trim())) {
      setSelectedCategories([...selectedCategories, customCategoryInput.trim()])
      setCustomCategoryInput('')
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col p-0 overflow-hidden bg-white">
        <DialogHeader className="p-4 sm:p-6 pb-2 border-b border-slate-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-slate-900">
                  {initialData ? `Editar Terreno ${initialData.code}` : 'Novo Cadastro de Terreno'}
                </DialogTitle>
                <p className="text-xs text-slate-500">
                  Preencha as seções técnicas, urbanísticas, financeiras e societárias.
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs font-mono font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200">
                {code || 'TRN-____'}
              </span>
            </div>
          </div>

          {duplicateWarning && (
            <div className="mt-2 p-2.5 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-2 text-xs text-amber-800">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{duplicateWarning}</span>
            </div>
          )}
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="flex-1 flex flex-col overflow-hidden"
          >
            {/* Abas horizontais com ícones: barra de altura fixa, sem wrap; em telas estreitas rola de lado dentro dela mesma */}
            <div className="shrink-0 w-full overflow-x-auto scrollbar-thin-discreet px-4 border-b border-slate-200 bg-slate-50/50">
              <TabsList className="bg-transparent h-11 p-0 gap-1 justify-start w-max flex-nowrap">
                <TabsTrigger
                  value="identification"
                  className="shrink-0 whitespace-nowrap data-[state=active]:bg-white data-[state=active]:shadow-2xs text-xs font-medium gap-1.5 h-9"
                >
                  <MapPin className="w-3.5 h-3.5" /> A. Localização
                </TabsTrigger>
                <TabsTrigger
                  value="area"
                  className="shrink-0 whitespace-nowrap data-[state=active]:bg-white data-[state=active]:shadow-2xs text-xs font-medium gap-1.5 h-9"
                >
                  <Building2 className="w-3.5 h-3.5" /> B. Área
                </TabsTrigger>
                <TabsTrigger
                  value="financial"
                  className="shrink-0 whitespace-nowrap data-[state=active]:bg-white data-[state=active]:shadow-2xs text-xs font-medium gap-1.5 h-9"
                >
                  <DollarSign className="w-3.5 h-3.5" /> C. Financeiro
                </TabsTrigger>
                <TabsTrigger
                  value="owners"
                  className="shrink-0 whitespace-nowrap data-[state=active]:bg-white data-[state=active]:shadow-2xs text-xs font-medium gap-1.5 h-9"
                >
                  <Users className="w-3.5 h-3.5" /> D. Proprietários ({owners.length})
                </TabsTrigger>
                <TabsTrigger
                  value="partners"
                  className="shrink-0 whitespace-nowrap data-[state=active]:bg-white data-[state=active]:shadow-2xs text-xs font-medium gap-1.5 h-9"
                >
                  <Handshake className="w-3.5 h-3.5" /> E. Parceiros
                </TabsTrigger>
                <TabsTrigger
                  value="zoning"
                  className="shrink-0 whitespace-nowrap data-[state=active]:bg-white data-[state=active]:shadow-2xs text-xs font-medium gap-1.5 h-9"
                >
                  <Compass className="w-3.5 h-3.5" /> F. Zoneamento
                </TabsTrigger>
                <TabsTrigger
                  value="products"
                  className="shrink-0 whitespace-nowrap data-[state=active]:bg-white data-[state=active]:shadow-2xs text-xs font-medium gap-1.5 h-9"
                >
                  <Tag className="w-3.5 h-3.5" /> G. Produto/Faixa
                </TabsTrigger>
                <TabsTrigger
                  value="notes"
                  className="shrink-0 whitespace-nowrap data-[state=active]:bg-white data-[state=active]:shadow-2xs text-xs font-medium gap-1.5 h-9"
                >
                  <FileText className="w-3.5 h-3.5" /> H. Observações
                </TabsTrigger>
              </TabsList>
            </div>

            {/* Conteúdo das Abas com Rolagem */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              {/* ABA A: Identificação e Localização */}
              <TabsContent value="identification" className="mt-0 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-semibold">
                      Código Único Automático *
                    </Label>
                    <Input
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      onBlur={handleCheckDuplicate}
                      placeholder="TRN-0001"
                      className="h-8 text-xs font-mono font-bold bg-slate-50 border-slate-200"
                      required
                    />
                  </div>

                  <div className="space-y-1 md:col-span-2">
                    <Label className="text-xs text-slate-700 font-semibold">
                      Nome / Identificação do Terreno *
                    </Label>
                    <Input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      onBlur={handleCheckDuplicate}
                      placeholder="Ex: Gleba Jardim das Flores - Expansão Urbana"
                      className="h-8 text-xs bg-white border-slate-200"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-semibold">
                      Etapa Inicial do Kanban
                    </Label>
                    <Select value={stageId} onValueChange={setStageId}>
                      <SelectTrigger className="h-8 text-xs bg-white border-slate-200">
                        <SelectValue placeholder="Selecione a etapa" />
                      </SelectTrigger>
                      <SelectContent>
                        {stages.map((st) => (
                          <SelectItem key={st.id} value={st.id}>
                            {st.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">
                      Responsável Interno
                    </Label>
                    <Input
                      value={responsibleName}
                      onChange={(e) => setResponsibleName(e.target.value)}
                      placeholder="Nome do gestor ou corretor interno"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">
                      Cadastro Interno (se houver)
                    </Label>
                    <Input
                      value={internalId}
                      onChange={(e) => setInternalId(e.target.value)}
                      placeholder="Ex: CAMP-09"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1 md:col-span-2">
                    <Label className="text-xs text-slate-700 font-medium">Endereço Completo</Label>
                    <Input
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Av. Principal, Rodovia ou Estrada Municipal"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">Número</Label>
                    <Input
                      value={addressNumber}
                      onChange={(e) => setAddressNumber(e.target.value)}
                      placeholder="s/n ou número"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">Complemento</Label>
                    <Input
                      value={complement}
                      onChange={(e) => setComplement(e.target.value)}
                      placeholder="Km, Gleba, Lote..."
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">Bairro</Label>
                    <Input
                      value={neighborhood}
                      onChange={(e) => setNeighborhood(e.target.value)}
                      placeholder="Bairro ou distrito"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-semibold">Cidade *</Label>
                    <MunicipalityAutocomplete
                      value={city}
                      uf={state}
                      onInputChange={(v) => setCity(v)}
                      onSelect={(name, pickedUf) => {
                        setCity(name)
                        setState(pickedUf)
                      }}
                      placeholder="Ex: Campinas"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-semibold">Estado (UF) *</Label>
                    <Input
                      value={state}
                      maxLength={2}
                      onChange={(e) => setState(e.target.value.toUpperCase())}
                      placeholder="SP"
                      className="h-8 text-xs uppercase bg-white border-slate-200"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">CEP</Label>
                    <Input
                      value={zipCode}
                      onChange={(e) => setZipCode(e.target.value)}
                      placeholder="00000-000"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1 md:col-span-3">
                    <Label className="text-xs text-slate-700 font-medium">
                      Link do Google Maps ou Coordenadas
                    </Label>
                    <Input
                      value={mapsUrl}
                      onChange={(e) => setMapsUrl(e.target.value)}
                      placeholder="https://maps.google.com/?q=..."
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1 md:col-span-2">
                    <Label className="text-xs text-slate-700 font-medium">
                      Matrícula(s) do Imóvel (apoia múltiplas)
                    </Label>
                    <Input
                      value={registryNumbers}
                      onChange={(e) => setRegistryNumbers(e.target.value)}
                      onBlur={handleCheckDuplicate}
                      placeholder="Ex: 145.892, 145.893 (separar por vírgula)"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">
                      Inscrição Imobiliária / IPTU
                    </Label>
                    <Input
                      value={taxIdIptu}
                      onChange={(e) => setTaxIdIptu(e.target.value)}
                      placeholder="Ex: 98421-00"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>
                </div>
              </TabsContent>

              {/* ABA B: Informações da Área */}
              <TabsContent value="area" className="mt-0 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-semibold">
                      Área Total (m²) *
                    </Label>
                    <Input
                      type="number"
                      step="any"
                      value={totalArea}
                      onChange={(e) => setTotalArea(e.target.value)}
                      placeholder="Ex: 45000"
                      className="h-8 text-xs font-semibold bg-white border-slate-200"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">
                      Área Aproveitável (m²)
                    </Label>
                    <Input
                      type="number"
                      step="any"
                      value={usableArea}
                      onChange={(e) => setUsableArea(e.target.value)}
                      placeholder="Ex: 38000 (descontando APPs)"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">
                      Qtd. de Lotes / Matrículas
                    </Label>
                    <Input
                      type="number"
                      value={lotsCount}
                      onChange={(e) => setLotsCount(e.target.value)}
                      placeholder="Ex: 2"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">
                      Formato / Configuração
                    </Label>
                    <Input
                      value={terrainShape}
                      onChange={(e) => setTerrainShape(e.target.value)}
                      placeholder="Ex: Retangular, Esquina, Triangular"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">Topografia</Label>
                    <Input
                      value={topography}
                      onChange={(e) => setTopography(e.target.value)}
                      placeholder="Ex: Plano, Leve aclive, Declive acentuado"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">
                      Situação da Documentação
                    </Label>
                    <Input
                      value={docStatus}
                      onChange={(e) => setDocStatus(e.target.value)}
                      placeholder="Ex: Regularizada, Inventário em curso, Posse..."
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1 md:col-span-3">
                    <Label className="text-xs text-slate-700 font-medium">
                      Características e Particularidades
                    </Label>
                    <Textarea
                      rows={3}
                      value={areaFeatures}
                      onChange={(e) => setAreaFeatures(e.target.value)}
                      placeholder="Frente para rodovia, rede de água e esgoto, proximidade de polos industriais ou residenciais..."
                      className="text-xs bg-white border-slate-200 resize-none"
                    />
                  </div>
                </div>
              </TabsContent>

              {/* ABA C: Informações Financeiras com Cálculos Automáticos */}
              <TabsContent value="financial" className="mt-0 space-y-4">
                <div className="p-3 bg-blue-50/70 border border-blue-200/80 rounded-xl space-y-2">
                  <h4 className="text-xs font-bold text-blue-900 flex items-center gap-1.5">
                    <DollarSign className="w-3.5 h-3.5 text-blue-700" /> Cálculos Imobiliários
                    Automáticos
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="bg-white p-2.5 rounded-lg border border-blue-100">
                      <span className="text-slate-500 block text-[11px]">
                        Valor do m² Calculado:
                      </span>
                      <span className="font-bold text-slate-800 text-sm">
                        {calculatedSqmPrice
                          ? `R$ ${calculatedSqmPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}/m²`
                          : '— (informe Valor Total e Área)'}
                      </span>
                    </div>
                    <div className="bg-white p-2.5 rounded-lg border border-blue-100">
                      <span className="text-slate-500 block text-[11px]">
                        Valor de Referência (Preço Médio Região × Área):
                      </span>
                      <span className="font-bold text-slate-800 text-sm">
                        {calculatedRefPrice
                          ? `R$ ${calculatedRefPrice.toLocaleString('pt-BR')}`
                          : '— (informe Preço Regional e Área)'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-semibold">
                      Valor Total Pretendido (R$)
                    </Label>
                    <Input
                      type="number"
                      step="any"
                      value={totalPrice}
                      onChange={(e) => setTotalPrice(e.target.value)}
                      placeholder="Ex: 13500000"
                      className="h-8 text-xs font-semibold bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">
                      Preço Médio da Região (R$/m²)
                    </Label>
                    <Input
                      type="number"
                      step="any"
                      value={regionalSqmPrice}
                      onChange={(e) => setRegionalSqmPrice(e.target.value)}
                      placeholder="Ex: 320"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">
                      Fonte do Preço Médio
                    </Label>
                    <Input
                      value={regionalPriceSource}
                      onChange={(e) => setRegionalPriceSource(e.target.value)}
                      placeholder="Ex: Pesquisa Secovi, FipeZAP, Embraesp"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">
                      Data da Pesquisa de Preço
                    </Label>
                    <Input
                      value={priceResearchDate}
                      onChange={(e) => setPriceResearchDate(e.target.value)}
                      placeholder="dd/mm/aaaa"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">
                      Valor Estimado Manual (R$)
                    </Label>
                    <Input
                      type="number"
                      step="any"
                      value={manualEstimatedPrice}
                      onChange={(e) => setManualEstimatedPrice(e.target.value)}
                      placeholder="Sobrescrever estimativa se necessário"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-6">
                    <Switch
                      checked={isEstimatedPrice}
                      onCheckedChange={setIsEstimatedPrice}
                      id="is-estimated"
                    />
                    <Label htmlFor="is-estimated" className="text-xs text-slate-700 cursor-pointer">
                      Identificar valor como estimativa preliminar
                    </Label>
                  </div>

                  <div className="space-y-1 md:col-span-3">
                    <Label className="text-xs text-slate-700 font-medium">
                      Condições Comerciais e Observações Financeiras
                    </Label>
                    <Textarea
                      rows={3}
                      value={financialNotes}
                      onChange={(e) => setFinancialNotes(e.target.value)}
                      placeholder="Aceita permuta física ou financeira? Prazo de pagamento, aporte, carência..."
                      className="text-xs bg-white border-slate-200 resize-none"
                    />
                  </div>
                </div>
              </TabsContent>

              {/* ABA D: Proprietários */}
              <TabsContent value="owners" className="mt-0 space-y-4">
                <OwnersFormSection
                  owners={owners}
                  onChange={setOwners}
                  canViewCpf={canViewSensitiveDocs}
                />
              </TabsContent>

              {/* ABA E: Parceiros */}
              <TabsContent value="partners" className="mt-0 space-y-4">
                <PartnersFormSection
                  hasPartner={hasPartner}
                  onToggleHasPartner={setHasPartner}
                  partners={partners}
                  onChange={setPartners}
                />
              </TabsContent>

              {/* ABA F: Zoneamento e Potencial Construtivo */}
              <TabsContent value="zoning" className="mt-0 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">
                      Zoneamento Municipal
                    </Label>
                    <Input
                      value={zoning}
                      onChange={(e) => setZoning(e.target.value)}
                      placeholder="Ex: ZR-3, ZEU, ZM-2"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">
                      Coeficiente de Aproveitamento (C.A.)
                    </Label>
                    <Input
                      type="number"
                      step="any"
                      value={utilizationCoeff}
                      onChange={(e) => setUtilizationCoeff(e.target.value)}
                      placeholder="Ex: 2.0 ou 4.0"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">
                      Taxa de Ocupação (%)
                    </Label>
                    <Input
                      type="number"
                      step="any"
                      value={occupancyRate}
                      onChange={(e) => setOccupancyRate(e.target.value)}
                      placeholder="Ex: 60"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">
                      Taxa de Permeabilidade (%)
                    </Label>
                    <Input
                      type="number"
                      step="any"
                      value={permeabilityRate}
                      onChange={(e) => setPermeabilityRate(e.target.value)}
                      placeholder="Ex: 20"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">
                      Altura Máxima / Gabarito
                    </Label>
                    <Input
                      value={maxHeight}
                      onChange={(e) => setMaxHeight(e.target.value)}
                      placeholder="Ex: 18 pavimentos / Livre"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">
                      Recuos Obrigatórios
                    </Label>
                    <Input
                      value={setbacks}
                      onChange={(e) => setSetbacks(e.target.value)}
                      placeholder="Ex: Frente 5m, laterais 3m"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1 md:col-span-2">
                    <Label className="text-xs text-slate-700 font-medium">
                      Potencial Construtivo Estimado
                    </Label>
                    <Input
                      value={estimatedPotential}
                      onChange={(e) => setEstimatedPotential(e.target.value)}
                      placeholder="Ex: Aproximadamente 76.000m² privativos"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-5">
                    <Switch
                      checked={needsPublicConsultation}
                      onCheckedChange={setNeedsPublicConsultation}
                      id="needs-consult"
                    />
                    <Label
                      htmlFor="needs-consult"
                      className="text-xs text-slate-700 cursor-pointer"
                    >
                      Necessita consulta prévia aos órgãos públicos
                    </Label>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">Data da Consulta</Label>
                    <Input
                      value={zoningDate}
                      onChange={(e) => setZoningDate(e.target.value)}
                      placeholder="dd/mm/aaaa"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">
                      Fonte das Informações
                    </Label>
                    <Input
                      value={zoningSource}
                      onChange={(e) => setZoningSource(e.target.value)}
                      placeholder="Ex: Plano Diretor Lei 189/18"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">
                      Link da Consulta de Zoneamento
                    </Label>
                    <Input
                      value={zoningUrl}
                      onChange={(e) => setZoningUrl(e.target.value)}
                      placeholder="https://prefeitura.sp.gov.br/..."
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1 md:col-span-3">
                    <Label className="text-xs text-slate-700 font-medium">
                      Restrições Ambientais e Urbanísticas
                    </Label>
                    <Textarea
                      rows={2}
                      value={envRestrictions}
                      onChange={(e) => setEnvRestrictions(e.target.value)}
                      placeholder="APPs, vegetação nativa, nascentes, diretrizes viárias, tombamento..."
                      className="text-xs bg-white border-slate-200 resize-none"
                    />
                  </div>

                  <div className="space-y-1 md:col-span-3">
                    <Label className="text-xs text-slate-700 font-medium">
                      Observações Técnicas Urbanísticas
                    </Label>
                    <Textarea
                      rows={2}
                      value={technicalNotes}
                      onChange={(e) => setTechnicalNotes(e.target.value)}
                      placeholder="Anotações dos estudos técnicos preliminares..."
                      className="text-xs bg-white border-slate-200 resize-none"
                    />
                  </div>
                </div>
              </TabsContent>

              {/* ABA G: Produto / Faixa */}
              <TabsContent value="products" className="mt-0 space-y-4">
                <div className="space-y-3">
                  <div>
                    <Label className="text-xs text-slate-800 font-semibold block mb-1">
                      Categorias de Vocação do Imóvel (seleção múltipla)
                    </Label>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {productCategories.map((cat) => {
                        const isSelected = selectedCategories.includes(cat)
                        return (
                          <button
                            type="button"
                            key={cat}
                            onClick={() => toggleCategory(cat)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                              isSelected
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {cat}
                          </button>
                        )
                      })}
                    </div>

                    {/* Adicionar categoria personalizada */}
                    <div className="flex items-center gap-2 mt-3 max-w-sm">
                      <Input
                        placeholder="Outra vocação/categoria..."
                        value={customCategoryInput}
                        onChange={(e) => setCustomCategoryInput(e.target.value)}
                        className="h-8 text-xs bg-white border-slate-200"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={addCustomCategory}
                        className="h-8 text-xs"
                      >
                        Adicionar
                      </Button>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100">
                    <Label className="text-xs text-slate-800 font-semibold block mb-1">
                      Faixas de Padrão (seleção múltipla)
                    </Label>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {productTiers.map((tier) => {
                        const isSelected = selectedTiers.includes(tier)
                        return (
                          <button
                            type="button"
                            key={tier}
                            onClick={() => toggleTier(tier)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                              isSelected
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {tier}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* ABA H: Observações Gerais, Próximas Ações e Pendências */}
              <TabsContent value="notes" className="mt-0 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1 sm:col-span-2">
                    <Label className="text-xs text-slate-700 font-medium">
                      Observações Gerais (Texto Amplo)
                    </Label>
                    <Textarea
                      rows={3}
                      value={generalNotes}
                      onChange={(e) => setGeneralNotes(e.target.value)}
                      placeholder="Histórico da negociação, particularidades da família proprietária, estratégias..."
                      className="text-xs bg-white border-slate-200 resize-none"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <Label className="text-xs text-slate-700 font-medium">
                      Próxima Ação Planejada
                    </Label>
                    <Input
                      value={nextAction}
                      onChange={(e) => setNextAction(e.target.value)}
                      placeholder="Ex: Apresentar estudo de viabilidade ao comitê de novos negócios"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">Data de Retorno</Label>
                    <Input
                      value={returnDate}
                      onChange={(e) => setReturnDate(e.target.value)}
                      placeholder="dd/mm/aaaa"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-medium">
                      Responsável pela Próxima Ação
                    </Label>
                    <Input
                      value={nextActionResponsible}
                      onChange={(e) => setNextActionResponsible(e.target.value)}
                      placeholder="Nome do responsável interno"
                      className="h-8 text-xs bg-white border-slate-200"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <Label className="text-xs text-slate-700 font-medium">
                      Pendências do Terreno
                    </Label>
                    <Textarea
                      rows={2}
                      value={pendingIssues}
                      onChange={(e) => setPendingIssues(e.target.value)}
                      placeholder="Documentos pendentes no cartório, alvará, laudo ambiental..."
                      className="text-xs bg-white border-slate-200 resize-none"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-2 sm:col-span-2">
                    <Switch
                      checked={hasPendingDocuments}
                      onCheckedChange={setHasPendingDocuments}
                      id="has-pending"
                    />
                    <Label htmlFor="has-pending" className="text-xs text-slate-700 cursor-pointer">
                      Marcar este terreno com indicador visual de pendência documental
                    </Label>
                  </div>
                </div>
              </TabsContent>
            </div>
          </Tabs>

          <DialogFooter className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between sm:justify-between">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={loading}>
              Cancelar
            </Button>
            <Button
              type="submit"
              size="sm"
              className="bg-blue-600 hover:bg-blue-700 text-white min-w-[140px]"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  Salvando...
                </>
              ) : (
                'Salvar Terreno'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
