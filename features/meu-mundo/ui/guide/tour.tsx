"use client"

// features/meu-mundo/ui/guide/tour.tsx — o TOUR com o guia (01/12, pedido do Alex).
//
// "Tem que mostrar onde tem que clicar, entrar no menu, mostrar o que é cada coisa, e o
// próprio personagem vai explicando." Um passo por vez: o holofote escurece a tela menos
// o elemento (aro dourado, faíscas, seta quicando) e o card do guia fala. Passo de TOQUE
// (`done`) espera a pessoa tocar no elemento de verdade (abrir o menu, abrir o
// Personagem); os outros seguem no botão. Esc ou "Pular" encerram (e não volta sozinho).
//
//  • TourRunner — o motor (serve ao tour do mundo e ao da primeira luta);
//  • worldTour / fightTour — os passos;
//  • TourHost — monta na casca: começa o tour do mundo na 1ª entrada (ou pelo menu
//    "Rever o tour") e pergunta "vamos naquele monstro?" até a primeira luta.

import { useCallback, useEffect, useRef, useState } from "react"
import { heroVoiceId } from "../../engine/audio/voice"
import { currentSoul } from "../../soul"
import { useTranslations } from "@/components/i18n/I18nProvider"
import type { BodyId } from "../../types"
import { emotionArt, type Emotion } from "../portraits"
import { statGuideText } from "../status/stat-bars"
import { GuideCard } from "./guide-card"
import { claimSpeech, useGuideLayer, useGuideStatus, useSpeaking } from "./guide-hooks"
import TEXT from "./guide-text.json"
import { GUIDE_TOUR, MOB_ASK_MS, MOB_ASK_R, guideMemory, rememberGuide } from "../../guide"
import { getGuide, setGuide } from "../../engine/guide-target"
import s from "./tour.module.css"

type T = (k: string, f: string) => string
const PT: Record<string, string[]> = TEXT
export const gtx = (t: T, key: string) => t(key, PT[key]?.[0] ?? key)

export interface TourStep {
  id: string
  text: string
  /** 08/12: a chave i18n da fala = o id do arquivo de voz (na voz do personagem) */
  say?: string
  sub?: string
  /** Seletor do elemento (holofote). Sem ele, o card fala com a tela toda escurecida. */
  target?: string
  /** Passo de toque: segue sozinho quando vira true (o elemento recebe o toque). */
  done?: () => boolean
  /** O elemento não apareceu em 1,5 s (ou `missMs`): pula o passo. */
  optional?: boolean
  /** G3: espera do passo opcional antes de pular (ms; padrão 1500). */
  missMs?: number
  emotion?: Emotion
  /** Escurece quase nada (para ver o mundo: a seta no chão). */
  light?: boolean
  /** Rótulo do botão de seguir (padrão "Próximo"; no último, "Entendi!"). */
  cta?: string
}

type Rect = { x: number; y: number; w: number; h: number }
const PAD = 8
const coarse = () => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches

/** O elemento apontado: com vários iguais (uma lista de "Trocar"), o primeiro que dá para tocar. */
function targetOf(sel: string): HTMLElement | null {
  const els = [...document.querySelectorAll<HTMLElement>(sel)]
  return els.find((el) => !(el as HTMLButtonElement).disabled && el.getAttribute("aria-disabled") !== "true") ?? els[0] ?? null
}

/**
 * G6: com a tela travada a pessoa não rola; se o elemento ficou escondido numa lista que rola
 * (o "Montar" da Forja fica abaixo da dobra), o holofote rola até ele.
 */
function reveal(sel?: string) {
  const el = sel ? targetOf(sel) : null
  if (!el) return
  const r = el.getBoundingClientRect()
  if (r.width < 2 || r.height < 2) return
  let hidden = r.top < 0 || r.left < 0 || r.bottom > window.innerHeight || r.right > window.innerWidth
  for (let p = el.parentElement; p && !hidden; p = p.parentElement) {
    const o = getComputedStyle(p)
    if (!/(auto|scroll|hidden)/.test(o.overflowX + o.overflowY)) continue
    const q = p.getBoundingClientRect()
    if (/(auto|scroll)/.test(o.overflowY) && (r.top < q.top - 1 || r.bottom > q.bottom + 1)) hidden = true
    if (/(auto|scroll)/.test(o.overflowX) && (r.left < q.left - 1 || r.right > q.right + 1)) hidden = true
  }
  if (hidden) el.scrollIntoView({ block: "center", inline: "center" })
}

function rectOf(sel?: string): Rect | null {
  if (!sel) return null
  const el = targetOf(sel)
  if (!el) return null
  const r = el.getBoundingClientRect()
  if (r.width < 2 || r.height < 2) return null
  // fora da tela não vale (o card some atrás da gaveta, por exemplo)
  if (r.right < 0 || r.bottom < 0 || r.left > window.innerWidth || r.top > window.innerHeight) return null
  return { x: r.left - PAD, y: r.top - PAD, w: r.width + PAD * 2, h: r.height + PAD * 2 }
}

const SPARKS = [0, 60, 120, 180, 240, 300].map((a, i) => ({ a, d: 2.6 + (i % 3) * 0.5 }))

/**
 * `locked` (G3, lição travada): sem "Pular" e sem Esc — só o buraco do holofote responde.
 * `count` = mostrar "i/n" no rótulo (a lição mostra o próprio progresso).
 */
export function TourRunner({ steps, body, eyebrow, onEnd, locked, count = true }: { steps: TourStep[]; body: BodyId; eyebrow: string; onEnd: (skipped: boolean) => void; locked?: boolean; count?: boolean }) {
  const t = useTranslations("MeuMundo") as T
  const [i, setI] = useState(0)
  const [rect, setRect] = useState<Rect | null>(null)
  const step = steps[Math.min(i, steps.length - 1)]
  const last = i >= steps.length - 1
  const ended = useRef(false)
  const end = useCallback(
    (skipped: boolean) => {
      if (ended.current) return
      ended.current = true
      onEnd(skipped)
    },
    [onEnd],
  )
  // um avanço por passo (o relógio do holofote pode pedir duas vezes antes de redesenhar)
  const moved = useRef(-1)
  const next = useCallback(() => {
    if (moved.current === i) return
    moved.current = i
    if (last) return end(false)
    setI(i + 1)
  }, [i, last, end])

  // o holofote segue o elemento (ele anima, a gaveta desliza); o passo opcional sem elemento pula
  useEffect(() => {
    const t0 = performance.now()
    let revealAt = 0
    const read = () => {
      if (locked && performance.now() >= revealAt) {
        revealAt = performance.now() + 500
        reveal(step.target)
      }
      const r = rectOf(step.target)
      setRect((o) => (r && o && Math.abs(o.x - r.x) < 1 && Math.abs(o.y - r.y) < 1 && Math.abs(o.w - r.w) < 1 && Math.abs(o.h - r.h) < 1 ? o : r))
      if (!r && step.target && step.optional && performance.now() - t0 > (step.missMs ?? 1500)) next()
      if (step.done?.()) next()
    }
    read()
    const id = window.setInterval(read, 110)
    return () => window.clearInterval(id)
  }, [step, next, locked])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        e.stopPropagation()
        // travado: o Esc é engolido (nem fecha a gaveta por baixo do holofote)
        if (!locked) end(true)
      }
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [end, locked])

  const vw = typeof window !== "undefined" ? window.innerWidth : 1280
  const vh = typeof window !== "undefined" ? window.innerHeight : 720
  const r = step.target ? rect : null
  // o card fica do lado oposto ao elemento (em cima se ele está embaixo)
  const cardTop = !!r && r.y + r.h / 2 > vh * 0.52
  const tap = !!step.done
  const pointerUp = !!r && r.y + r.h / 2 < vh * 0.5
  const px = r ? Math.max(28, Math.min(vw - 28, r.x + r.w / 2)) : 0
  const py = r ? (pointerUp ? r.y + r.h + 6 : r.y - 50) : 0

  return (
    <div className={s.root} role="dialog" aria-modal="true" aria-label={eyebrow}>
      {r ? (
        <>
          {/* tiras em volta do buraco: seguram o toque fora; o buraco só deixa passar no passo de toque */}
          <div className={s.block} style={{ left: 0, top: 0, width: vw, height: Math.max(0, r.y) }} />
          <div className={s.block} style={{ left: 0, top: r.y + r.h, width: vw, height: Math.max(0, vh - r.y - r.h) }} />
          <div className={s.block} style={{ left: 0, top: r.y, width: Math.max(0, r.x), height: r.h }} />
          <div className={s.block} style={{ left: r.x + r.w, top: r.y, width: Math.max(0, vw - r.x - r.w), height: r.h }} />
          {!tap && <div className={s.block} style={{ left: r.x, top: r.y, width: r.w, height: r.h }} />}
          <div className={s.hole} style={{ left: r.x, top: r.y, width: r.w, height: r.h, boxShadow: step.light ? "0 0 0 200vmax rgba(6,4,2,0.12)" : undefined }}>
            <span className={s.ring} aria-hidden />
            {SPARKS.map((k) => (
              <i key={k.a} className={s.spark} aria-hidden style={{ ["--a" as string]: `${k.a}deg`, ["--r" as string]: `${Math.max(r.w, r.h) / 2 + 6}px`, ["--d" as string]: `${k.d}s` }} />
            ))}
          </div>
          <svg className={s.pointer} data-up={pointerUp ? "" : undefined} style={{ left: px, top: py }} viewBox="0 0 44 44" aria-hidden>
            {/* mesma flecha da seta do caminho no mundo (engine/guide-path.ts arrowMesh): ponta larga,
                haste fina, dourado aceso sem contorno, com o halo dourado atrás */}
            <defs>
              <radialGradient id="mm-tour-halo">
                <stop offset="0" stopColor="#ffc74d" stopOpacity="0.75" />
                <stop offset="1" stopColor="#ffc74d" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="22" cy="22" r="22" fill="url(#mm-tour-halo)" />
            <path d={pointerUp ? "M22 3.4 L35.8 19.6 L27.1 19.6 L27.1 37 L16.9 37 L16.9 19.6 L8.2 19.6 Z" : "M22 40.6 L35.8 24.4 L27.1 24.4 L27.1 7 L16.9 7 L16.9 24.4 L8.2 24.4 Z"} fill="#ffeb9e" />
          </svg>
        </>
      ) : (
        <div className={s.dimAll} data-light={step.light ? "" : undefined} />
      )}
      <div className={s.card} style={cardTop ? { top: "max(12px, env(safe-area-inset-top))" } : { bottom: "max(14px, env(safe-area-inset-bottom))" }}>
        <GuideCard
          key={step.id}
          art={emotionArt(body, step.emotion ?? "happy")}
          eyebrow={count ? `${eyebrow} · ${i + 1}/${steps.length}` : eyebrow}
          text={step.text}
          voice={step.say ? heroVoiceId(step.say, currentSoul()?.temper) : null}
          sub={step.sub ? { text: step.sub } : null}
          actions={[
            ...(last || locked ? [] : [{ label: gtx(t, "gdSkip"), run: () => end(true) }]),
            ...(tap ? [] : [{ label: step.cta ?? (last ? gtx(t, "gdDone") : gtx(t, "gdNext")), primary: true, run: next }]),
          ]}
        />
      </div>
    </div>
  )
}

// ── os passos ───────────────────────────────────────────────────────────────
const exists = (sel: string) => () => !!document.querySelector(sel)

/** Os atributos que o tour explica (a mesma explicação do cartão da Ficha). */
const STAT_KEYS = [
  ["hp", "stHp", "HP"],
  ["atk", "gearStatAtk", "Força"],
  ["str", "gearStatAcc", "Acerto"],
  ["int", "atIntelligence", "Inteligência"],
  ["dex", "attrDexterity", "Destreza"],
  ["spd", "gearStatSpd", "Esquiva"],
] as const

export function worldTour(t: T, name: string): TourStep[] {
  const touch = coarse()
  const steps: TourStep[] = [
    { id: "hi", text: gtx(t, "gdTw1").replace("{name}", name), say: "gdTw1", emotion: "happy" },
    touch ? { id: "move", text: gtx(t, "gdTwMoveTouch"), say: "gdTwMoveTouch", target: '[data-tour="joystick"]', optional: true } : { id: "move", text: gtx(t, "gdTwMoveDesk"), say: "gdTwMoveDesk" },
    { id: "hud", text: gtx(t, "gdTwHud"), say: "gdTwHud", target: '[data-tour="hud"]', optional: true },
    { id: "energy", text: gtx(t, "gdTwEnergy"), say: "gdTwEnergy", target: '[data-tour="hud"]', optional: true, emotion: "tired" },
    { id: "stress", text: gtx(t, "gdTwStress"), say: "gdTwStress", target: '[data-tour="hud"]', optional: true },
    { id: "power", text: gtx(t, "gdTwPower"), say: "gdTwPower", target: '[data-tour="hud"]', optional: true },
    { id: "radar", text: gtx(t, "gdTwRadar"), say: "gdTwRadar", target: '[data-tour="radar"]', optional: true },
    { id: "mission", text: gtx(t, "gdTwMission"), say: "gdTwMission", target: '[data-tour="mission"]', optional: true },
    { id: "arrow", text: gtx(t, "gdTwArrow"), say: "gdTwArrow", light: true },
    {
      id: "menu",
      text: gtx(t, touch ? "gdTwMenu" : "gdTwMenuKey"),
      say: touch ? "gdTwMenu" : "gdTwMenuKey",
      target: '[data-tour="menu"]',
      done: exists("#mm-drawer[data-open]"),
      optional: true,
    },
    { id: "m-status", text: gtx(t, "gdTwMenuStatus"), say: "gdTwMenuStatus", target: '[data-tour="menu-status"]', optional: true },
    { id: "m-bag", text: gtx(t, "gdTwMenuBag"), say: "gdTwMenuBag", target: '[data-tour="menu-bag"]', optional: true },
    { id: "m-shop", text: gtx(t, "gdTwMenuShop"), say: "gdTwMenuShop", target: '[data-tour="menu-shop"]', optional: true },
    { id: "m-ranking", text: gtx(t, "gdTwMenuRanking"), say: "gdTwMenuRanking", target: '[data-tour="menu-ranking"]', optional: true },
    { id: "m-settings", text: gtx(t, "gdTwMenuSettings"), say: "gdTwMenuSettings", target: '[data-tour="menu-settings"]', optional: true },
    { id: "open-status", text: gtx(t, "gdTwOpenStatus"), say: "gdTwOpenStatus", target: '[data-tour="menu-status"]', done: exists('[data-tour="status"]'), optional: true },
    { id: "status", text: gtx(t, "gdTwStatusIntro"), say: "gdTwStatusIntro", target: '[data-tour="status-stats"]', optional: true },
  ]
  for (const [key, k, f] of STAT_KEYS) {
    const g = statGuideText(key, t)
    steps.push({
      id: `stat-${key}`,
      text: gtx(t, "gdTwStat"), say: "gdTwStat".replace("{label}", t(k, f)).replace("{where}", g.where),
      sub: gtx(t, "gdTwStatHow").replace("{how}", g.how),
      target: `[data-tour="stat-${key}"]`,
      optional: true,
    })
  }
  steps.push({ id: "stat-tap", text: gtx(t, "gdTwStatTap"), say: "gdTwStatTap", target: '[data-tour="status-stats"]', optional: true })
  steps.push({ id: "end", text: gtx(t, "gdTwStatusEnd"), say: "gdTwStatusEnd", cta: gtx(t, "gdLetsGo"), emotion: "happy" })
  return steps
}

export function fightTour(t: T): TourStep[] {
  const touch = coarse()
  return [
    { id: "hi", text: gtx(t, "gdTf1"), say: "gdTf1", emotion: "happy" },
    { id: "hp", text: gtx(t, "gdTfHp"), say: "gdTfHp", target: '[data-plate="me"]', optional: true },
    { id: "stam", text: gtx(t, "gdTfStam"), say: "gdTfStam", target: '[data-plate="me"]', optional: true, emotion: "tired" },
    { id: "power", text: gtx(t, "gdTfPower"), say: "gdTfPower", target: '[data-tour="fight-ult"]', optional: true },
    { id: "foe", text: gtx(t, "gdTfFoe"), say: "gdTfFoe", target: '[data-plate="foe"]', optional: true, emotion: "angry" },
    { id: "attack", text: gtx(t, touch ? "gdTfAttack" : "gdTfAttackKey"), say: touch ? "gdTfAttack" : "gdTfAttackKey", target: '[data-tour="fight-attack"]', optional: true },
    { id: "dodge", text: gtx(t, touch ? "gdTfDodge" : "gdTfDodgeKey"), say: touch ? "gdTfDodge" : "gdTfDodgeKey", target: '[data-tour="fight-dodge"]', optional: true },
    { id: "skills", text: gtx(t, "gdTfSkills"), say: "gdTfSkills", target: '[data-tour="fight-slash"]', optional: true },
    { id: "energy", text: gtx(t, "gdTfEnergy"), say: "gdTfEnergy", emotion: "tired" },
    { id: "go", text: gtx(t, "gdTfGo"), say: "gdTfGo", cta: gtx(t, "gdTfFight"), emotion: "angry" },
  ]
}

// ── a casca ──────────────────────────────────────────────────────────────────
/**
 * `ready` = a cena aberta, sem painel por cima (só para COMEÇAR; o tour abre a gaveta e o
 * STATUS no meio do caminho). `fighting` = uma luta na tela (o pedido do monstro some).
 */
export function TourHost({ body, name, ready, fighting }: { body: BodyId; name: string; ready: boolean; fighting: boolean }) {
  const t = useTranslations("MeuMundo") as T
  const [tour, setTour] = useState<TourStep[] | null>(null)
  const speaking = useSpeaking()

  const start = useCallback(() => {
    if (!claimSpeech("tour")) return false
    setTour(worldTour(t, name))
    return true
  }, [t, name])

  // 1ª entrada: espera a tela assentar (HUD e radar na tela) e começa
  useEffect(() => {
    if (tour || !ready || speaking || guideMemory().world) return
    const id = window.setTimeout(() => {
      if (document.querySelector('[data-tour="hud"]') && document.querySelector('[data-tour="radar"]')) start()
    }, 2500)
    return () => window.clearTimeout(id)
  }, [tour, ready, speaking, start])

  // "Rever o tour" (Ajustes)
  useEffect(() => {
    const on = () => {
      if (!tour) start()
    }
    window.addEventListener(GUIDE_TOUR, on)
    return () => window.removeEventListener(GUIDE_TOUR, on)
  }, [tour, start])

  const end = useCallback(() => {
    rememberGuide({ world: true })
    setTour(null)
    claimSpeech(null, "tour")
  }, [])

  return (
    <>
      {tour && <TourRunner steps={tour} body={body} eyebrow={gtx(t, "gdTour")} onEnd={end} />}
      {!tour && <MobAsk body={body} ready={ready} fighting={fighting} />}
    </>
  )
}

/** "Olha! Tem um monstro ali — vamos?" (até a primeira luta; no máximo 1 vez a cada 20 min). */
function MobAsk({ body, ready, fighting }: { body: BodyId; ready: boolean; fighting: boolean }) {
  const t = useTranslations("MeuMundo") as T
  const gs = useGuideStatus()
  const speaking = useSpeaking()
  const [ask, setAsk] = useState<number | null>(null)
  const [hint, setHint] = useState(false)

  // monstro perto, ninguém falando, ainda não lutou: pergunta
  useEffect(() => {
    if (ask !== null || !ready || fighting || speaking || gs.mob == null || gs.mob > MOB_ASK_R) return
    const mem = guideMemory()
    if (mem.fight || !mem.world || Date.now() - (mem.mobAsk ?? 0) < MOB_ASK_MS) return
    if (!claimSpeech("mob")) return
    rememberGuide({ mobAsk: Date.now() })
    setAsk(gs.mob)
  }, [ask, ready, fighting, speaking, gs.mob])

  const close = useCallback(() => {
    setAsk(null)
    claimSpeech(null, "mob")
  }, [])

  // indo até o monstro: chegou perto → "toca em Lutar"; a luta abriu, sumiu o monstro ou 3 min → solta a seta
  const following = useGuideLayer().layer === "mob"
  useEffect(() => {
    if (!following) return
    if (fighting || gs.mob == null) {
      setGuide("mob", null)
      setHint(false)
      return
    }
    if (gs.arrived && getGuide()?.by === "mob") setHint(true)
  }, [following, fighting, gs.mob, gs.arrived])
  useEffect(() => {
    if (!following) return
    const id = window.setTimeout(() => setGuide("mob", null), 3 * 60 * 1000)
    return () => window.clearTimeout(id)
  }, [following])
  useEffect(() => {
    if (!hint) return
    const id = window.setTimeout(() => setHint(false), 6000)
    return () => window.clearTimeout(id)
  }, [hint])

  if (fighting || (!ask && !hint) || (!ready && !hint)) return null
  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-[74] flex justify-center px-2"
      style={{ bottom: coarse() ? "calc(max(16px, env(safe-area-inset-bottom)) + 168px)" : "max(20px, env(safe-area-inset-bottom))" }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {ask !== null ? (
        <GuideCard
          art={emotionArt(body, "angry")}
          eyebrow={gtx(t, "gdMission")}
          text={gtx(t, "gdMobSay").replace("{d}", String(Math.round(ask)))}
          actions={[
            { label: gtx(t, "gdMobNo"), run: close },
            {
              label: gtx(t, "gdMobGo"),
              primary: true,
              run: () => {
                setGuide("mob", { to: "mob" })
                close()
              },
            },
          ]}
          onClose={close}
          closeLabel={t("close", "Fechar")}
        />
      ) : (
        <GuideCard compact art={emotionArt(body, "angry")} text={gtx(t, "gdMobNear")} />
      )}
    </div>
  )
}
