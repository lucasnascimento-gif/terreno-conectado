// Tipos principais do sistema Terreno Conectado - Gestão de Terrenos

export type UserRole = 'admin' | 'gestor' | 'colaborador' | 'consulta' | 'parceiro'

export interface User {
  id: string
  email: string
  name: string
  role?: UserRole
  phone?: string
  avatar?: string
  partner_id?: string
  company?: string
  creci?: string
  is_master?: boolean
  is_active?: boolean
  created: string
  updated: string
}

export type PartnerActionPermission = 'view' | 'comment' | 'attach'

export interface PartnerContactItem {
  id: string
  name: string
  phone?: string
  email?: string
  role?: string // cargo opcional (ex: Diretor de Expansão, Novos Negócios, etc.)
}

export interface PartnerRecord {
  id: string
  name: string
  partner_type?: string
  contact_name?: string
  phone?: string
  whatsapp?: string
  email?: string
  contacts_data?: PartnerContactItem[] | string
  company?: string
  creci?: string
  notes?: string
  is_active?: boolean
  user_id?: string
  login_email?: string
  has_login?: boolean
  default_permission?: PartnerActionPermission
  allowed_stages?: string[] | string
  allowed_land_ids?: string[] | string
  land_permissions?: Record<string, PartnerActionPermission> | string
  // Perfil do Parceiro (listas gravadas como JSON na coleção partners)
  interest_areas?: string[] | string
  segments?: string[] | string
  products?: string[] | string
  operating_regions?: string[] | string
  created: string
  updated: string
}

export interface Stage {
  id: string
  name: string
  color: string
  order: number
  is_active: boolean
  created: string
  updated: string
}

export interface OwnerItem {
  id?: string
  name: string
  document_id?: string // CPF/CNPJ (restrito)
  phone?: string
  whatsapp?: string
  email?: string
  address?: string
  share_percent?: number // % de participação
  notes?: string
  preferences?: string
}

export interface PartnerItem {
  id?: string
  partner_name: string
  contact_name?: string
  phone?: string
  email?: string
  partner_type?: string // Co-incorporador, Corretor parceiro, Engenharia, etc.
  share_percent?: number // % individual não acumulativo como comissão
  commercial_terms?: string
  notes?: string
}

export interface Land {
  id: string
  code: string
  name: string
  address?: string
  address_number?: string
  complement?: string
  neighborhood?: string
  city: string
  state: string
  zip_code?: string
  maps_url?: string
  registry_numbers?: string
  tax_id_iptu?: string
  internal_id?: string

  // Etapa & status
  stage_id: string
  stage?: Stage
  is_archived?: boolean
  responsible_id?: string
  responsible_name?: string

  // Informações da área
  total_area?: number // m²
  usable_area?: number // m²
  lots_count?: number
  terrain_shape?: string
  topography?: string
  documentation_status?: string
  area_features?: string

  // Informações financeiras
  total_price?: number // R$
  sqm_price?: number // R$/m²
  regional_sqm_price?: number // R$/m²
  regional_price_source?: string
  price_research_date?: string
  reference_price?: number // R$
  is_estimated_price?: boolean
  financial_notes?: string

  // Proprietários
  owners_data?: OwnerItem[] | string
  main_owner_name?: string

  // Parceiros
  has_partner?: boolean
  partners_data?: PartnerItem[] | string
  main_partner_name?: string

  // Zoneamento e potencial construtivo
  zoning?: string
  urban_parameters?: string
  utilization_coefficient?: number
  occupancy_rate?: number
  permeability_rate?: number
  max_height?: string
  setbacks?: string
  estimated_building_potential?: string
  environmental_restrictions?: string
  urban_restrictions?: string
  needs_public_consultation?: boolean
  zoning_consultation_url?: string
  zoning_consultation_date?: string
  zoning_source?: string
  technical_notes?: string

  // Produto/Faixa
  product_categories?: string[] | string
  product_tiers?: string[] | string
  product_faixa_display?: string

  // Observações e Próximas Ações
  general_notes?: string
  next_action?: string
  return_date?: string
  next_action_responsible?: string
  pending_issues?: string
  has_pending_documents?: boolean

  // Mapa de Terrenos (Fase 1)
  cadastro_origem?: string
  map_lat?: number
  map_lng?: number
  geometry?: unknown // GeoJSON Geometry (objeto ou string JSON) — polígono do terreno

  created: string
  updated: string
}

export interface LandDocument {
  id: string
  land_id: string
  title: string
  category: string
  file?: string
  version?: number
  notes?: string
  is_pending?: boolean
  uploaded_by_id?: string
  uploaded_by_name?: string
  created: string
  updated: string
}

export interface LandHistory {
  id: string
  land_id: string
  action_type: string // creation, stage_change, update, document_add, meeting, proposal, note, archive
  description: string
  previous_stage?: string
  new_stage?: string
  user_id?: string
  user_name?: string
  details_json?: any
  created: string
  updated: string
}

export interface LandProposal {
  id: string
  land_id: string
  proponent_name: string
  proposal_type?: string // Proposta, Contraproposta
  amount: number
  date: string
  status: string // Em Análise, Aceita, Recusada, Contraproposta Enviada
  terms_and_conditions?: string
  notes?: string
  created_by_name?: string
  created: string
  updated: string
}

export interface LandTask {
  id: string
  land_id?: string
  land_code_name?: string
  title: string
  description?: string
  due_date?: string
  due_time?: string
  task_type?: string // reunião, visita, retorno, pendência_documental, análise, outros
  priority?: string // alta, média, baixa
  is_completed?: boolean
  assigned_to_name?: string
  created: string
  updated: string
}

export interface ProductOptionsSetting {
  categories: string[]
  tiers: string[]
}

export interface EmailSendRecord {
  id: string
  land_id: string
  land_code: string
  land_name: string
  recipients: string[]
  cc?: string[]
  bcc?: string[]
  recipient_name?: string
  subject: string
  message_notes?: string
  sent_by_id?: string
  sent_by_name: string
  sent_by_email?: string
  attached_docs?: Array<{
    id: string
    title: string
    category: string
    fileName: string
    url?: string
    sizeBytes?: number
  }>
  attachments_count?: number
  attachments_size_bytes?: number
  status: 'enviado' | 'falha' | 'pendente'
  provider_message_id?: string
  error_message?: string
  created: string
  updated: string
}

export interface SendLandEmailPayload {
  landId: string
  /** ids dos parceiros selecionados (origem obrigatória dos destinatários) */
  partnerIds?: string[]
  recipients: string[]
  cc?: string[]
  bcc?: string[]
  recipientName?: string
  subject?: string
  complementaryMessage?: string
  selectedDocIds: string[]
  customSignature?: string
  maxAttachmentsMb?: number
}
