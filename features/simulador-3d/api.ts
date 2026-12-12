// Chamadas do Simulador 3D. Vão direto no Railway, como o resto da Política
// (o limitador `politics` do backend precisa do IP de quem navega).
//
// Fixture (`?fixture=pequena|industrial`) só existe fora de produção: em
// produção o parâmetro é ignorado e nada daqui é importado no bundle de dados.

import { getPublicBackendUrl } from "@/lib/backend-public"
import { getToken } from "@/lib/auth"
import type { LazerView, NewsView, MarketBid, MarketOffer, MarketView, TickStatus, MeCity, PreviewChanges, PreviewResult, Proposal, ProposalChanges, ProposalKind, ProposalList, RankingPage, RankingScope, SectorView, SeasonResult } from "./types"

export const FIXTURES = ["pequena", "industrial"] as const
export type FixtureKey = (typeof FIXTURES)[number]

export const fixturesAllowed = process.env.NODE_ENV !== "production"

/** Lê `?fixture=` do endereço; null em produção ou quando não há. */
export function fixtureFromUrl(): FixtureKey | null {
  if (!fixturesAllowed || typeof window === "undefined") return null
  const f = new URLSearchParams(window.location.search).get("fixture")
  return (FIXTURES as readonly string[]).includes(f ?? "") ? (f as FixtureKey) : null
}

async function loadFixture(key: FixtureKey): Promise<MeCity> {
  const mod = key === "industrial" ? await import("./fixtures/industrial.json") : await import("./fixtures/pequena.json")
  const city = structuredClone(mod.default) as MeCity
  // dev: `?pending=1` simula a sessão antes do tique da meia-noite
  if (city.hud && new URLSearchParams(window.location.search).has("pending")) city.hud.pending_results = true
  return city
}

export type ApiError = Error & { status?: number; code?: string }

async function call<T>(path: string, init?: { method: "POST" | "GET"; body?: unknown; signal?: AbortSignal }): Promise<T> {
  const token = getToken()
  const r = await fetch(`${getPublicBackendUrl()}/politics/simulator${path}`, {
    method: init?.method ?? "GET",
    headers: {
      Accept: "application/json",
      ...(init?.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    signal: init?.signal,
    cache: "no-store",
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) {
    const err = new Error((data as { error?: string })?.error || `HTTP ${r.status}`) as ApiError
    err.status = r.status
    err.code = (data as { code?: string })?.code
    throw err
  }
  return data as T
}

/**
 * Estado da cidade para o 3D. Sem rota ainda no back (fatia A3) ou sem sessão,
 * devolve a cidade vazia: o cenário aparece igual, só sem números.
 */
export async function getMeCity(fixture: FixtureKey | null): Promise<MeCity> {
  // em produção nunca carrega fixture, mesmo que alguém chame com uma
  if (process.env.NODE_ENV !== "production" && fixture) return loadFixture(fixture)
  try {
    return await call<MeCity>("/me/city")
  } catch {
    return { session: null, hud: null, buildings: [] }
  }
}

/** Painel de um setor (A3: só `saude`). 404 `setor_em_breve` = setor fechado. */
export async function getSector(sector: string, fixture: FixtureKey | null): Promise<SectorView> {
  if (process.env.NODE_ENV !== "production" && fixture) {
    if (sector !== "saude") {
      const v = (await import("./fixtures/sectors")).sectorFixture(sector, fixture === "industrial" ? "2027.1" : "2027.2", fixture === "industrial" ? 23 : 7)
      if (v) return v
      const err = new Error("setor_em_breve") as ApiError
      err.status = 404
      err.code = "setor_em_breve"
      throw err
    }
    const mod = fixture === "industrial" ? await import("./fixtures/industrial-saude.json") : await import("./fixtures/pequena-saude.json")
    return structuredClone(mod.default) as SectorView
  }
  return call<SectorView>(`/me/sector/${encodeURIComponent(sector)}`)
}

/** Projeção sem gravar nada (não sorteia imprevisto nem ruído). */
export async function postPreview(
  changes: PreviewChanges,
  months: number,
  fixture: FixtureKey | null,
  signal?: AbortSignal,
): Promise<PreviewResult> {
  if (process.env.NODE_ENV !== "production" && fixture) {
    const mod = await import("./fixtures/preview.json")
    return structuredClone(mod.default) as PreviewResult
  }
  return call<PreviewResult>("/me/preview", { method: "POST", body: { changes, months }, signal })
}

export type RankingQuery = { scope: RankingScope; uf?: string | null; ibge?: number | null; season?: string | null; page?: number; limit?: number }

/** Ranking público da temporada (cache de 60 s no back). Filtro inválido = 400. */
export async function getRanking(q: RankingQuery, fixture: FixtureKey | null, signal?: AbortSignal): Promise<RankingPage> {
  if (process.env.NODE_ENV !== "production" && fixture) {
    const mod = await import("./fixtures/ranking.json")
    const all = structuredClone(mod.default) as RankingPage
    const items = all.items.filter((i) =>
      q.scope === "uf" ? i.municipio.uf === q.uf : q.scope === "cidade" ? i.municipio.cod === q.ibge : true,
    )
    const limit = q.limit ?? 50
    const page = q.page ?? 1
    const slice = items.slice((page - 1) * limit, page * limit).map((i, k) => ({ ...i, position: (page - 1) * limit + k + 1 }))
    return { ...all, scope: q.scope, uf: q.uf ?? null, ibge: q.ibge ?? null, season: q.season ?? all.season, page, limit, has_more: page * limit < items.length, items: slice }
  }
  const p = new URLSearchParams({ scope: q.scope, page: String(q.page ?? 1), limit: String(q.limit ?? 50) })
  if (q.scope === "uf" && q.uf) p.set("uf", q.uf)
  if (q.scope === "cidade" && q.ibge) p.set("ibge", String(q.ibge))
  if (q.season) p.set("season", q.season)
  return call<RankingPage>(`/ranking?${p}`, signal ? { method: "GET", signal } : undefined)
}

/** Resultado do jogador numa temporada (padrão: a atual). Não jogou = 404. */
export async function getMyResult(season: string | null, fixture: FixtureKey | null): Promise<SeasonResult | null> {
  if (process.env.NODE_ENV !== "production" && fixture) {
    const mod = await import("./fixtures/result.json")
    const all = structuredClone(mod.default) as { current: SeasonResult; previous: SeasonResult }
    if (!season || season === all.current.season.id) return all.current
    return season === all.previous.season.id ? all.previous : null
  }
  try {
    return await call<SeasonResult>(season ? `/me/result?season=${encodeURIComponent(season)}` : "/me/result")
  } catch (e) {
    if ((e as ApiError).status === 404) return null
    throw e
  }
}

/** Temporada anterior a "AAAA-MM". */
export function prevSeason(id: string): string {
  const [y, m] = id.split("-").map(Number)
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`
}

// ── Legislativo (A4) ─────────────────────────────────────────────────────────

const devFixture = (f: FixtureKey | null) => process.env.NODE_ENV !== "production" && !!f

/** Propostas do jogador (mais nova primeiro) e a reserva de caixa. */
export async function getProposals(fixture: FixtureKey | null): Promise<ProposalList> {
  if (devFixture(fixture)) {
    if (fixture === "industrial") return { model_version: "2027.1", legislative_available: false, month: 23, items: [], reserve: null }
    return structuredClone((await import("./fixtures/legis")).list())
  }
  return call<ProposalList>("/me/proposals")
}

/** Gera o documento (rascunho `generated`; ato sai autorizado na hora). */
export async function postProposal(
  body: { kind: ProposalKind; sector: string; changes: ProposalChanges; client_key?: string },
  fixture: FixtureKey | null,
): Promise<Proposal> {
  if (devFixture(fixture)) return structuredClone((await import("./fixtures/legis")).create(body.kind, body.changes))
  return (await call<{ proposal: Proposal }>("/me/proposals", { method: "POST", body })).proposal
}

export type ProposalAction = "submit" | "withdraw" | "accept-amendment"

/** Protocolar, retirar ou aceitar a emenda da Câmara. */
export async function proposalAction(id: string, action: ProposalAction, fixture: FixtureKey | null): Promise<Proposal> {
  if (devFixture(fixture)) return structuredClone((await import("./fixtures/legis")).act(id, action))
  return (await call<{ proposal: Proposal }>(`/me/proposals/${encodeURIComponent(id)}/${action}`, { method: "POST", body: {} })).proposal
}

// ── Tique da meia-noite (A5) ─────────────────────────────────────────────────

/** Estado do lote do dia (público). `late` = passou das 02:00 sem publicar. */
export async function getTick(fixture: FixtureKey | null): Promise<TickStatus> {
  if (devFixture(fixture)) {
    const q = new URLSearchParams(window.location.search).get("tick")
    const status = (q === "processando" || q === "aguardando" ? q : "publicado") as TickStatus["status"]
    return { season_id: "2027-01", date: "2027-01-12", status, phase: status === "publicado" ? "publicado" : status === "processando" ? "sessoes" : null, started_at: null, finished_at: null, deadline_at: "2027-01-12T05:00:00.000Z", late: q === "atrasado", counts: {} }
  }
  return call<TickStatus>("/tick")
}

// ── Mercado de empresas (A7) ─────────────────────────────────────────────────

export async function getMarket(fixture: FixtureKey | null): Promise<MarketView> {
  if (devFixture(fixture)) return structuredClone((await import("./fixtures/market")).view(fixture === "industrial"))
  return call<MarketView>("/me/market")
}

/** Candidatura (mesma sessão × projeto = revisão). A empresa responde na hora. */
export async function postBid(project_id: string, offer: MarketOffer, fixture: FixtureKey | null, client_key?: string): Promise<MarketBid> {
  if (devFixture(fixture)) return structuredClone((await import("./fixtures/market")).bid(project_id, offer))
  return (await call<{ bid: MarketBid }>("/me/market/bids", { method: "POST", body: { project_id, offer, ...(client_key ? { client_key } : {}) } })).bid
}

export async function withdrawBid(id: string, fixture: FixtureKey | null): Promise<MarketBid> {
  if (devFixture(fixture)) return structuredClone((await import("./fixtures/market")).withdraw(id))
  return (await call<{ bid: MarketBid }>(`/me/market/bids/${encodeURIComponent(id)}/withdraw`, { method: "POST", body: {} })).bid
}

// ── População e imprensa (A8) ────────────────────────────────────────────────

/** Jornal do jogador (edições mais novas primeiro) + população agregada. */
export async function getNews(fixture: FixtureKey | null, limit = 7): Promise<NewsView> {
  if (devFixture(fixture)) return structuredClone((await import("./fixtures/news")).news(fixture === "industrial"))
  return call<NewsView>(`/me/news?limit=${limit}`)
}

/** Painel da praça (população e eventos). */
export async function getLazer(fixture: FixtureKey | null): Promise<LazerView> {
  if (devFixture(fixture)) return structuredClone((await import("./fixtures/news")).lazer(fixture === "industrial"))
  return call<LazerView>("/me/sector/lazer")
}
