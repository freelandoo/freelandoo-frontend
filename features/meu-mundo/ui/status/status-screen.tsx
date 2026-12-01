"use client"

// features/meu-mundo/ui/status/status-screen.tsx — a tela de STATUS do
// hóspede (mm3d-13): SEIS MODAIS GRANDES NUMA PRATELEIRA CIRCULAR, a "gaveta
// rolante" do STATUS do EVO Brazil/Cat demon (pedido do Alex, 20/10/2026).
//
// A geometria é a de Cat demon/jogo/ui/evo/status/geometria_status.gd: UM
// cursor contínuo; cada modal tem a distância relativa a ele e, por ela, uma
// posição interpolada entre CHAVES (frente; um de cada lado girando para trás;
// atrás escondido). A perspectiva é a do CSS (perspective = FOCO do jogo).
// Por quadro só mudam `transform` e `opacity` (escritos direto no DOM, sem
// re-render) — nada de animar filtro ou camada do tamanho da janela.
//
// Navegar: setas, A/D, Q/E, 1–7, roda, arrasto ou clique no modal de lado.
// ESC/VOLTAR fecha, e tocar fora dos modais também. Celular (tela estreita):
// um card por vez em tela cheia, deslizar para trocar.

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, X } from "lucide-react"
import { getToken } from "@/lib/auth"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { advXpOf, equipGear, getAdventure, type ApiResult, type GearOut, getCharacters, getGear, getLife, getWallets, postLifeActivity, postLifeBuy, postLifeNewcomer, type GearSlot } from "../../data"
import type { BodyId, LifeFull } from "../../types"
import { EVO, archivo } from "./evo-skin"
import { MM } from "../hud/tokens"
import { PAGES, StatusPage, type AdvXp, type PageActions, type PageId } from "./status-pages"
import type { LoadoutData } from "./loadout-page"
import CharacterCapsule from "./character-capsule"
import { PORTRAIT } from "../portraits"
import { SteamFrame } from "../kit/steam/steam-frame"
import { SP } from "../kit/steam/steam-tokens"

const N = PAGES.length
const W = 1460
const H = 870
const FOCO = 1500
const PX_POR_MODAL = 520
const DURA_TROCA = 550
const DURA_ENTRADA = 600
const DURA_SAIDA = 320
// geometria_status.gd — por distância do centro (0, 1, 2).
const CHAVES = [
  { x: 0, z: 0, giro: 0, alfa: 1, escuro: 0 },
  { x: 1120, z: 820, giro: 48, alfa: 0.95, escuro: 0.5 },
  { x: 0, z: 1900, giro: 90, alfa: 0, escuro: 0.85 },
]

/** Distância do modal `i` ao cursor, no círculo (−N/2 … +N/2). */
function relativo(i: number, cursor: number) {
  let r = (((i - cursor) % N) + N) % N
  if (r > N / 2) r -= N
  return r
}

function estado(r: number) {
  const a = Math.abs(r)
  const lado = r >= 0 ? 1 : -1
  const i = Math.min(Math.floor(a), CHAVES.length - 2)
  const f = Math.max(0, Math.min(1, a - i))
  const c0 = CHAVES[i]
  const c1 = CHAVES[i + 1]
  const lerp = (k: keyof (typeof CHAVES)[number]) => c0[k] + (c1[k] - c0[k]) * f
  return {
    x: lerp("x") * lado,
    z: lerp("z"),
    giro: lerp("giro") * lado,
    alfa: lerp("alfa"),
    escuro: lerp("escuro"),
    aceso: Math.max(0, Math.min(1, 1 - a * 1.8)),
  }
}

/** Botão redondo de latão (setas, fechar). */
const BRASS_ROUND: React.CSSProperties = {
  color: "#FFD68A",
  borderRadius: 999,
  background: "radial-gradient(circle at 50% 30%, #2C3540 0%, #151A21 60%, #0B0E12 100%)",
  boxShadow: "inset 0 0 0 1.5px #E8B65B, inset 0 0 12px rgba(32,217,233,0.18), 0 0 0 2px #07090C, 0 0 0 3px #8A6430, 3px 3px 0 #000",
}

const easeOutQuart = (x: number) => 1 - Math.pow(1 - x, 4)
const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3)
const easeInCubic = (x: number) => x * x * x

export interface StatusScreenProps {
  name: string
  body: BodyId
  onClose: () => void
  /** Sobe quando a sala avisa que a vida mudou (mensagem "life"). */
  lifeTick?: number
  /** Adquirir Poléns (mm3d-30): a folha da casca, por cima do STATUS. */
  onOpenPolens?: () => void
  /** Abre nesta página (mm3d-37c: o caixa do supermercado abre no Mercado). */
  initialPage?: PageId
  /** No supermercado (mm3d-37c): o Mercado compra; fora dele, só mostra. */
  shopping?: boolean
  /** E6: tocar um slot do Equipado abre a mochila filtrada por ele. */
  onOpenBag?: (slot: GearSlot) => void
}

export default function StatusScreen({ name, body, onClose, lifeTick = 0, onOpenPolens, initialPage, shopping = false, onOpenBag }: StatusScreenProps) {
  const t = useTranslations("MeuMundo")
  const [life, setLife] = useState<LifeFull | null>(null)
  // mm3d-60g: nível e XP de aventura no cabeçalho
  const [adv, setAdv] = useState<AdvXp | null>(null)
  const [error, setError] = useState<string | null>(null)
  // B6: equipamento e personagem para a página "Equipado e efeitos" (falha = segue "carregando").
  const [loadout, setLoadout] = useState<LoadoutData>({ gear: null, chars: null })
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Página de partida (mm3d-37c: o caixa abre no Mercado); o carrossel nasce nela.
  const [start] = useState(() => Math.max(0, initialPage ? PAGES.indexOf(initialPage) : 0))
  const [sel, setSel] = useState(start)
  const [compact, setCompact] = useState(false)
  const [scale, setScale] = useState(0.6)
  // Vestuário (mm3d-16) por cima do STATUS; o retrato segue o que está vestido.
  const [capsuleOn, setCapsuleOn] = useState(false)
  const capsuleOpen = useRef(false)
  useEffect(() => {
    capsuleOpen.current = capsuleOn
  }, [capsuleOn])
  const [avatar, setAvatar] = useState<BodyId>(body)

  // ── dados ────────────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    const token = getToken()
    if (!token) return
    // As duas moedas (mm3d-30): a vida traz as do jogo; Poléns vêm da carteira
    // oficial. Falha nos Poléns = null ("—"), nunca zero.
    const [r, w, a, g, ch] = await Promise.all([getLife(token), getWallets(token), getAdventure(token), getGear(token), getCharacters(token)])
    setLoadout((prev) => ({ gear: g.ok ? { catalog: g.data.gear, bag: g.data.bag } : prev.gear, chars: ch.ok ? ch.data : prev.chars }))
    if (a.ok) setAdv(advXpOf(a.data))
    if (r.ok) {
      setLife({ ...r.data, wallet: { ...r.data.wallet, polens: w.ok ? w.data.wallet.polens : null } })
      if (r.data.avatar) setAvatar(r.data.avatar)
      setError(null)
    } else setError(r.error)
  }, [])
  useEffect(() => {
    void load()
  }, [load])
  const lastTick = useRef(0)
  useEffect(() => {
    if (!lifeTick) return
    const now = Date.now()
    if (now - lastTick.current < 5000) return
    lastTick.current = now
    void load()
  }, [lifeTick, load])

  const say = useCallback((msg: string) => {
    setNotice(msg)
    window.setTimeout(() => setNotice(null), 2800)
  }, [])
  const run = useCallback(
    async (fn: (token: string) => Promise<{ ok: boolean; error?: string }>, done?: string) => {
      const token = getToken()
      if (!token || busy) return
      setBusy(true)
      const r = await fn(token)
      if (!r.ok) say(r.error || t("stActionFail", "Não deu certo agora"))
      else if (done) say(done)
      await load()
      setBusy(false)
    },
    [busy, load, say, t],
  )
  const act: PageActions = useMemo(
    () => ({
      busy,
      activity: (kind, hours) => void run((tk) => postLifeActivity(tk, kind, hours)),
      buy: (item) => void run((tk) => postLifeBuy(tk, item), t("mkStored", "Guardado na geladeira")),
      canBuy: shopping,
      newcomer: () => void run((tk) => postLifeNewcomer(tk)),
      openCharacters: () => setCapsuleOn(true),
      openPolens: onOpenPolens,
      openBag: onOpenBag,
      equip: async (slot, item, instance) => {
        const token = getToken()
        if (!token) return null
        const r = await equipGear(token, slot, item, instance)
        if (!r.ok) {
          say(r.error || t("stActionFail", "Não deu certo agora"))
          return null
        }
        const bag = r.data.bag
        setLoadout((prev) => ({ ...prev, gear: prev.gear ? { catalog: prev.gear.catalog, bag } : prev.gear }))
        void load() // o Poder do personagem muda com a peça
        return bag
      },
      gearOp: async (fn: (token: string, key: string) => Promise<ApiResult<GearOut>>, done?: string) => {
        const token = getToken()
        if (!token) return null
        const r = await fn(token, crypto.randomUUID())
        if (!r.ok) {
          say(r.error || t("stActionFail", "Não deu certo agora"))
          return null
        }
        const bag = r.data.bag
        setLoadout((prev) => ({ ...prev, gear: prev.gear ? { catalog: prev.gear.catalog, bag } : prev.gear }))
        if (done) say(done)
        void load() // a runa muda o Poder
        return bag
      },
    }),
    [busy, run, say, load, t, onOpenPolens, shopping, onOpenBag],
  )

  // ── tamanho: carrossel no computador, card único no celular ─────────────
  useEffect(() => {
    const fit = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      setCompact(w < 980 || h < 560)
      // Como no EVO: o da frente ocupa ~88% da largura e os vizinhos aparecem dos lados.
      setScale(Math.min(w / (W + 760), (h - 190) / (H + 60)))
    }
    fit()
    window.addEventListener("resize", fit)
    return () => window.removeEventListener("resize", fit)
  }, [])

  // ── cursor, entrada e saída (por quadro, direto no DOM) ─────────────────
  const modalRefs = useRef<(HTMLDivElement | null)[]>([])
  const glowRefs = useRef<(HTMLDivElement | null)[]>([])
  const dimRefs = useRef<(HTMLDivElement | null)[]>([])
  const cursor = useRef(start)
  const alvo = useRef(start)
  const tween = useRef<{ from: number; to: number; t0: number; dur: number } | null>(null)
  const entrada = useRef<number[]>(Array(N).fill(0))
  const entradaAnim = useRef<{ from: number[]; to: number; t0: number; dur: number; delay: number[]; ease: (x: number) => number } | null>(null)
  const closing = useRef(false)
  const aceita = useRef(false)

  const paint = useCallback(() => {
    for (let i = 0; i < N; i++) {
      const el = modalRefs.current[i]
      if (!el) continue
      const e = estado(relativo(i, cursor.current))
      const en = entrada.current[i]
      const z = e.z + (1 - en) * 1100
      const y = (1 - en) * 90
      const alfa = e.alfa * Math.max(0, Math.min(1, en * 1.4))
      el.style.transform = `translate3d(${e.x}px, ${y}px, ${-z}px) rotateY(${e.giro}deg)`
      // mm3d-59: o card é SEMPRE opaco (o cenário não atravessa) — a profundidade
      // e a entrada escurecem por cima (véu preto opaco), em vez de deixar transparente.
      el.style.opacity = "1"
      el.style.visibility = alfa > 0.02 ? "visible" : "hidden"
      el.style.zIndex = String(1000 - Math.round(z))
      el.style.pointerEvents = alfa > 0.2 ? "auto" : "none"
      const g = glowRefs.current[i]
      if (g) g.style.opacity = String(e.aceso * (aceita.current ? 1 : en))
      const d = dimRefs.current[i]
      if (d) d.style.opacity = String(Math.max(e.escuro, 1 - alfa))
    }
  }, [])

  useEffect(() => {
    let raf = 0
    const loop = (now: number) => {
      const tw = tween.current
      if (tw) {
        const k = Math.min(1, (now - tw.t0) / tw.dur)
        cursor.current = tw.from + (tw.to - tw.from) * easeOutQuart(k)
        if (k >= 1) tween.current = null
      }
      const ea = entradaAnim.current
      if (ea) {
        let done = true
        for (let i = 0; i < N; i++) {
          const k = Math.max(0, Math.min(1, (now - ea.t0 - ea.delay[i]) / ea.dur))
          if (k < 1) done = false
          entrada.current[i] = ea.from[i] + (ea.to - ea.from[i]) * ea.ease(k)
        }
        if (done) {
          entradaAnim.current = null
          if (ea.to === 1) aceita.current = true
        }
      }
      paint()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [paint])

  // Entrada: do mais perto da frente para o mais longe, 80 ms entre um e outro.
  useEffect(() => {
    const ordem = [...Array(N).keys()].sort((a, b) => Math.abs(relativo(a, 0)) - Math.abs(relativo(b, 0)))
    const delay = Array(N).fill(0)
    ordem.forEach((i, k) => (delay[i] = k * 80))
    entradaAnim.current = { from: Array(N).fill(0), to: 1, t0: performance.now(), dur: DURA_ENTRADA, delay, ease: easeOutCubic }
  }, [])

  const close = useCallback(() => {
    if (closing.current) return
    closing.current = true
    aceita.current = false
    entradaAnim.current = { from: [...entrada.current], to: 0, t0: performance.now(), dur: DURA_SAIDA, delay: Array(N).fill(0), ease: easeInCubic }
    window.setTimeout(onClose, compact ? 0 : DURA_SAIDA + 40)
  }, [onClose, compact])

  const animateTo = useCallback((to: number) => {
    const dist = Math.abs(to - cursor.current)
    const dur = Math.max(DURA_TROCA * 0.7, Math.min(1000, DURA_TROCA + 100 * (dist - 1)))
    tween.current = { from: cursor.current, to, t0: performance.now(), dur }
    alvo.current = to
    setSel((((Math.round(to) % N) + N) % N))
  }, [])
  const go = useCallback((passos: number) => animateTo(Math.round(alvo.current) + passos), [animateTo])
  const goTo = useCallback(
    (i: number) => {
      const a = Math.round(alvo.current)
      let d = (((i - a) % N) + N) % N
      if (d > N / 2) d -= N
      if (d) animateTo(a + d)
    },
    [animateTo],
  )

  // ── teclado e roda ───────────────────────────────────────────────────────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Com o vestuário aberto, as teclas são dele.
      if (capsuleOpen.current) return
      const k = e.key
      let handled = true
      if (k === "Escape") close()
      else if (k === "ArrowLeft" || k === "a" || k === "A" || k === "q" || k === "Q") go(-1)
      else if (k === "ArrowRight" || k === "d" || k === "D" || k === "e" || k === "E" || k === "Tab") go(1)
      else if (k.length === 1 && k >= "1" && k <= String(N)) goTo(Number(k) - 1)
      else handled = false
      if (handled) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [close, go, goTo])
  const lastWheel = useRef(0)
  const onWheel = (e: React.WheelEvent) => {
    if (compact) return
    const now = performance.now()
    if (now - lastWheel.current < 180) return
    lastWheel.current = now
    go(e.deltaY < 0 && Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? -1 : e.deltaY > 0 || e.deltaX > 0 ? 1 : -1)
  }

  // ── arrasto (computador: gira a prateleira; celular: troca o card) ──────
  const drag = useRef<{ x: number; c: number; moved: boolean; id: number } | null>(null)
  // Soltar um arrasto em cima do fundo não conta como "tocar fora".
  const draggedAt = useRef(0)
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return
    drag.current = { x: e.clientX, c: cursor.current, moved: false, id: e.pointerId }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x
    if (Math.abs(dx) > 8) d.moved = true
    if (d.moved && !compact) {
      tween.current = null
      cursor.current = d.c - dx / (PX_POR_MODAL * scale)
      alvo.current = cursor.current
    }
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current
    drag.current = null
    if (!d || !d.moved) return
    draggedAt.current = performance.now()
    const dx = e.clientX - d.x
    if (compact) {
      if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1)
      return
    }
    const moved = cursor.current - d.c
    animateTo(Math.round(cursor.current + Math.sign(moved) * 0.18))
  }

  const portrait = PORTRAIT[avatar] ?? PORTRAIT.sergio
  // Irmão (não filho) das telas: arrastar no palco não troca o card do STATUS.
  // B3 (mig 340): o botão embaixo da foto abre os PERSONAGENS (a cápsula).
  // "Ganhar de teste" aparece para todos porque hoje só administrador joga (o servidor confere).
  const capsule = capsuleOn && (
    <CharacterCapsule
      t={t}
      admin
      onClose={() => setCapsuleOn(false)}
      onChanged={(r) => {
        if (r.avatar) setAvatar(r.avatar)
        // o nível é de cada personagem (mig 435): trocou, relê
        const tk = getToken()
        if (tk)
          void getAdventure(tk).then((a) => {
            if (a.ok) setAdv(advXpOf(a.data))
          })
        setLife((l) => (l ? { ...l, wallet: { ...l.wallet, ...r.wallet }, character: r.character } : l))
      }}
    />
  )

  // ── estados de espera ────────────────────────────────────────────────────
  const shell = (children: React.ReactNode) => (
    <div className={`${archivo.className} fixed inset-0 z-[80] flex items-center justify-center bg-black/55`} onClick={close}>
      {children}
    </div>
  )
  if (!life) {
    return shell(
      <div className={`${archivo.className} text-[15px] font-semibold uppercase tracking-[0.2em]`} style={{ color: EVO.douradoClaro }}>
        {error ? t("stLoadFail", "Não carregou o status") : t("stLoading", "Carregando…")}
      </div>,
    )
  }

  // ── celular: um card por vez ─────────────────────────────────────────────
  // A página cabe na tela (sem rolagem, como no computador); a moldura é
  // levemente translúcida (alfa no fundo, nunca backdrop-filter).
  if (compact) {
    const page = PAGES[sel]
    return (
      <>
      <div
        className={`${archivo.className} fixed inset-0 z-[80] flex flex-col bg-black/45`}
        style={{ paddingTop: "max(8px, env(safe-area-inset-top))", paddingBottom: "max(6px, env(safe-area-inset-bottom))" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      >
        <SteamFrame className="relative mx-2 min-h-0 flex-1" cornerSize={34}>
          <div key={page} className="h-full overflow-hidden p-2.5">
            <StatusPage page={page} life={life} name={name} portrait={portrait} body={avatar} compact t={t} act={act} adv={adv} loadout={loadout} />
          </div>
        </SteamFrame>
        {/* rodapé numa linha de 40 px: ‹ pontos › e fechar (o nome da página está no cabeçalho) */}
        <div className="mx-2 mt-1.5 flex h-10 shrink-0 items-center gap-1">
          <button type="button" onClick={() => go(-1)} aria-label={t("stPrev", "Tela anterior")} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={BRASS_ROUND}>
            <ChevronLeft className="h-6 w-6" />
          </button>
          <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
            <Dots sel={sel} onPick={goTo} small />
            <span className={`${archivo.className} shrink-0 text-[12px] font-semibold leading-none`} style={{ color: EVO.mudo }}>
              {sel + 1}/{N}
            </span>
          </div>
          <button type="button" onClick={() => go(1)} aria-label={t("stNext", "Próxima tela")} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={BRASS_ROUND}>
            <ChevronRight className="h-6 w-6" />
          </button>
          <BackButton onClick={close} t={t} icon />
        </div>
        {notice && <Notice text={notice} small />}
      </div>
      {capsule}
      </>
    )
  }

  // ── computador: a prateleira circular ────────────────────────────────────
  // Só o da frente e os dois de lado desenham o conteúdo (o de trás é invisível).
  const rel = (i: number) => Math.abs(relativo(i, sel))
  return (
    <>
    <div
      className={`${archivo.className} fixed inset-0 z-[80] select-none overflow-hidden`}
      data-tour="status"
      style={{ background: "radial-gradient(ellipse at 50% 55%, rgba(6,8,12,0.22), rgba(6,8,12,0.5))" }}
      onClick={(e) => {
        if (e.target === e.currentTarget && performance.now() - draggedAt.current > 250) close()
      }}
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      <div className="pointer-events-none absolute left-1/2 top-1/2" style={{ width: 0, height: 0, transform: `translateY(-30px) scale(${scale})` }}>
        <div className="absolute" style={{ perspective: `${FOCO}px`, perspectiveOrigin: "0px -120px", left: 0, top: 0 }}>
          {PAGES.map((page, i) => (
            <div
              key={page}
              ref={(el) => {
                modalRefs.current[i] = el
              }}
              className="pointer-events-auto absolute"
              style={{ width: W, height: H, left: -W / 2, top: -H / 2, willChange: "transform, opacity", visibility: "hidden" }}
              onClick={(e) => {
                e.stopPropagation()
                if (i !== sel && performance.now() - draggedAt.current > 250) goTo(i)
              }}
            >
              {/* contorno rubi da frente: camada estática, só a opacidade anima */}
              <div
                ref={(el) => {
                  glowRefs.current[i] = el
                }}
                className="pointer-events-none absolute -inset-4"
                style={{ opacity: 0 }}
              >
                <div className="absolute inset-[12px]" style={{ border: `2px solid ${SP.goldHi}`, boxShadow: `0 0 26px rgba(232,182,91,0.55), 0 0 60px rgba(32,217,233,0.22)` }} />
              </div>
              <div className="absolute inset-0">
              <SteamFrame className="h-full" cornerSize={88} glow={false} ignite={i === sel}>
                <div className="relative h-full w-full overflow-hidden">
                  <div className="relative h-full px-9 pb-7 pt-6">
                    {rel(i) <= 1 && <StatusPage page={page} life={life} name={name} portrait={portrait} body={avatar} compact={false} t={t} act={act} adv={adv} loadout={loadout} />}
                  </div>
                  <div
                    ref={(el) => {
                      dimRefs.current[i] = el
                    }}
                    className="pointer-events-none absolute inset-0 bg-black"
                    style={{ opacity: 0 }}
                  />
                </div>
              </SteamFrame>
              </div>
            </div>
          ))}
        </div>
        {/* setas, rodapé, pontos e VOLTAR — no plano da tela, fora da perspectiva */}
        <button
          type="button"
          onClick={() => go(-1)}
          aria-label={t("stPrev", "Tela anterior")}
          className="pointer-events-auto absolute flex items-center justify-center"
          style={{ left: -W / 2 - 96, top: -32, width: 64, height: 64, ...BRASS_ROUND }}
        >
          <ChevronLeft className="h-8 w-8" strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={() => go(1)}
          aria-label={t("stNext", "Próxima tela")}
          className="pointer-events-auto absolute flex items-center justify-center"
          style={{ left: W / 2 + 32, top: -32, width: 64, height: 64, ...BRASS_ROUND }}
        >
          <ChevronRight className="h-8 w-8" strokeWidth={2} />
        </button>
        <div
          className={`${archivo.className} absolute whitespace-nowrap text-[13px] font-medium`}
          style={{ left: -W / 2, top: H / 2 + 22, color: EVO.mudo }}
        >
          ◀ ▶ {t("stHintSwap", "Trocar tela")} &nbsp;&nbsp; 1 – {N} {t("stHintDirect", "Ir direto")} &nbsp;&nbsp; ESC {t("stHintBack", "Voltar")}
        </div>
        <div className="pointer-events-auto absolute" style={{ left: -60, top: H / 2 + 24, width: 120 }}>
          <Dots sel={sel} onPick={goTo} />
        </div>
        <div className="pointer-events-auto absolute" style={{ left: W / 2 + 20, top: H / 2 - 56 }}>
          <BackButton onClick={close} t={t} big />
        </div>
      </div>
      {notice && <Notice text={notice} />}
    </div>
    {capsule}
    </>
  )
}

function Dots({ sel, onPick, small = false }: { sel: number; onPick: (i: number) => void; small?: boolean }) {
  // Celular: pontos menores, com área de toque de 22 px em volta de cada um.
  if (small) {
    return (
      <div className="flex items-center justify-center">
        {PAGES.map((p, i) => (
          <button key={p} type="button" aria-label={String(i + 1)} onClick={() => onPick(i)} className="flex h-[22px] items-center justify-center px-[4px]">
            <span
              className="block"
              style={
                i === sel
                  ? { width: 18, height: 6, borderRadius: 999, background: SP.goldPlate, boxShadow: "0 0 8px rgba(32,217,233,0.6)" }
                  : { width: 6, height: 6, borderRadius: 999, background: `${EVO.branco}55` }
              }
            />
          </button>
        ))}
      </div>
    )
  }
  return (
    <div className="flex items-center justify-center gap-2 py-1">
      {PAGES.map((p, i) => (
        <button
          key={p}
          type="button"
          aria-label={String(i + 1)}
          onClick={() => onPick(i)}
          className="block"
          style={
            i === sel
              ? { width: 26, height: 8, borderRadius: 999, background: SP.goldPlate, boxShadow: "0 0 10px rgba(32,217,233,0.65)" }
              : { width: 8, height: 8, borderRadius: 999, background: `${EVO.branco}55` }
          }
        />
      ))}
    </div>
  )
}

function BackButton({ onClick, t, big = false, icon = false }: { onClick: () => void; t: (k: string, f: string) => string; big?: boolean; icon?: boolean }) {
  // Celular: só o X, 36×36, com o nome no aria-label.
  if (icon) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={t("stBack", "Voltar")}
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center"
        style={BRASS_ROUND}
      >
        <X className="h-5 w-5" />
      </button>
    )
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${archivo.className} inline-flex items-center gap-2.5 font-semibold`}
      style={{
        height: big ? 52 : 44,
        padding: big ? "0 22px" : "0 16px",
        fontSize: big ? 16 : 15,
        borderRadius: MM.radius.button,
        background: SP.plate,
        color: EVO.branco,
        border: `1px solid ${SP.gold}`,
        boxShadow: "inset 0 1px 0 rgba(255,214,138,0.25), 0 0 0 1px #000, 3px 3px 0 #000, 0 0 14px rgba(232,182,91,0.25)",
      }}
    >
      <X className={big ? "h-5 w-5" : "h-4 w-4"} style={{ color: EVO.dourado }} /> {t("stBack", "Voltar")}
    </button>
  )
}

function Notice({ text, small = false }: { text: string; small?: boolean }) {
  return (
    <div className={`pointer-events-none fixed inset-x-0 z-[90] flex justify-center px-4 ${small ? "top-3" : "top-6"}`}>
      <div role="status" className={`${archivo.className} font-semibold ${small ? "px-3.5 py-2 text-[13px]" : "px-5 py-2.5 text-[15px]"}`} style={{ background: MM.surface, color: EVO.branco, borderRadius: MM.radius.card, border: `1px solid ${MM.goldBorder}`, boxShadow: MM.shadow }}>
        {text}
      </div>
    </div>
  )
}
