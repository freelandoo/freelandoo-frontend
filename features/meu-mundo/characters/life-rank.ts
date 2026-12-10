// CLASSE DO PERSONAGEM (10/12/2026): a classe que o servidor manda (identity.rank no /life, rank no
// /characters e na certidão). O cliente só desenha e aplica o mesmo rankedStats da luta na ficha.
import { isCharRank, type CharRank } from "./rules"

/** A classe que veio do servidor em qualquer lugar (lista, certidão, mercado); desconhecida = null. */
export const toCharRank = (r: unknown): CharRank | null => (isCharRank(r) ? r : null)

/** A classe do personagem ativo no /life (servidor antigo não manda = null, sem bônus). */
export function lifeRank(character: { identity?: { rank?: string | null } | null } | null | undefined): CharRank | null {
  const r = character?.identity?.rank
  return isCharRank(r) ? r : null
}
