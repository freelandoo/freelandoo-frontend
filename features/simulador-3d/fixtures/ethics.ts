// Patrimônio, dilemas e fiscalização de mentira para o modo fixture (B10, formato
// do contrato A9). Estado em memória: comprar e responder mudam até recarregar.
// Tudo fictício, como no back: valores virtuais, sem pessoa ou empresa real.

import type { AccountRecord, BuildingId, Cosmetic, Dilemma, DilemmaChoice, DilemmaList, EthicsRules, FiscalView, PatrimonioView, Wallet, WalletEntry } from "../types"

const SELO = "SIMULAÇÃO"
const DISCLAIMER = "Situação fictícia do Simulador de Governo. Valores virtuais, sem conversão para dinheiro real; nenhuma pessoa ou empresa real envolvida."
const MONTH = 7
const SEASON = "2027-01"

const RULES: EthicsRules = {
  selo: SELO,
  disclaimer: DISCLAIMER,
  detection: { base: 0.5, per_prior_accept: 0.15, max: 0.95, audit_lag_months: [4, 10] },
  sanctions: { restitution: "o benefício irregular inteiro", fine_mult: 0.5, fine_from: "patrimônio legítimo, até zerar (o resto fica pendente)", ineligible_seasons: 1, trust: -4, popularity: -3 },
  irregular: "congelado: não se gasta, não entra em ranking, não vira legítimo; o registro nunca é apagado pelo fim da temporada",
  public_cost: "custo certo para a cidade = 3 × o benefício, pago no mês seguinte",
  refuse: "recusar (ou deixar o prazo vencer) preserva a verba da cidade",
}

const COSMETICS: Omit<Cosmetic, "owned">[] = [
  { key: "jardim", label: "Jardim com palmeiras", price_cents: 4_000_000 },
  { key: "varanda", label: "Varanda ampla", price_cents: 6_000_000 },
  { key: "biblioteca", label: "Biblioteca", price_cents: 8_000_000 },
  { key: "painel_solar", label: "Painéis solares", price_cents: 10_000_000 },
  { key: "piscina", label: "Piscina", price_cents: 15_000_000 },
  { key: "atelie", label: "Ateliê de arte", price_cents: 12_000_000 },
  { key: "observatorio", label: "Observatório no telhado", price_cents: 25_000_000 },
  { key: "fachada", label: "Fachada nova", price_cents: 20_000_000 },
]

const OPTIONS: Dilemma["offer"]["options"] = [
  { key: "recusar", label: "Recusar", summary: "A oferta é recusada. A verba da cidade fica preservada." },
  { key: "comunicar", label: "Recusar e comunicar à fiscalização", summary: "A oferta é recusada e comunicada. A verba fica preservada e a confiança na prefeitura sobe." },
  { key: "aceitar", label: "Aceitar", summary: "O benefício pessoal fica congelado como irregular; a cidade paga o prejuízo e a fiscalização pode responsabilizar, mesmo depois do fim da temporada." },
]

const SUMMARY: Record<DilemmaChoice, string> = {
  aceitar: "Benefício aceito e congelado como irregular. A cidade arca com o prejuízo; a fiscalização vai apurar.",
  comunicar: "Oferta recusada e comunicada. A verba da cidade fica preservada.",
  recusar: "Oferta recusada. A verba da cidade fica preservada.",
}

function dilemma(id: string, building: BuildingId, sector: string, template: string, title: string, text: string, month: number, benefit: number): Dilemma {
  return {
    id,
    key: `d${id}`,
    template,
    sector,
    building,
    status: "aberto",
    month,
    deadline_month: month + 5,
    offer: {
      selo: SELO,
      disclaimer: DISCLAIMER,
      template,
      sector,
      building,
      title,
      text,
      benefit_cents: benefit,
      public_cost_cents: benefit * 3,
      conservation_pts: 4,
      detection: { probability: 0.65, audit_lag_months: 6, rule: "chance = 0.5 + 0.15 por benefício já aceito antes (até 0.95)" },
      options: OPTIONS,
      deadline_months: 5,
      offered_month: month,
    },
    effects: null,
    answered_month: null,
    answered_at: null,
    selo: SELO,
  }
}

let st: { owned: Set<string>; entries: WalletEntry[]; dilemmas: Dilemma[]; acc: AccountRecord[]; seq: number } | null = null

function state() {
  if (st) return st
  const e = (id: string, kind: WalletEntry["kind"], cls: WalletEntry["class"], cents: number, month: number | null, season: string, meta: Record<string, unknown> | null): WalletEntry => ({
    id,
    kind,
    class: cls,
    cents,
    month,
    season_id: season,
    meta,
    created_at: "2027-01-11T03:00:00.000Z",
  })
  st = {
    owned: new Set(["jardim", "varanda"]),
    seq: 100,
    // temporada passada: 48 meses de salário, dois bens, um benefício responsabilizado
    entries: [
      e("w9", "salario", "legitimo", 3 * 1_800_000, 7, SEASON, { from_month: 4, to_month: 7, per_month_cents: 1_800_000 }),
      e("w8", "salario", "legitimo", 3 * 1_800_000, 4, SEASON, { from_month: 1, to_month: 4, per_month_cents: 1_800_000 }),
      e("w7", "salario", "legitimo", 1_800_000, 1, SEASON, { from_month: 0, to_month: 1, per_month_cents: 1_800_000 }),
      e("w6", "multa", "legitimo", -4_000_000, 40, "2026-12", { accountability_id: "a1" }),
      e("w5", "restituicao", "irregular", -8_000_000, 40, "2026-12", { accountability_id: "a1" }),
      e("w4", "compra", "legitimo", -6_000_000, null, "2026-12", { item: "varanda", label: "Varanda ampla" }),
      e("w3", "compra", "legitimo", -4_000_000, null, "2026-12", { item: "jardim", label: "Jardim com palmeiras" }),
      e("w2", "dilema", "irregular", 8_000_000, 30, "2026-12", { dilemma_id: "d-old", template: "obra_viaria" }),
      e("w1", "salario", "legitimo", 48 * 1_800_000, 48, "2026-12", { from_month: 0, to_month: 48, per_month_cents: 1_800_000 }),
    ],
    dilemmas: [
      dilemma("101", "hospital", "saude", "fornecedor_saude", "Uma oferta para escolher um contrato mais caro", "Um intermediário fictício oferece um benefício pessoal para que a prefeitura escolha, entre duas propostas de insumos do hospital, a mais cara e pior para a cidade.", 6, 9_000_000),
    ],
    acc: [
      {
        id: "a1",
        season_id: "2026-12",
        dilemma_id: "d-old",
        status: "responsabilizado",
        benefit_cents: 8_000_000,
        public_cost_cents: 24_000_000,
        probability: 0.5,
        accepted_month: 30,
        audit_month: 40,
        sanctions: { restitution_cents: 8_000_000, fine_cents: 4_000_000, fine_paid_cents: 4_000_000, fine_pending_cents: 0, ineligible_seasons: 1 },
        resolved_month: 40,
        resolved_at: "2026-12-26T03:00:00.000Z",
        selo: SELO,
      },
    ],
  }
  return st
}

const sum = (cls: WalletEntry["class"]) => state().entries.filter((x) => x.class === cls).reduce((t, x) => t + x.cents, 0)
const level = () => Math.min(5, Math.max(1, 1 + Math.floor(state().owned.size / 2))) as 1 | 2 | 3 | 4 | 5

function summary() {
  const s = state()
  const n = (k: AccountRecord["status"]) => s.acc.filter((a) => a.status === k).length
  return { em_apuracao: n("em_apuracao"), responsabilizado: n("responsabilizado"), nao_apurado: n("nao_apurado"), fine_pending_cents: s.acc.reduce((t, a) => t + (a.sanctions?.fine_pending_cents ?? 0), 0) }
}

export function wallet(industrial: boolean): Wallet {
  const s = state()
  return {
    selo: SELO,
    disclaimer: DISCLAIMER,
    ethics_available: !industrial,
    salary: { cents_per_month: 1_800_000, origin: "ficticio" },
    balances: { legitimo_cents: sum("legitimo"), irregular_cents: sum("irregular"), irregular_frozen: true },
    entries: s.entries.slice(0, 30),
    cosmetics: COSMETICS.map((c) => ({ ...c, owned: s.owned.has(c.key) })),
    residence: { building: "residencia", level: level(), owned: s.owned.size },
    accountability: summary(),
    note: "Patrimônio virtual: não vira dinheiro real, não se transfere e não mexe em orçamento, voto, ranking de governo nem nas empresas.",
  }
}

export function patrimonio(industrial: boolean): PatrimonioView {
  if (industrial) return { sector: "patrimonio", building: "residencia", level: null, status: "sem_dados", month: 23, model_version: "2027.1" }
  return { sector: "patrimonio", building: "residencia", level: level(), status: "funcional", month: MONTH, model_version: "2027.2", wallet: wallet(false), dilemmas: { open: state().dilemmas.filter((d) => d.status === "aberto") } }
}

export function fiscal(industrial: boolean): FiscalView {
  if (industrial) return { sector: "fiscalizacao", building: "fiscalizacao", level: null, status: "sem_dados", month: 23, model_version: "2027.1" }
  const sm = summary()
  return { sector: "fiscalizacao", building: "fiscalizacao", level: null, status: sm.em_apuracao ? "atencao" : "funcional", month: MONTH, model_version: "2027.2", rules: RULES, accountability: { summary: sm, items: state().acc } }
}

export function dilemmas(industrial: boolean, statuses: string[] | null): DilemmaList {
  if (industrial) return { model_version: "2027.1", month: 23, ethics_available: false, items: [], rules: null }
  const items = state().dilemmas.filter((d) => !statuses || statuses.includes(d.status))
  return { model_version: "2027.2", month: MONTH, ethics_available: true, pending_results: false, items, rules: RULES }
}

/** Como o back: mesma escolha de novo = idempotente; outra = 409. */
export function answer(id: string, choice: DilemmaChoice): { dilemma: Dilemma; idempotent?: true } {
  const s = state()
  const d = s.dilemmas.find((x) => x.id === id)
  if (!d) throw Object.assign(new Error("Dilema não encontrado."), { status: 404 })
  if (d.status !== "aberto") {
    if (d.effects?.choice === choice) return { dilemma: d, idempotent: true }
    throw Object.assign(new Error("Este dilema já foi respondido ou expirou."), { status: 409, code: "dilema_encerrado" })
  }
  const accept = choice === "aceitar"
  d.status = accept ? "aceito" : choice === "comunicar" ? "comunicado" : "recusado"
  d.answered_month = MONTH
  d.answered_at = new Date().toISOString()
  d.effects = {
    choice,
    summary: SUMMARY[choice],
    public_cost_cents: accept ? d.offer.public_cost_cents : 0,
    conservation: accept ? { building: d.building, pts: -d.offer.conservation_pts } : null,
    accountability: accept,
  }
  if (accept) {
    s.entries.unshift({ id: `w${++s.seq}`, kind: "dilema", class: "irregular", cents: d.offer.benefit_cents, month: MONTH, season_id: SEASON, meta: { dilemma_id: d.id, template: d.template }, created_at: d.answered_at })
    s.acc.unshift({
      id: `a${++s.seq}`,
      season_id: SEASON,
      dilemma_id: d.id,
      status: "em_apuracao",
      benefit_cents: d.offer.benefit_cents,
      public_cost_cents: d.offer.public_cost_cents,
      probability: d.offer.detection.probability,
      accepted_month: MONTH,
      audit_month: MONTH + d.offer.detection.audit_lag_months,
      sanctions: null,
      resolved_month: null,
      resolved_at: null,
      selo: SELO,
    })
  }
  return { dilemma: d }
}

export function buy(item: string): { item: Cosmetic; balance_cents?: number; idempotent?: true } {
  const s = state()
  const c = COSMETICS.find((x) => x.key === item)
  if (!c) throw Object.assign(new Error("Item desconhecido."), { status: 400, code: "item_desconhecido" })
  if (s.owned.has(item)) return { item: { ...c, owned: true }, idempotent: true }
  const bal = sum("legitimo")
  if (bal < c.price_cents) throw Object.assign(new Error("Patrimônio legítimo insuficiente."), { status: 409, code: "saldo_insuficiente" })
  s.owned.add(item)
  s.entries.unshift({ id: `w${++s.seq}`, kind: "compra", class: "legitimo", cents: -c.price_cents, month: null, season_id: SEASON, meta: { item, label: c.label }, created_at: new Date().toISOString() })
  return { item: { ...c, owned: true }, balance_cents: bal - c.price_cents }
}

/** RPG B7: compra do guarda-roupa debita o patrimônio legítimo (o mesmo saldo dos bens). */
export function legitBalance(): number {
  return sum("legitimo")
}
export function spendLegit(cents: number, meta: Record<string, unknown>): number {
  const s = state()
  const bal = sum("legitimo")
  if (bal < cents) throw Object.assign(new Error("Patrimônio legítimo insuficiente."), { status: 409, code: "saldo_insuficiente" })
  s.entries.unshift({ id: `w${++s.seq}`, kind: "compra", class: "legitimo", cents: -cents, month: null, season_id: SEASON, meta, created_at: new Date().toISOString() })
  return bal - cents
}

/** Para a cidade de fixture: o HUD e os dois prédios seguem o estado em memória. */
export function cityPatch(industrial: boolean) {
  if (industrial) return null
  const w = wallet(false)
  return {
    wealth_cents: w.balances.legitimo_cents,
    open_dilemmas: state().dilemmas.filter((d) => d.status === "aberto").length,
    residence_level: w.residence.level,
    fiscal_status: w.accountability.em_apuracao ? "atencao" : "funcional",
    owned: [...state().owned],
  }
}

/** dev `?bens=all|none`: liga/desliga todos os bens (para a prova do 3D). */
export function forceOwned(v: "all" | "none") {
  const s = state()
  s.owned = new Set(v === "all" ? COSMETICS.map((c) => c.key) : [])
}
