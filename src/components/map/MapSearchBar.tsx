// Barra de busca por endereço/cidade/coordenadas (geocodificação Nominatim).
// Tema claro Papel/Grafite/Terracota flutuante, coerente com o mapa.
import { useState } from 'react'
import { Search, Loader2, MapPin } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { geocodeAddress } from '@/services/geoService'

interface MapSearchBarProps {
  onResult: (lat: number, lng: number, label: string) => void
}

interface GeoResult {
  display_name: string
  lat: number
  lon: number
}

export function MapSearchBar({ onResult }: MapSearchBarProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<GeoResult[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [showResults, setShowResults] = useState(false)
  const [error, setError] = useState('')

  const handleSearch = async () => {
    const q = query.trim()
    if (!q) return

    // Coordenadas diretas: "lat, lng" ou "lat lng"
    const coordMatch = q.match(/^(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)$/)
    if (coordMatch) {
      const lat = parseFloat(coordMatch[1])
      const lng = parseFloat(coordMatch[2])
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        onResult(lat, lng, `${lat}, ${lng}`)
        setShowResults(false)
        return
      }
    }

    setIsLoading(true)
    setError('')
    try {
      const found = await geocodeAddress(q)
      setResults(found)
      setShowResults(true)
      if (found.length === 0) {
        setError('Nenhum resultado encontrado para esta busca.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha na busca de endereço.')
    } finally {
      setIsLoading(false)
    }
  }

  const handlePick = (r: GeoResult) => {
    onResult(r.lat, r.lon, r.display_name)
    setShowResults(false)
  }

  return (
    <div className="absolute top-3 left-3 z-[1000] w-[calc(100%-1.5rem)] max-w-md map-search-wrap">
      <div className="flex gap-2 bg-brand-papel-light/95 backdrop-blur rounded-xl shadow-lg border border-brand-line p-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-brand-grafite-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="Buscar endereço, cidade ou lat, lng…"
            className="h-9 text-sm pl-9 bg-white border-brand-line text-brand-grafite placeholder:text-brand-grafite-muted/60 focus-visible:ring-brand-terracota"
          />
        </div>
        <button
          onClick={handleSearch}
          disabled={isLoading}
          className="h-9 px-3 rounded-lg bg-brand-terracota hover:bg-brand-terracota-hover text-white flex items-center justify-center transition-colors disabled:opacity-60 shadow-xs"
          title="Buscar"
        >
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Search className="w-4 h-4" />
          )}
        </button>
      </div>

      {error && (
        <div className="mt-1 text-xs rounded-lg border border-red-300 bg-red-50 text-red-800 px-3 py-2 shadow-xs">
          {error}
        </div>
      )}

      {showResults && results.length > 0 && (
        <div className="mt-1 bg-brand-papel-light rounded-xl shadow-xl border border-brand-line max-h-64 overflow-y-auto">
          {results.map((r, i) => (
            <button
              key={i}
              onClick={() => handlePick(r)}
              className="w-full text-left px-3 py-2.5 hover:bg-brand-papel border-b border-brand-line last:border-0 flex items-start gap-2 transition-colors"
            >
              <MapPin className="w-4 h-4 text-brand-terracota mt-0.5 shrink-0" />
              <span className="text-xs text-brand-grafite leading-snug">{r.display_name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
