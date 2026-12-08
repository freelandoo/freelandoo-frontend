// features/meu-mundo/ui/species-portrait.ts — retrato de uma ESPÉCIE (não de um personagem): o corpo
// jovem dela (deuses, linhas de vampiro/raposa, classes), senão o corpo da própria espécie. Usado nas
// listas de teste do admin (cápsula do jogo e Laboratório da tela de início).

import type { BodyId } from "../types"
import { speciesBody } from "../characters/rules"
import { PORTRAIT } from "./portraits"

export const speciesPortrait = (species: string): string => {
  const body = speciesBody(species, "m", "young") as BodyId | null
  return (body && PORTRAIT[body]) || PORTRAIT[species as BodyId] || PORTRAIT.sergio
}
