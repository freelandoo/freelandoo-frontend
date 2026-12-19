// features/meu-mundo/buildings.ts — lore v2 F6: prédios por nível do TREINADOR.
//
// ESPELHO de freelandoo-backend/src/utils/meuMundoBuildings.js (o unit
// meuMundoBuildings do back confere linha a linha). Quem recusa é o SERVIDOR;
// aqui só se desenha o cadeado ("abre no nível N do treinador").
// G1 (decisão do Alex, 18/12/2026): SÓ o nível do treinador abre coisas, uma por nível:
// 1 Laboratório básico, casa, comida, Hospital, Delegacia · 2 Academia · 3 Gincana · 4 arma +
// luta de treino + monstros da rua · 5 Jetpack · 6 Arsenal (e o Armeiro da Loja) · 7 Corrida,
// Domínio Floresta, Convocações · 8 Universidade, Escola, Biblioteca · 9 Rolê · 10 Forja ·
// 11 Boxe, Igreja, Cânion · 12 Hall e Laboratório completo · 13 Paint e 2º acessório ·
// 14 Refino e receitas raras · 15 mercado de personagens.

export const BUILDING_LEVELS: Record<string, number> = {
  criolab: 1,
  supermercado: 1,
  pizzaria: 1,
  hamburgueria: 1,
  hospital: 1,
  delegacia: 1,
  academia: 2,
  gincana: 3,
  jetpack: 5,
  arsenal: 6,
  corrida: 7,
  universidade: 8,
  escola: 8,
  biblioteca: 8,
  noturno: 9,
  forja: 10,
  boxe: 11,
  igreja: 11,
  laminas: 12,
  paint: 13,
}

export type Feature = "fight" | "gacha" | "lab_full" | "accessory_2" | "refine" | "char_market"

/** Partes do jogo que abrem por nível sem ser um prédio (o servidor recusa a rota). */
export const FEATURE_LEVELS: Record<Feature, number> = {
  fight: 4,
  gacha: 7,
  lab_full: 12,
  accessory_2: 13,
  refine: 14,
  char_market: 15,
}

/** Nunca fecham (casa, comida, Laboratório, hospital, delegacia). */
export const ALWAYS_OPEN = ["criolab", "supermercado", "pizzaria", "hamburgueria", "hospital", "delegacia"]

export const minLevelOf = (id: string): number => (ALWAYS_OPEN.includes(id) ? 1 : (BUILDING_LEVELS[id] ?? 1))

/** O que o servidor manda (GET /buildings): o nível, se passa direto e as missões de prédio. */
export interface BuildingMission {
  id: string
  place: string
  minLevel: number
  check: string
  xp: number
  state: "locked" | "current" | "done"
  ready: boolean
}
export interface BuildingsState {
  trainer: number
  bypass: boolean
  levels: Record<string, number>
  features: Record<string, number>
  missions: BuildingMission[]
}

/** Nível que falta para o prédio (null = aberto). */
export function lockOf(id: string, st: Pick<BuildingsState, "trainer" | "bypass"> | null): number | null {
  if (!st || st.bypass) return null
  const need = minLevelOf(id)
  return st.trainer >= need ? null : need
}

export function featureLockOf(f: Feature, st: Pick<BuildingsState, "trainer" | "bypass"> | null): number | null {
  if (!st || st.bypass) return null
  const need = FEATURE_LEVELS[f]
  return st.trainer >= need ? null : need
}
