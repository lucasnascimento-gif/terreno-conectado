/* Kit de Visualização do Terreno — renderização do texto final de um prompt:
   substitui os slots {{label}} pelos valores editáveis (dados do terreno +
   ajustes do usuário). Slot vazio = removido do texto. */

import type { PromptTemplate } from './promptsBase'

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Substitui os slots {{slot}} do texto pelos valores atuais (vazio remove o slot). */
export function renderPromptText(prompt: PromptTemplate, values: Record<string, string>): string {
  let text = prompt.text
  for (const slot of prompt.slots || []) {
    const re = new RegExp(`\\{\\{\\s*${escapeRegExp(slot.label)}\\s*\\}\\}`, 'g')
    text = text.replace(re, (values[slot.label] || '').trim())
  }
  // Normaliza espaços duplos deixados por slots vazios no meio de frases.
  return text.replace(/ +/g, ' ')
}

/** Defaults de slots de um prompt: inicial > placeholder. */
export function promptSlotDefaults(prompt: PromptTemplate): Record<string, string> {
  const defaults: Record<string, string> = {}
  for (const slot of prompt.slots || []) {
    defaults[slot.label] = slot.initial ?? slot.placeholder ?? ''
  }
  return defaults
}
