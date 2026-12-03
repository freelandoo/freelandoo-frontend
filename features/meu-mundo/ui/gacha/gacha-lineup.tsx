"use client"

// features/meu-mundo/ui/gacha/gacha-lineup.tsx — 03/12/2026: a FILEIRA de cartas da abertura das Convocações.
//
// Pedido do Alex (3º anexo: cartas altas lado a lado, colunas de luz, brilho e estrelas): cada fragmento ganho vira
// uma carta em pé com topo em arco. Ordem: a melhor faixa primeiro. Cada carta nasce de uma COLUNA DE LUZ da cor da
// faixa (escalonada da esquerda para a direita); Épico e Topo soltam faíscas que sobem e o Topo tem halo dourado
// pulsando. Estrelas embaixo (Comum 3 · Raro 4 · Épico 5 · Topo 6) e "Novo" no fragmento que a pessoa não tinha.
// Só desenha o recibo: nada aqui sorteia ou entrega. Só transform/opacity animam (desempenho); celular em pé = 5×2.

import { useMemo, useState } from "react"
import { motion } from "framer-motion"
import { Star } from "lucide-react"
import type { GachaPullResult, GachaResult } from "../../data"
import { AE } from "../kit/aether-tokens"
import { ItemImage } from "../kit/item-image"
import type { Rank } from "../kit/aether-tokens"
import { teko } from "../status/evo-skin"
import { TIER_ORDER, TIER_RANK, tierColor, type RevealItemInfo } from "./gacha-reveal"

type Tr = (key: string, fallback: string) => string

const STARS: Record<GachaResult["tier"], number> = { common: 3, rare: 4, epic: 5, top: 6 }
/** Arco no topo, como uma janela de vitral. */
const ARCH = "polygon(0 9%, 12% 4%, 30% 1%, 50% 0, 70% 1%, 88% 4%, 100% 9%, 100% 100%, 0 100%)"
const STEP = 0.11

export default function GachaLineup({ t, pull, info, onDone }: { t: Tr; pull: GachaPullResult; info: (id: string) => RevealItemInfo; onDone: () => void }) {
  // a melhor faixa primeiro (estável dentro da faixa)
  const cards = useMemo(
    () => pull.results.map((r, i) => ({ r, i })).sort((a, b) => TIER_ORDER.indexOf(b.r.tier) - TIER_ORDER.indexOf(a.r.tier) || a.i - b.i),
    [pull.results],
  )
  // "Novo": quanto a pessoa tem DEPOIS do giro não passa do que este giro deu (não tinha antes)
  const gotNow = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of pull.results) m.set(r.item, (m.get(r.item) ?? 0) + r.qty)
    return m
  }, [pull.results])
  const [tall] = useState(() => typeof window !== "undefined" && window.innerHeight > window.innerWidth)
  const n = cards.length
  const settled = (n - 1) * STEP + 0.9

  return (
    <div className="relative flex h-[min(100dvh,720px)] w-full max-w-[1200px] flex-col items-center justify-center overflow-hidden" style={{ background: "radial-gradient(ellipse at 50% 120%, #1d2c4d 0%, #0a0f1d 50%, #04050a 100%)" }}>
      {/* poeira de fundo */}
      <div className="pointer-events-none absolute inset-0 opacity-60" style={{ backgroundImage: "radial-gradient(1px 1px at 12% 22%, #fff8 50%, transparent 51%), radial-gradient(1px 1px at 68% 14%, #fff6 50%, transparent 51%), radial-gradient(1.5px 1.5px at 84% 62%, #bfe8ff88 50%, transparent 51%), radial-gradient(1px 1px at 32% 78%, #fff5 50%, transparent 51%), radial-gradient(1px 1px at 52% 40%, #fff4 50%, transparent 51%)" }} aria-hidden />
      <div
        className={`relative grid w-full justify-center px-2 ${tall && n > 5 ? "grid-cols-5 gap-y-6" : ""}`}
        style={tall && n > 5 ? { columnGap: "1.5vw" } : { display: "flex", gap: n === 1 ? 0 : "min(1.2vw, 12px)" }}
      >
        {cards.map(({ r, i }, k) => (
          <Card key={i} t={t} r={r} info={info(r.item)} delay={k * STEP} big={n === 1} tall={tall} fresh={(info(r.item).have ?? 0) <= (gotNow.get(r.item) ?? 0)} />
        ))}
      </div>
      <motion.button
        type="button"
        onClick={onDone}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: settled, duration: 0.3 }}
        className={`${teko.className} mt-6 px-5 py-1.5 text-[19px] uppercase`}
        style={{ background: AE.goldPlate, color: "#1a1200", boxShadow: "3px 3px 0 #000" }}
      >
        {t("gaSeeSummary", "Ver resumo")}
      </motion.button>
      <style>{CSS}</style>
    </div>
  )
}

function Card({ t, r, info, delay, big, tall, fresh }: { t: Tr; r: GachaResult; info: RevealItemInfo; delay: number; big: boolean; tall: boolean; fresh: boolean }) {
  const color = tierColor(r)
  const top = r.tier === "top"
  const hot = top || r.tier === "epic"
  const w = big ? "min(42vw, 200px)" : tall ? "min(17vw, 78px)" : "min(8.3vw, 108px)"
  return (
    <div className="relative" style={{ width: w }}>
      {/* a coluna de luz: sobe, acende e fica como brilho atrás da carta */}
      <motion.div
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{ width: "150%", height: "175%", background: `linear-gradient(0deg, transparent 0%, ${color}00 6%, ${color}cc 45%, ${color}ee 52%, ${color}00 96%)`, filter: `blur(${top ? 10 : 8}px)`, mixBlendMode: "screen", transformOrigin: "50% 100%" }}
        initial={{ opacity: 0, scaleY: 0.1 }}
        animate={{ opacity: [0, 1, hot ? 0.7 : 0.38], scaleY: [0.1, 1.15, 1] }}
        transition={{ delay, duration: 0.75, times: [0, 0.45, 1], ease: "easeOut" }}
        aria-hidden
      />
      {top && (
        <motion.div
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          style={{ width: "190%", aspectRatio: "1", background: `radial-gradient(circle, ${color}88 0%, ${color}22 40%, transparent 65%)`, mixBlendMode: "screen" }}
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{ opacity: [0, 1, 0.75], scale: [0.4, 1.15, 1] }}
          transition={{ delay: delay + 0.35, duration: 0.8 }}
          aria-hidden
        >
          <div className="mm-gl-pulse h-full w-full" style={{ background: `radial-gradient(circle, ${color}55 0%, transparent 60%)` }} />
        </motion.div>
      )}
      {/* a carta */}
      <motion.div
        className="relative"
        initial={{ opacity: 0, y: 34, rotateY: 80 }}
        animate={{ opacity: 1, y: 0, rotateY: 0 }}
        transition={{ delay: delay + 0.22, duration: 0.5, ease: [0.2, 0.9, 0.3, 1.15] }}
        style={{ filter: `drop-shadow(0 0 ${top ? 14 : hot ? 9 : 4}px ${color}${top ? "cc" : "88"}) drop-shadow(3px 3px 0 #000)` }}
      >
        <div className="relative aspect-[1/2.15] w-full overflow-hidden" style={{ clipPath: ARCH, background: `linear-gradient(180deg, ${color}55 0%, #1a2233 30%, #0c1018 100%)` }}>
          {/* moldura interna */}
          <div className="absolute inset-[3px]" style={{ clipPath: ARCH, background: `linear-gradient(180deg, #2a3550 0%, #121826 45%, #0b0e15 100%)` }} />
          {/* a arte */}
          <div className="absolute inset-x-[6%] top-[14%] bottom-[24%]">
            <ItemImage src={info.thumb} category="material" rarity={(r.rank as Rank) || TIER_RANK[r.tier]} alt="" fill fit="cover" />
          </div>
          {/* brilho que atravessa */}
          <div className="mm-gl-sheen absolute inset-0" style={{ animationDelay: `${delay + 0.8}s` }} aria-hidden />
          {/* quantidade */}
          <span className={`${teko.className} absolute right-[7%] top-[15%] px-1 text-[clamp(12px,1.5vw,18px)] leading-tight`} style={{ background: "#000b", color }}>×{r.qty}</span>
          {fresh && (
            <span className="absolute left-[6%] top-[15%] px-1 text-[clamp(8px,0.9vw,11px)] font-bold uppercase tracking-[0.06em]" style={{ background: AE.goldPlate, color: AE.ink }}>
              {t("gaNew", "Novo")}
            </span>
          )}
          {/* estrelas + nome */}
          <div className="absolute inset-x-0 bottom-[3%] flex flex-col items-center px-[4%]">
            <span className={`line-clamp-2 text-center leading-tight ${big ? "text-[15px]" : "text-[clamp(8px,0.95vw,11px)]"}`} style={{ color: AE.goldSoft }}>{info.name}</span>
            <span className="mt-0.5 flex flex-wrap justify-center" aria-label={t("gaStars", "{n} estrelas").replace("{n}", String(STARS[r.tier]))}>
              {Array.from({ length: STARS[r.tier] }).map((_, s) => (
                <motion.span key={s} initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: delay + 0.6 + s * 0.05, duration: 0.2 }}>
                  <Star className={big ? "h-4 w-4" : "h-[clamp(7px,0.9vw,11px)] w-[clamp(7px,0.9vw,11px)]"} style={{ color: top ? "#FFD23F" : color, fill: top ? "#FFD23F" : color }} />
                </motion.span>
              ))}
            </span>
          </div>
        </div>
      </motion.div>
      {/* faíscas que sobem (Épico e Topo) */}
      {hot &&
        Array.from({ length: top ? 9 : 5 }).map((_, s) => (
          <span
            key={s}
            className="mm-gl-spark pointer-events-none absolute"
            style={{
              left: `${8 + ((s * 37) % 84)}%`,
              bottom: `${10 + ((s * 23) % 40)}%`,
              width: top ? 7 : 5,
              height: top ? 7 : 5,
              background: s % 3 === 0 ? "#fff" : color,
              animationDelay: `${delay + 0.7 + s * 0.17}s`,
              animationDuration: `${1.6 + (s % 4) * 0.35}s`,
            }}
            aria-hidden
          />
        ))}
    </div>
  )
}

const CSS = `
.mm-gl-sheen{background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.28) 45%,transparent 60%);transform:translateX(-120%);animation:mm-gl-sheen 1.1s ease-out forwards}
@keyframes mm-gl-sheen{to{transform:translateX(120%)}}
.mm-gl-spark{opacity:0;transform:rotate(45deg);animation:mm-gl-spark 1.8s ease-out infinite;box-shadow:0 0 6px currentColor}
@keyframes mm-gl-spark{0%{opacity:0;transform:translateY(0) rotate(45deg) scale(.4)}20%{opacity:1}100%{opacity:0;transform:translateY(-140px) rotate(45deg) scale(1)}}
.mm-gl-pulse{animation:mm-gl-pulse 1.8s ease-in-out infinite}
@keyframes mm-gl-pulse{0%,100%{opacity:.55;transform:scale(.92)}50%{opacity:1;transform:scale(1.06)}}
@media (prefers-reduced-motion: reduce){.mm-gl-sheen,.mm-gl-spark,.mm-gl-pulse{animation:none!important}}
`
