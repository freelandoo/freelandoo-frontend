"use client"

// features/meu-mundo/ui/gear/rune-inspector.tsx — Runas v2 (F4, 09/12/2026): as 6 casas de runa de UMA peça,
// dentro da página Equipamentos (o palco 3D de lá continua sendo a única cena: aqui é só HTML).
//   • 3 casas à esquerda e 3 à direita da peça; casa fechada diz o que a abre (classe da peça ou estrela da arma);
//   • o ícone da casa é a afinidade (ofensiva/defensiva/utilitária/livre) e a lista só mostra runa que cabe;
//   • TODA operação mostra antes × depois (rota /gear/runes/preview, que não grava) e só grava no "Confirmar";
//   • "Engastar o melhor" deixa o servidor escolher pela afinidade; filtro por conjunto.
// Status premium S6 (10/12/2026): `hero` = a arma em destaque na página Equipamentos (peça grande flutuando
// com brilho da raridade; 3 casas de cada lado no computador, em ARCO em volta da peça no celular).
// Regra: nenhuma. Casas, custos, valores e conjuntos vêm do servidor (`rules/runesV2.js` → GET /gear/runes).

import { useCallback, useEffect, useMemo, useState } from "react"
import { Lock, Loader2, Sparkles, Unlock, X } from "lucide-react"
import { getToken } from "@/lib/auth"
import {
  getRunes, previewRune, runeOp, type ApiResult, type GearBag, type GearItem, type GearOut, type RuneAffinity, type RuneOut,
  type RunePreview, type RunePreviewBody, type RuneState, type RuneV2,
} from "../../data"
import type { GearBonus } from "../../laminas/sim/fight"
import { RANK, RANKS, rankOf } from "../kit/aether-tokens"
import { ItemImage, type ItemCategory } from "../kit/item-image"
import { archivo, teko } from "../status/evo-skin"
import { gearThumb, nameOf } from "./gear-card"
import { gradeRank, gradeRoman, runeKeyName, runeName, runeSetName } from "./rune-names"

type Tr = (key: string, fallback: string) => string
type Run = (token: string, key: string) => Promise<ApiResult<GearOut>>

const AFF_ICON: Record<RuneAffinity, string> = { off: "⚔", def: "⛨", util: "➶", any: "✦" }
const AFF_LABEL: Record<RuneAffinity, [string, string]> = {
  off: ["rviAffOff", "Ofensiva ou Mística"],
  def: ["rviAffDef", "Defensiva"],
  util: ["rviAffUtil", "Utilitária"],
  any: ["rviAffAny", "Qualquer runa"],
}
const BONUS_KEYS: (keyof GearBonus)[] = ["dmg", "def", "hp", "acc", "spd", "int", "dex", "stam", "warn", "power"]
const FAMILY_OF: Record<string, string> = { dmg: "off", acc: "off", def: "def", hp: "def", int: "mys", spd: "util", dex: "util" }

const rankTone = (g: number) => RANK[gradeRank(g)].color
/** Runa vale pouco por peça (48 no corpo dividem um subteto): 2 casas depois da vírgula. */
const pct = (v: number) => `${Math.round(v * 10000) / 100}%`
/** Na prévia, 3 casas: subir 1 nível muda pouco e o antes × depois não pode parecer igual. */
const pct3 = (v: number) => `${Math.round(v * 100000) / 1000}%`
const OTHER_LABEL: Record<string, [string, string]> = { stam: ["lkBonusStam", "Fôlego"], warn: ["lkBonusWarn", "Aviso"], power: ["lkBonusPower", "Poder máximo"] }
const statName = (k: string, t: Tr) => (OTHER_LABEL[k] ? t(OTHER_LABEL[k][0], OTHER_LABEL[k][1]) : runeKeyName(k, t))
const statLine = (stats: Partial<Record<string, number>>, t: Tr) => Object.entries(stats).map(([k, v]) => `${statName(k, t)} +${pct(Number(v) || 0)}`).join(" · ")

/** A gema da runa: hexágono na cor do grau, com o grau em romano. */
export function RuneGem({ rune, size = 40, dim = false }: { rune: Pick<RuneV2, "grade" | "key"> & { awaken?: number }; size?: number; dim?: boolean }) {
  const c = rankTone(rune.grade)
  return (
    <svg viewBox="0 0 40 44" width={size} height={size * 1.1} aria-hidden style={{ opacity: dim ? 0.45 : 1, filter: `drop-shadow(0 0 ${rune.awaken ? 6 : 3}px ${c}88)` }}>
      <path d="M20 2 37 12v20L20 42 3 32V12Z" fill="#0d1016" stroke={c} strokeWidth="2.4" />
      <path d="M20 9 31 15.5v13L20 35 9 28.5v-13Z" fill={c} opacity="0.28" />
      <text x="20" y="27" textAnchor="middle" fontSize="13" fontWeight="700" fill="#FFF4DC" style={{ fontFamily: "inherit" }}>{gradeRoman(rune.grade)}</text>
      {(rune.awaken ?? 0) > 0 && <text x="20" y="39" textAnchor="middle" fontSize="7" fill={c}>{"◆".repeat(rune.awaken ?? 0)}</text>}
    </svg>
  )
}

/** O que abre uma casa fechada: estrela da arma (3★/5★) ou uma peça de classe maior. */
function closedHint(index: number, item: GearItem, stars: number, st: RuneState, t: Tr): string {
  const d = st.rules.design
  const weapon = item.slot === "weapon"
  const base = d.socketsByRank[rankOf(item)] ?? 1
  if (weapon) {
    let n = base
    for (const s of d.starSockets) {
      n += 1
      if (stars < s && index < n) return t("rviOpensStars", "abre com {n}★").replace("{n}", String(s))
    }
  }
  const extra = weapon ? d.starSockets.length : 0
  const need = RANKS.find((r) => (d.socketsByRank[r] ?? 0) + extra > index)
  return need ? t("rviOpensRank", "abre numa peça classe {r}").replace("{r}", t(RANK[need].labelKey, RANK[need].label)) : t("rviClosed", "fechada")
}

const fits = (st: RuneState, aff: RuneAffinity, r: RuneV2) => (st.rules.affinity[aff] ?? []).includes(FAMILY_OF[r.key])

/** Linhas "Dano 3,2% → 4,1%" do que muda na peça. */
function diffRows(before: Partial<GearBonus>, after: Partial<GearBonus>) {
  return BONUS_KEYS.map((k) => ({ k, a: Number(before[k]) || 0, b: Number(after[k]) || 0 })).filter((r) => Math.abs(r.b - r.a) >= 0.00005)
}

export function RuneInspector({ instance, item, stars, t, onGearOp, onBag, onChange, hero = false, compact = false }: {
  instance: string
  item: GearItem
  stars: number
  t: Tr
  /** A arma em destaque (página Equipamentos): peça grande e casas em volta. */
  hero?: boolean
  /** Celular: no `hero`, as 6 casas em arco em volta da peça. */
  compact?: boolean
  /** A ação da oficina da página Status (atualiza a mochila e o Poder). Sem ela, chama a API direto. */
  onGearOp?: (run: Run, done?: string) => Promise<GearBag | null>
  onBag?: (bag: GearBag) => void
  /** O bônus TOTAL antes e depois (para o espetáculo da página). */
  onChange?: (after: GearBag) => void
}) {
  const [st, setSt] = useState<RuneState | null>(null)
  const [fail, setFail] = useState(false)
  const [casa, setCasa] = useState<number | null>(null)
  const [pick, setPick] = useState<string | null>(null)
  const [pv, setPv] = useState<{ title: string; data: RunePreview | null; cost?: number; go: () => Promise<ApiResult<RuneOut>> } | null>(null)
  const [donor, setDonor] = useState<string | null>(null)
  const [set, setSet] = useState<string>("all")
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const load = useCallback(async () => {
    const token = getToken()
    if (!token) return setFail(true)
    const r = await getRunes(token)
    if (!r.ok) return setFail(true)
    setFail(false)
    setSt(r.data)
  }, [])
  useEffect(() => { void load() }, [load])

  const piece = st?.pieces[instance]
  const byId = useMemo(() => new Map((st?.runes ?? []).map((r) => [r.id, r])), [st])
  const inSocket = useMemo(() => {
    const m = new Map<number, RuneV2>()
    for (const r of st?.runes ?? []) if (r.instance === instance && r.socket != null) m.set(r.socket, r)
    return m
  }, [st, instance])
  const loose = useMemo(() => (st?.runes ?? []).filter((r) => !r.instance && (set === "all" || r.set === set)), [st, set])
  const layout = piece?.layout ?? []
  const current = casa != null ? inSocket.get(casa) ?? null : null
  const chosen = pick ? byId.get(pick) ?? null : current

  /** Grava pela ação da página (mochila + Poder) e guarda o estado novo das runas. */
  const commit = async (go: () => Promise<ApiResult<RuneOut>>, done: string) => {
    setBusy(true)
    setMsg(null)
    let fresh: RuneState | null = null
    const run: Run = async () => {
      const r = await go()
      if (r.ok) fresh = r.data.runes
      return r
    }
    try {
      if (onGearOp) {
        const bag = await onGearOp(run, done)
        if (bag) onChange?.(bag)
      } else {
        const token = getToken()
        const r = token ? await run(token, "") : null
        if (r && !r.ok) setMsg(r.error)
        else if (r?.ok) { onBag?.(r.data.bag); setMsg(done) }
      }
      if (fresh) setSt(fresh)
      else await load()
    } finally {
      setBusy(false)
      setPv(null)
      setPick(null)
      setDonor(null)
    }
  }

  /** Pede a prévia (antes × depois) e espera o "Confirmar". */
  const ask = async (title: string, body: RunePreviewBody | null, go: () => Promise<ApiResult<RuneOut>>, cost?: number) => {
    if (!body) return setPv({ title, data: null, cost, go })
    const token = getToken()
    if (!token) return
    setBusy(true)
    const r = await previewRune(token, body)
    setBusy(false)
    if (!r.ok) return setMsg(r.error)
    setPv({ title, data: r.data, cost: r.data.cost?.powder ?? cost, go })
  }
  const op = (name: Parameters<typeof runeOp>[1], body: Record<string, unknown>) => () => {
    const token = getToken()
    return token ? runeOp(token, name, crypto.randomUUID(), { ...body, rulesVersion: st?.rules.rulesVersion }) : Promise.resolve({ ok: false as const, status: 0, error: "network" })
  }

  if (fail) return <button type="button" onClick={() => void load()} className="min-h-11 px-3 text-[13px] underline" style={{ color: "#FFD68A" }}>{t("rviReload", "Não abriu. Tentar de novo")}</button>
  if (!st) return <div className="grid min-h-40 place-items-center"><Loader2 className="h-6 w-6 animate-spin" style={{ color: "#C9B48A" }} aria-label={t("gearLoading", "Carregando…")} /></div>
  if (!piece) return <p className="text-[13px]" style={{ color: "#C9B48A" }}>{t("rviNoSockets", "Esta peça não tem engastes de runa.")}</p>

  const rank = rankOf(item)
  const open = layout.filter((s) => s.open).length
  const socketBtn = (i: number) => {
    const s = layout[i]
    if (!s) return null
    const r = inSocket.get(i)
    const on = casa === i
    return (
      <button
        key={i}
        type="button"
        onClick={() => { setCasa(on ? null : i); setPick(null); setPv(null); setDonor(null); setMsg(null) }}
        aria-pressed={on}
        aria-label={`${t("rviSocket", "Engaste {n}").replace("{n}", String(i + 1))}: ${r ? runeName(r, t) : s.open ? t(AFF_LABEL[s.affinity][0], AFF_LABEL[s.affinity][1]) : closedHint(i, item, stars, st, t)}`}
        className="relative flex h-[64px] w-[64px] flex-col items-center justify-center outline-none transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-[#FF8A1F]"
        style={{ background: s.open ? "rgba(12,15,20,0.78)" : "rgba(12,15,20,0.4)", boxShadow: `inset 0 0 0 ${on ? 2 : 1}px ${on ? "#FFE2A6" : r ? rankTone(r.grade) : "rgba(232,182,91,0.35)"}` }}
      >
        {r ? <RuneGem rune={r} size={36} /> : s.open ? <span className="text-[22px]" style={{ color: "rgba(232,182,91,0.75)" }}>{AFF_ICON[s.affinity]}</span> : <Lock className="h-5 w-5" style={{ color: "rgba(201,180,138,0.5)" }} />}
        {r && <span className="absolute left-0.5 top-0 text-[11px]" style={{ color: "rgba(232,182,91,0.85)" }}>{AFF_ICON[s.affinity]}</span>}
        {!s.open && <span className="mt-0.5 px-0.5 text-center text-[9px] leading-tight" style={{ color: "#9C8D72" }}>{closedHint(i, item, stars, st, t)}</span>}
      </button>
    )
  }

  const sets = st.rules.sets
  const candidates = casa != null && layout[casa]?.open ? loose.filter((r) => fits(st, layout[casa].affinity, r)).sort((a, b) => b.grade - a.grade || b.level - a.level) : loose
  const donors = chosen ? st.runes.filter((r) => r.id !== chosen.id && !r.instance && !r.locked && r.key === chosen.key && r.grade >= chosen.grade) : []
  const fuseMates = chosen && !chosen.instance ? st.runes.filter((r) => r.id !== chosen.id && !r.instance && !r.locked && r.key === chosen.key && r.grade === chosen.grade).slice(0, st.rules.design.fuseIn - 1) : []
  const d = st.rules.design

  return (
    <div className={`${archivo.className} flex flex-col gap-2`}>
      {hero && compact ? (
        // celular: a peça no meio e as 6 casas num arco em volta (3 à esquerda, 3 à direita)
        <div className="relative mx-auto h-[300px] w-full max-w-[380px] overflow-hidden" style={{ background: "radial-gradient(ellipse 60% 55% at 50% 48%, rgba(255,214,138,0.10), rgba(8,10,14,0.6) 75%)", boxShadow: "inset 0 0 0 1px rgba(232,182,91,0.25)" }}>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            // ângulos em graus a partir do topo: esquerda 225/270/315 → direita 135/90/45 (espelho)
            const a = ([-50, -90, -130, 50, 90, 130][i] * Math.PI) / 180
            return (
              <div key={i} className="absolute" style={{ left: `calc(50% + ${Math.sin(a) * 138}px - 32px)`, top: `calc(46% - ${Math.cos(a) * 104}px - 32px)` }}>
                {socketBtn(i)}
              </div>
            )
          })}
          <div className="absolute left-1/2 top-[46%] -translate-x-1/2 -translate-y-1/2">
            <HeroPiece item={item} rank={rank} size={128} />
          </div>
          <div className="absolute inset-x-0 bottom-2 flex flex-col items-center text-center">
            <span className="max-w-[70%] truncate text-[13px] font-semibold" style={{ color: RANK[rank].color }}>{nameOf(item, t)}</span>
            <span className={`${teko.className} text-[15px] leading-none`} style={{ color: "#FFE2A6" }}>
              {t("rviOpenOf", "{n}/6 abertas").replace("{n}", String(open))} · {t("rviPowder", "Pó Rúnico: {n}").replace("{n}", String(st.powder))}
            </span>
          </div>
        </div>
      ) : hero ? (
        // computador: 3 casas de cada lado da peça grande
        <div className="flex items-center justify-center gap-6 p-3" style={{ background: "radial-gradient(ellipse 45% 70% at 50% 50%, rgba(255,214,138,0.10), rgba(8,10,14,0.6) 80%)", boxShadow: "inset 0 0 0 1px rgba(232,182,91,0.25)" }}>
          <div className="flex flex-col gap-2">{[0, 1, 2].map(socketBtn)}</div>
          <div className="flex w-[200px] flex-col items-center gap-1 text-center">
            <HeroPiece item={item} rank={rank} size={168} />
            <span className="w-full truncate text-[14px] font-semibold" style={{ color: RANK[rank].color }}>{nameOf(item, t)}</span>
            <span className={`${teko.className} text-[16px] leading-none`} style={{ color: "#FFE2A6" }}>{t("rviOpenOf", "{n}/6 abertas").replace("{n}", String(open))}</span>
            <span className="text-[12px]" style={{ color: "#C9B48A" }}>{t("rviPowder", "Pó Rúnico: {n}").replace("{n}", String(st.powder))}</span>
          </div>
          <div className="flex flex-col gap-2">{[3, 4, 5].map(socketBtn)}</div>
        </div>
      ) : (
      /* a peça no meio, 3 casas de cada lado */
      <div className="flex items-center justify-center gap-2 p-2" style={{ background: "rgba(8,10,14,0.55)", boxShadow: "inset 0 0 0 1px rgba(232,182,91,0.25)" }}>
        <div className="flex flex-col gap-1.5">{[0, 1, 2].map(socketBtn)}</div>
        <div className="flex w-[118px] flex-col items-center gap-1 text-center">
          <span className="block h-[96px] w-[96px] overflow-hidden" style={{ boxShadow: `0 0 0 1px ${RANK[rank].color}` }}>
            <ItemImage src={gearThumb(item)} category={(item.category === "shield" ? "armor" : item.category) as ItemCategory} rarity={rank} alt="" ratio={1} />
          </span>
          <span className="w-full truncate text-[12px] font-semibold" style={{ color: RANK[rank].color }}>{nameOf(item, t)}</span>
          <span className={`${teko.className} text-[15px] leading-none`} style={{ color: "#FFE2A6" }}>{t("rviOpenOf", "{n}/6 abertas").replace("{n}", String(open))}</span>
          <span className="text-[11px]" style={{ color: "#C9B48A" }}>{t("rviPowder", "Pó Rúnico: {n}").replace("{n}", String(st.powder))}</span>
        </div>
        <div className="flex flex-col gap-1.5">{[3, 4, 5].map(socketBtn)}</div>
      </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={busy || !loose.length}
          onClick={() => void ask(t("rviAutofill", "Engastar o melhor"), null, op("autofill", { instance }))}
          className="inline-flex min-h-11 items-center gap-1.5 px-3 text-[13px] font-bold uppercase tracking-[0.06em] outline-none disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-[#FF8A1F]"
          style={{ background: "#FFE2A6", color: "#14171C" }}
        >
          <Sparkles className="h-4 w-4" /> {t("rviAutofill", "Engastar o melhor")}
        </button>
        <label className="flex min-h-11 items-center gap-1.5 text-[12px]" style={{ color: "#C9B48A" }}>
          {t("rviFilterSet", "Conjunto")}
          <select value={set} onChange={(e) => setSet(e.target.value)} className="min-h-9 bg-[#0d1016] px-1.5 text-[13px]" style={{ color: "#F3EAD8", boxShadow: "inset 0 0 0 1px rgba(232,182,91,0.35)" }}>
            <option value="all">{t("rviAllSets", "Todos")}</option>
            {sets.map((s) => <option key={s.id} value={s.id}>{runeSetName(s.id, t)}</option>)}
          </select>
        </label>
      </div>

      {/* a prévia: antes × depois, custo e Confirmar */}
      {pv && (
        <div className="flex flex-col gap-1.5 p-2" role="dialog" aria-label={pv.title} style={{ background: "rgba(20,16,8,0.85)", boxShadow: "inset 0 0 0 1px #FFE2A6" }}>
          <div className="flex items-center justify-between">
            <span className={`${teko.className} text-[19px] uppercase leading-none`} style={{ color: "#FFD68A" }}>{pv.title}</span>
            <button type="button" onClick={() => setPv(null)} aria-label={t("rviCancel", "Cancelar")} className="flex h-11 w-11 items-center justify-center" style={{ color: "#C9B48A" }}><X className="h-5 w-5" /></button>
          </div>
          {pv.data ? (
            <>
              {pv.data.pieces.map((p) => (
                <table key={p.instance} className="w-full text-[13px] tabular-nums">
                  <thead><tr style={{ color: "#9C8D72" }}><th className="text-left font-normal">{p.instance === instance ? nameOf(item, t) : t("rviOtherPiece", "Outra peça")}</th><th className="text-right font-normal">{t("rviBefore", "Antes")}</th><th className="text-right font-normal">{t("rviAfter", "Depois")}</th></tr></thead>
                  <tbody>
                    {diffRows(p.before, p.after).map((row) => (
                      <tr key={row.k}>
                        <td style={{ color: "#F3EAD8" }}>{statName(row.k, t)}</td>
                        <td className="text-right" style={{ color: "#C9B48A" }}>{pct3(row.a)}</td>
                        <td className="text-right font-semibold" style={{ color: row.b > row.a ? "#5FE39A" : row.b < row.a ? "#FF7B86" : "#F3EAD8" }}>{pct3(row.b)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ))}
              {!pv.data.pieces.length && (
                <p className="text-[13px]" style={{ color: "#F3EAD8" }}>
                  {Object.entries(pv.data.rune.after.stats).map(([k, v]) => `${statName(k, t)} ${pct(Number(pv.data!.rune.before.stats[k as keyof RuneV2["stats"]]) || 0)} → ${pct(Number(v) || 0)}`).join(" · ")}
                </p>
              )}
            </>
          ) : (
            <p className="text-[13px]" style={{ color: "#C9B48A" }}>{t("rviNoPreview", "O resultado aparece nos números da peça depois de confirmar.")}</p>
          )}
          {pv.cost ? <p className="text-[13px]" style={{ color: pv.cost > st.powder ? "#FF7B86" : "#FFE2A6" }}>{t("rviCost", "Custa {n} de Pó Rúnico (você tem {have}).").replace("{n}", String(pv.cost)).replace("{have}", String(st.powder))}</p> : null}
          <button type="button" disabled={busy || (pv.cost ?? 0) > st.powder} onClick={() => void commit(pv.go, t("rviDone", "Pronto."))} className="min-h-11 text-[14px] font-bold uppercase tracking-[0.08em] disabled:opacity-40" style={{ background: "#FFE2A6", color: "#14171C" }}>
            {busy ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : t("rviConfirm", "Confirmar")}
          </button>
        </div>
      )}

      {/* a runa escolhida (na casa ou na lista): o que ela é e o que dá para fazer */}
      {chosen && !pv && (
        <div className="flex flex-col gap-1.5 p-2" style={{ background: "rgba(12,15,20,0.6)", boxShadow: `inset 0 0 0 1px ${rankTone(chosen.grade)}` }}>
          <div className="flex items-center gap-2">
            <RuneGem rune={chosen} size={42} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] font-semibold" style={{ color: rankTone(chosen.grade) }}>{runeName(chosen, t)}</div>
              <div className="text-[12px] tabular-nums" style={{ color: "#C9B48A" }}>
                {t("rviLine", "Nível {l}/{lm} · Refino +{r} · Despertar {a}/{am}").replace("{l}", String(chosen.level)).replace("{lm}", String(d.levelMax)).replace("{r}", String(chosen.refine)).replace("{a}", String(chosen.awaken)).replace("{am}", String(d.awakenMax))}
              </div>
              <div className="text-[12px]" style={{ color: "#F3EAD8" }}>{statLine(chosen.stats, t)}</div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void commit(op("lock", { rune: chosen.id, locked: !chosen.locked }), chosen.locked ? t("rviUnlocked", "Runa destravada.") : t("rviLocked", "Runa travada."))}
              aria-label={chosen.locked ? t("rviUnlock", "Destravar") : t("rviLock", "Travar")}
              className="flex h-11 w-11 items-center justify-center"
              style={{ color: chosen.locked ? "#FFD68A" : "#9C8D72" }}
            >
              {chosen.locked ? <Lock className="h-5 w-5" /> : <Unlock className="h-5 w-5" />}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {pick && casa != null && layout[casa]?.open && (
              <Act on={() => void ask(current ? t("rviSwap", "Trocar") : t("rviSocketIt", "Engastar"), { op: "socket", rune: chosen.id, instance, socket: casa }, op("socket", { rune: chosen.id, instance, socket: casa, version: chosen.version }))} busy={busy} strong>{current ? t("rviSwap", "Trocar") : t("rviSocketIt", "Engastar")}</Act>
            )}
            {!pick && chosen.instance && <Act on={() => void ask(t("rviUnsocket", "Tirar"), { op: "unsocket", rune: chosen.id }, op("unsocket", { rune: chosen.id, version: chosen.version }))} busy={busy}>{t("rviUnsocket", "Tirar")}</Act>}
            {chosen.level < d.levelMax && <Act on={() => void ask(t("rviLevelUp", "Subir nível"), { op: "level", rune: chosen.id }, op("level", { rune: chosen.id, version: chosen.version }))} busy={busy}>{t("rviLevelUp", "Subir nível")}</Act>}
            {chosen.refine < d.refineMax && <Act on={() => setDonor(donor ? null : "")} busy={busy || !donors.length} title={!donors.length ? t("rviNoDonor", "Precisa de outra runa da mesma chave, grau igual ou maior, solta e destravada") : undefined}>{t("rviRefine", "Refinar")}</Act>}
            {chosen.awaken < d.awakenMax && chosen.grade >= d.awakenGrade && (
              <Act on={() => void ask(t("rviAwaken", "Despertar"), { op: "awaken", rune: chosen.id }, op("awaken", { rune: chosen.id, version: chosen.version }))} busy={busy || chosen.level < d.awakenLevel[chosen.awaken]} title={chosen.level < d.awakenLevel[chosen.awaken] ? t("rviAwakenNeed", "Pede nível {n}").replace("{n}", String(d.awakenLevel[chosen.awaken])) : undefined}>
                {t("rviAwaken", "Despertar")}
              </Act>
            )}
            {!chosen.instance && !chosen.locked && <Act on={() => void ask(t("rviDissolve", "Dissolver"), null, op("dissolve", { runes: [chosen.id] }))} busy={busy}>{t("rviDissolveN", "Dissolver (+{n} pó)").replace("{n}", String(chosen.dissolve))}</Act>}
            {!chosen.locked && fuseMates.length === d.fuseIn - 1 && chosen.grade < d.grades && (
              <Act on={() => void ask(t("rviFuse", "Fundir 3 em 1"), null, op("fuse", { runes: [chosen.id, ...fuseMates.map((r) => r.id)] }))} busy={busy}>{t("rviFuseTo", "Fundir 3 → grau {g}").replace("{g}", gradeRoman(chosen.grade + 1))}</Act>
            )}
          </div>
          {donor != null && (
            <div className="flex flex-col gap-1">
              <span className="text-[12px]" style={{ color: "#C9B48A" }}>{t("rviPickDonor", "Escolha a runa que será consumida no refino:")}</span>
              {donors.map((r) => (
                <button key={r.id} type="button" disabled={busy} onClick={() => void ask(t("rviRefine", "Refinar"), { op: "refine", rune: chosen.id }, op("refine", { rune: chosen.id, donor: r.id, version: chosen.version }))} className="flex min-h-11 items-center gap-2 px-1.5 text-left text-[13px]" style={{ background: "rgba(12,15,20,0.6)", color: "#F3EAD8", boxShadow: "inset 0 0 0 1px rgba(232,182,91,0.25)" }}>
                  <RuneGem rune={r} size={26} /> {runeName(r, t)} · {t("rviLvShort", "nv {n}").replace("{n}", String(r.level))}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {msg && <p role="status" className="text-center text-[13px]" style={{ color: "#FFD68A" }}>{msg}</p>}

      {/* runas soltas (as que cabem na casa escolhida) */}
      <div className="text-[12px] font-bold uppercase tracking-[0.12em]" style={{ color: "#C9B48A" }}>
        {casa != null && layout[casa]?.open ? t("rviFitsHere", "Cabem nesta casa ({n})").replace("{n}", String(candidates.length)) : t("rviLoose", "Runas soltas ({n})").replace("{n}", String(loose.length))}
      </div>
      {!candidates.length && <p className="text-[13px]" style={{ color: "#9C8D72" }}>{t("rviNoLoose", "Nenhuma runa solta aqui. Runas caem nos setores 7–9 e nos chefes dos Domínios e saem na Convocação das Runas.")}</p>}
      <ul className="grid grid-cols-1 gap-1">
        {candidates.slice(0, 60).map((r) => (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => { setPick(pick === r.id ? null : r.id); setPv(null); setDonor(null) }}
              aria-pressed={pick === r.id}
              className="flex min-h-11 w-full items-center gap-2 px-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#FF8A1F]"
              style={{ background: pick === r.id ? "rgba(255,226,166,0.10)" : "rgba(12,15,20,0.5)", boxShadow: `inset 0 0 0 1px ${pick === r.id ? "#FFE2A6" : "rgba(232,182,91,0.2)"}` }}
            >
              <RuneGem rune={r} size={28} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold" style={{ color: rankTone(r.grade) }}>{runeName(r, t)}</span>
                <span className="block text-[11px] tabular-nums" style={{ color: "#C9B48A" }}>
                  {t("rviLvShort", "nv {n}").replace("{n}", String(r.level))}{r.refine ? ` · +${r.refine}` : ""}{r.awaken ? ` · ${"◆".repeat(r.awaken)}` : ""} · {statLine(r.stats, t)}
                </span>
              </span>
              {r.locked && <Lock className="h-4 w-4 shrink-0" style={{ color: "#FFD68A" }} />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * A peça grande do destaque: a arte da arma flutuando devagar sobre um brilho da cor da raridade
 * (só transform/opacity; parado com "menos movimento").
 */
function HeroPiece({ item, rank, size }: { item: GearItem; rank: ReturnType<typeof rankOf>; size: number }) {
  const c = RANK[rank].color
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <span aria-hidden className="mm-hero-glow absolute inset-[-18%]" style={{ background: `radial-gradient(circle, ${c}55 0%, ${c}00 62%)` }} />
      <span className="mm-hero-float absolute inset-0 block overflow-hidden" style={{ boxShadow: `0 0 0 1px ${c}, 0 10px 24px rgba(0,0,0,0.55)` }}>
        <ItemImage src={gearThumb(item)} category={(item.category === "shield" ? "armor" : item.category) as ItemCategory} rarity={rank} alt="" ratio={1} />
      </span>
      <style>{`
        @keyframes mm-hero-float { 0%, 100% { transform: translateY(0) rotate(-1.5deg) } 50% { transform: translateY(-6px) rotate(1.5deg) } }
        @keyframes mm-hero-glow { 0%, 100% { opacity: 0.65 } 50% { opacity: 1 } }
        .mm-hero-float { animation: mm-hero-float 4.8s ease-in-out infinite; will-change: transform }
        .mm-hero-glow { animation: mm-hero-glow 4.8s ease-in-out infinite }
        @media (prefers-reduced-motion: reduce) { .mm-hero-float, .mm-hero-glow { animation: none } }
      `}</style>
    </div>
  )
}

function Act({ on, busy, strong, title, children }: { on: () => void; busy: boolean; strong?: boolean; title?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={on}
      title={title}
      className="min-h-11 px-3 text-[13px] font-semibold outline-none disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-[#FF8A1F]"
      style={strong ? { background: "#FFE2A6", color: "#14171C" } : { color: "#FFE2A6", boxShadow: "inset 0 0 0 1px rgba(255,226,166,0.5)" }}
    >
      {children}
    </button>
  )
}
