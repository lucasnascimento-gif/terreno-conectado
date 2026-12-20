// Painéis flutuantes do mapa: medidas do desenho e diálogo de salvamento
import { useState } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatM2, formatHectares, formatMeters, type GeoMeasurement } from '@/lib/geoMeasure'
import type { Land } from '@/types/crm'
import { AREA_COLORS, DEFAULT_AREA_COLOR } from './basemaps'

interface MeasurePanelProps {
  measurement: GeoMeasurement
  canDraw: boolean
  hasSelection: boolean
  onClose: () => void
  onSave: () => void
  onDuplicate: () => void
  onNewLand: () => void
}

// Painel de medidas do último desenho (área, hectares, perímetro, segmentos, vértices)
export function MeasurePanel({
  measurement,
  canDraw,
  hasSelection,
  onClose,
  onSave,
  onDuplicate,
  onNewLand,
}: MeasurePanelProps) {
  return (
    <div className="absolute bottom-6 left-14 z-[500] bg-brand-papel-light/95 backdrop-blur rounded-xl shadow-lg border border-brand-line p-3 max-w-xs text-xs space-y-1 text-brand-grafite">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-brand-grafite">Medidas do desenho</span>
        <button onClick={onClose} className="text-brand-grafite-muted hover:text-brand-grafite">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      {measurement.area_sqm > 0 && (
        <>
          <div className="flex justify-between">
            <span className="text-brand-grafite-muted">Área</span>
            <span className="font-medium text-brand-grafite">{formatM2(measurement.area_sqm)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-brand-grafite-muted">Hectares</span>
            <span className="font-medium text-brand-grafite">
              {formatHectares(measurement.area_hectares)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-brand-grafite-muted">Perímetro</span>
            <span className="font-medium text-brand-grafite">
              {formatMeters(measurement.perimeter_m)}
            </span>
          </div>
        </>
      )}
      {measurement.line_length_m > 0 && (
        <div className="flex justify-between">
          <span className="text-brand-grafite-muted">Distância</span>
          <span className="font-medium text-brand-grafite">
            {formatMeters(measurement.line_length_m)}
          </span>
        </div>
      )}
      {measurement.segments.length > 0 && (
        <details className="pt-1">
          <summary className="cursor-pointer text-brand-grafite-muted">
            Segmentos ({measurement.segments.length})
          </summary>
          <div className="mt-1 space-y-0.5 max-h-32 overflow-y-auto">
            {measurement.segments.map((s) => (
              <div key={s.index} className="flex justify-between text-[10px]">
                <span className="text-brand-grafite-muted">
                  {s.index + 1}: {s.from[1].toFixed(6)}, {s.from[0].toFixed(6)}
                </span>
                <span className="text-brand-grafite">{formatMeters(s.distance_m)}</span>
              </div>
            ))}
          </div>
        </details>
      )}
      {measurement.vertices.length > 0 && (
        <details>
          <summary className="cursor-pointer text-brand-grafite-muted">
            Vértices ({measurement.vertices.length})
          </summary>
          <div className="mt-1 space-y-0.5 max-h-32 overflow-y-auto">
            {measurement.vertices.map((v) => (
              <div key={v.index} className="text-[10px] text-brand-grafite-muted font-mono">
                {v.index + 1}: {v.lat.toFixed(6)}, {v.lng.toFixed(6)}
              </div>
            ))}
          </div>
        </details>
      )}
      {canDraw && hasSelection && (
        <div className="flex gap-1.5 pt-2 border-t border-brand-line">
          <button
            onClick={onSave}
            className="flex-1 h-7 rounded-lg bg-brand-terracota text-white text-[11px] font-medium hover:bg-brand-terracota-hover transition-colors"
          >
            Salvar
          </button>
          <button
            onClick={onDuplicate}
            className="flex-1 h-7 rounded-lg border border-brand-line bg-white text-brand-grafite text-[11px] hover:bg-brand-papel transition-colors"
          >
            Duplicar
          </button>
          <button
            onClick={onNewLand}
            className="flex-1 h-7 rounded-lg border border-brand-terracota/30 bg-brand-terracota/10 text-brand-terracota text-[11px] hover:bg-brand-terracota/20 transition-colors font-medium"
          >
            Novo terreno
          </button>
        </div>
      )}
    </div>
  )
}

interface SaveFeatureDialogProps {
  open: boolean
  lands: Land[]
  saving: boolean
  /** Resumo da medida mostrado no topo (ex.: "1.234 m² · 150 m de perímetro") */
  summary?: string
  onClose: () => void
  onSave: (landId: string, label: string, extra: { color: string; description: string }) => void
}

// Diálogo para salvar o desenho como área delimitada de um terreno existente
export function SaveFeatureDialog({
  open,
  lands,
  saving,
  summary,
  onClose,
  onSave,
}: SaveFeatureDialogProps) {
  const [landId, setLandId] = useState('')
  const [label, setLabel] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState(DEFAULT_AREA_COLOR)

  const submit = () => {
    if (!landId) return
    onSave(landId, label.trim() || 'Área delimitada', {
      color,
      description: description.trim(),
    })
    setLandId('')
    setLabel('')
    setDescription('')
    setColor(DEFAULT_AREA_COLOR)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose()
      }}
    >
      <DialogContent
        // Encostada à direita do mapa: não cobre o painel lateral nem a área desenhada
        overlayClassName="z-[1300] bg-black/15"
        className="sm:max-w-sm sm:left-auto sm:right-4 sm:translate-x-0 sm:top-[calc(50%+28px)] sm:max-h-[calc(100vh-140px)] bg-brand-papel-light border-brand-line text-brand-grafite z-[1310] shadow-2xl"
      >
        <DialogHeader>
          <DialogTitle className="text-brand-grafite">Salvar área delimitada</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          {summary && (
            <div className="rounded-lg bg-white/70 border border-brand-line px-3 py-2 text-xs font-semibold text-brand-grafite">
              {summary}
            </div>
          )}
          <div className="space-y-1.5">
            <Label className="text-brand-grafite">Vincular ao terreno</Label>
            <Select value={landId} onValueChange={setLandId}>
              <SelectTrigger className="bg-white border-brand-line text-brand-grafite">
                <SelectValue placeholder="Selecione o terreno…" />
              </SelectTrigger>
              <SelectContent className="z-[1320] bg-brand-papel-light border-brand-line text-brand-grafite">
                {lands.map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    {l.code} — {l.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-brand-grafite">Nome da área</Label>
            <Input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Ex.: Área delimitada 1"
              className="bg-white border-brand-line text-brand-grafite"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-brand-grafite">Observação (opcional)</Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex.: perímetro conferido em visita"
              className="bg-white border-brand-line text-brand-grafite"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-brand-grafite">Cor da área no mapa</Label>
            <div className="flex flex-wrap gap-2">
              {AREA_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={
                    'w-7 h-7 rounded-full border-2 transition-transform ' +
                    (color === c
                      ? 'border-brand-grafite scale-110 shadow'
                      : 'border-brand-line hover:scale-105')
                  }
                  style={{ backgroundColor: c }}
                  title={c}
                  aria-label={`Cor ${c}`}
                />
              ))}
            </div>
          </div>
          <p className="text-xs text-brand-grafite-muted">
            A área oficial da matrícula não é alterada — o desenho fica registrado como área
            delimitada do terreno.
          </p>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
            className="border-brand-line text-brand-grafite hover:bg-brand-papel"
          >
            Cancelar
          </Button>
          <Button
            disabled={!landId || saving}
            onClick={submit}
            className="bg-brand-terracota hover:bg-brand-terracota-hover text-white"
          >
            {saving ? 'Salvando…' : 'Salvar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
