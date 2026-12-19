"use client"

// features/meu-mundo/ui/meu-mundo-shell.tsx — a CASCA do Meu Mundo (mm3d-09).
//
// Troca de ambiente (rua ↔ casa ↔ bairro visitado ↔ centro da cidade, mm3d-17). Quem decide para onde o
// jogador vai é o SERVIDOR: a casca só pede (entrar, sair, aceitar, voltar) e
// monta o ambiente que voltou. Só existe UM ambiente 3D por vez — o anterior
// é desmontado (e descartado) quando o próximo chega; até lá ele continua de
// pé atrás da tela de transição, e uma falha devolve o jogador a ele.
//
// Convites e visitas chegam por mensagem da sala ("visits"), sem polling.
// Internação (mm3d-26): a vida diz "hospital" pela sala ("life") e a casca
// cobre o ambiente com a ambulância e o leito — o ambiente fica suspenso por
// baixo, ligado à sala, que é por onde a alta chega.
// Avisos com retrato (mm3d-28): as necessidades vêm no mesmo "life" e o balão
// mora aqui, então a memória do que já foi dito sobrevive à troca de cena.
// Sino, caixa de entrada, Itens e Poléns (mm3d-30) também moram aqui: a sala
// empurra "notice"; os painéis valem em todas as cenas.
// Chat (mm3d-32): o Global chega pela sala ("chat", já filtrado por bloqueio
// no servidor) e mora aqui para sobreviver à troca de cena; "say" é o balão
// sobre a cabeça de quem falou. O 1:1 é a conversa do /mensagens, aberta
// dentro do jogo (card do jogador, caixa de entrada ou nome no Global).

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Backpack, Compass, DoorOpen, Home, Loader2, Send, Share2, Sparkles, Crown, Store, Swords, Trophy } from "lucide-react"
import { getStoredUser, getToken } from "@/lib/auth"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { useNavCounts } from "@/components/navigation/use-nav-counts"
import MeuMundoView from "./meu-mundo-view"
import { EvoButton, EvoDialog, EvoToast, type DrawerItem } from "./hud/hud-kit"
import { Chamfer, EVO, archivo } from "./status/evo-skin"
import { MM } from "./hud/tokens"
import HouseView from "./house-view"
import CenterView from "./center-view"
import StatusScreen from "./status/status-screen"
import type { PageId } from "./status/status-pages"
import { HospitalView, PlaceView } from "./place-view"
import { AmbulanceCurtain, useHospitalStay } from "./hospital-stay"
import { JailTimer, useJailStay } from "./jail-stay"
import NoticeStack from "./inbox/notice-stack"
import HudInbox from "./inbox/hud-inbox"
import { useGameCovered, useInsidePlace } from "./hud/game-cover"
import InboxPanel, { type InboxView } from "./inbox/inbox-panel"
import ItemsPanel from "./items/items-panel"
import BagPanel from "./bag/bag-panel"
import RankingPanel from "./ranking/ranking-panel"
import type { FightTicket } from "../data"
import GearPanel from "./gear/gear-panel"
import ShopPanel, { type ShopTab, type GearShelf } from "./shop/shop-panel"
import { QuestTracker } from "./quest/quest-ui"
import { TourHost, gtx } from "./guide/tour"
import { LessonHost } from "./guide/lesson-host"
import { TrailHost } from "./guide/trail/trail-host"
import { TRAIL_TRAIN_FIGHT } from "./guide/trail/lessons"
import { hitSignal } from "./guide/trail/progress"
import { useSpeaking } from "./guide/guide-hooks"
import { GUIDE_TOUR, setGuideFridge, setGuideUser } from "../guide"
import { CharHud, type HudVitals } from "./hud/char-hud"
import { CityMapHud } from "./map/city-map-ui"
import { RewardOverlay } from "./rewards/reward-overlay"
import { celebrate } from "./rewards/reward-bus"
import PolensSheet, { PolensReturn } from "./polens/polens-sheet"
import ShareModal from "./share/share-modal"
import GachaPanel from "./gacha/gacha-panel"
import { getMeuMundoInvite } from "@/lib/share-coupon"
import { postInviteClaim, postLifeNewcomer } from "../data"
import PlayerCard from "./player-card/player-card"
import ChatPanel, { type ChatView } from "./chat/chat-panel"
import { bubbleText, bumpUnread, confirmLine, dropPending, mergeLines, newClientId, pendingLine, type Line } from "./chat/chat-logic"
import type { PlayerTap } from "../engine/player-select"
import type { GearSlot, Receipt } from "../data"
import { compactFrameX, isCompactViewport } from "./player-card/place"
import dynamic from "next/dynamic"
import { probeReport } from "../crash-probe"
import { SceneLoadingHost } from "./loading/scene-loading"
import { useSceneCover } from "./loading/use-scene-switch"
// mm3d-59: a luta de treino do prólogo abre a mesma Arena (carregada só quando abre)
const LaminasView = dynamic(() => import("../laminas/ui/laminas-view").then((m) => m.LaminasView), { ssr: false })
import {
  fetchAdminNeighborhood,
  getAccountProfileId,
  getChatGlobal,
  getInviteCandidates,
  getNoticeSummary,
  getVisits,
  postAccept,
  postCancel,
  postCenterEnter,
  postChatDirect,
  postChatGlobal,
  postChatReport,
  postCenterLeave,
  postDecline,
  postEndVisit,
  postHouseEnter,
  postHouseExit,
  postInvite,
  TRAINER_CHANGED,
  QUEST_CHANGED,
  OPEN_ARCHIVE,
  type ChatLine,
} from "../data"
import {
  BODY_IDS,
  type BodyId,
  type CenterPayload,
  type Diet,
  type HousePayload,
  type InboxCounts,
  type LifeNeed,
  type MMNotice,
  type NeighborhoodPayload,
  type ScenePayload,
  type VisitState,
} from "../types"
import { setCurrentSoul, type LifeSoul } from "../soul"
import { setMyIdle } from "../engine/my-idle"
import { setBanterBody } from "../banter"
import { setVoiceBody } from "../engine/audio/voice"
import { bodySex, bodyVoiceGroup, bodyVoicePitch } from "../characters/rules"
import { clanOfBody, setMyClan } from "../classes"
import { useChatter } from "./inbox/use-chatter"
import { uiSound, type UiCue } from "../engine/audio"
import { SpentGlow } from "./spent-glow"
import { DeathWake } from "./death-wake"
import { SERVER_NOTICE_TYPES, ServerNotices, pushServerNotice, type ServerNotice } from "./servers/server-notices"
import type { OtherServer } from "../types"

const isHouse = (p: ScenePayload): p is HousePayload => (p as HousePayload).scene === "house"
const isCenter = (p: ScenePayload): p is CenterPayload => (p as CenterPayload).scene === "center"
const sceneKeyOf = (p: ScenePayload) =>
  (p as { sceneKey?: string }).sceneKey ?? (isHouse(p) ? `house:${p.house.id}` : `nb:${(p as NeighborhoodPayload).neighborhood.id}`)

export default function MeuMundoShell({ initial }: { initial: ScenePayload }) {
  const t = useTranslations("MeuMundo")
  useEffect(() => probeReport(), [])
  const [scene, setScene] = useState<ScenePayload>(initial)
  // Conta as montagens: a mesma sala recarregada também remonta o 3D.
  const [mount, setMount] = useState(0)
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [visits, setVisits] = useState<VisitState | null>(initial.visits ?? null)
  const [inviteOpen, setInviteOpen] = useState(false)
  // Tela de STATUS do hóspede (mm3d-13): o corpo em cena vai para o retrato.
  const [statusBody, setStatusBody] = useState<BodyId | null>(null)
  // lore v2 F5: o STATUS pode abrir direto numa página (o Arquivo, pelo botão da missão)
  const [statusPage, setStatusPage] = useState<PageId | undefined>(undefined)
  const [lifeTick, setLifeTick] = useState(0)
  const stay = useHospitalStay(initial.life)
  // Prisão (mm3d-37f): a cela da delegacia, pela mesma régua da internação.
  const jail = useJailStay(initial.life)
  const onJailLife = jail.onLife
  // Necessidades (mm3d-28): a do login sai do payload; depois, de cada "life".
  const [needs, setNeeds] = useState<LifeNeed[]>(() => initial.life?.character.needs ?? [])
  const [needsTick, setNeedsTick] = useState(0)
  const [asleep, setAsleep] = useState(() => initial.life?.character.activity.kind === "sleeping")
  // G5: deitou e dormiu (a sala confirmou) → o passo "fazer" da lição de dormir
  useEffect(() => {
    if (asleep) hitSignal("sleep")
  }, [asleep])
  const [avatar, setAvatar] = useState<BodyId>(() => initial.life?.avatar ?? initial.me.body)
  // HUD do personagem (mm3d-60d): saúde/energia/estresse do login e de cada "life" da sala
  const [vitals, setVitals] = useState<HudVitals | null>(() => {
    const v = initial.life?.character.vitals
    return v ? { health: v.health, energy: v.energy, stress: v.stress, vitality: v.vitality } : null
  })
  // o PODER (B7) na barra grande do HUD: do login e de cada "life" da sala
  const [power, setPower] = useState<number | null>(() => initial.life?.character.power ?? null)
  const onLife = stay.onLife
  // MORREU (03/12/2026): ele aparece na cama; "Levantar" mostra a Nívea levando o corpo (death-wake.tsx)
  const [dead, setDead] = useState(() => initial.life?.character.status === "dead")
  const [deadBusy, setDeadBusy] = useState(false)
  // Sino e caixa (mm3d-30): contadores do servidor + o que a sala empurrou.
  const [counts, setCounts] = useState<InboxCounts | null>(null)
  const [pushed, setPushed] = useState<MMNotice[]>([])
  // mm3d-72: a alma (personalidade, afeto, apelido) do login e de cada "life"; as falas saem dela
  const [soul, setSoul] = useState<LifeSoul | null>(() => initial.life?.character.soul ?? null)
  const pushLocal = useCallback((n: MMNotice) => setPushed((l) => [...l.slice(-30), n]), [])
  useEffect(() => setCurrentSoul(soul), [soul])
  // 02/12: o PARADO do meu personagem — a personalidade escolhe a variação; fome ou humor
  // baixo = o parado triste (engine/my-idle.ts)
  const [feel, setFeel] = useState<{ satiety?: number; mood?: number }>(() => {
    const v = initial.life?.character.vitals
    return { satiety: v?.satiety, mood: v?.mood }
  })
  useEffect(() => setMyIdle(soul?.temper, feel.satiety, feel.mood), [soul?.temper, feel.satiety, feel.mood])
  // o rosto de quem fala dentro dos minijogos (minigame-banter.tsx)
  useEffect(() => setBanterBody(avatar), [avatar])
  // 08/12: a voz do personagem (falas faladas) pelo sexo do corpo; 09/12: e o tom pelo corpo
  useEffect(() => setVoiceBody(bodySex(avatar), bodyVoicePitch(avatar), bodyVoiceGroup(avatar)), [avatar])
  // VS4: a classe de quem joga (as falas da vida mudam com ela)
  useEffect(() => setMyClan(clanOfBody(avatar)), [avatar])
  useChatter(soul, t, pushLocal)
  const [inbox, setInbox] = useState<InboxView | null>(null)
  const [itemsOpen, setItemsOpen] = useState(false)
  // apresentação 04: a Mochila única (Itens + Equipamento)
  const [bagOpen, setBagOpen] = useState(false)
  // 10/12: a bolsa veio do STATUS (o mundo continua fora da memória até ela fechar)
  const [bagFromStatus, setBagFromStatus] = useState(false)
  useEffect(() => {
    if (!bagOpen) setBagFromStatus(false)
  }, [bagOpen])
  // E6: a mochila aberta a partir de um slot do Equipado mostra só as peças daquele slot
  const [bagSlot, setBagSlot] = useState<GearSlot | null>(null)
  // B7: aba Ranking (Poder, Nível, Freelandoo)
  const [rankingOpen, setRankingOpen] = useState(false)
  // A8: Compartilhar (link de afiliado, 10% do que o convidado gastar)
  const [shareOpen, setShareOpen] = useState(false)
  // gacha-v1 (24/11/2026): Convocações (três banners de fragmentos)
  const [gachaOpen, setGachaOpen] = useState(false)
  // gacha-v1: na 1ª entrada, o convite que veio no link (?cupom=) é registrado NO SERVIDOR (uma vez por aparelho;
  // o servidor só aceita se a conta é nova no jogo e nunca troca de convidador). Sem prêmio aqui.
  useEffect(() => {
    const code = getMeuMundoInvite()
    const token = getToken()
    if (!code || !token) return
    const done = "freelandoo:mm-invite-claimed"
    try {
      if (localStorage.getItem(done) === code) return
    } catch {
      return
    }
    void postInviteClaim(token, code).then((r) => {
      // 4xx é definitivo (código inválido, conta antiga, próprio convite): não insiste. Rede/5xx tenta na próxima.
      if (r.ok || (r.status >= 400 && r.status < 500)) {
        try {
          localStorage.setItem(done, code)
        } catch {
          /* modo privado */
        }
      }
    })
  }, [])
  // mm3d-59: Mochila/Armeiro/Forja (null = fechado; senão a aba que abre)
  const [gearTab, setGearTab] = useState<null | "bag" | "forge" | "refine">(null)
  // B5: a Loja única (gaveta, caixa do supermercado e o Armeiro da missão)
  const [shop, setShop] = useState<null | { tab: ShopTab; shelf?: GearShelf; atMarket?: boolean; counter?: Diet }>(null)
  // 05/12: bolsa e loja abertas cobrem a cena: ela desenha a 12 quadros por trás (engine/gpu-life.ts)
  useSceneCover(bagOpen || !!shop)
  // mm3d-59: luta de treino do prólogo e quando reconferir a missão
  const [tutorialFight, setTutorialFight] = useState(false)
  // (2026-11-08: o Hall das Lâminas saiu da gaveta — virou o Hall da Fama da própria Arena)
  const fightUp = tutorialFight
  // G5: a lição da arma (nível 4) pede a luta de treino
  useEffect(() => {
    const on = () => setTutorialFight(true)
    window.addEventListener(TRAIL_TRAIN_FIGHT, on)
    return () => window.removeEventListener(TRAIL_TRAIN_FIGHT, on)
  }, [])
  const [questTick, setQuestTick] = useState(0)
  const bumpQuest = useCallback(() => setQuestTick((n) => n + 1), [])
  // lore v2 F4: a conversa com um NPC fechou (talk:<npc> pode ter cumprido o passo)
  useEffect(() => {
    window.addEventListener(QUEST_CHANGED, bumpQuest)
    return () => window.removeEventListener(QUEST_CHANGED, bumpQuest)
  }, [bumpQuest])
  const [polensOpen, setPolensOpen] = useState(false)
  // Card de perfil de outro jogador (mm3d-31): um por vez; `dismiss` sobe no
  // toque no vazio do mundo (o card sai com a animação dele).
  // `frame` (celular): onde a câmera põe o boneco, na metade oposta à do card.
  const [playerCard, setPlayerCard] = useState<{ tap: PlayerTap; gone: boolean; dismiss: number; frame: number | null } | null>(null)
  // Chat (mm3d-32): linhas do Global (teto em chat-logic), não lidas e a vista aberta.
  const [chatView, setChatView] = useState<ChatView | null>(null)
  const gameCovered = useGameCovered()
  // G6: dentro de um prédio do centro a lição continua (seta, card e holofote)
  const trailCovered = useInsidePlace() ? false : gameCovered
  // 01/12: o guia lembra o que cada CONTA já viu (antes de os filhos lerem a memória)
  useState(() => {
    setGuideUser(getStoredUser()?.id_user)
    setGuideFridge(initial.life?.fridge)
    return 0
  })
  // o card grande do guia falando: as notificações esperam (um card por vez)
  const guideSpeaking = useSpeaking()
  const [chatLines, setChatLines] = useState<Line[]>([])
  const [chatUnread, setChatUnread] = useState(0)
  // Perfil-conta de quem joga: o "ator" das conversas (do /users/me).
  const [actorId, setActorId] = useState<string | null>(null)
  const globalOpenRef = useRef(false)
  // Conversa 1:1 aberta agora (mm3d-33: com ela na tela a mensagem nova não vira aviso).
  const threadOpenRef = useRef<string | null>(null)
  // Balão 3D (Slice 5): a cena pronta preenche; sessão null = o meu boneco
  // (a sala não devolve o "say" para quem falou).
  const bubbleRef = useRef<((session: string | null, text: string) => void) | null>(null)
  const [actorFailed, setActorFailed] = useState(false)
  const nav = useNavCounts()
  const dmUnread = actorId ? (nav.conversationByActor[actorId] ?? 0) : 0
  const busyRef = useRef(false)
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const say = useCallback((msg: string) => {
    setNotice(msg)
    if (noticeTimer.current) clearTimeout(noticeTimer.current)
    noticeTimer.current = setTimeout(() => setNotice(null), 4500)
  }, [])
  useEffect(() => () => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current)
  }, [])

  const apply = useCallback((p: ScenePayload) => {
    setScene(p)
    setMount((m) => m + 1)
    if (p.visits) setVisits(p.visits)
  }, [])

  /** Transição: tela por cima, pedido ao servidor, troca só no sucesso. `[rótulo, som]` = toca o som da viagem/porta (áudio S1). */
  const run = useCallback(
    async (what: string | [string, UiCue], job: (token: string) => Promise<ScenePayload | null | { error: string }>) => {
      if (busyRef.current) return
      const token = getToken()
      if (!token) return
      const label = typeof what === "string" ? what : what[0]
      if (typeof what !== "string") uiSound(what[1])
      busyRef.current = true
      setBusy(label)
      try {
        const r = await job(token)
        if (r && "error" in r) say(r.error)
        else if (r) apply(r)
      } finally {
        busyRef.current = false
        setBusy(null)
      }
    },
    [apply, say],
  )

  // O servidor levou o jogador para outro lugar (fim de visita, outra aba):
  // pergunta onde ele está agora. Ignorado durante uma transição nossa.
  const reload = useCallback(() => {
    if (busyRef.current) return
    void run(t("transMoving", "Mudando de lugar…"), async (token) => {
      const ac = new AbortController()
      const r = await fetchAdminNeighborhood(token, ac.signal)
      return r.ok ? r.payload : { error: t("transFailed", "Não deu para trocar de lugar. Tente de novo.") }
    })
  }, [run, t])

  const errText = useCallback(
    (r: { status: number; error: string }) => (r.status === 0 ? t("levelNetError", "Sem conexão. Tente de novo.") : r.error),
    [t],
  )

  const enterHouse = useCallback(
    (lot: number) =>
      void run([t("transEnter", "Entrando na casa…"), "doorIn"], async (token) => {
        const r = await postHouseEnter(token, lot)
        return r.ok ? r.data : { error: errText(r) }
      }),
    [run, t, errText],
  )
  const exitHouse = useCallback(
    () =>
      void run([t("transExit", "Saindo para a rua…"), "doorOut"], async (token) => {
        const r = await postHouseExit(token)
        return r.ok ? r.data : { error: errText(r) }
      }),
    [run, t, errText],
  )

  // Centro da cidade (mm3d-17): ir (da rua) e voltar para casa. O servidor
  // reserva a sala do centro ANTES de soltar o bairro; falha = fica onde está.
  const goCenter = useCallback(
    () =>
      void run([t("transCenter", "Indo ao centro…"), "travelCenter"], async (token) => {
        const r = await postCenterEnter(token)
        return r.ok
          ? r.data
          : {
              error:
                r.code === "visiting"
                  ? t("centerVisiting", "Encerre a visita antes de ir ao centro.")
                  : r.code === "moving"
                    ? t("vehicleMoving", "Pare primeiro.")
                    : errText(r),
            }
      }),
    [run, t, errText],
  )
  const goHome = useCallback(
    () =>
      void run([t("transCenterHome", "Voltando para casa…"), "travelHome"], async (token) => {
        const r = await postCenterLeave(token)
        return r.ok ? r.data : { error: r.code === "moving" ? t("vehicleMoving", "Pare primeiro.") : errText(r) }
      }),
    [run, t, errText],
  )

  // SEM ENERGIA (03/12/2026, Alex: "se chegar a zero tem que ir dormir, aparece em casa já"): o aviso
  // "spent" da vida leva para dentro de casa — do centro, primeiro para a frente da casa; da rua do
  // próprio bairro, direto para dentro (o servidor libera a porta só para quem está sem energia).
  const spentNeed = needs.find((n) => n.id === "spent") ?? null
  const spentTried = useRef<string | null>(null)
  useEffect(() => {
    if (!spentNeed || asleep) {
      spentTried.current = null
      return
    }
    if (busy) return
    const k = sceneKeyOf(scene)
    if (spentTried.current === k) return
    if (isCenter(scene)) {
      spentTried.current = k
      goHome()
    } else if (!isHouse(scene) && !scene.me.visitor) {
      spentTried.current = k
      enterHouse(scene.me.house)
    }
  }, [spentNeed, asleep, busy, scene, goHome, enterHouse])

  // Ao entrar: os contadores e, no máximo, as 2 notificações frescas (10 min)
  // que ainda valem card — nunca a fila do tempo offline.
  const refreshCounts = useCallback(async (withFresh = false) => {
    const token = getToken()
    if (!token) return
    const r = await getNoticeSummary(token)
    if (!r.ok) return
    setCounts(r.data.counts)
    if (withFresh && r.data.fresh.length) setPushed((l) => [...l, ...r.data.fresh])
  }, [])
  useEffect(() => {
    void refreshCounts(true)
  }, [refreshCounts])

  const onServerMessage = useCallback(
    (type: string, payload: unknown) => {
      // S8/S9: convite para outro servidor e troca de vaga (card próprio, ui/servers)
      if (SERVER_NOTICE_TYPES.has(type)) {
        if (payload && typeof payload === "object") pushServerNotice({ type, payload } as ServerNotice)
        return
      }
      if (type === "chat") {
        const l = payload as ChatLine | null
        if (!l || typeof l.id !== "string") return
        setChatLines((cur) => mergeLines(cur, [l]))
        setChatUnread((n) => bumpUnread(n, l, globalOpenRef.current))
        return
      }
      // S10: o servidor junta as linhas do Global em lista (quem mandou "chatv" ao entrar).
      if (type === "chats") {
        const ls = Array.isArray(payload) ? (payload as (ChatLine | null)[]).filter((l): l is ChatLine => !!l && typeof l.id === "string") : []
        if (!ls.length) return
        setChatLines((cur) => mergeLines(cur, ls))
        setChatUnread((n) => ls.reduce((acc, l) => bumpUnread(acc, l, globalOpenRef.current), n))
        return
      }
      if (type === "say") {
        const p = payload as { s?: string; t?: string } | null
        if (p && typeof p.s === "string" && typeof p.t === "string") bubbleRef.current?.(p.s, p.t)
        return
      }
      if (type === "dm") {
        // mm3d-33: 1:1 que chegou — só eu recebo. Balão em cima de quem falou
        // (se está na minha sala) e o aviso com o meu rosto, menos com a
        // conversa já aberta na tela.
        const p = payload as { s?: string | null; t?: string; c?: string; n?: string } | null
        if (!p || typeof p.t !== "string" || typeof p.c !== "string") return
        if (typeof p.s === "string") bubbleRef.current?.(p.s, p.t)
        if (threadOpenRef.current === p.c) return
        const at = new Date().toISOString()
        setPushed((l) => [
          ...l.slice(-30),
          { id: `dm:${p.c}:${at}`, kind: "dm", code: p.c!, priority: 3, data: { from: p.n || undefined, conversationId: p.c }, mailId: null, createdAt: at, read: false },
        ])
        return
      }
      // mm3d-59: recibo de minijogo medido pela sala → celebração (a fila ignora eventId repetido)
      if (type === "receipt") {
        const r = payload as Receipt | null
        if (r && typeof r.eventId === "string") {
          celebrate(r)
          bumpQuest()
        }
        return
      }
      // lore v2 F4: a sala gravou que a pessoa chegou num lugar (visit:<lugar>) → a missão reconfere
      if (type === "visited") {
        bumpQuest()
        return
      }
      // F2: cuidar/treinar deu XP ao treinador (sem celebração: só o HUD atualiza)
      if (type === "trainer") {
        const p = payload as { trainer?: unknown } | null
        if (p && p.trainer) window.dispatchEvent(new CustomEvent(TRAINER_CHANGED, { detail: p.trainer }))
        return
      }
      if (type === "notice") {
        const n = payload as MMNotice | null
        if (!n || typeof n.id !== "string") return
        setPushed((l) => [...l.slice(-30), n])
        setCounts((c) =>
          c
            ? { notices: c.notices + 1, mail: c.mail + (n.mailId ? 1 : 0), gifts: c.gifts + (n.kind === "gift" ? 1 : 0) }
            : c,
        )
        return
      }
      if (type === "visits") setVisits(payload as VisitState)
      else if (type === "life") {
        const p = payload as { status?: string; activity?: string; until?: string | null; needs?: LifeNeed[]; body?: string; vitals?: HudVitals | null; soul?: LifeSoul | null; power?: number | null } | null
        if (p?.vitals && typeof p.vitals.health === "number") setVitals(p.vitals)
        const fv = p?.vitals as { satiety?: unknown; mood?: unknown } | null | undefined
        if (fv && (typeof fv.satiety === "number" || typeof fv.mood === "number"))
          setFeel((f) => ({ satiety: typeof fv.satiety === "number" ? fv.satiety : f.satiety, mood: typeof fv.mood === "number" ? fv.mood : f.mood }))
        if (typeof p?.power === "number") setPower(p.power)
        if (p?.soul && typeof p.soul.temper === "string") setSoul(p.soul)
        if (typeof p?.activity === "string") setAsleep(p.activity === "sleeping")
        if (typeof p?.status === "string") setDead(p.status === "dead")
        setLifeTick((n) => n + 1)
        onLife(p?.status)
        onJailLife(p?.activity, p?.until)
        if (Array.isArray(p?.needs)) {
          setNeeds(p.needs)
          setNeedsTick((n) => n + 1)
        }
        if (p?.body && (BODY_IDS as string[]).includes(p.body)) setAvatar(p.body as BodyId)
      }
      else if (type === "visit_ended") {
        const p = payload as { reason?: string; hostName?: string } | null
        say(t("visitEndedNotice", "A visita a {name} terminou.").replace("{name}", p?.hostName ?? ""))
      } else if (type === "car_denied") {
        const r = (payload as { reason?: string } | null)?.reason
        say(
          r === "blocked"
            ? t("carExitBlocked", "Não há espaço para descer aqui. Pare num lugar mais livre.")
            : r === "moving"
              ? t("vehicleMoving", "Pare primeiro.")
              : r === "spot_busy"
                ? t("carSpotBusy", "A vaga da casa está ocupada agora.")
              : r === "cooldown"
                ? t("carCooldown", "Espere alguns segundos para recuperar de novo.")
                : r === "far"
              ? t("vehicleTooFar", "Chegue mais perto.")
              : r === "busy"
                ? t("vehicleBusy", "Alguém já está usando.")
                : r === "not_owner"
                  ? t("carNotOwner", "Só o morador da casa usa este carro.")
                  : r === "jailed"
                    ? t("carJailed", "Preso não dirige.")
                    : t("vehicleUnavailable", "Não está disponível agora."),
        )
      } else if (type === "crime") {
        // mm3d-37f: a sala viu o crime e a vida aplicou a pena.
        const c = payload as { kind?: string; fine?: number; jailed?: boolean; minutes?: number } | null
        if (!c) return
        const min = String(c.minutes ?? 0)
        say(
          c.jailed
            ? c.kind === "atropelamento"
              ? t("crimeHitJail", "Você atropelou alguém: {n} minutos na delegacia.").replace("{n}", min)
              : t("crimePlazaJail", "Dirigiu na praça de novo: {n} minutos na delegacia.").replace("{n}", min)
            : t("crimePlazaFine", "Dirigir na praça é proibido: multa de {n} moedas. Na próxima, prisão.").replace("{n}", String(c.fine ?? 0)),
        )
      }
    },
    [say, t, onLife, onJailLife, bumpQuest],
  )

  // Estado das visitas ao trocar de ambiente (a sala nova pode demorar a mandar).
  useEffect(() => {
    const token = getToken()
    if (!token) return
    let alive = true
    getVisits(token).then((r) => alive && r.ok && setVisits(r.data))
    return () => {
      alive = false
    }
  }, [mount])

  // Relógio só para a contagem regressiva dos convites pendentes.
  const [now, setNow] = useState(() => Date.now())
  const [visitsAt, setVisitsAt] = useState(() => Date.now())
  useEffect(() => setVisitsAt(Date.now()), [visits])
  const hasPending = !!visits?.outgoing || (visits?.incoming.length ?? 0) > 0
  useEffect(() => {
    if (!hasPending) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [hasPending])
  const left = (ms: number) => {
    const s = Math.max(0, Math.round((ms - (now - visitsAt)) / 1000))
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
  }

  const incoming = visits?.incoming[0] ?? null
  const active = visits?.active ?? null
  const outgoing = visits?.outgoing ?? null

  const accept = useCallback(
    (id: string) => {
      const token = getToken()
      if (!token || busyRef.current) return
      void run([t("transVisit", "Indo para a casa do anfitrião…"), "travelHome"], async () => {
        const r = await postAccept(token, id)
        if (!r.ok) return { error: errText(r) }
        if (r.data.visits) setVisits(r.data.visits)
        // S8: o anfitrião está noutro servidor: oferece a troca (a visita continua de pé lá)
        if (!r.data.stay && r.data.otherServer) {
          const host = r.data.visits?.active?.hostName ?? null
          pushServerNotice({ type: "visit_other_server", payload: { name: host, server: r.data.otherServer } })
          return null
        }
        return r.data.stay ? null : (r.data.scene ?? null)
      })
    },
    [run, t, errText],
  )
  const decline = useCallback(
    async (id: string) => {
      const token = getToken()
      if (!token) return
      const r = await postDecline(token, id)
      if (!r.ok) say(errText(r))
      const v = await getVisits(token)
      if (v.ok) setVisits(v.data)
    },
    [say, errText],
  )
  const cancel = useCallback(
    async (id: string) => {
      const token = getToken()
      if (!token) return
      const r = await postCancel(token, id)
      if (!r.ok) say(errText(r))
      const v = await getVisits(token)
      if (v.ok) setVisits(v.data)
    },
    [say, errText],
  )
  const endVisit = useCallback(
    (id: string, guestLeaving: boolean) => {
      const token = getToken()
      if (!token) return
      if (!guestLeaving) {
        void postEndVisit(token, id).then((r) => {
          if (!r.ok) say(errText(r))
          else if (r.data.visits) setVisits(r.data.visits)
        })
        return
      }
      void run([t("transHome", "Voltando para casa…"), "travelHome"], async () => {
        const r = await postEndVisit(token, id)
        if (!r.ok) return { error: errText(r) }
        if (r.data.visits) setVisits(r.data.visits)
        return r.data.scene ?? null
      })
    },
    [run, say, t, errText],
  )

  // Hospital por cima só quando ele abriu de fato (a planta chegou): sem a
  // rota no ar, o jogo segue normal em vez de ficar parado embaixo do nada.
  const hospitalUp = stay.phase === "ambulance" || (!!stay.phase && !!stay.info)
  // A cela (mm3d-37f) só com a planta na mão; internado, o hospital manda.
  const jailUp = !!jail.phase && !!jail.interior && !hospitalUp
  const panelOpen = !!inbox || itemsOpen || bagOpen || rankingOpen || shareOpen || gachaOpen || polensOpen || !!chatView || !!gearTab || !!shop
  const overlayOpen = !!busy || inviteOpen || !!incoming || !!statusBody || hospitalUp || jailUp || panelOpen
  const openStatus = useCallback(() => setStatusBody(scene.me.body), [scene.me.body])
  // lore v2 F5: "Abrir o Arquivo" (missão) abre o STATUS direto na página do Arquivo
  useEffect(() => {
    const open = () => {
      setStatusPage("record")
      setStatusBody(scene.me.body)
    }
    window.addEventListener(OPEN_ARCHIVE, open)
    return () => window.removeEventListener(OPEN_ARCHIVE, open)
  }, [scene.me.body])
  const onCounts = useCallback((c: InboxCounts) => setCounts(c), [])
  const lifeChanged = useCallback(() => setLifeTick((n) => n + 1), [])

  // ═══ mm3d-32: chat ═══
  // Perfil-conta (ator das conversas): no começo e de novo ao abrir o chat ou
  // uma thread enquanto não veio. Falha = a thread mostra erro + "Tentar de novo".
  const actorRef = useRef<string | null>(null)
  const ensureActor = useCallback(() => {
    if (actorRef.current) return
    const token = getToken()
    if (!token) return
    setActorFailed(false)
    void getAccountProfileId(token).then((id) => {
      if (id) {
        actorRef.current = id
        setActorId(id)
      } else setActorFailed(true)
    })
  }, [])
  useEffect(() => {
    ensureActor()
  }, [ensureActor])
  const adoptActor = useCallback((id: string) => {
    if (actorRef.current) return
    actorRef.current = id
    setActorId(id)
  }, [])
  const showChat = useCallback(
    (v: ChatView | null) => {
      // O ref acompanha na hora: linha que chega no mesmo instante já sabe se o Global está à vista.
      globalOpenRef.current = v?.tab === "global"
      threadOpenRef.current = v?.tab === "thread" ? v.conversationId : null
      setChatView(v)
      if (v?.tab === "global") setChatUnread(0)
      if (v && v.tab !== "global") ensureActor()
    },
    [ensureActor],
  )
  const openChat = useCallback(
    (v: ChatView = { tab: "global" }) => {
      showChat(v)
      ensureActor()
      const token = getToken()
      if (!token) return
      void getChatGlobal(token).then((r) => {
        if (r.ok) setChatLines((cur) => mergeLines(cur, r.data.items))
      })
    },
    [showChat, ensureActor],
  )
  const chatErr = useCallback(
    (r: { status: number; error: string; code?: string }) =>
      r.status === 0
        ? t("chOffline", "Sem conexão. Tente de novo.")
        : r.code === "block"
        ? t("chBlocked", "Mensagem bloqueada.")
        : r.code === "mute_temp"
          ? t("chMuted", "Você está sem falar no chat por um tempo.")
          : r.code === "slow"
            ? t("chSlow", "Calma! Espere alguns segundos para mandar outra.")
          : r.code === "slow_mode"
            ? t("chSlowMode", "O chat está no modo lento. Espere alguns segundos.")
          : r.code === "review"
            ? t("chReview", "Sua mensagem foi para revisão.")
            : errText(r),
    [t, errText],
  )
  const sendGlobal = useCallback(
    async (text: string) => {
      const token = getToken()
      if (!token) return false
      const clientId = newClientId()
      setChatLines((cur) => mergeLines(cur, [pendingLine(clientId, text)]))
      const r = await postChatGlobal(token, text)
      if (r.ok) {
        setChatLines((cur) => confirmLine(cur, clientId, r.data.line))
        // O meu balão: mesmo corte que o back usa no "say" dos outros.
        bubbleRef.current?.(null, bubbleText(r.data.line.text || text))
      } else {
        setChatLines((cur) => dropPending(cur, clientId))
        say(chatErr(r))
      }
      return r.ok
    },
    [say, chatErr],
  )
  /** Erro cru da thread 1:1 ("network" ou texto do servidor) na língua de quem joga. */
  const dmErr = useCallback((e: string) => (e === "network" ? t("chOffline", "Sem conexão. Tente de novo.") : e), [t])
  const reportLine = useCallback(
    (id: string) => {
      const token = getToken()
      if (!token) return
      void postChatReport(token, id).then((r) => say(r.ok ? t("chReported", "Denúncia enviada. Obrigado.") : errText(r)))
    },
    [say, t, errText],
  )
  /**
   * Acha/cria a conversa 1:1 e abre a thread no chat do jogo. O perfil-conta
   * vale de qualquer sala; a sessão só quando é o que se tem (e "gone" com um
   * perfil na mão tenta por ele).
   */
  const openDirect = useCallback(
    async (target: { session?: string | null; profileId?: string | null }, title: string) => {
      const token = getToken()
      if (!token) return
      const byProfile = target.profileId ? { profileId: target.profileId } : null
      const bySession = target.session ? { session: target.session } : null
      const first = byProfile ?? bySession
      if (!first) return
      let r = await postChatDirect(token, first)
      // "gone" por um caminho: tenta o outro, se houver.
      const other = first === byProfile ? bySession : byProfile
      if (!r.ok && r.code === "gone" && other) r = await postChatDirect(token, other)
      if (r.ok) showChat({ tab: "thread", conversationId: r.data.conversation.id_conversation, title })
      else say(r.code === "self" ? t("chSelf", "Esse é você") : r.code === "gone" ? t("pcGone", "Esse jogador não está mais aqui.") : chatErr(r))
    },
    [showChat, say, t, chatErr],
  )
  // Tecla T abre o chat (desktop). Campo editável e painel aberto ficam de fora.
  useEffect(() => {
    if (overlayOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "KeyT" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable || el.closest?.("[data-mm-panel]"))) return
      e.preventDefault()
      openChat()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [overlayOpen, openChat])

  const chatBadge = chatUnread + dmUnread
  // Portões comuns da gaveta (apresentação 02, D6): Mochila, Loja e Ranking viram portão;
  // Compartilhar vai para Ajustes (Idioma mudou para a tela de início, 05/12) (ver hud/drawer-gates.tsx). Chat e Correio
  // ficam só na barra de cima (HudInbox).
  const menuExtras: DrawerItem[] = useMemo(
    () => [
      {
        id: "bag",
        label: t("menuBag", "Mochila"),
        hint: t("menuBagHint", "Armas, comida, roupas e casa"),
        icon: <Backpack className="h-5 w-5" />,
        kind: "nav",
        // apresentação 04: Itens + Equipamento numa Mochila só
        onSelect: () => setBagOpen(true),
      },
      { id: "shop", label: t("shopTitle", "Loja"), hint: t("menuShopHint", "Equipamento, monstros, personagens e comidas"), icon: <Store className="h-5 w-5" />, kind: "nav", onSelect: () => setShop({ tab: "gear" }) },
      { id: "gacha", label: t("gaTitle", "Convocações"), hint: t("menuGachaHint", "Fragmentos de armas, proteções e personagens"), icon: <Sparkles className="h-5 w-5" />, kind: "nav", onSelect: () => setGachaOpen(true) },
      { id: "ranking", label: t("rkTitle", "Ranking"), hint: t("menuRankingHint", "Poder, nível e Freelandoo"), icon: <Trophy className="h-5 w-5" />, kind: "nav", onSelect: () => setRankingOpen(true) },
      { id: "share", label: t("shareMenu", "Compartilhar"), hint: t("shareMenuHint", "Convide e ganhe 10%"), icon: <Share2 className="h-5 w-5" />, kind: "nav", onSelect: () => setShareOpen(true) },
      // 01/12: o tour do guia de novo (o personagem mostra a tela e o menu)
      { id: "tour", label: gtx(t, "gdTourItem"), hint: gtx(t, "gdTourItemHint"), icon: <Compass className="h-5 w-5" />, kind: "action", onSelect: () => window.dispatchEvent(new CustomEvent(GUIDE_TOUR)) },
    ],
    [t],
  )
  // 10/12 (Alex): STATUS aberto = o mundo (bairro, centro ou casa) sai da memória, como na luta;
  // a bolsa aberta pelo STATUS segue com ele fora, para não montar o bairro duas vezes.
  const suspended = hospitalUp || jailUp || fightUp || !!statusBody || bagFromStatus
  const key = `${sceneKeyOf(scene)}#${mount}`
  // Outra cena = outras sessões: o card da anterior não vale mais.
  useEffect(() => setPlayerCard(null), [key])
  const onPlayerTap = useCallback((tap: PlayerTap | null) => {
    setPlayerCard((c) => {
      if (!tap) return c ? { ...c, dismiss: c.dismiss + 1 } : c
      if (c && c.tap.sessionId === tap.sessionId) return c
      const frame = isCompactViewport(window.innerWidth, window.innerHeight) ? compactFrameX(tap.box, window.innerWidth, window.innerHeight) : null
      return { tap, gone: false, dismiss: 0, frame }
    })
  }, [])
  const onPlayerGone = useCallback((sid: string) => setPlayerCard((c) => (c && c.tap.sessionId === sid ? { ...c, gone: true } : c)), [])
  // Só fecha o card DAQUELA sessão (a saída animada não pode fechar o próximo).
  const closePlayerCard = useCallback((sid: string) => setPlayerCard((c) => (c && c.tap.sessionId === sid ? null : c)), [])
  const scenePlayer = { selectedPlayer: playerCard?.tap.sessionId ?? null, selectedFrame: playerCard?.frame ?? null, onPlayerTap, onPlayerGone, sayRef: bubbleRef }

  return (
    <>
      {/* 05/12: a tela de carregamento entre cenas (engine/scene-switch.ts), uma para o jogo todo */}
      <SceneLoadingHost />
      {isCenter(scene) ? (
        <CenterView
          key={key}
          payload={scene}
          visits={visits}
          onGoHome={goHome}
          onMoved={reload}
          onServerMessage={onServerMessage}
          blocked={overlayOpen}
          onOpenStatus={setStatusBody}
          onOpenMarket={(_body, counter) => setShop({ tab: "food", atMarket: true, counter })}
          suspended={suspended}
          menuExtras={menuExtras}
          {...scenePlayer}
        />
      ) : isHouse(scene) ? (
        <HouseView
          key={key}
          payload={scene}
          visits={visits}
          onExit={exitHouse}
          onOpenInvite={() => setInviteOpen(true)}
          onMoved={reload}
          onServerMessage={onServerMessage}
          blocked={overlayOpen}
          onOpenStatus={setStatusBody}
          suspended={suspended}
          menuExtras={menuExtras}
          {...scenePlayer}
        />
      ) : (
        <MeuMundoView
          key={key}
          payload={scene}
          visits={visits}
          onEnterHouse={enterHouse}
          onGoCenter={goCenter}
          onOpenGacha={() => setGachaOpen(true)}
          onOpenInvite={() => setInviteOpen(true)}
          onMoved={reload}
          onServerMessage={onServerMessage}
          blocked={overlayOpen}
          onOpenStatus={setStatusBody}
          suspended={suspended}
          menuExtras={menuExtras}
          {...scenePlayer}
        />
      )}

      {/* Internação (mm3d-26): ambulância, leito e — com a alta — a porta do hospital */}
      {stay.phase === "ambulance" && <AmbulanceCurtain />}
      {stay.phase && stay.phase !== "ambulance" && stay.info && (
        <HospitalView
          interior={stay.info.interior}
          bed={stay.info.bed}
          body={scene.me.body}
          look={scene.me.look}
          mode="patient"
          discharged={stay.phase === "discharged"}
          health={stay.info.life.character.vitals.health}
          dischargeAt={stay.info.dischargeAt}
          onExit={stay.close}
          onOpenStatus={() => setStatusBody(scene.me.body)}
        />
      )}

      {/* Morreu (03/12/2026): a cama e a Nívea */}
      {dead && (
        <DeathWake
          busy={deadBusy}
          onConfirm={() => {
            const token = getToken()
            if (!token || deadBusy) return
            setDeadBusy(true)
            void postLifeNewcomer(token)
              .then((r) => {
                if (r.ok) {
                  setDead(false)
                  reload()
                } else say(r.error)
              })
              .finally(() => setDeadBusy(false))
          }}
        />
      )}

      {/* Sem energia (03/12/2026): brilho vermelho e o aviso até ele dormir */}
      {spentNeed && !asleep && <SpentGlow grace={spentNeed.grace ?? 0} />}

      {/* Prisão (mm3d-37f): a cela até a vida soltar; depois, a porta da delegacia */}
      {jailUp && jail.interior && (
        <PlaceView
          interior={jail.interior}
          body={scene.me.body}
          look={scene.me.look}
          mode="prisoner"
          placeName={t("centerPlace_delegacia", "Delegacia")}
          discharged={jail.phase === "released"}
          onExit={jail.close}
          extra={jail.phase === "jailed" ? <JailTimer until={jail.until} /> : undefined}
        />
      )}

      {/* Notificações (mm3d-30): a fila segue mesmo escondida (STATUS, painel, sono) */}
      <NoticeStack
        needs={needs}
        needsTick={needsTick}
        pushed={pushed}
        body={avatar}
        below={active || outgoing ? 56 : 0}
        hidden={!!busy || !!statusBody || hospitalUp || jailUp || asleep || panelOpen || !!guideSpeaking}
        onOpenStatus={openStatus}
        onOpenNotice={(n) => {
          // Mensagem (mm3d-33): "Responder" abre a conversa no chat do jogo.
          if (n.kind === "dm") {
            if (n.data.conversationId) showChat({ tab: "thread", conversationId: n.data.conversationId, title: n.data.from ?? t("chDms", "Conversas") })
            return
          }
          setInbox(n.mailId ? { view: "mail", tab: n.kind === "gift" ? "gift" : n.kind === "promo" ? "promo" : n.kind === "purchase" ? "receipt" : "official", open: n.mailId } : { view: "notices" })
        }}
      />
      {/* some com um minijogo/luta aberto: ficava por cima da saída do jogo (Alex, 2026-11-08) */}
      {!overlayOpen && !gameCovered && (
        <HudInbox
          counts={counts}
          onBell={() => setInbox({ view: "notices" })}
          onMail={() => setInbox({ view: "mail", tab: counts?.gifts ? "gift" : "official" })}
          chat={chatBadge}
          onChat={() => openChat()}
        />
      )}

      {/* Perfil de outro jogador (mm3d-31): fica até ser dispensado; some sob painéis e transições */}
      {playerCard && !overlayOpen && (
        <PlayerCard
          key={playerCard.tap.sessionId}
          tap={playerCard.tap}
          gone={playerCard.gone}
          dismiss={playerCard.dismiss}
          onClose={closePlayerCard}
          onMessage={(p) => {
            // Pelo perfil-conta quando há (vale mesmo se o jogador saiu da cena).
            if (p.viewerProfileId) adoptActor(p.viewerProfileId)
            setPlayerCard(null)
            void openDirect({ profileId: p.profileId, session: playerCard.gone ? null : p.sessionId }, p.displayName || p.name || playerCard.tap.name)
          }}
        />
      )}

      {statusBody && (
        <StatusScreen
          name={scene.me.name}
          body={statusBody}
          lifeTick={lifeTick}
          initialPage={statusPage}
          onClose={() => {
            setStatusBody(null)
            setStatusPage(undefined)
            bumpQuest()
          }}
          onOpenPolens={() => setPolensOpen(true)}
          onOpenBag={(slot) => {
            setBagFromStatus(true)
            setStatusBody(null)
            setStatusPage(undefined)
            setBagSlot(slot)
            setBagOpen(true)
          }}
        />
      )}

      {inbox && (
        <InboxPanel
          initial={inbox}
          body={avatar}
          counts={counts}
          onCounts={onCounts}
          onClose={() => setInbox(null)}
          onOpenStatus={openStatus}
          onClaimed={lifeChanged}
          onOpenConversation={(id, title) => {
            setInbox(null)
            showChat({ tab: "thread", conversationId: id, title })
          }}
        />
      )}
      {chatView && (
        <ChatPanel
          token={getToken()}
          view={chatView}
          setView={showChat}
          lines={chatLines}
          actorId={actorId}
          actorFailed={actorFailed}
          onRetryActor={ensureActor}
          errLabel={dmErr}
          globalUnread={chatUnread}
          dmUnread={dmUnread}
          onSendGlobal={sendGlobal}
          onReport={reportLine}
          onDirectTo={(l) => void openDirect({ profileId: l.profileId, session: l.session }, l.name)}
          onClose={() => showChat(null)}
        />
      )}
      {itemsOpen && <ItemsPanel onClose={() => setItemsOpen(false)} onChanged={lifeChanged} />}
      {bagOpen && (
        <BagPanel
          slotFilter={bagSlot}
          onClose={() => {
            setBagOpen(false)
            setBagSlot(null)
            bumpQuest()
          }}
          onOpenShop={() => {
            setBagOpen(false)
            setShop({ tab: "gear" })
          }}
          onOpenPolens={() => setPolensOpen(true)}
          onOpenRefine={() => {
            setBagOpen(false)
            setGearTab("refine")
          }}
          onChanged={lifeChanged}
          onReceipt={celebrate}
        />
      )}
      {rankingOpen && <RankingPanel onClose={() => setRankingOpen(false)} />}
      {shareOpen && <ShareModal onClose={() => setShareOpen(false)} />}
      {gachaOpen && (
        <div data-tour="gacha-panel" style={{ display: "contents" }}>
          <GachaPanel
            t={t}
            onClose={() => setGachaOpen(false)}
            onOpenForge={() => {
              setGachaOpen(false)
              setGearTab("forge")
            }}
          />
        </div>
      )}
      {gearTab && (
        <GearPanel
          initialTab={gearTab}
          onClose={() => {
            setGearTab(null)
            bumpQuest()
          }}
          onReceipt={celebrate}
        />
      )}
      {shop && (
        <ShopPanel
          initialTab={shop.tab}
          initialShelf={shop.shelf}
          atMarket={!!shop.atMarket}
          counter={shop.counter}
          onClose={() => {
            setShop(null)
            bumpQuest()
          }}
          onReceipt={celebrate}
          onChanged={lifeChanged}
          onOpenWorkshop={(tab) => {
            setShop(null)
            setGearTab(tab)
          }}
        />
      )}
      {/* mm3d-60d: HUD do personagem (canto de cima à esquerda) */}
      <CharHud name={scene.me.name} body={avatar} vitals={vitals} power={power} hidden={overlayOpen || asleep || fightUp} onOpen={openStatus} />
      {/* mm3d-60r: radar no canto de cima à direita; tocar abre o mapa da cidade */}
      <CityMapHud hidden={overlayOpen || asleep || fightUp} />
      {/* mm3d-59: missão acompanhada, luta de treino e a gramática dos ganhos */}
      <QuestTracker
        body={avatar}
        where={isCenter(scene) ? "centro" : isHouse(scene) ? "casa" : "bairro"}
        onGoHome={goHome}
        hidden={!!busy || !!statusBody || hospitalUp || jailUp || asleep || panelOpen || fightUp}
        refreshKey={questTick + mount}
        onTutorialFight={() => setTutorialFight(true)}
        onOpenGear={(tab) => (tab === "armory" ? setShop({ tab: "gear", shelf: "armory" }) : setBagOpen(true))}
      />
      {/* 01/12: o tour do guia (1ª entrada / "Rever o tour") e o "tem um monstro ali" */}
      <TourHost body={avatar} name={soul?.nickname || (scene.me.name || "").split(" ")[0]} ready={!overlayOpen && !asleep && !fightUp && !gameCovered} fighting={fightUp || gameCovered} />
      <LessonHost body={avatar} ready={!overlayOpen && !asleep && !fightUp && !gameCovered} held={fightUp || asleep} />
      {/* G3 (18/12): a lição travada — card, andar no corredor, tocar no holofote, fazer, aprendeu */}
      <TrailHost body={avatar} ready={!overlayOpen && !asleep && !fightUp && !trailCovered} held={fightUp || asleep || trailCovered} />
      {tutorialFight && (
        <LaminasView
          body={avatar}
          tutorial
          onReceipt={bumpQuest}
          onExit={() => {
            setTutorialFight(false)
            bumpQuest()
          }}
        />
      )}
      <RewardOverlay />
      {polensOpen && <PolensSheet onClose={() => setPolensOpen(false)} />}
      <PolensReturn onPaid={() => void refreshCounts()} />

      {/* Faixa da visita (convite enviado ou visita em andamento) */}
      {(active || outgoing) && !busy && (
        <div
          className="pointer-events-none fixed inset-x-0 z-[70] flex justify-center px-3"
          style={{ top: "max(12px, env(safe-area-inset-top))" }}
        >
          <Chamfer cut={14} fill={MM.surface} border={MM.rubyBorder} className="pointer-events-auto max-w-full" style={{ boxShadow: MM.shadow }}>
            <div className={`${archivo.className} flex flex-wrap items-center gap-2 py-1 pl-3.5 pr-1 text-[14px] font-semibold leading-tight max-[759px]:gap-1.5 max-[759px]:pl-2.5 max-[759px]:text-[13px]`} style={{ color: EVO.branco }}>
              {active ? (
                active.role === "host" ? (
                  <>
                    <Home className="h-4 w-4" style={{ color: EVO.douradoClaro }} />
                    <span>{t("visitHostLine", "Visita de {name}").replace("{name}", active.guestName)}</span>
                    <EvoButton variant="ghost" size="sm" onClick={() => endVisit(active.id, false)}>
                      {t("endVisit", "Encerrar visita")}
                    </EvoButton>
                  </>
                ) : (
                  <>
                    <DoorOpen className="h-4 w-4" style={{ color: EVO.douradoClaro }} />
                    <span>{t("visitingName", "Visitando {name}").replace("{name}", active.hostName)}</span>
                    <EvoButton variant="primary" size="sm" onClick={() => endVisit(active.id, true)}>
                      {t("backHome", "Voltar para casa")}
                    </EvoButton>
                  </>
                )
              ) : outgoing ? (
                <>
                  <Send className="h-4 w-4" style={{ color: EVO.douradoClaro }} />
                  <span>
                    {t("outgoingLine", "Convite para {name} · {time}")
                      .replace("{name}", outgoing.guestName)
                      .replace("{time}", left(outgoing.expiresIn))}
                  </span>
                  <EvoButton variant="ghost" size="sm" onClick={() => void cancel(outgoing.id)}>
                    {t("cancelInvite", "Cancelar")}
                  </EvoButton>
                </>
              ) : null}
            </div>
          </Chamfer>
        </div>
      )}

      {/* Convite recebido */}
      {incoming && !busy && (
        <EvoDialog
          fixed
          z="z-[75]"
          labelId="mm-incoming"
          eyebrow={t("inviteReceived", "Convite de visita")}
          title={t("inviteFrom", "{name} te chamou").replace("{name}", incoming.hostName)}
          width="max-w-sm"
          footer={
            <>
              <EvoButton variant="primary" className="flex-1" autoFocus onClick={() => accept(incoming.id)}>
                {t("accept", "Aceitar")}
              </EvoButton>
              <EvoButton variant="gold" className="flex-1" onClick={() => void decline(incoming.id)}>
                {t("decline", "Recusar")}
              </EvoButton>
            </>
          }
        >
          <p>
            {t("inviteDesc", "Casa {n} · {nb}. O convite vale por {time}.")
              .replace("{n}", String(incoming.house).padStart(2, "0"))
              .replace("{nb}", incoming.neighborhoodName)
              .replace("{time}", left(incoming.expiresIn))}
          </p>
        </EvoDialog>
      )}

      <ServerNotices say={say} />
      {inviteOpen && (
        <InvitePanel
          onClose={() => setInviteOpen(false)}
          onSent={(v) => {
            setVisits(v)
            setInviteOpen(false)
          }}
        />
      )}

      {notice && !busy && (
        <div className="pointer-events-none fixed inset-x-0 z-[80] flex justify-center px-4" style={{ top: "max(12px, env(safe-area-inset-top))" }}>
          <EvoToast>{notice}</EvoToast>
        </div>
      )}

      {/* Transição: por cima do ambiente atual, que só sai quando o próximo chega */}
      {busy && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-6" style={{ background: "rgba(8,10,14,0.86)" }}>
          <EvoToast tone="magenta" icon={<Loader2 className="h-4 w-4 animate-spin" />}>
            {busy}
          </EvoToast>
        </div>
      )}
    </>
  )
}

function InvitePanel({ onClose, onSent }: { onClose: () => void; onSent: (v: VisitState) => void }) {
  const t = useTranslations("MeuMundo")
  const [list, setList] = useState<{ name: string; available: boolean; reason: string | null }[] | null>(null)
  const [pick, setPick] = useState<string | null>(null)
  const [manual, setManual] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    const token = getToken()
    if (!token) return
    let alive = true
    getInviteCandidates(token).then((r) => {
      if (!alive) return
      if (r.ok) setList(r.data.candidates)
      else {
        setList([])
        setError(r.error)
      }
    })
    return () => {
      alive = false
    }
  }, [])

  const target = pick ?? (manual.trim() || null)
  const send = async () => {
    const token = getToken()
    if (!token || !target || sending) return
    setSending(true)
    setError(null)
    const r = await postInvite(token, target.replace(/^@/, ""))
    setSending(false)
    if (r.ok) onSent(r.data.visit)
    // S8: o convidado está noutro servidor: oferece ir até lá (convidar de lá)
    else if (r.code === "other_server" && r.server && typeof r.server === "object") {
      pushServerNotice({ type: "visit_other_server", payload: { name: target, server: r.server as OtherServer } })
      onClose()
    } else setError(r.status === 0 ? t("levelNetError", "Sem conexão. Tente de novo.") : r.error)
  }

  return (
    <EvoDialog
      fixed
      z="z-[75]"
      labelId="mm-invite"
      eyebrow={t("inviteTitle", "Convidar para sua casa")}
      title={t("invite", "Convidar")}
      onClose={onClose}
      width="max-w-sm"
      footer={
        <EvoButton
          variant="primary"
          className="w-full"
          onClick={() => void send()}
          disabled={!target || sending}
          icon={sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        >
          {target ? t("inviteConfirm", "Convidar @{name}").replace("{name}", target.replace(/^@/, "")) : t("invite", "Convidar")}
        </EvoButton>
      }
    >
      <p style={{ color: EVO.mudo }}>{t("inviteRule", "Uma visita por vez. O convite expira em 5 minutos.")}</p>
      <div className="mt-3 max-h-48 overflow-y-auto rounded-none" style={{ border: `1px solid ${MM.border}`, background: MM.card }}>
        {list === null ? (
          <div className={`${archivo.className} flex items-center gap-2 p-3 text-[14px] font-semibold max-[759px]:p-2.5 max-[759px]:text-[13px]`}>
            <Loader2 className="h-4 w-4 animate-spin" />
            {t("loadingShort", "Carregando…")}
          </div>
        ) : list.length === 0 ? (
          <div className="p-3" style={{ color: EVO.mudo }}>
            {t("inviteNoCandidates", "Ninguém conectado agora. Digite o @ de quem você quer chamar.")}
          </div>
        ) : (
          list.map((c) => (
            <button
              key={c.name}
              type="button"
              disabled={!c.available}
              onClick={() => {
                setPick(c.name)
                setManual("")
              }}
              className="flex w-full items-center justify-between border-b px-3 py-2 text-left disabled:opacity-40 max-[759px]:min-h-9 max-[759px]:py-1.5"
              style={{ borderColor: EVO.linha, background: pick === c.name ? MM.rubySoft : undefined }}
            >
              <span className="font-bold">@{c.name}</span>
              {!c.available && <span className={`${archivo.className} text-[12px] font-semibold max-[759px]:text-[11px]`}>{t("inVisit", "Em visita")}</span>}
            </button>
          ))
        )}
      </div>
      <input
        value={manual}
        onChange={(e) => {
          setManual(e.target.value)
          setPick(null)
        }}
        placeholder={t("invitePlaceholder", "@usuario")}
        aria-label={t("invitePlaceholder", "@usuario")}
        className="mt-2 h-11 w-full rounded-none px-3 text-sm outline-none placeholder:text-[#8d939c] focus-visible:ring-2 focus-visible:ring-[#E5BE70]"
        style={{ background: "rgba(0,0,0,0.35)", color: EVO.branco, border: `1px solid ${MM.border}` }}
      />
      {error && (
        <div className="mt-2 text-xs font-bold" style={{ color: EVO.perigo }}>
          {error}
        </div>
      )}
    </EvoDialog>
  )
}
