"use client"

// features/meu-mundo/ui/gacha/character-showcase.tsx — 03/12/2026: a FICHA de quem pode sair nas Convocações.
//
// Pedido do Alex ("criar uma tela de banners, com os personagens que pode conseguir, mostrando o HP que vem e tudo
// mais, consumo de energia"): faixa de rostos no alto (os 12 jogáveis) e, embaixo, o retrato grande com a ficha ao
// lado — vida, ataque, defesa, acuracidade e velocidade no nível 1 (a MESMA conta da luta: heroSheet, com os
// atributos médios de quem nasce), os pesos do corpo, a altura e o consumo de energia que o SERVIDOR publica
// (rules.energy: o deus gasta 10% menos em tudo). Fica na Fonte (para convocar) e no Doutor (para comprar).

import { useMemo } from "react"
import { Battery, Crown, Ruler, Sparkles, Zap } from "lucide-react"
import type { GachaRules } from "../../data"
import { BIRTH_ATTRS, speciesBody, speciesById, speciesSex } from "../../characters/rules"
import { speciesName } from "../../characters/names"
import { BASE_SHEET, BODY_SHEETS, heroSheet } from "../../laminas/sim/fight"
import type { BodyId } from "../../types"
import { faceOf, PORTRAIT } from "../portraits"
import { AE, RANK } from "../kit/aether-tokens"
import { teko } from "../status/evo-skin"

type Tr = (key: string, fallback: string) => string

export interface ShowcaseTarget {
  id: string
  kind?: "special" | "god"
  frag: string
}

const mid = (k: string) => {
  const r = BIRTH_ATTRS[k]
  return r ? (r[0] + r[1]) / 2 : 0
}
/** O corpo adulto da espécie (é o retrato e a ficha de luta; o jovem luta com a ficha do adulto). */
export const adultBodyOf = (id: string) => (speciesBody(id, speciesSex(id, null), "adult") ?? "sergio") as BodyId

/** Os números da ficha no nível 1, com os atributos médios de quem acaba de despertar. */
export function birthSheet(id: string) {
  const body = adultBodyOf(id)
  const s = heroSheet(body, 1, { strength: mid("strength"), speed: mid("speed"), intelligence: mid("intelligence"), dexterity: mid("dexterity") })
  const w = BODY_SHEETS[body] ?? BASE_SHEET
  return { hp: Math.round(s.hp), atk: Math.round(s.atk), def: Math.round(s.def), acc: Math.round(s.acc), spd: Math.round(s.spd), weights: w }
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toLocaleString(undefined, { maximumFractionDigits: 2 }))

/** Faixa de rostos (escolher quem ver; na Fonte é também o alvo). */
export function ShowcaseStrip({ t, targets, current, onPick, have }: { t: Tr; targets: ShowcaseTarget[]; current: string | null; onPick: (id: string) => void; have?: (frag: string) => { have: number; need: number | null } }) {
  return (
    <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="listbox" aria-label={t("gsPickAria", "Personagens que podem sair")}>
      {targets.map((c) => {
        const on = current === c.id
        const god = c.kind === "god"
        const h = have?.(c.frag)
        return (
          <button
            key={c.id}
            type="button"
            role="option"
            aria-selected={on}
            onClick={() => onPick(c.id)}
            className="relative shrink-0"
            style={{ width: 58, transform: on ? "translateY(-2px)" : undefined, transition: "transform 160ms" }}
          >
            <span className="relative block h-[58px] w-[58px] overflow-hidden" style={{ background: AE.well, boxShadow: `inset 0 0 0 ${on ? 2 : 1}px ${on ? AE.gold : god ? RANK.legendary.color + "88" : AE.brassLine}`, transform: "skewX(-8deg)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={faceOf(adultBodyOf(c.id))} alt="" loading="lazy" className="h-full w-full object-cover" style={{ transform: "skewX(8deg) scale(1.15)" }} />
            </span>
            {god && <Crown className="absolute -right-1 -top-1 h-3.5 w-3.5" style={{ color: RANK.legendary.color, filter: "drop-shadow(0 0 3px #000)" }} aria-hidden />}
            <span className="mt-0.5 block truncate text-center text-[10px]" style={{ color: on ? AE.gold : AE.goldSoft }}>{speciesName(c.id, t)}</span>
            {h && <span className="block text-center text-[9px] tabular-nums" style={{ color: AE.dim }}>{h.have}/{h.need ?? "?"}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** O retrato grande e a ficha (estilo da tela de agente: retrato inclinado, tabela de números ao lado). */
export function CharacterShowcase({ t, rules, target, have }: { t: Tr; rules: GachaRules | null; target: ShowcaseTarget; have?: { have: number; need: number | null } }) {
  const sp = speciesById(target.id)
  const god = (target.kind ?? sp?.kind) === "god"
  const sheet = useMemo(() => birthSheet(target.id), [target.id])
  const body = adultBodyOf(target.id)
  const energy = rules?.energy ? (god ? rules.energy.god : rules.energy.special) : null
  const accent = god ? RANK.legendary.color : AE.aether
  const label = god ? t("gsGod", "Deus") : t("gsSpecial", "Especial")
  const stats: [string, string, number, number][] = [
    ["hp", t("gsHp", "Vida (HP)"), sheet.hp, sheet.weights[0]],
    ["atk", t("gsAtk", "Ataque"), sheet.atk, sheet.weights[1]],
    ["def", t("gsDef", "Defesa"), sheet.def, sheet.weights[2]],
    ["acc", t("gsAcc", "Acuracidade"), sheet.acc, sheet.weights[3]],
    ["spd", t("gsSpd", "Velocidade"), sheet.spd, sheet.weights[4]],
  ]
  const rows: [string, number | null][] = energy
    ? [
        [t("gsEnIdle", "Parado (por hora)"), energy.idle],
        [t("gsEnWork", "Trabalhando (por hora)"), energy.working],
        [t("gsEnStudy", "Estudando (por hora)"), energy.studying],
        [t("gsEnTrain", "Treinando (por hora)"), energy.training],
        [t("gsEnGame", "Minijogo (por hora)"), energy.minigame],
        [t("gsEnWin", "Luta vencida"), energy.fightWin],
        [t("gsEnLoss", "Luta perdida"), energy.fightLoss],
      ]
    : []
  const pct = have?.need ? Math.max(0, Math.min(100, (have.have / have.need) * 100)) : 0
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
      {/* retrato */}
      <div className="relative aspect-[4/5] w-full overflow-hidden" style={{ background: `repeating-linear-gradient(118deg, ${AE.well} 0 18px, #11151b 18px 36px)`, boxShadow: `inset 0 0 0 1px ${AE.brassLine}, ${AE.hard}` }}>
        <div className="absolute inset-y-0 -left-6 w-24 -skew-x-12 opacity-80" style={{ background: `linear-gradient(180deg, ${accent}55, transparent)` }} aria-hidden />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={body} src={PORTRAIT[body] ?? PORTRAIT.sergio} alt={speciesName(target.id, t)} className="absolute inset-0 h-full w-full object-cover" style={{ animation: "mm-sc-in 420ms cubic-bezier(0.22,1,0.36,1)" }} />
        <div className="absolute inset-x-0 bottom-0 h-1/3" style={{ background: "linear-gradient(0deg, rgba(6,7,10,.92), transparent)" }} aria-hidden />
        <span className={`${teko.className} absolute left-2 top-2 flex items-center gap-1 px-2 py-0.5 text-[15px] uppercase tracking-[0.12em]`} style={{ background: god ? AE.goldPlate : AE.steel, color: god ? AE.ink : AE.aether, boxShadow: `inset 0 0 0 1px ${accent}, ${AE.hardSm}` }}>
          {god ? <Crown className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />} {label}
        </span>
        <div className="absolute inset-x-2 bottom-2">
          <div className={`${teko.className} text-[34px] uppercase leading-none tracking-[0.04em]`} style={{ color: AE.text, textShadow: `0 0 14px ${accent}66, 2px 2px 0 #000` }}>{speciesName(target.id, t)}</div>
          <div className="mt-0.5 flex items-center gap-1 text-[11px]" style={{ color: AE.muted }}>
            <Ruler className="h-3 w-3" /> {t("gsHeight", "Adulto: {m} m · chega jovem e cresce em 30 dias").replace("{m}", (sp?.adult ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 }))}
          </div>
        </div>
      </div>

      {/* ficha */}
      <div className="flex flex-col gap-2">
        <div className="p-2" style={{ background: AE.steel, boxShadow: `inset 0 0 0 1px ${AE.brassLine}` }}>
          <div className="flex items-center justify-between">
            <span className={`${teko.className} px-2 text-[18px] uppercase`} style={{ background: AE.well, color: AE.goldSoft, boxShadow: `inset 0 0 0 1px ${AE.brassLine}` }}>
              {t("gsLevel", "Nv. 1")}
            </span>
            <span className="text-[10px] uppercase tracking-[0.12em]" style={{ color: AE.dim }}>{t("gsAtBirth", "ao despertar (média)")}</span>
          </div>
          <dl className="mt-1.5 grid grid-cols-1 gap-x-3 text-[12px] min-[380px]:grid-cols-2">
            {stats.map(([k, name, v, w]) => (
              <div key={k} className="flex items-center justify-between border-b py-1" style={{ borderColor: "#2A3039" }}>
                <dt style={{ color: k === "hp" ? AE.text : "#C9CED6" }}>{name}</dt>
                <dd className={`${teko.className} flex items-baseline gap-1 text-[19px] leading-none tabular-nums`} style={{ color: AE.text }}>
                  {v}
                  <span className="text-[12px]" style={{ color: w > 100 ? AE.good : w < 100 ? AE.coral : AE.dim }}>{w}%</span>
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-1 text-[10px] leading-snug" style={{ color: AE.dim }}>{t("gsWeightsNote", "% = o peso do corpo: multiplica o que o treino e o nível dão. Cresce sem teto.")}</p>
        </div>

        <div className="p-2" style={{ background: AE.steel, boxShadow: `inset 0 0 0 1px ${god ? RANK.legendary.color + "77" : AE.brassLine}` }}>
          <div className="flex items-center justify-between">
            <span className={`${teko.className} flex items-center gap-1 text-[18px] uppercase tracking-[0.06em]`} style={{ color: AE.goldSoft }}>
              <Battery className="h-4 w-4" /> {t("gsEnergy", "Consumo de energia")}
            </span>
            {god && (
              <span className="flex items-center gap-0.5 px-1.5 text-[11px] font-semibold" style={{ background: "#2a2206", color: RANK.legendary.color, boxShadow: `inset 0 0 0 1px ${RANK.legendary.color}66` }}>
                <Zap className="h-3 w-3" /> {t("gsGodSaves", "deus: −{p}% em tudo").replace("{p}", String(Math.round((1 - (rules?.energy?.godMult ?? 0.9)) * 100)))}
              </span>
            )}
          </div>
          {energy ? (
            <dl className="mt-1 grid grid-cols-1 gap-x-3 text-[12px] min-[380px]:grid-cols-2">
              {rows.map(([name, v]) => (
                <div key={name} className="flex items-center justify-between py-0.5">
                  <dt style={{ color: "#C9CED6" }}>{name}</dt>
                  <dd className="tabular-nums" style={{ color: v != null && v < 0 ? AE.coral : AE.good }}>{v != null ? fmt(v) : "—"}</dd>
                </div>
              ))}
              <div className="flex items-center justify-between py-0.5">
                <dt style={{ color: "#C9CED6" }}>{t("gsEnSleep", "Dormindo (por hora)")}</dt>
                <dd className="tabular-nums" style={{ color: AE.good }}>+{fmt(energy.sleeping)}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-1 text-[12px]" style={{ color: AE.dim }}>—</p>
          )}
        </div>

        {have && (
          <div className="p-2" style={{ background: AE.steel, boxShadow: `inset 0 0 0 1px ${AE.brassLine}` }}>
            <div className="flex justify-between text-[12px]" style={{ color: "#C9CED6" }}>
              <span>{t("gsFrags", "Seus fragmentos")}</span>
              <span className="tabular-nums" style={{ color: accent }}>{have.have}/{have.need ?? "?"}</span>
            </div>
            <div className="mt-1 h-1.5 w-full" style={{ background: AE.well }}>
              <div className="h-full" style={{ width: `${pct}%`, background: accent }} />
            </div>
            <p className="mt-1 text-[10px]" style={{ color: AE.dim }}>{t("gsFragsHow", "Completo, ele desperta em \"Usar fragmentos\" no Laboratório.")}</p>
          </div>
        )}
      </div>
      <style>{`@keyframes mm-sc-in{from{opacity:0;transform:translateX(18px) scale(1.04)}to{opacity:1;transform:none}}@media (prefers-reduced-motion: reduce){[style*="mm-sc-in"]{animation:none!important}}`}</style>
    </div>
  )
}
