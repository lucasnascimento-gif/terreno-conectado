import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Eraser, Loader2 } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import {
  cleanInvalidMunicipalities,
  findInvalidMunicipalities,
} from '@/services/municipalitiesService'

interface CleanInvalidMunicipalitiesButtonProps {
  onSuccess: () => void
}

/** Comando somente Admin: remove municípios cujo nome é puramente numérico (código IBGE lido por engano). */
export function CleanInvalidMunicipalitiesButton({
  onSuccess,
}: CleanInvalidMunicipalitiesButtonProps) {
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [checking, setChecking] = useState(false)
  const [running, setRunning] = useState(false)
  const [count, setCount] = useState(0)
  const [sample, setSample] = useState<string[]>([])

  const handleOpenClick = async () => {
    setChecking(true)
    try {
      const report = await findInvalidMunicipalities()
      setCount(report.count)
      setSample(report.items.slice(0, 10).map((i) => `${i.name}${i.uf ? ` (${i.uf})` : ''}`))
      setOpen(true)
    } catch (err) {
      console.error('Falha ao verificar registros inválidos:', err)
      toast({ variant: 'destructive', title: 'Erro ao verificar registros inválidos' })
    } finally {
      setChecking(false)
    }
  }

  const handleConfirm = async () => {
    setRunning(true)
    try {
      const result = await cleanInvalidMunicipalities()
      toast({
        title: 'Registros inválidos removidos',
        description: `${result.removed} município(s) removido(s).${result.errors ? ` Falhas: ${result.errors}.` : ''}`,
      })
      setOpen(false)
      onSuccess()
    } catch (err) {
      console.error('Falha ao limpar registros inválidos:', err)
      toast({ variant: 'destructive', title: 'Erro ao limpar registros inválidos' })
    } finally {
      setRunning(false)
    }
  }

  return (
    <>
      <Button
        variant="outline"
        onClick={handleOpenClick}
        disabled={checking}
        className="gap-2 border-brand-line text-[#1C1C1C] bg-brand-surface"
      >
        {checking ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Eraser className="w-4 h-4 text-brand-terracota" />
        )}
        Limpar registros inválidos
      </Button>

      <AlertDialog open={open} onOpenChange={(v) => !running && setOpen(v)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Limpar registros inválidos</AlertDialogTitle>
            <AlertDialogDescription>
              {count === 0
                ? 'Nenhum município com nome numérico foi encontrado. Nada será removido.'
                : `${count} município(s) com nome puramente numérico (código IBGE no lugar do nome) serão removidos. Municípios com nome válido não são alterados.`}
              {sample.length > 0 && (
                <span className="block mt-2 text-xs text-slate-500">
                  Exemplos: {sample.join(', ')}
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={running}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={running || count === 0}
              onClick={(e) => {
                e.preventDefault()
                handleConfirm()
              }}
              className="bg-brand-terracota hover:bg-brand-terracota-hover text-white"
            >
              {running ? 'Removendo...' : `Remover ${count}`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
