/* Kit de Visualização do Terreno — aba "Visualização" da ficha do terreno.
   5 passos: Base (print + Mapa Base), Diagnóstico (9 mapas), Rua/Volumetria
   (urbanos + extras + Arq Street + biblioteca), Correções (frases prontas +
   checklist) e Prancha e Apresentação (prompts de apoio + exportação). */

import { useMemo, useState } from 'react'
import { Image as ImageIcon, Map, Building2, Wrench, Presentation } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Land } from '@/types/crm'
import {
  PRINT_INSTRUCTIONS,
  BASE_PROMPT,
  DIAGNOSIS_PROMPTS,
  STEP3_GROUPS,
  ARQ_STREET_GROUPS,
  BOARD_PROMPT_GROUPS,
  BOARD_QUALITY_CHECKLIST,
  BOARD_EXPORT_TIPS,
  CHAT_TROUBLESHOOTING as STEP4_TROUBLESHOOTING,
  BOARD_CHECKLIST as STEP4_CHECKLIST,
  ARQ_STREET_TROUBLESHOOTING,
  ARQ_STREET_CHECKLIST,
  BOARD_ASSEMBLY_TIPS,
  buildLandContext,
  landSlotDefaults,
  promptSlotDefaults,
} from '@/services/visualizationKit'
import { GENERAL_TIPS } from '@/services/visualizationKit/promptsBase'
import type { LandContext } from '@/services/visualizationKit/context'
import { PromptCard } from './PromptCard'
import { VisualizationLibrary } from './VisualizationLibrary'

interface LandVisualizationTabProps {
  land: Land
}

const STEPS = [
  { id: 'base', label: '1 · Base', icon: ImageIcon },
  { id: 'diagnostico', label: '2 · Diagnóstico', icon: Map },
  { id: 'rua', label: '3 · Rua/Volumetria', icon: Building2 },
  { id: 'correcoes', label: '4 · Correções', icon: Wrench },
  { id: 'prancha', label: '5 · Prancha e Apresentação', icon: Presentation },
] as const

type StepId = (typeof STEPS)[number]['id']

function groupPromptCount(groups: { prompts: unknown[] }[]): number {
  return groups.reduce((acc, g) => acc + g.prompts.length, 0)
}

function totalPromptCount(): number {
  return (
    1 + // Mapa Base
    DIAGNOSIS_PROMPTS.length +
    groupPromptCount(STEP3_GROUPS) +
    groupPromptCount(ARQ_STREET_GROUPS) +
    groupPromptCount(BOARD_PROMPT_GROUPS)
  )
}

/** Valores iniciais dos slots do Mapa Base a partir dos dados do terreno. */
function basePromptDefaults(ctx: LandContext): Record<string, string> {
  const defaults = landSlotDefaults(ctx)
  const base: Record<string, string> = {}
  for (const slot of BASE_PROMPT.slots || []) {
    base[slot.label] = defaults[slot.label] ?? ''
  }
  return base
}

export function LandVisualizationTab({ land }: LandVisualizationTabProps) {
  const [step, setStep] = useState<StepId>('base')

  const ctx = useMemo(
    () =>
      buildLandContext({
        address: land.address,
        address_number: land.address_number,
        complement: land.complement,
        neighborhood: land.neighborhood,
        city: land.city,
        state: land.state,
        total_area: land.total_area,
        usable_area: land.usable_area,
        zoning: land.zoning,
        environmental_restrictions: land.environmental_restrictions,
        urban_restrictions: land.urban_restrictions,
        map_lat: land.map_lat,
        map_lng: land.map_lng,
      }),
    [land],
  )

  // Valores de slots por prompt (pré-preenchidos; editáveis pelo usuário)
  const [valuesByPrompt, setValuesByPrompt] = useState<Record<string, Record<string, string>>>(
    () => {
      const initial: Record<string, Record<string, string>> = {
        [BASE_PROMPT.id]: basePromptDefaults(ctx),
      }
      for (const p of DIAGNOSIS_PROMPTS) {
        if (p.slots?.length) initial[p.id] = promptSlotDefaults(p)
      }
      for (const g of [...STEP3_GROUPS, ...ARQ_STREET_GROUPS, ...BOARD_PROMPT_GROUPS]) {
        for (const p of g.prompts) {
          if (p.slots?.length) initial[p.id] = promptSlotDefaults(p)
        }
      }
      return initial
    },
  )

  const handleSlotChange = (promptId: string, label: string, value: string) => {
    setValuesByPrompt((prev) => ({
      ...prev,
      [promptId]: { ...(prev[promptId] || {}), [label]: value },
    }))
  }

  const getValues = (promptId: string) => valuesByPrompt[promptId] || {}

  return (
    <div className="space-y-4">
      {/* Introdução */}
      <div className="rounded-xl border border-[#E2DDD2] bg-[#F2EFE8]/70 p-4">
        <p className="text-sm font-bold text-[#1C1C1C]">Kit de Visualização do Terreno</p>
        <p className="text-xs text-[#6B675F] mt-1 leading-relaxed">
          Biblioteca de {totalPromptCount()} prompts de imagem para ChatGPT/Gemini, pré-preenchidos
          com os dados deste terreno. A geração da imagem acontece fora do app: você envia o
          print/mapa pedido, cola o prompt e confere o traçado. Use uma conversa nova por imagem.
        </p>
        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5">
          {GENERAL_TIPS.slice(0, 4).map((tip) => (
            <p key={tip} className="text-[11px] text-[#6B675F] flex gap-1.5">
              <span className="text-[#B4552D] font-bold">·</span>
              {tip}
            </p>
          ))}
        </div>
      </div>

      {/* Navegação dos 5 passos */}
      <div className="flex flex-wrap gap-2">
        {STEPS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setStep(id)}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors',
              step === id
                ? 'bg-[#B4552D] text-white border-[#B4552D]'
                : 'bg-white text-[#1C1C1C] border-[#E2DDD2] hover:border-[#B4552D]',
            )}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* PASSO 1 · BASE */}
      {step === 'base' && (
        <div className="space-y-4">
          <section className="rounded-xl border border-[#E2DDD2] bg-white p-4">
            <p className="text-sm font-bold text-[#1C1C1C]">Como tirar o print bom</p>
            <ul className="mt-2 space-y-1.5">
              {PRINT_INSTRUCTIONS.map((line) => (
                <li key={line} className="text-xs text-[#6B675F] flex gap-2">
                  <span className="text-[#B4552D] font-bold">·</span>
                  {line}
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl border border-[#E2DDD2] bg-white p-4">
            <PromptCard
              prompt={BASE_PROMPT}
              values={getValues(BASE_PROMPT.id)}
              onSlotChange={(label, value) => handleSlotChange(BASE_PROMPT.id, label, value)}
            />
          </section>
        </div>
      )}

      {/* PASSO 2 · DIAGNÓSTICO */}
      {step === 'diagnostico' && (
        <div className="space-y-3">
          <p className="text-xs text-[#6B675F]">
            Os 9 mapas derivados do Mapa Base: daqui pra frente você sempre envia o Mapa Base (não o
            print) junto com o prompt do mapa. A legenda de cada mapa você escreve fora da IA
            (Canva/prancha).
          </p>
          {DIAGNOSIS_PROMPTS.map((p) => (
            <div key={p.id} className="rounded-xl border border-[#E2DDD2] bg-white p-4">
              <PromptCard
                prompt={p}
                values={getValues(p.id)}
                onSlotChange={(label, value) => handleSlotChange(p.id, label, value)}
              />
            </div>
          ))}
        </div>
      )}

      {/* PASSO 3 · RUA/VOLUMETRIA */}
      {step === 'rua' && (
        <VisualizationLibrary
          groups={[...STEP3_GROUPS, ...ARQ_STREET_GROUPS]}
          valuesByPrompt={valuesByPrompt}
          onSlotChange={handleSlotChange}
          getValues={(p) => valuesByPrompt[p.id] || {}}
        />
      )}

      {/* PASSO 4 · CORREÇÕES */}
      {step === 'correcoes' && (
        <div className="space-y-4">
          <section className="rounded-xl border border-[#E2DDD2] bg-white p-4">
            <p className="text-sm font-bold text-[#1C1C1C]">Frases prontas de correção</p>
            <p className="text-[11px] text-[#6B675F] mt-0.5">
              Quando algo sair errado, responda no chat com a frase correspondente e gere de novo.
            </p>
            <p className="text-[11px] font-semibold text-[#B4552D] mt-2">
              Arq Street — quando algo sai errado
            </p>
            <div className="mt-1 divide-y divide-[#F0EDE6]">
              {ARQ_STREET_TROUBLESHOOTING.map((item) => (
                <div
                  key={`arq-${item.problem}`}
                  className="py-2 grid grid-cols-1 sm:grid-cols-[minmax(0,180px)_1fr] gap-1"
                >
                  <span className="text-xs font-semibold text-[#1C1C1C]">{item.problem}</span>
                  <span className="text-xs text-[#6B675F]">{item.solution}</span>
                </div>
              ))}
            </div>
            <p className="text-[11px] font-semibold text-[#B4552D] mt-3">Mapas e renders urbanos</p>
            <div className="mt-1 divide-y divide-[#F0EDE6]">
              {STEP4_TROUBLESHOOTING.map((item) => (
                <div
                  key={item.problem}
                  className="py-2 grid grid-cols-1 sm:grid-cols-[minmax(0,180px)_1fr] gap-1"
                >
                  <span className="text-xs font-semibold text-[#1C1C1C]">{item.problem}</span>
                  <span className="text-xs text-[#6B675F]">{item.solution}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-[#E2DDD2] bg-white p-4">
            <p className="text-sm font-bold text-[#1C1C1C]">Checklist antes da prancha</p>
            <ul className="mt-2 space-y-1.5">
              {[...new Set([...STEP4_CHECKLIST, ...ARQ_STREET_CHECKLIST])].map((item) => (
                <li key={item} className="text-xs text-[#6B675F] flex gap-2">
                  <span className="text-[#B4552D] font-bold">✓</span>
                  {item}
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl border border-[#E2DDD2] bg-[#F2EFE8]/70 p-4">
            <p className="text-sm font-bold text-[#1C1C1C]">Montagem da prancha de diagnóstico</p>
            <ul className="mt-2 space-y-1.5">
              {BOARD_ASSEMBLY_TIPS.map((tip) => (
                <li key={tip} className="text-xs text-[#6B675F] flex gap-2">
                  <span className="text-[#B4552D] font-bold">·</span>
                  {tip}
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {/* PASSO 5 · PRANCHA E APRESENTAÇÃO */}
      {step === 'prancha' && (
        <div className="space-y-4">
          <VisualizationLibrary
            groups={BOARD_PROMPT_GROUPS}
            valuesByPrompt={valuesByPrompt}
            onSlotChange={handleSlotChange}
            getValues={(p) => valuesByPrompt[p.id] || {}}
          />

          <section className="rounded-xl border border-[#E2DDD2] bg-white p-4">
            <p className="text-sm font-bold text-[#1C1C1C]">Checklist de qualidade da prancha</p>
            <ul className="mt-2 space-y-1.5">
              {BOARD_QUALITY_CHECKLIST.map((item) => (
                <li key={item} className="text-xs text-[#6B675F] flex gap-2">
                  <span className="text-[#B4552D] font-bold">✓</span>
                  {item}
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl border border-[#E2DDD2] bg-[#F2EFE8]/70 p-4">
            <p className="text-sm font-bold text-[#1C1C1C]">Exportar e imprimir</p>
            <ul className="mt-2 space-y-1.5">
              {BOARD_EXPORT_TIPS.map((tip) => (
                <li key={tip} className="text-xs text-[#6B675F] flex gap-2">
                  <span className="text-[#B4552D] font-bold">·</span>
                  {tip}
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}
