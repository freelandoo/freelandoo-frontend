// As chamadas da plataforma Política. Vão DIRETO no Railway
// (`getPublicBackendUrl`): o limitador `politics` do backend precisa do IP de
// quem navega (pelo proxy da Vercel todo mundo teria o IP dela) e cada batida
// no proxy seria invocação cobrada. O feed continua pelos proxies de
// comunidade de sempre (`/api/communities/...`), como no Games.

import { getPublicBackendUrl } from "@/lib/backend-public"
import { getToken } from "@/lib/auth"
import type { StatusColor } from "./politica-ui"

export type Muni = {
  cod_municipio: number
  nome: string
  uf: string
  nome_rgi?: string
  nome_rgint?: string
  overall_color?: StatusColor | null
  n_green?: number
  n_yellow?: number
  n_red?: number
  n_gray?: number
  position?: number
}

export type Residence = {
  cod_municipio: number
  nome: string
  uf: string
}

/**
 * "Minha cidade" = Estado + Município do PERFIL (Editar perfil). `residence`
 * é o município do IBGE que casou com eles; `profile` é o que a pessoa gravou
 * (para dizer "o seu perfil diz X, e não achamos" sem chutar).
 */
export type ResidenceState = {
  residence: Residence | null
  profile: { estado: string | null; municipio: string | null }
}

/** Onde se troca a cidade: o modal "Editar perfil" da conta. */
export const EDIT_PROFILE_HREF = "/account?edit=1"

export type YearValue = { value: number; year: number } | null

export type IndicatorView = {
  key: string
  label: string
  unit: string
  value: number | null
  year: number | null
  color: StatusColor | null
  direction: "higher" | "lower" | "none"
  rule: { green: number; yellow: number; version: number } | null
  method: string
  source: { key: string; name: string; status: "active" | "needs_key" | "pending" | "no_national_source" | "no_state_source"; url: string } | null
  source_ref: string | null
}

export type AreaView = {
  key: string
  label: string
  in_overall: boolean
  color: StatusColor
  indicators: IndicatorView[]
}

export type SpendingItem = {
  key: string
  label: string
  /** "brl" (despesa liquidada) ou outra unidade (ex.: "people", contagem da MUNIC), com ano próprio. */
  unit?: string
  year?: number | null
  value: number | null
  pct_receita: number | null
  emendas: { value: number | null; reason: string }
  available: boolean
  note: string | null
  source: { name: string; status: string; url: string } | null
}

export type CityStatus = {
  municipio: Muni
  updated_at: string | null
  overall: { color: StatusColor; counts: Record<StatusColor, number> }
  header: Record<
    "populacao" | "pib" | "pib_pc" | "produtividade" | "receita_total" | "receita_propria" | "transferencias" | "emendas_especiais",
    YearValue
  >
  areas: AreaView[]
  spending: { year: number | null; receita_total: number | null; items: SpendingItem[] }
  amendments: {
    especial: YearValue
    pct_das_transferencias_uniao: number | null
    pct_da_receita: number | null
    by_area: { area: string; value: number; pct: number | null }[]
    detalhado_disponivel: boolean
    pendente: string | null
  }
  subsidies: {
    despesa_realizada: { subvencoes_economicas: YearValue; subvencoes_sociais: YearValue }
    receita_renunciada: { value: null; reason: string; source: string }
  }
  disclaimer: string
}

export type Topic = { key: string; label: string }

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken()
  const r = await fetch(`${getPublicBackendUrl()}/politics${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    cache: "no-store",
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) {
    const err = new Error((data as { error?: string })?.error || `HTTP ${r.status}`) as Error & { status?: number }
    err.status = r.status
    throw err
  }
  return data as T
}

export const politicsApi = {
  platform: () => call<{ community: { id_profile: string; display_name: string | null } }>("/platform"),
  topics: () => call<{ topics: Topic[] }>("/topics"),
  myResidence: () => call<ResidenceState>("/me/municipio"),
  search: (q: string, uf: string | null, offset = 0) => {
    const sp = new URLSearchParams({ limit: "20", offset: String(offset) })
    if (q) sp.set("q", q)
    if (uf) sp.set("uf", uf)
    return call<{ items: Muni[]; has_more: boolean }>(`/municipios?${sp.toString()}`)
  },
  municipio: (cod: string | number) => call<CityStatus>(`/municipios/${encodeURIComponent(String(cod))}`),
  ranking: (uf: string | null, offset = 0) => {
    const sp = new URLSearchParams({ limit: "50", offset: String(offset) })
    if (uf) sp.set("uf", uf)
    return call<{ items: Muni[]; has_more: boolean; disclaimer: string }>(`/ranking?${sp.toString()}`)
  },
  simulator: () =>
    call<{
      status: string
      name: string
      season: { realDays: number; simulatedYears: number }
      levels: { level: number; key: string; label: string; territory: string; competences: string[] }[]
      starting_municipio: Residence | null
      rules: string[]
    }>("/simulator"),
}
