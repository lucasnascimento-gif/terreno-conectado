/* Kit de Visualização do Terreno — barrel: dados dos 5 passos + contagem. */

export { PRINT_INSTRUCTIONS, BASE_PROMPT, GENERAL_TIPS } from './promptsBase'
export { DIAGNOSIS_PROMPTS } from './promptsDiagnosis'
export { STEP3_GROUPS } from './promptsUrban'
export { ARQ_STREET_GROUPS } from './promptsStreet'
export { BOARD_PROMPT_GROUPS, BOARD_QUALITY_CHECKLIST, BOARD_EXPORT_TIPS } from './promptsBoard'
export {
  CHAT_TROUBLESHOOTING,
  BOARD_CHECKLIST,
  BOARD_ASSEMBLY_TIPS,
  /* aliases usados pelo LandVisualizationTab (passo 4) */
  CHAT_TROUBLESHOOTING as STEP4_TROUBLESHOOTING,
  BOARD_CHECKLIST as STEP4_CHECKLIST,
  ARQ_STREET_TROUBLESHOOTING,
  ARQ_STREET_CHECKLIST,
} from './troubleshooting'
export type { PromptSlot, PromptTemplate, TroubleshootingItem } from './promptsBase'
export type { PromptGroup } from './promptsUrban'
export { BIBLIOTECA_GROUPS } from './promptsBiblioteca'
export { EXTRAS_GUIA_GROUPS, URBAN_RENDER_GROUPS } from './promptsUrban'
export { buildLandContext, landSlotDefaults, promptSlotDefaults } from './context'
export type { LandContext, LandContextInput } from './context'
export { renderPromptText } from './render'
