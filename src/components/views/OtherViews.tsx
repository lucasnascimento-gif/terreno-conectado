import type { Land } from '@/types/crm'
import { safeJsonParse } from '@/lib/formatters'
import { Card, CardContent, CardHeader, CardDescription } from '@/components/ui/card'
import { Users2, FileSpreadsheet, MapPin, Phone, Mail } from 'lucide-react'

export function OwnersView({
  lands,
  onSelectLand,
}: {
  lands: Land[]
  onSelectLand: (land: Land) => void
}) {
  // Consolidar proprietários cadastrados nos terrenos
  const ownersMap = new Map<string, { owner: any; lands: Land[] }>()

  lands.forEach((land) => {
    const list = safeJsonParse<any[]>(land.owners_data, [])
    list.forEach((o) => {
      const key = o.name?.trim().toLowerCase()
      if (key) {
        if (!ownersMap.has(key)) {
          ownersMap.set(key, { owner: o, lands: [land] })
        } else {
          ownersMap.get(key)!.lands.push(land)
        }
      }
    })
  })

  const uniqueOwners = Array.from(ownersMap.values())

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <Users2 className="w-5 h-5 text-blue-600" />
          Carteira de Proprietários e Terrenistas ({uniqueOwners.length})
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Consolidação de pessoas físicas, holdings e famílias terrenistas vinculadas aos imóveis.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {uniqueOwners.map(({ owner, lands: oLands }, idx) => (
          <Card key={idx} className="border-slate-200 shadow-2xs bg-white">
            <CardHeader className="p-4 pb-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 leading-tight">{owner.name}</span>
                <span className="text-[10px] font-semibold bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-100">
                  {oLands.length} {oLands.length === 1 ? 'área' : 'áreas'}
                </span>
              </div>
              {owner.document_id && (
                <CardDescription className="text-[11px] font-mono text-slate-400">
                  Doc: {owner.document_id}
                </CardDescription>
              )}
            </CardHeader>
            <CardContent className="p-4 pt-1 space-y-2 text-xs">
              <div className="space-y-1 text-slate-600 text-[11px]">
                {owner.phone && (
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-3 h-3 text-slate-400" /> {owner.phone}
                  </div>
                )}
                {owner.email && (
                  <div className="flex items-center gap-1.5">
                    <Mail className="w-3 h-3 text-slate-400" /> {owner.email}
                  </div>
                )}
                {owner.address && (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3 h-3 text-slate-400" /> {owner.address}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100">
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide block mb-1">
                  Terrenos Vinculados:
                </span>
                <div className="space-y-1">
                  {oLands.map((l) => (
                    <button
                      key={l.id}
                      onClick={() => onSelectLand(l)}
                      className="w-full text-left p-1.5 rounded bg-slate-50 hover:bg-blue-50 text-[11px] text-slate-700 hover:text-blue-700 font-medium truncate block transition-colors"
                    >
                      {l.code} • {l.name} ({l.city})
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

export function ReportsView({
  lands,
  onSelectLand,
}: {
  lands: Land[]
  onSelectLand: (land: Land) => void
}) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <FileSpreadsheet className="w-5 h-5 text-blue-600" />
          Relatórios & Auditoria da Carteira
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Resumos executivos para diretoria, comitê de novos negócios e construtores parceiros.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="border-slate-200 shadow-2xs bg-white p-4">
          <h3 className="font-bold text-sm text-slate-800 mb-2">Relatório Executivo de Landbank</h3>
          <p className="text-xs text-slate-500 mb-4">
            Resumo completo das áreas aptas para loteamento e incorporação vertical, com índices
            urbanísticos consolidados.
          </p>
          <div className="text-xs text-slate-700 space-y-1.5 p-3 bg-slate-50 rounded-lg border border-slate-200">
            <div>
              Total de áreas ativas: <strong>{lands.filter((l) => !l.is_archived).length}</strong>
            </div>
            <div>
              Áreas com documentação 100% regular:{' '}
              <strong>{lands.filter((l) => !l.has_pending_documents).length}</strong>
            </div>
            <div>
              Áreas com estudos preliminares:{' '}
              <strong>{lands.filter((l) => l.estimated_building_potential).length}</strong>
            </div>
          </div>
        </Card>

        <Card className="border-slate-200 shadow-2xs bg-white p-4">
          <h3 className="font-bold text-sm text-slate-800 mb-2">Auditoria de Prazos e Validade</h3>
          <p className="text-xs text-slate-500 mb-4">
            Acompanhamento de certidões, pesquisas de preço regional e datas de atualização no
            cadastro.
          </p>
          <div className="text-xs text-slate-700 space-y-1.5 p-3 bg-slate-50 rounded-lg border border-slate-200">
            <div>
              Terrenos atualizados nos últimos 30 dias: <strong>{lands.length}</strong>
            </div>
            <div>
              Imóveis com preço de referência regional calculado:{' '}
              <strong>{lands.filter((l) => l.reference_price).length}</strong>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
