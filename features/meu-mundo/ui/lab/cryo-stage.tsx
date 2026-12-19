"use client"

// features/meu-mundo/ui/lab/cryo-stage.tsx — o palco da CRIOGENIA (pedido do Alex, 09/11; refeito em 02/12/2026).
//
// O palco do antigo vestuário (CharacterStage): seus personagens, um por vez, deslizando para o lado.
// Três telas, todas aqui:
//   • FREEZER — quem anda com você tem "Congelar" (a linha desce e ele vira gelo). Congelado, ninguém
//     anda com você: dá para DESCONGELAR qualquer um dos seus (ele sai andando), MISTURAR ou USAR
//     FRAGMENTOS. Enquanto ninguém anda com você, não dá para sair ("você não pode sair sem personagem").
//     O congelar é do aparelho até a próxima ação: o servidor congela de verdade dentro de
//     use/fuse/summon (sempre um vivo por pessoa — MeuMundoCharacterService.freezeActive);
//   • MISTURAR — escolhe um (o card aparece), escolhe outro (o card aparece), a espécie, e o FILME
//     (MIX_FILM: entra quando a arte chegar); depois o modal com o filho em 3D e os status ao lado.
//     Resultado fixo: o primeiro passa a personalidade e 20% de cada atributo (characters/rules.ts MIX);
//   • USAR FRAGMENTOS — a mochila de fragmentos dos jogáveis: 200 de um especial ou 250 de um deus
//     despertam o personagem (uma animaçãozinha e ele aparece, no mesmo modal).
// 02/12/2026 (Alex): embrião, genética, acelerador e Cápsula saíram do jogo.
// Só apresentação: tudo é conferido no servidor (MeuMundoCharacterService.use/fuse/summon).

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ArrowLeft, Award, ChevronLeft, ChevronRight, FlaskConical, Loader2, Lock, Plus, SkipForward, Snowflake, Sparkles, X } from "lucide-react"
import { getToken, getStoredUser } from "@/lib/auth"
import { getCharacters, postCharacterFuse, postCharacterSummon, postCharacterUse } from "../../data"
import type { CharacterSummary, CharactersResult, FragmentOffer } from "../../types"

/** Dias treinados (03/12/2026): o servidor manda; resposta antiga sem o campo = 0. */
const trained = (c: CharacterSummary) => c.trainedDays ?? 0
const canMix = (c: CharacterSummary) => trained(c) >= FUSION.MIN_DAYS
import { CHAR_RANK_PCT, FUSION, MIX_GRADE, mixGrade, mixInherit, mixOutlook, mixPercent, mixSpecies, type MixGrade } from "../../characters/rules"
import { speciesName } from "../../characters/names"
import { temperLabel, type Temper } from "../../soul"
import { CharacterStage } from "../../engine/character-stage"
import { BACKDROP, StageBackdrop } from "../kit/stage-backdrop"
import { PORTRAIT } from "../portraits"
import { EvoButton, EvoToast } from "../hud/hud-kit"
import { EVO, archivo, teko } from "../status/evo-skin"
import { MM } from "../hud/tokens"
import { CertificateDoc } from "../status/certificate-doc"
import { ICE, portraitOfSpecies, type CryoMode } from "./lab-panel"
import { WaxSeal, charRankLabel } from "../kit/rank-seal"
import { RANK } from "../kit/aether-tokens"
import { toCharRank } from "../../characters/life-rank"

type Tr = (key: string, fallback: string) => string
type View = "freezer" | "mix" | "summon"

/** O filme da mistura (arquivo em /public). null = ainda não feito: passa a vinheta de espera. */
const MIX_FILM: string | null = null
/** Quanto a vinheta fica no ar sem o filme (ms); com o filme, vale o fim dele. */
const FILM_MS = 4200
/** A animação de despertar (ms). */
const SUMMON_MS = 2200

/** Deslizar: distância mínima (px) e tempo máximo (ms) para trocar de personagem. */
const SWIPE = { dx: 60, ms: 450 }
const ATTRS = ["strength", "speed", "dexterity", "intelligence", "accuracy"] as const
/** O enquadramento do modal do resultado (o personagem à esquerda dos status). */
const RESULT_FRAME = { feetX: 0.5, feetY: 0.92, figure: 0.8, still: true, face: Math.PI - 0.25 }
const FROST_IMG = "saturate(.45) hue-rotate(160deg) brightness(1.1)"

const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)
const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/** O resultado (mistura ou despertar) que o modal mostra. */
/** CLASSE (10/12/2026): a revelação — a classe que nasceu e, na mistura, a base (maior dos pais) e se subiu. */
type Outcome = { kind: "mix" | "summon"; id: string; inherited?: Record<string, number>; rank?: { id: string; base?: string; up?: boolean } | null }
/** O que está na tela de espera: o filme da mistura ou a animação de despertar. */
type Show = { kind: "mix"; a: CharacterSummary; b: CharacterSummary } | { kind: "summon"; species: string }

const viewOf = (m: CryoMode): View => (m === "mix" ? "mix" : m === "summon" ? "summon" : "freezer")

export default function CryoStage({ t, initial = "cryo", onClose }: { t: Tr; initial?: CryoMode; onClose: () => void }) {
  const [data, setData] = useState<CharactersResult | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [view, setView] = useState<View>(() => viewOf(initial))
  const [certOf, setCertOf] = useState<string | null>(null)
  const [focus, setFocus] = useState<string | null>(null)
  /** Quem andava com você foi para o freezer (no aparelho; o servidor congela na próxima ação). */
  const [iced, setIced] = useState(false)
  /** 04/12 (Alex: "burle essa regra para os admins, ... ele já é substituído na hora"): admin troca, mistura e usa
   * fragmentos sem congelar antes (o servidor já congela o ativo na mesma ação). A janela só abre no aparelho. */
  const [admin] = useState(() => {
    const u = typeof window === "undefined" ? null : getStoredUser()
    return !!u && (!!u.is_admin || !!u.roles?.some((r) => r.desc_role === "Administrator"))
  })
  const [show, setShow] = useState<Show | null>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const swipe = useRef<{ x: number; y: number; at: number } | null>(null)
  const stripRef = useRef<HTMLDivElement | null>(null)
  const stageRef = useRef<CharacterStage | null>(null)
  /** O que o palco mostra agora (não refaz o personagem quando nada mudou). */
  const shown = useRef<{ id: string; holo: boolean } | null>(null)
  /** Termina a espera antes da hora ("Pular" / fim do filme). */
  const endShow = useRef<(() => void) | null>(null)
  const summonKey = useRef<{ species: string; key: string } | null>(null)

  const say = useCallback((msg: string, ms = 3200) => {
    setNotice(msg)
    window.setTimeout(() => setNotice(null), ms)
  }, [])

  useEffect(() => {
    const token = getToken()
    if (!token) return
    let alive = true
    void getCharacters(token).then((r) => {
      if (!alive) return
      if (r.ok) setData(r.data)
      else setFailed(r.error)
    })
    return () => {
      alive = false
    }
  }, [])

  // o palco (motor próprio; fechar descarta tudo)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const stage = new CharacterStage(canvas, reducedMotion())
    stageRef.current = stage
    return () => {
      stageRef.current = null
      shown.current = null
      stage.dispose()
    }
  }, [])

  // o ativo primeiro, depois os congelados
  const list = useMemo(() => {
    const all = (data?.characters.list ?? []).filter((c) => c.status === "alive" || c.status === "capsule")
    return [...all.filter((c) => c.status === "alive"), ...all.filter((c) => c.status === "capsule")]
  }, [data])
  const active = list.find((c) => c.status === "alive") ?? null
  const idx = Math.max(0, focus ? list.findIndex((c) => c.id === focus) : 0)
  const cur: CharacterSummary | undefined = list[idx]
  /** Está no gelo (congelado de verdade, ou o ativo que acabou de entrar no freezer). */
  const frozen = useCallback((c: CharacterSummary) => c.status === "capsule" || (iced && c.status === "alive"), [iced])

  useEffect(() => {
    if (!cur) return
    const holo = frozen(cur)
    if (shown.current && shown.current.id === cur.id && shown.current.holo === holo) return
    shown.current = { id: cur.id, holo }
    void stageRef.current?.show({ body: cur.body, holo, color: ICE.glow, accent: "#FFFFFF", look: "" }).catch(() => {})
  }, [cur, frozen])

  const go = useCallback(
    (d: number) => {
      if (!list.length) return
      setFocus(list[(idx + d + list.length) % list.length].id)
    },
    [list, idx]
  )
  // a fileira acompanha quem está no palco
  useEffect(() => {
    const el = stripRef.current?.querySelector<HTMLElement>(`[data-cryo="${cur?.id ?? ""}"]`)
    el?.scrollIntoView?.({ behavior: "smooth", inline: "center", block: "nearest" })
  }, [cur?.id])

  /** Sair: só com alguém andando com você. */
  const leave = useCallback(() => {
    if (iced) return say(t("cryNoLeave", "Você não pode sair sem personagem: descongele alguém, misture ou use fragmentos."), 4200)
    onClose()
  }, [iced, onClose, say, t])

  const overlay = !!(certOf || show || outcome)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (overlay) {
        if (e.key === "Escape" && certOf) setCertOf(null)
        return
      }
      if (view !== "freezer") {
        if (e.key === "Escape") setView("freezer")
        return
      }
      if (e.key === "ArrowLeft") go(-1)
      else if (e.key === "ArrowRight") go(1)
      else if (e.key === "Escape") leave()
    }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  }, [go, leave, view, overlay, certOf])

  const onDown = (e: React.PointerEvent) => {
    swipe.current = { x: e.clientX, y: e.clientY, at: performance.now() }
  }
  const onUp = (e: React.PointerEvent) => {
    const s0 = swipe.current
    swipe.current = null
    if (!s0 || busy) return
    const dx = e.clientX - s0.x
    const dy = e.clientY - s0.y
    if (Math.abs(dx) >= SWIPE.dx && Math.abs(dx) > Math.abs(dy) * 1.5 && performance.now() - s0.at <= SWIPE.ms) go(dx < 0 ? 1 : -1)
  }

  /** Congelar quem anda com você (a linha desce no palco). */
  const freeze = async () => {
    if (!active || iced || busy) return
    setFocus(active.id)
    if (shown.current?.id === active.id && !shown.current.holo) {
      setBusy(true)
      shown.current = { id: active.id, holo: true }
      await stageRef.current?.freeze().catch(() => {})
      setBusy(false)
    }
    setIced(true)
    say(t("cryIced", "Congelado. Agora ninguém anda com você: descongele alguém, misture ou use fragmentos."), 4200)
  }

  /** Descongelar: o que acabou de entrar volta (só no aparelho); um da lista sai andando (servidor). */
  const thaw = async (c: CharacterSummary) => {
    const token = getToken()
    if (!token || busy) return
    setBusy(true)
    if (c.status === "capsule") {
      const r = await postCharacterUse(token, c.id)
      if (!r.ok) {
        setBusy(false)
        return say(r.error)
      }
      await stageRef.current?.materialize().catch(() => {})
      shown.current = { id: c.id, holo: false }
      setData(r.data)
    } else {
      await stageRef.current?.materialize().catch(() => {})
      shown.current = { id: c.id, holo: false }
    }
    setIced(false)
    setBusy(false)
    setFocus(c.id)
    say(t("cryThawedWalk", "Descongelado: agora ele anda com você."))
  }

  /** A espera (filme / animação) roda junto com o pedido; termina quando os dois acabam. */
  const waitShow = (s: Show, ms: number) => {
    setShow(s)
    return new Promise<void>((done) => {
      const end = () => {
        endShow.current = null
        done()
      }
      endShow.current = end
      window.setTimeout(end, reducedMotion() ? Math.min(ms, 900) : ms)
    })
  }

  /** Depois da mistura ou do despertar: o novo sai andando e aparece no modal. */
  const arrived = (r: CharactersResult, o: Outcome) => {
    const kid = r.characters.list.find((c) => c.id === o.id)
    setShow(null)
    setData(r)
    setIced(false)
    setFocus(o.id)
    if (kid) {
      shown.current = { id: kid.id, holo: false }
      void stageRef.current?.show({ body: kid.body, holo: false, color: ICE.glow, accent: "#FFFFFF", look: "" }).catch(() => {})
    }
    setOutcome(o)
  }

  const mix = async (a: CharacterSummary, b: CharacterSummary, species: string) => {
    const token = getToken()
    if (!token || busy) return
    setBusy(true)
    const [r] = await Promise.all([postCharacterFuse(token, a.id, b.id, species), waitShow({ kind: "mix", a, b }, MIX_FILM ? 120_000 : FILM_MS)])
    setBusy(false)
    if (!r.ok || !r.data.fused) {
      setShow(null)
      return say(r.ok ? t("cryMixFailed", "A mistura não aconteceu. Tente de novo.") : r.error)
    }
    arrived(r.data, { kind: "mix", id: r.data.fused.child, inherited: r.data.fused.inherited, rank: r.data.fused.rank ?? null })
  }

  const summon = async (o: FragmentOffer) => {
    const token = getToken()
    if (!token || busy) return
    if (!summonKey.current || summonKey.current.species !== o.species) summonKey.current = { species: o.species, key: newKey() }
    setBusy(true)
    const [r] = await Promise.all([postCharacterSummon(token, o.species, summonKey.current.key), waitShow({ kind: "summon", species: o.species }, SUMMON_MS)])
    setBusy(false)
    if (!r.ok) {
      setShow(null)
      return say(r.error)
    }
    summonKey.current = null
    const id = r.data.summoned?.id ?? r.data.characters.list.find((c) => c.status === "alive")?.id
    if (!id) {
      setShow(null)
      setData(r.data)
      return
    }
    arrived(r.data, { kind: "summon", id, rank: r.data.summoned?.rank ? { id: r.data.summoned.rank } : null })
  }

  const status = (c: CharacterSummary) =>
    c.status === "alive" ? (iced ? t("cryJustIced", "No freezer · ninguém anda com você") : t("cryActive", "Ativo · andando com você")) : t("cryFrozen", "Congelado")
  const result = outcome ? (data?.characters.list.find((c) => c.id === outcome.id) ?? null) : null
  const tabs: [View, string, React.ReactNode][] = [
    ["freezer", t("pvFreezer", "Freezer"), <Snowflake key="f" className="h-4 w-4" />],
    ["mix", t("pvMix", "Misturar personagens"), <FlaskConical key="m" className="h-4 w-4" />],
    ["summon", t("pvSummon", "Usar fragmentos"), <Sparkles key="s" className="h-4 w-4" />],
  ]

  return (
    <div className={`${archivo.className} fixed inset-0 z-[95] select-none overflow-hidden bg-black`}>
      {/* o freezer do laboratório: as cápsulas criogênicas em pé, com um facho frio sobre o pedestal */}
      <StageBackdrop ids={[BACKDROP.cryo]} active={BACKDROP.cryo} position="50% 58%" shade={0.4} />
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse 38% 34% at 50% 60%, rgba(115,224,255,.14) 0%, rgba(115,224,255,0) 70%)" }} />
      <canvas
        ref={canvasRef}
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={() => (swipe.current = null)}
        className="absolute inset-0 h-full w-full touch-none"
        style={{ cursor: "grab" }}
        aria-label={cur ? speciesName(cur.species, t) : t("cryTitle", "Criogenia")}
      />

      {/* topo */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-4" style={{ paddingTop: "max(14px, env(safe-area-inset-top))" }}>
        <div style={{ textShadow: "0 2px 8px rgba(0,0,0,0.6)" }}>
          <div className="text-[11px] font-bold uppercase tracking-[0.2em] max-[759px]:hidden" style={{ color: ICE.glow }}>
            {t("labTitle", "Laboratório de Criogenia")}
          </div>
          <h1 className={`${teko.className} flex items-center gap-2 whitespace-nowrap text-[46px] font-bold uppercase leading-none tracking-[0.08em] max-[759px]:text-[28px]`} style={{ color: ICE.frost }}>
            <Snowflake className="h-8 w-8 max-[759px]:h-5 max-[759px]:w-5" style={{ color: ICE.glow }} />
            {t("pvFreezer", "Freezer")}
          </h1>
        </div>
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2 max-[759px]:w-full max-[759px]:justify-start">
          {tabs.map(([v, label, icon]) => (
            <EvoButton key={v} size="sm" variant={view === v ? "gold" : "ghost"} icon={icon} disabled={!data || busy} onClick={() => setView(v)}>
              {label}
            </EvoButton>
          ))}
          <button
            type="button"
            onClick={leave}
            className="flex min-h-10 items-center gap-1.5 px-3 text-[13px] font-bold uppercase tracking-wide"
            style={{ background: MM.surface, border: `1px solid ${ICE.line}`, color: iced ? EVO.mudo : ICE.frost, boxShadow: MM.shadowSoft }}
          >
            {iced ? <Lock className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />} {t("cryBack", "Voltar ao laboratório")}
          </button>
        </div>
      </div>

      {failed ? (
        <div className="absolute inset-0 grid place-items-center">
          <p className="p-5" style={{ background: MM.surface, color: EVO.perigo }}>
            {failed}
          </p>
        </div>
      ) : !data ? (
        <div className="absolute inset-0 grid place-items-center" style={{ color: ICE.frost }}>
          <Loader2 className="h-7 w-7 animate-spin" />
        </div>
      ) : (
        <>
          {list.length > 1 &&
            (["prev", "next"] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => go(dir === "prev" ? -1 : 1)}
                aria-label={dir === "prev" ? t("cryPrev", "Anterior") : t("cryNext", "Próximo")}
                className={`absolute top-[42%] flex h-14 w-14 -translate-y-1/2 items-center justify-center rounded-full max-[759px]:h-11 max-[759px]:w-11 ${dir === "prev" ? "left-3 sm:left-6" : "right-3 sm:right-6"}`}
                style={{ color: ICE.frost, background: MM.surface, border: `1px solid ${ICE.line}`, boxShadow: MM.shadow }}
              >
                {dir === "prev" ? <ChevronLeft className="h-7 w-7" /> : <ChevronRight className="h-7 w-7" />}
              </button>
            ))}

          {/* a placa de quem está no palco, com a fileira dos seus em cima */}
          {cur && (
            <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 px-3 pb-[max(14px,env(safe-area-inset-bottom))]">
              {list.length > 1 && (
                <div ref={stripRef} className="flex w-full max-w-[600px] gap-1.5 overflow-x-auto pb-0.5" role="listbox" aria-label={t("cryList", "Seus personagens")} style={{ scrollbarWidth: "none" }}>
                  {list.map((c) => {
                    const on = c.id === cur.id
                    const ice = frozen(c)
                    return (
                      <button
                        key={c.id}
                        type="button"
                        role="option"
                        aria-selected={on}
                        data-cryo={c.id}
                        onClick={() => setFocus(c.id)}
                        className="flex w-[64px] shrink-0 flex-col items-center gap-0.5 p-1"
                        style={{ background: on ? "rgba(115,224,255,.18)" : "rgba(0,0,0,.35)", border: `1px solid ${on ? (ice ? ICE.glow : MM.gold) : ICE.line}`, borderRadius: MM.radius.card }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element -- retrato local do jogo */}
                        <img src={PORTRAIT[c.body] ?? PORTRAIT.sergio} alt="" draggable={false} className="h-[60px] w-[48px] object-cover object-top" style={{ borderRadius: 6, filter: ice ? FROST_IMG : undefined }} />
                        <span className="w-full truncate text-center text-[10px] font-bold uppercase" style={{ color: ice ? ICE.frost : MM.gold }}>
                          {c.petName || speciesName(c.species, t)}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
              <div className="flex w-full max-w-[600px] flex-wrap items-center gap-3 p-4 max-[759px]:p-2.5" style={{ background: MM.surface, border: `1px solid ${frozen(cur) ? ICE.line : MM.gold}`, boxShadow: MM.shadow }}>
                <div className="min-w-[60%] flex-1">
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: frozen(cur) ? ICE.glow : MM.gold }}>
                    {frozen(cur) && <Snowflake className="h-3.5 w-3.5" />}
                    {status(cur)}
                  </div>
                  <div className={`${teko.className} truncate text-[34px] font-bold uppercase leading-none max-[759px]:text-[24px]`} style={{ color: MM.text }}>
                    {cur.petName || speciesName(cur.species, t)}
                  </div>
                  <div className="mt-1 text-[12.5px]" style={{ color: MM.muted }}>
                    {[
                      speciesName(cur.species, t),
                      cur.sex === "f" ? t("chFemale", "fêmea") : t("chMale", "macho"),
                      cur.serialText,
                      cur.adult ? t("chAdult", "Adulto") : t("chYoung", "Jovem"),
                      cur.power != null ? t("chPower", "Poder {n}").replace("{n}", String(cur.power)) : null,
                      cur.mixCount ? t("cryMixCount", "{n} misturas").replace("{n}", String(cur.mixCount)) : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                  {list.length > 1 && (
                    <p className="mt-1 text-[11px]" style={{ color: MM.muted }}>
                      {t("crySwipe", "{i} de {n} · deslize para o lado").replace("{i}", String(idx + 1)).replace("{n}", String(list.length))}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <EvoButton size="sm" variant="ghost" icon={<Award className="h-4 w-4" />} onClick={() => setCertOf(cur.certCode)}>
                    {t("cryCert", "Certidão")}
                  </EvoButton>
                  {cur.status === "alive" && !iced ? (
                    <EvoButton variant="gold" size="md" icon={busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Snowflake className="h-4 w-4" />} disabled={busy} onClick={() => void freeze()}>
                      {t("cryFreeze", "Congelar")}
                    </EvoButton>
                  ) : (
                    <EvoButton variant="gold" size="md" icon={busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Snowflake className="h-4 w-4" />} disabled={busy || (!iced && !admin)} onClick={() => void thaw(cur)}>
                      {t("cryThaw", "Descongelar")}
                    </EvoButton>
                  )}
                </div>
                <p className="w-full text-[12px]" style={{ color: MM.muted }}>
                  {!iced
                    ? cur.status === "alive"
                      ? t("cryFreezeHint", "Congele quem anda com você para descongelar outro, misturar ou usar fragmentos.")
                      : admin
                        ? t("cryAdminSwap", "Admin: troca na hora, sem congelar antes.")
                        : t("cryThawHint", "Para descongelar este, primeiro congele quem anda com você.")
                    : t("cryIcedHint", "Ninguém anda com você: descongele um dos seus, misture ou use fragmentos.")}
                </p>
              </div>
            </div>
          )}
          {!cur && (
            <div className="absolute inset-0 grid place-items-center">
              <p className="p-5" style={{ background: MM.surface, color: MM.muted }}>
                {t("cryEmptyFreezer", "Nenhum personagem no freezer.")}
              </p>
            </div>
          )}
        </>
      )}

      {data && view !== "freezer" && !iced && !admin && (
        <IcePanel t={t} title={view === "mix" ? t("pvMix", "Misturar personagens") : t("pvSummon", "Usar fragmentos")} icon={<Lock className="h-6 w-6" style={{ color: ICE.glow }} />} onClose={() => setView("freezer")}>
          <p className="mt-2 text-[14px]" style={{ color: EVO.branco }}>
            {t("cryFreezeFirst", "Primeiro quem anda com você entra no freezer. Depois de congelar, você mistura ou usa fragmentos — e só sai daqui com alguém andando com você.")}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <EvoButton variant="gold" size="md" icon={<Snowflake className="h-4 w-4" />} disabled={busy || !active} onClick={() => void freeze()}>
              {t("cryFreeze", "Congelar")}
            </EvoButton>
          </div>
        </IcePanel>
      )}
      {data && view === "summon" && <span hidden data-tour="lab-summon-panel" />}
      {data && view === "mix" && (iced || admin) && <MixPanel t={t} data={data} busy={busy} onMix={(a, b, s) => void mix(a, b, s)} onClose={() => setView("freezer")} />}
      {data && view === "summon" && (iced || admin) && <SummonPanel t={t} data={data} busy={busy} onSummon={(o) => void summon(o)} onClose={() => setView("freezer")} />}

      {show && <ShowOverlay t={t} show={show} onSkip={busy ? null : () => endShow.current?.()} onEnded={() => endShow.current?.()} />}

      {outcome && result && (
        <ResultModal
          t={t}
          c={result}
          outcome={outcome}
          onDone={() => {
            setOutcome(null)
            setView("freezer")
          }}
        />
      )}

      {certOf && (
        <div className="absolute inset-0 z-30 flex items-start justify-center overflow-y-auto bg-black/70 p-3 pt-[max(16px,env(safe-area-inset-top))]" onClick={() => setCertOf(null)}>
          <div className="relative w-full max-w-[660px]" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setCertOf(null)} aria-label={t("chClose", "Fechar")} className="absolute -top-1 right-0 z-10 p-2" style={{ color: "#2B2117" }}>
              <X className="h-5 w-5" />
            </button>
            <CertificateDoc code={certOf} t={t} />
          </div>
        </div>
      )}

      {notice && (
        <div className="pointer-events-none fixed inset-x-0 top-20 z-40 flex justify-center px-4">
          <EvoToast>{notice}</EvoToast>
        </div>
      )}
    </div>
  )
}

// ─── peças ────────────────────────────────────────────────────────────────────
function IcePanel({ title, icon, onClose, children, t }: { title: string; icon: React.ReactNode; onClose: () => void; children: React.ReactNode; t: Tr }) {
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/55 p-3" onClick={onClose}>
      <div
        className="relative max-h-[92dvh] w-full max-w-[760px] overflow-y-auto p-4"
        style={{ background: `linear-gradient(180deg, ${ICE.panel}, ${ICE.deep})`, border: `1px solid ${ICE.line}`, borderRadius: MM.radius.card, boxShadow: "0 0 28px rgba(115,224,255,.18)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className={`${teko.className} flex items-center gap-2 text-[30px] uppercase tracking-[0.08em]`} style={{ color: ICE.frost }}>
            {icon}
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label={t("chClose", "Fechar")} className="p-2" style={{ color: EVO.branco }}>
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function useAttrNames(t: Tr): Record<string, string> {
  return {
    strength: t("atStrength", "Força"),
    speed: t("atSpeed", "Velocidade"),
    dexterity: t("attrDexterity", "Destreza"),
    intelligence: t("atIntelligence", "Inteligência"),
    accuracy: t("attrAccuracy", "Acurácia"),
  }
}

const temperOf = (x: string | null | undefined, t: Tr) => (x ? (temperLabel(x as Temper, t) ?? x) : "—")
const fmt = (n: number | undefined) => (Math.round((n ?? 0) * 10) / 10).toLocaleString()

/** 03/12/2026: a nota do personagem na mistura (o servidor manda; servidor antigo = longe da morte). */
const gradeOf = (c: CharacterSummary): MixGrade => c.mixGrade ?? mixGrade(c.age)
const gradePct = (g: MixGrade) => `${(MIX_GRADE[g] * 100).toLocaleString("pt-BR")}%`
function gradeLabel(c: CharacterSummary, t: Tr) {
  const g = gradeOf(c)
  const who = c.age?.final ? t("cryFinal", "Falecido") : g === "young" ? t("cryNotNear", "Longe da morte") : t("cryOld", "Velho")
  const seal = g === "quality" ? ` · ${t("agSeal", "Selo de qualidade")}` : ""
  return `${who}${seal} · ${gradePct(g)}`
}

function Pick({ c, on, disabled, onClick, t }: { c: CharacterSummary; on: boolean; disabled?: boolean; onClick: () => void; t: Tr }) {
  const ice = c.status === "capsule"
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex min-w-0 items-center gap-2.5 p-2 text-left disabled:opacity-40"
      style={{ background: on ? "rgba(115,224,255,.16)" : "rgba(0,0,0,.25)", border: `1px solid ${on ? ICE.glow : ICE.line}`, borderRadius: MM.radius.card }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={PORTRAIT[c.body] ?? PORTRAIT.sergio} alt="" className="h-14 w-10 shrink-0 object-cover" style={{ borderRadius: 6, filter: ice ? FROST_IMG : undefined }} />
      <span className="min-w-0">
        <span className={`${teko.className} block truncate text-[19px] uppercase leading-none`} style={{ color: ICE.frost }}>
          {c.petName || speciesName(c.species, t)}
        </span>
        <span className="mt-0.5 block text-[11.5px] leading-snug" style={{ color: EVO.mudo }}>
          {[
            speciesName(c.species, t),
            trained(c) === 1 ? t("cryTrained1", "1 dia treinado") : t("cryTrainedN", "{n} dias treinados").replace("{n}", String(trained(c))),
            c.power != null ? t("chPower", "Poder {n}").replace("{n}", String(c.power)) : null,
          ].join(" · ")}
        </span>
        <span className="mt-0.5 block text-[11.5px] font-semibold leading-snug" style={{ color: gradeOf(c) === "quality" ? MM.gold : ICE.frost }}>
          {gradeLabel(c, t)}
        </span>
      </span>
    </button>
  )
}

/** O card de um lado da mistura: vazio ("Escolher") ou o personagem com os status. */
function MixCard({ c, label, on, onClick, t }: { c: CharacterSummary | null; label: string; on: boolean; onClick: () => void; t: Tr }) {
  const names = useAttrNames(t)
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[210px] w-full flex-col items-stretch p-2.5 text-left"
      style={{ background: on ? "rgba(115,224,255,.14)" : "rgba(0,0,0,.28)", border: `1px ${c ? "solid" : "dashed"} ${on ? ICE.glow : ICE.line}`, borderRadius: MM.radius.card }}
    >
      <span className="text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: ICE.glow }}>
        {label}
      </span>
      {c ? (
        <span className="mt-1.5 flex gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={PORTRAIT[c.body] ?? PORTRAIT.sergio} alt="" className="h-[150px] w-[96px] shrink-0 object-cover object-top max-[420px]:h-[120px] max-[420px]:w-[76px]" style={{ borderRadius: 8 }} />
          <span className="min-w-0 flex-1">
            <span className={`${teko.className} block truncate text-[22px] uppercase leading-none`} style={{ color: ICE.frost }}>
              {c.petName || speciesName(c.species, t)}
            </span>
            <span className="mt-0.5 block text-[11.5px]" style={{ color: EVO.mudo }}>
              {[speciesName(c.species, t), c.sex === "f" ? t("chFemale", "fêmea") : t("chMale", "macho"), c.power != null ? t("chPower", "Poder {n}").replace("{n}", String(c.power)) : null].filter(Boolean).join(" · ")}
            </span>
            <span className="mt-0.5 block text-[11.5px]" style={{ color: EVO.branco }}>
              {temperOf(c.temper, t)}
            </span>
            <span className="mt-1 block space-y-0.5 text-[11.5px]">
              {ATTRS.map((k) => (
                <span key={k} className="flex justify-between gap-2" style={{ color: EVO.branco }}>
                  <span className="truncate">{names[k]}</span>
                  <b>{fmt(c.attrs?.[k])}</b>
                </span>
              ))}
            </span>
          </span>
        </span>
      ) : (
        <span className="flex flex-1 flex-col items-center justify-center gap-1" style={{ color: ICE.frost }}>
          <Plus className="h-8 w-8" style={{ color: ICE.glow }} />
          <span className={`${teko.className} text-[20px] uppercase`}>{t("cryPick", "Escolher")}</span>
        </span>
      )}
    </button>
  )
}

function MixPanel({ t, data, busy, onMix, onClose }: { t: Tr; data: CharactersResult; busy: boolean; onMix: (a: CharacterSummary, b: CharacterSummary, species: string) => void; onClose: () => void }) {
  const names = useAttrNames(t)
  const all = data.characters.list.filter((c) => c.status === "alive" || c.status === "capsule")
  // 03/12/2026 (Alex): na lista só quem você já treinou (1 dia ou mais); ninguém com zero dia
  const chars = all.filter(canMix).sort((x, y) => trained(y) - trained(x) || (y.power ?? 0) - (x.power ?? 0))
  const untrained = all.length - chars.length
  const [a, setA] = useState<string | null>(null)
  const [b, setB] = useState<string | null>(null)
  const [picking, setPicking] = useState<"a" | "b" | null>("a")
  const [pick, setPick] = useState<string | null>(null)
  const A = chars.find((c) => c.id === a) ?? null
  const B = chars.find((c) => c.id === b) ?? null
  const options = A && B ? mixSpecies(A.species, B.species) : []
  // a espécie: a escolhida, ou a única possível
  const species = options.length === 1 ? options[0] : pick && options.includes(pick) ? pick : null
  // 03/12/2026 (Alex): a % vem da qualidade dos dois e vale sobre o maior atributo de cada um
  const pct = A && B ? mixPercent(gradeOf(A), gradeOf(B)) : 0
  const inherit = A && B ? mixInherit(A.peaks, B.peaks, pct) : null
  const outlook = inherit ? mixOutlook(inherit) : null
  const aName = A ? A.petName || speciesName(A.species, t) : ""

  const choose = (c: CharacterSummary) => {
    if (picking === "a") {
      setA(c.id)
      setPicking(b ? null : "b")
    } else if (picking === "b") {
      setB(c.id)
      setPicking(null)
    }
    setPick(null)
  }

  return (
    <IcePanel t={t} title={t("pvMix", "Misturar personagens")} icon={<FlaskConical className="h-6 w-6" style={{ color: ICE.glow }} />} onClose={onClose}>
      <p className="mt-1 text-[13px]" style={{ color: EVO.mudo }}>
        {t("cryMixIntro4", "Escolha dois personagens que você já treinou (1 dia ou mais). O filho leva uma parte do maior atributo dos dois, pela qualidade de cada um: velho com selo de qualidade 15%, velho sem selo 5%, longe da morte 2,5% (dois com selo = 30%). O primeiro passa a personalidade; você escolhe a espécie entre as dos dois. Os dois somem e o filho sai andando com você, com 15 anos.")}
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <MixCard c={A} label={t("cryMixFirst2", "1. O primeiro")} on={picking === "a"} onClick={() => setPicking("a")} t={t} />
        <MixCard c={B} label={t("cryMixSecond2", "2. O segundo")} on={picking === "b"} onClick={() => setPicking("b")} t={t} />
      </div>

      {picking && (
        <div className="mt-3">
          <div className="text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: ICE.glow }}>
            {picking === "a" ? t("cryPickFirst", "Escolha o primeiro") : t("cryPickSecond", "Escolha o segundo")}
          </div>
          {chars.length ? (
            <div className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {chars.map((c) => (
                <Pick key={c.id} c={c} t={t} on={(picking === "a" ? a : b) === c.id} disabled={(picking === "a" ? b : a) === c.id} onClick={() => choose(c)} />
              ))}
            </div>
          ) : (
            <p className="mt-1.5 p-3 text-[13px]" style={{ color: EVO.branco, background: "rgba(0,0,0,.28)", border: `1px dashed ${ICE.line}`, borderRadius: MM.radius.card }}>
              {t("cryNoneTrained", "Nenhum personagem treinado ainda. Ande e treine com um deles pelo menos 1 dia para ele poder entrar na mistura.")}
            </p>
          )}
          {untrained > 0 && (
            <p className="mt-1.5 text-[12px]" style={{ color: EVO.mudo }}>
              {(untrained === 1 ? t("cryHiddenUntrained1", "1 personagem ainda sem nenhum dia de treino não aparece aqui.") : t("cryHiddenUntrainedN", "{n} personagens ainda sem nenhum dia de treino não aparecem aqui.")).replace("{n}", String(untrained))}
            </p>
          )}
        </div>
      )}

      {A && B && outlook && <MixOutlookBox t={t} outlook={outlook} names={names} />}

      {A && B && inherit && (
        <div className="mt-4 space-y-3 p-3" style={{ background: "rgba(0,0,0,.28)", border: `1px solid ${ICE.line}`, borderRadius: MM.radius.card }}>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: EVO.mudo }}>
              {t("cryMixSpecies", "3. A espécie do filho")}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {options.map((sp) => (
                <EvoButton key={sp} size="sm" variant={species === sp ? "gold" : "ghost"} onClick={() => setPick(sp)}>
                  {speciesName(sp, t)}
                </EvoButton>
              ))}
            </div>
          </div>
          <p className="text-[13px]" style={{ color: EVO.branco }}>
            {t("cryTemperFirst", "Personalidade: {p}, a de {s}.").replace("{p}", temperOf(A.temper, t)).replace("{s}", aName)}
          </p>
          <p className="text-[13px]" style={{ color: EVO.branco }}>
            {t("cryInheritBoth", "Herança: {p} do maior atributo dos dois ({a} + {b})")
              .replace("{p}", `${(pct * 100).toLocaleString("pt-BR")}%`)
              .replace("{a}", gradePct(gradeOf(A)))
              .replace("{b}", gradePct(gradeOf(B)))}
            {outlook ? ` · ${t("cryOutlookTotalShort", "{p} de status acima do padrão (esperado)").replace("{p}", pctText(outlook.total.pct))}` : ""}
          </p>
          <p className="text-[12.5px]" style={{ color: "#FFB4A8" }}>
            {t("cryMixWarn2", "Os dois somem (ficam no histórico). O filho sai andando com você.")}
          </p>
          <EvoButton variant="gold" size="md" icon={busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FlaskConical className="h-4 w-4" />} disabled={busy || !species} onClick={() => species && onMix(A, B, species)}>
            {species ? t("cryMixGo", "Misturar agora") : t("cryPickSpecies", "Escolha a espécie")}
          </EvoButton>
        </div>
      )}
    </IcePanel>
  )
}

const pctText = (p: number) => `${p >= 0 ? "+" : ""}${Math.round(p * 100).toLocaleString()}%`

/**
 * Quanto a mistura dá EM CIMA DO PADRÃO (03/12/2026, pedido do Alex): por atributo, a faixa com que um
 * personagem novo chega, o mínimo garantido do filho, o esperado e a chance de a herança passar do
 * padrão. A conta é a da regra (characters/rules.ts mixOutlook).
 */
function MixOutlookBox({ t, outlook, names }: { t: Tr; outlook: ReturnType<typeof mixOutlook>; names: Record<string, string> }) {
  const tot = outlook.total
  const up = tot.pct > 0.005
  return (
    <div className="mt-3 p-3" style={{ background: "rgba(0,0,0,.28)", border: `1px solid ${up ? ICE.glow : ICE.line}`, borderRadius: MM.radius.card }}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: EVO.mudo }}>
            {t("cryOutlookTitle", "O filho em cima do padrão")}
          </div>
          <div className="text-[12px]" style={{ color: EVO.mudo }}>
            {t("cryOutlookSub2", "A herança dos dois comparada com quem chega sem mistura")}
          </div>
        </div>
        <div className={`${teko.className} text-[34px] leading-none`} style={{ color: up ? MM.gold : ICE.frost }}>
          {pctText(tot.pct)}
        </div>
      </div>
      <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto_auto_auto_auto] gap-x-3 gap-y-1 text-[12.5px]" style={{ color: EVO.branco }}>
        <span className="text-[10.5px] font-bold uppercase tracking-[0.12em]" style={{ color: EVO.mudo }}>{t("cryOutlookAttr", "Atributo")}</span>
        <span className="text-right text-[10.5px] font-bold uppercase tracking-[0.12em]" style={{ color: EVO.mudo }}>{t("cryOutlookStd", "Padrão")}</span>
        <span className="text-right text-[10.5px] font-bold uppercase tracking-[0.12em]" style={{ color: EVO.mudo }}>{t("cryOutlookKid", "Filho")}</span>
        <span className="text-right text-[10.5px] font-bold uppercase tracking-[0.12em]" style={{ color: EVO.mudo }}>{t("cryOutlookAbove", "Acima")}</span>
        <span className="text-right text-[10.5px] font-bold uppercase tracking-[0.12em]" style={{ color: EVO.mudo }}>{t("cryOutlookChance", "Chance")}</span>
        {ATTRS.map((k) => {
          const o = outlook.attrs[k]
          if (!o) return null
          const sure = o.chance >= 1
          return (
            <span key={k} className="contents">
              <span className="truncate">{names[k]}</span>
              <span className="text-right" style={{ color: EVO.mudo }}>{o.lo === o.hi ? fmt(o.lo) : `${fmt(o.lo)}–${fmt(o.hi)}`}</span>
              <b className="text-right">{sure || o.min === o.expected ? fmt(o.min) : `≈${fmt(o.expected)}`}</b>
              <b className="text-right" style={{ color: (o.pct ?? (o.min > 0 ? 1 : 0)) > 0.005 ? MM.gold : EVO.mudo }}>
                {o.pct == null ? (o.min > 0 ? `+${fmt(o.min)}` : "—") : pctText(o.pct)}
              </b>
              <span className="text-right" style={{ color: sure ? ICE.glow : EVO.mudo }}>{`${Math.round(o.chance * 100)}%`}</span>
            </span>
          )
        })}
      </div>
      <p className="mt-2 text-[11.5px] leading-snug" style={{ color: EVO.mudo }}>
        {t("cryOutlookHow", "O filho fica com o maior entre o que ele nasceria (a faixa do padrão) e a herança. \"Chance\" = a chance de a herança passar do padrão; 100% = garantido.")}
      </p>
    </div>
  )
}

/** "Usar fragmentos": a mochila dos fragmentos de personagem. */
function SummonPanel({ t, data, busy, onSummon, onClose }: { t: Tr; data: CharactersResult; busy: boolean; onSummon: (o: FragmentOffer) => void; onClose: () => void }) {
  const offers = [...(data.characters.lab?.fragments ?? [])].sort((x, y) => Number(y.have >= y.need) - Number(x.have >= x.need) || y.have / y.need - x.have / x.need)
  return (
    <IcePanel t={t} title={t("pvSummon", "Usar fragmentos")} icon={<Sparkles className="h-6 w-6" style={{ color: ICE.glow }} />} onClose={onClose}>
      <p className="mt-1 text-[13px]" style={{ color: EVO.mudo }}>
        {t("crySummonIntro", "Sua mochila de fragmentos. Com 200 de um especial ou 250 de um deus, aperte Despertar: ele acorda com 15 anos e sai andando com você.")}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {offers.map((o) => {
          const ready = o.have >= o.need
          const pct = Math.min(100, Math.round((o.have / o.need) * 100))
          return (
            <div key={o.species} className="flex flex-col p-2" style={{ background: ready ? "rgba(242,183,5,.10)" : "rgba(0,0,0,.28)", border: `1px solid ${ready ? MM.gold : ICE.line}`, borderRadius: MM.radius.card }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={portraitOfSpecies(o.species)} alt="" className="h-28 w-full object-cover object-top" style={{ borderRadius: 6, filter: ready ? undefined : FROST_IMG }} />
              <div className={`${teko.className} mt-1.5 truncate text-[19px] uppercase leading-none`} style={{ color: ICE.frost }}>
                {speciesName(o.species, t)}
              </div>
              <div className="text-[10.5px] font-bold uppercase tracking-[0.12em]" style={{ color: o.kind === "god" ? MM.gold : ICE.glow }}>
                {o.kind === "god" ? t("labFragGod", "Deus") : t("labFragSpecial", "Especial")}
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden" style={{ background: "rgba(255,255,255,.12)", borderRadius: 999 }} aria-hidden>
                <div className="h-full" style={{ width: `${pct}%`, background: ready ? MM.gold : ICE.glow, borderRadius: 999 }} />
              </div>
              <div className="mt-1 text-[12px]" style={{ color: EVO.mudo }}>
                {t("labFragHave", "{have}/{need} fragmentos").replace("{have}", String(Math.min(o.have, 9999))).replace("{need}", String(o.need))}
              </div>
              <div className="mt-1.5">
                <EvoButton size="sm" data-tour="lab-awaken" variant={ready ? "gold" : "ghost"} icon={<Sparkles className="h-4 w-4" />} disabled={busy || !ready} onClick={() => onSummon(o)}>
                  {t("crySummonGo", "Despertar")}
                </EvoButton>
              </div>
            </div>
          )
        })}
      </div>
      {offers.length === 0 && (
        <p className="mt-3 text-[13px]" style={{ color: EVO.mudo }}>
          {t("crySummonEmpty", "Nenhum fragmento de personagem na mochila ainda.")}
        </p>
      )}
    </IcePanel>
  )
}

/** A espera: o filme da mistura (ou a vinheta até ele chegar) e a animação de despertar. */
function ShowOverlay({ t, show, onSkip, onEnded }: { t: Tr; show: Show; onSkip: (() => void) | null; onEnded: () => void }) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setOn(true))
    return () => window.cancelAnimationFrame(id)
  }, [])
  const slow = "transform 3.2s cubic-bezier(.5,0,.3,1), opacity 3.2s ease, filter 3.2s ease"
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center overflow-hidden bg-black" role="status" aria-live="polite">
      {show.kind === "mix" && MIX_FILM ? (
        <video src={MIX_FILM} autoPlay muted playsInline onEnded={onEnded} className="absolute inset-0 h-full w-full object-cover" />
      ) : show.kind === "mix" ? (
        <>
          <div aria-hidden className="absolute inset-0" style={{ background: `radial-gradient(circle at 50% 50%, rgba(115,224,255,${on ? 0.45 : 0.05}) 0%, rgba(0,0,0,0) 55%)`, transition: "background 3.2s ease" }} />
          <div className="relative flex h-[260px] w-full max-w-[520px] items-center justify-center">
            {[show.a, show.b].map((c, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={c.id}
                src={PORTRAIT[c.body] ?? PORTRAIT.sergio}
                alt=""
                className="absolute h-[220px] w-[140px] object-cover object-top"
                style={{
                  borderRadius: 10,
                  border: `1px solid ${ICE.line}`,
                  transform: `translateX(${on ? 0 : i === 0 ? -150 : 150}px) scale(${on ? 0.6 : 1})`,
                  opacity: on ? 0 : 1,
                  filter: on ? "brightness(3) blur(6px)" : "none",
                  transition: slow,
                }}
              />
            ))}
            <FlaskConical className="absolute h-16 w-16" style={{ color: ICE.glow, opacity: on ? 1 : 0, transform: `scale(${on ? 1.4 : 0.4})`, transition: slow }} />
          </div>
        </>
      ) : (
        <div className="relative flex h-[300px] w-full max-w-[420px] items-center justify-center">
          <div aria-hidden className="absolute inset-0" style={{ background: `radial-gradient(circle at 50% 50%, rgba(242,183,5,${on ? 0.4 : 0}) 0%, rgba(0,0,0,0) 60%)`, transition: "background 1.8s ease" }} />
          {Array.from({ length: 10 }, (_, i) => {
            const ang = (i / 10) * Math.PI * 2
            return (
              <Sparkles
                key={i}
                aria-hidden
                className="absolute h-5 w-5"
                style={{ color: i % 2 ? MM.gold : ICE.glow, transform: on ? "translate(0,0) scale(.2)" : `translate(${Math.cos(ang) * 150}px, ${Math.sin(ang) * 150}px)`, opacity: on ? 0 : 1, transition: "transform 1.6s cubic-bezier(.6,0,.4,1), opacity 1.6s ease" }}
              />
            )
          })}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={portraitOfSpecies(show.species)} alt="" className="h-[220px] w-[140px] object-cover object-top" style={{ borderRadius: 10, opacity: on ? 1 : 0, filter: on ? "none" : "brightness(4) blur(8px)", transform: `scale(${on ? 1 : 0.7})`, transition: "opacity 1.4s ease .6s, filter 1.4s ease .6s, transform 1.4s ease .6s" }} />
        </div>
      )}
      <p className={`${teko.className} relative mt-4 text-[30px] uppercase tracking-[0.12em]`} style={{ color: ICE.frost, textShadow: "0 2px 10px rgba(0,0,0,.7)" }}>
        {show.kind === "mix" ? t("cryMixing", "Misturando…") : t("crySummoning", "Despertando {s}…").replace("{s}", speciesName(show.species, t))}
      </p>
      {show.kind === "mix" && (
        <div className="absolute bottom-[max(18px,env(safe-area-inset-bottom))] right-4">
          <EvoButton size="sm" variant="ghost" icon={<SkipForward className="h-4 w-4" />} disabled={!onSkip} onClick={() => onSkip?.()}>
            {t("cryFilmSkip", "Pular")}
          </EvoButton>
        </div>
      )}
    </div>
  )
}

/** O resultado: o personagem em 3D (o gelo vira ele) e os status ao lado. */
function ResultModal({ t, c, outcome, onDone }: { t: Tr; c: CharacterSummary; outcome: Outcome; onDone: () => void }) {
  const names = useAttrNames(t)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const stage = new CharacterStage(canvas, reducedMotion(), RESULT_FRAME)
    let gone = false
    void stage
      .show({ body: c.body, holo: true, color: ICE.glow, accent: "#FFFFFF", look: "" })
      .then(() => new Promise((r) => window.setTimeout(r, 500)))
      .then(() => (gone ? undefined : stage.materialize()))
      .catch(() => {})
    return () => {
      gone = true
      stage.dispose()
    }
  }, [c.body])
  const inherited = outcome.inherited
  const rk = toCharRank(outcome.rank?.id ?? c.rank)
  const rkBase = toCharRank(outcome.rank?.base)
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/70 p-3">
      <div
        className="relative grid max-h-[94dvh] w-full max-w-[820px] grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] overflow-y-auto max-[640px]:grid-cols-1"
        style={{ background: `linear-gradient(180deg, ${ICE.panel}, ${ICE.deep})`, border: `1px solid ${MM.gold}`, borderRadius: MM.radius.card, boxShadow: "0 0 36px rgba(242,183,5,.22)" }}
      >
        <div className="relative h-[420px] overflow-hidden max-[640px]:h-[300px]">
          <StageBackdrop ids={[BACKDROP.cryo]} active={BACKDROP.cryo} position="50% 62%" shade={0.3} sizes="(max-width: 760px) 100vw, 760px" />
          <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse 60% 45% at 50% 78%, rgba(115,224,255,.22) 0%, rgba(0,0,0,0) 70%)" }} />
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" aria-label={speciesName(c.species, t)} />
        </div>
        <div className="p-4">
          <div className="text-[11px] font-bold uppercase tracking-[0.18em]" style={{ color: MM.gold }}>
            {outcome.kind === "mix" ? t("cryBornTitle", "Nasceu da mistura") : t("crySummonedTitle", "Despertou")}
          </div>
          <div className={`${teko.className} text-[40px] uppercase leading-none`} style={{ color: ICE.frost }}>
            {c.petName || speciesName(c.species, t)}
          </div>
          <div className="mt-1 text-[12.5px]" style={{ color: EVO.mudo }}>
            {[speciesName(c.species, t), c.sex === "f" ? t("chFemale", "fêmea") : t("chMale", "macho"), c.serialText, c.adult ? t("chAdult", "Adulto") : t("chYoung", "Jovem")].filter(Boolean).join(" · ")}
          </div>
          {rk && (
            // CLASSE (10/12/2026): o lacre carimba depois que o corpo aparece (sem movimento quando reduzido)
            <div className="mt-3 flex items-center gap-3 p-2" style={{ background: "rgba(0,0,0,.28)", border: `1px solid ${RANK[rk].color}`, borderRadius: 6 }}>
              <style>{`@keyframes mmWaxStamp{0%{opacity:0;transform:scale(1.7) rotate(-14deg)}70%{opacity:1;transform:scale(.94) rotate(3deg)}100%{opacity:1;transform:scale(1) rotate(0)}}@media (prefers-reduced-motion:reduce){.mm-wax-stamp{animation:none!important;opacity:1!important}}`}</style>
              <span className="mm-wax-stamp shrink-0" style={{ opacity: 0, animation: "mmWaxStamp 520ms cubic-bezier(.2,.9,.3,1.2) 900ms forwards" }}>
                <WaxSeal rank={rk} t={t} size={64} />
              </span>
              <div className="min-w-0">
                <div className="text-[10.5px] font-bold uppercase tracking-[0.14em]" style={{ color: EVO.mudo }}>
                  {t("cryRankTitle", "Classe de nascença")}
                </div>
                <div className={`${teko.className} text-[28px] uppercase leading-none`} style={{ color: RANK[rk].color }}>
                  {charRankLabel(rk, t)}
                </div>
                <div className="text-[12px]" style={{ color: EVO.mudo }}>
                  {outcome.rank?.up && rkBase
                    ? t("cryRankUp", "Subiu de {b} na mistura!").replace("{b}", charRankLabel(rkBase, t))
                    : t("cryRankBonus", "+{p}% nos atributos").replace("{p}", String(CHAR_RANK_PCT[rk]))}
                </div>
              </div>
            </div>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
            <div className="p-2" style={{ background: "rgba(0,0,0,.28)", border: `1px solid ${ICE.line}`, borderRadius: 6 }}>
              <div className="text-[10.5px] font-bold uppercase tracking-[0.14em]" style={{ color: EVO.mudo }}>
                {t("cryStatPower", "Poder")}
              </div>
              <div className={`${teko.className} text-[26px] leading-none`} style={{ color: MM.gold }}>
                {c.power ?? "—"}
              </div>
            </div>
            <div className="p-2" style={{ background: "rgba(0,0,0,.28)", border: `1px solid ${ICE.line}`, borderRadius: 6 }}>
              <div className="text-[10.5px] font-bold uppercase tracking-[0.14em]" style={{ color: EVO.mudo }}>
                {t("cryStatTemper", "Personalidade")}
              </div>
              <div className={`${teko.className} truncate text-[22px] uppercase leading-none`} style={{ color: ICE.frost }}>
                {temperOf(c.temper, t)}
              </div>
            </div>
          </div>
          <ul className="mt-3 space-y-1 text-[13.5px]">
            {ATTRS.map((k) => (
              <li key={k} className="flex items-baseline justify-between gap-2" style={{ color: EVO.branco }}>
                <span>{names[k]}</span>
                <span>
                  <b>{fmt(c.attrs?.[k])}</b>
                  {inherited && (inherited[k] ?? 0) > 0 && (
                    <span className="ml-1.5 text-[11.5px]" style={{ color: ICE.glow }}>
                      {t("cryInheritedTag", "+{n} herdado").replace("{n}", fmt(inherited[k]))}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[12.5px]" style={{ color: EVO.mudo }}>
            {t("cryArrivedHint", "Ele já anda com você. Quem estava no freezer continua lá.")}
          </p>
          <div className="mt-3">
            <EvoButton variant="gold" size="md" onClick={onDone}>
              {t("cryContinue", "Continuar")}
            </EvoButton>
          </div>
        </div>
      </div>
    </div>
  )
}
