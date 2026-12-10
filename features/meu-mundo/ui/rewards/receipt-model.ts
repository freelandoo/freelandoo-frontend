// features/meu-mundo/ui/rewards/receipt-model.ts — o RECIBO do servidor separado em duas listas para a tela de
// resultado (10/12/2026): DROPS (XP, moedas, itens, runa, marcos, avisos) e STATUS (atributos e vitais que mudaram).
// Só lê o que o servidor gravou: delta EFETIVO, nada calculado aqui. Itens repetidos no recibo somam numa linha só.

import type { Receipt } from "../../data"
import { RANK, rankOf, type Rank } from "../kit/aether-tokens"
import { FLOAT_COLOR, SP } from "../kit/steam/steam-tokens"
import { gradeRank, runeName } from "../gear/rune-names"
import { ATTR_META, VITAL_META, fmtDelta, toneOf } from "./reward-grammar"

type Tr = (key: string, fallback: string) => string

/** Que desenho o ícone usa quando o item não tem arte própria. */
export type DropKind = "xp" | "trainer" | "coins" | "nectar" | "powder" | "fragment" | "item" | "rune" | "marks" | "wear"

export interface Drop {
  key: string
  kind: DropKind
  /** id do catálogo de equipamento (itens, marcos) — a aba ITENS busca a ficha por ele. */
  itemId?: string
  label: string
  /** "+200", "×2", "Runa nova"… */
  value: string
  qty: number
  color: string
  valueColor?: string
  rank?: Rank
  progress?: { have: number; need: number }
}

export interface StatChange {
  key: string
  group: "attr" | "vital"
  label: string
  delta: number
  text: string
  color: string
  good: boolean
}

export interface ReceiptModel {
  drops: Drop[]
  stats: StatChange[]
  xp: { from: number; to: number } | null
}

export function buildReceiptModel(receipt: Receipt, t: Tr, locale: string): ReceiptModel {
  const drops: Drop[] = []
  const stats: StatChange[] = []
  const xp = receipt.deltas.xp
  if (xp && xp.xp > 0) drops.push({ key: "xp", kind: "xp", label: t("rewardXp", "XP de aventura"), value: `+${xp.xp}`, qty: xp.xp, color: FLOAT_COLOR.xp })
  const tr = receipt.deltas.trainer
  if (tr && tr.xp > 0) drops.push({ key: "trainer", kind: "trainer", label: t("rewardTrainerXp", "XP do treinador"), value: `+${tr.xp}`, qty: tr.xp, color: "#7FD8FF" })
  const coins = Math.round(Number(receipt.deltas.coins) || 0)
  if (coins > 0) drops.push({ key: "coins", kind: "coins", label: t("rewardCoins", "Moedas"), value: `+${coins}`, qty: coins, color: "#4BE38A" })
  const stolen = Math.round(Number(receipt.deltas.nectar?.stolenMl) || 0)
  if (stolen > 0)
    drops.push({
      key: "nectar",
      kind: "nectar",
      label: t("rewardNectarStolen", "Néctar para a Nívea"),
      value: `−${(stolen / 1000).toLocaleString(locale, { maximumFractionDigits: 2 })} L`,
      qty: stolen,
      color: "#B57BFF",
      valueColor: SP.red,
    })
  // itens repetidos no recibo (mesmo id) viram uma linha só
  const byId = new Map<string, Receipt["items"][number] & { qty: number }>()
  for (const it of receipt.items || []) {
    if (it.qty <= 0) continue
    const prev = byId.get(it.id)
    byId.set(it.id, prev ? { ...prev, qty: prev.qty + it.qty, progress: it.progress ?? prev.progress } : { ...it })
  }
  for (const it of byId.values()) {
    const rank = rankOf(it)
    const progress = it.progress && it.progress.need > 0 ? { have: Math.min(it.progress.have, it.progress.need), need: it.progress.need } : undefined
    const kind: DropKind = progress ? "fragment" : /^po_|powder|refin/i.test(it.id) ? "powder" : "item"
    drops.push({ key: `i-${it.id}`, kind, itemId: it.id, label: t(`gear_${it.id}`, it.id), value: `×${it.qty}`, qty: it.qty, color: RANK[rank].color, rank, progress })
  }
  const rune = receipt.result?.rune as { id?: string; key?: string; grade?: number; set?: string | null } | undefined
  if (rune && rune.key) {
    const rank = gradeRank(rune.grade || 1)
    drops.push({ key: `rune-${rune.id || rune.key}`, kind: "rune", label: runeName(rune, t), value: t("rewardRuneNew", "Runa nova"), qty: 1, color: RANK[rank].color, rank })
  }
  const marks = Number(receipt.result?.marks) || 0
  if (marks > 0) drops.push({ key: "marks", kind: "marks", itemId: "marco_mercado", label: t("gear_marco_mercado", "Marco do Mercado"), value: `×${marks}`, qty: marks, color: "#F2B705" })
  const wear = receipt.result?.wear as { factor?: number }[] | undefined
  const tired = Array.isArray(wear) ? wear.filter((w) => typeof w.factor === "number" && w.factor < 1).length : 0
  if (tired)
    drops.push({ key: "wear", kind: "wear", label: t("rewardWearLabel", "Peças gastas · cuide no Ferreiro ou no Arsenal"), value: t("rewardWearCount", "{n} rende menos").replace("{n}", String(tired)), qty: tired, color: "#FF5A5A", valueColor: SP.red })

  for (const [k, raw] of Object.entries(receipt.deltas.attrs || {})) {
    const n = Number(raw)
    const meta = ATTR_META[k as keyof typeof ATTR_META]
    if (!meta || Math.abs(n) < 0.005) continue
    stats.push({ key: k, group: "attr", label: t(meta.labelKey, meta.label), delta: n, text: fmtDelta(n, 2), color: FLOAT_COLOR[k as keyof typeof FLOAT_COLOR] ?? meta.color, good: n >= 0 })
  }
  for (const [k, raw] of Object.entries(receipt.deltas.vitals || {})) {
    const n = Number(raw)
    const meta = VITAL_META[k as keyof typeof VITAL_META]
    if (!meta || Math.abs(n) < 0.05) continue
    stats.push({ key: k, group: "vital", label: t(meta.labelKey, meta.label), delta: n, text: fmtDelta(n, 0), color: k === "energy" ? "#C04DFF" : (FLOAT_COLOR[k as keyof typeof FLOAT_COLOR] ?? SP.gold), good: toneOf(k, n) === "good" })
  }
  return { drops, stats, xp: xp ? { from: xp.from, to: xp.to } : null }
}
