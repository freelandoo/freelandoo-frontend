// features/meu-mundo/dominio/names.ts — nomes dos Domínios e dos deuses (pt de reserva das
// chaves `domName_*` / `domGod_*`) e o algarismo romano da ordem da travessia. Arquivo leve:
// a praça usa nos portões do muro sem carregar a tela do mapa (domain-portal.tsx).

import type { DomainId } from "../data"

type Tr = (key: string, fallback: string) => string

export const NAME_PT: Record<DomainId, string> = {
  floresta: "Floresta da Lua",
  canion: "Cânion das Tempestades",
  gelo: "Mar de Gelo",
  fabrica: "Fábrica de Bronze",
  vulcao: "Vulcão de Kragor",
  orbital: "Cidade Orbital",
  vermelha: "Floresta Vermelha",
}
export const GOD_PT: Record<string, string> = { noctis: "Noctis", zephyra: "Zéphyra", maru: "Marú", aeryn: "Aeryn", kragor: "Kragor", iris: "Íris", varkos: "Varkos" }
export const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"]

export const domainName = (t: Tr, id: DomainId | string) => t(`domName_${id}`, NAME_PT[id as DomainId] ?? id)
export const godName = (t: Tr, god: string) => t(`domGod_${god}`, GOD_PT[god] ?? god)
