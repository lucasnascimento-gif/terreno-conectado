// Configurações › "Importar do sistema antigo" (só administrador).
// Lê o .zip exportado do sistema antigo, mostra a prévia do que será criado e
// do que já existe, e importa tudo com um clique. Pode ser rodado de novo sem
// duplicar.
import { useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, DatabaseBackup, FileArchive, Loader2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  planLegacyImport,
  readLegacyPackage,
  runLegacyImport,
  type LegacyPackage,
  type LegacyPlan,
  type LegacyReport,
} from '@/services/legacyImportService'

const TABLE_LABELS: Record<string, string> = {
  stages: 'Etapas',
  lands: 'Terrenos',
  lands_exemplo: 'Terrenos de exemplo',
  land_documents: 'Anexos',
  land_history: 'Histórico',
  land_proposals: 'Propostas',
  land_tasks: 'Tarefas',
  email_sends: 'Envios de e-mail',
  partners: 'Parceiros',
  developments: 'Empreendimentos',
  development_sales_tables: 'Tabelas de vendas',
  development_typologies: 'Tipologias',
  development_typology_monthly: 'Tipologias mês a mês',
  municipalities: 'Municípios',
}

export function LegacyImportSection({ onImported }: { onImported?: () => void }) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [pkg, setPkg] = useState<LegacyPackage | null>(null)
  const [fileName, setFileName] = useState('')
  const [plan, setPlan] = useState<LegacyPlan | null>(null)
  const [includeExamples, setIncludeExamples] = useState(false)
  const [fixAuthor, setFixAuthor] = useState(true)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const [report, setReport] = useState<LegacyReport | null>(null)

  const analyze = async (p: LegacyPackage, withExamples: boolean) => {
    setBusy(true)
    setError('')
    try {
      setPlan(await planLegacyImport(p, { includeExamples: withExamples, fixAuthor }))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível analisar o arquivo.')
    } finally {
      setBusy(false)
    }
  }

  const pick = async (file: File | undefined) => {
    if (!file) return
    setFileName(file.name)
    setPlan(null)
    setReport(null)
    setError('')
    setBusy(true)
    try {
      const p = await readLegacyPackage(file)
      setPkg(p)
      await analyze(p, includeExamples)
    } catch (e) {
      setPkg(null)
      setError(e instanceof Error ? e.message : 'Arquivo inválido.')
      setBusy(false)
    }
  }

  const run = async () => {
    if (!pkg) return
    setBusy(true)
    setError('')
    try {
      const r = await runLegacyImport(pkg, { includeExamples, fixAuthor }, setProgress)
      setReport(r)
      setPlan(null)
      onImported?.()
    } catch (e) {
      setError(
        `${e instanceof Error ? e.message : 'A importação parou.'} O que já foi gravado fica; rode de novo que ela continua de onde parou, sem duplicar.`,
      )
    } finally {
      setBusy(false)
      setProgress('')
    }
  }

  const toCreate = plan ? plan.rows.reduce((s, r) => s + r.create, 0) : 0

  return (
    <Card className="border-slate-200 shadow-2xs bg-white">
      <CardHeader className="p-4 sm:p-5 pb-3">
        <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
          <DatabaseBackup className="w-4 h-4 text-blue-600" />
          Importar do sistema antigo
        </CardTitle>
        <p className="text-xs text-slate-500">
          Escolha o .zip exportado do sistema antigo. Antes de gravar, você vê o que será criado e
          o que já existe. Rodar de novo não duplica nada.
        </p>
      </CardHeader>
      <CardContent className="p-4 sm:p-5 pt-0 space-y-4">
        <input
          ref={inputRef}
          type="file"
          accept=".zip"
          className="hidden"
          onChange={(e) => {
            void pick(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="gap-2"
          >
            <FileArchive className="w-4 h-4" />
            {fileName ? 'Escolher outro arquivo' : 'Escolher o .zip exportado'}
          </Button>
          {fileName && <span className="text-xs text-slate-600">{fileName}</span>}
          {busy && (
            <span className="flex items-center gap-1.5 text-xs text-slate-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {progress || 'Analisando…'}
            </span>
          )}
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
        )}

        {plan && (
          <div className="space-y-3">
            <table className="w-full text-sm border border-slate-200 rounded-lg overflow-hidden">
              <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="text-left px-3 py-2 font-semibold">O que vem</th>
                  <th className="text-right px-3 py-2 font-semibold">No pacote</th>
                  <th className="text-right px-3 py-2 font-semibold">Será criado</th>
                  <th className="text-right px-3 py-2 font-semibold">Já existe</th>
                </tr>
              </thead>
              <tbody>
                {plan.rows.map((r) => (
                  <tr key={r.label} className="border-t border-slate-100">
                    <td className="px-3 py-1.5 text-slate-800">{r.label}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums text-slate-500">
                      {r.total.toLocaleString('pt-BR')}
                    </td>
                    <td className="px-3 py-1.5 text-right tabular-nums font-semibold text-emerald-700">
                      {r.create.toLocaleString('pt-BR')}
                    </td>
                    <td className="px-3 py-1.5 text-right tabular-nums text-slate-400">
                      {r.skip.toLocaleString('pt-BR')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {plan.exampleLands.length > 0 && (
              <label className="flex items-start gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={includeExamples}
                  disabled={busy}
                  onChange={(e) => {
                    setIncludeExamples(e.target.checked)
                    if (pkg) void analyze(pkg, e.target.checked)
                  }}
                />
                <span>
                  Incluir também os terrenos de exemplo (
                  {plan.exampleLands.map((l) => `${l.code} ${l.name}`).join('; ')})
                </span>
              </label>
            )}

            {plan.wrongAuthor.count > 0 && plan.wrongAuthor.realName && (
              <label className="flex items-start gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={fixAuthor}
                  disabled={busy}
                  onChange={(e) => setFixAuthor(e.target.checked)}
                />
                <span>
                  Corrigir o autor &quot;Ricardo Martins&quot; para{' '}
                  <strong>{plan.wrongAuthor.realName}</strong> em {plan.wrongAuthor.count} registros
                  (histórico, anexos, e-mails, propostas e responsável). O sistema antigo gravava esse
                  nome por padrão; o único usuário dele era {plan.wrongAuthor.realName}.
                </span>
              </label>
            )}

            {plan.codeConflicts.length > 0 && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Já existe outro terreno com o código{' '}
                {plan.codeConflicts.map((c) => c.code).join(', ')} no sistema. Esses terrenos
                serão importados com um código novo (aparece no resultado).
              </p>
            )}

            {plan.partnersWithLogin.length > 0 && (
              <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                {plan.partnersWithLogin.length} parceiros tinham login no sistema antigo. O
                cadastro e a carteira liberada vêm completos; as senhas não podem ser migradas, então
                o acesso deles precisa ser criado de novo em Parceiros › Acesso &amp; Login.
              </p>
            )}

            <Button
              type="button"
              disabled={busy || toCreate === 0}
              onClick={() => void run()}
              className="bg-brand-terracota hover:bg-brand-terracota-hover text-white gap-2"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <DatabaseBackup className="w-4 h-4" />}
              {toCreate === 0 ? 'Tudo já foi importado' : `Importar ${toCreate.toLocaleString('pt-BR')} registros`}
            </Button>
          </div>
        )}

        {report && (
          <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-3 text-xs text-emerald-900">
            <p className="flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="w-4 h-4" /> Importação concluída
            </p>
            <p>
              {Object.entries(report.created)
                .filter(([, n]) => n > 0)
                .map(([t, n]) => `${TABLE_LABELS[t] || t}: ${n.toLocaleString('pt-BR')}`)
                .join(' · ') || 'Nada novo para importar.'}
            </p>
            {report.renamedCodes.length > 0 && (
              <p>
                Códigos trocados:{' '}
                {report.renamedCodes.map((r) => `${r.name} (${r.from} → ${r.to})`).join('; ')}
              </p>
            )}
            {report.fileFailures.length > 0 && (
              <p className="text-red-700">Arquivos com problema: {report.fileFailures.join('; ')}</p>
            )}
            {report.partnersToRecreateLogin.length > 0 && (
              <p>
                Recriar o login de: {report.partnersToRecreateLogin.map((p) => `${p.name} (${p.email})`).join('; ')}
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
