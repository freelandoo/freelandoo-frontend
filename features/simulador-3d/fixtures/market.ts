// Mercado de mentira para o modo fixture (B8, formato do contrato A7). Só fora
// de produção. Empresas e projetos fictícios, como no back.

import pequena from "./pequena.json"
import type { MarketBid, MarketFactor, MarketOffer, MarketProject, MarketProjectWon, MarketView } from "../types"

const LEGAL = { iss_base_pct: 5, iss_min_pct: 2, iptu_years_max: 10, infra_max_capex_pct: 20, training_max_capex_pct: 1, local_hiring_max_pct: 70 }
const F: Record<MarketFactor, string> = {
  porte: "Porte da cidade",
  agua: "Água",
  saneamento: "Saneamento",
  qualificacao: "Mão de obra qualificada",
  emprego: "Gente procurando emprego",
  logistica: "Logística",
  energia: "Energia",
  fiscal: "Saúde fiscal",
  terreno: "Terreno",
}
const day = (d: number) => new Date(Date.parse("2027-01-12T03:00:00Z") + d * 864e5).toISOString()

type Seed = [id: string, key: string, label: string, sector: string, building: MarketProject["building"], company: string, capexMi: number, jobs: number, status: "em_breve" | "aberta" | "encerrada", fit: number, invited: boolean]
const SEEDS: Seed[] = [
  ["11", "frigorifico", "Frigorífico", "alimentos", "polo_industrial", "Sabor do Vale Alimentos", 180, 420, "aberta", 0.66, true],
  ["12", "metalurgica", "Metalúrgica leve", "metal", "polo_industrial", "Ferrolux Componentes", 240, 310, "aberta", 0.48, false],
  ["13", "centro_distribuicao", "Centro de distribuição", "logistica", "polo_industrial", "Rota Sul Logística", 90, 260, "em_breve", 0.71, false],
  ["14", "fabrica_moveis", "Fábrica de móveis", "madeira", "polo_industrial", "Casa Nobre Móveis", 60, 180, "encerrada", 0.58, false],
  ["21", "atacarejo", "Atacarejo", "varejo", "centro_comercial", "Mercadão Popular", 45, 230, "aberta", 0.74, true],
  ["22", "call_center", "Central de atendimento", "servicos", "centro_comercial", "Fala Fácil Serviços", 25, 600, "aberta", 0.39, false],
]

function project([id, key, label, sector, building, company, capexMi, jobs, status, fit, invited]: Seed): MarketProject {
  const capex = capexMi * 1e8
  const compatible = fit >= 0.45
  const factors: MarketProject["fit"]["factors"] = {}
  const keys = Object.keys(F) as MarketFactor[]
  keys.forEach((k, i) => (factors[k] = { label: F[k], value: k === "energia" ? null : Math.max(0, Math.min(1, fit + ((i * 37) % 30) / 100 - 0.15)), origin: k === "energia" ? "sem_dado" : k === "logistica" ? "estimado" : "oficial" }))
  return {
    id,
    key,
    type: { key, label },
    sector,
    sector_label: sector,
    building,
    company: { id: `c${id}`, name: company, sector, selo: "ficticia", size: capexMi > 100 ? "grande" : "media" },
    capex_cents: capex,
    jobs,
    jobs_build: Math.round(jobs * 0.6),
    demands: { energia_mw: Math.round(capexMi / 12), agua_m3_dia: jobs * 2, caminhoes_dia: Math.round(jobs / 15), terreno_ha: Math.round(capexMi / 15), qualificacao: fit > 0.6 ? "media" : "alta" },
    months: { licenciamento: 3, obra: 8, rampa: 6 },
    tax_year_cents: Math.round(capex * 0.012),
    externalities: building === "polo_industrial" ? ["caminhoes", "agua"] : ["transito"],
    needs_land: building === "polo_industrial",
    slots: 2,
    window: { opens_at: day(status === "em_breve" ? 2 : -2), closes_at: day(status === "encerrada" ? -1 : 2), status },
    criteria: {
      eliminatory: [{ factor: "agua", label: F.agua, min: 0.4 }, { factor: "qualificacao", label: F.qualificacao, min: 0.35 }],
      weights: { porte: 0.15, agua: 0.15, qualificacao: 0.2, logistica: 0.2, energia: 0.1, fiscal: 0.1, terreno: 0.1 },
      min_score: 50,
    },
    fit: { score: Math.round(fit * 70), fit, compatible, eliminated: compatible ? [] : [{ factor: "qualificacao", label: F.qualificacao, min: 0.35, value: fit - 0.1, reason: "abaixo_do_minimo" }], missing: ["energia"], factors },
    invited,
    invitation: invited ? { message: `A ${company} conhece a cidade e convida a prefeitura a apresentar uma proposta.` } : null,
    bids_count: status === "aberta" ? 7 : status === "encerrada" ? 12 : 0,
    my_bid: null,
    result:
      status === "encerrada"
        ? { resolved_at: day(-1), slots: 2, filled: 2, candidates: 12, compatible: 8, reclassified: 0, winners: [{ slot: 1, score: 78.4, municipio: { cod: 3304557, nome: "Cidade Vizinha", uf: "RJ" } }, { slot: 2, score: 74.1, municipio: { cod: 4106902, nome: "Outra Cidade", uf: "PR" } }], rule: "nota desc, desempate sha256(semente:id)" }
        : null,
  }
}

/** Os mesmos projetos ganhos que a cidade de teste mostra no mapa. */
export const WON = (pequena as { market_projects: MarketProjectWon[] }).market_projects

let store: MarketProject[] | null = null
const db = () => (store ??= SEEDS.map(project))
let bidSeq = 0

export function view(legacy: boolean): MarketView {
  if (legacy) return { model_version: "2027.1", season_id: "2026-12", month: 23, months: 48, market_available: false, legal: LEGAL, limits: { max_open_bids: 3, max_revisions: 3 }, projects: [], my_projects: [] }
  return { model_version: "2027.2", season_id: "2027-01", month: 7, months: 48, market_available: true, legal: LEGAL, limits: { max_open_bids: 3, max_revisions: 3 }, projects: db(), my_projects: WON }
}

const err = (status: number, code: string, msg: string) => Object.assign(new Error(msg), { status, code })

export function bid(projectId: string, offer: MarketOffer): MarketBid {
  const p = db().find((x) => x.id === projectId)
  if (!p) throw err(404, "nao_encontrado", "Projeto não encontrado.")
  if (p.window.status !== "aberta") throw err(409, p.window.status === "em_breve" ? "janela_nao_abriu" : "janela_fechada", "A janela não está aberta.")
  if (offer.infra_cents > p.capex_cents * 0.2) throw err(400, "condicao_ilegal", "Infraestrutura acima de 20% do investimento da empresa.")
  if (offer.iss_cut_pts > 3) throw err(400, "condicao_ilegal", "O ISS não pode ficar abaixo de 2%.")
  const open = db().filter((x) => x.my_bid?.status === "submitted" && x.id !== projectId).length
  if (open >= 3) throw err(409, "limite_candidaturas", "Já há 3 candidaturas em disputa.")
  const rev = (p.my_bid?.revision ?? 0) + 1
  if (rev > 3) throw err(409, "limite_revisoes", "Limite de 3 revisões.")
  const pkg = offer.infra_cents + offer.training_monthly_cents * 24 + offer.iss_cut_pts * p.tax_year_cents * 0.3 + offer.iptu_years * p.tax_year_cents * 0.05 + (offer.land ? p.capex_cents * 0.02 : 0)
  const net = Math.min(1, pkg / (p.capex_cents * 0.15))
  const score = +(100 * (0.7 * p.fit.fit + 0.3 * (1 - Math.exp(-2.2 * net))) + (p.invited ? 2 : 0)).toFixed(1)
  const compatible = p.fit.compatible && score >= p.criteria.min_score
  const counter = offer.infra_cents < p.capex_cents * 0.05 ? { infra_cents: Math.round(p.capex_cents * 0.06) } : null
  const b: MarketBid = {
    id: String(++bidSeq),
    project_id: projectId,
    status: "submitted",
    offer,
    revision: rev,
    evaluation: { fit: p.fit.fit, net, invite_bonus: p.invited ? 2 : 0, score, min_score: p.criteria.min_score, compatible, eliminated: p.fit.eliminated, missing: p.fit.missing, package_value_cents: Math.round(pkg), factors: p.fit.factors, cost: { upfront_cents: offer.infra_cents, monthly_cents: offer.training_monthly_cents, months: 24, renuncia_year_cents: Math.round(offer.iss_cut_pts * p.tax_year_cents * 0.3) }, month: 7 },
    feedback: {
      message: !compatible
        ? `A ${p.company.name} agradece, mas a cidade não atende aos critérios mínimos (${p.fit.eliminated.map((e) => e.label).join(", ") || "nota abaixo do mínimo"}).`
        : counter
          ? `A ${p.company.name} gostou da cidade, mas pede mais infraestrutura de acesso.`
          : `A ${p.company.name} recebeu a proposta e vai comparar com as outras até o fechamento da janela.`,
      counter,
    },
    invited: p.invited,
    requires_law: offer.iss_cut_pts > 0 || offer.iptu_years > 0,
    slot: null,
    reason: null,
    submitted_at: new Date().toISOString(),
    resolved_at: null,
    applied_month: null,
  }
  p.my_bid = b
  return b
}

export function withdraw(id: string): MarketBid {
  const p = db().find((x) => x.my_bid?.id === id)
  if (!p || !p.my_bid || p.my_bid.status !== "submitted") throw err(409, "transicao_invalida", "Transição inválida.")
  p.my_bid = { ...p.my_bid, status: "withdrawn" }
  return p.my_bid
}
