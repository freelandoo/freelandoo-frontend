"use client"
/* eslint-disable @next/next/no-img-element -- arte do jogo (banner, retrato, itens) já em webp, tela só do cliente */

// features/meu-mundo/ui/rewards/fight-result.tsx — a TELA de resultado da luta (redesenho de 10/12/2026, referência do Alex).
//
// Página inteira por cima de tudo (a cena 3D da luta já saiu da memória quando ela cobre a tela): o banner do personagem
// escurecido no fundo, tingido pela cor dele; VITÓRIA + frase à esquerda, o retrato inclinado com nível; à direita as abas
// STATUS | ITENS e os três números da luta. Aba STATUS = drops (esquerda) e status ganhos com barra antes → depois (direita);
// aba ITENS = a lista de recompensas e a ficha do item escolhido (catálogo do servidor).
//
// Só apresentação: o recibo é o do SERVIDOR (concedido uma vez, lá); abrir aba, animar ou sair não concede nada.
// Os valores "antes" saem da vida atual menos o delta do recibo. O toque fora das abas/listas continua (depois de 0,8 s);
// enquanto as barras andam, o primeiro toque só pula a animação.

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode } from "react"
import { useLocale, useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { getGear, getLife, type GearBag, type GearItem, type Receipt } from "../../data"
import type { BodyId } from "../../types"
import { uiCue, uiSound } from "../../engine/audio"
import { itemArt } from "../../engine/item-art"
import { bannersOf } from "../loading/banners"
import { RANK } from "../kit/aether-tokens"
import { archivo, cinzel } from "../status/evo-skin"
import { itemDoes, itemTypeName } from "../gear/item-facts"
import { nameOf } from "../gear/gear-card"
import { buildReceiptModel, type Drop, type StatChange } from "./receipt-model"
import { Diamond, ResultIcon, TitleStar } from "./result-icons"
import { spectral } from "./result-fonts"
import r from "./fight-result.module.css"

const ARM_MS = 800
const ROW_MS = 90
const BAR_MS = 900
const STAT_DELAY = 650
const VITAL_MAX = 100

export interface FightResultProps {
  win: boolean
  /** O letreiro (VITÓRIA / DERROTA). */
  sign: string
  subtitle: string
  /** Quem lutou: corpo (banner e cor), retrato, nome e nível. */
  me: { body: BodyId; portrait: string | null; name: string; level: number }
  stats: { time: number; combo: number; hp: number } | null
  /** O recibo do servidor (null = ainda conferindo, erro, sem prêmio). */
  receipt: Receipt | null
  /** O aviso quando não há recibo (conferindo, erro com "tentar de novo", sem prêmio). */
  children?: ReactNode
  /** O toque em qualquer lugar. */
  onContinue: () => void
  continueLabel: string
  /** Para onde o toque leva ("Voltar à cidade"). */
  continueTo?: string
  /** Botão secundário (Lutar de novo). */
  again?: { label: string; onClick: () => void }
}

type Tab = "status" | "items"
type Tr = (key: string, fallback: string) => string

const mmss = (s: number) => {
  const n = Math.max(0, Math.round(s))
  return `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

// ── a cor do personagem: tirada do próprio banner (matiz mais forte), uma vez por arte ─────────────────
const themeCache = new Map<string, string>()
function useTheme(url: string | null): string {
  const [color, setColor] = useState(() => (url && themeCache.get(url)) || "#8B3DFF")
  useEffect(() => {
    if (!url) return
    const hit = themeCache.get(url)
    if (hit) {
      setColor(hit)
      return
    }
    let alive = true
    const img = new Image()
    img.decoding = "async"
    img.onload = () => {
      if (!alive) return
      try {
        const c = document.createElement("canvas")
        c.width = 32
        c.height = 18
        const g = c.getContext("2d", { willReadFrequently: true })
        if (!g) return
        g.drawImage(img, 0, 0, 32, 18)
        const px = g.getImageData(0, 0, 32, 18).data
        const bins = Array.from({ length: 12 }, () => ({ w: 0, h: 0 }))
        for (let i = 0; i < px.length; i += 4) {
          const R = px[i] / 255, G = px[i + 1] / 255, B = px[i + 2] / 255
          const mx = Math.max(R, G, B), mn = Math.min(R, G, B), d = mx - mn
          if (d < 0.12 || mx < 0.18) continue
          let h = mx === R ? ((G - B) / d) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4
          h = (h * 60 + 360) % 360
          const w = (d / mx) * mx * mx
          const b = bins[Math.floor(h / 30) % 12]
          b.w += w
          b.h += h * w
        }
        const best = bins.reduce((a, b) => (b.w > a.w ? b : a))
        const hue = best.w > 0 ? best.h / best.w : 268
        const out = `hsl(${Math.round(hue)} 86% 60%)`
        themeCache.set(url, out)
        setColor(out)
      } catch {
        /* sem leitura de pixels: fica o violeta */
      }
    }
    img.src = url
    return () => {
      alive = false
    }
  }, [url])
  return color
}

/** Número que corre de `from` a `to` depois de `delay` (pulado/sem movimento = direto no fim). */
function useCount(from: number, to: number, delay: number, run: boolean, skip: boolean) {
  const [v, setV] = useState(from)
  useEffect(() => {
    if (!run) return
    if (skip) {
      setV(to)
      return
    }
    let raf = 0
    const t0 = performance.now() + delay
    const tick = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - t0) / BAR_MS))
      const e = 1 - Math.pow(1 - k, 3)
      setV(from + (to - from) * e)
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [from, to, delay, run, skip])
  return skip ? to : v
}

const fmtVal = (n: number, locale: string) => n.toLocaleString(locale, { maximumFractionDigits: Number.isInteger(n) ? 0 : 2 })

interface LifeNow {
  attrs: Partial<Record<string, number>>
  vitals: Partial<Record<string, number>>
  attrMax: number
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════
export function FightResult({ win, sign, subtitle, me, stats, receipt, children, onContinue, continueLabel, continueTo, again }: FightResultProps) {
  const t = useTranslations("MeuMundo") as Tr
  const locale = useLocale()
  const art = bannersOf(me.body)
  const theme = useTheme(art?.h ?? null)
  const model = useMemo(() => (receipt ? buildReceiptModel(receipt, t, locale) : null), [receipt, t, locale])

  const [tab, setTab] = useState<Tab>("status")
  const [armed, setArmed] = useState(false)
  const [skip, setSkip] = useState(reducedMotion)
  const [animating, setAnimating] = useState(true)
  const goRef = useRef(onContinue)
  useEffect(() => {
    goRef.current = onContinue
  }, [onContinue])
  useEffect(() => {
    const id = setTimeout(() => setArmed(true), ARM_MS)
    return () => clearTimeout(id)
  }, [])

  // fim da entrada (depois da última barra): o toque passa a continuar
  const nDrops = model?.drops.length ?? 0
  const nStats = model?.stats.length ?? 0
  const animEnd = STAT_DELAY + Math.max(nDrops * ROW_MS, nStats * 140 + BAR_MS) + 200
  useEffect(() => {
    if (skip || !model) {
      if (skip) setAnimating(false)
      return
    }
    const id = setTimeout(() => setAnimating(false), animEnd)
    return () => clearTimeout(id)
  }, [skip, model, animEnd])
  useEffect(() => {
    if (!receipt) setAnimating(false)
  }, [receipt])

  // som: os drops caem e, se subiu de nível, a fanfarra no fim (só se o áudio já está destravado)
  const leveled = !!model?.xp && model.xp.to > model.xp.from
  useEffect(() => {
    if (!model || !model.drops.length) return
    const a = setTimeout(() => uiCue("reward", 0.7), skip ? 0 : STAT_DELAY - 150)
    const b = leveled ? setTimeout(() => uiCue("levelUp", 0.8), skip ? 200 : animEnd - 150) : null
    return () => {
      clearTimeout(a)
      if (b) clearTimeout(b)
    }
    // só na chegada do recibo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model])

  // a vida de agora (para "antes » depois") e a mochila/catálogo (para a aba ITENS) — leitura, nada concede
  const [life, setLife] = useState<LifeNow | null | "fail">(null)
  const [gear, setGear] = useState<{ byId: Map<string, GearItem>; bag: GearBag } | null | "fail">(null)
  useEffect(() => {
    if (!receipt) return
    const token = getToken()
    if (!token) {
      setLife("fail")
      setGear("fail")
      return
    }
    let alive = true
    if (Object.keys(receipt.deltas.attrs || {}).length || Object.keys(receipt.deltas.vitals || {}).length)
      void getLife(token).then((res) => {
        if (!alive) return
        if (!res.ok || !res.data) return setLife("fail")
        const c = res.data.character
        setLife({ attrs: c.attributes as unknown as Record<string, number>, vitals: c.vitals, attrMax: res.data.catalog?.attributes?.max || 1000 })
      })
    void getGear(token).then((res) => {
      if (!alive) return
      if (!res.ok || !res.data) return setGear("fail")
      setGear({ byId: new Map(res.data.gear.items.map((i) => [i.id, i])), bag: res.data.bag })
    })
    return () => {
      alive = false
    }
  }, [receipt])

  // ── abas ──────────────────────────────────────────────────────────────────────────────────────
  const [pick, setPick] = useState<string | null>(null)
  const drops = useMemo(() => model?.drops ?? [], [model])
  const picked = drops.find((d) => d.key === pick) ?? drops.find((d) => d.itemId) ?? drops[0] ?? null
  const go = useCallback((next: Tab) => {
    setTab((cur) => {
      if (cur === next) return cur
      uiSound("card", 0.6)
      return next
    })
  }, [])
  const choose = useCallback((key: string) => {
    setPick(key)
    uiSound("bagPick", 0.6)
  }, [])

  const continueNow = useCallback(() => {
    if (!armed) return
    if (animating && !skip) {
      setSkip(true)
      setAnimating(false)
      return
    }
    goRef.current()
  }, [armed, animating, skip])

  // teclado: ←/→ trocam a aba, ↑/↓ escolhem o item, Enter/Espaço/Esc continuam
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {})
  useEffect(() => {
    keyRef.current = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault()
        go(e.key === "ArrowRight" ? "items" : "status")
        return
      }
      if (tab === "items" && (e.key === "ArrowDown" || e.key === "ArrowUp") && drops.length) {
        e.preventDefault()
        const i = Math.max(0, drops.findIndex((d) => d.key === picked?.key))
        const n = drops[(i + (e.key === "ArrowDown" ? 1 : drops.length - 1)) % drops.length]
        choose(n.key)
        return
      }
      if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
        // botão focado faz o dele
        if (el && el.tagName === "BUTTON" && e.key !== "Escape") return
        e.preventDefault()
        continueNow()
      }
    }
  }, [go, tab, drops, picked, choose, continueNow])
  useEffect(() => {
    const k = (e: KeyboardEvent) => keyRef.current(e)
    window.addEventListener("keydown", k)
    return () => window.removeEventListener("keydown", k)
  }, [])

  // deslizar na horizontal troca a aba (e não conta como toque)
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null)
  const swiped = useRef(false)
  const onDown = (e: RPointerEvent) => {
    swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
    swiped.current = false
  }
  const onUp = (e: RPointerEvent) => {
    const s = swipe.current
    swipe.current = null
    if (!s || s.id !== e.pointerId) return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      swiped.current = true
      go(dx < 0 ? "items" : "status")
    }
  }
  const onRootClick = () => {
    if (swiped.current) {
      swiped.current = false
      return
    }
    continueNow()
  }
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()

  const level = model?.xp && model.xp.to > 0 ? model.xp.to : me.level
  const rootStyle = { "--theme": theme } as CSSProperties
  return (
    <div
      className={`${r.root} ${spectral.className}`}
      data-fight-result={win ? "win" : "lose"}
      data-skip={skip ? "" : undefined}
      role="dialog"
      aria-modal="true"
      aria-label={sign}
      style={rootStyle}
      onClick={onRootClick}
      onPointerDown={onDown}
      onPointerUp={onUp}
    >
      {/* fundo: o banner do personagem, escurecido e tingido pela cor dele */}
      <div className={r.bg} aria-hidden>
        {art ? (
          <picture>
            <source media="(max-aspect-ratio: 4/5)" srcSet={art.v} />
            <img src={art.h} alt="" className={r.bgArt} decoding="async" />
          </picture>
        ) : me.portrait ? (
          <img src={me.portrait} alt="" className={`${r.bgArt} ${r.bgPortrait}`} decoding="async" />
        ) : null}
        <div className={r.bgShade} />
        <div className={r.bgEnergy} />
        <svg className={r.bgWisps} viewBox="0 0 1672 941" preserveAspectRatio="none">
          <path d="M-20 70 C 120 40, 210 120, 380 30 S 640 -10, 760 40" />
          <path d="M1180 -10 C 1290 90, 1430 40, 1520 140 S 1640 260, 1700 220" />
          <path d="M1300 980 C 1420 860, 1520 930, 1600 820 S 1680 760, 1720 780" />
          <path d="M-30 860 C 80 900, 170 820, 300 900 S 420 980, 520 960" />
        </svg>
      </div>

      <div className={r.stage}>
        {/* ── cabeçalho esquerdo: letreiro, frase, retrato e nível ── */}
        <header className={r.headLeft}>
          <div className={`${r.titleRow} ${r.in}`} style={{ "--d": "0ms" } as CSSProperties}>
            <TitleStar className={r.titleStar} />
            <h2 className={`${r.sign} ${cinzel.className} ${win ? "" : r.signLose}`}>{sign}</h2>
          </div>
          <p className={`${r.sub} ${r.in}`} style={{ "--d": "80ms" } as CSSProperties}>
            {subtitle}
          </p>
          <div className={`${r.hero} ${r.in}`} style={{ "--d": "160ms" } as CSSProperties}>
            <div className={r.thumb}>
              <div className={r.thumbClip}>
                {me.portrait && <img src={me.portrait} alt="" className={r.thumbImg} decoding="async" />}
                <div className={r.thumbGlow} />
              </div>
              <svg className={r.thumbFrame} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
                <polygon points="18,0.6 99.4,0.6 82,99.4 0.6,99.4" />
              </svg>
            </div>
            <div className={r.who}>
              <div className={r.lvRow}>
                <span className={`${r.lvTag} ${cinzel.className}`}>{t("fightResLv", "Nv.")}</span>
                {leveled && model?.xp && (
                  <>
                    <span className={r.lvFrom}>{model.xp.from}</span>
                    <span className={r.lvArrow}>»</span>
                  </>
                )}
                <span className={r.lvNum}>{level}</span>
              </div>
              <div className={r.lvRule} aria-hidden>
                <i />
                <i />
              </div>
              <div className={`${r.name} ${cinzel.className}`}>{me.name}</div>
              {leveled && <div className={`${r.lvUp} ${cinzel.className}`}>{t("levelUpTitle", "SUBIU DE NÍVEL!")}</div>}
            </div>
          </div>
        </header>

        {/* ── cabeçalho direito: abas e os três números da luta ── */}
        <div className={r.headRight}>
          <nav className={`${r.tabs} ${r.in}`} style={{ "--d": "60ms" } as CSSProperties} role="tablist" aria-label={t("fightResTabs", "Resultado")} onClick={stop}>
            <button type="button" role="tab" aria-selected={tab === "status"} className={`${r.tab} ${cinzel.className}`} data-on={tab === "status" ? "" : undefined} onClick={() => go("status")}>
              <ResultIcon name="tabStatus" className={r.tabIcon} />
              {t("fightResTabStatus", "STATUS")}
              <span className={r.tabLine} aria-hidden />
            </button>
            <span className={r.tabSlash} aria-hidden />
            <button type="button" role="tab" aria-selected={tab === "items"} className={`${r.tab} ${cinzel.className}`} data-on={tab === "items" ? "" : undefined} onClick={() => go("items")}>
              <ResultIcon name="tabItems" className={r.tabIcon} />
              {t("fightResTabItems", "ITENS")}
              <span className={r.tabLine} aria-hidden />
            </button>
            <button type="button" className={r.tabNext} aria-label={tab === "status" ? t("fightResTabItems", "ITENS") : t("fightResTabStatus", "STATUS")} onClick={() => go(tab === "status" ? "items" : "status")}>
              <ResultIcon name={tab === "status" ? "chevron" : "chevronLeft"} className={r.tabNextIcon} />
            </button>
          </nav>
          {stats && (
            <dl className={`${r.stats} ${r.in}`} style={{ "--d": "140ms" } as CSSProperties}>
              <Stat icon="time" label={t("fightResTime", "Tempo")} value={mmss(stats.time)} />
              <Stat icon="combo" label={t("fightResCombo", "Maior sequência")} value={String(stats.combo)} />
              <Stat icon="hp" label={t("fightResHp", "Vida restante")} value={`${Math.round(stats.hp * 100)}%`} />
            </dl>
          )}
          <div className={`${r.rule} ${r.in}`} style={{ "--d": "200ms" } as CSSProperties} aria-hidden>
            <Diamond className={r.ruleGem} />
          </div>
        </div>

        {/* ── corpo: a aba ── */}
        <main className={r.main} data-tab={tab}>
          {!model ? (
            <div className={r.notice} onClick={stop}>
              {children}
            </div>
          ) : tab === "status" ? (
            <div key="status" className={r.pane} data-from="left">
              <section className={r.colLeft} aria-label={t("fightResDrops", "Drops obtidos")}>
                <SectionHead icon="drops" title={t("fightResDrops", "Drops obtidos")} delay={260} />
                <ul className={r.rows}>
                  {drops.map((d, i) => (
                    <DropRow key={d.key} d={d} delay={STAT_DELAY - 250 + i * ROW_MS} />
                  ))}
                  {!drops.length && <li className={r.empty}>{t("fightResNoDrops", "Nada caiu desta vez.")}</li>}
                </ul>
              </section>
              <Divider />
              <section className={r.colRight} aria-label={t("fightResGains", "Status ganhos")}>
                <SectionHead icon="gains" title={t("fightResGains", "Status ganhos")} delay={320} />
                <ul className={r.statRows}>
                  {model.stats.map((s, i) => (
                    <StatRow key={s.key} s={s} life={life} delay={STAT_DELAY + i * 140} skip={skip} locale={locale} />
                  ))}
                  {!model.stats.length && <li className={r.empty}>{t("fightResNoGains", "Nenhum status mudou nesta luta.")}</li>}
                </ul>
              </section>
            </div>
          ) : (
            <div key="items" className={r.pane} data-from="right" onClick={stop}>
              <section className={r.colLeft} aria-label={t("fightResItemsWon", "Itens conquistados")}>
                <SectionHead icon="tabItems" title={t("fightResItemsWon", "Itens conquistados")} delay={0} />
                <ul className={r.rows} role="listbox" aria-label={t("fightResItemsWon", "Itens conquistados")}>
                  {drops.map((d) => (
                    <DropRow key={d.key} d={d} delay={0} picked={picked?.key === d.key} onPick={() => choose(d.key)} />
                  ))}
                  {!drops.length && <li className={r.empty}>{t("fightResNoDrops", "Nada caiu desta vez.")}</li>}
                </ul>
              </section>
              <Divider />
              <section className={r.colRight} aria-live="polite">
                {picked && <ItemDetail d={picked} gear={gear} xp={model.xp} t={t} />}
              </section>
            </div>
          )}
        </main>

        {/* ── rodapé ── */}
        <footer className={`${r.foot} ${r.in}`} style={{ "--d": "300ms" } as CSSProperties}>
          <button type="button" className={`${r.cont} ${cinzel.className}`} data-armed={armed ? "" : undefined} aria-label={continueTo ? `${continueLabel} · ${continueTo}` : continueLabel} onClick={(e) => (e.stopPropagation(), continueNow())}>
            <span className={r.contLine} aria-hidden>
              <Diamond className={r.contGem} />
            </span>
            <span className={r.contText}>
              {continueLabel}
              {continueTo && <small>{continueTo}</small>}
            </span>
            <span className={`${r.contLine} ${r.contLineR}`} aria-hidden>
              <Diamond className={r.contGem} />
            </span>
          </button>
          <span className={r.footDiv} aria-hidden />
          <div className={r.footRight}>
            {model && (
              <p className={r.hint}>
                <ResultIcon name="tabItems" className={r.hintIcon} />
                <span>
                  {tab === "status" ? (
                    <>
                      {t("fightResHintA", "Vá para a aba")} <b>{t("fightResHintTab", "Itens")}</b> {t("fightResHintB", "para conferir os itens obtidos.")}
                    </>
                  ) : (
                    t("fightResHintPick", "Toque num item para ver a ficha dele.")
                  )}
                </span>
              </p>
            )}
            {again && (
              <button
                type="button"
                className={`${r.again} ${cinzel.className}`}
                onClick={(e) => {
                  e.stopPropagation()
                  again.onClick()
                }}
              >
                {again.label}
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  )
}

// ── peças ─────────────────────────────────────────────────────────────────────────────────────────

function Stat({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className={r.stat}>
      <ResultIcon name={icon} className={r.statIcon} />
      <div>
        <dt className={archivo.className}>{label}</dt>
        <dd>{value}</dd>
      </div>
    </div>
  )
}

function SectionHead({ icon, title, delay }: { icon: string; title: string; delay: number }) {
  return (
    <h3 className={`${r.secHead} ${r.in}`} style={{ "--d": `${delay}ms` } as CSSProperties}>
      <ResultIcon name={icon} className={r.secIcon} />
      <span className={cinzel.className}>{title}</span>
      <i aria-hidden />
    </h3>
  )
}

function Divider() {
  return (
    <div className={r.vDiv} aria-hidden>
      <Diamond className={r.vGem} />
    </div>
  )
}

function DropIcon({ d, big }: { d: Drop; big?: boolean }) {
  const src = d.itemId ? itemArt(d.itemId) : null
  return (
    <span className={big ? r.bigIcon : r.dropIcon} style={{ "--c": d.color } as CSSProperties}>
      <span className={r.dropIconIn}>{src ? <img src={src} alt="" loading="lazy" decoding="async" /> : <ResultIcon name={d.kind} className={r.dropSvg} />}</span>
      <svg className={r.iconFrame} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <polygon points="14.5,1 99,1 85.5,99 1,99" />
      </svg>
    </span>
  )
}

function DropRow({ d, delay, picked, onPick }: { d: Drop; delay: number; picked?: boolean; onPick?: () => void }) {
  const style = { "--c": d.color, "--v": d.valueColor ?? d.color, "--d": `${delay}ms` } as CSSProperties
  const body = (
    <>
      <DropIcon d={d} />
      <span className={r.dropName}>{d.label}</span>
      <span className={r.dropVal}>
        {d.progress ? (
          <>
            <small>{d.value}</small>
            {`${d.progress.have}/${d.progress.need}`}
          </>
        ) : (
          d.value
        )}
      </span>
    </>
  )
  if (onPick)
    return (
      <li className={r.rowLi} style={style} role="option" aria-selected={!!picked}>
        <button type="button" className={`${r.row} ${r.rowBtn}`} data-picked={picked ? "" : undefined} onClick={onPick}>
          {body}
        </button>
      </li>
    )
  return (
    <li className={`${r.row} ${r.rowIn}`} style={style}>
      {body}
    </li>
  )
}

function StatRow({ s, life, delay, skip, locale }: { s: StatChange; life: LifeNow | null | "fail"; delay: number; skip: boolean; locale: string }) {
  const known = life && life !== "fail" ? (s.group === "attr" ? life.attrs[s.key] : life.vitals[s.key]) : undefined
  const after = typeof known === "number" ? known : null
  const before = after === null ? null : Math.max(0, after - s.delta)
  // barra: atributo = escala logarítmica até o teto do servidor (lê bem do 10 ao 1000); vital = 0–100; vigor (sem teto) = relativo
  let a = 0
  let b = 0
  if (after !== null && before !== null && life && life !== "fail") {
    if (s.group === "vital") {
      a = before / VITAL_MAX
      b = after / VITAL_MAX
    } else if (s.key === "vigor") {
      const top = Math.max(before, after) * 1.25 || 1
      a = before / top
      b = after / top
    } else {
      a = Math.log1p(before) / Math.log1p(life.attrMax)
      b = Math.log1p(after) / Math.log1p(life.attrMax)
    }
    a = Math.min(1, Math.max(0, a))
    b = Math.min(1, Math.max(0, b))
  }
  const run = after !== null
  const shown = useCount(before ?? 0, after ?? 0, delay, run, skip)
  const lo = Math.min(a, b)
  const hi = Math.max(a, b)
  const style = { "--c": s.color, "--a": a, "--b": b, "--lo": lo, "--hi": hi, "--d": `${delay}ms`, "--v": s.good ? s.color : "#FF4D6A" } as CSSProperties
  return (
    <li className={`${r.statRow} ${r.rowIn}`} style={style} data-loss={s.delta < 0 ? "" : undefined}>
      <span className={r.statBadge}>
        <ResultIcon name={s.key} className={r.statSvg} />
      </span>
      <span className={r.statName}>{s.label}</span>
      <span className={r.barWrap}>
        <span className={r.barNums}>
          {before !== null && after !== null ? (
            <>
              <span>{fmtVal(before, locale)}</span>
              <b aria-hidden>»</b>
              <strong>{fmtVal(Math.round(shown * 100) / 100, locale)}</strong>
            </>
          ) : life === null ? (
            <span className={r.barWait}>…</span>
          ) : null}
        </span>
        <span className={r.bar} data-off={run ? undefined : ""}>
          {run && (
            <>
              <span className={r.barFill} />
              <span className={r.barSeg} />
              <span className={r.barTip} />
            </>
          )}
        </span>
      </span>
      <span className={r.statDelta}>{s.text}</span>
    </li>
  )
}

function ItemDetail({ d, gear, xp, t }: { d: Drop; gear: { byId: Map<string, GearItem>; bag: GearBag } | null | "fail"; xp: { from: number; to: number } | null; t: Tr }) {
  const item = d.itemId && gear && gear !== "fail" ? gear.byId.get(d.itemId) : undefined
  const bag = gear && gear !== "fail" ? gear.bag : null
  const rank = d.rank ? RANK[d.rank] : null
  const owned = d.itemId && bag?.owned[d.itemId] ? bag.owned[d.itemId].qty : null
  const facts: [string, ReactNode][] = []
  if (rank) facts.push([t("itemFactRank", "Classe"), <span key="r" style={{ color: rank.color }}>{t(rank.labelKey, rank.label)}</span>])
  if (item) facts.push([t("itemFactType", "Tipo"), itemTypeName(item, t)])
  facts.push([t("fightResGot", "Obtido nesta luta"), <span key="g" style={{ color: d.valueColor ?? d.color }}>{d.value}</span>])
  if (owned !== null) facts.push([t("itemFactOwned", "Na mochila"), owned.toLocaleString("pt-BR")])
  if (d.kind === "coins" && bag) facts.push([t("fightResWallet", "Na carteira"), bag.coins.toLocaleString("pt-BR")])
  if (d.kind === "xp" && xp) facts.push([t("fightResLevelNow", "Nível de aventura"), xp.to > xp.from ? `${xp.from} » ${xp.to}` : String(xp.to)])
  const does = item ? itemDoes(item, t, gear && gear !== "fail" ? gear.byId : undefined) : []
  const uses = item?.uses?.length ? t("gearUses_" + item.id, item.uses.join(" · ")).split(" · ") : []
  const source = item?.source?.length ? t("gearSource_" + item.id, item.source.join(" · ")).split(" · ") : []
  const about = item?.description ? t("gearDesc_" + item.id, item.description) : null
  const loading = !!d.itemId && gear === null
  return (
    <div key={d.key} className={r.detail}>
      <div className={r.detailHead}>
        <DropIcon d={d} big />
        <div className={r.detailTitle}>
          <h4 className={cinzel.className}>{item ? nameOf(item, t) : d.label}</h4>
          {rank && (
            <span className={r.rankChip} style={{ "--c": rank.color } as CSSProperties}>
              {t("itemFactRank", "Classe")} {t(rank.labelKey, rank.label)}
            </span>
          )}
        </div>
      </div>
      {d.progress && (
        <div className={r.frag} style={{ "--c": d.color, "--p": d.progress.have / d.progress.need } as CSSProperties}>
          <div className={r.fragTop}>
            <span className={archivo.className}>{t("fightResFragProgress", "Progresso da coleção")}</span>
            <b>
              {d.progress.have}/{d.progress.need}
            </b>
          </div>
          <span className={r.fragBar}>
            <i />
          </span>
          {d.progress.need > d.progress.have && <small>{t("fightResFragLeft", "Faltam {n}").replace("{n}", String(d.progress.need - d.progress.have))}</small>}
        </div>
      )}
      <dl className={r.facts}>
        {facts.map(([k, v]) => (
          <div key={k}>
            <dt className={archivo.className}>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {loading && <p className={r.detailNote}>{t("fightResLoadingItem", "Abrindo a ficha…")}</p>}
      {!!does.length && <DetailBlock title={t("itemSecDoes", "O que faz")} lines={does} />}
      {!!uses.length && <DetailBlock title={t("itemSecUses", "Para que serve")} lines={uses} />}
      {about && <DetailBlock title={t("itemSecAbout", "Sobre")} lines={[about]} />}
      {!!source.length && <DetailBlock title={t("itemSecSource", "De onde vem")} lines={source} />}
    </div>
  )
}

function DetailBlock({ title, lines }: { title: string; lines: string[] }) {
  return (
    <section className={r.block}>
      <h5 className={cinzel.className}>{title}</h5>
      {lines.length === 1 ? (
        <p>{lines[0]}</p>
      ) : (
        <ul>
          {lines.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>
      )}
    </section>
  )
}
