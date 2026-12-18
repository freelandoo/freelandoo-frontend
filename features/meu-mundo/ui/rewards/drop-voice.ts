// features/meu-mundo/ui/rewards/drop-voice.ts — o personagem comenta o DROP RARO (10/12/2026, pedido do Alex).
//
// Só a voz: a placa do item já mostra o que caiu. Uma frase curta quando vem item de classe B ("Raro") para cima,
// com as de espanto guardadas para SS+. Para não cansar nem atropelar:
//   • no máximo uma a cada DROP_VOICE_GAP;
//   • nada enquanto outra fala toca, ou um card (missão, guia) está falando;
//   • nada antes de a lição "Drops" sair: na primeira vez quem fala é ela;
//   • compra, forja, troca e invocação não são drop.
// Texto em ../guide/guide-text.json (`gdDrop_<n>`); arquivo da voz = heroVoiceId, sem arquivo = silêncio.

import type { Receipt } from "../../data"
import { heroVoiceId, speak, voiceState } from "../../engine/audio/voice"
import { currentSoul } from "../../soul"
import { speechBusy } from "../guide/guide-hooks"
import { lessonSeen } from "../guide/lessons"
import { RANK_ORDER, rankOf, type Rank } from "../kit/aether-tokens"
import { dropCategory } from "./gain-layer"

const DROP_VOICE_GAP = 60_000
const NOT_DROP = /shop|buy|forge|craft|salvage|exchange|gacha|summon|invoc/i

/** Qualquer drop raro. */
const ANY = ["gdDrop_1", "gdDrop_2", "gdDrop_3", "gdDrop_4", "gdDrop_5"]
/** Só quando o raro é material (serve na forja). */
const MATERIAL = "gdDrop_6"
/** SS para cima. */
const WOW = ["gdDrop_7", "gdDrop_8"]

export interface DropLine {
  id: string
  rank: Rank
}

/** Os itens deste recibo que contam como drop. */
export function dropsOf(r: Receipt): DropLine[] {
  if (NOT_DROP.test(`${r.source} ${r.actionKey}`)) return []
  return (r.items || []).filter((i) => i.qty > 0).map((i) => ({ id: i.id, rank: rankOf(i) }))
}

/** A frase para estes drops, sem repetir a última; null = nada raro. `rnd` 0–1. */
export function dropLineKey(drops: readonly DropLine[], last: string | null, rnd: number): string | null {
  const best = drops.reduce<DropLine | null>((a, d) => (!a || RANK_ORDER[d.rank] > RANK_ORDER[a.rank] ? d : a), null)
  if (!best || RANK_ORDER[best.rank] < RANK_ORDER.B) return null
  const pool = RANK_ORDER[best.rank] >= RANK_ORDER.SS ? WOW : dropCategory(best.id) === "material" ? [...ANY, MATERIAL] : ANY
  const free = pool.filter((k) => k !== last)
  return free[Math.min(free.length - 1, Math.floor(rnd * free.length))]
}

let lastAt = -Infinity
let lastKey: string | null = null

export function sayDrop(drops: readonly DropLine[]) {
  if (!drops.length || !lessonSeen("drops")) return
  const now = Date.now()
  if (now - lastAt < DROP_VOICE_GAP || speechBusy() || voiceState().current) return
  const key = dropLineKey(drops, lastKey, Math.random())
  if (!key) return
  lastAt = now
  lastKey = key
  void speak(heroVoiceId(key, currentSoul()?.temper))
}
