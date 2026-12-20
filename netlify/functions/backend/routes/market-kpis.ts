// @ts-nocheck
// Rotas portadas de pocketbase/hooks/market-kpis.pb.js (mesma lógica, agora async sobre o Supabase).
import { PbRecord, env, sendMail } from '../compat'

const randomString = (n) => {
  const chars = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(n))
  return Array.from(bytes, (b) => chars[b % chars.length]).join('')
}

export function registerMarketKpis(route) {
  route('POST', '/backend/v1/market/kpis', async (e) => {
    // Defasagem: linha mensal mais recente mais antiga que 90 dias → tipologia
    // "defasada", excluída da consolidação por padrão (a UI manda includeStale).
    const STALE_DAYS = 90
    // Superusuário da plataforma (deploy/migrações): sempre liberado
    if (!e.hasSuperuserAuth()) {
      const auth = e.auth
      if (!auth || auth.getString('role') === '') {
        return e.json(401, { message: 'Não autorizado.' })
      }
      // Parceiro (role 'parceiro') não acessa inteligência de mercado
      if (auth.getString('role') === 'parceiro') {
        return e.json(403, { message: 'Acesso restrito à equipe interna.' })
      }
    }

    const body = e.requestInfo().body || {}
    const includeStale = body.include_stale === true
    const mesRef = String(body.mes_referencia || '').trim() // opcional: "YYYY-MM"

    // Normaliza "YYYY-MM" → primeiro dia do mês, para comparar com mes_referencia
    let monthIso = ''
    if (mesRef) {
      const m = mesRef.match(/^(\d{4})-(\d{1,2})$/)
      if (m) {
        monthIso = m[1] + '-' + ('0' + m[2]).slice(-2) + '-01 00:00:00.000Z'
      }
    }

    // ---------- Coleta de tipologias ----------
    // Modo 1: development_id único; Modo 2: todos os empreendimentos (batch para a listagem)
    let typFilter = 'is_archived = false'
    const typParams = {}
    const devId = String(body.development_id || '').trim()
    if (devId) {
      typFilter += ' && development_id = {:dev}'
      typParams.dev = devId
    }

    let typologies = []
    try {
      typologies = await e.app.findRecordsByFilter(
        'development_typologies',
        typFilter,
        'development_id,name',
        0,
        0,
        typParams,
      )
    } catch (_) {
      typologies = []
    }

    if (typologies.length === 0) {
      return e.json(200, { developments: {}, generated_at: new Date().toISOString() })
    }

    // Tipologias por empreendimento
    const typsByDev = {}
    const typById = {}
    for (const t of typologies) {
      const dId = t.getString('development_id')
      if (!typsByDev[dId]) typsByDev[dId] = []
      typsByDev[dId].push(t)
      typById[t.id] = t
    }

    // ---------- Coleta das linhas mensais ativas ----------
    // (índice idx_typology_monthly_typ cobre typology_id)
    const monthly = []
    const ids = Object.keys(typById)
    const CHUNK = 60
    for (let i = 0; i < ids.length; i += CHUNK) {
      const chunk = ids.slice(i, i + CHUNK)
      let f = 'is_archived = false && ('
      const params = {}
      for (let j = 0; j < chunk.length; j++) {
        if (j > 0) f += ' || '
        f += 'typology_id = {:t' + j + '}'
        params['t' + j] = chunk[j]
      }
      f += ')'
      if (monthIso) {
        f += ' && mes_referencia = {:mes}'
        params.mes = monthIso
      }
      let rows = []
      try {
        rows = await e.app.findRecordsByFilter(
          'development_typology_monthly',
          f,
          'mes_referencia',
          0,
          0,
          params,
        )
      } catch (_) {
        rows = []
      }
      for (const r of rows) monthly.push(r)
    }

    // ---------- Agrupa linhas por tipologia e acha a mais recente ----------
    const monthlyByTyp = {}
    const latestByTyp = {}
    for (const r of monthly) {
      const tId = r.getString('typology_id')
      if (!monthlyByTyp[tId]) monthlyByTyp[tId] = []
      monthlyByTyp[tId].push(r)
      const mes = r.getString('mes_referencia')
      if (!latestByTyp[tId] || mes > latestByTyp[tId]) latestByTyp[tId] = mes
    }

    // ---------- Calcula KPIs ----------
    const nowMs = new Date().getTime()
    const result = {}

    for (const dId in typsByDev) {
      const typs = typsByDev[dId]
      const typologiesOut = []
      let devStale = false
      let latestDevMes = ''

      // Acumuladores de empreendimento (consolidação por SOMA dos numeradores
      // e denominadores — nunca média de percentuais)
      let vgv = 0
      let hasVgv = false
      let sumTicketxEstoque = 0 // para ticket médio ponderado por estoque
      let sumEstoqueTicket = 0
      let sumValorArea = 0 // Σ (ticket_liquido) — para R$/m² ponderado por área
      let sumArea = 0 // Σ (area_base) — ponderação do R$/m²
      let vsoNum = 0 // Σ vendas
      let vsoDen = 0 // Σ (estoque + vendas)
      let sumAreaUnid = 0 // Σ (estoque × area_base) — área média ponderada
      let sumUnidArea = 0
      let desagioNum = 0 // Σ (preco_tabela - ticket_liquido) nos meses com deságio
      let desagioDen = 0
      let desagioCount = 0

      let countedTyps = 0

      for (const t of typs) {
        const rows = monthlyByTyp[t.id] || []
        const latestMes = latestByTyp[t.id] || ''

        // Defasagem: linha mais recente > 90 dias
        let daysOld = null
        if (latestMes) {
          const d = new Date(latestMes.replace(' ', 'T')).getTime()
          if (!isNaN(d)) daysOld = Math.floor((nowMs - d) / 86400000)
        }
        const isStale = daysOld === null || daysOld > STALE_DAYS
        if (isStale) devStale = true
        if (latestMes && (!latestDevMes || latestMes > latestDevMes)) latestDevMes = latestMes

        // Defasado e não incluído → fora da consolidação, mas aparece marcado
        const include = includeStale || !isStale

        // Área base por perfil (NBR 12721) — sempre calculada, mesmo defasada
        const areaCoberta = t.getFloat('area_coberta')
        const areaVaranda = t.getFloat('area_varanda')
        const areaDescoberta = t.getFloat('area_descoberta')
        const areaTerreno = t.getFloat('area_terreno')
        const origem = t.getString('area_origem')
        let areaBase = 0
        let perfil = 'apartamento'
        if (areaTerreno > 0) {
          perfil = 'lote'
          areaBase = areaTerreno
        } else if (origem === 'total') {
          // book já inclui a varanda — nunca soma 2x
          areaBase = areaCoberta
        } else {
          areaBase = areaCoberta + areaVaranda + areaDescoberta / 3.0
        }

        // KPIs da tipologia (a partir da linha mensal mais recente)
        const typKpi = {
          id: t.id,
          name: t.getString('name'),
          perfil: perfil,
          area_base: Math.round(areaBase * 100) / 100,
          area_origem: origem,
          unidades_total: t.getInt('unidades_total'),
          latest_mes: latestMes ? latestMes.slice(0, 10) : '',
          days_old: daysOld,
          is_stale: isStale,
          included: include,
          preco_tabela: 0,
          ticket_liquido: 0,
          estoque: 0,
          vendas_mes: 0,
          vgv_tipologia: null,
          ticket_medio: null,
          valor_m2: null,
          vso: null,
          desagio_pct: null,
        }

        if (rows.length > 0) {
          let latest = rows[0]
          for (const r of rows) {
            if (r.getString('mes_referencia') > latest.getString('mes_referencia')) latest = r
          }
          const estoque = latest.getFloat('estoque')
          const vendas = latest.getFloat('vendas_mes')
          const ticket = latest.getFloat('ticket_liquido')
          const preco = latest.getFloat('preco_tabela')

          typKpi.estoque = estoque
          typKpi.vendas_mes = vendas
          typKpi.preco_tabela = preco
          typKpi.ticket_liquido = ticket

          // VGV em oferta da tipologia = estoque × ticket_liquido
          // (fallback: preço de tabela quando não há ticket líquido)
          const precoRef = ticket > 0 ? ticket : preco
          if (precoRef > 0 && estoque > 0) {
            typKpi.vgv_tipologia = Math.round(estoque * precoRef * 100) / 100
            if (include) {
              vgv += estoque * precoRef
              hasVgv = true
            }
          }

          if (include && areaBase > 0 && precoRef > 0) {
            // R$/m² da tipologia = ticket_liquido ÷ area_base (por perfil)
            typKpi.valor_m2 = Math.round((precoRef / areaBase) * 100) / 100
            sumValorArea += precoRef * estoque
            sumArea += areaBase * estoque
            sumAreaUnid += areaBase * estoque
            sumUnidArea += estoque
          }

          if (include && ticket > 0 && estoque > 0) {
            sumTicketxEstoque += ticket * estoque
            sumEstoqueTicket += estoque
          }

          // VSO do mês — agregado por soma, nunca média de percentuais
          if (include) {
            const den = estoque + vendas
            if (den > 0) {
              vsoNum += vendas
              vsoDen += den
            }
          }

          // Deságio médio quando houver preco_tabela > ticket_liquido
          if (include && preco > 0 && ticket > 0 && preco > ticket) {
            desagioNum += preco - ticket
            desagioDen += preco
            desagioCount++
          }
        }

        typologiesOut.push(typKpi)
        if (include) countedTyps++
      }

      const r2 = (v) => Math.round(v * 100) / 100
      const pct = (n, d) => (d > 0 ? Math.round((n / d) * 1000) / 10 : null) // 1 casa, % — null se denominador 0

      result[dId] = {
        development_id: dId,
        has_typologies: typs.length > 0,
        has_active_data: countedTyps > 0,
        is_stale: devStale,
        latest_mes: latestDevMes ? latestDevMes.slice(0, 10) : '',
        kpis: {
          vgv_oferta: hasVgv ? r2(vgv) : null,
          ticket_medio_ponderado:
            sumEstoqueTicket > 0 ? r2(sumTicketxEstoque / sumEstoqueTicket) : null,
          valor_m2_medio: sumArea > 0 ? r2(sumValorArea / sumArea) : null,
          vso_mes: pct(vsoNum, vsoDen), // null quando denominador 0 — nunca 0%
          area_media_ponderada: sumUnidArea > 0 ? r2(sumAreaUnid / sumUnidArea) : null,
          desagio_medio_pct:
            desagioDen > 0 ? Math.round((desagioNum / desagioDen) * 1000) / 10 : null,
          tipologias_consolidadas: countedTyps,
          tipologias_total: typs.length,
        },
        typologies: typologiesOut,
      }
    }

    return e.json(200, {
      include_stale: includeStale,
      mes_referencia: monthIso ? monthIso.slice(0, 10) : '',
      generated_at: new Date().toISOString(),
      developments: result,
    })
  })
}
