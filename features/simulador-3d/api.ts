// Chamadas do Simulador 3D. Vão direto no Railway, como o resto da Política
// (o limitador `politics` do backend precisa do IP de quem navega).
//
// Fixture (`?fixture=pequena|industrial`) só existe fora de produção: em
// produção o parâmetro é ignorado e nada daqui é importado no bundle de dados.

import { getPublicBackendUrl } from "@/lib/backend-public"
import { getToken } from "@/lib/auth"
import type { AttributesView, CityHud, CareerRole, RegionView, CareerView, CareerVisibility, Offices, PublicCareer, ShareCard, ShareKind, Cosmetic, Dilemma, DilemmaChoice, DilemmaList, FiscalView, PatrimonioView, Wallet, LazerView, NewsView, MarketBid, MarketOffer, MarketView, TickStatus, MeCity, PreviewChanges, PreviewResult, Proposal, ProposalChanges, ProposalKind, ProposalList, RankingPage, RankingScope, SectorView, SeasonResult, WorldEvents, Appearance, WardrobeItem, WardrobeSlot, WardrobeView } from "./types"

export const FIXTURES = ["pequena", "industrial"] as const
export type FixtureKey = (typeof FIXTURES)[number]

export const fixturesAllowed = process.env.NODE_ENV !== "production"

// B13: o tutorial roda em LABORATÓRIO com a cidade de exemplo em memória
// (fixture `pequena`), também em produção: nada vai para a API nem conta para
// ranking ou temporada. Fora do laboratório, a fixture continua só em dev.
let labMode = false
export const setLabMode = (on: boolean) => {
  labMode = on
}
export const isLabMode = () => labMode
function devFixture(f: FixtureKey | null): boolean {
  return !!f && (process.env.NODE_ENV !== "production" || labMode)
}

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
  // B10: HUD, residência e fiscalização seguem a carteira em memória da fixture
  const eth = await import("./fixtures/ethics")
  const bens = new URLSearchParams(window.location.search).get("bens")
  if (bens === "all" || bens === "none") eth.forceOwned(bens)
  const patch = eth.cityPatch(key === "industrial")
  if (patch && city.hud) {
    city.hud.wealth_cents = patch.wealth_cents
    city.hud.open_dilemmas = patch.open_dilemmas
    for (const b of city.buildings) {
      if (b.id === "residencia") Object.assign(b, { level: patch.residence_level, status: "funcional", opens_in: undefined })
      if (b.id === "fiscalizacao") Object.assign(b, { status: patch.fiscal_status, opens_in: undefined })
    }
  }
  // B11: XP/nível do HUD e "+XP" do dia seguinte seguem a carreira da fixture
  const car = await import("./fixtures/career")
  if (city.hud) Object.assign(city.hud, car.hudPatch(key === "industrial"))
  if (city.last_tick) city.last_tick.career = car.tickCareer(key === "industrial")
  // RPG B8: setores que subiram/caíram no tique (`?dev=sobe|cai|0`)
  if (city.last_tick) city.last_tick.development = (await import("./fixtures/progression")).tickDevelopment(key === "industrial")
  // B12: cargo da sessão (`?cargo=governador|presidente`)
  const reg = await import("./fixtures/region")
  if (city.session) reg.cityPatch(city.session, city.hud, reg.cargoFromUrl())
  return city
}

export type ApiError = Error & { status?: number; code?: string }

async function call<T>(path: string, init?: { method: "POST" | "GET" | "PUT"; body?: unknown; signal?: AbortSignal }): Promise<T> {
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
  // em produção só carrega a cidade de exemplo no laboratório do tutorial
  if (fixture && devFixture(fixture)) return loadFixture(fixture)
  try {
    return await call<MeCity>("/me/city")
  } catch {
    return { session: null, hud: null, buildings: [] }
  }
}

async function withCargo(v: SectorView): Promise<SectorView> {
  const reg = await import("./fixtures/region")
  reg.sectorPatch(v, reg.cargoFromUrl())
  return v
}

/** RPG A2: balões sobre os prédios. Fixture = derivada dos alertas da cidade de exemplo. */
export async function getWorldEvents(fixture: FixtureKey | null, city: MeCity | null): Promise<WorldEvents> {
  if (fixture && devFixture(fixture)) return (await import("./fixtures/world")).worldFixture(city)
  try {
    return await call<WorldEvents>("/me/world-events")
  } catch {
    return { events: [] }
  }
}

/** RPG A5: atributos do mandato (404 sem inscrição → null). */
export async function getAttributes(fixture: FixtureKey | null, hud: CityHud | null): Promise<AttributesView | null> {
  if (devFixture(fixture)) return (await import("./fixtures/attributes")).attributesFixture(hud, fixture === "industrial")
  try {
    return await call<AttributesView>("/me/attributes")
  } catch {
    return null
  }
}

// ── RPG A8: guarda-roupa (sem a rota no back = erro; a aba mostra "em breve") ──

export async function getWardrobe(fixture: FixtureKey | null): Promise<WardrobeView> {
  if (devFixture(fixture)) return structuredClone((await import("./fixtures/wardrobe")).wardrobe(fixture === "industrial"))
  return call<WardrobeView>("/me/wardrobe")
}

/** Compra com o patrimônio pessoal legítimo (já tinha = idempotente; sem saldo = 409 `saldo_insuficiente`). */
export async function buyWardrobeItem(item: string, fixture: FixtureKey | null): Promise<{ item: WardrobeItem; balance_cents: number | null; idempotent?: boolean }> {
  if (devFixture(fixture)) return structuredClone((await import("./fixtures/wardrobe")).buy(item, fixture === "industrial"))
  return call("/me/wardrobe/purchases", { method: "POST", body: { item, client_key: `roupa-${item}` } })
}

/** Veste (ou tira, com `item: null`) a peça de um slot. */
export async function equipWardrobe(slot: WardrobeSlot, item: string | null, fixture: FixtureKey | null): Promise<{ equipped: WardrobeView["equipped"] }> {
  if (devFixture(fixture)) return structuredClone((await import("./fixtures/wardrobe")).equip(slot, item))
  return call("/me/wardrobe/equipped", { method: "PUT", body: { slot, item } })
}

/** Aparência (pele, cabelo, barba, rosto): grátis. */
export async function putAppearance(patch: Partial<Appearance>, fixture: FixtureKey | null): Promise<{ appearance: Appearance }> {
  if (devFixture(fixture)) return structuredClone((await import("./fixtures/wardrobe")).setAppearance(patch))
  return call("/me/appearance", { method: "PUT", body: patch })
}

/** Painel de um setor (A3: só `saude`). 404 `setor_em_breve` = setor fechado. */
export async function getSector(sector: string, fixture: FixtureKey | null): Promise<SectorView> {
  if (devFixture(fixture)) {
    if (sector !== "saude") {
      const v = (await import("./fixtures/sectors")).sectorFixture(sector, fixture === "industrial" ? "2027.1" : "2027.2", fixture === "industrial" ? 23 : 7)
      if (v) return withCargo(v)
      const err = new Error("setor_em_breve") as ApiError
      err.status = 404
      err.code = "setor_em_breve"
      throw err
    }
    const mod = fixture === "industrial" ? await import("./fixtures/industrial-saude.json") : await import("./fixtures/pequena-saude.json")
    return withCargo(structuredClone(mod.default) as SectorView)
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
  if (devFixture(fixture)) {
    const mod = await import("./fixtures/preview.json")
    return structuredClone(mod.default) as PreviewResult
  }
  return call<PreviewResult>("/me/preview", { method: "POST", body: { changes, months }, signal })
}

export type RankingQuery = { role?: CareerRole; scope: RankingScope; uf?: string | null; ibge?: number | null; season?: string | null; page?: number; limit?: number }

/** Ranking público da temporada (cache de 60 s no back). Filtro inválido = 400. */
export async function getRanking(q: RankingQuery, fixture: FixtureKey | null, signal?: AbortSignal): Promise<RankingPage> {
  if (devFixture(fixture)) {
    const mod = await import("./fixtures/ranking.json")
    const all = structuredClone(mod.default) as RankingPage
    const items = all.items.filter((i) =>
      q.scope === "uf" ? i.municipio.uf === q.uf : q.scope === "cidade" ? i.municipio.cod === q.ibge : true,
    )
    const limit = q.limit ?? 50
    const page = q.page ?? 1
    const role = q.role ?? "prefeito"
    const byRole = (await import("./fixtures/region")).rankingPatch(items, role)
    const slice = byRole.slice((page - 1) * limit, page * limit).map((i, k) => ({ ...i, position: (page - 1) * limit + k + 1 }))
    return { ...all, role, has_more: page * limit < byRole.length, scope: q.scope, uf: q.uf ?? null, ibge: q.ibge ?? null, season: q.season ?? all.season, page, limit, items: slice }
  }
  const p = new URLSearchParams({ scope: q.scope, page: String(q.page ?? 1), limit: String(q.limit ?? 50) })
  if (q.role && q.role !== "prefeito") p.set("role", q.role)
  if (q.scope === "uf" && q.uf) p.set("uf", q.uf)
  if (q.scope === "cidade" && q.ibge) p.set("ibge", String(q.ibge))
  if (q.season) p.set("season", q.season)
  return call<RankingPage>(`/ranking?${p}`, signal ? { method: "GET", signal } : undefined)
}

/** Resultado do jogador numa temporada (padrão: a atual). Não jogou = 404. */
export async function getMyResult(season: string | null, fixture: FixtureKey | null): Promise<SeasonResult | null> {
  if (devFixture(fixture)) {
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
  if (devFixture(fixture)) {
    const v = structuredClone((await import("./fixtures/market")).view(fixture === "industrial"))
    const reg = await import("./fixtures/region")
    reg.marketPatch(v, reg.cargoFromUrl())
    return v
  }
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

// ── Patrimônio virtual, ética e fiscalização (A9) ────────────────────────────

/** Carteira do usuário (funciona sem sessão; passa de uma temporada à outra). */
export async function getWallet(fixture: FixtureKey | null): Promise<Wallet> {
  if (devFixture(fixture)) return structuredClone((await import("./fixtures/ethics")).wallet(fixture === "industrial"))
  return call<Wallet>("/me/wallet")
}

/** Compra cosmética com o patrimônio legítimo (já tinha = idempotente). */
export async function buyCosmetic(item: string, fixture: FixtureKey | null): Promise<{ item: Cosmetic; balance_cents?: number; idempotent?: boolean }> {
  if (devFixture(fixture)) return structuredClone((await import("./fixtures/ethics")).buy(item))
  return call("/me/wallet/purchases", { method: "POST", body: { item, client_key: `compra-${item}` } })
}

export async function getPatrimonio(fixture: FixtureKey | null): Promise<PatrimonioView> {
  if (devFixture(fixture)) return structuredClone((await import("./fixtures/ethics")).patrimonio(fixture === "industrial"))
  return call<PatrimonioView>("/me/sector/patrimonio")
}

export async function getFiscal(fixture: FixtureKey | null): Promise<FiscalView> {
  if (devFixture(fixture)) return structuredClone((await import("./fixtures/ethics")).fiscal(fixture === "industrial"))
  return call<FiscalView>("/me/sector/fiscalizacao")
}

/** Dilemas da sessão (mais novo primeiro); `statuses` filtra (ex.: ["aberto"]). */
export async function getDilemmas(fixture: FixtureKey | null, statuses?: string[]): Promise<DilemmaList> {
  if (devFixture(fixture)) return structuredClone((await import("./fixtures/ethics")).dilemmas(fixture === "industrial", statuses ?? null))
  return call<DilemmaList>(statuses?.length ? `/me/dilemmas?status=${statuses.join(",")}` : "/me/dilemmas")
}

/** Resposta instantânea. Mesma escolha de novo = idempotente; outra = 409 `dilema_encerrado`. */
export async function answerDilemma(id: string, choice: DilemmaChoice, fixture: FixtureKey | null): Promise<Dilemma> {
  if (devFixture(fixture)) return structuredClone((await import("./fixtures/ethics")).answer(id, choice)).dilemma
  return (await call<{ dilemma: Dilemma }>(`/me/dilemmas/${encodeURIComponent(id)}`, { method: "POST", body: { choice, client_key: `dilema-${id}-${choice}` } })).dilemma
}

// ── Carreira (A10) ───────────────────────────────────────────────────────────

/** Perfil de carreira do usuário (passa de uma temporada à outra). */
export async function getCareer(fixture: FixtureKey | null): Promise<CareerView> {
  if (devFixture(fixture)) return structuredClone((await import("./fixtures/career")).career(fixture === "industrial"))
  return call<CareerView>("/me/career")
}

/** Privacidade da seção pública (perfil, card e nome nos cargos). */
export async function setCareerVisibility(visibility: CareerVisibility, fixture: FixtureKey | null): Promise<CareerVisibility> {
  if (devFixture(fixture)) return (await import("./fixtures/career")).setVisibility(visibility)
  return (await call<{ visibility: CareerVisibility }>("/me/career", { method: "PUT", body: { visibility } })).visibility
}

/** Card de compartilhar: só nasce por clique do jogador; mesmo pedido = mesmo token. */
export async function shareCareer(body: { kind: ShareKind; season?: string; code?: string }, fixture: FixtureKey | null): Promise<ShareCard> {
  if (devFixture(fixture)) return structuredClone((await import("./fixtures/career")).share(body))
  return (await call<{ card: ShareCard }>("/me/career/share", { method: "POST", body })).card
}

/** Endereço público do card no site (o `href` do back é o da API). */
export const cardPageHref = (token: string) => `/politica/simulador/card/${encodeURIComponent(token)}`

/** Card público (404 se não existe ou se o dono ficou privado). */
export async function getCareerCard(token: string): Promise<ShareCard> {
  return (await call<{ card: ShareCard }>(`/career/cards/${encodeURIComponent(token)}`)).card
}

/** Seção "Carreira no Simulador" do perfil (privado = 404 `perfil_privado`; o dono vê). */
export async function getPublicCareer(username: string): Promise<PublicCareer> {
  return call<PublicCareer>(`/career/u/${encodeURIComponent(username)}`)
}

/** Governador e presidente da temporada (NPC até haver promovido). */
export async function getOffices(season?: string): Promise<Offices> {
  return call<Offices>(season ? `/offices?season=${encodeURIComponent(season)}` : "/offices")
}

// ── Governador e presidente (A11) ────────────────────────────────────────────

/** Panorama do ente (oficial × cinza) e as 27 UFs; trocar a UF muda os dados, não a cena. */
export async function getRegion(uf: string | null, fixture: FixtureKey | null, signal?: AbortSignal): Promise<RegionView> {
  if (devFixture(fixture)) {
    const reg = await import("./fixtures/region")
    return reg.region(reg.cargoFromUrl(), "SP", uf)
  }
  return call<RegionView>(uf ? `/me/region?uf=${encodeURIComponent(uf)}` : "/me/region", signal ? { method: "GET", signal } : undefined)
}
