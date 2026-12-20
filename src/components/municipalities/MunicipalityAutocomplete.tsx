import { useEffect, useRef, useState } from 'react'
import { Loader2, MapPin } from 'lucide-react'
import { autocompleteMunicipalities, hasMunicipalityData } from '@/services/municipalitiesService'
import type { MunicipalityRecord } from '@/services/municipalitiesService'
import { cn } from '@/lib/utils'

interface MunicipalityAutocompleteProps {
  /** Valor atual do campo cidade (nome). */
  value: string
  /** Valor atual do campo UF (sigla), opcional. */
  uf?: string
  /** Chamado ao escolher um município: grava nome e UF. */
  onSelect: (name: string, uf: string) => void
  /** Chamado a cada digitação (para o usuário continuar digitando livre). */
  onInputChange?: (value: string) => void
  placeholder?: string
  className?: string
  /** Classes extras do campo de texto (ex.: altura igual aos outros campos do formulário) */
  inputClassName?: string
  id?: string
}

/**
 * Campo de cidade com autocomplete de municípios a partir da base importada.
 * Com base vazia (hasMunicipalityData() falso) vira texto livre, sem quebrar o cadastro.
 */
export function MunicipalityAutocomplete({
  value,
  uf,
  onSelect,
  onInputChange,
  placeholder,
  className,
  inputClassName,
  id,
}: MunicipalityAutocompleteProps) {
  const [suggestions, setSuggestions] = useState<MunicipalityRecord[]>([])
  const [open, setOpen] = useState(false)
  const [highlighted, setHighlighted] = useState(0)
  const [loading, setLoading] = useState(false)
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const reqIdRef = useRef(0)

  // Detecta uma única vez se a base tem dados; se não tiver, texto livre
  useEffect(() => {
    let cancelled = false
    hasMunicipalityData()
      .then((ok) => {
        if (!cancelled) setEnabled(ok)
      })
      .catch(() => {
        if (!cancelled) setEnabled(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Fecha ao clicar fora
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  const fetchSuggestions = (term: string) => {
    const reqId = ++reqIdRef.current
    setLoading(true)
    autocompleteMunicipalities(term, uf, 8)
      .then((items) => {
        if (reqId !== reqIdRef.current) return
        setSuggestions(items)
        setOpen(items.length > 0)
        setHighlighted(0)
      })
      .catch(() => {
        if (reqId !== reqIdRef.current) return
        setSuggestions([])
        setOpen(false)
      })
      .finally(() => {
        if (reqId === reqIdRef.current) setLoading(false)
      })
  }

  const handleChange = (v: string) => {
    onInputChange?.(v)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    const term = v.trim()
    if (term.length < 2 || enabled === false) {
      setSuggestions([])
      setOpen(false)
      return
    }
    debounceRef.current = setTimeout(() => fetchSuggestions(term), 250)
  }

  const pick = (m: MunicipalityRecord) => {
    onSelect(m.name, m.uf)
    setSuggestions([])
    setOpen(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || suggestions.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlighted((h) => (h + 1) % suggestions.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlighted((h) => (h - 1 + suggestions.length) % suggestions.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      pick(suggestions[highlighted])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div ref={wrapRef} className={cn('relative', className)}>
      <input
        id={id}
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        onFocus={() => {
          if (value.trim().length >= 2 && suggestions.length > 0) setOpen(true)
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        className={cn(
          "h-8 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs shadow-2xs outline-none transition-colors placeholder:text-slate-400 focus-visible:border-slate-400 focus-visible:ring-1 focus-visible:ring-slate-300 disabled:cursor-not-allowed disabled:opacity-50",
          inputClassName,
        )}
      />
      {loading && (
        <Loader2 className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 animate-spin pointer-events-none" />
      )}
      {open && suggestions.length > 0 && (
        <div className="absolute z-50 left-0 right-0 mt-1 rounded-md border border-slate-200 bg-white shadow-lg max-h-56 overflow-y-auto py-1">
          {suggestions.map((m, i) => (
            <button
              key={m.id}
              type="button"
              onMouseDown={(e) => {
                // mousedown evita perder o foco antes de gravar a escolha
                e.preventDefault()
                pick(m)
              }}
              onMouseEnter={() => setHighlighted(i)}
              className={cn(
                'w-full flex items-center gap-2 px-2.5 py-1.5 text-left text-xs transition-colors',
                i === highlighted ? 'bg-blue-50 text-blue-800' : 'text-slate-700 hover:bg-slate-50',
              )}
            >
              <MapPin
                className={cn(
                  'w-3.5 h-3.5 shrink-0',
                  i === highlighted ? 'text-blue-600' : 'text-slate-400',
                )}
              />
              <span className="truncate font-medium">{m.name}</span>
              <span className="ml-auto shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                {m.uf}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
