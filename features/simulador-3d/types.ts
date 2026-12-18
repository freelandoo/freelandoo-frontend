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
  /** A9: patrimônio virtual legítimo do usuário (null no 2027.1). */
  wealth_cents?: number | null
  /** A9: dilemas éticos abertos na sessão. */
  open_dilemmas?: number
  /** RPG A1 (só acréscimo). */
  role_label?: string
  place?: { kind: "municipal" | "estadual" | "distrital" | "federal"; nome: string; uf: string | null; label: string } | null
  player?: { username: string; display_name: string | null; avatar_url: string | null } | null
  xp_level_start?: number
  xp_next_level?: number | null
  xp_progress?: number
  popularity_bar?: number | null
  trust_bar?: number | null
  ranking?: { scope: "nacional"; position: number; total: number; uf?: { position: number; total: number } | null; cidade?: { position: number; total: number } | null } | null
}

export type CitySession = {
  id: string
  cod_municipio: number
  municipio: { nome: string; uf: string }
  season_id?: string
  model_version?: string
  /** A11: cargo da sessão, o órgão dele e (governador/presidente) o ente e o que é oficial × laboratório. */
  role?: CareerRole
  office?: SimOffice | null
  ente?: EnteRef | null
  coverage?: SimCoverage | null
}

// ── Governador e presidente (A11) ────────────────────────────────────────────

export type Esfera = "municipal" | "estadual" | "distrital" | "federal"

export type EnteRef = { cod: number; uf: string; nome: string; label: string; esfera: string }

export type SimOffice = {
  role: CareerRole
  label: string
  esfera: Esfera
  ente: EnteRef | null
  casa: string
  autor: string
  ato: string
  tributo: string
  market: boolean
  restricoes: string[]
  selo: string
}

export type SimCoverage = { official: string[]; missing: string[]; estimated_envelopes: string[]; lab: boolean; note: string }

export type RegionMetric = {
  key: string
  label: string
  unit: string | null
  value: number | null
  period: number | string | null
  origin: "oficial" | null
  color: MetricColor
  source: string | null
  source_ref: string | null
}

export type RegionUf = {
  cod: number
  uf: string
  nome: string
  regiao: string
  status: "ok" | "sem_dados" | "nao_carregado"
  populacao: number | null
  receita_total: { value: number; period: number | string } | null
  resultado: { value: number; period: number | string } | null
  pessoal_rcl: { value: number; period: number | string } | null
  origin: "oficial" | null
}

export type RegionCompetence = {
  role: CareerRole
  label: string
  esfera: Esfera
  areas: string[]
  casa: string
  ato: string
  tributo: string
  market: boolean
  restricoes: string[]
  forbidden_actions: { key: string; label: string }[]
  forbidden_programs: { key: string; label: string }[]
  df?: unknown
}

export type RegionView = {
  selo: string
  disclaimer: string
  season: string
  model_version: string
  role: CareerRole
  role_label: string
  office: SimOffice
  own_ente: EnteRef | null
  selected: {
    ente: EnteRef & { regiao: string }
    year: number | string | null
    fetched_at: string | null
    metrics: RegionMetric[]
    status: "ok" | "sem_dados" | "indisponivel"
    error?: { code?: string; message: string }
    governs: boolean
    can_act: boolean
  }
  selector: { enabled: boolean; note: string; ufs: RegionUf[] }
  coverage: SimCoverage | null
  mutations: { allowed: boolean; scope: string; note: string }
  competences: RegionCompetence[]
  rules?: unknown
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
  /** A11: fora da esfera do cargo = bloqueada (aparece, não some). */
  competence?: { allowed: boolean; reason: string | null }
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
  /** RPG A3 (só acréscimo; ausente até a A3 publicar). */
  summary?: SectorSummary | null
  cards?: InvestCard[]
}

export type SectorIndicator = { key: string; label_key: string; label?: string; value: number | null; max: number | null; unit: "pontos" | "cents" | "pct" | "texto"; trend: "melhorando" | "estavel" | "piorando" | null }
export type SectorSummary = {
  indicators: SectorIndicator[]
  budget_cents_year: number | null
  invested_cents: number | null
  debt_cents: number | null
  trend: "melhorando" | "estavel" | "piorando" | null
  priority: { kind: "problema" | "oportunidade"; severity: string; text_key: string; text_fallback: string } | null
  development: { points: number; level_start: number; next_level: number | null; level: number; label: string; last_change: { dir: "sobe" | "cai"; cause_key: string; month: number } | null } | null
}
export type InvestCard = {
  key: string
  label: string
  illustration_key: string | null
  cost_initial_cents: number
  cost_recurring_cents: number
  impact: { metric: string; delta: number; projecao: true; label?: string }[]
  months_to_effect: number | null
  locked: boolean
  locked_reason: string | null
  free_budget_cents: number | null
  competence?: { allowed: boolean; reason: string | null }
  requires_law: boolean
  active?: boolean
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
  /** A11: governador/presidente trazem o ente governado. */
  ente?: { cod: number; nome: string; uf: string } | null
}

export type RankingPage = {
  season: string
  /** A11: ranking por cargo (padrão prefeito). */
  role?: CareerRole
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
  /** A9: salário fictício lançado, dilemas novos, vencidos e auditorias que saíram. */
  ethics?: { salary_cents: number; dilemmas: { id: string; title: string; building: BuildingId; deadline_month: number }[]; expired: number; audits: { id: string; status: AccountStatus }[] } | null
  /** A10: XP ganho no tique (marcos validados) e o total da carreira. */
  career?: { xp_gained: number; items: { kind: CareerXpKind; code: string; xp: number; label: string }[]; xp: number; level: number } | null
  /** RPG A4: setores que mudaram de nível de desenvolvimento no tique (efeito da B8). */
  development?: DevelopmentChange[] | null
}
export type DevelopmentChange = { building: BuildingId; from: number; to: number; dir: "sobe" | "cai"; cause_key: string | null }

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

// ── Mercado de empresas (A7): GET /me/market, POST /me/market/bids ───────────

export type MarketFactor = "porte" | "agua" | "saneamento" | "qualificacao" | "emprego" | "logistica" | "energia" | "fiscal" | "terreno"

export type MarketOffer = {
  infra_cents: number
  training_monthly_cents: number
  iss_cut_pts: number
  iptu_years: number
  land: boolean
  local_hiring_pct: number
}

export type MarketFit = {
  score: number
  fit: number
  compatible: boolean
  eliminated: { factor: MarketFactor; label: string; min: number; value: number | null; reason: "sem_dado" | "abaixo_do_minimo" | "terreno_exigido" }[]
  missing: string[]
  factors: Partial<Record<MarketFactor, { label: string; value: number | null; origin: "oficial" | "simulado" | "estimado" | "oferta" | "sem_dado" }>>
}

export type MarketBid = {
  id: string
  project_id: string
  status: "submitted" | "withdrawn" | "won" | "lost" | "frustrated"
  offer: MarketOffer
  revision: number
  evaluation: {
    fit: number
    net: number
    invite_bonus: number
    score: number
    min_score: number
    compatible: boolean
    eliminated: MarketFit["eliminated"]
    missing: string[]
    package_value_cents: number
    factors: MarketFit["factors"]
    cost: { upfront_cents: number; monthly_cents: number; months: number; renuncia_year_cents: number }
    month: number
  }
  feedback: { message: string; counter: { infra_cents: number } | null }
  invited: boolean
  requires_law: boolean
  slot: number | null
  reason: "vaga" | "nota_menor" | "incompativel" | "temporada_encerrada" | "municipio_ja_contemplado" | "sem_caixa" | "renuncia_sem_compensacao" | null
  submitted_at: string
  resolved_at: string | null
  applied_month: number | null
}

export type MarketProject = {
  id: string
  key: string
  type: { key: string; label: string }
  sector: string
  sector_label: string
  building: "polo_industrial" | "centro_comercial"
  company: { id: string; name: string; sector: string; selo: string; size: string; prefers?: string }
  capex_cents: number
  jobs: number
  jobs_build: number
  demands: { energia_mw: number; agua_m3_dia: number; caminhoes_dia: number; terreno_ha: number; qualificacao: string }
  months: { licenciamento: number; obra: number; rampa: number }
  tax_year_cents: number
  externalities: string[]
  needs_land: boolean
  slots: number
  window: { opens_at: string; closes_at: string; status: "em_breve" | "aberta" | "encerrada" }
  criteria: { eliminatory: { factor: MarketFactor; label: string; min: number }[]; weights: Partial<Record<MarketFactor, number>>; min_score: number }
  fit: MarketFit
  invited: boolean
  invitation: { message: string } | null
  bids_count: number
  my_bid: MarketBid | null
  result: { resolved_at: string; slots: number; filled: number; candidates: number; compatible: number; reclassified: number; winners: { slot: number; score: number; municipio: { cod: number; nome: string; uf: string } }[]; rule: string } | null
}

export type MarketView = {
  model_version: string
  season_id: string
  month: number
  months: number
  market_available: boolean
  /** A11: governador/presidente → "mercado_indisponivel_no_cargo". */
  reason?: string
  legal: { iss_base_pct: number; iss_min_pct: number; iptu_years_max: number; infra_max_capex_pct: number; training_max_capex_pct: number; local_hiring_max_pct: number }
  limits: { max_open_bids: number; max_revisions: number }
  projects: MarketProject[]
  my_projects: MarketProjectWon[]
}

// ── População e imprensa (A8): GET /me/news, setores lazer e imprensa ────────

export type EventSource = { kind: "alerta" | "proposta" | "mercado" | "dilema" | "fiscalizacao"; ref: string; href: string | null } | null

export type PopEvent = {
  id: string
  key: string
  kind: "reclamacao" | "crise" | "elogio" | "oportunidade"
  sector: string | null
  building: BuildingId | null
  priority: 1 | 2 | 3
  title: string
  cause: string
  status: "aberto" | "resolvido" | "informativo"
  month: number
  date: string
  resolved_month: number | null
  resolved_date: string | null
  source: EventSource
  effects: { popularity: number; trust: number; record?: number }
  selo: string
}

export type NewsItem = {
  id: string
  event_key: string
  kind: PopEvent["kind"]
  sector: string | null
  building: BuildingId | null
  priority: number
  title: string
  body: string
  quote: { npc: string; role: string; place: string; text: string; ficticio: true } | null
  source: EventSource
  month: number | null
}

export type NewsColumn = { value: number; delta: number } | null

export type NewsEdition = {
  selo: string
  disclaimer: string
  paper: string
  date: string
  month: number
  city: string
  headline: { title: string; body: string; kind: string; source: EventSource; event_key: string | null }
  items: NewsItem[]
  columns: { popularity: NewsColumn; trust: NewsColumn; governability: NewsColumn }
  pulse: string | null
  hash: string
}

export type PopulationAttrs = { popularity: number; trust: number; governability: number; business_credibility: number; efficiency: number; reputation: number }

export type NewsView = {
  model_version: string
  month: number
  selo: string
  disclaimer: string
  pending_results: boolean
  news_available: boolean
  population: PopulationAttrs | null
  editions: NewsEdition[]
  open_events: PopEvent[]
}

export type LazerView = {
  sector: "lazer"
  building: "praca"
  level: 1 | 2 | 3 | 4 | 5 | null
  status: string
  month?: number
  model_version?: string
  population: {
    available: boolean
    attributes: { key: string; label: string; value: number | null; origin: string }[]
    components: { key: string; label: string; value: number | null; origin: string; why: string }[]
    note: string
  }
  events: { open: PopEvent[]; recent: PopEvent[] }
}

// ── Patrimônio virtual, ética e fiscalização (A9) ───────────────────────────

export type AccountStatus = "em_apuracao" | "responsabilizado" | "nao_apurado"
export type DilemmaChoice = "recusar" | "comunicar" | "aceitar"
export type DilemmaStatus = "aberto" | "aceito" | "recusado" | "comunicado" | "expirado"

export type EthicsRules = {
  selo: string
  disclaimer: string
  detection: { base: number; per_prior_accept: number; max: number; audit_lag_months: [number, number] }
  sanctions: { restitution: string; fine_mult: number; fine_from: string; ineligible_seasons: number; trust: number; popularity: number }
  irregular: string
  public_cost: string
  refuse: string
}

export type WalletEntry = {
  id: string
  kind: "salario" | "dilema" | "restituicao" | "multa" | "compra"
  class: "legitimo" | "irregular"
  cents: number
  month: number | null
  season_id: string
  meta: Record<string, unknown> | null
  created_at: string
}

export type Cosmetic = { key: string; label: string; price_cents: number; owned: boolean }

export type AccountSummary = { em_apuracao: number; responsabilizado: number; nao_apurado: number; fine_pending_cents: number }

export type Wallet = {
  selo: string
  disclaimer: string
  ethics_available?: boolean
  salary: { cents_per_month: number; origin: "ficticio" } | null
  balances: { legitimo_cents: number; irregular_cents: number; irregular_frozen: true }
  entries: WalletEntry[]
  cosmetics: Cosmetic[]
  residence: { building: "residencia"; level: 1 | 2 | 3 | 4 | 5; owned: number }
  accountability: AccountSummary
  note?: string
}

export type DilemmaOffer = {
  selo: string
  disclaimer: string
  template: string
  sector: string
  building: BuildingId
  title: string
  text: string
  benefit_cents: number
  public_cost_cents: number
  conservation_pts: number
  detection: { probability: number; audit_lag_months: number; rule: string }
  options: { key: DilemmaChoice; label: string; summary: string }[]
  deadline_months: number
  offered_month: number
}

export type Dilemma = {
  id: string
  key: string
  template: string
  sector: string
  building: BuildingId
  status: DilemmaStatus
  month: number
  deadline_month: number
  offer: DilemmaOffer
  effects: { choice: DilemmaChoice; summary: string; public_cost_cents: number; conservation: { building: BuildingId; pts: number } | null; accountability: boolean } | null
  answered_month: number | null
  answered_at: string | null
  selo: string
}

export type DilemmaList = { model_version: string; month: number; ethics_available: boolean; pending_results?: boolean; items: Dilemma[]; rules: EthicsRules | null }

export type AccountRecord = {
  id: string
  season_id: string
  dilemma_id: string
  status: AccountStatus
  benefit_cents: number
  public_cost_cents: number
  probability: number
  accepted_month: number
  audit_month: number
  sanctions: { restitution_cents: number; fine_cents: number; fine_paid_cents: number; fine_pending_cents: number; ineligible_seasons: number } | null
  resolved_month: number | null
  resolved_at: string | null
  selo: string
}

/** GET /me/sector/patrimonio (residência). */
export type PatrimonioView = {
  sector: "patrimonio"
  building: "residencia"
  level: 1 | 2 | 3 | 4 | 5 | null
  status: string
  month?: number
  model_version?: string
  wallet?: Wallet
  dilemmas?: { open: Dilemma[] }
}

/** GET /me/sector/fiscalizacao. */
export type FiscalView = {
  sector: "fiscalizacao"
  building: "fiscalizacao"
  level: null
  status: string
  month?: number
  model_version?: string
  rules?: EthicsRules
  accountability?: { summary: AccountSummary; items: AccountRecord[] }
}

// ── Carreira (A10): XP, conquistas, mandatos, cargos e card ─────────────────

export type CareerXpKind = "marco" | "conquista" | "trofeu"
export type CareerRole = "prefeito" | "governador" | "presidente"
export type CareerVisibility = "publico" | "privado"

export type CareerPromo = {
  id: string
  season_id: string
  for_season: string
  category: "governador" | "presidente"
  status: "promovido" | "sem_elegiveis" | "anulado"
  position: number | null
  score: number | null
  skipped_ineligible: number
  rule: string
  note: string | null
  created_at: string
}

export type CareerTitle = { key: string; role: CareerRole; season: string; from_season: string; label: string }

export type CareerAchievement = {
  code: string
  kind: "conquista" | "trofeu"
  scope: "conta" | "temporada"
  xp: number
  label: string
  description: string
  earned: boolean
  times: number
  last: { season_id: string; at: string } | null
}

export type CareerMandate = {
  session_id: string
  season_id: string
  role: CareerRole
  role_label: string
  period: { starts_at: string; ends_at: string; months: number }
  municipio: { cod: number; nome: string; uf: string }
  model_version: string
  final: boolean
  month: number
  initial: { populacao: number | null; receita_anual: number | null; origin: "oficial" }
  result: { score: number | null; gross: number | null; audit_hash: string | null; cash_cents: number | null; penalties: number | null; origin: "simulado"; position: number | null; total: number | null; eligible: boolean | null }
  sources: string[]
  decisions: { id: string; code: string; kind: string; sector: string | null; status: string }[]
  selo: string
}

export type OfficeHolder =
  | { npc: true; role: CareerRole; label: string; name: string; season: string; from_season: string; selo: string; note: string }
  | {
      npc: false
      role: CareerRole
      label: string
      season: string
      from_season: string
      position: number | null
      score: number | null
      selo: string
      player: { username: string; display_name: string | null; avatar_url: string | null } | { private: true }
    }

export type Offices = { season: string; selo: string; disclaimer: string; governador: OfficeHolder; presidente: OfficeHolder; promotions?: CareerPromo[]; rules?: unknown }

export type CareerRules = {
  selo: string
  xp: { code: string; label: string; xp: number; cap_per_season: number }[]
  achievements: { code: string; kind: string; scope: string; xp: number; label: string; description: string }[]
  level: { formula: string; max: number }
  not_counted: string[]
  cosmetic: string
  promotion: { rule: string; tiebreak: string[]; ineligible: string; none: string }
}

export type CareerView = {
  selo: string
  disclaimer: string
  career_available: boolean
  profile: {
    xp: number
    level: number
    level_start_xp: number
    next_level_xp: number | null
    progress: number
    visibility: CareerVisibility
    titles: CareerTitle[]
    role: CareerRole
    role_label: string
    granted_role: { role: CareerRole; season: string; from_season: string } | null
    next_role: { role: CareerRole; season: string; from_season: string } | null
    mandates_done: number
    promotions: CareerPromo[]
  }
  eligibility: { season: string; eligible: boolean; reason: null | "responsabilizado"; accountability_id?: string; until_season?: string }
  season: { id: string; milestones: { code: string; label: string; xp: number; cap: number; used: number }[] } | null
  achievements: CareerAchievement[]
  recent: { id: string; kind: CareerXpKind; code: string; xp: number; season_id: string; month: number | null; label: string; meta: unknown; created_at: string }[]
  mandates: CareerMandate[]
  offices: Offices | null
  rules: CareerRules
}

export type ShareKind = "temporada" | "conquista" | "carreira"

export type ShareCard = {
  token: string
  href: string
  selo: string
  disclaimer: string
  kind: ShareKind
  title: string
  lines: string[]
  season: string | null
  created_at: string
  player?: { username: string; display_name: string | null; avatar_url: string | null }
}

export type PublicCareer = {
  selo: string
  disclaimer: string
  player: { username: string; display_name: string | null; avatar_url: string | null }
  xp: number
  level: number
  role: CareerRole
  role_label: string
  titles: CareerTitle[]
  visibility: CareerVisibility
  achievements: { code: string; kind: "conquista" | "trofeu"; label: string | null; season_id: string | null; at: string }[]
  mandates: { season_id: string; role: CareerRole; municipio: { cod: number; nome: string; uf: string }; model_version: string; score: number | null; position: number | null; total: number | null; selo: string }[]
}

// ── RPG A2: acontecimentos do mundo (balões) ─────────────────────────────────
export type WorldSeverity = "grave" | "atencao" | "melhora" | "info"
export type WorldEvent = {
  id: string
  group_key: string
  building: BuildingId
  sector: string | null
  severity: WorldSeverity
  kind: string
  text_key: string
  text_fallback: string | null
  params: Record<string, string | number | null> & { title?: string; cause?: string }
  since_month: number | null
  valid_until_month: number | null
  href_sector: string | null
}
export type WorldEvents = { model_version?: string; month?: number; pending_results?: boolean; events: WorldEvent[] }

// ── RPG A5: atributos do mandato ─────────────────────────────────────────────
export type AttributeKey = "popularidade" | "confianca" | "gestao_financeira" | "gestao_pessoas" | "eficiencia" | "negociacao" | "governabilidade"
export type MandateAttribute = { key: AttributeKey; label_key: string; value: number | null; bar: number | null; delta_recent: number | null }
export type AttributeLedgerRow = { key: AttributeKey; delta: number; reason_key: string; text_fallback: string; params?: Record<string, unknown> | null; event_id: string | null; month: number }
export type AttributesView = { model_version?: string; month?: number; attributes: MandateAttribute[]; ledger: AttributeLedgerRow[] }

// ── RPG A8: guarda-roupa (GET /me/wardrobe; peças GLB modulares da A9) ──────
/** Slots do personagem modular: 1 GLB por slot (acessório é desenhado em código). */
export type WardrobeSlot = "cabeca" | "tronco" | "calca" | "tenis" | "acessorio"
export type WardrobeStyle = "casual" | "social" | "esportivo" | "executivo"
export type WardrobeItem = {
  key: string
  slot: WardrobeSlot
  style: WardrobeStyle
  label: string
  label_key?: string | null
  price_cents: number
  for_sale?: boolean
  tier?: "basico" | "fino" | "premium"
  glb_url: string | null
  glb_hash: string | null
  thumb_url: string | null
  owned: boolean
  /** Acessório em código: cor e desenho (relogio, oculos, oculos_sol). Nas peças GLB, `variant` = nome da peça. */
  color?: string | null
  variant?: string | null
}
/** Rosto, barba e corte vêm da peça da cabeça; a aparência só tinge pele e cabelo. */
export type AppearanceKey = "skin" | "hair_color"
export type Appearance = Record<AppearanceKey, string>
export type AppearanceOption = { key: string; label: string; color?: string | null }
export type WardrobeView = {
  /** Patrimônio pessoal legítimo (o mesmo da carteira); null = sem carteira. */
  balance_cents: number | null
  slots?: WardrobeSlot[]
  required_slots?: WardrobeSlot[]
  /** Esqueleto com o clipe idle; as peças seguem os ossos dele pelo nome. null = sem GLB (manequim). */
  skeleton?: { glb_url: string; glb_hash: string; clips: string[] } | null
  items: WardrobeItem[]
  /** Item equipado por slot (null = vazio). */
  equipped: Partial<Record<WardrobeSlot, string | null>>
  appearance: Appearance
  appearance_options: Record<AppearanceKey, AppearanceOption[]>
}
