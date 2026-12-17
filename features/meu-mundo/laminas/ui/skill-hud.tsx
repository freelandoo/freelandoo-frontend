"use client"

// features/meu-mundo/laminas/ui/skill-hud.tsx — os botões de habilidade da luta (2026-11-03).
//
// Desenho da imagem de referência do Alex ("combate mobile RPG premium"):
// ATACAR grande dourado embaixo à direita; ESQUIVAR azul à esquerda dele;
// em arco por cima: INVESTIDA (6 s), CORTE MÁGICO (8 s), PODER MÁXIMO (12 s
// depois de usar; enche com os acertos) e ESCUDO DE LUZ (18 s). Os ícones
// são os da referência (public/meu-mundo/laminas/skills, por
// pipeline/laminas/build_skill_icons.py); aro, recarga, selo de tempo e o
// texto o jogo desenha por cima (recarga ao vivo e os 3 idiomas).
//
// A recarga é a da REGRA (hud.cd, vem do fight.ts) — o botão só mostra; quem
// decide se a habilidade sai é a luta (e o servidor, na re-simulação).
// Cada botão é um elemento próprio: joystick e botões aceitam vários dedos.
//
// 2026-11-07: uma tela só para todos; ícone, nome, cor e o efeito do botão cheio vêm do kit do
// personagem (abilities/registry). Estados: pronto, soltando, recarga, carregando, cheio,
// bloqueado e ligado. A arte do ícone não leva aro: tudo isso é camada do botão.

import { useEffect, useRef, useState } from "react"
import { ChevronsUp, Swords, Wind } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { anton } from "../../ui/hud/fight-plate"
import { JUMP, POWER, SKILLS, type Cooldowns, type SkillId } from "../sim/fight"
import type { AbilityKit, AbilitySlot } from "../abilities/registry"
import s from "./skill-hud.module.css"

const ICON = "/meu-mundo/laminas"

/** Posições na imagem de referência (941 × 1672): centro e diâmetro, contados do canto de baixo à direita. */
const LAYOUT = {
  attack: { r: 201, b: 242, w: 270, h: 274 },
  dodge: { r: 448, b: 150, w: 195, h: 155 },
  dash: { r: 512, b: 315, d: 160 },
  slash: { r: 459, b: 475, d: 160 },
  ult: { r: 298, b: 535, d: 160 },
  shield: { r: 124, b: 480, d: 160 },
  /** Show na luta (16/12): SALTAR (o pulo), por cima do Poder e do Escudo (longe do joystick). */
  jump: { r: 211, b: 690, d: 140 },
}
/** A referência tem a margem do aparelho embutida (~16 px na tela dela). */
const REF_MARGIN = 36

/** Faíscas do botão cheio: ângulo e atraso. */
const EMBERS = [[20, 0], [75, 0.5], [130, 0.95], [190, 0.25], [245, 0.75], [305, 1.2], [345, 0.6]] as const

const TONE: Record<SkillId | "ult", string> = { slash: "#ff8a2a", dash: "#3aa8ff", shield: "#b26bff", ult: "#ffb02e" }

export interface SkillHudProps {
  cd: Cooldowns
  power: number
  /** Escudo ainda aceso (s). */
  shield: number
  /** Identidade de quem joga: ícones, nomes e o efeito do botão cheio. */
  kit: AbilityKit
  /** O que está saindo agora. */
  casting: AbilitySlot | null
  /** Caído ou fim de luta: os botões apagam. */
  locked: boolean
  /** Computador: mostra as teclas. */
  keys: boolean
  /** Habilidade recusada agora (o botão treme). */
  denied: { id: SkillId | "ult" | "jump"; n: number } | null
  onAttack: () => void
  /** Show na luta: este corpo pula (onda 1 — canJump); sem isto o botão não aparece. */
  jump?: boolean
  /** Show na luta: pular (no ar, atacar = mergulho). */
  onJump: () => void
  onDodge: () => void
  onSkill: (id: SkillId) => void
  onPower: () => void
}

/**
 * Apresentação 07 (D5): variante SEM a placa dourada — círculo escuro translúcido com o desenho
 * dentro; a cor só aparece quando está pronto. Fica atrás de uma chave até o Alex escolher entre o
 * par: `localStorage["mm-fight-buttons"] = "plain"` ou `?mmbtn=plain`. Sem a chave, o desenho atual.
 * Medidas da variante (Anexo A §9.4, em px num celular de 390): ATACAR 72, habilidades 50, ESQUIVAR 52.
 */
export type ButtonLook = "gold" | "plain"
const PLAIN = { attack: 72, skill: 50, dodge: 52 }
export function useButtonLook(): ButtonLook {
  const [look, setLook] = useState<ButtonLook>("gold")
  useEffect(() => {
    let v: string | null = null
    try {
      v = new URLSearchParams(window.location.search).get("mmbtn") ?? window.localStorage.getItem("mm-fight-buttons")
    } catch {
      v = null
    }
    if (v === "plain") setLook("plain")
  }, [])
  return look
}

/** Onde acaba (de baixo para cima, em px, sem a margem segura) a zona dos botões: a borda de cima do botão mais alto. */
export function skillZoneTop(k: number) {
  return Math.round((Math.max(LAYOUT.ult.b + LAYOUT.ult.d / 2, LAYOUT.jump.b + LAYOUT.jump.d / 2) - REF_MARGIN) * k)
}

/** Escala: px da tela por px da referência (celular em pé ≈ largura/941). */
export function useSkillScale() {
  const [k, setK] = useState(0.42)
  useEffect(() => {
    const f = () => setK(Math.min(window.innerWidth / 941, window.innerHeight / 1500, 0.46))
    f()
    window.addEventListener("resize", f)
    return () => window.removeEventListener("resize", f)
  }, [])
  return k
}

/** `data-press` enquanto o dedo está em cima (o CSS faz o aperto e o quique). */
function usePress() {
  const [on, setOn] = useState(false)
  return {
    "data-press": on ? "1" : "0",
    onPointerUp: () => setOn(false),
    onPointerCancel: () => setOn(false),
    onPointerLeave: () => setOn(false),
    press: () => setOn(true),
  }
}

/** Liga um atributo por `ms` quando `trigger` muda (pronta de novo, recusada). */
function usePulse(trigger: unknown, ms: number, when = true) {
  const [on, setOn] = useState(false)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (!when) return
    setOn(true)
    const id = setTimeout(() => setOn(false), ms)
    return () => clearTimeout(id)
  }, [trigger, ms, when])
  return on
}

function Stopwatch() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 13.5V9.5M9.5 2.5h5M12 2.5V6" />
    </svg>
  )
}

function SkillButton({
  id,
  k,
  icon,
  label,
  keyName,
  left,
  total,
  fill,
  max,
  denied,
  active,
  casting,
  locked,
  family,
  toneOf,
  plain,
  onFire,
}: {
  id: SkillId | "ult"
  k: number
  icon: string
  label: string
  keyName: string | null
  /** Recarga restante e a cheia (s). */
  left: number
  total: number
  /** Poder: carga 0–1 (null nas outras). */
  fill: number | null
  max: boolean
  denied: number
  /** Escudo aceso (anel violeta). */
  active: boolean
  casting: boolean
  locked: boolean
  /** Família do personagem: muda o efeito do botão cheio. */
  family: string
  /** Cor do poder deste personagem. */
  toneOf: string
  /** Variante sem placa (D5). */
  plain: boolean
  onFire: () => void
}) {
  const L = LAYOUT[id]
  const size = plain ? PLAIN.skill : L.d * k
  const cooling = left > 0.05
  const ready = usePulse(cooling, 650, !cooling)
  const shake = usePulse(denied, 320, denied > 0)
  const p = usePress()
  const frac = cooling ? left / total : 0
  const R = 46
  const C = 2 * Math.PI * R
  // aro azul: na recarga mostra o que já voltou; o poder mostra a carga
  const arc = fill !== null && !cooling ? fill : cooling ? 1 - frac : 1
  const tone = id === "ult" ? toneOf : TONE[id]
  // a carga pulsa a cada quarto da barra, sem esperar encher
  const quarter = fill === null ? 0 : Math.floor(fill * 4)
  const step = usePulse(quarter, 420, fill !== null && quarter > 0 && !max)
  const state = locked ? "disabled" : casting ? "casting" : cooling ? "cooldown" : max ? "max" : active ? "active" : fill !== null ? "charging" : "ready"
  const shown = cooling ? `${Math.ceil(left)}s` : fill !== null && !max ? `${Math.round(fill * 100)}%` : `${total}s`
  return (
    <button
      type="button"
      aria-label={label}
      data-tour={`fight-${id}`}
      className={`${s.btn} ${cooling ? s.cooling : !max && fill === null ? s.idlePulse : ""} ${max ? s.max : ""}`}
      data-state={state}
      data-family={family}
      data-step={step ? "1" : "0"}
      data-ready={ready ? "1" : "0"}
      data-denied={shake ? "1" : "0"}
      style={{ right: (L.r - REF_MARGIN) * k, bottom: (L.b - REF_MARGIN) * k, width: size, height: size, ["--tone" as string]: tone, fontSize: Math.max(11, size * 0.2) }}
      data-press={p["data-press"]}
      onPointerDown={(e) => {
        e.preventDefault()
        p.press()
        onFire()
      }}
      onPointerUp={p.onPointerUp}
      onPointerCancel={p.onPointerCancel}
      onPointerLeave={p.onPointerLeave}
    >
      <div className={s.face}>
        {max && (
          <div className={s.aura}>
            <span className={s.bloom} />
            <span className={s.rays} />
          </div>
        )}
        <div className={s.art}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${ICON}/${icon}.webp`} alt="" draggable={false} />
          {fill !== null && !cooling && !max && <div className={s.fillGlow} style={{ opacity: fill * 0.8 }} />}
          {max && <div className={s.glint} />}
          {cooling && <div className={s.shade} style={{ ["--left" as string]: `${frac * 360}deg` }} />}
        </div>
        <svg className={s.ringSvg} viewBox="0 0 100 100">
          <defs>
            <linearGradient id={`mm-sk-bronze-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#d9a35c" />
              <stop offset="0.5" stopColor="#7a4a22" />
              <stop offset="1" stopColor="#c48a48" />
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r="47" fill="none" stroke="#120a08" strokeWidth="5" />
          <circle cx="50" cy="50" r="46" fill="none" stroke={`url(#mm-sk-bronze-${id})`} strokeWidth="4.2" />
          <circle cx="50" cy="50" r="41.6" fill="none" stroke="#2a160c" strokeWidth="1.2" />
          <circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            stroke={max ? "#ffc44d" : active ? "#c88bff" : "#5fd2ff"}
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeDasharray={`${C * arc} ${C}`}
            transform="rotate(-90 50 50)"
            style={{ filter: `drop-shadow(0 0 2px ${max ? "#ffb02e" : "#3ab8ff"})`, transition: "stroke-dasharray 120ms linear" }}
          />
        </svg>
        {max && <div className={s.comet} />}
        {max && <div className={s.comet2} />}
        {max && EMBERS.map(([a, d]) => <i key={a} className={s.ember} style={{ ["--a" as string]: `${a}deg`, ["--d" as string]: `${d}s` }} />)}
        <div className={s.gem} />
        <div className={`${s.badge} ${anton.className}`}>
          {fill !== null && !cooling && !max ? null : <Stopwatch />}
          {shown}
        </div>
        {max && <div className={`${s.maxTag} ${anton.className}`}>MAX</div>}
        <div className={s.flash} />
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <span key={a} className={s.spark} style={{ ["--a" as string]: `${a}deg` }} />
        ))}
        {keyName && <span className={s.key}>{keyName}</span>}
      </div>
    </button>
  )
}

/** Show na luta (16/12): o botão SALTAR (pulo) — redondo, com a recarga da regra (cd.jump) por cima. */
function JumpButton({ k, left, locked, denied, keyName, label, onFire }: { k: number; left: number; locked: boolean; denied: number; keyName: string | null; label: string; onFire: () => void }) {
  const L = LAYOUT.jump
  const size = Math.max(48, L.d * k)
  const cooling = left > 0.05
  const shake = usePulse(denied, 320, denied > 0)
  const p = usePress()
  return (
    <button
      type="button"
      aria-label={label}
      data-tour="fight-jump"
      className={s.btn}
      data-state={locked ? "disabled" : cooling ? "cooldown" : "ready"}
      data-denied={shake ? "1" : "0"}
      data-press={p["data-press"]}
      style={{ right: (L.r - REF_MARGIN) * k, bottom: (L.b - REF_MARGIN) * k, width: size, height: size, opacity: locked ? 0.45 : 1 }}
      onPointerDown={(e) => {
        e.preventDefault()
        p.press()
        onFire()
      }}
      onPointerUp={p.onPointerUp}
      onPointerCancel={p.onPointerCancel}
      onPointerLeave={p.onPointerLeave}
    >
      <div className={s.face}>
        <div className={s.plainFace}>
          <ChevronsUp className={s.plainIcon} style={{ width: "48%", height: "48%", marginTop: "-16%" }} aria-hidden />
          <span className={`${s.plainLabel} ${anton.className}`}>{label}</span>
          {cooling && <div style={{ position: "absolute", inset: 0, borderRadius: "50%", background: `conic-gradient(rgba(0,0,0,0.55) ${(left / JUMP.cd) * 360}deg, transparent 0)` }} />}
        </div>
        <span className={s.plainRing} />
        {keyName && <span className={s.key}>{keyName}</span>}
      </div>
    </button>
  )
}

export function SkillHud({ kit, casting, locked, cd, power, shield, keys, denied, onAttack, onDodge, onSkill, onPower, onJump, jump }: SkillHudProps) {
  const t = useTranslations("MeuMundo")
  const k = useSkillScale()
  const look = useButtonLook()
  const plain = look === "plain"
  const atk = usePress()
  const dg = usePress()
  const fill = Math.max(0, Math.min(1, power / POWER.max))
  const max = fill >= 1 && cd.ult <= 0.05
  const deniedN = (id: SkillId | "ult" | "jump") => (denied && denied.id === id ? denied.n : 0)
  const nameOf = (slot: AbilitySlot) => t(kit.slots[slot].name.key, kit.slots[slot].name.fallback)
  const common = (slot: AbilitySlot) => ({ icon: kit.slots[slot].icon, casting: casting === slot, locked, family: kit.family, toneOf: kit.tone, plain })
  const A = LAYOUT.attack
  const D = LAYOUT.dodge
  return (
    <div className={s.root} data-look={look} data-tour="fight-skills" style={{ right: "max(16px, env(safe-area-inset-right))", bottom: "max(16px, env(safe-area-inset-bottom))", width: 1, height: 1 }}>
      <SkillButton id="dash" k={k} {...common("dash")} label={nameOf("dash")} keyName={keys ? "2" : null} left={cd.dash} total={SKILLS.dash.cd} fill={null} max={false} denied={deniedN("dash")} active={false} onFire={() => onSkill("dash")} />
      <SkillButton id="slash" k={k} {...common("slash")} label={nameOf("slash")} keyName={keys ? "1" : null} left={cd.slash} total={SKILLS.slash.cd} fill={null} max={false} denied={deniedN("slash")} active={false} onFire={() => onSkill("slash")} />
      <SkillButton id="ult" k={k} {...common("ult")} label={nameOf("ult")} keyName={keys ? "Q" : null} left={cd.ult} total={SKILLS.ult.cd} fill={fill} max={max} denied={deniedN("ult")} active={false} onFire={onPower} />
      {jump && <JumpButton k={k} left={cd.jump ?? 0} locked={locked} denied={deniedN("jump")} keyName={keys ? "C" : null} label={t("laminasBtnJump", "SALTAR")} onFire={onJump} />}
      <SkillButton id="shield" k={k} {...common("shield")} label={nameOf("shield")} keyName={keys ? "3" : null} left={cd.shield} total={SKILLS.shield.cd} fill={null} max={false} denied={deniedN("shield")} active={shield > 0} onFire={() => onSkill("shield")} />
      <button
        type="button"
        aria-label={t("laminasBtnDodge", "ESQUIVAR")}
        className={s.btn}
        data-tour="fight-dodge"
        data-press={dg["data-press"]}
        style={{ right: (D.r - REF_MARGIN) * k, bottom: (D.b - REF_MARGIN) * k, width: plain ? PLAIN.dodge : D.w * k, height: plain ? PLAIN.dodge : D.h * k, borderRadius: plain ? "50%" : "45%" }}
        onPointerDown={(e) => {
          e.preventDefault()
          dg.press()
          onDodge()
        }}
        onPointerUp={dg.onPointerUp}
        onPointerCancel={dg.onPointerCancel}
        onPointerLeave={dg.onPointerLeave}
      >
        <div className={s.face}>
          {plain ? (
            <div className={s.plainFace}>
              <Wind className={s.plainIcon} style={{ width: "46%", height: "46%", marginTop: "-14%" }} aria-hidden />
              <span className={`${s.plainLabel} ${anton.className}`}>{t("laminasBtnDodge", "ESQUIVAR")}</span>
            </div>
          ) : (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className={s.whole} src={`${ICON}/skills/dodge.webp`} alt="" draggable={false} />
              <span className={`${s.label} ${anton.className}`} style={{ top: "66.5%", fontSize: D.h * k * 0.19 }}>
                {t("laminasBtnDodge", "ESQUIVAR")}
              </span>
            </>
          )}
          <div className={`${s.burst} ${s.dodgeBurst}`} />
          {keys && <span className={s.key}>K</span>}
        </div>
      </button>
      <button
        type="button"
        aria-label={t("laminasBtnAttack", "ATACAR")}
        className={s.btn}
        data-tour="fight-attack"
        data-press={atk["data-press"]}
        style={{ right: (A.r - REF_MARGIN) * k, bottom: (A.b - REF_MARGIN) * k, width: plain ? PLAIN.attack : A.w * k, height: plain ? PLAIN.attack : A.h * k }}
        onPointerDown={(e) => {
          e.preventDefault()
          atk.press()
          onAttack()
        }}
        onPointerUp={atk.onPointerUp}
        onPointerCancel={atk.onPointerCancel}
        onPointerLeave={atk.onPointerLeave}
      >
        <div className={s.face}>
          {plain ? (
            <div className={s.plainFace}>
              <Swords className={s.plainIcon} style={{ width: "50%", height: "50%" }} aria-hidden />
              <span className={s.plainRing} />
            </div>
          ) : (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className={s.whole} src={`${ICON}/skills/attack.webp`} alt="" draggable={false} />
              <span className={`${s.label} ${anton.className}`} style={{ top: "66%", fontSize: A.h * k * 0.135 }}>
                {t("laminasBtnAttack", "ATACAR")}
              </span>
            </>
          )}
          <div className={s.burst} />
          {keys && <span className={s.key} style={{ left: "14%", top: "14%" }}>J</span>}
        </div>
      </button>
    </div>
  )
}
