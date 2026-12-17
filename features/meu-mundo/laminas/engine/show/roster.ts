// features/meu-mundo/laminas/engine/show/roster.ts — quem já tem o Show na luta (ordem do Alex, 16/12).
//
// "Primeiro raposas e vampiros; depois só os deuses; por último os monstros." Vale POR CORPO de
// quem ATACA: corpo fora da lista luta exatamente como antes. A onda seguinte só amplia a lista.

import { CLAN_BODIES } from "../../../classes"
import { LINE_BODIES } from "../../../clan-lines"

/** Onda 1: raposas e vampiros (as 4 classes base, jovem/adulto, + as 4 linhas macho/fêmea, jovem/adulto). */
export const SHOW_WAVE_1: readonly string[] = [...CLAN_BODIES, ...LINE_BODIES]

const ON = new Set<string>(SHOW_WAVE_1)

/** O corpo que ataca já tem o show? */
export const showOn = (body: string | null | undefined) => !!body && ON.has(body)
