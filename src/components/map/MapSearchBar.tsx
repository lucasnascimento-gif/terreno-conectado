// Barra de busca do mapa: CEP, endereço, bairro, cidade ou coordenadas.
// Prioriza resultados no Brasil e perto da região que está na tela.
// Tema claro Papel/Grafite/Terracota flutuante, coerente com o mapa.
import { useEffect, useRef, useState } from 'react'
import { Search, Loader2, MapPin, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { parseCoordinates, searchPlaces, type PlaceResult } from '@/services/geoService'

export interface MapSearchPick {
  lat: number
  lng: number
  label: string
  zoom: number
}

interface MapSearchBarProps {
  onResult: (pick: MapSearchPick) => void
  onClear?: () => void
  /** Região visível do mapa [oeste, sul, leste, norte] */
  getViewbox?: () => [number, number, number, number] | undefined
  /** Busca feita automaticamente ao abrir (ex.: endereço já digitado no cadastro) */
  initialQuery?: string
}

export function MapSearchBar({ onResult, onClear, getViewbox, initialQuery }: MapSearchBarProps) {
  const [query, setQuery] = useState(initialQuery ?? '')
  const [results, setResults] = useState<PlaceResult[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [showResults, setShowResults] = useState(false)
  const [error, setError] = useState('')

  const handleSearch = async () => {
    const q = query.trim()
    if (!q) return
    setError('')

    const coords = parseCoordinates(q)
    if (coords) {
      onResult({ ...coords, label: `${coords.lat}, ${coords.lng}`, zoom: 18 })
      setShowResults(false)
      return
    }

    setIsLoading(true)
    try {
      const found = await searchPlaces(q, { viewbox: getViewbox?.() })
      setResults(found)
      setShowResults(true)
      if (found.length === 0) {
        setError('Nada encontrado. Tente o CEP, "rua, cidade" ou as coordenadas.')
      } else if (found.length === 1) {
        handlePick(found[0])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha na busca de endereço.')
    } finally {
      setIsLoading(false)
    }
  }

  // Busca inicial (uma vez), com um pequeno atraso para o mapa terminar de abrir
  const didInitialSearch = useRef(false)
  useEffect(() => {
    if (didInitialSearch.current || !initialQuery?.trim()) return
    didInitialSearch.current = true
    const t = setTimeout(() => void handleSearch(), 400)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery])

  const handlePick = (r: PlaceResult) => {
    onResult({ lat: r.lat, lng: r.lon, label: r.label, zoom: r.zoom })
    setShowResults(false)
  }

  const handleClear = () => {
    setQuery('')
    setResults([])
    setShowResults(false)
    setError('')
    onClear?.()
  }

  return (
    <div className="absolute top-3 left-3 z-[1000] w-[calc(100%-1.5rem)] max-w-md map-search-wrap">
      <div className="flex gap-2 bg-brand-papel-light/95 backdrop-blur rounded-xl shadow-lg border border-brand-line p-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-brand-grafite-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleSearch()
              if (e.key === 'Escape') setShowResults(false)
            }}
            onFocus={() => results.length > 0 && setShowResults(true)}
            placeholder="CEP, endereço, bairro, cidade ou lat, lng…"
            className="h-9 text-sm pl-9 pr-8 bg-white border-brand-line text-brand-grafite placeholder:text-brand-grafite-muted/60 focus-visible:ring-brand-terracota"
          />
          {query && (
            <button
              type="button"
              onClick={handleClear}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full hover:bg-brand-papel flex items-center justify-center text-brand-grafite-muted"
              title="Limpar busca"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <button
          onClick={() => void handleSearch()}
          disabled={isLoading}
          className="h-9 px-3 rounded-lg bg-brand-terracota hover:bg-brand-terracota-hover text-white flex items-center justify-center transition-colors disabled:opacity-60 shadow-xs"
          title="Buscar"
        >
          {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
        </button>
      </div>

      {error && (
        <div className="mt-1 text-xs rounded-lg border border-red-300 bg-red-50 text-red-800 px-3 py-2 shadow-xs">
          {error}
        </div>
      )}

      {showResults && results.length > 1 && (
        <div className="mt-1 bg-brand-papel-light rounded-xl shadow-xl border border-brand-line max-h-72 overflow-y-auto">
          {results.map((r, i) => (
            <button
              key={`${r.lat},${r.lon},${i}`}
              onClick={() => handlePick(r)}
              className="w-full text-left px-3 py-2.5 hover:bg-brand-papel border-b border-brand-line last:border-0 flex items-start gap-2 transition-colors"
            >
              <MapPin className="w-4 h-4 text-brand-terracota mt-0.5 shrink-0" />
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-brand-grafite truncate">
                  {r.label}
                </span>
                {r.detail && (
                  <span className="block text-[11px] text-brand-grafite-muted leading-snug">
                    {r.detail}
                  </span>
                )}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
