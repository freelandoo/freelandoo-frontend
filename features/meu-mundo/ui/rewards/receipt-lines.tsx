"use client"

// features/meu-mundo/ui/rewards/receipt-lines.tsx — mm3d-59: o que um RECIBO
// do servidor concedeu, em linhas (XP, atributos, vitais, itens). Mostra só o
// que o servidor gravou: delta EFETIVO. mm3d-60: peças metálicas que entram em
// sequência (a partir de `delay`) e, se subiu de nível, a faixa dourada de
// NÍVEL por último. Atributo usa a cor dele (a mesma dos números flutuantes);
// vital mostra o valor pela consequência (menos estresse é bom).

import type { CSSProperties } from "react"
import { useLocale, useTranslations } from "@/components/i18n/I18nProvider"
import type { Receipt } from "../../data"
import { RANK, rankOf } from "../kit/aether-tokens"
import { FLOAT_COLOR, SP } from "../kit/steam/steam-tokens"
import { cinzel, teko } from "../status/evo-skin"
import { gradeRank, runeName } from "../gear/rune-names"
import { ATTR_META, VITAL_META, fmtDelta, toneOf } from "./reward-grammar"
import v from "./victory.module.css"

const STEP = 110

interface Line {
  key: string
  icon: string
  label: string
  value: string
  color: string
  valueColor?: string
}

export function ReceiptLines({ receipt, delay = 550 }: { receipt: Receipt; delay?: number }) {
  const t = useTranslations("MeuMundo")
  const locale = useLocale()
  const xp = receipt.deltas.xp
  const lines: Line[] = []
  if (xp && xp.xp > 0) lines.push({ key: "xp", icon: "✦", label: t("rewardXp", "XP de aventura"), value: `+${xp.xp}`, color: FLOAT_COLOR.xp })
  // F2: o treinador (a conta) também ganha — inteiro na missão, uma fração no resto
  const tr = receipt.deltas.trainer
  if (tr && tr.xp > 0) lines.push({ key: "trainer", icon: "✧", label: t("rewardTrainerXp", "XP do treinador"), value: `+${tr.xp}`, color: "#7FD8FF" })
  for (const [k, raw] of Object.entries(receipt.deltas.attrs || {})) {
    const n = Number(raw)
    const meta = ATTR_META[k as keyof typeof ATTR_META]
    if (!meta || Math.abs(n) < 0.005) continue
    // derrota no minijogo multiplayer tira pontos: o número sai em vermelho
    lines.push({ key: k, icon: meta.icon, label: t(meta.labelKey, meta.label), value: fmtDelta(n, 2), color: FLOAT_COLOR[k as keyof typeof FLOAT_COLOR] ?? meta.color, valueColor: n < 0 ? SP.red : undefined })
  }
  for (const [k, raw] of Object.entries(receipt.deltas.vitals || {})) {
    const n = Number(raw)
    const meta = VITAL_META[k as keyof typeof VITAL_META]
    if (!meta || Math.abs(n) < 0.05) continue
    lines.push({
      key: k,
      icon: meta.icon,
      label: t(meta.labelKey, meta.label),
      value: fmtDelta(n, 0),
      color: FLOAT_COLOR[k as keyof typeof FLOAT_COLOR] ?? SP.gold,
      valueColor: toneOf(k, n) === "good" ? SP.green : SP.red,
    })
  }
  const coins = Math.round(Number(receipt.deltas.coins) || 0)
  if (coins > 0) lines.push({ key: "coins", icon: "◉", label: t("rewardCoins", "Moedas"), value: `+${coins}`, color: "#F2B705" })
  // O roubo da Nívea: perder ou fugir de um monstro tira néctar da carteira (o servidor diz quanto)
  const stolen = Math.round(Number(receipt.deltas.nectar?.stolenMl) || 0)
  if (stolen > 0)
    lines.push({
      key: "nectar",
      icon: "💧",
      label: t("rewardNectarStolen", "Néctar para a Nívea"),
      value: `−${(stolen / 1000).toLocaleString(locale, { maximumFractionDigits: 2 })} L`,
      color: "#B57BFF",
      valueColor: SP.red,
    })
  for (const it of receipt.items || []) {
    if (it.qty <= 0) continue
    const r = RANK[rankOf(it)]
    // E3: fragmento mostra quanto falta para o item ("×3 · 42/60")
    const progress = it.progress && it.progress.need > 0 ? ` · ${Math.min(it.progress.have, it.progress.need)}/${it.progress.need}` : ""
    lines.push({ key: `i-${it.id}`, icon: it.progress ? "◈" : "◆", label: t(`gear_${it.id}`, it.id), value: `×${it.qty}${progress}`, color: r.color })
  }
  // Runas v2 (F4): a runa que caiu na luta (o servidor grava em `result.rune`)
  const rune = receipt.result?.rune as { id?: string; key?: string; grade?: number; set?: string | null } | undefined
  if (rune && rune.key) lines.push({ key: `rune-${rune.id || rune.key}`, icon: "❖", label: runeName(rune, t), value: t("rewardRuneNew", "Runa nova"), color: RANK[gradeRank(rune.grade || 1)].color })
  // F7: Marcos do Mercado da vitória (o servidor grava em `result.marks`)
  const marks = Number(receipt.result?.marks) || 0
  if (marks > 0) lines.push({ key: "marks", icon: "◆", label: t("gear_marco_mercado", "Marco do Mercado"), value: `×${marks}`, color: "#F2B705" })
  // F5: desgaste das peças (o servidor grava em `result.wear`). Só avisa quando alguma passou do piso e rende menos.
  const wear = receipt.result?.wear as { factor?: number }[] | undefined
  const tired = Array.isArray(wear) ? wear.filter((w) => typeof w.factor === "number" && w.factor < 1).length : 0
  if (tired) lines.push({ key: "wear", icon: "⚒", label: t("rewardWearLabel", "Peças gastas · cuide no Ferreiro ou no Arsenal"), value: t("rewardWearCount", "{n} rende menos").replace("{n}", String(tired)), color: "#FF5A5A" })
  const leveled = !!xp && xp.to > xp.from
  return (
    <ul className={v.rows} aria-label={t("rewardReceipt", "O que você ganhou")}>
      {lines.map((l, i) => (
        <li key={l.key} className={`${v.row} ${v.rowText}`} style={{ "--c": l.color, "--v": l.valueColor ?? l.color, "--d": `${delay + i * STEP}ms` } as CSSProperties}>
          <span className={v.rowIcon} aria-hidden>
            {l.icon}
          </span>
          <span className={v.rowLabel}>{l.label}</span>
          <span className={`${teko.className} ${v.rowValue}`}>{l.value}</span>
        </li>
      ))}
      {leveled && (
        <li className={v.level} style={{ "--d": `${Math.max(1100, delay + lines.length * STEP)}ms` } as CSSProperties}>
          <span className={v.badge} aria-hidden>
            <svg viewBox="0 0 50 54" className="absolute inset-0 h-full w-full">
              <path d="M25 2 47 14v26L25 52 3 40V14Z" fill="#1A1206" stroke="#FFD68A" strokeWidth="2" />
              <path d="M25 8 41 17v20L25 46 9 37V17Z" fill="none" stroke="#B67A31" strokeWidth="1" />
            </svg>
            <span className={`${teko.className} ${v.badgeNum}`}>{xp!.to}</span>
          </span>
          <span className={v.levelText}>
            <span className={`${cinzel.className} ${v.levelFrom}`}>
              {t("rewardLevelLine", "Nível {from} → {to}").replace("{from}", String(xp!.from)).replace("{to}", String(xp!.to))}
            </span>
            <span className={`${cinzel.className} ${v.levelUp}`}>{t("levelUpTitle", "SUBIU DE NÍVEL!")}</span>
          </span>
        </li>
      )}
    </ul>
  )
}
