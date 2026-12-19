"use client"

// features/meu-mundo/ui/mob-encounter.tsx — luta com os monstros da rua (mm3d-57b).
//
// Uma peça só para o centro e o bairro (a mesma sala decide os dois): avisa
// quando um monstro aparece e quem venceu, abre a luta das Lâminas quando a
// sala diz que o monstro ALCANÇOU você ("mcatch") ou quando você aperta
// "Lutar" perto dele, e devolve o resultado. Ocupado (minijogo, interior,
// tela por cima) = a sala ouve "ocupado" e deixa você em paz um tempo.

import dynamic from "next/dynamic"
import { useCallback, useEffect, useRef, useState, type RefObject } from "react"
import { Swords } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import type { GameHandle } from "../engine/game"
import type { LaminasEncounter } from "../laminas/ui/laminas-view"
import type { BodyId, Interactable } from "../types"
import { EvoToast } from "./hud/hud-kit"
import { cowardRefuses, currentSoul } from "../soul"
import { emitBanter } from "../banter"
import { getToken } from "@/lib/auth"
import { onRealtime } from "@/lib/realtime"
import { startFight, type FightTicket, type GodWire } from "../data"
import { godIdOf, type GodId } from "../laminas/sim/fight"
import { GOD_NAME } from "../engine/god-view"
import { featureLockOf } from "../buildings"
import { bldTx, useBuildings } from "./buildings/use-buildings"

const LaminasView = dynamic(() => import("../laminas/ui/laminas-view").then((m) => m.LaminasView), { ssr: false })

type MobKind = LaminasEncounter["kind"]
/** N4: "há luta na tela" para quem só pergunta isso (a luta do deus não tem monstro da sala). */
const GOD_COVER: LaminasEncounter = { mobId: -1, kind: "cavaleiro" }
const KINDS = new Set<string>(["cavaleiro", "wolf", "ciborgue", "garras", "brute", "stone"])
/** 21/11: espera pelo "mcatch" da sala depois que o perseguidor entra no alcance do "Lutar". */
const CATCH_GRACE_MS = 500
/** Perseguição avisada há mais que isto (sem notícia) não abre luta sozinha. */
const CHASE_TTL_MS = 60_000

export function useMobEncounter({ gameRef, busy, body, look, place = "bairro" }: { /** A sala (ui/offstage.ts): a rua pode nem estar montada. */ gameRef: RefObject<Pick<GameHandle, "reportMob" | "engageMob" | "reportGod" | "mobBusy">>; busy: boolean; body: BodyId; look?: string; /** mm3d-60l: o cenário da luta (elementos do bairro ou do centro). */ place?: "bairro" | "centro" }) {
  const t = useTranslations("MeuMundo")
  const [encounter, setEncounter] = useState<LaminasEncounter | null>(null)
  const [news, setNews] = useState<{ text: string; id: number } | null>(null)
  const known = useRef(new Set<number>())
  const reported = useRef(false)
  // Lore v2 N4: a luta contra o deus solto (o ticket já vem do servidor: origem "god")
  const [godFight, setGodFight] = useState<{ ticket: FightTicket; god: GodId } | null>(null)
  const knownGods = useRef(new Set<string>())
  const godOpening = useRef(false)
  const live = useRef({ busy, encounter, god: false })
  // 21/11 (Alex: "a Dama das Garras correu até mim e a luta não abriu"): o monstro que te
  // viu ("mchase") e chegou até você abre a luta mesmo se o "mcatch" da sala não vier
  // (preso num canto com o corpo largo, pacote perdido) — ver `near` abaixo.
  const chasing = useRef<{ id: number; at: number } | null>(null)
  const nearTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastNear = useRef<Interactable | null>(null)
  const nearRef = useRef<(it: Interactable | null) => void>(() => {})

  const mobName = useCallback(
    (k: string) =>
      ({
        stone: t("laminasMobStoneGolem", "Golem de Pedra"),
        cavaleiro: t("laminasMobKnight", "Cavaleiro Dourado"),
        wolf: t("laminasMobWolf", "Lobos de Ferrugem"),
        ciborgue: t("laminasMobGolem", "Ciborgue"),
        garras: t("laminasMobHarpy", "Dama das Garras"),
        brute: t("laminasMobBrute", "Brutamontes"),
      })[k] ?? k,
    [t],
  )
  const alertText = t("mobAlertNight", "Monstros à solta! Se um deles te encarar, ele vem atrás.")
  const winTpl = t("mobWin", "{name} derrotou: {mob}!")
  const caughtTpl = t("mobCaught", "{mob} te alcançou!")
  const chaseTpl = t("mobChase", "{mob} te viu e está vindo!")
  // mm3d-72: o psicopata puxa briga sozinho; o covarde às vezes recusa
  const psychoText = t("mobPsycho", "Ah, vamos dar uma porrada naquele trouxa!")
  const refuseText = t("mobCowardRefuse", "Não vou lutar! Tô com medo! Vamos embora daqui!")
  // N4: o deus solto (nomes próprios não traduzem; o resto sim)
  const godHere = { aurion: t("godHereAurion", "Aurion está solto e caça Vampiros! Ele corre mais que você."), morkhan: t("godHereMorkhan", "Morkhan está solto e caça Raposas! Ele corre mais que você.") }
  const godCaughtTpl = t("godCaught", "{god} te alcançou! Ele tem o dobro da sua força.")
  const godDownTpl = t("godDown", "{name} derrotou {god}! O deus voltou para a estátua.")
  const godFailTpl = t("godFightFail", "A luta com o deus não abriu: {e}")
  const labels = useRef({ mobName, alertText, winTpl, caughtTpl, chaseTpl, psychoText, refuseText, godHere, godCaughtTpl, godDownTpl, godFailTpl })
  useEffect(() => {
    live.current = { busy, encounter, god: !!godFight }
    labels.current = { mobName, alertText, winTpl, caughtTpl, chaseTpl, psychoText, refuseText, godHere, godCaughtTpl, godDownTpl, godFailTpl }
  })

  // 21/11: a sala sabe quando você está ocupado (menu, minijogo, tela por cima, luta do
  // deus): o monstro da rua não persegue quem não pode lutar agora. A cada 20 s de novo
  // enquanto ocupado (a sala pode ter reconectado e esquecido).
  // G1 (18/12): sem arma ainda (lutas abrem no nível 4 do treinador) = ocupado para a sala
  const [bld] = useBuildings()
  const fightLock = featureLockOf("fight", bld)
  const lockedText = bldTx(t, "bldFightLocked")
  const roomBusy = busy || !!godFight || fightLock !== null
  useEffect(() => {
    gameRef.current?.mobBusy(roomBusy)
    if (!roomBusy) return
    const id = setInterval(() => gameRef.current?.mobBusy(true), 20_000)
    return () => clearInterval(id)
  }, [roomBusy, gameRef])

  // N4: a queda do deus chega a todo mundo (socket mm:god)
  useEffect(
    () =>
      onRealtime("mm:god", (p: unknown) => {
        const w = p as GodWire | null
        if (!w || w.e !== "down") return
        const god = godIdOf(w.god)
        if (!god) return
        knownGods.current.delete(god)
        setNews({ text: labels.current.godDownTpl.replace("{name}", w.name || "Alguém").replace("{god}", GOD_NAME[god]), id: Date.now() })
      }),
    [],
  )

  /** N4: o deus alcançou — o servidor confere (solto, caça o seu povo, a sala viu) e abre a luta. */
  const openGod = useCallback(
    async (god: GodId) => {
      const token = getToken()
      if (!token || godOpening.current) return
      godOpening.current = true
      const ask = async (tries: number): Promise<void> => {
        const r = await startFight(token, { origin: "god", god, where: "street" })
        if (r.ok) {
          live.current = { ...live.current, god: true }
          setGodFight({ ticket: r.data.fight, god })
          return
        }
        if (r.code === "where" && tries > 0) {
          await new Promise((ok) => setTimeout(ok, 400))
          return ask(tries - 1)
        }
        setNews({ text: labels.current.godFailTpl.replace("{e}", r.error), id: Date.now() })
        gameRef.current?.reportGod(god, true)
      }
      await ask(2)
      godOpening.current = false
    },
    [gameRef],
  )

  useEffect(() => {
    if (!news) return
    const id = setTimeout(() => setNews(null), 4500)
    return () => clearTimeout(id)
  }, [news])

  const start = useCallback((mobId: number, kind: MobKind) => {
    reported.current = false
    chasing.current = null
    live.current = { ...live.current, encounter: { mobId, kind } }
    setEncounter({ mobId, kind })
  }, [])

  /** Mensagens da sala: "mobs", "mobwin", "mcatch" (as outras passam reto). */
  const onServerMessage = useCallback(
    (type: string, p: unknown) => {
      const L = labels.current
      if (type === "gods") {
        // N4: um deus apareceu nesta sala
        const rows = ((p as { l?: unknown[] } | null)?.l ?? []) as unknown[][]
        const ids = new Set(rows.map((r) => godIdOf(r[0])).filter((g): g is GodId => !!g))
        const fresh = [...ids].find((g) => !knownGods.current.has(g))
        knownGods.current = ids
        if (fresh) setNews({ text: L.godHere[fresh], id: Date.now() })
      } else if (type === "gcatch") {
        const god = godIdOf((p as { god?: unknown } | null)?.god)
        if (!god) return
        if (live.current.busy || live.current.encounter || live.current.god) return gameRef.current?.reportGod(god, true)
        setNews({ text: L.godCaughtTpl.replace("{god}", GOD_NAME[god]), id: Date.now() })
        void openGod(god)
      } else if (type === "mobs") {
        const rows = ((p as { l?: unknown[] } | null)?.l ?? []) as unknown[][]
        const ids = new Set(rows.map((r) => Number(r[0])))
        if (chasing.current && !ids.has(chasing.current.id)) chasing.current = null
        const fresh = [...ids].some((id) => !known.current.has(id))
        known.current = ids
        if (fresh) setNews({ text: L.alertText, id: Date.now() })
      } else if (type === "mobwin") {
        const w = p as { kind?: string; name?: string }
        setNews({ text: L.winTpl.replace("{name}", w.name || "Alguém").replace("{mob}", L.mobName(w.kind || "")), id: Date.now() })
      } else if (type === "mchase") {
        // 21/11: o monstro te viu e vem correndo (alcançou = "mcatch" e a luta abre sozinha)
        const c = p as { id?: number; kind?: string }
        if (live.current.busy || live.current.encounter || live.current.god || !KINDS.has(c?.kind ?? "")) return
        if (Number.isFinite(c.id)) {
          chasing.current = { id: c.id!, at: Date.now() }
          // já estava ao alcance quando ele te viu: confere agora (a tela só chama na troca)
          nearRef.current(lastNear.current)
        }
        setNews({ text: L.chaseTpl.replace("{mob}", L.mobName(c.kind!)), id: Date.now() })
      } else if (type === "mcatch") {
        const c = p as { id?: number; kind?: string; psycho?: boolean }
        if (!Number.isFinite(c?.id) || !KINDS.has(c?.kind ?? "")) return
        chasing.current = null
        if (live.current.busy || live.current.encounter || live.current.god) return gameRef.current?.reportMob(c.id!, false, true)
        if (!c.psycho && cowardRefuses(currentSoul())) {
          // o covarde foge: a sala deixa ele em paz um tempo (como "ocupado")
          setNews({ text: L.refuseText, id: Date.now() })
          return gameRef.current?.reportMob(c.id!, false, true)
        }
        setNews({ text: c.psycho ? L.psychoText : L.caughtTpl.replace("{mob}", L.mobName(c.kind!)), id: Date.now() })
        // a frase do psicopata aparece antes da luta abrir (o aviso some com a luta na tela)
        if (c.psycho) setTimeout(() => !live.current.encounter && start(c.id!, c.kind as MobKind), 1800)
        else start(c.id!, c.kind as MobKind)
      }
    },
    [gameRef, start, openGod],
  )

  /** "Lutar" apertado perto do monstro: ele para e espera o fim da luta. */
  const fight = useCallback(
    (it: Interactable) => {
      if (it.kind !== "monster" || live.current.encounter) return
      if (fightLock !== null) {
        setNews({ text: lockedText.replace("{n}", String(fightLock)), id: Date.now() })
        return
      }
      if (cowardRefuses(currentSoul())) {
        setNews({ text: labels.current.refuseText, id: Date.now() })
        return
      }
      gameRef.current?.engageMob(it.mobId)
      start(it.mobId, it.mobKind)
    },
    [gameRef, start, lockedText, fightLock],
  )

  /**
   * 21/11: o que está ao alcance do "Lutar" (a tela chama a cada troca). O monstro que te
   * persegue chegou até você e a sala não mandou "mcatch" em CATCH_GRACE_MS: a luta abre
   * sozinha pelo mesmo caminho do "Lutar" (a sala o segura parado). Monstro que não te
   * persegue (andando, ou em paz depois de uma derrota) continua só no botão.
   */
  const near = useCallback(
    (it: Interactable | null) => {
      lastNear.current = it
      if (nearTimer.current) clearTimeout(nearTimer.current)
      nearTimer.current = null
      const c = chasing.current
      if (!it || it.kind !== "monster" || !c || it.mobId !== c.id) return
      if (Date.now() - c.at > CHASE_TTL_MS) {
        chasing.current = null
        return
      }
      nearTimer.current = setTimeout(() => {
        nearTimer.current = null
        const L = live.current
        if (L.busy || L.encounter || L.god || chasing.current?.id !== it.mobId) return
        chasing.current = null
        fight(it)
      }, CATCH_GRACE_MS)
    },
    [fight],
  )
  useEffect(() => {
    nearRef.current = near
  }, [near])
  useEffect(
    () => () => {
      if (nearTimer.current) clearTimeout(nearTimer.current)
    },
    [],
  )

  const label = useCallback((it: Interactable) => (it.kind === "monster" ? `${t("mobFight", "Lutar")} · ${mobName(it.mobKind)}` : ""), [t, mobName])

  const view = encounter ? (
    <LaminasView
      body={body}
      look={look}
      stage={place}
      encounter={encounter}
      onExit={() => {
        // Saiu no meio: conta como derrota (o monstro volta a andar).
        if (!reported.current) gameRef.current?.reportMob(encounter.mobId, false)
        reported.current = true
        setEncounter(null)
      }}
      onEncounterEnd={(win) => {
        // o personagem comenta a luta do jeito dele (banter.ts)
        emitBanter({ topic: win ? "fight_win" : "fight_lose" })
        reported.current = true
        gameRef.current?.reportMob(encounter.mobId, win)
      }}
    />
  ) : godFight ? (
    <LaminasView
      body={body}
      look={look}
      stage={place}
      opened={{ ticket: godFight.ticket, foe: GOD_NAME[godFight.god], foeBody: godFight.god, foeRig: true }}
      onExit={() => {
        // a vitória já foi do servidor (o deus sumiu para todos); aqui a sala só solta quem saiu
        gameRef.current?.reportGod(godFight.god)
        live.current = { ...live.current, god: false }
        setGodFight(null)
      }}
      onReceipt={(r) => emitBanter({ topic: r.result?.win ? "fight_win" : "fight_lose" })}
    />
  ) : null

  const toast =
    news && !encounter && !godFight ? (
      <div key={news.id} className="pointer-events-none absolute inset-x-0 flex justify-center px-4" style={{ top: "calc(max(12px, env(safe-area-inset-top)) + 48px)" }}>
        <EvoToast icon={<Swords className="h-4 w-4" />}>{news.text}</EvoToast>
      </div>
    ) : null

  return { /* N4: a luta do deus também cobre a rua (o resto só olha se há luta) */ encounter: encounter ?? (godFight ? GOD_COVER : null), onServerMessage, fight, near, label, view, toast }
}
