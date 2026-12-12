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
}

export type CityBuilding = {
  id: BuildingId
  sector: string
  level: 1 | 2 | 3 | 4 | 5
  status: string
  alerts: CityAlert[]
}

export type CityHud = {
  role: "prefeito" | "governador" | "presidente"
  month: number
  monthsTotal: number
  treasury_cents: number
  popularity: number
  trust: number
  rank: number | null
  xp: number
  level: number
  pending_results: boolean
}

export type CitySession = {
  id: string
  cod_municipio: number
  municipio: { nome: string; uf: string }
}

export type MeCity = {
  session: CitySession | null
  hud: CityHud | null
  buildings: CityBuilding[]
}
