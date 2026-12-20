// Função única da Netlify que atende todas as rotas /backend/v1/* do sistema.
import type { Config } from '@netlify/functions'

import {
  App,
  RequestEvent,
  authFromRequest,
  serviceClient,
  type Handler,
  type RouteRegistrar,
} from './compat'
import { registerUsersAdmin } from './routes/users-admin'
import { registerPartners } from './routes/partners'
import { registerMunicipalities } from './routes/municipalities'
import { registerMarketKpis } from './routes/market-kpis'
import { registerAiLand } from './routes/ai-land'
import { registerSalesTableAi } from './routes/sales-table-ai'
import { registerLegacyImport } from './routes/legacy-import'

const routes = new Map<string, Handler>()
const route: RouteRegistrar = (method, path, handler) => {
  routes.set(`${method.toUpperCase()} ${path}`, handler)
}

registerUsersAdmin(route)
registerPartners(route)
registerMunicipalities(route)
registerMarketKpis(route)
registerAiLand(route)
registerSalesTableAi(route)
registerLegacyImport(route)

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  })

export default async (req: Request): Promise<Response> => {
  const url = new URL(req.url)
  const handler = routes.get(`${req.method.toUpperCase()} ${url.pathname.replace(/\/+$/, '')}`)
  if (!handler) return reply(404, { message: 'Rota não encontrada.' })

  let app: App
  try {
    app = new App(serviceClient())
  } catch (err) {
    return reply(500, { message: (err as Error).message })
  }

  const auth = await authFromRequest(app, req)
  if (!auth)
    return reply(401, {
      message: 'Faça login para continuar.',
      error: 'Faça login para continuar.',
    })

  let body: Record<string, unknown> = {}
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    try {
      const text = await req.text()
      body = text ? JSON.parse(text) : {}
    } catch {
      return reply(400, { message: 'Corpo da requisição inválido (JSON esperado).' })
    }
  }

  try {
    const res = await handler(new RequestEvent(app, auth, body, url.searchParams))
    return reply(res.status, res.body)
  } catch (err) {
    const e = err as Error & { status?: number }
    console.error(`[backend] ${req.method} ${url.pathname}:`, e)
    const status = e.status && e.status >= 400 && e.status < 600 ? e.status : 500
    return reply(status, {
      message: e.message || 'Erro interno.',
      error: e.message || 'Erro interno.',
    })
  }
}

export const config: Config = {
  path: '/backend/v1/*',
}
