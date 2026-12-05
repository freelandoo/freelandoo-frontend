"use client"

// features/meu-mundo/ui/meu-mundo-view.tsx
//
// A tela do Meu Mundo 3D: o canvas e a interface por cima (barra, aviso de
// interação, joystick do celular, painel da casa e painel técnico).
//
// Este módulo é o que carrega o Babylon. A página só o importa depois que o
// servidor confirmou o acesso de administrador — abrir o perfil ou o feed não
// baixa nem inicializa o motor 3D.

import { setGameCover } from "./hud/game-cover"
import { FightBeacon } from "./guide/fight-beacon"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import type { ScenePlayerProps } from "./player-card/player-card"
import {
  Activity,
  Bike,
  Building2,
  CarFront,
  Construction,
  DoorOpen,
  Footprints,
  Gamepad2,
  Hand,
  Loader2,
  LocateFixed,
  Lock,
  LogOut,
  MessageCircle,
  RefreshCw,
  Droplet,
  ScrollText,
  Send,
  Sparkles,
  Swords,
  WifiOff,
  X,
  ChevronsUp,
} from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { createMeuMundoGame, type GameHandle } from "../engine/game"
import { kindOfId, type RideKind } from "../engine/motion"
import { CarTuningPanel } from "./drive-controls"
import { Drawer, EvoButton, EvoDialog, EvoToast, HudChip, WindedToast, InfoRow, presenceState, type DrawerItem } from "./hud/hud-kit"
import { CityDock, dockShortcuts } from "./hud/city-dock"
import { CharacterCard } from "./opening/character-card"
import { MM } from "./hud/tokens"
import s from "./hud/hud.module.css"
import { backToTitle } from "./opening/title-return"
import type { DrawerGates } from "./hud/drawer-gates"
import { Chamfer, EVO, archivo } from "./status/evo-skin"
import { fetchSession, postHouseLevel } from "../data"
import { useMobEncounter } from "./mob-encounter"
import { NpcTalk, npcTx } from "./talk/npc-talk"
import { StatuePanel } from "./statue/statue-panel"
import { pushStatueWire, useStatueRace, wireOf } from "./statue/statue-store"
import { AetherModal, AetherButton } from "./kit/aether-modal"
import { ArchiveBook } from "./archive/archive-book"
import { isNpcId, npcNameKey, type NpcId } from "../npcs"
import { useOffstage, useRoomLink } from "./offstage"
import {
  type BodyId,
  type GameStats,
  type HouseCatalog,
  type HouseVisual,
  type Interactable,
  type NeighborhoodPayload,
  type NetStatus,
  type VisitState,
} from "../types"
import { useSceneSwitch } from "./loading/use-scene-switch"

/** Versão do cliente. Sobe a cada entrega do Meu Mundo 3D. */
export const CLIENT_RELEASE = "mm3d-28"
const BUILD = (process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7)

export const SAFE = {
  top: "max(12px, env(safe-area-inset-top))",
  bottom: "max(16px, env(safe-area-inset-bottom))",
  left: "max(12px, env(safe-area-inset-left))",
  right: "max(12px, env(safe-area-inset-right))",
}

export interface NeighborhoodSceneProps extends ScenePlayerProps {
  payload: NeighborhoodPayload
  visits: VisitState | null
  /** Entrar na casa do lote (o servidor confere porta, dono e convite). */
  onEnterHouse: (lot: number) => void
  /** Ir ao centro da cidade (mm3d-17): portão do bairro ou menu. */
  onGoCenter?: () => void
  onOpenInvite: () => void
  /** O servidor levou o jogador para outro ambiente: pedir o destino de novo. */
  onMoved: () => void
  onServerMessage: (type: string, payload: unknown) => void
  /** Algum painel da casca está aberto (convite): o jogo não lê teclas. */
  blocked?: boolean
  /** Abre a tela de STATUS do hóspede (mm3d-13), com o corpo que está em cena. */
  onOpenStatus?: (body: BodyId) => void
  /** Outra tela 3D por cima (hospital, mm3d-26): a sala segue ligada, o desenho para. */
  suspended?: boolean
  /** Entradas da casca na gaveta (mm3d-30): Itens e a caixa de entrada. */
  menuExtras?: DrawerItem[]
  /** gacha-v1b: "Convocar" na Fonte do Éter (pracinha sudeste) abre as Convocações (painel da casca). */
  onOpenGacha?: () => void
}

export default function MeuMundoView({
  payload,
  visits,
  onEnterHouse,
  onGoCenter,
  onOpenInvite,
  onMoved,
  onServerMessage,
  blocked,
  onOpenStatus,
  suspended,
  menuExtras,
  onOpenGacha,
  selectedPlayer = null,
  selectedFrame = null,
  onPlayerTap,
  onPlayerGone,
  sayRef,
}: NeighborhoodSceneProps) {
  const t = useTranslations("MeuMundo")
  const nb = payload.neighborhood
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const gameRef = useRef<GameHandle | null>(null)
  const statsOpenRef = useRef(false)
  const exitLabelRef = useRef("")
  const mapLabelsRef = useRef<{ home: string; plaza: string } | undefined>(undefined)

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
  const [attempt, setAttempt] = useState(0)
  const [nearby, setNearby] = useState<Interactable | null>(null)
  const [open, setOpen] = useState<Interactable | null>(null)
  // Lore v2 C1: o vizinho da praça (conversa) e a placa do pedestal vazio (texto)
  const [talk, setTalk] = useState<NpcId | null>(null)
  // C1: a placa (texto do cenário); C3: a placa pode guardar um livro do Arquivo
  const [sign, setSign] = useState<{ text: string; archive: string | null } | null>(null)
  const [book, setBook] = useState<string | null>(null)
  // Lore v2 N3: a tela da estátua (entrega do domingo) e a corrida que acende a pedra
  const [statue, setStatue] = useState<"aurion" | "morkhan" | null>(null)
  const { race: statueRace } = useStatueRace()
  const reading = !!talk || !!sign || !!statue
  const [statsOpen, setStatsOpen] = useState(false)
  const [stats, setStats] = useState<GameStats | null>(null)
  // Tela limpa: a ajuda dos controles só abre pelo menu.
  const [helpOpen, setHelpOpen] = useState(false)
  const [net, setNet] = useState<NetStatus>("connecting")
  const [online, setOnline] = useState<number | null>(null)
  // Tipo físico: não se escolhe (2026-10-21) — vem da vida, pela sala.
  const [body, setBody] = useState<BodyId>(payload.me.body)
  // Cores (mm3d-36): a luta com monstro desenha o personagem com elas.
  const [look, setLook] = useState(payload.me.look ?? "")
  // Sem fôlego (mm3d-28): a sala parou a corrida até ele recuperar.
  const [winded, setWinded] = useState(false)
  const [, setResidents] = useState(nb.residents)
  // Lote do carro que você dirige (0 = a pé) — confirmado pela sala.
  const [drivingLot, setDrivingLot] = useState(0)
  // Casa do jogador: nível confirmado × exibido (o seletor de teste mostra os dois).
  const myLot = payload.me.house
  const myHouse = nb.houses[myLot - 1]
  const [houseVis, setHouseVis] = useState<HouseVisual>({
    lot: myLot,
    confirmed: myHouse?.level ?? 1,
    shown: myHouse?.level ?? 1,
    status: "ok",
  })
  const [levelOpen, setLevelOpen] = useState(false)
  // Monstros da rua (mm3d-57b): também no bairro, só de noite; a luta abre quando um te alcança.
  const link = useRoomLink(gameRef)
  const mob = useMobEncounter({ gameRef: link.room, busy: !!suspended || !!blocked || levelOpen, body, look })
  const mobRef = useRef(mob)
  // 21/11: o monstro que te persegue chegou até você = a luta abre sozinha (mob-encounter `near`)
  const mobNear = mob.near
  useEffect(() => mobNear(nearby), [mobNear, nearby])
  useEffect(() => {
    mobRef.current = mob
  })
  // A gaveta do menu (direita): abre puxando, clicando no puxador ou com M.
  const [menuOpen, setMenuOpen] = useState(false)
  const router = useRouter()
  // Menu da própria casa: entrar, alterar o nível (teste) e convidar.
  // Casa que este jogador pode visitar aqui. Quem é do MESMO bairro não troca
  // de ambiente ao aceitar: a visita ativa chega pelo estado de visitas.
  const activeGuest = visits?.active?.role === "guest" && visits.active.neighborhoodName === nb.name ? visits.active.house : null
  const visitingLot = payload.me.visiting?.house ?? activeGuest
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

  const cbRef = useRef({ onEnterHouse, onGoCenter, onMoved, onServerMessage, visitingLot, onOpenGacha })
  // Regra do Alex (2026-11-07): um ambiente por vez. Luta, minijogo e prédio tiram a rua da memória.
  const off = !!suspended || !!mob.encounter
  // 05/12: a tela de carregamento única (engine/scene-switch.ts) cobre a troca até a cena estar pronta
  useSceneSwitch("bairro", status === "ready" || off, status === "error")
  const stage = useOffstage(off, link.parked, {
    setNet,
    onMessage: (type, p) => {
      mobRef.current.onServerMessage(type, p)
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
    cbRef.current = { onEnterHouse, onGoCenter, onMoved, onServerMessage, visitingLot, onOpenGacha }
  }, [onEnterHouse, onGoCenter, onMoved, onServerMessage, visitingLot, onOpenGacha])
  const [isTouch] = useState(
    () =>
      typeof window !== "undefined" &&
      (window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0),
  )

  const exitLabel = t("exitLabel", "Centro da cidade")
  useEffect(() => {
    exitLabelRef.current = exitLabel
  }, [exitLabel])
  // mm3d-60r: nomes do mapa do bairro (o jogo lê ao montar)
  const mapHome = t("mapMyHouse", "Minha casa")
  const mapPlaza = t("mapPlaza", "Praça de Aurion")
  useEffect(() => {
    mapLabelsRef.current = { home: mapHome, plaza: mapPlaza }
  }, [mapHome, mapPlaza])
  // 02/12: nome amarelo em cima de cada NPC (traduzido)
  const npcName = useCallback((id: string) => (isNpcId(id) ? npcTx(t, npcNameKey(id)) : id), [t])
  const npcNameRef = useRef(npcName)
  useEffect(() => {
    npcNameRef.current = npcName
  }, [npcName])
  useEffect(() => {
    if (status === "ready") gameRef.current?.relabel({ exit: exitLabel, map: { home: mapHome, plaza: mapPlaza }, npc: npcName })
  }, [status, exitLabel, mapHome, mapPlaza, npcName])

  // Página do jogo não rola: sem isso o arraste do dedo puxa a página junto.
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

  // UM jogo por montagem. Criado no próximo quadro (o canvas já tem tamanho),
  // e o descarte cancela a criação pendente — sair antes de o jogo nascer não
  // deixa um motor órfão para trás.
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
          exitLabel: exitLabelRef.current || nb.exit.label,
          mapLabels: mapLabelsRef.current,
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
            cbRef.current.onServerMessage(type, p)
          },
          onPlayerTap: (tp) => alive && playerCb.current.onPlayerTap?.(tp),
          onPlayerGone: (sid) => alive && playerCb.current.onPlayerGone?.(sid),
          onOnline: (n) => alive && setOnline(n),
          onBody: (b) => alive && setBody(b),
          onLook: (l) => alive && setLook(l),
          onWinded: (w) => alive && setWinded(w),
          onResidents: (n) => alive && setResidents(n),
          onDriving: (lot) => alive && setDrivingLot(lot),
          onReady: () => alive && setStatus("ready"),
          onNearbyChange: (it) => alive && setNearby(it),
          // Montado em bike/skate/patins: dá para entrar na própria casa (ou
          // na visitada) sem descer (mm3d-15). O carro não entra.
          canRideInto: (it) =>
            it.kind === "house" && ((it.house.isMine && !payload.me.visitor) || it.lot.number === cbRef.current.visitingLot),
          // Própria casa ou casa visitada: E entra (o "Alterar casa" é botão
          // ao lado). Nas outras: a ficha (que diz que é preciso convite).
          onInteract: (it) => {
            if (!alive) return
            if (it.kind === "monster") return mobRef.current.fight(it)
            if (it.kind === "npc") return void (isNpcId(it.npc) && setTalk(it.npc))
            if (it.kind === "sign") return setSign({ text: it.text, archive: it.archive ?? null })
            if (it.kind === "statue") return setStatue(it.god)
            if (it.kind === "fountain") return cbRef.current.onOpenGacha?.()
            // Portão do bairro (mm3d-17): agora leva ao centro (o servidor decide a sala).
            if (it.kind === "exit" && cbRef.current.onGoCenter) return cbRef.current.onGoCenter()
            if (it.kind === "house" && ((it.house.isMine && !payload.me.visitor) || it.lot.number === cbRef.current.visitingLot))
              cbRef.current.onEnterHouse(it.lot.number)
            else setOpen(it)
          },
          onHouseVisual: (v) => alive && v.lot === myLot && setHouseVis(v),
          onStats: (s) => alive && setStats(s),
          onError: () => alive && setStatus("error"),
        })
        handle.setStatsEnabled(statsOpenRef.current)
        gameRef.current = handle
      } catch (err) {
        console.error("[meu-mundo] falha ao iniciar o 3D", err)
        setStatus("error")
      }
    })
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      gameRef.current = null
      if (handle) stage.release(handle)
    }
  }, [nb, payload, attempt, myLot, off, stage])

  useEffect(() => {
    statsOpenRef.current = statsOpen
    gameRef.current?.setStatsEnabled(statsOpen)
  }, [statsOpen])

  useEffect(() => {
    gameRef.current?.setBlocked(!!open || levelOpen || menuOpen || !!blocked || !!mob.encounter || reading)
  }, [open, levelOpen, menuOpen, blocked, mob.encounter, reading])
  // Lore v2 N3: a estátua acende pelo estágio da corrida (a sala manda "statue" ao vivo)
  useEffect(() => {
    if (status === "ready") gameRef.current?.setStatues(wireOf(statueRace))
  }, [statueRace, status])

  // mm3d-60f: luta com monstro cobrindo a tela → o HUD do personagem sai
  const covered = !!mob.encounter
  useEffect(() => {
    setGameCover("street", covered)
  }, [covered])
  useEffect(() => () => setGameCover("street", false), [])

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

  const recenter = useCallback(() => {
    setOpen(null)
    gameRef.current?.recenter()
  }, [])

  const netLabel = {
    connecting: t("netConnecting", "Conectando"),
    online: t("netOnline", "Online"),
    reconnecting: t("netReconnecting", "Reconectando"),
    offline: t("netOffline", "Conexão interrompida"),
    replaced: t("netReplaced", "Aberto em outra janela"),
    moved: t("netMoved", "Mudando de lugar…"),
  }[net]

  const drivingKind = (drivingLot && kindOfId(drivingLot)) || "car"
  const nearbyMine = nearby?.kind === "house" && nearby.house.isMine && !payload.me.visitor
  const nearbyVisit = nearby?.kind === "house" && nearby.lot.number === visitingLot
  // Carro (mm3d-11): entrar no próprio carro, ou sair dirigindo.
  const nearbyCar = nearby?.kind === "car" || nearby?.kind === "car-exit"
  const nearbyExit = nearby?.kind === "exit" && !!onGoCenter
  const nearbyMob = nearby?.kind === "monster"
  const nearbyNpc = nearby?.kind === "npc" && isNpcId(nearby.npc) ? nearby.npc : null
  const nearbySign = nearby?.kind === "sign"
  const nearbyStatue = nearby?.kind === "statue" ? nearby.god : null
  const nearbyFountain = nearby?.kind === "fountain"
  const nearbyAction = nearbyMine || nearbyVisit || nearbyCar || nearbyExit || nearbyMob || !!nearbyNpc || nearbySign || !!nearbyStatue || nearbyFountain
  const vehicleKind = nearby?.kind === "car" ? nearby.vkind : drivingKind
  // Veículos (mm3d-14): "Usar" para todos — carro, bike, skate e patins — e "Descer".
  const nearbyLabel = nearby?.kind === "monster"
    ? mob.label(nearby)
    : nearbyNpc
    ? npcTx(t, "npcTalkWith").replace("{name}", npcTx(t, npcNameKey(nearbyNpc)))
    : nearbySign
    ? npcTx(t, "signRead")
    : nearbyStatue
    ? nearbyStatue === "aurion"
      ? t("sttTitleAurion", "Estátua de Aurion")
      : t("sttTitleMorkhan", "Estátua de Morkhan")
    : nearbyFountain
    ? t("centerFountainUse", "Fonte do Éter · Convocar")
    : nearby?.kind === "car"
    ? t("useVehicle", "Usar")
    : nearby?.kind === "car-exit"
      ? t("leaveVehicle", "Descer")
      : nearbyMine
    ? t("enterMyHouse", "Entrar na casa")
    : nearbyVisit
      ? t("enterVisit", "Entrar na casa {n}").replace("{n}", String(visitingLot).padStart(2, "0"))
      : nearby?.kind === "house"
      ? t("seeHouse", "Ver casa {n}").replace("{n}", String(nearby.lot.number).padStart(2, "0"))
      : nearby?.kind === "exit"
        ? onGoCenter
          ? t("goCenter", "Ir ao centro")
          : exitLabel
        : ""

  // apresentação 02: 5 portões; o que é deste lugar e do sistema vai para Ajustes
  const menuGates: DrawerGates = {
    status: onOpenStatus ? () => onOpenStatus(body) : undefined,
    extras: menuExtras,
    here: [
    ...(!payload.me.visitor
      ? [{ id: "invite", label: t("invite", "Convidar"), hint: t("menuInviteHint", "Chamar alguém para a sua casa"), icon: <Send className="h-5 w-5" />, kind: "nav" as const, onSelect: onOpenInvite }]
      : []),
    ...(onGoCenter && !payload.me.visitor
      ? [{ id: "center", label: t("goCenter", "Ir ao centro"), hint: t("goCenterHint", "Encontrar gente de outros bairros"), icon: <Building2 className="h-5 w-5" />, onSelect: onGoCenter }]
      : []),
    ...(drivingLot
      ? [{ id: "recover", label: t("recoverCar", "Recuperar"), hint: t("recoverHintAny", "Preso? Volta para a vaga da casa (parado, a cada 15 s)."), icon: <RefreshCw className="h-5 w-5" />, onSelect: () => gameRef.current?.recoverCar() }]
      : []),
    ],
    system: [
    { id: "recenter", label: t("menuRecenter", "Câmera"), hint: t("recenter", "Centralizar a câmera"), icon: <LocateFixed className="h-5 w-5" />, onSelect: recenter },
    { id: "help", label: t("menuControls", "Controles"), icon: <Gamepad2 className="h-5 w-5" />, kind: "nav", active: helpOpen, onSelect: () => setHelpOpen(true) },
    { id: "tech", label: t("menuTech", "Técnico"), hint: t("techPanel", "Painel técnico"), icon: <Activity className="h-5 w-5" />, kind: "nav", active: statsOpen, onSelect: () => setStatsOpen((v) => !v) },
    ...(net === "offline" || net === "replaced"
      ? [{ id: "reconnect", label: t("reconnect", "Reconectar"), icon: <RefreshCw className="h-5 w-5" />, onSelect: () => gameRef.current?.reconnect() }]
      : []),
    // 05/12: gráficos, som e idioma moraram aqui; agora ficam na tela de início (ui/opening/start-settings.tsx)
    { id: "leave", label: t("menuTitle", "Tela de início"), hint: t("menuTitleHint", "Configurações, laboratório e sair"), icon: <LogOut className="h-5 w-5" />, onSelect: backToTitle },
    ],
  }
  // 01/12: + a altura do card do guia (quest-ui) enquanto ele fala — os botões ficam acima dele
  const bottom = (px: number) => `calc(max(16px, env(safe-area-inset-bottom)) + ${px}px + var(--mm-guide-lift, 0px))`

  return (
    <div className="fixed inset-0 z-[60] touch-none select-none overflow-hidden bg-[#A8D4F2]">
      {!off && (
        <canvas
          key={attempt}
          ref={canvasRef}
          className="block h-full w-full outline-none"
          style={{ touchAction: "none" }}
          aria-label={t("canvasAria", "Bairro do Meu Mundo")}
        />
      )}

      {/* Painel técnico (leitura ao vivo; não bloqueia o jogo) */}
      {statsOpen && (
        <div className="pointer-events-auto absolute left-0 max-w-[min(92vw,320px)]" style={{ top: "max(12px, env(safe-area-inset-top))", marginLeft: SAFE.left }}>
          <Chamfer cut={16} fill={MM.surface}>
            <div className="relative px-3.5 py-2.5 font-mono text-[11px] leading-5" style={{ color: EVO.branco }}>
              <button
                type="button"
                onClick={() => setStatsOpen(false)}
                className={`${s.close} absolute right-1.5 top-1`}
                aria-label={t("close", "Fechar")}
              >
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
                  <div>
                    {t("materials", "Materiais")} {stats.materials}
                  </div>
                  <div>Draw calls {stats.drawCalls ?? "—"}</div>
                  <div>WebGL {stats.webgl}</div>
                  <div>
                    x {stats.x.toFixed(1)} · z {stats.z.toFixed(1)}
                  </div>
                  <div>
                    {t("liveGames", "Jogos ativos")} {stats.liveGames} · {t("avatars", "Avatares")} {stats.avatars}
                  </div>
                  <div>
                    {t("netShort", "Rede")} {net} · {online ?? "—"}
                  </div>
                  <CarTuningPanel stats={stats} gameRef={gameRef} />
                  <div>
                    {t("houseModels", "Casas na GPU")} {stats.houseModels.length ? stats.houseModels.map((n) => String(n).padStart(2, "0")).join(",") : "—"}
                  </div>
                </>
              ) : (
                <div>…</div>
              )}
              <div className="mt-1 border-t pt-1" style={{ borderColor: EVO.linha, color: EVO.mudo }}>
                {nb.name} · {CLIENT_RELEASE} · {payload.release} · {BUILD}
              </div>
            </div>
          </Chamfer>
        </div>
      )}

      {/* Ajuda dos controles (some ao tocar; volta pelo menu) */}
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

      {/* Aviso de interação (só leitura: casa alheia, saída) */}
      {status === "ready" && nearby && !nearbyAction && !open && !reading && !levelOpen && !isTouch && (
        <div className="pointer-events-none absolute left-1/2 -translate-x-1/2" style={{ bottom: bottom(48) }}>
          <EvoToast icon={<kbd className={s.kbd}>E</kbd>}>{nearbyLabel}</EvoToast>
        </div>
      )}

      {/* Computador: a própria casa (e a casa visitada) ganha botão clicável, com o atalho E nele */}
      {status === "ready" && nearbyAction && !open && !reading && !levelOpen && !isTouch && !drivingLot && (
        <div className="absolute left-1/2 flex -translate-x-1/2 items-stretch gap-2" style={{ bottom: bottom(48) }}>
          {nearbyMine && (
            <EvoButton variant="gold" size="lg" icon={<Construction className="h-5 w-5" />} onClick={() => setLevelOpen(true)}>
              {t("changeHouse", "Alterar casa")}
            </EvoButton>
          )}
          <EvoButton
            variant="primary"
            size="lg"
            kbd="E"
            icon={nearbyMob ? <Swords className="h-5 w-5" /> : nearbyNpc ? <MessageCircle className="h-5 w-5" /> : nearbySign ? <ScrollText className="h-5 w-5" /> : nearbyStatue ? <Droplet className="h-5 w-5" /> : nearbyFountain ? <Sparkles className="h-5 w-5" /> : nearbyCar ? <VehicleIcon kind={vehicleKind}  className="h-5 w-5" /> : nearbyExit ? <Building2 className="h-5 w-5" /> : <DoorOpen className="h-5 w-5" />}
            onClick={() => gameRef.current?.interact()}
            aria-label={nearbyLabel}
          >
            {nearbyLabel}
          </EvoButton>
        </div>
      )}

      {/* Dirigindo: descer — e, montado perto de casa, entrar com o veículo. No
          celular fica embaixo à direita (o joystick dirige); "Recuperar" mora no menu. */}
      {status === "ready" && !!drivingLot && !open && !reading && !levelOpen && (!isTouch || !menuOpen) && (
        <div
          className={isTouch ? "absolute flex flex-col items-end gap-2" : "absolute left-1/2 flex -translate-x-1/2 gap-2"}
          style={isTouch ? { bottom: bottom(24), right: SAFE.right } : { top: "max(12px, env(safe-area-inset-top))" }}
        >
          {(nearbyMine || nearbyVisit) && drivingKind !== "car" && (
            <EvoButton variant="primary" icon={<DoorOpen className="h-5 w-5" />} onClick={() => gameRef.current?.interact()} kbd={isTouch ? undefined : "E"}>
              {nearbyLabel}
            </EvoButton>
          )}
          {nearbyExit && (
            <EvoButton variant="primary" icon={<Building2 className="h-5 w-5" />} onClick={() => gameRef.current?.interact()} kbd={isTouch ? undefined : "E"}>
              {t("goCenter", "Ir ao centro")}
            </EvoButton>
          )}
          <EvoButton
            variant={((nearbyMine || nearbyVisit) && drivingKind !== "car") || nearbyExit ? "gold" : "primary"}
            icon={<VehicleIcon kind={drivingKind} className="h-5 w-5" />}
            onClick={() => gameRef.current?.leaveVehicle()}
            kbd={isTouch || ((nearbyMine || nearbyVisit) && drivingKind !== "car") || nearbyExit ? undefined : "E"}
          >
            {t("leaveVehicle", "Descer")}
          </EvoButton>
        </div>
      )}

      {/* 01/12 (guia): "vamos naquele monstro" — LUTAR grande e vermelho em cima dele */}
      {status === "ready" && nearby?.kind === "monster" && !open && !reading && !levelOpen && !menuOpen && (
        <FightBeacon label={t("gdFightBig", "Lutar")} locate={() => gameRef.current?.mobScreen(nearby.mobId) ?? null} onFight={() => gameRef.current?.interact()} />
      )}

      {/* Celular: o MESMO joystick anda e dirige (mm3d-25) */}
      {status === "ready" && isTouch && !open && !reading && !levelOpen && !menuOpen && <Joystick gameRef={gameRef} />}
      {status === "ready" && isTouch && !open && !reading && !levelOpen && !menuOpen && !drivingLot && <JumpButton gameRef={gameRef} />}

      {/* Apresentação 12 — canto de baixo à direita: atalhos (Loja, Mochila) e, no celular, a
          ação do momento uma fileira acima (maior; rubi e pulsando quando é luta). No
          computador a ação continua no meio de baixo, com a tecla E. */}
      {status === "ready" && !open && !reading && !levelOpen && !menuOpen && !drivingLot && (
        <CityDock
          shortcuts={dockShortcuts(menuExtras)}
          second={isTouch && nearbyMine ? { id: "house-level", label: t("changeHouse", "Alterar casa"), icon: <Construction />, onSelect: () => setLevelOpen(true) } : null}
          main={
            isTouch && nearby
              ? {
                  id: "interact",
                  label: nearbyLabel,
                  tone: nearbyMob ? "fight" : "main",
                  icon: nearbyMob ? <Swords /> : nearbyNpc ? <MessageCircle /> : nearbySign ? <ScrollText /> : nearbyStatue ? <Droplet /> : nearbyFountain ? <Sparkles /> : nearbyCar ? <VehicleIcon kind={vehicleKind} /> : nearbyExit ? <Building2 /> : nearbyAction ? <DoorOpen /> : <Hand />,
                  onSelect: () => gameRef.current?.interact(),
                }
              : null
          }
        />
      )}

      {/* A gaveta do menu (direita) */}
      {status === "ready" && (
        <div className="pointer-events-none absolute inset-0">
          <Drawer
            open={menuOpen}
            onOpenChange={setMenuOpen}
            heading={t("menuStreet", "O bairro")}
            gates={menuGates}
            hotkeys={!blocked && !open && !reading && !levelOpen}
            presence={{ count: online, scope: t("presenceStreet", "Neste bairro"), state: presenceState(net) }}
          />
        </div>
      )}

      {/* Lore v2 C1: a conversa com o vizinho da praça e a placa do pedestal vazio */}
      {talk && <NpcTalk npc={talk} onClose={() => setTalk(null)} />}
      {statue && <StatuePanel god={statue} onClose={() => setStatue(null)} />}
      {sign && !book && (
        <AetherModal eyebrow={npcTx(t, sign.archive ? "signRuin" : "signTitle")} title={npcTx(t, "signRead")} onClose={() => setSign(null)} width={460} z={90}>
          <p className={`${archivo.className} text-center text-[17px] font-bold uppercase leading-snug tracking-[0.06em]`} style={{ color: EVO.branco }}>
            {npcTx(t, sign.text)}
          </p>
          {/* C3: a ruína do Ninho guarda o livro (o servidor confere que a pessoa está lá) */}
          {sign.archive && (
            <div className="mt-4 flex justify-center">
              <AetherButton onClick={() => setBook(sign.archive)}>{npcTx(t, "bookOpen")}</AetherButton>
            </div>
          )}
        </AetherModal>
      )}
      {book && (
        <ArchiveBook
          id={book}
          onClose={() => {
            setBook(null)
            setSign(null)
          }}
        />
      )}

      {/* Ficha da casa / da saída */}
      {open && (
        <EvoDialog
          labelId="mm-open-title"
          eyebrow={
            open.kind === "house"
              ? `${t("houseEyebrow", "Casa")} · ${
                  open.house.isMine ? t("yourHouse", "Sua casa") : open.house.ownerName ? t("occupied", "Ocupada") : t("available", "Disponível")
                }`
              : t("exitEyebrow", "Saída do bairro")
          }
          title={open.kind === "house" ? t("lot", "Lote {n}").replace("{n}", String(open.lot.number).padStart(2, "0")) : `${exitLabel} — ${t("nextStage", "próxima etapa")}`}
          onClose={() => setOpen(null)}
          width="max-w-sm"
          footer={
            <EvoButton variant="primary" className="w-full" onClick={() => setOpen(null)}>
              {t("ok", "Entendi")}
            </EvoButton>
          }
        >
          {open.kind === "house" ? (
            <>
              <InfoRow label={t("level", "Nível da casa")}>{String(open.house.level).padStart(2, "0")}</InfoRow>
              <InfoRow label={t("owner", "Proprietário")}>
                {open.house.isMine ? t("yourHouse", "Sua casa") : (open.house.ownerName ?? t("available", "Disponível"))}
              </InfoRow>
              {open.house.ownerName && (
                <div className="mt-3 flex items-center gap-2 rounded-none px-3 py-2.5 font-semibold" style={{ background: MM.card, border: `1px solid ${MM.border}` }}>
                  <Lock className="h-4 w-4 shrink-0" style={{ color: EVO.douradoClaro }} />
                  {t("needsInvite", "Esta casa só abre com convite do morador.")}
                </div>
              )}
            </>
          ) : (
            <p style={{ color: EVO.mudo }}>{t("exitDesc", "O centro da cidade ainda está sendo construído. Por enquanto, o portão fica fechado.")}</p>
          )}
        </EvoDialog>
      )}

      {/* Seletor de nível da própria casa (teste) */}
      {levelOpen && nb.houseCatalog && (
        <HouseLevelPanel catalog={nb.houseCatalog} lot={myLot} visual={houseVis} gameRef={gameRef} onClose={() => setLevelOpen(false)} />
      )}

      {status === "ready" && winded && (
        <div className="pointer-events-none absolute inset-x-0 flex justify-center px-4" style={{ top: "max(12px, env(safe-area-inset-top))" }}>
          <WindedToast />
        </div>
      )}
      {status === "ready" && (net === "offline" || net === "replaced") && (
        <div className="absolute inset-x-0 flex justify-center px-4" style={{ top: "max(12px, env(safe-area-inset-top))" }}>
          <button type="button" onClick={() => gameRef.current?.reconnect()} aria-label={t("reconnect", "Reconectar")}>
            <EvoToast icon={<WifiOff className="h-4 w-4 shrink-0" />}>{netLabel}</EvoToast>
          </button>
        </div>
      )}
      {status === "ready" && !mob.encounter && mob.toast}
      {/* Luta com um monstro da rua (mm3d-57b): abre sozinha quando ele te alcança */}
      {mob.view}
      {/* Carregando / erro */}
      {status !== "ready" && <SceneCurtain status={status} text={t("loading", "Montando o bairro…")} errorTitle={t("errorTitle", "O bairro não abriu")} errorText={t("errorDesc", "O navegador não conseguiu iniciar o 3D. Tente de novo; se continuar, volte ao perfil.")} onRetry={retry} onLeave={() => router.push("/account")} leaveLabel={t("back", "Voltar ao perfil")} />}
    </div>
  )
}

/** Ícone do veículo (mm3d-14): carro, bicicleta, skate ou patins. */
export function VehicleIcon({ kind, className }: { kind: RideKind; className?: string }) {
  if (kind === "car") return <CarFront className={className} />
  if (kind === "bike") return <Bike className={className} />
  if (kind === "skates") return <Footprints className={className} />
  // skate: a prancha vista de lado
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className} aria-hidden>
      <path d="M3 10h18l-2 3H5z" />
      <circle cx="7" cy="17" r="1.8" />
      <circle cx="17" cy="17" r="1.8" />
    </svg>
  )
}

/** Cortina de carregamento/erro dos ambientes (rua e casa). */
export function SceneCurtain({
  status,
  text,
  errorTitle,
  errorText,
  onRetry,
  onLeave,
  leaveLabel,
}: {
  status: "loading" | "error" | "ready"
  text: string
  errorTitle: string
  errorText?: string
  onRetry: () => void
  onLeave: () => void
  leaveLabel: string
}) {
  const t = useTranslations("MeuMundo")
  // apresentação 13: carregando = o cartão do personagem (o que está montando vira o
  // indicador discreto do canto); o erro continua no cartão de sempre.
  if (status === "loading") return <CharacterCard text={text} inline />
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center" style={{ background: "radial-gradient(ellipse at 50% 40%, #232a35, #0c0f14 70%)" }}>
      {(
        <Chamfer cut={16} fill={MM.surface} className="w-full max-w-sm">
          <div className="p-5 text-left">
            <div className={`${archivo.className} text-[20px] font-bold leading-tight`} style={{ color: EVO.branco }}>
              {errorTitle}
            </div>
            {errorText && (
              <p className={`${archivo.className} mt-2 text-[14px]`} style={{ color: EVO.mudo }}>
                {errorText}
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <EvoButton variant="primary" icon={<RefreshCw className="h-4 w-4" />} onClick={onRetry}>
                {t("retry", "Tentar de novo")}
              </EvoButton>
              <EvoButton variant="gold" onClick={onLeave}>
                {leaveLabel}
              </EvoButton>
            </div>
          </div>
        </Chamfer>
      )}
    </div>
  )
}

// Joystick virtual: escreve direto no estado de entrada do jogo, sem passar
// por estado do React (seriam dezenas de renders por segundo).
/**
 * `variant="gold"` (luta, 2026-11-03): o da referência do combate — anel externo
 * dourado aceso de leve, setas nos quatro lados e o miolo claro.
 */
export function Joystick({ gameRef, variant }: { gameRef: React.RefObject<{ setJoystick: (x: number, y: number) => void } | null>; variant?: "gold" }) {
  const baseRef = useRef<HTMLDivElement | null>(null)
  const knobRef = useRef<HTMLDivElement | null>(null)
  const idRef = useRef<number | null>(null)
  const RADIUS = 52

  const set = (x: number, y: number) => {
    gameRef.current?.setJoystick(x, y)
    if (knobRef.current) knobRef.current.style.transform = `translate(${x * RADIUS}px, ${-y * RADIUS}px)`
  }

  const move = (e: React.PointerEvent) => {
    const base = baseRef.current
    if (!base || e.pointerId !== idRef.current) return
    const r = base.getBoundingClientRect()
    let dx = (e.clientX - (r.left + r.width / 2)) / RADIUS
    let dy = (e.clientY - (r.top + r.height / 2)) / RADIUS
    const m = Math.hypot(dx, dy)
    if (m > 1) {
      dx /= m
      dy /= m
    }
    set(dx, -dy)
  }
  const end = (e: React.PointerEvent) => {
    if (e.pointerId !== idRef.current) return
    idRef.current = null
    set(0, 0)
  }

  // Só ao desmontar (painel abriu, saiu do jogo): o personagem para.
  useEffect(
    () => () => gameRef.current?.setJoystick(0, 0),
    [gameRef],
  )

  return (
    <div
      ref={baseRef}
      className="absolute flex h-36 w-36 items-center justify-center"
      // Redondo, sem contorno, transparente e com sombra leve (pedido do Alex,
      // 2026-10-25).
      data-dot=""
      data-tour="joystick"
      style={{
        bottom: "calc(max(16px, env(safe-area-inset-bottom)) + 16px + var(--mm-guide-lift, 0px))",
        left: SAFE.left,
        touchAction: "none",
        borderRadius: "50%",
        background: variant === "gold" ? "radial-gradient(circle, rgba(255,240,210,0.10) 0 58%, rgba(255,226,170,0.22) 70%, rgba(255,255,255,0.06) 100%)" : "rgba(255,255,255,0.14)",
        boxShadow: variant === "gold" ? "0 0 0 2px rgba(232,186,104,0.75), 0 0 0 5px rgba(255,236,190,0.18), 0 0 18px 2px rgba(255,190,90,0.35), inset 0 0 18px rgba(255,220,150,0.25)" : "0 4px 16px rgba(0,0,0,0.16)",
      }}
      onPointerDown={(e) => {
        if (idRef.current !== null) return
        idRef.current = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        move(e)
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      {variant === "gold" && (
        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" aria-hidden>
          <circle cx="50" cy="50" r="34" fill="none" stroke="rgba(255,226,170,0.35)" strokeWidth="0.8" />
          {[0, 90, 180, 270].map((a) => (
            <path key={a} d="M50 6 L45.5 11.5 L54.5 11.5 Z" fill="rgba(255,236,196,0.85)" transform={`rotate(${a} 50 50)`} />
          ))}
        </svg>
      )}
      <div
        ref={knobRef}
        className="pointer-events-none relative h-16 w-16"
        data-dot=""
        style={
          variant === "gold"
            ? { borderRadius: "50%", background: "radial-gradient(circle at 40% 35%, #fffaf0, #e9e1d2 60%, #c9bba2)", boxShadow: "0 3px 10px rgba(0,0,0,0.3), 0 0 0 1.5px rgba(232,186,104,0.6)" }
            : { borderRadius: "50%", background: "rgba(255,255,255,0.42)", boxShadow: "0 3px 10px rgba(0,0,0,0.18)" }
        }
      />
    </div>
  )
}

/**
 * Painel "Escolher nível da casa" (recurso de TESTE: sem preço, cadeado ou
 * compra). Miniaturas estáticas — nenhuma cena 3D é aberta aqui, e nenhum
 * modelo é baixado só por abrir o painel: o download começa ao APLICAR.
 * O nível confirmado vem do servidor; o exibido pode ficar para trás enquanto
 * o modelo carrega ou se ele falhar — o painel mostra os dois.
 */
function HouseLevelPanel({
  catalog,
  lot,
  visual,
  gameRef,
  onClose,
}: {
  catalog: HouseCatalog
  lot: number
  visual: HouseVisual
  gameRef: React.RefObject<GameHandle | null>
  onClose: () => void
}) {
  const t = useTranslations("MeuMundo")
  const [selected, setSelected] = useState(visual.confirmed)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const seqRef = useRef(0)
  const pad = (n: number) => String(n).padStart(2, "0")

  const apply = useCallback(async () => {
    const token = getToken()
    if (!token) return
    const seq = ++seqRef.current
    setPending(true)
    setError(null)
    const r = await postHouseLevel(token, selected)
    // Resposta confirmada SEMPRE chega ao jogo (a revisão decide a ordem);
    // só a mensagem de uma resposta antiga é ignorada.
    if (r.ok) gameRef.current?.applyHouseLevel(r.house, r.level, r.rev)
    if (seq !== seqRef.current) return
    setPending(false)
    if (!r.ok)
      setError(
        r.status === 0
          ? t("levelNetError", "Sem conexão. Tente de novo.")
          : r.code === "occupied"
            ? t("levelOccupied", "Peça para todos saírem da casa antes de trocar o nível.")
            : r.error,
      )
  }, [selected, gameRef, t])

  const loading = visual.status === "loading"
  const failed = visual.status === "error"
  const pct = visual.progress != null ? Math.round(visual.progress * 100) : null
  const current = catalog.levels.find((l) => l.level === selected)

  return (
    <EvoDialog
      labelId="mm-level-title"
      eyebrow={`${t("lot", "Lote {n}").replace("{n}", pad(lot))} · ${t("testFeature", "Recurso de teste")}`}
      title={t("levelTitle", "Escolher nível da casa")}
      onClose={onClose}
      width="max-w-2xl"
      footer={
        <div className="w-full">
          <div role="status" aria-live="polite" className="min-h-5 text-[13px] font-semibold" style={{ color: EVO.branco }}>
            {loading ? (
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("levelLoading", "Carregando nível {n}…").replace("{n}", pad(visual.confirmed))}
                {pct != null && ` ${pct}%`}
              </span>
            ) : failed ? (
              <span className="inline-flex flex-wrap items-center gap-2" style={{ color: EVO.perigo }}>
                {t("levelLoadFail", "O modelo do nível {n} não carregou — mostrando o nível {m}.")
                  .replace("{n}", pad(visual.confirmed))
                  .replace("{m}", pad(visual.shown))}
                <EvoButton variant="ghost" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => gameRef.current?.retryHouse(lot)}>
                  {t("retry", "Tentar de novo")}
                </EvoButton>
              </span>
            ) : error ? (
              <span style={{ color: EVO.perigo }}>{error}</span>
            ) : (
              <span>
                {t("levelConfirmed", "Nível confirmado: {n}").replace("{n}", pad(visual.confirmed))}
                {current?.size && (
                  <span style={{ color: EVO.mudo }}>
                    {" · "}
                    {t("levelSize", "{w} × {d} m").replace("{w}", current.size.width.toFixed(1)).replace("{d}", current.size.depth.toFixed(1))}
                  </span>
                )}
              </span>
            )}
          </div>
          <p className="mt-1 text-[11px] leading-tight" style={{ color: EVO.mudo }}>
            {t("levelTestNote", "Teste visual: todos os níveis estão liberados, sem custo. Não é loja nem evolução.")}
          </p>
          <div className="mt-3 flex gap-2">
            <EvoButton
              variant="primary"
              className="flex-1"
              onClick={apply}
              disabled={pending || !current?.available || selected === visual.confirmed}
              icon={pending ? <Loader2 className="h-4 w-4 animate-spin" /> : undefined}
            >
              {t("levelApply", "Aplicar nível {n}").replace("{n}", pad(selected))}
            </EvoButton>
            <EvoButton variant="ghost" onClick={onClose}>
              {t("close", "Fechar")}
            </EvoButton>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-3 gap-2 pt-1 sm:grid-cols-5">
        {catalog.levels.map((l) => {
          const isConfirmed = l.level === visual.confirmed
          const isSel = l.level === selected
          return (
            <button
              key={l.level}
              type="button"
              disabled={!l.available}
              onClick={() => setSelected(l.level)}
              aria-pressed={isSel}
              aria-label={t("levelN", "Nível {n}").replace("{n}", pad(l.level))}
              className={`text-left ${l.available ? "" : "cursor-not-allowed opacity-45"}`}
            >
              <Chamfer cut={10} border={isSel ? MM.ruby : MM.border} width={isSel ? 2 : 1} className="overflow-hidden">
                <div className="flex aspect-[4/3] items-center justify-center" style={{ background: isSel ? "rgba(128,18,56,0.45)" : "rgba(255,255,255,0.05)" }}>
                  {l.thumb ? (
                    // Miniatura estática pequena (WebP com hash), dentro de um jogo só de admin.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={catalog.basePath + l.thumb} alt="" loading="lazy" className="h-full w-full object-contain" draggable={false} />
                  ) : (
                    <Construction className="h-6 w-6" style={{ color: EVO.mudo }} />
                  )}
                </div>
                <div className="flex items-center justify-between gap-1 px-2 pb-1 pt-1.5">
                  <span className={`${archivo.className} text-[13px] font-semibold leading-none`} style={{ color: EVO.branco }}>
                    {t("levelN", "Nível {n}").replace("{n}", pad(l.level))}
                  </span>
                  {isConfirmed && <HudChip tone="ouro">{t("levelCurrent", "Atual")}</HudChip>}
                </div>
                {!l.available && (
                  <div className="px-2 pb-1.5 text-[10px] font-semibold leading-tight" style={{ color: EVO.mudo }}>
                    {t("levelNoModel", "Modelo ainda não fornecido")}
                  </div>
                )}
              </Chamfer>
            </button>
          )
        })}
      </div>
    </EvoDialog>
  )
}

/**
 * Pular no celular (02/12): ao lado do joystick, longe da coluna de ações da direita. Vale no
 * toque (pointerdown), sem esperar soltar. No teclado é o Espaço.
 */
export function JumpButton({ gameRef }: { gameRef: React.RefObject<{ jump: () => void } | null> }) {
  const t = useTranslations("MeuMundo")
  const label = t("gincanaJump", "Pular")
  return (
    <button
      type="button"
      aria-label={label}
      className="absolute grid h-16 w-16 place-items-center text-white transition-transform active:scale-90"
      data-dot=""
      style={{
        bottom: "calc(max(16px, env(safe-area-inset-bottom)) + 16px + var(--mm-guide-lift, 0px))",
        left: `calc(${SAFE.left} + 156px)`,
        touchAction: "none",
        borderRadius: "50%",
        background: "rgba(255,255,255,0.14)",
        boxShadow: "0 4px 16px rgba(0,0,0,0.16)",
      }}
      onPointerDown={(e) => {
        e.preventDefault()
        e.stopPropagation()
        gameRef.current?.jump()
      }}
    >
      <ChevronsUp className="h-8 w-8" style={{ filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.45))" }} />
    </button>
  )
}
