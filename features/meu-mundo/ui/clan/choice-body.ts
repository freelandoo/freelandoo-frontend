// features/meu-mundo/ui/clan/choice-body.ts — 07/12: o corpo da tela de escolha (clan-choice.tsx).
//
// Uma regra só para o Clássico e as linhas de corpo (clan-lines.ts): classe + família (null = Clássico)
// + sexo + fase. É o que o palco mostra e, na fase jovem, com quem a pessoa entra no jogo (a linha vai
// no POST /clan e o servidor grava em tb_mm_clan.line — mig 483).

import { ADULT_BODY, YOUNG_BODY, type Clan, type Sex } from "../../classes"
import { linesOfClan, speciesSex } from "../../characters/rules"
import { type LineBody, type LineFamily, type LineSpecies, lineFamilyOf } from "../../clan-lines"
import type { BodyId } from "../../types"

/** A linha de uma família no sexo pedido (cada família tem um menino e uma menina). */
export function lineOf(clan: Clan, family: LineFamily, sex: Sex): LineSpecies | null {
  return (linesOfClan(clan) as LineSpecies[]).find((l) => lineFamilyOf(l) === family && speciesSex(l, "m") === sex) ?? null
}

/**
 * O corpo que o palco mostra (e com quem a pessoa entra no jogo, na fase jovem): classe + família
 * (null = Clássico) + sexo + fase. Uma regra só para o Clássico e as linhas.
 */
export function choiceBody(clan: Clan, family: LineFamily | null, sex: Sex, adult: boolean): BodyId {
  const line = family ? lineOf(clan, family, sex) : null
  if (line) return (adult ? line : `${line}_jovem`) as LineBody
  return adult ? ADULT_BODY[clan][sex] : YOUNG_BODY[clan][sex]
}

