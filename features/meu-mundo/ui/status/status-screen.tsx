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
// Navegar: setas, A/D, Q/E, 1–5, roda, arrasto ou clique no modal de lado.
// ESC/VOLTAR fecha, e tocar fora dos modais também. Celular (tela estreita):
// um card por vez em tela cheia, deslizar para trocar.
//
// Status premium S1 (10/12/2026): ABAS com ícone e nome (em cima no computador,
// embaixo no celular); aba e tecla 1–5 vão DIRETO à página (troca curta de
// 200 ms, só opacidade/deslocamento, interrompível) — o carrossel fica para
// setas, roda e arrasto. Painel opaco e vizinhos sem conteúdo à vista (o
// "fantasma" atrás do texto sumiu). O modal se ajusta à janela (largura/altura
// lógicas + escala ≥ 0,85) em vez de encolher a letra até ficar ilegível.

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, Clock, Hourglass, ScrollText, Shield, Sword, X, type LucideIcon } from "lucide-react"
import { getToken } from "@/lib/auth"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { advXpOf, equipGear, getAdventure, type ApiResult, type GearOut, getCharacters, getGear, getLife, getWallets, postLifeActivity, postLifeBuy, postLifeNewcomer, type GearSlot } from "../../data"
import type { BodyId, LifeFull } from "../../types"
import { EVO, archivo } from "./evo-skin"
import { MM } from "../hud/tokens"
import { PAGES, StatusPage, pageShortTitle, pageTitle, type AdvXp, type PageActions, type PageId } from "./status-pages"
import type { LoadoutData } from "./loadout-page"
import CharacterCapsule from "./character-capsule"
import { PORTRAIT } from "../portraits"
import { SteamFrame } from "../kit/steam/steam-frame"
import { SP } from "../kit/steam/steam-tokens"

const N = PAGES.length
/** Tamanho lógico máximo do modal (encolhe com a janela; a escala nunca passa de 1 nem fica abaixo de 0,85). */
const W_MAX = 1460
const H_MAX = 870
const ESCALA_MIN = 0.85
/** Faixas fixas fora da escala: abas (52) + respiro (8) em cima, dica (34) embaixo, margem (40). */
const TOPO = 60
const BASE = 34
const FOCO = 1500
const PX_POR_MODAL = 520
const DURA_TROCA = 420
/** Troca por aba/tecla: curta, só opacidade e deslocamento. */
const DURA_ABA = 200
const DURA_ENTRADA = 600
const DURA_SAIDA = 320
// geometria_status.gd — por distância do centro (0, 1, 2).
const CHAVES = [
  { x: 0, z: 0, giro: 0, alfa: 1, escuro: 0 },
  { x: 1120, z: 820, giro: 48, alfa: 0.95, escuro: 0.78 },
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

/** Fundo do painel: grafite azulado OPACO (o cenário e os vizinhos não atravessam o texto). */
const PANEL_BG =
  "radial-gradient(ellipse at 85% 0%, rgba(232,182,91,0.07), transparent 55%), linear-gradient(165deg, rgba(18,23,34,0.97) 0%, rgba(11,14,20,0.97) 100%)"

const TAB_ICON: Record<PageId, LucideIcon> = { sheet: Shield, life: Hourglass, equip: Sword, routine: Clock, record: ScrollText }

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


// 10/12 (Alex): com o STATUS aberto o mundo sai da memória — atrás não há cena, é "outro espaço":
// escuro opaco com o brilho dourado das molduras.
const OTHER_SPACE = "radial-gradient(ellipse at 50% 45%, rgba(242,183,5,0.10), rgba(0,0,0,0) 55%), radial-gradient(ellipse at 50% 55%, #15130f, #06070a 75%)"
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
  const [scale, setScale] = useState(1)
  const [dim, setDim] = useState({ w: W_MAX, h: H_MAX })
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
      // S1: a frente ocupa quase toda a janela (os vizinhos são só um sinal dos lados);
      // janela menor = modal lógico menor, letra quase do mesmo tamanho.
      const usableH = h - TOPO - BASE - 40
      const s = Math.max(ESCALA_MIN, Math.min(1, (w - 180) / W_MAX, usableH / H_MAX))
      setScale(s)
      setDim({ w: Math.min(W_MAX, Math.floor((w - 180) / s)), h: Math.min(H_MAX, Math.floor(usableH / s)) })
    }
    fit()
    window.addEventListener("resize", fit)
    return () => window.removeEventListener("resize", fit)
  }, [])

  // ── cursor, entrada e saída (por quadro, direto no DOM) ─────────────────
  const modalRefs = useRef<(HTMLDivElement | null)[]>([])
  const glowRefs = useRef<(HTMLDivElement | null)[]>([])
  const dimRefs = useRef<(HTMLDivElement | null)[]>([])
  // S1: o conteúdo de cada modal (some fora da frente) e a camada da troca por aba.
  const contentRefs = useRef<(HTMLDivElement | null)[]>([])
  const fadeRefs = useRef<(HTMLDivElement | null)[]>([])
  const fadeAnim = useRef<Animation | null>(null)
  const pendingFade = useRef(false)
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
      // S1: fora da frente o conteúdo apaga (nada de "STATUS EQUIPAMENTOS" atrás do texto)
      const ct = contentRefs.current[i]
      if (ct) ct.style.opacity = String(e.aceso)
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

  // S1: aba ou tecla 1–5 = DIRETO à página (sem passar pelas do meio), troca curta.
  const jumpTo = useCallback((i: number) => {
    const a = Math.round(alvo.current)
    let d = (((i - a) % N) + N) % N
    if (d > N / 2) d -= N
    if (!d) return
    tween.current = null
    cursor.current = a + d
    alvo.current = a + d
    pendingFade.current = true
    setSel(i)
  }, [])
  useEffect(() => {
    if (!pendingFade.current) return
    pendingFade.current = false
    fadeAnim.current?.cancel()
    const el = fadeRefs.current[compact ? 0 : sel]
    if (!el || typeof el.animate !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return
    fadeAnim.current = el.animate(
      [
        { opacity: 0, transform: "translateY(8px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: DURA_ABA, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
    )
  }, [sel, compact])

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
      else if (k.length === 1 && k >= "1" && k <= String(N)) jumpTo(Number(k) - 1)
      else handled = false
      if (handled) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [close, go, jumpTo])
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
    <div className={`${archivo.className} fixed inset-0 z-[80] flex items-center justify-center`} style={{ background: OTHER_SPACE }} onClick={close}>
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
  // A página cabe na tela; as ABAS ficam embaixo (toque ≥ 44 px), com o X ao lado.
  if (compact) {
    const page = PAGES[sel]
    return (
      <>
      <div
        className={`${archivo.className} fixed inset-0 z-[80] flex flex-col`}
        style={{ background: OTHER_SPACE, paddingTop: "max(8px, env(safe-area-inset-top))", paddingBottom: "max(6px, env(safe-area-inset-bottom))" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      >
        <SteamFrame className="relative mx-2 min-h-0 flex-1" cornerSize={34} innerStyle={{ background: PANEL_BG }}>
          <div
            key={page}
            ref={(el) => {
              fadeRefs.current[0] = el
            }}
            className="h-full overflow-hidden p-2.5"
          >
            <StatusPage page={page} life={life} name={name} portrait={portrait} body={avatar} compact t={t} act={act} adv={adv} loadout={loadout} />
          </div>
        </SteamFrame>
        <div className="mx-2 mt-1.5 flex shrink-0 items-stretch gap-1">
          <Tabs sel={sel} onPick={jumpTo} t={t} small />
          <BackButton onClick={close} t={t} icon />
        </div>
        {notice && <Notice text={notice} small />}
      </div>
      {capsule}
      </>
    )
  }

  // ── computador: abas em cima, a prateleira circular no meio ──────────────
  // Só o da frente e os dois de lado montam o conteúdo; o de lado fica apagado.
  const rel = (i: number) => Math.abs(relativo(i, sel))
  const W = dim.w
  const H = dim.h
  return (
    <>
    <div
      className={`${archivo.className} fixed inset-0 z-[80] flex select-none flex-col items-center justify-center overflow-hidden`}
      data-tour="status"
      style={{ background: OTHER_SPACE }}
      onClick={(e) => {
        if (e.target === e.currentTarget && performance.now() - draggedAt.current > 250) close()
      }}
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      {/* abas no plano da tela (fora da escala: a letra não encolhe) */}
      <div className="flex shrink-0 items-end gap-3" style={{ width: W * scale, height: TOPO - 8, marginBottom: 8 }} onClick={(e) => e.stopPropagation()}>
        {/* janela estreita (tablet deitado): nomes curtos nas abas, para não cortar "Visão g…" */}
        <Tabs sel={sel} onPick={jumpTo} t={t} narrow={W * scale < 1100} />
        <BackButton onClick={close} t={t} />
      </div>
      <div className="relative shrink-0" style={{ width: W * scale, height: H * scale }}>
        <div className="pointer-events-none absolute left-1/2 top-1/2" style={{ width: 0, height: 0, transform: `scale(${scale})` }}>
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
                {/* contorno da frente: camada estática, só a opacidade anima */}
                <div
                  ref={(el) => {
                    glowRefs.current[i] = el
                  }}
                  className="pointer-events-none absolute -inset-4"
                  style={{ opacity: 0 }}
                >
                  <div className="absolute inset-[12px]" style={{ border: `2px solid ${SP.goldHi}`, boxShadow: `0 0 26px rgba(232,182,91,0.45)` }} />
                </div>
                <div className="absolute inset-0">
                  <SteamFrame className="h-full" cornerSize={88} glow={false} ignite={i === sel} innerStyle={{ background: PANEL_BG }}>
                    <div className="relative h-full w-full overflow-hidden">
                      <div
                        ref={(el) => {
                          contentRefs.current[i] = el
                        }}
                        className="relative h-full px-8 pb-6 pt-4"
                      >
                        <div
                          ref={(el) => {
                            fadeRefs.current[i] = el
                          }}
                          className="h-full"
                        >
                          {rel(i) <= 1 && <StatusPage page={page} life={life} name={name} portrait={portrait} body={avatar} compact={false} t={t} act={act} adv={adv} loadout={loadout} />}
                        </div>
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
        </div>
        {/* setas nas bordas do painel, no plano da tela */}
        <button
          type="button"
          onClick={() => go(-1)}
          aria-label={t("stPrev", "Tela anterior")}
          className="absolute flex items-center justify-center"
          style={{ left: -76, top: "50%", marginTop: -28, width: 56, height: 56, ...BRASS_ROUND }}
        >
          <ChevronLeft className="h-7 w-7" strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={() => go(1)}
          aria-label={t("stNext", "Próxima tela")}
          className="absolute flex items-center justify-center"
          style={{ right: -76, top: "50%", marginTop: -28, width: 56, height: 56, ...BRASS_ROUND }}
        >
          <ChevronRight className="h-7 w-7" strokeWidth={2} />
        </button>
      </div>
      <div className={`${archivo.className} flex shrink-0 items-center whitespace-nowrap text-[13px] font-medium`} style={{ width: W * scale, height: BASE, color: EVO.mudo }}>
        1 – {N} {t("stHintDirect", "Ir direto")} &nbsp;&nbsp; ◀ ▶ {t("stHintSwap", "Trocar tela")} &nbsp;&nbsp; ESC {t("stHintBack", "Voltar")}
      </div>
      {notice && <Notice text={notice} />}
    </div>
    {capsule}
    </>
  )
}

/**
 * S1: as abas do STATUS — ícone + nome (e a tecla no computador). Ativa em dourado com a
 * barra embaixo; o resto em grafite. Celular: nome curto, 48 px de altura, dividem a largura.
 */
function Tabs({ sel, onPick, t, small = false, narrow = false }: { sel: number; onPick: (i: number) => void; t: (k: string, f: string) => string; small?: boolean; narrow?: boolean }) {
  return (
    <div role="tablist" aria-label={t("stTabs", "Telas do status")} className={`flex min-w-0 flex-1 ${small ? "gap-1" : "gap-1.5"}`}>
      {PAGES.map((p, i) => {
        const on = i === sel
        const Icon = TAB_ICON[p]
        return (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onPick(i)}
            className={`${archivo.className} group relative flex min-w-0 items-center justify-center font-semibold transition-colors duration-150 ${
              small ? "h-12 flex-1 flex-col gap-0.5 px-1 text-[12px]" : narrow ? "h-[46px] flex-1 gap-2 px-2 text-[15px]" : "h-[46px] gap-2.5 px-5 text-[15px]"
            }`}
            style={{
              color: on ? "#FFE3A8" : EVO.mudo,
              background: on ? "linear-gradient(180deg, #2A2418 0%, #15120C 100%)" : "rgba(13,17,25,0.92)",
              border: `1px solid ${on ? SP.gold : "rgba(232,182,91,0.22)"}`,
              boxShadow: on ? "inset 0 1px 0 rgba(255,214,138,0.25), 0 0 14px rgba(232,182,91,0.22)" : "none",
            }}
          >
            <Icon className={small ? "h-[18px] w-[18px]" : "h-[18px] w-[18px]"} style={{ color: on ? EVO.dourado : undefined }} strokeWidth={2} />
            <span className="truncate leading-none">{small || narrow ? pageShortTitle(p, t) : pageTitle(p, t)}</span>
            {!small && (
              <span className="ml-0.5 text-[11px] font-bold tabular-nums leading-none" style={{ color: on ? EVO.dourado : "rgba(166,174,186,0.6)" }}>
                {i + 1}
              </span>
            )}
            {on && <span aria-hidden className={`absolute inset-x-2 ${small ? "top-0" : "bottom-0"} h-[2px]`} style={{ background: SP.goldHi }} />}
          </button>
        )
      })}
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
