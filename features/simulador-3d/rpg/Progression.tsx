"use client"

// RPG B8: progressão e VFX do dia seguinte. Depois que o resumo do dia fecha,
// toca em fila (um por vez, curto, sem flash):
//   1. AchievementToast de XP (`last_tick.career`);
//   2. LevelUpModal se o XP cruzou o começo do nível (brasão, partículas, som);
//   3. subida/queda de cada setor (`last_tick.development`): câmera no prédio,
//      anel de luz + coluna dourada (`city.celebrate`), brasão sobre o prédio e
//      a barra de níveis que sobe ou cai, com a causa;
//   4. ganho/perda de atributos do mês (`delta_recent` + ledger da A5).
// Sons e duração passam pelo GameFeedbackEngine (mudo e movimento reduzido valem).

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import type { AttributesView, BuildingId, CityHud, DevelopmentChange, LastTick } from "../types"
import { getAttributes, type FixtureKey } from "../api"
import type { CityHandle } from "../scene/city"
import { levelBar } from "../ui/CareerCard"
import { reducedMotion } from "../ui/prefs"
import { GameIcon, PLACE_ICONS, type IconName } from "./GameIcon"
import { GoldenFrame, rpgCss as s } from "./frame"
import { GameButton, LevelEmblem, XPBar } from "./controls"
import { feedback, motionMs } from "./feedback"
import { RPG } from "./tokens"

type Tr = (k: string, f: string) => string
type CareerTick = NonNullable<LastTick["career"]>

export type ProgressStep =
  | { kind: "xp"; gained: number; items: CareerTick["items"]; xp: number; level: number }
  | { kind: "levelup"; level: number; xp: number }
  | { kind: "sector"; change: DevelopmentChange; xp: number | null }
  | { kind: "attrs"; rows: AttrChange[] }

export type AttrChange = { key: string; label_key: string; value: number; delta: number; reason_key: string | null; reason: string | null }

// ── títulos administrativos por faixa de nível do personagem ─────────────────
const TITLE_BANDS: [number, string, string][] = [
  [21, "sim3dTitle_6", "Estadista"],
  [15, "sim3dTitle_5", "Administrador exemplar"],
  [10, "sim3dTitle_4", "Estrategista municipal"],
  [6, "sim3dTitle_3", "Gestor público"],
  [3, "sim3dTitle_2", "Administrador"],
  [1, "sim3dTitle_1", "Gestor iniciante"],
]
export function titleOf(level: number) {
  const b = TITLE_BANDS.find(([min]) => level >= min) ?? TITLE_BANDS[TITLE_BANDS.length - 1]
  return { key: b[1], fallback: b[2], min: b[0] }
}

const DEV_LEVEL: [string, string][] = [
  ["sim3dDevLvl_1", "Básico"],
  ["sim3dDevLvl_2", "Estruturado"],
  ["sim3dDevLvl_3", "Desenvolvido"],
  ["sim3dDevLvl_4", "Avançado"],
  ["sim3dDevLvl_5", "Excelência"],
]
const devLabel = (tr: Tr, lv: number) => {
  const d = DEV_LEVEL[Math.max(1, Math.min(5, lv)) - 1]
  return tr(d[0], d[1])
}

const fmtDelta = (d: number) => `${d > 0 ? "+" : "−"}${Math.abs(d).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}`

/** Monta a fila a partir do tique e dos atributos (puro; a ordem é a do jogo). */
export function buildSteps(tick: LastTick, attrs: AttributesView | null): ProgressStep[] {
  const steps: ProgressStep[] = []
  const car = tick.career
  if (car && car.xp_gained > 0) {
    steps.push({ kind: "xp", gained: car.xp_gained, items: car.items, xp: car.xp, level: car.level })
    const before = car.xp - car.xp_gained
    if (car.level > 1 && before < levelBar(car.xp, car.level).start) steps.push({ kind: "levelup", level: car.level, xp: car.xp })
  }
  const upXp = (car?.items ?? []).filter((i) => i.code === "setor_subiu").map((i) => i.xp)
  for (const ch of (tick.development ?? []).slice(0, 4)) {
    steps.push({ kind: "sector", change: ch, xp: ch.dir === "sobe" ? upXp.shift() ?? null : null })
  }
  if (attrs) {
    const month = attrs.month
    const rows: AttrChange[] = []
    for (const a of attrs.attributes) {
      if (a.value == null || a.delta_recent == null || Math.abs(a.delta_recent) < 0.1) continue
      const why = attrs.ledger
        .filter((l) => l.key === a.key && (month == null || l.month === month))
        .sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta))[0]
      rows.push({ key: a.key, label_key: a.label_key, value: a.value, delta: a.delta_recent, reason_key: why?.reason_key ?? null, reason: why?.text_fallback ?? null })
    }
    rows.sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta))
    if (rows.length) steps.push({ kind: "attrs", rows: rows.slice(0, 4) })
  }
  return steps
}

/** Posições fixas (sementes) das faíscas: mesma figura a cada vez. */
function sparks(count: number, spread: number, rise: number) {
  let seed = 7
  const rnd = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  return Array.from({ length: count }, () => ({
    x: (rnd() - 0.5) * spread,
    y: -(rise * (0.55 + rnd() * 0.45)),
    d: Math.round(rnd() * 420),
    sz: 3 + Math.round(rnd() * 3),
  }))
}

// ── partículas douradas (CSS; nenhuma com movimento reduzido) ────────────────
export function GoldParticles({ count = 18, spread = 140, rise = 120, className = "" }: { count?: number; spread?: number; rise?: number; className?: string }) {
  const dots = useMemo(() => sparks(count, spread, rise), [count, spread, rise])
  if (reducedMotion()) return null
  return (
    <div className={`pointer-events-none absolute left-1/2 top-1/2 ${className}`} aria-hidden>
      {dots.map((p, i) => (
        <span
          key={i}
          className={s.spark}
          style={{ "--sx": `${p.x}px`, "--sy": `${p.y}px`, animationDelay: `${p.d}ms`, width: p.sz, height: p.sz } as CSSProperties}
        />
      ))}
    </div>
  )
}

// ── AchievementToast: XP ganho no tique ──────────────────────────────────────
export function AchievementToast({ step, tr, onDone }: { step: Extract<ProgressStep, { kind: "xp" }>; tr: Tr; onDone: () => void }) {
  const lb = levelBar(step.xp, step.level)
  const prev = Math.max(lb.start, step.xp - step.gained)
  const [shown, setShown] = useState(prev)
  useEffect(() => {
    feedback("gain")
    const a = window.setTimeout(() => setShown(step.xp), motionMs(260))
    const b = window.setTimeout(onDone, 3200)
    return () => {
      window.clearTimeout(a)
      window.clearTimeout(b)
    }
  }, [step.xp, onDone])
  return (
    <Toast onClick={onDone} data-rpg-toast="xp">
      <div className="flex items-center gap-3">
        <div className="relative grid h-12 w-12 shrink-0 place-items-center">
          <GameIcon name="estrela" size={40} />
        </div>
        <div className="min-w-0 flex-1">
          <div className={`${s.serif} text-[13px] uppercase tracking-[0.14em] text-[#D9AA48]`}>{tr("sim3dFxXpTitle", "Experiência administrativa")}</div>
          <div className={`${s.serif} text-[30px] font-bold leading-none`} style={{ color: RPG.xp, textShadow: "0 0 14px rgba(34,185,245,.5)" }} data-rpg-xp-gained={step.gained}>
            +{step.gained.toLocaleString("pt-BR")} XP
          </div>
        </div>
      </div>
      <ul className="mt-2 space-y-0.5 text-[14px] text-[#E9E1CC]">
        {step.items.slice(0, 4).map((it, i) => (
          <li key={`${it.code}-${i}`} className="flex justify-between gap-3">
            <span className="truncate">{tr(`sim3dXp_${it.code}`, it.label)}</span>
            <span className="shrink-0 font-semibold" style={{ color: RPG.xp }}>+{it.xp}</span>
          </li>
        ))}
      </ul>
      {lb.next > lb.start && <XPBar className="mt-2.5" value={shown - lb.start} max={lb.next - lb.start} height={16} text={`${shown.toLocaleString("pt-BR")} / ${lb.next.toLocaleString("pt-BR")} XP`} />}
    </Toast>
  )
}

/** `bottom` = embaixo, para não cobrir o prédio que a câmera mostra no centro. Só a partir de 1280 px:
 *  abaixo disso os botões do canto (Tutorial, Panorama) e o menu do celular ocupam a faixa de baixo. */
function Toast({ children, onClick, wide = false, bottom = false, ...rest }: { children: React.ReactNode; onClick: () => void; wide?: boolean; bottom?: boolean } & Record<`data-${string}`, string>) {
  return (
    <div className={`pointer-events-none fixed inset-x-0 z-[70] flex justify-center px-3 md:pl-[232px] xl:pl-3 ${bottom ? "top-[92px] md:top-[108px] xl:top-auto xl:bottom-[84px]" : "top-[92px] md:top-[108px]"}`} role="status" aria-live="polite">
      <button type="button" onClick={onClick} className={`${s.toastIn} pointer-events-auto block w-full text-left`} style={{ maxWidth: wide ? 520 : 420 }} {...rest}>
        <GoldenFrame ornate className="px-4 py-3">
          {children}
        </GoldenFrame>
      </button>
    </div>
  )
}

// ── LevelUpModal: novo nível do personagem ───────────────────────────────────
export function LevelUpModal({ level, xp, tr, onClose }: { level: number; xp: number; tr: Tr; onClose: () => void }) {
  const title = titleOf(level)
  const fresh = title.min === level
  const lb = levelBar(xp, level)
  useEffect(() => {
    feedback("levelup")
    document.querySelector<HTMLButtonElement>("[data-rpg-levelup-ok]")?.focus()
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation()
        onClose()
      }
    }
    window.addEventListener("keydown", k, true)
    return () => window.removeEventListener("keydown", k, true)
  }, [onClose])
  return (
    <div className={`${s.backdrop} fixed inset-0 z-[80] grid place-items-center p-4`} style={{ background: "rgba(4,10,18,.62)" }} role="dialog" aria-modal="true" aria-label={tr("sim3dFxLevelUp", "Novo nível")} data-rpg-levelup={level} onClick={onClose}>
      <div className={`${s.levelIn} relative w-full max-w-[420px]`} onClick={(e) => e.stopPropagation()}>
        <GoldenFrame ornate glow className="px-6 pb-6 pt-5 text-center">
          <div className={`${s.serif} text-[15px] uppercase tracking-[0.32em] text-[#D9AA48]`}>{tr("sim3dFxLevelUp", "Novo nível")}</div>
          <div className="relative mx-auto my-2 grid h-[150px] w-[150px] place-items-center">
            <div className={s.halo} aria-hidden />
            <div className={s.crestPop}>
              <LevelEmblem level={level} variant="crest" size={1.1} label={tr("sim3dRpgLevel", "Nível")} />
            </div>
            <GoldParticles count={22} spread={190} rise={130} />
          </div>
          <div className={`${s.serif} text-[44px] font-bold leading-none`} style={{ color: RPG.goldLight, textShadow: "0 2px 0 #3a2608, 0 0 18px rgba(255,200,90,.35)" }}>
            {tr("sim3dRpgLevel", "Nível")} {level}
          </div>
          <div className="mt-3 text-[15px] text-[#E9E1CC]">
            {fresh ? tr("sim3dFxTitleNew", "Título administrativo desbloqueado") : tr("sim3dFxTitle", "Título administrativo")}
          </div>
          <div className={`${s.serif} text-[24px] font-semibold`} style={{ color: RPG.gold }} data-rpg-title={title.key}>
            {tr(title.key, title.fallback)}
          </div>
          {lb.next > lb.start && <XPBar className="mx-auto mt-4" value={xp - lb.start} max={lb.next - lb.start} height={18} text={`${xp.toLocaleString("pt-BR")} / ${lb.next.toLocaleString("pt-BR")} XP`} />}
          <GameButton className="mt-5" onClick={onClose} data-rpg-levelup-ok>
            {tr("sim3dFxContinue", "Continuar")}
          </GameButton>
        </GoldenFrame>
      </div>
    </div>
  )
}

// ── subida/queda do setor ────────────────────────────────────────────────────
function LevelSteps({ from, to }: { from: number; to: number }) {
  const [lv, setLv] = useState(from)
  useEffect(() => {
    const t = window.setTimeout(() => setLv(to), motionMs(500))
    return () => window.clearTimeout(t)
  }, [to])
  const up = to > from
  return (
    <div className="mt-2 flex gap-1.5" role="meter" aria-valuemin={0} aria-valuemax={5} aria-valuenow={lv} data-rpg-devsteps={lv}>
      {[1, 2, 3, 4, 5].map((i) => {
        const on = i <= lv
        const changed = i === Math.max(from, to)
        return (
          <div key={i} className={s.track} data-rim="none" style={{ height: 12, flex: 1 }}>
            <div
              className={s.fill}
              style={{
                width: on ? "100%" : "0%",
                background: changed && !up ? "linear-gradient(90deg,#9E2F24,#E75C4C)" : "linear-gradient(90deg,#B07C25 0%,#E9BC5C 55%,#FFE29A 100%)",
                boxShadow: on && changed && up ? "0 0 10px rgba(255,200,90,.7)" : undefined,
              }}
            />
          </div>
        )
      })}
    </div>
  )
}

/** Brasão + partículas presos ao prédio na tela (segue a câmera a cada quadro). */
function BuildingBadge({ city, id, up, level }: { city: CityHandle | null; id: BuildingId; up: boolean; level: number }) {
  const ref = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (!city) return
    let raf = 0
    const tick = () => {
      const a = city.anchors().find((x) => x.id === id)
      const el = ref.current
      if (el && a) {
        el.style.transform = `translate(${a.x}px, ${a.y - 34}px)`
        el.style.opacity = a.onScreen ? "1" : "0"
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [city, id])
  return (
    <div ref={ref} className="pointer-events-none fixed left-0 top-0 z-[60]" style={{ opacity: 0 }} aria-hidden data-rpg-badge={id}>
      <div className={`${s.badgePop} relative -translate-x-1/2 -translate-y-full`}>
        {up && <GoldParticles count={14} spread={110} rise={90} />}
        <div className="relative flex flex-col items-center">
          <LevelEmblem level={level} variant="badge" size={1.15} />
          <span className={`${up ? s.arrowUp : s.arrowDown} mt-0.5`}>
            <span style={{ color: up ? RPG.goldLight : RPG.red }} className="inline-flex"><GameIcon name={up ? "seta_cima" : "seta_baixo"} size={22} tone="current" /></span>
          </span>
        </div>
      </div>
    </div>
  )
}

export function SectorLevelToast({
  step,
  city,
  name,
  fly,
  tr,
  onDone,
}: {
  step: Extract<ProgressStep, { kind: "sector" }>
  city: CityHandle | null
  name: string
  fly: boolean
  tr: Tr
  onDone: () => void
}) {
  const { change, xp } = step
  const up = change.dir === "sobe"
  const [lit, setLit] = useState(false)
  // a decisão de voar é do começo do passo (clicar num prédio no meio não repete o efeito)
  const [flyOnce] = useState(fly)
  useEffect(() => {
    const fly = flyOnce
    if (fly) city?.focus(change.building)
    const a = window.setTimeout(
      () => {
        setLit(true)
        city?.celebrate(change.building, change.dir)
        feedback(up ? "levelup" : "regress")
      },
      fly ? motionMs(950) || 120 : 120,
    )
    const b = window.setTimeout(onDone, (fly ? motionMs(950) : 0) + 3400)
    return () => {
      window.clearTimeout(a)
      window.clearTimeout(b)
    }
  }, [city, change.building, change.dir, flyOnce, up, onDone])
  const icon = (PLACE_ICONS as string[]).includes(change.building) ? (change.building as IconName) : "prefeitura"
  return (
    <>
      {lit && <BuildingBadge city={city} id={change.building} up={up} level={change.to} />}
      <Toast onClick={onDone} wide bottom data-rpg-toast={up ? "setor-sobe" : "setor-cai"}>
        <div className="flex items-center gap-3">
          <GameIcon name={icon} size={40} />
          <div className="min-w-0 flex-1">
            <div className={`${s.serif} truncate text-[20px] font-bold uppercase tracking-[0.04em]`} style={{ color: up ? RPG.goldLight : RPG.ivory }}>
              {name}
            </div>
            <div className={`${s.serif} flex items-center gap-1.5 text-[17px] font-semibold`} style={{ color: up ? RPG.gold : RPG.red }} data-rpg-dev-change={`${change.from}-${change.to}`}>
              {tr("sim3dRpgLevel", "Nível")} {change.from}
              <span style={{ color: up ? RPG.green : RPG.red }} className="inline-flex"><GameIcon name={up ? "seta_cima" : "seta_baixo"} size={16} tone="current" /></span>
              {tr("sim3dRpgLevel", "Nível")} {change.to}
              <span className="ml-1 text-[14px] font-normal text-[#A9B4C2]">· {devLabel(tr, change.to)}</span>
            </div>
          </div>
        </div>
        <LevelSteps from={change.from} to={change.to} />
        <div className="mt-2 flex items-center justify-between gap-3 text-[14px]">
          <span className="text-[#E9E1CC]">
            {change.cause_key ? tr(change.cause_key, up ? "Os resultados do setor melhoraram" : "Queda persistente da qualidade") : up ? tr("sim3dFxSectorUp", "Setor subiu de nível") : tr("sim3dFxSectorDown", "Setor caiu de nível")}
          </span>
          {up && xp ? (
            <span className="shrink-0 font-semibold" style={{ color: RPG.xp }}>
              +{xp} {tr("sim3dFxXpAdmin", "XP administrativo")}
            </span>
          ) : null}
        </div>
      </Toast>
    </>
  )
}

// ── ganho/perda de atributos do mês ──────────────────────────────────────────
function AttrRow({ row, tr }: { row: AttrChange; tr: Tr }) {
  const [v, setV] = useState(row.value - row.delta)
  useEffect(() => {
    const t = window.setTimeout(() => setV(row.value), motionMs(300))
    return () => window.clearTimeout(t)
  }, [row.value])
  const up = row.delta > 0
  return (
    <li data-rpg-attr-change={row.key}>
      <div className="flex items-center gap-2">
        <span className="w-[132px] shrink-0 truncate text-[15px] font-semibold text-[#F5EFDF]">{tr(row.label_key, row.key)}</span>
        <div className={s.track} data-rim="none" style={{ height: 10, flex: 1 }}>
          <div className={s.fill} style={{ width: `${Math.max(0, Math.min(100, v))}%`, background: up ? "linear-gradient(90deg,#3D9A26,#70D94B)" : "linear-gradient(90deg,#9E2F24,#E75C4C)" }} />
        </div>
        <span className={`${s.serif} flex w-[60px] shrink-0 items-center justify-end gap-0.5 text-[16px] font-bold`} style={{ color: up ? RPG.green : RPG.red }}>
          <span style={{ color: up ? RPG.green : RPG.red }} className="inline-flex"><GameIcon name={up ? "seta_cima" : "seta_baixo"} size={13} tone="current" /></span>
          {fmtDelta(row.delta)}
        </span>
      </div>
      {row.reason && <div className="truncate pl-[140px] text-[12.5px] text-[#A9B4C2]">{tr(row.reason_key ?? "", row.reason)}</div>}
    </li>
  )
}

export function AttributeChangeToast({ step, tr, onDone }: { step: Extract<ProgressStep, { kind: "attrs" }>; tr: Tr; onDone: () => void }) {
  useEffect(() => {
    const net = step.rows.reduce((a, r) => a + r.delta, 0)
    feedback(net >= 0 ? "gain" : "loss")
    const t = window.setTimeout(onDone, 4200)
    return () => window.clearTimeout(t)
  }, [step.rows, onDone])
  return (
    <Toast onClick={onDone} wide data-rpg-toast="atributos">
      <div className={`${s.serif} text-[13px] uppercase tracking-[0.14em] text-[#D9AA48]`}>{tr("sim3dFxAttrs", "Atributos do mandato")}</div>
      <ul className="mt-1.5 space-y-1.5">
        {step.rows.map((r) => (
          <AttrRow key={r.key} row={r} tr={tr} />
        ))}
      </ul>
    </Toast>
  )
}

// ── a fila ───────────────────────────────────────────────────────────────────
export function ProgressionFx({
  tick,
  hud,
  fixture,
  city,
  nameOf,
  canFly,
  onDone,
}: {
  tick: LastTick
  hud: CityHud | null
  fixture: FixtureKey | null
  city: CityHandle | null
  nameOf: (id: BuildingId) => string
  /** nada aberto em cima da cidade: pode levar a câmera até o prédio */
  canFly: boolean
  onDone: () => void
}) {
  const t = useTranslations("Politica")
  const tr: Tr = useCallback((k, f) => t(k, f), [t])
  const [steps, setSteps] = useState<ProgressStep[] | null>(null)
  const [i, setI] = useState(0)
  const flew = useRef(false)
  useEffect(() => {
    let alive = true
    getAttributes(fixture, hud)
      .catch(() => null)
      .then((a) => alive && setSteps(buildSteps(tick, a)))
    return () => {
      alive = false
    }
    // a fila é montada uma vez por tique
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick])
  const next = useCallback(() => setI((n) => n + 1), [])
  const step = steps?.[i] ?? null
  useEffect(() => {
    if (!steps || step) return
    if (flew.current) city?.focus(null)
    onDone()
  }, [steps, step, city, onDone])
  const fly = canFly && !!city
  useEffect(() => {
    if (step?.kind === "sector" && fly) flew.current = true
  }, [step, fly])
  if (!step) return null
  return (
    <div data-rpg-progress={`${i + 1}/${steps!.length}:${step.kind}`}>
      {step.kind === "xp" && <AchievementToast key={i} step={step} tr={tr} onDone={next} />}
      {step.kind === "levelup" && <LevelUpModal key={i} level={step.level} xp={step.xp} tr={tr} onClose={next} />}
      {step.kind === "sector" && <SectorLevelToast key={i} step={step} city={city} name={nameOf(step.change.building)} fly={fly} tr={tr} onDone={next} />}
      {step.kind === "attrs" && <AttributeChangeToast key={i} step={step} tr={tr} onDone={next} />}
    </div>
  )
}
