// Módulo de arraste do alfinete de empreendimento no MapView.
// Persistência da posição + tipo do estado de confirmação do arraste
// (a confirmação em si é o diálogo "Confirmar alteração" no MapView.tsx).
import type { Development } from '@/types/market'
import { developmentsService } from '@/services/developmentService'

// Persiste a nova posição no registro do empreendimento (vale para todos os
// usuários e sobrevive ao recarregamento). Empreendimentos sem posição válida
// (nulos ou 0,0) nem chegam a ter alfinete — fallback atual preservado.
export async function saveDevelopmentPosition(
  devId: string,
  lat: number,
  lng: number,
): Promise<Development> {
  return await developmentsService.update(devId, { lat, lng })
}

// Estado do diálogo de confirmação, aberto ao soltar o alfinete arrastado.
export interface DragConfirmState {
  devId: string
  devName: string
  origLat: number
  origLng: number
  lat: number
  lng: number
  saving: boolean
  error: string | null
}
