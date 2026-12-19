"use client"

// features/meu-mundo/ui/center-view.tsx — o Centro da cidade (mm3d-17).
//
// A mesma casca do bairro (canvas + HUD na pele EVO, peças de ui/hud): o jogo
// é o mesmo motor (engine/game.ts) com o mundo do centro. Aqui só muda o que
// o jogador pode fazer: chegar perto de um estabelecimento mostra o nome e
// "Em breve" (nenhum interior existe ainda — nada de cena vazia nem de
// atravessar a fachada), e o portal "Bairros" (ou o menu) volta para casa.
// Quem decide a sala, o bairro de casa e o veículo é o SERVIDOR.

import { setGameCover, setInsidePlace } from "./hud/game-cover"
import dynamic from "next/dynamic"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { ScenePlayerProps } from "./player-card/player-card"
import { Activity, Crown, Droplet, Gamepad2, Hand, Home, LocateFixed, Lock, LogOut, MessageCircle, RefreshCw, Store, Swords, WifiOff, X } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { createMeuMundoGame, type GameHandle } from "../engine/game"
import { kindOfId } from "../engine/motion"
import { CarTuningPanel } from "./drive-controls"
import { Drawer, EvoButton, EvoDialog, EvoToast, WindedToast, presenceState, type DrawerItem } from "./hud/hud-kit"
import { CityDock, dockShortcuts } from "./hud/city-dock"
import { MM } from "./hud/tokens"
import s from "./hud/hud.module.css"
import { backToTitle } from "./opening/title-return"
import type { DrawerGates } from "./hud/drawer-gates"
import { Chamfer, EVO, archivo } from "./status/evo-skin"
import { CLIENT_RELEASE, Joystick, JumpButton, SAFE, SceneCurtain, VehicleIcon } from "./meu-mundo-view"
import { FightBeacon } from "./guide/fight-beacon"
import { PLACE_LESSON, queueLesson } from "./guide/lessons"
import { type DomainId, type DomainsState, fetchSession, getCenterInterior, getDomains, postCorridaJoin, postGincanaJoin, postJetpackJoin, postNoturnoJoin, postPaintJoin } from "../data"
import type { PaintJoin } from "../paint/ui/paint-view"
import type { CorridaJoin } from "../corrida/ui/race-view"
import type { NoturnoJoin } from "../noturno/ui/run-view"
import type { JetpackJoin } from "../jetpack/ui/jetpack-view"
import type { GincanaJoin } from "../gincana/ui/gincana-view"
import { useMobEncounter } from "./mob-encounter"
import { ColiseuButtons, useColiseuDuel } from "./coliseu-duel"
import { NpcTalk, npcTx } from "./talk/npc-talk"
import { StatuePanel } from "./statue/statue-panel"
import { pushStatueWire, useStatueRace, wireOf } from "./statue/statue-store"
import { isNpcId, npcNameKey, type NpcId } from "../npcs"
import { lockOf } from "../buildings"
import { bldTx, useBuildings } from "./buildings/use-buildings"
import { useOffstage, useRoomLink } from "./offstage"
import type { BodyId, CenterGate, CenterPayload, CenterPlace, Diet, GameStats, Interactable, InteriorDef, NetStatus, VisitState } from "../types"
import { useSceneSwitch } from "./loading/use-scene-switch"

// Minijogos dos locais (mm3d-20): só baixam (three.js incluso) quando alguém vai jogar.
const PlaceScreen = dynamic(() => import("./place/place-screen").then((m) => m.PlaceScreen), { ssr: false })
const JetpackView = dynamic(() => import("../jetpack/ui/jetpack-view").then((m) => m.JetpackView), { ssr: false })
const PaintView = dynamic(() => import("../paint/ui/paint-view").then((m) => m.PaintView), { ssr: false })
const RaceView = dynamic(() => import("../corrida/ui/race-view").then((m) => m.RaceView), { ssr: false })
const RunView = dynamic(() => import("../noturno/ui/run-view").then((m) => m.RunView), { ssr: false })
const GincanaView = dynamic(() => import("../gincana/ui/gincana-view").then((m) => m.GincanaView), { ssr: false })
const LaminasView = dynamic(() => import("../laminas/ui/laminas-view").then((m) => m.LaminasView), { ssr: false })
// Lore v2 D1: o Portal dos Domínios (tela da travessia) e a cena do Domínio
const DomainPortal = dynamic(() => import("../dominio/ui/domain-portal").then((m) => m.DomainPortal), { ssr: false })
import type { DomainStart } from "../dominio/ui/domain-portal"
import { ROMAN, domainName, godName } from "../dominio/names"
const DomainView = dynamic(() => import("../dominio/ui/domain-view").then((m) => m.DomainView), { ssr: false })

/** Paint (mm3d-35): reserva numa sala do modo pedido (null = sem acesso). */
async function fetchPaintSession(mode: string, roomId: string | null, map: string) {
  const token = getToken()
  if (!token) return null
  const r = await postPaintJoin(token, mode, roomId, map)
  return r.ok ? r.data : null
}
/** A rede do Paint só baixa quando alguém escolhe 1×1/2×2/3×3. */
const paintJoin: PaintJoin = async (mode, hooks) => (await import("../paint/engine/join")).makePaintJoin(fetchPaintSession)(mode, hooks)

/** Corrida em grupo (mm3d-39b): lugar na próxima largada (null = sem acesso). */
async function fetchCorridaSession(ship: string, track?: string) {
  const token = getToken()
  if (!token) return null
  const r = await postCorridaJoin(token, ship, track)
  return r.ok ? r.data : null
}
/** A rede da corrida só baixa quando alguém escolhe Multiplayer (a nave da garagem vai junto, mm3d-49). */
const corridaJoin: CorridaJoin = async (hooks) => (await import("../corrida/engine/net")).joinCorrida(() => fetchCorridaSession(hooks.ship, hooks.track), hooks)

/** Rolê Noturno em grupo (mm3d-42): a rede só baixa quando alguém escolhe Multiplayer. */
const noturnoJoin: NoturnoJoin = async (ride, body, hooks, phase) =>
  (await import("../noturno/engine/net")).joinNoturno(async () => {
    const token = getToken()
    if (!token) return null
    const r = await postNoturnoJoin(token, ride, body, phase)
    if (r.ok) return r.data
    // recusa com motivo (longe da porta, fora do centro): a tela mostra o motivo
    if (r.status === 409) throw new (await import("../noturno/ui/run-view")).JoinRefused(r.error)
    return null
  }, hooks)

/** Gincana em grupo (mm3d-47): a rede só baixa quando alguém escolhe Multiplayer. */
const gincanaJoin: GincanaJoin = async (body, hooks, phase) =>
  (await import("../gincana/engine/net")).joinGincana(async () => {
    const token = getToken()
    if (!token) return null
    const r = await postGincanaJoin(token, body, phase)
    return r.ok ? r.data : null
  }, hooks)

/** O local abre um minijogo agora (o registro do servidor decide). */
/** Jetpack (mm3d-63): a rede só baixa quando alguém vai voar (sozinho também passa pela sala). */
const jetpackJoin: JetpackJoin = async (solo, body, hooks, phase) =>
  (await import("../jetpack/engine/net")).joinJetpack(async () => {
    const token = getToken()
    if (!token) return null
    const r = await postJetpackJoin(token, solo, body, phase)
    return r.ok ? r.data : null
  }, hooks)

const gameOf = (p: CenterPlace) => (p.available && p.destination.startsWith("game:") ? p.destination.slice(5) : null)
/** Interior que abre (mm3d-26 hospital; mm3d-37 todos os prédios). */
const interiorOf = (p: CenterPlace) => (p.available && p.destination.startsWith("interior:") ? p.id : null)

/** Plantas dos prédios já buscadas (a mesma para todos; vale a sessão inteira). */
const interiorCache = new Map<string, InteriorDef>()
async function loadInterior(id: string): Promise<InteriorDef | null> {
  const hit = interiorCache.get(id)
  if (hit) return hit
  const token = getToken()
  if (!token) return null
  const r = await getCenterInterior(token, id)
  if (!r.ok) return null
  interiorCache.set(id, r.data.interior)
  return r.data.interior
}

const BUILD = (process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7)

/** Nome em português (fallback do dicionário). */
const PLACE_PT: Record<CenterPlace["id"], string> = {
  pizzaria: "Banco de Sangue",
  hamburgueria: "Açougue",
  supermercado: "Supermercado",
  universidade: "Universidade",
  biblioteca: "Biblioteca",
  escola: "Escola",
  academia: "Academia",
  jetpack: "Jetpack",
  paint: "Paint",
  corrida: "Antigravidade",
  noturno: "Rolê Noturno",
  boxe: "Coliseu",
  gincana: "Gincana",
  laminas: "Hall da Fama",
  igreja: "Igreja",
  delegacia: "Delegacia",
  hospital: "Hospital",
  forja: "Forja das Engrenagens",
  arsenal: "Arsenal de Lúmen",
  criolab: "Laboratório de Criogenia",
}

export interface CenterSceneProps extends ScenePlayerProps {
  payload: CenterPayload
  visits: VisitState | null
  /** Voltar para casa (o servidor decide o bairro). */
  onGoHome: () => void
  onMoved: () => void
  onServerMessage: (type: string, payload: unknown) => void
  blocked?: boolean
  onOpenStatus?: (body: BodyId) => void
  /** O caixa do supermercado (mm3d-37c): abre o STATUS no Mercado, comprando. */
  onOpenMarket?: (body: BodyId, counter?: Diet) => void
  /** Outra tela 3D por cima (hospital, mm3d-26): a sala segue ligada, o desenho para. */
  suspended?: boolean
  /** Entradas da casca na gaveta (mm3d-30): Itens e a caixa de entrada. */
  menuExtras?: DrawerItem[]
}

export default function CenterView({ payload, onGoHome, onMoved, onServerMessage, blocked, onOpenStatus, onOpenMarket, suspended, menuExtras, selectedPlayer = null, selectedFrame = null, onPlayerTap, onPlayerGone, sayRef }: CenterSceneProps) {
  const t = useTranslations("MeuMundo")
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const gameRef = useRef<GameHandle | null>(null)
  const statsOpenRef = useRef(false)
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
  const [attempt, setAttempt] = useState(0)
  const [nearby, setNearby] = useState<Interactable | null>(null)
  const [open, setOpen] = useState<CenterPlace | null>(null)
  const [minigame, setMinigame] = useState<string | null>(null)
  // Lore v2 F4: conversa aberta com um NPC da praça
  const [talk, setTalk] = useState<NpcId | null>(null)
  // Lore v2 N3: a tela de Morkhan (entrega do domingo) e a corrida que acende a pedra
  const [statue, setStatue] = useState<"aurion" | "morkhan" | null>(null)
  // Lore v2 D1: a tela do portal aberta e o Domínio em que se entrou. 03/12: um portão por
  // Domínio no muro — `portalOpen` é o Domínio do portão (null = fechado).
  const [portalOpen, setPortalOpen] = useState<DomainId | null>(null)
  // o estado da travessia (GET /domains) para recusar o portão fechado já no "E"
  const [domains, setDomains] = useState<DomainsState | null>(null)
  const domainsRef = useRef<DomainsState | null>(null)
  const [gateMsg, setGateMsg] = useState<string | null>(null)
  const [domainId, setDomainId] = useState<DomainId | null>(null)
  const [domainStart, setDomainStart] = useState<DomainStart | undefined>(undefined)
  const leaveDomain = useCallback(() => {
    setDomainId(null)
    setMinigame(null)
  }, [])
  const { race: statueRace } = useStatueRace()
  // Salão do Hall da Fama: quem está no Muro; "fechado" = sem direito de entrar.
  // Prédio aberto (mm3d-37): qual e a planta (null = ainda buscando).
  const [inside, setInside] = useState<{ id: string; interior: InteriorDef | null; failed: boolean } | null>(null)
  const insidePlace = inside ? (payload.center.places.find((p) => p.id === inside.id) ?? null) : null
  const closeInside = useCallback(() => {
    setInside(null)
    setMinigame(null)
  }, [])
  const [statsOpen, setStatsOpen] = useState(false)
  const [stats, setStats] = useState<GameStats | null>(null)
  // Tela limpa: a ajuda dos controles só abre pelo menu.
  const [helpOpen, setHelpOpen] = useState(false)
  const [net, setNet] = useState<NetStatus>("connecting")
  const [online, setOnline] = useState<number | null>(null)
  const [body, setBody] = useState<BodyId>(payload.me.body)
  // Cores (mm3d-36): o Paint, o Jetpack e o hospital desenham com elas.
  const [look, setLook] = useState(payload.me.look ?? "")
  // Monstros da rua (mm3d-48b/57b): aviso, luta quando ele te alcança ou no "Lutar".
  const link = useRoomLink(gameRef)
  // Coliseu (2026-11-24): "Lutar" em cima de outra pessoa na porta = os dois na mesma luta
  const duelFight = useColiseuDuel({ room: link.room, body, look })
  const duelRef = useRef(duelFight)
  useEffect(() => {
    duelRef.current = duelFight
  })
  const coliseuDoor = useMemo(() => payload.center.places.find((p) => p.id === "boxe")?.door ?? null, [payload])
  const mob = useMobEncounter({ gameRef: link.room, busy: !!minigame || !!suspended || !!blocked || duelFight.active, body, look, place: "centro" })
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const mobRef = useRef(mob)
  // 21/11: o monstro que te persegue chegou até você = a luta abre sozinha (mob-encounter `near`)
  const mobNear = mob.near
  useEffect(() => mobNear(nearby), [mobNear, nearby])
  useEffect(() => {
    mobRef.current = mob
  })
  // Lore v2 F6: prédio fechado pelo nível do treinador (o servidor recusa; aqui o cadeado)
  const [bld] = useBuildings()
  const bldRef = useRef(bld)
  useEffect(() => {
    bldRef.current = bld
  }, [bld])
  // o nível que abre o prédio em que a pessoa tentou entrar (aviso curto)
  const [lockMsg, setLockMsg] = useState<number | null>(null)
  useEffect(() => {
    if (!lockMsg) return
    const id = window.setTimeout(() => setLockMsg(null), 2800)
    return () => window.clearTimeout(id)
  }, [lockMsg])
  // 03/12: portões dos Domínios — o estado da travessia vem do servidor (quem decide é ele: o
  // POST /domains/enter recusa igual); aqui só a recusa curta no "E" e o cadeado no botão.
  const loadDomains = useCallback(async () => {
    const token = getToken()
    if (!token) return null
    const r = await getDomains(token)
    if (!r.ok) return null
    domainsRef.current = r.data
    setDomains(r.data)
    return r.data
  }, [])
  const gateLock = useCallback(
    (id: DomainId, st: DomainsState | null): string | null => {
      const d = st?.domains.find((x) => x.id === id)
      if (!d?.lock) return null
      if (d.lock.code === "trainer") return t("domGateLockTrainer", "Você não pode entrar ainda: este portão abre no nível {n} do treinador.").replace("{n}", String(d.lock.level))
      const from = d.lock.from
      const prev = st?.domains.find((x) => x.id === from)
      return t("domGateLockCrossing", "Você não pode entrar. Vença {god}, o deus do Domínio {name}, antes.")
        .replace("{god}", prev ? godName(t, prev.god) : domainName(t, from))
        .replace("{name}", domainName(t, from))
    },
    [t],
  )
  const openGateRef = useRef<(id: DomainId) => void>(() => {})
  useEffect(() => {
    openGateRef.current = (id) => {
      // com o estado em mãos decide na hora; sem ele (ou para conferir), pergunta ao servidor
      const known = domainsRef.current
      if (known) {
        const msg = gateLock(id, known)
        if (msg) setGateMsg(msg)
        else setPortalOpen(id)
        void loadDomains()
        return
      }
      void loadDomains().then((st) => {
        const msg = gateLock(id, st)
        if (msg) setGateMsg(msg)
        else setPortalOpen(id)
      })
    }
  }, [gateLock, loadDomains])
  useEffect(() => {
    if (!gateMsg) return
    const id = window.setTimeout(() => setGateMsg(null), 3600)
    return () => window.clearTimeout(id)
  }, [gateMsg])
  // na chegada ao centro e na volta de um Domínio (o que se venceu lá abre o próximo portão)
  useEffect(() => {
    if (status === "ready" && !domainId) void loadDomains()
  }, [status, domainId, loadDomains])
  // Sem fôlego (mm3d-28): a sala parou a corrida até ele recuperar.
  const [winded, setWinded] = useState(false)
  const [drivingLot, setDrivingLot] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  // Toque em outro jogador (mm3d-31): o card vive na casca; aqui só repassa e destaca.
  const playerCb = useRef({ onPlayerTap, onPlayerGone })
  useEffect(() => {
    playerCb.current = { onPlayerTap, onPlayerGone }
  }, [onPlayerTap, onPlayerGone])
  useEffect(() => {
    if (status === "ready") gameRef.current?.selectPlayer(selectedPlayer, selectedFrame)
  }, [selectedPlayer, selectedFrame, status])
  // Balão de fala (mm3d-32): a casca recebe o "say" da sala e entrega a esta cena.
  useEffect(() => {
    if (status !== "ready" || !sayRef) return
    const fn = (s: string | null, text: string) => (s === null ? gameRef.current?.sayLocal(text) : gameRef.current?.sayFrom(s, text))
    sayRef.current = fn
    return () => {
      if (sayRef.current === fn) sayRef.current = null
    }
  }, [status, sayRef])

  const cbRef = useRef({ onGoHome, onMoved, onServerMessage })
  // Regra do Alex (2026-11-07): um ambiente por vez. Luta, minijogo e prédio tiram a rua da memória.
  const off = !!minigame || !!suspended || !!mob.encounter || duelFight.active
  // 05/12: a tela de carregamento única (engine/scene-switch.ts) cobre a troca até a cena estar pronta
  useSceneSwitch("centro", status === "ready" || off, status === "error")
  const stage = useOffstage(off, link.parked, {
    setNet,
    onMessage: (type, p) => {
      mobRef.current.onServerMessage(type, p)
      duelRef.current.onServerMessage(type, p)
      cbRef.current.onServerMessage(type, p)
    },
    onMoved: () => cbRef.current.onMoved(),
  })
  useEffect(() => {
    if (!off) return
    setStatus("loading")
    setNearby(null)
    setDrivingLot(0)
  }, [off])
  useEffect(() => {
    cbRef.current = { onGoHome, onMoved, onServerMessage }
  }, [onGoHome, onMoved, onServerMessage])
  const [isTouch] = useState(
    () => typeof window !== "undefined" && (window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0),
  )

  const placeName = useCallback((p: CenterPlace) => t(p.nameKey, PLACE_PT[p.id] ?? p.id), [t])
  // 03/12: placa de cada portão dos Domínios ("I · Floresta da Lua")
  const gateName = useCallback((g: CenterGate) => `${ROMAN[g.order - 1] ?? g.order} · ${domainName(t, g.domain)}`, [t])
  const labelsRef = useRef({ place: placeName, portal: "", gate: gateName })
  const portalSign = t("centerPortalSign", "Bairros")
  useEffect(() => {
    labelsRef.current = { place: placeName, portal: portalSign, gate: gateName }
  }, [placeName, portalSign, gateName])
  // 02/12: nome amarelo em cima de cada NPC (traduzido)
  const npcName = useCallback((id: string) => (isNpcId(id) ? npcTx(t, npcNameKey(id)) : id), [t])
  const npcNameRef = useRef(npcName)
  useEffect(() => {
    npcNameRef.current = npcName
  }, [npcName])
  useEffect(() => {
    if (status === "ready") gameRef.current?.relabel({ exit: portalSign, center: { place: placeName, portal: portalSign, gate: gateName }, npc: npcName })
  }, [status, placeName, portalSign, npcName, gateName])

  // Página do jogo não rola.
  useEffect(() => {
    const html = document.documentElement
    const prev = [html.style.overflow, document.body.style.overflow, html.style.overscrollBehavior]
    html.style.overflow = "hidden"
    document.body.style.overflow = "hidden"
    html.style.overscrollBehavior = "none"
    return () => {
      html.style.overflow = prev[0]
      document.body.style.overflow = prev[1]
      html.style.overscrollBehavior = prev[2]
    }
  }, [])

  // UM jogo por montagem (a casca troca a chave ao mudar de sala ou ambiente).
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let handle: GameHandle | null = null
    let alive = true
    const raf = requestAnimationFrame(() => {
      if (!alive) return
      try {
        handle = createMeuMundoGame({
          canvas,
          parked: stage.takeParked(),
          payload,
          exitLabel: labelsRef.current.portal || "Bairros",
          centerLabels: { place: (p) => labelsRef.current.place(p), portal: labelsRef.current.portal || "Bairros", gate: (g) => labelsRef.current.gate(g) },
          npcName: (id) => npcNameRef.current(id),
          fetchSession: async () => {
            const token = getToken()
            return token ? fetchSession(token) : null
          },
          onNet: (s) => {
            if (alive) stage.netStatus(s)
          },
          onServerMessage: (type, p) => {
            if (!alive) return
            if (type === "statue") pushStatueWire(p)
            mobRef.current.onServerMessage(type, p)
            duelRef.current.onServerMessage(type, p)
            cbRef.current.onServerMessage(type, p)
          },
          onPlayerTap: (tp) => alive && playerCb.current.onPlayerTap?.(tp),
          onPlayerGone: (sid) => alive && playerCb.current.onPlayerGone?.(sid),
          onOnline: (n) => alive && setOnline(n),
          onBody: (b) => alive && setBody(b),
          onLook: (l) => alive && setLook(l),
          onWinded: (w) => alive && setWinded(w),
          onDriving: (lot) => alive && setDrivingLot(lot),
          onReady: () => alive && setStatus("ready"),
          onNearbyChange: (it) => alive && setNearby(it),
          onInteract: (it) => {
            if (!alive) return
            if (it.kind === "portal") cbRef.current.onGoHome()
            else if (it.kind === "monster") mobRef.current.fight(it)
            else if (it.kind === "statue") setStatue(it.god)
            else if (it.kind === "domains") openGateRef.current(it.domain as DomainId)
            else if (it.kind === "npc") {
              if (isNpcId(it.npc)) setTalk(it.npc)
            } else if (it.kind === "place") {
              const lock = lockOf(it.place.id, bldRef.current)
              if (lock) {
                setLockMsg(lock)
                return
              }
              const g = gameOf(it.place)
              if (g === "jetpack" || g === "paint" || g === "corrida" || g === "noturno" || g === "gincana") setMinigame(g)
              else if (g === "laminas" || g === "boxe") {
                // mm3d-56: o prédio do Boxe abre a MESMA luta das Lâminas, no ringue.
                setMinigame(g)
              } else if (interiorOf(it.place)) {
                const id = it.place.id
                const ready = id === "hospital" ? (payload.center.interiors?.hospital ?? null) : (interiorCache.get(id) ?? null)
                setInside({ id, interior: ready, failed: false })
                setMinigame("interior")
                if (!ready)
                  void loadInterior(id).then((def) => {
                    if (mounted.current) setInside((cur) => (cur && cur.id === id ? { id, interior: def, failed: !def } : cur))
                  })
              }
              else setOpen(it.place)
            }
          },
          onStats: (s) => alive && setStats(s),
          onError: () => alive && setStatus("error"),
        })
        handle.setStatsEnabled(statsOpenRef.current)
        gameRef.current = handle
      } catch (err) {
        console.error("[meu-mundo] falha ao iniciar o centro", err)
        setStatus("error")
      }
    })
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      gameRef.current = null
      if (handle) stage.release(handle)
    }
  }, [payload, attempt, off, stage])

  useEffect(() => {
    statsOpenRef.current = statsOpen
    gameRef.current?.setStatsEnabled(statsOpen)
  }, [statsOpen])

  useEffect(() => {
    gameRef.current?.setBlocked(!!open || menuOpen || !!blocked || !!minigame || !!mob.encounter || !!talk || !!statue || !!portalOpen)
  }, [open, menuOpen, blocked, minigame, mob.encounter, talk, statue, portalOpen])
  // Lore v2 N3: Morkhan acende pelo estágio da corrida (a sala manda "statue" ao vivo)
  useEffect(() => {
    if (status === "ready") gameRef.current?.setStatues(wireOf(statueRace))
  }, [statueRace, status])

  // mm3d-60f: luta/minijogo cobrindo a tela → o HUD do personagem sai (fica só a placa da luta)
  const covered = !!minigame || !!mob.encounter || duelFight.active
  useEffect(() => {
    setGameCover("center", covered)
  }, [covered])
  useEffect(() => () => setGameCover("center", false), [])
  const insidePlaceOnly = minigame === "interior" && !mob.encounter && !duelFight.active
  useEffect(() => {
    setInsidePlace(insidePlaceOnly)
    return () => setInsidePlace(false)
  }, [insidePlaceOnly])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter") {
        e.preventDefault()
        setOpen(null)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open])

  const retry = useCallback(() => {
    setStatus("loading")
    setNearby(null)
    setOpen(null)
    setAttempt((a) => a + 1)
  }, [])


  const drivingKind = (drivingLot && kindOfId(drivingLot)) || "car"
  const nearPortal = nearby?.kind === "portal"
  const nearPlace = nearby?.kind === "place" ? nearby.place : null
  const nearCar = nearby?.kind === "car" || nearby?.kind === "car-exit"
  const nearMob = nearby?.kind === "monster" ? nearby : null
  const nearNpc = nearby?.kind === "npc" && isNpcId(nearby.npc) ? nearby.npc : null
  const nearStatue = nearby?.kind === "statue" ? nearby.god : null
  const nearDomains = nearby?.kind === "domains" ? nearby : null
  // o portão fechado mostra o cadeado já no botão (o "E" explica por quê)
  const nearGateLock = nearDomains ? gateLock(nearDomains.domain as DomainId, domains) : null
  const nearbyLabel = nearMob
    ? mob.label(nearMob)
    : nearNpc
      ? npcTx(t, "npcTalkWith").replace("{name}", npcTx(t, npcNameKey(nearNpc)))
    : nearStatue
      ? nearStatue === "aurion"
        ? t("sttTitleAurion", "Estátua de Aurion")
        : t("sttTitleMorkhan", "Estátua de Morkhan")
    : nearby?.kind === "car"
      ? t("useVehicle", "Usar")
      : nearby?.kind === "car-exit"
        ? t("leaveVehicle", "Descer")
        : nearPortal
          ? t("backHome", "Voltar para casa")
          : nearDomains
            ? `${domainName(t, nearDomains.domain)}${nearGateLock ? ` · ${t("domGateShut", "Fechado")}` : ""}`
          : nearPlace
            ? placeName(nearPlace)
            : ""
  // "Jogar" nos locais com minijogo; "Em breve" nos outros; fechado = o nível que abre (F6).
  const nearLock = nearPlace ? lockOf(nearPlace.id, bld) : null
  // 02/12 (guia): na porta de um prédio aberto, a lição dele (se ainda não saiu)
  const nearLesson = nearPlace && nearLock === null ? (PLACE_LESSON[nearPlace.id] ?? null) : null
  useEffect(() => {
    if (nearLesson) queueLesson(nearLesson, { here: true })
  }, [nearLesson])
  const placeTag = nearLock
    ? bldTx(t, "bldLockedShort").replace("{n}", String(nearLock))
    : nearPlace && gameOf(nearPlace)
      ? t("centerPlay", "Jogar")
      : nearPlace && interiorOf(nearPlace)
        ? t("centerEnter", "Entrar")
        : t("centerSoon", "Em breve")
  // 01/12: + a altura do card do guia (quest-ui) enquanto ele fala — os botões ficam acima dele
  const bottom = (px: number) => `calc(max(16px, env(safe-area-inset-bottom)) + ${px}px + var(--mm-guide-lift, 0px))`

  // apresentação 02: 5 portões; o que é deste lugar e do sistema vai para Ajustes
  const menuGates: DrawerGates = {
    status: onOpenStatus ? () => onOpenStatus(body) : undefined,
    extras: menuExtras,
    here: [
    { id: "home", label: t("backHome", "Voltar para casa"), hint: t("centerHomeHint", "Para a frente da sua casa, no seu bairro"), icon: <Home className="h-5 w-5" />, onSelect: onGoHome },
    ...(drivingLot
      ? [{ id: "recover", label: t("recoverCar", "Recuperar"), hint: t("centerRecoverHint", "Preso? Volta para uma vaga livre (parado, a cada 15 s)."), icon: <RefreshCw className="h-5 w-5" />, onSelect: () => gameRef.current?.recoverCar() }]
      : []),
    ],
    system: [
    { id: "recenter", label: t("menuRecenter", "Câmera"), hint: t("recenter", "Centralizar a câmera"), icon: <LocateFixed className="h-5 w-5" />, onSelect: () => gameRef.current?.recenter() },
    { id: "help", label: t("menuControls", "Controles"), icon: <Gamepad2 className="h-5 w-5" />, kind: "nav", active: helpOpen, onSelect: () => setHelpOpen(true) },
    { id: "tech", label: t("menuTech", "Técnico"), hint: t("techPanel", "Painel técnico"), icon: <Activity className="h-5 w-5" />, kind: "nav", active: statsOpen, onSelect: () => setStatsOpen((v) => !v) },
    ...(net === "offline" || net === "replaced"
      ? [{ id: "reconnect", label: t("reconnect", "Reconectar"), icon: <RefreshCw className="h-5 w-5" />, onSelect: () => gameRef.current?.reconnect() }]
      : []),
    // 05/12: gráficos, som e idioma moraram aqui; agora ficam na tela de início (ui/opening/start-settings.tsx)
    { id: "leave", label: t("menuTitle", "Tela de início"), hint: t("menuTitleHint", "Configurações, laboratório e sair"), icon: <LogOut className="h-5 w-5" />, onSelect: backToTitle },
    ],
  }

  return (
    <div className="fixed inset-0 z-[60] touch-none select-none overflow-hidden bg-[#A8D4F2]">
      {!off && <canvas key={attempt} ref={canvasRef} className="block h-full w-full outline-none" style={{ touchAction: "none" }} aria-label={t("canvasAriaCenter", "Centro da cidade do Falling Tails")} />}

      {statsOpen && (
        <div className="pointer-events-auto absolute left-0 max-w-[min(92vw,320px)]" style={{ top: "max(12px, env(safe-area-inset-top))", marginLeft: SAFE.left }}>
          <Chamfer cut={16} fill={MM.surface}>
            <div className="relative px-3.5 py-2.5 font-mono text-[11px] leading-5" style={{ color: EVO.branco }}>
              <button type="button" onClick={() => setStatsOpen(false)} className={`${s.close} absolute right-1.5 top-1`} aria-label={t("close", "Fechar")}>
                <X className="h-4 w-4" />
              </button>
              <div className={`${archivo.className} mb-1 pr-10 text-[13px] font-bold uppercase leading-[34px] tracking-[0.14em]`} style={{ color: MM.gold }}>
                {t("techPanel", "Painel técnico")}
              </div>
              {stats ? (
                <>
                  <div>FPS {stats.fps.toFixed(0)}</div>
                  <div>
                    {t("frameMs", "Quadro")} {stats.frameMs != null ? `${stats.frameMs.toFixed(1)} ms` : "—"}
                  </div>
                  <div>
                    {t("meshes", "Malhas")} {stats.meshes} ({t("active", "ativas")} {stats.activeMeshes})
                  </div>
                  <div>Draw calls {stats.drawCalls ?? "—"}</div>
                  <div>
                    x {stats.x.toFixed(1)} · z {stats.z.toFixed(1)}
                  </div>
                  <div>
                    {t("liveGames", "Jogos ativos")} {stats.liveGames} · {t("avatars", "Avatares")} {stats.avatars}
                  </div>
                  <div>
                    {t("netShort", "Rede")} {net} · {online ?? "—"}/{payload.center.capacity}
                  </div>
                  <CarTuningPanel stats={stats} gameRef={gameRef} />
                </>
              ) : (
                <div>…</div>
              )}
              <div className="mt-1 border-t pt-1" style={{ borderColor: EVO.linha, color: EVO.mudo }}>
                {CLIENT_RELEASE} · {payload.release} · {payload.sceneKey.slice(0, 16)} · {BUILD}
              </div>
            </div>
          </Chamfer>
        </div>
      )}

      {status === "ready" && helpOpen && !open && !menuOpen && (
        <button
          type="button"
          onClick={() => setHelpOpen(false)}
          className="pointer-events-auto absolute max-w-[min(92vw,440px)] text-left"
          style={isTouch ? { bottom: bottom(176), left: SAFE.left } : { bottom: SAFE.bottom, left: SAFE.left }}
        >
          <Chamfer cut={14} fill={MM.surface}>
            <div className={`${archivo.className} px-3.5 py-2.5 text-[13px] font-medium leading-[18px]`} style={{ color: EVO.branco }}>
              <span className="mr-2 text-[12px] font-bold uppercase tracking-[0.14em]" style={{ color: MM.gold }}>
                {t("menuControls", "Controles")}
              </span>
              {drivingLot
                ? isTouch
                  ? t("helpDriveTouch2", "Joystick: para a frente acelera, para trás freia e dá ré, para os lados vira")
                  : t("helpDriveDesktop", "W/↑ acelerar · S/↓ frear (parado, ré) · A/D ou ←/→ direção · Espaço: freio de mão · E: sair")
                : isTouch
                  ? t("helpTouch4", "Joystick: andar · Seta dupla: pular · Arraste a tela: girar a câmera · Botão: interagir · Puxe a aba da direita: menu")
                  : t("helpDesktop4", "WASD ou setas: andar · Shift: corrida lenta · Espaço: pular · Arraste: girar a câmera · Roda: zoom · E: interagir · M: menu")}
              <span className="ml-2" style={{ color: EVO.mudo }}>
                {t("hideHelp", "(ocultar)")}
              </span>
            </div>
          </Chamfer>
        </button>
      )}

      {/* Computador: nome do local + "Em breve", ou o botão do portal / do veículo */}
      {status === "ready" && nearby && !open && !talk && !statue && !portalOpen && !isTouch && !drivingLot && (
        <div className="absolute left-1/2 flex -translate-x-1/2 items-stretch gap-2" style={{ bottom: bottom(48) }}>
          {nearPlace ? (
            <EvoButton variant="gold" size="lg" kbd="E" icon={nearLock ? <Lock className="h-5 w-5" /> : <Store className="h-5 w-5" />} onClick={() => gameRef.current?.interact()} aria-label={nearbyLabel}>
              {nearbyLabel} · {placeTag}
            </EvoButton>
          ) : (
            <EvoButton
              variant="primary"
              size="lg"
              kbd="E"
              icon={nearGateLock ? <Lock className="h-5 w-5" /> : nearMob || nearDomains ? <Swords className="h-5 w-5" /> : nearNpc ? <MessageCircle className="h-5 w-5" /> : nearStatue ? <Droplet className="h-5 w-5" /> : nearCar ? <VehicleIcon kind={nearby.kind === "car" ? nearby.vkind : drivingKind} className="h-5 w-5" /> : <Home className="h-5 w-5" />}
              onClick={() => gameRef.current?.interact()}
              aria-label={nearbyLabel}
            >
              {nearbyLabel}
            </EvoButton>
          )}
        </div>
      )}

      {/* Dirigindo: voltar para casa com o veículo (no portal) e descer. No celular
          fica embaixo à direita (o joystick dirige); "Recuperar" mora no menu. */}
      {status === "ready" && !!drivingLot && !open && (!isTouch || !menuOpen) && (
        <div
          className={isTouch ? "absolute flex flex-col items-end gap-2" : "absolute left-1/2 flex -translate-x-1/2 gap-2"}
          style={isTouch ? { bottom: bottom(24), right: SAFE.right } : { top: "max(12px, env(safe-area-inset-top))" }}
        >
          {nearPortal && (
            <EvoButton variant="primary" icon={<Home className="h-5 w-5" />} onClick={() => gameRef.current?.interact()} kbd={isTouch ? undefined : "E"}>
              {t("backHome", "Voltar para casa")}
            </EvoButton>
          )}
          <EvoButton variant={nearPortal ? "gold" : "primary"} icon={<VehicleIcon kind={drivingKind} className="h-5 w-5" />} onClick={() => gameRef.current?.leaveVehicle()} kbd={isTouch || nearPortal ? undefined : "E"}>
            {t("leaveVehicle", "Descer")}
          </EvoButton>
        </div>
      )}

      {/* Celular: o MESMO joystick anda e dirige (mm3d-25) */}
      {/* 01/12 (guia): "vamos naquele monstro" — LUTAR grande e vermelho em cima dele */}
      {status === "ready" && nearMob && !open && !menuOpen && !talk && !statue && !portalOpen && (
        <FightBeacon label={t("gdFightBig", "Lutar")} locate={() => gameRef.current?.mobScreen(nearMob.mobId) ?? null} onFight={() => gameRef.current?.interact()} />
      )}
      {status === "ready" && isTouch && !open && !menuOpen && !talk && !statue && !portalOpen && <Joystick gameRef={gameRef} />}
      {status === "ready" && isTouch && !open && !menuOpen && !talk && !statue && !portalOpen && !drivingLot && <JumpButton gameRef={gameRef} />}

      {/* Apresentação 12 — canto de baixo à direita: atalhos (Loja, Mochila) e, no celular, a
          ação do momento uma fileira acima (rubi e pulsando quando é luta). */}
      {status === "ready" && !open && !menuOpen && !talk && !statue && !portalOpen && !drivingLot && !minigame && (
        <CityDock
          shortcuts={dockShortcuts(menuExtras)}
          main={
            isTouch && nearby
              ? {
                  id: "interact",
                  label: nearPlace ? `${nearbyLabel} · ${placeTag}` : nearbyLabel,
                  tone: nearMob || nearDomains ? "fight" : "main",
                  icon: nearMob || nearDomains ? <Swords /> : nearCar ? <VehicleIcon kind={nearby.kind === "car" ? nearby.vkind : drivingKind} /> : nearPortal ? <Home /> : nearNpc ? <MessageCircle /> : nearStatue ? <Droplet /> : nearLock ? <Lock /> : nearPlace ? <Store /> : <Hand />,
                  onSelect: () => gameRef.current?.interact(),
                }
              : null
          }
        />
      )}

      {status === "ready" && (
        <div className="pointer-events-none absolute inset-0">
          <Drawer
            open={menuOpen}
            onOpenChange={setMenuOpen}
            heading={t("menuCenter", "O centro")}
            gates={menuGates}
            hotkeys={!blocked && !open && !minigame}
            presence={{ count: online, scope: t("presenceCenter", "No centro"), state: presenceState(net) }}
          />
        </div>
      )}

      {/* Estabelecimento: só a fachada por enquanto */}
      {open && (
        <EvoDialog
          labelId="mm-place-title"
          eyebrow={`${t("exitLabel", "Centro da cidade")} · ${t("centerSoon", "Em breve")}`}
          title={placeName(open)}
          onClose={() => setOpen(null)}
          width="max-w-sm"
          footer={
            <EvoButton variant="primary" className="w-full" onClick={() => setOpen(null)}>
              {t("ok", "Entendi")}
            </EvoButton>
          }
        >
          <p style={{ color: EVO.mudo }}>{t("centerSoonDesc", "O interior de {name} ainda está sendo construído. Por enquanto, só a fachada.").replace("{name}", placeName(open))}</p>
        </EvoDialog>
      )}

      {/* Minijogo do local (mm3d-20): cobre a tela; ao sair, volta à porta do prédio */}
      {minigame === "jetpack" && (
        <JetpackView body={body} look={look} name={payload.me.name} onExit={() => setMinigame(null)} join={jetpackJoin} />
      )}
      {/* Paint (mm3d-35): ilhas, tinta e gatinhos; ao sair, volta à porta */}
      {minigame === "paint" && <PaintView body={body} look={look} onExit={() => setMinigame(null)} join={paintJoin} />}
      {/* Corrida antigravidade (mm3d-39): naves, turbo e penhascos; ao sair, volta à porta */}
      {minigame === "corrida" && <RaceView name={payload.me.name} onExit={() => setMinigame(null)} join={corridaJoin} />}
      {/* Rolê Noturno (mm3d-40): bike, skate ou patins numa rua de noite; ao sair, volta à porta */}
      {minigame === "noturno" && <RunView body={body} look={look} name={payload.me.name} onExit={() => setMinigame(null)} join={noturnoJoin} />}
      {/* Arena de Boxe (mm3d-56): a luta das Lâminas no ringue grande; ao sair, volta à porta */}
      {minigame === "boxe" && <LaminasView body={body} look={look} stage="ring" onExit={() => setMinigame(null)} />}
      {/* Arena das Lâminas (mm3d-48): treino pelo prédio (a luta com monstro da rua é o mob.view) */}
      {minigame === "laminas" && (
        <LaminasView
          body={body}
          look={look}
          onExit={() => setMinigame(null)}
        />
      )}
      {/* Lore v2 D1: o Domínio cobre a tela (o centro sai da memória); ao sair, volta à praça */}
      {minigame === "dominio" && domainId && <DomainView body={body} look={look} domain={domainId} start={domainStart} onExit={leaveDomain} />}
      {/* Gincana (mm3d-47): corrida de obstáculos sobre o mar; ao sair, volta à porta */}
      {minigame === "gincana" && <GincanaView body={body} look={look} name={payload.me.name} onExit={() => setMinigame(null)} join={gincanaJoin} />}
      {/* Hospital (mm3d-26): o interior cobre a tela; a porta devolve à frente dele */}
      {/* Prédios do centro (mm3d-37): mesma tela; a planta vem do servidor ao entrar */}
      {minigame === "interior" && inside && insidePlace && inside.interior && (
        <PlaceScreen
          placeId={inside.id}
          interior={inside.interior}
          body={body}
          look={look}
          placeName={placeName(insidePlace)}
          onExit={closeInside}
          onOpenMarket={onOpenMarket ? (counter) => onOpenMarket(body, counter) : undefined}
        />
      )}
      {minigame === "interior" && inside && insidePlace && !inside.interior && (
        <div className="fixed inset-0 z-[70] bg-[#33393d]">
          <SceneCurtain
            status={inside.failed ? "error" : "loading"}
            text={t("pvLoading", "Entrando: {place}…").replace("{place}", placeName(insidePlace))}
            errorTitle={t("pvErrorTitle", "O lugar não abriu")}
            errorText={t("pvErrorText", "Não deu para carregar o lugar. Tente de novo.")}
            onRetry={() => {
              const id = inside.id
              setInside({ id, interior: null, failed: false })
              void loadInterior(id).then((def) => setInside((cur) => (cur && cur.id === id ? { id, interior: def, failed: !def } : cur)))
            }}
            onLeave={closeInside}
            leaveLabel={t("hospitalLeave", "Sair")}
          />
        </div>
      )}

      {status !== "ready" && (
        <SceneCurtain
          status={status}
          text={t("centerLoading", "Montando o centro…")}
          errorTitle={t("centerErrorTitle", "O centro não abriu")}
          errorText={t("errorDesc", "O navegador não conseguiu iniciar o 3D. Tente de novo; se continuar, volte ao perfil.")}
          onRetry={retry}
          onLeave={onGoHome}
          leaveLabel={t("backHome", "Voltar para casa")}
        />
      )}
      {status === "ready" && !minigame && mob.toast}
      {status === "ready" && !off && <ColiseuButtons gameRef={gameRef} door={coliseuDoor} onFight={duelFight.challenge} />}
      {status === "ready" && !minigame && !duelFight.active && duelFight.toast}
      {/* Luta com um monstro da rua (mm3d-57b): abre sozinha quando ele te alcança */}
      {mob.view}
      {duelFight.view}
      {status === "ready" && winded && (
        <div className="pointer-events-none absolute inset-x-0 flex justify-center px-4" style={{ top: "max(12px, env(safe-area-inset-top))" }}>
          <WindedToast />
        </div>
      )}
      {status === "ready" && net === "offline" && (
        <div className="pointer-events-none absolute inset-x-0 flex justify-center" style={{ top: "max(12px, env(safe-area-inset-top))" }}>
          <EvoToast icon={<WifiOff className="h-4 w-4" />}>{t("netOffline", "Conexão interrompida")}</EvoToast>
        </div>
      )}
      {talk && <NpcTalk npc={talk} onClose={() => setTalk(null)} />}
      {statue && <StatuePanel god={statue} onClose={() => setStatue(null)} />}
      {portalOpen && (
        <DomainPortal
          only={portalOpen}
          onClose={() => setPortalOpen(null)}
          onEnter={(id, start) => {
            setPortalOpen(null)
            setDomainStart(start)
            setDomainId(id)
            setMinigame("dominio")
          }}
        />
      )}
      {status === "ready" && gateMsg && (
        <div className="pointer-events-none absolute inset-x-0 flex justify-center px-4" style={{ top: "calc(max(12px, env(safe-area-inset-top)) + 56px)" }}>
          <EvoToast icon={<Lock className="h-4 w-4" />}>{gateMsg}</EvoToast>
        </div>
      )}
      {status === "ready" && lockMsg && (
        <div className="pointer-events-none absolute inset-x-0 flex justify-center" style={{ top: "calc(max(12px, env(safe-area-inset-top)) + 56px)" }}>
          <EvoToast icon={<Lock className="h-4 w-4" />}>{bldTx(t, "bldLocked").replace("{n}", String(lockMsg))}</EvoToast>
        </div>
      )}
    </div>
  )
}
