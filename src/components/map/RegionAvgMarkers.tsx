// Marcos de média de R$/m² por Região no Mapa de Terrenos. Um marco distinto
// (anel terracota — diferente do pin de empreendimento), no centroide dos
// empreendimentos elegíveis da região; popup lista categoria × R$/m² médio.
import L from 'leaflet'
import { escapeHtml } from './geoHelpers'
import { getDevelopmentCategoryColor } from '@/lib/developmentCategoryColors'
import type { RegionAverageMarker } from '@/services/regionAveragesService'

export const REGION_AVG_MARKER_CLASS = 'region-avg-marker'

export function regionAvgIcon(marker: RegionAverageMarker, allCategoriesCount: number): L.DivIcon {
  // Todo o ícone tem pointer-events:none e apenas o alvo de clique é clicável:
  // um disco invisível (56px) cobrindo o círculo tracejado com folga — assim o
  // anel (visual de 40px) tem área de clique confortável. A bolha de nome de
  // região (e a bolha de R$/m² do pin, no MapView) é decorativa:
  // pointer-events:none para nunca roubar o clique do elemento por baixo.
  return L.divIcon({
    className: REGION_AVG_MARKER_CLASS,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -18],
    html: `
      <div style="position:relative; width:40px; height:40px; display:flex; align-items:center; justify-content:center; cursor:pointer; pointer-events:none;">
        <div style="position:absolute; left:-8px; top:-8px; width:56px; height:56px; border-radius:9999px; pointer-events:auto; cursor:pointer;"></div>
        <div style="width:40px; height:40px; border-radius:9999px; background:rgba(180,85,45,0.16); border:2.5px dashed #B4552D; box-shadow:0 0 0 4px rgba(180,85,45,0.10); display:flex; align-items:center; justify-content:center; pointer-events:none;"></div>
        <div style="position:absolute; width:20px; height:20px; border-radius:9999px; background:#B4552D; border:2px solid #FFFFFF; box-shadow:0 2px 6px rgba(28,28,28,0.25); display:flex; align-items:center; justify-content:center; color:#fff; font-size:10px; font-weight:800; font-family:sans-serif; pointer-events:none;">${allCategoriesCount}</div>
        <div style="position:absolute; bottom:calc(100% + 8px); left:50%; transform:translateX(-50%); white-space:nowrap; background:#FFFFFF; color:#B4552D; border:1.5px dashed #B4552D; border-radius:9999px; padding:2px 8px; font-size:10px; font-weight:800; font-family:monospace; box-shadow:0 2px 8px rgba(28,28,28,0.15); pointer-events:none;">${escapeHtml(
          marker.region,
        )}</div>
      </div>
    `,
  })
}

export function regionAvgPopupHtml(marker: RegionAverageMarker): string {
  const rows = marker.categories
    .map((c) => {
      const color = getDevelopmentCategoryColor(c.category)
      return `
        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:4px 6px; border-radius:6px; background:rgba(28,28,28,0.03);">
          <span style="display:flex; align-items:center; gap:6px; min-width:0;">
            <span style="width:10px; height:10px; border-radius:9999px; background:${color}; border:1.5px solid #FFFFFF; box-shadow:0 0 0 1px ${color}66; flex-shrink:0;"></span>
            <span style="font-size:11px; font-weight:600; color:#1C1C1C; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(c.category)}</span>
          </span>
          <span style="display:flex; align-items:baseline; gap:4px; flex-shrink:0;">
            <strong style="font-size:12px; color:#B4552D; font-family:monospace;">${c.avgSqm.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} R$/m²</strong>
            <span style="font-size:10px; color:#8C8C8C;">(${c.developmentsCount} emp.)</span>
          </span>
        </div>
      `
    })
    .join('')

  return `
    <div style="padding:12px 14px; min-width:240px; font-family:sans-serif; background:#FFFFFF; color:#1C1C1C; border-radius:12px; border:1px solid rgba(28,28,28,0.12); box-shadow:0 8px 24px rgba(28,28,28,0.12);">
      <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-bottom:6px;">
        <span style="font-family:monospace; font-size:10px; font-weight:700; color:#B4552D; background:rgba(180,85,45,0.1); padding:2px 6px; border-radius:4px; border:1px dashed rgba(180,85,45,0.5);">
          MÉDIA DA REGIÃO
        </span>
        <span style="font-size:10px; font-weight:600; color:#595959;">${marker.developmentsCount} empreendimento(s)</span>
      </div>
      <div style="font-weight:700; font-size:14px; color:#1C1C1C; line-height:1.3; margin-bottom:8px;">
        Região ${escapeHtml(marker.region)}
      </div>
      <div style="display:flex; flex-direction:column; gap:4px;">
        ${rows}
      </div>
    </div>
  `
}
