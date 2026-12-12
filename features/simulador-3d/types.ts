// Tipos do "Contrato da API v1" do Simulador 3D (GET /politics/simulator/me/city).
// Fonte da verdade: o desenho do simulador 3D; mudou lá, muda aqui.

export const BUILDING_IDS = [
  "prefeitura",
  "hospital",
  "escola",
  "legislativo",
  "praca",
  "bairros",
  "polo_industrial",
  "centro_comercial",
  "imprensa",
  "fiscalizacao",
  "transporte",
  "seguranca",
  "saneamento",
  "rural",
  "residencia",
] as const
export type BuildingId = (typeof BUILDING_IDS)[number]

export type Severity = "info" | "aviso" | "critico"

export type CityAlert = {
  id: string
  severity: Severity
  title: string
  cause: string
  deadline_month: number | null
  /** A6: desde quando está aberto (null nas sessões do 2027.1). */
  since_month?: number | null
}

export type CityBuilding = {
  id: BuildingId
  sector: string
  /** null até o setor abrir (A6); hoje só o hospital tem nível. */
  level: 1 | 2 | 3 | 4 | 5 | null
  /** Hospital: ok|atencao|saturado|sem_dados; setor ainda fechado: em_breve. */
  status: string
  alerts: CityAlert[]
  /** Setor ainda fechado: em que fatia abre. */
  opens_in?: string
}

export type CityHud = {
  role: "prefeito" | "governador" | "presidente"
  month: number
  monthsTotal: number
  /** Resultado acumulado do mandato; null nas sessões do modelo 2027.1 (sem ledger). */
  treasury_cents: number | null
  /** null até a A8. */
  popularity: number | null
  trust: number | null
  rank: number | null
  xp: number
  level: number
  pending_results: boolean
}

export type CitySession = {
  id: string
  cod_municipio: number
  municipio: { nome: string; uf: string }
  season_id?: string
  model_version?: string
}

export type MeCity = {
  session: CitySession | null
  hud: CityHud | null
  buildings: CityBuilding[]
  /** A5: resumo do último dia que mexeu na sessão (null antes do 1º tique). */
  last_tick?: LastTick | null
  /** A7: projetos de empresa ganhos (aparecem no mapa). */
  market_projects?: MarketProjectWon[]
}

export type MarketProjectWon = {
  id: string
  key: string
  type: { key: string; label: string } | string
  label: string
  sector: string
  building: BuildingId
  company: { id: string; name: string; selo: string }
  phase: "contratado" | "licenciamento" | "obra" | "rampa" | "operacao"
  progress: number
  since_month: number
  operating_from: number | null
  jobs: number
  jobs_now: number
  capex_cents: number
  residual_value_cents: number | null
  offer?: unknown
}

// ── GET /me/sector/:sector (A3: só "saude") ──────────────────────────────────

export type MetricColor = "green" | "yellow" | "red" | "gray"

export type SectorMetric = {
  key: string
  label: string
  unit: string | null
  value: number | null
  start: number | null
  origin: "oficial" | "simulado" | null
  color: MetricColor
  direction: "higher" | "lower" | null
  rule: { green: number; yellow: number } | null
  period: number | string | null
  source: string | null
}

export type SectorAction = {
  key: string
  label: string
  cost_initial_cents: number
  cost_recurring_cents: number
  setup_months: number
  lag_months: number
  effects: { metric: string; bands?: number; pct?: number; points?: number; pct_per_month?: number; lag_months: number; ramp_months: number; capacity_bound?: boolean }[]
  requires_law: boolean
  active: boolean
  since_month: number | null
}

export type SectorInfo = { key: string; label: string; unit: string | null; value: number | null; origin: string | null; color: "gray"; period: number | string | null; source: string | null }

export type Neighborhood = { id: string; label: string; pop: number; values: Record<string, number | null>; quality: number | null; level: 1 | 2 | 3 | 4 | 5 | null; origin: "simulado" }

export type SectorView = {
  month: number
  model_version: string
  sector: string
  building: BuildingId
  level: 1 | 2 | 3 | 4 | 5 | null
  status: string
  metrics: SectorMetric[]
  /** A6: qualidade 0–1 do setor (null sem dado). */
  quality?: number | null
  conservation?: { value: number; start: number; origin: "estimado"; decay_per_month: number; low: number; critical: number } | null
  info?: SectorInfo[]
  neighborhoods?: { items: Neighborhood[]; reconciliation: { pop_total: number; pop_sum: number; metrics: Record<string, { city: number; weighted_mean: number } | null> }; note: string }
  context?: { kind: string; href: string }
  /** Só a saúde traz capacidade e demanda. */
  capacity?: {
    beds: number | null
    beds_per_1000: number | null
    origin: string | null
    aps_coverage_pct: number | null
    aps_people: number | null
    factor: number | null
  }
  demand?: {
    admissions_year: number | null
    admissions_origin: string | null
    avg_stay_days: number | null
    beds_needed: number | null
    occupancy: number | null
    target_occupancy: number
    origin: "estimado" | "simulado"
  }
  budget: {
    envelope?: string
    share_pct: number
    base_share_pct?: number
    floor_pct: number | null
    monthly_cents: number
    base_estimated: boolean
    shared_with?: string[]
  }
  actions: SectorAction[]
  actions_available: boolean
  alerts: CityAlert[]
}

// ── POST /me/preview ─────────────────────────────────────────────────────────

export type PreviewChanges = {
  shares?: Record<string, number>
  taxDelta?: number
  programs?: string[]
  actions?: string[]
}

export type PreviewResult = {
  model_version: string
  months: number
  month_from: number
  month_to: number
  deltas: { key: string; unit: string | null; baseline: number | null; scenario: number | null; delta: number | null }[]
  score: { baseline: number; scenario: number; delta: number }
  treasury_after_cents: number | null
  treasury_baseline_cents: number | null
  violations: { code: string; severity: "bloqueia" | "penaliza" | "aviso"; message: string; months?: number }[]
  assumptions?: unknown
}

// ── GET /ranking e GET /me/result (A2) ───────────────────────────────────────

export type RankingScope = "nacional" | "uf" | "cidade"

export type RankingItem = {
  position: number
  score: number
  /** Nota antes das penalidades; pode vir null em sessões antigas. */
  gross: number | null
  month: number
  model_version: string
  audit_hash: string
  municipio: { cod: number; nome: string; uf: string }
  player: { username: string; display_name: string; avatar_url: string | null }
}

export type RankingPage = {
  season: string
  scope: RankingScope
  uf: string | null
  ibge: number | null
  page: number
  limit: number
  has_more: boolean
  tiebreak: string[]
  items: RankingItem[]
}

export type SeasonResult = {
  season: { id: string; starts_at?: string; ends_at?: string; model_version?: string }
  final: boolean
  month: number
  months: number
  municipio: { cod: number; nome: string; uf: string }
  model_version: string
  seed: string
  score: number
  gross: number | null
  penalty: number
  penalties: { total: number; kinds: Record<string, number> }
  /** Componente → impacto em faixas (null = sem dado, não pontua). */
  components: Record<string, number | null>
  auditHash: string
  positions: Record<RankingScope, number | null>
  totals: Record<RankingScope, number>
}

// ── Legislativo (A4): GET/POST /me/proposals ─────────────────────────────────

export type ProposalKind = "pl" | "orcamento" | "ato"
export type ProposalStatus =
  | "draft"
  | "generated"
  | "submitted"
  | "frozen"
  | "validating"
  | "approved"
  | "rejected"
  | "amended"
  | "accepted"
  | "executing"
  | "completed"
  | "cancelled"

export type ProposalChanges = {
  shares?: Record<string, number>
  taxDelta?: number
  programs?: string[]
  actions?: string[]
  programs_off?: string[]
  actions_off?: string[]
}

export type ProposalItem = {
  key: string
  label: string
  cost_initial_cents: number
  cost_recurring_cents: number
  setup_months: number
  lag_months: number
  requires_law: boolean
  off?: boolean
}

export type ProposalDocument = {
  selo: string
  tipo: string
  codigo: string
  numero: number
  revisao: number
  emenda_de?: string
  casa: string | null
  autor: { cargo: string; municipio: string }
  temporada: string
  mes_simulado: number
  setor: string
  ementa: string
  artigos: { numero: number; texto: string }[]
  justificativa: string
  valores: {
    custo_inicial_cents: number
    custo_mensal_cents: number
    itens: ProposalItem[]
    envelopes: { key: string; label: string; from: number; to: number; delta_monthly_cents: number }[]
    tributo: { from: number; to: number } | null
  }
}

export type GateCode = "competencia" | "conflito" | "piso_educacao" | "piso_saude" | "orcamento_valido" | "caixa"

export type ProposalOpinion = {
  result: "approved" | "rejected" | "amended"
  month: number
  model_version: string
  gates: { code: GateCode; ok: boolean; message: string }[]
  score: {
    total: number
    threshold: number
    amend_floor: number
    components: { key: "viabilidade" | "magnitude" | "coerencia" | "apoio"; value: number; weight: number; origin: string; why: string }[]
  } | null
  reasons: string[]
  capacity: { cash_cents: number; credit_cents: number; reserved_cents: number; available_cents: number; committed_before_cents: number }
  cost?: unknown
  route?: string
  hash: string
}

export type Proposal = {
  id: string
  number: number
  code: string
  kind: ProposalKind
  sector: string
  status: ProposalStatus
  changes: ProposalChanges
  document: ProposalDocument
  document_hash: string
  revision: number
  revisions: { revision: number; hash: string; at: string }[]
  amendment: { changes: ProposalChanges; document: ProposalDocument; hash: string; proposed_at: string; accepted_at?: string | null } | null
  opinion: ProposalOpinion | null
  trail: { from: string | null; to: string; at: string; month: number; note?: string }[]
  cost_initial_cents: number
  cost_monthly_cents: number
  created_month: number
  executed_month: number | null
  submitted_at: string | null
  voted_at: string | null
  created_at: string
}

export type ProposalReserve = {
  cash_cents: number
  credit_cents: number
  reserved_cents: number
  available_cents: number
  provisional_cents: number
}

export type ProposalList = {
  model_version: string
  legislative_available: boolean
  month: number
  items: Proposal[]
  reserve: ProposalReserve | null
}

// ── Tique da meia-noite (A5) + A6/A7/A8: last_tick e GET /tick ───────────────

export type LastTick = {
  date: string
  at: string
  from_month: number
  to_month: number
  voted: { id: string; code: string; result: "approved" | "rejected" | "amended" }[]
  completed: { id: string; code: string }[]
  alerts: { building: BuildingId; id: string; severity: "aviso" | "critico"; title: string }[]
  closed: boolean
  resolved?: { building: BuildingId; id: string; title: string }[]
  market_won?: { id: string; key: string; label: string; company: string; building: BuildingId }[]
  events?: { id: string; kind: "reclamacao" | "crise" | "elogio" | "oportunidade"; title: string; building: BuildingId | null }[]
  population?: { popularity: number | null; trust: number | null; popularity_delta: number | null; trust_delta: number | null } | null
  news?: { date: string; headline: string } | null
}

export type TickStatus = {
  season_id: string
  date: string
  status: "aguardando" | "processando" | "publicado"
  phase: null | "sessoes" | "ranking" | "publicado"
  started_at: string | null
  finished_at: string | null
  deadline_at: string
  late: boolean
  counts: Record<string, number>
}
