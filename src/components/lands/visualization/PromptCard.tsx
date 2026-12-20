/* Kit de Visualização do Terreno — card de um prompt: slots editáveis
   ([colchetes] dos PDFs, pré-preenchidos com dados do terreno), legenda
   sugerida, texto final e botão copiar com feedback visual. */

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { renderPromptText } from '@/services/visualizationKit/render'
import type { PromptTemplate } from '@/services/visualizationKit/promptsBase'

interface PromptCardProps {
  prompt: PromptTemplate
  values: Record<string, string>
  onSlotChange: (label: string, value: string) => void
}

export function PromptCard({ prompt, values, onSlotChange }: PromptCardProps) {
  const [copied, setCopied] = useState(false)
  const finalText = renderPromptText(prompt, values)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(finalText)
    } catch {
      // fallback para contextos sem clipboard API (http)
      const ta = document.createElement('textarea')
      ta.value = finalText
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-[#1C1C1C]">{prompt.title}</p>
          <p className="text-[11px] text-[#6B675F] mt-0.5">
            <span className="font-semibold text-[#B4552D]">Use pra:</span> {prompt.useFor}
          </p>
          <p className="text-[11px] text-[#6B675F]">{prompt.inputLabel}</p>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className={cn(
            'shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
            copied ? 'bg-green-700 text-white' : 'bg-[#B4552D] text-white hover:bg-[#9A4624]',
          )}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copiado!' : 'Copiar prompt'}
        </button>
      </div>

      {(prompt.slots?.length || 0) > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {(prompt.slots || []).map((slot) => (
            <label key={slot.label} className="block">
              <span className="text-[10px] font-semibold text-[#8A857B] uppercase tracking-wide block mb-0.5">
                {slot.label}
              </span>
              <input
                value={values[slot.label] ?? ''}
                onChange={(e) => onSlotChange(slot.label, e.target.value)}
                placeholder={slot.placeholder}
                className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-[#E2DDD2] bg-[#F2EFE8]/60 text-[#1C1C1C] placeholder:text-[#B5AFA3] focus:outline-none focus:border-[#B4552D] focus:ring-1 focus:ring-[#B4552D]"
              />
            </label>
          ))}
        </div>
      )}

      <pre className="text-[11px] leading-relaxed text-[#1C1C1C] bg-[#F2EFE8] border border-[#E2DDD2] rounded-xl p-3 whitespace-pre-wrap font-sans select-text">
        {finalText}
      </pre>

      {prompt.legend && (
        <p className="text-[11px] text-[#6B675F]">
          <span className="font-semibold text-[#B4552D]">Legenda (você escreve fora da IA):</span>{' '}
          {prompt.legend}
        </p>
      )}
    </div>
  )
}
