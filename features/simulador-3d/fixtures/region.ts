// Fixture da A11/B12 (só dev): cargo da sessão (`?cargo=governador|presidente`),
// panorama do ente e as 27 UFs, no formato do contrato (`GET /me/region`).

import type { CareerRole, CityHud, CitySession, EnteRef, MarketView, RankingItem, RegionUf, RegionView, SectorView, SimCoverage, SimOffice } from "../types"

export const UFS: [number, string, string, string][] = [
  [11, "RO", "Rondônia", "N"], [12, "AC", "Acre", "N"], [13, "AM", "Amazonas", "N"], [14, "RR", "Roraima", "N"],
  [15, "PA", "Pará", "N"], [16, "AP", "Amapá", "N"], [17, "TO", "Tocantins", "N"],
  [21, "MA", "Maranhão", "NE"], [22, "PI", "Piauí", "NE"], [23, "CE", "Ceará", "NE"], [24, "RN", "Rio Grande do Norte", "NE"],
  [25, "PB", "Paraíba", "NE"], [26, "PE", "Pernambuco", "NE"], [27, "AL", "Alagoas", "NE"], [28, "SE", "Sergipe", "NE"], [29, "BA", "Bahia", "NE"],
  [31, "MG", "Minas Gerais", "SE"], [32, "ES", "Espírito Santo", "SE"], [33, "RJ", "Rio de Janeiro", "SE"], [35, "SP", "São Paulo", "SE"],
  [41, "PR", "Paraná", "S"], [42, "SC", "Santa Catarina", "S"], [43, "RS", "Rio Grande do Sul", "S"],
  [50, "MS", "Mato Grosso do Sul", "CO"], [51, "MT", "Mato Grosso", "CO"], [52, "GO", "Goiás", "CO"], [53, "DF", "Distrito Federal", "CO"],
]

const ROLES: CareerRole[] = ["prefeito", "governador", "presidente"]
const SELO = "SIMULAÇÃO"

/** `?cargo=` do endereço (só dev); padrão prefeito. */
export function cargoFromUrl(): CareerRole {
  if (typeof window === "undefined") return "prefeito"
  const c = new URLSearchParams(window.location.search).get("cargo")
  return (ROLES as string[]).includes(c ?? "") ? (c as CareerRole) : "prefeito"
}

const enteName = (uf: string, nome: string) => (uf === "BR" ? "União (Governo Federal)" : uf === "DF" ? "Distrito Federal" : `Estado de ${nome}`)
const ufRow = (sig: string) => UFS.find((u) => u[1] === sig) ?? null
const enteOf = (sig: string): EnteRef & { regiao: string } => {
  if (sig === "BR") return { cod: 1, uf: "BR", nome: "Brasil", label: enteName("BR", "Brasil"), esfera: "U", regiao: "BR" }
  const u = ufRow(sig) ?? UFS[19]
  return { cod: u[0], uf: u[1], nome: u[2], label: enteName(u[1], u[2]), esfera: "E", regiao: u[3] }
}

const MUNICIPAL_ONLY = ["iluminacao_led", "tapa_buraco", "semaforos", "coleta_seletiva", "estradas_vicinais", "licenca_rapida", "sala_empreendedor", "revitalizacao_centro", "recadastramento_iptu", "zeladoria"]
const NOT_FEDERAL = [...MUNICIPAL_ONLY, "reforco_escolar", "reforma_escolas", "videomonitoramento", "renovacao_frota", "reducao_vazamento", "manutencao_unidades"]

const RESTRICOES: Record<CareerRole, string[]> = {
  prefeito: ["Juros (Selic), câmbio e moeda são do Banco Central: fora do jogo municipal.", "Polícias Civil e Militar são do estado: a prefeitura age em prevenção, iluminação e guarda."],
  governador: ["Juros (Selic) e câmbio são do Banco Central, autônomo: não há botão para isso.", "Serviço local (iluminação pública, zeladoria, IPTU/ISS) é do município."],
  presidente: [
    "O Banco Central é autônomo: a Selic e o câmbio entram como cenário, nunca como decisão do jogador.",
    "A União não executa serviço municipal nem estadual (escola, posto, rua): age por programa nacional e financiamento.",
    "Decisões do Judiciário e dos tribunais de contas são restrições, não botões.",
  ],
}

export function office(role: CareerRole, homeUf: string): SimOffice {
  const ente = role === "prefeito" ? null : enteOf(role === "presidente" ? "BR" : homeUf)
  const df = role === "governador" && homeUf === "DF"
  const base = {
    prefeito: { esfera: "municipal" as const, casa: "Câmara Municipal (simulação)", autor: "Prefeito(a) virtual", ato: "Ato administrativo (portaria)", tributo: "IPTU e ISS", market: true },
    governador: {
      esfera: df ? ("distrital" as const) : ("estadual" as const),
      casa: df ? "Câmara Legislativa do Distrito Federal (simulação)" : `Assembleia Legislativa do ${ente?.label} (simulação)`,
      autor: "Governador(a) virtual",
      ato: "Ato do Executivo (decreto)",
      tributo: df ? "ICMS, IPVA, ISS e IPTU" : "ICMS e IPVA",
      market: false,
    },
    presidente: { esfera: "federal" as const, casa: "Congresso Nacional (simulação)", autor: "Presidente virtual", ato: "Ato do Executivo (decreto)", tributo: "IR e IPI", market: false },
  }[role]
  const label = { prefeito: "Prefeito(a)", governador: "Governador(a)", presidente: "Presidente" }[role]
  return { role, label, ...base, ente: ente && { cod: ente.cod, uf: ente.uf, nome: ente.nome, label: ente.label, esfera: ente.esfera }, restricoes: RESTRICOES[role], selo: SELO }
}

const COVERAGE: SimCoverage = {
  official: ["fis.resultado", "fis.pessoal_rcl", "fis.investimento_pct", "fis.dcl_rcl"],
  missing: ["sau.mort_infantil", "sau.leitos_1000", "edu.ideb_ai", "seg.homicidios"],
  estimated_envelopes: ["saude", "educacao"],
  lab: true,
  note: "Indicadores sem base oficial por ente ficam cinza e não pontuam (laboratório rotulado). A nota usa só o que o SICONFI do ente publica e o crescimento simulado.",
}

/** Sessão e HUD do cargo (governador = UF da cidade de origem; presidente = União). */
export function cityPatch(session: CitySession, hud: CityHud | null, role: CareerRole) {
  if (role === "prefeito") {
    session.role = "prefeito"
    session.office = office("prefeito", session.municipio.uf)
    return
  }
  const o = office(role, session.municipio.uf)
  session.role = role
  session.office = o
  session.ente = o.ente
  session.coverage = COVERAGE
  if (hud) hud.role = role
}

/** Ações fora da esfera aparecem bloqueadas com o motivo. */
export function sectorPatch(view: SectorView, role: CareerRole) {
  const list = role === "presidente" ? NOT_FEDERAL : role === "governador" ? MUNICIPAL_ONLY : []
  for (const a of view.actions) {
    const blocked = list.includes(a.key)
    a.competence = blocked
      ? { allowed: false, reason: role === "presidente" ? "A União não executa este serviço: é de estado ou município." : "Serviço local: é competência do município." }
      : { allowed: true, reason: null }
  }
  // dev: sempre há ao menos uma bloqueada para ver o estado na tela
  if (role !== "prefeito" && view.actions.length && !view.actions.some((a) => a.competence?.allowed === false)) {
    const a = view.actions[view.actions.length - 1]
    a.competence = { allowed: false, reason: role === "presidente" ? "A União não executa este serviço: é de estado ou município." : "Serviço local: é competência do município." }
  }
}

export function marketPatch(v: MarketView, role: CareerRole) {
  if (role === "prefeito") return
  v.market_available = false
  v.reason = "mercado_indisponivel_no_cargo"
  v.projects = []
}

/** Ranking de governadores/presidente: itens com o ente governado. */
export function rankingPatch(items: RankingItem[], role: CareerRole): RankingItem[] {
  if (role === "prefeito") return items
  const out = role === "presidente" ? items.slice(0, 1) : items.slice(0, 12)
  return out.map((i) => {
    const e = role === "presidente" ? enteOf("BR") : enteOf(i.municipio.uf)
    return { ...i, ente: { cod: e.cod, nome: e.label, uf: e.uf } }
  })
}

// Números fiscais de mentira, estáveis por UF (só para a tela de dev).
const seed = (cod: number, k: number) => ((cod * 7919 + k * 104729) % 1000) / 1000

function ufView(u: (typeof UFS)[number], i: number): RegionUf {
  const [cod, uf, nome, regiao] = u
  // dev: algumas sem dado e algumas ainda não buscadas, para ver os três estados
  const status: RegionUf["status"] = i % 9 === 4 ? "sem_dados" : i % 7 === 3 ? "nao_carregado" : "ok"
  const ok = status === "ok"
  const pop = Math.round(600_000 + seed(cod, 1) * 44_000_000)
  return {
    cod, uf, nome, regiao, status,
    populacao: status === "nao_carregado" ? null : pop,
    receita_total: ok ? { value: Math.round(pop * (3500 + seed(cod, 2) * 4000)), period: 2024 } : null,
    resultado: ok ? { value: Math.round((seed(cod, 3) * 10 - 4) * 10) / 10, period: 2024 } : null,
    pessoal_rcl: ok ? { value: Math.round((38 + seed(cod, 4) * 22) * 10) / 10, period: 2024 } : null,
    origin: ok ? "oficial" : null,
  }
}

const METRICS: [string, string, string][] = [
  ["pop", "População estimada", "people"],
  ["fis.receita_total", "Receita total", "brl"],
  ["fis.despesa_total", "Despesa total (liquidada)", "brl"],
  ["fis.resultado", "Resultado orçamentário", "pct"],
  ["fis.arrecadacao", "Arrecadação tributária própria", "brl"],
  ["fis.transf_total", "Total de transferências recebidas", "brl"],
  ["fis.pessoal_rcl", "Despesa com pessoal ÷ RCL", "pct"],
  ["fis.dcl_rcl", "Endividamento (DCL ÷ RCL)", "pct"],
  ["fis.investimento_pct", "Capacidade de investimento", "pct"],
  ["sau.gasto", "Gasto total em saúde", "brl"],
  ["edu.gasto", "Gasto total em educação", "brl"],
  ["seg.gasto", "seg.gasto", "brl"],
  ["san.gasto", "san.gasto", "brl"],
  ["ass.gasto", "ass.gasto", "brl"],
]

export function region(role: CareerRole, homeUf: string, uf: string | null): RegionView {
  const o = office(role, homeUf)
  const own = role === "presidente" ? enteOf("BR") : enteOf(homeUf)
  const ufs = UFS.map(ufView)
  const sig = (uf ?? own.uf).toUpperCase()
  const sel = enteOf(sig === "BR" ? "BR" : ufRow(sig) ? sig : own.uf)
  const row = ufs.find((u) => u.uf === sel.uf)
  const status: RegionView["selected"]["status"] = sel.uf === "BR" ? "ok" : row?.status === "ok" ? "ok" : "sem_dados"
  const pop = sel.uf === "BR" ? 212_583_750 : row?.populacao ?? 0
  const metrics = METRICS.map(([key, label, unit], k) => {
    const has = status === "ok" && !key.startsWith("seg.") && !key.startsWith("san.") && !key.startsWith("ass.")
    const value = !has ? null : key === "pop" ? pop : unit === "pct" ? Math.round((10 + seed(sel.cod, k) * 50) * 10) / 10 : Math.round(pop * (200 + seed(sel.cod, k) * 3000))
    return {
      key, label, unit, value, period: has ? 2024 : null, origin: has ? ("oficial" as const) : null,
      color: has ? (k % 3 === 0 ? ("green" as const) : k % 3 === 1 ? ("yellow" as const) : ("red" as const)) : ("gray" as const),
      source: has ? (key === "pop" ? "IBGE (cadastro de entes do SICONFI)" : "SICONFI (Tesouro Nacional), DCA do próprio ente") : null,
      source_ref: null,
    }
  })
  const governs = role !== "prefeito" && sel.cod === own.cod
  return {
    selo: SELO,
    disclaimer:
      "Simulação. Os números do painel são oficiais (SICONFI e IBGE do próprio ente); cargos, decisões e resultados são fictícios. O mapa é simbólico: cidades, rodovias e polos não são geográficos nem prometem localização real.",
    season: "2027-01",
    model_version: "2027.2",
    role,
    role_label: o.label,
    office: o,
    own_ente: { cod: own.cod, uf: own.uf, nome: own.nome, label: own.label, esfera: own.esfera },
    selected: { ente: sel, year: status === "ok" ? 2024 : null, fetched_at: status === "ok" ? "2027-01-03T03:00:00Z" : null, metrics, status, governs, can_act: governs },
    selector: { enabled: role === "presidente", note: role === "presidente" ? "Trocar a UF muda os dados do painel, não a cena." : "Painel só de leitura: o seletor de UF é da Presidência.", ufs },
    coverage: role === "prefeito" ? null : COVERAGE,
    mutations: { allowed: true, scope: o.esfera, note: "Mudanças só pela proposta da própria instância, no Legislativo do cargo." },
    competences: ROLES.map((r) => {
      const x = office(r, "SP")
      const forb = r === "presidente" ? NOT_FEDERAL : r === "governador" ? MUNICIPAL_ONLY : []
      return {
        role: r, label: x.label, esfera: x.esfera,
        areas: r === "prefeito" ? ["saude", "educacao", "mobilidade", "zeladoria"] : r === "governador" ? ["saude", "educacao", "seguranca", "mobilidade"] : ["saude", "educacao", "economia", "assistencia"],
        casa: r === "governador" ? "Assembleia Legislativa do estado (no DF, Câmara Legislativa)" : x.casa,
        ato: x.ato, tributo: x.tributo, market: x.market, restricoes: x.restricoes,
        forbidden_actions: forb.map((k) => ({ key: k, label: k.replace(/_/g, " ") })),
        forbidden_programs: [],
      }
    }),
  }
}
