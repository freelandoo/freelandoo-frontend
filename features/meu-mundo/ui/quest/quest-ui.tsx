"use client"

// features/meu-mundo/ui/quest/quest-ui.tsx — lore v2 F3: os CAPÍTULOS na tela.
//
// Um capítulo acompanhado por vez: um card pequeno no canto diz O QUE fazer e
// ONDE; tocar abre os passos em carrossel, com a introdução do capítulo na
// variante da classe (Raposa/Vampiro). O botão do passo só pede ao servidor —
// quem decide se o objetivo foi cumprido é o servidor (MeuMundoQuestService). O
// capítulo seguinte abre pelo nível do TREINADOR (a conta): enquanto não chega,
// o card diz o nível que falta. Textos: chapters-text.json (pt de fallback; as
// traduções saem de lá pelo scripts/i18n-meu-mundo-capitulos-merge.js).

import { useDrawerOpen } from "../hud/hud-kit"
import { useGameCovered } from "../hud/game-cover"
import { useCallback, useEffect, useRef, useState } from "react"
import { ChevronLeft, Loader2, Lock } from "lucide-react"
import { getToken } from "@/lib/auth"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { OPEN_ARCHIVE, advanceQuest, getArchive, getQuest, type LoreVideo as LoreVideoData, type QuestState, type QuestView } from "../../data"
import { LoreVideo } from "../archive/lore-video"
import { deliverBuildingMission } from "../../data"
import { bldTx, useBuildings } from "../buildings/use-buildings"
import { arqTx } from "../archive/archive-page"
import { AetherModal, AetherButton } from "../kit/aether-modal"
import { Arc, Card } from "../fridge/shelf"
import { ItemImage, type ItemCategory } from "../kit/item-image"
import { AE, chamfer } from "../kit/aether-tokens"
import { archivo, teko } from "../status/evo-skin"
import { celebrate } from "../rewards/reward-bus"
import { heroVoiceId, speakAll, stopVoice } from "../../engine/audio/voice"
import TEXT from "./chapters-text.json"
import q from "./quest-hud.module.css"
import { currentSoul } from "../../soul"
import { temperSuffix } from "../../banter"
import { uiSound } from "../../engine/audio"
import { SceneImage, StoryScenes } from "../story/story-scenes"
import { sceneSrc, scenesOfStep, unlockedScenes } from "../story/story-art"
import type { BodyId } from "../../types"
import { emotionArt, type Emotion } from "../portraits"
import { GuideCard, type GuideAction } from "../guide/guide-card"
import { claimSpeech, useGuideFood, useGuideLayer, useGuideStatus, useSpeaking } from "../guide/guide-hooks"
import GUIDE_TEXT from "../guide/guide-text.json"
import { guideMemory, parseCheck, questGuide, rememberGuide, speechOf } from "../../guide"
import { setTalkTarget } from "../../npc-marks"
import { noteTrainer } from "../guide/lessons"
import { setGuide, setGuideHidden } from "../../engine/guide-target"

type T = (k: string, f: string) => string

// cada chave é [pt, en, es] (o merge recusa outro formato)
const PT: Record<string, string[]> = TEXT
/** Texto com o pt do JSON de fallback (a chave é a mesma do merge). */
const GT: Record<string, string[]> = GUIDE_TEXT
const tx = (t: T, key: string) => t(key, PT[key]?.[0] ?? GT[key]?.[0] ?? key)

/** A emoção do personagem na fala do passo (só as 6: fome = triste). */
function moodOf(check: string | undefined): Emotion {
  const [type] = parseCheck(check)
  if (type === "ate" || type === "buy") return "sad"
  if (type === "sleep") return "tired"
  if (type === "tutorialFight" || type === "fightWin" || type === "nightKill") return "angry"
  return "happy"
}
const stepTxt = (t: T, chapter: string, step: string, part: "what" | "where") => tx(t, `qs_${chapter}_${step}_${part}`)

// 07/12 (Alex): a missão é uma GAVETA com setinha. Fechada = só a setinha; a escolha fica no
// aparelho. Sem escolha ainda: aberta na tela larga (PC), fechada no celular.
const DRAWER_KEY = "freelandoo:mm-quest-drawer"
function readDrawer(): boolean {
  try {
    const v = localStorage.getItem(DRAWER_KEY)
    if (v === "1" || v === "0") return v === "1"
  } catch {}
  return window.innerWidth >= 900
}

/**
 * Lore v2 C1: o que a história conta quando um passo é entregue (o "fecho": sonho,
 * memória, o que se vê) e, no último passo, o gancho do capítulo. Chaves de
 * historia/v2/07-falas-e-arquivo.md: a da classe (`_raposa`/`_vampiro`) vem antes
 * da comum quando as duas existem; passo sem fecho não mostra nada.
 */
/** 08/12: capítulos cuja abertura já foi lida em voz nesta visita (não repetir a cada vez que abre). */
const SAID_INTRO = new Set<string>()

export function storyBeat(chapter: string, step: string, clan: "raposa" | "vampiro" | null, chapterDone: boolean, has: (k: string) => boolean = (k) => !!PT[k]) {
  const c = clan === "vampiro" ? "vampiro" : "raposa"
  const pick = (base: string) => [`${base}_${c}`, base].filter(has)
  const lines = pick(`qs_${chapter}_${step}_done`)
  const hook = chapterDone ? (pick(`qc_${chapter}_hook`)[0] ?? null) : null
  // C6: o último capítulo fecha a temporada (`qc_cap10_season`, depois do gancho)
  const season = chapterDone ? (pick(`qc_${chapter}_season`)[0] ?? null) : null
  return lines.length || hook ? { chapter, lines, hook, season } : null
}
type Beat = NonNullable<ReturnType<typeof storyBeat>>

/** Desenho de cada passo pelo tipo do objetivo (sem arte própria do passo). */
function artOf(check: string | undefined): ItemCategory {
  const type = String(check || "").split(":")[0]
  if (type === "ate" || type === "buy") return "food"
  if (type === "practice" || type === "stat") return "energy"
  if (type === "weapon" || type === "tutorialFight" || type === "fightWin" || type === "nightKill" || type === "hallChallenge") return "weapon"
  if (type === "armory") return "armor"
  if (type === "material" || type === "forge") return "material"
  if (type === "minigame" || type === "game" || type === "games") return "vehicle"
  if (type === "sleep" || type === "visit") return "house"
  return "quest"
}

/** O card pequeno do canto + o modal dos passos. */
export function QuestTracker({
  hidden,
  refreshKey,
  onTutorialFight,
  onOpenGear,
  body,
  where,
  onGoHome,
}: {
  /** Quem joga: o rosto que fala no card do guia. */
  body: BodyId
  hidden?: boolean
  /** Muda quando algo pode ter cumprido o passo (fechou painel, chegou recibo). */
  refreshKey: number
  onTutorialFight: () => void
  onOpenGear: (tab: "bag" | "armory") => void
  /** Cena aberta (o passo "comer" com comida comprada leva do centro ao bairro). */
  where: "centro" | "bairro" | "casa"
  onGoHome: () => void
}) {
  const drawerOpen = useDrawerOpen()
  const covered = useGameCovered()
  const t = useTranslations("MeuMundo") as T
  const [state, setState] = useState<QuestState | null>(null)
  const [open, setOpen] = useState(false)
  const [drawer, setDrawer] = useState(readDrawer)
  const toggleDrawer = useCallback(() => {
    const next = !drawer
    setDrawer(next)
    try {
      localStorage.setItem(DRAWER_KEY, next ? "1" : "0")
    } catch {}
    uiSound(next ? "drawerOpen" : "drawerClose", 0.5)
  }, [drawer])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  // C1: o fecho do passo que acabou de ser entregue (+ o gancho, se fechou o capítulo)
  const [beat, setBeat] = useState<(Beat & { n: number; step: string }) | null>(null)
  // o botão de entregar fica embaixo do modal: o fecho aparece em cima, então rola até ele
  const beatRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (beat) beatRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [beat])
  // F5: o vídeo do capítulo (undefined = fechado; null = ainda não enviado)
  const [video, setVideo] = useState<LoreVideoData | null | undefined>(undefined)
  // F6: a missão curta de cada prédio que abriu (entregue aqui; o servidor confere)
  const [bld, reloadBld] = useBuildings()
  useEffect(() => {
    reloadBld()
  }, [reloadBld, refreshKey])
  const bldMissions = (bld?.missions ?? []).filter((m) => m.state === "current")
  const [bldBusy, setBldBusy] = useState<string | null>(null)
  const deliverBld = useCallback(
    async (id: string) => {
      const tk = getToken()
      if (!tk || bldBusy) return
      setBldBusy(id)
      setMsg(null)
      const r = await deliverBuildingMission(tk, id)
      setBldBusy(null)
      if (!r.ok) return setMsg(r.code === "pending" ? bldTx(t, "bldPending") : r.error)
      reloadBld()
      if (r.data.receipt && !r.data.replay) celebrate(r.data.receipt)
    },
    [bldBusy, reloadBld, t],
  )

  const load = useCallback(async () => {
    const tk = getToken()
    if (!tk) return
    const r = await getQuest(tk)
    if (r.ok) setState(r.data)
  }, [])
  useEffect(() => {
    void load()
  }, [load, refreshKey])

  const deliver = useCallback(async () => {
    const tk = getToken()
    if (!tk || busy) return
    setBusy(true)
    setMsg(null)
    const before = state?.quest ?? null
    const r = await advanceQuest(tk, "ack")
    setBusy(false)
    if (!r.ok) {
      uiSound("error", 0.7)
      return setMsg(r.code === "pending" ? t("questPending", "Ainda falta cumprir o objetivo.") : r.error)
    }
    setState(r.data)
    if (r.data.receipt) celebrate(r.data.receipt)
    // o fecho só aparece quando o servidor de fato avançou (recibo novo ou passo mudou)
    const after = r.data.quest
    if (before?.current) {
      const moved = !after || after.id !== before.id || after.step !== before.step || after.done
      const chapterDone = !after || after.id !== before.id || !!after.done
      // som do passo cumprido (áudio P1: `ui-missao-passo` estava no manifesto sem ninguém chamar)
      if (moved) uiSound("questStep")
      const b = moved ? storyBeat(before.id, before.current.key, r.data.clan, chapterDone) : null
      setBeat(b ? { ...b, n: before.chapter, step: before.current.key } : null)
    }
  }, [busy, state, t])

  const visitArmory = useCallback(async () => {
    const tk = getToken()
    if (tk) {
      const r = await advanceQuest(tk, "visit_armory")
      if (r.ok) setState(r.data)
    }
    setOpen(false)
    onOpenGear("armory")
  }, [onOpenGear])

  const quest = state?.quest ?? null
  const cur = quest?.current ?? null
  // o comentário do personagem sobre o capítulo, pela personalidade (sem personalidade, não aparece)
  const temper = currentSoul()?.temper
  const heroId = quest && temper ? `qh_${quest.id}_${temperSuffix(temper)}` : ""
  const heroKey = PT[heroId] ? heroId : null
  // 08/12: ao abrir, a narradora lê o trecho da história (ou, sem trecho, a abertura do capítulo — uma vez por
  // capítulo nesta visita) e o personagem comenta na voz dele; fechar cala
  const clanSuffix = state?.clan === "vampiro" ? "vampiro" : "raposa"
  const sayList = !open || !quest ? "" : beat ? [...beat.lines, beat.hook, beat.season].filter(Boolean).join("|") : SAID_INTRO.has(quest.id) ? "" : [`qc_${quest.id}_intro_${clanSuffix}`, heroKey ?? ""].filter(Boolean).join("|")
  useEffect(() => {
    if (!sayList) return
    const keys = sayList.split("|")
    if (keys[0].includes("_intro_")) SAID_INTRO.add(keys[0].split("_intro_")[0].slice(3))
    void speakAll(keys.map((k) => (k.startsWith("qh_") ? heroVoiceId(k, temper) : k)))
    return () => stopVoice()
  }, [sayList, temper])
  // passo em foco no carrossel (abre no passo de agora)
  const [sel, setSel] = useState(0)
  const [openedAt, setOpenedAt] = useState(false)
  if (open !== openedAt) {
    setOpenedAt(open)
    if (open && quest) setSel(Math.min(quest.step, quest.total - 1))
  }

  // ═══ o GUIA (01/12, pedido do Alex): a seta aponta o lugar do passo e o personagem conta ═══
  const gs = useGuideStatus()
  const { layer, hidden: arrowHidden } = useGuideLayer()
  const speaking = useSpeaking()
  const [talk, setTalk] = useState(false)
  // 01/12 (Alex): comer = comprar no mercado e depois comer na geladeira de casa; com comida
  // comprada o passo muda de fala (ele conta de novo) e a seta passa a levar para casa
  const food = useGuideFood()
  const eatHome = !!cur && parseCheck(cur.check)[0] === "ate" && food > 0
  const stepId = quest && cur ? `${quest.id}:${cur.key}${eatHome ? ":casa" : ""}` : null
  const spec = cur && !cur.ready && !quest?.locked ? questGuide(cur.check, food) : null
  const specKey = JSON.stringify(spec)
  // 02/12: o "!" amarelo em cima do NPC com quem o passo manda falar (npc-marks.ts)
  const talkWith = cur && !cur.ready && !quest?.locked && parseCheck(cur.check)[0] === "talk" ? parseCheck(cur.check)[1] : null
  useEffect(() => {
    setTalkTarget(talkWith)
  }, [talkWith])
  useEffect(() => () => setTalkTarget(null), [])
  // 02/12: subiu o nível do treinador → as lições do que abriu (lessons.ts)
  const trainerLv = state?.trainer
  useEffect(() => {
    noteTrainer(trainerLv)
  }, [trainerLv])
  useEffect(() => {
    setGuide("quest", spec)
    // o destino só muda quando o passo muda (specKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [specKey])
  useEffect(() => {
    setGuideHidden(!!guideMemory().hidden)
    return () => setGuide("quest", null)
  }, [])
  const canTalk = !hidden && !drawerOpen && !covered && !open
  const closeTalk = useCallback(() => {
    setTalk(false)
    claimSpeech(null, "quest")
  }, [])
  const openTalk = useCallback(() => {
    if (claimSpeech("quest")) setTalk(true)
  }, [])
  // passo novo: o personagem conta sozinho (uma vez por passo; depois do tour do mundo)
  useEffect(() => {
    if (!stepId || !canTalk || talk || speaking) return
    const mem = guideMemory()
    if (mem.said === stepId || !mem.world) return
    const id = window.setTimeout(() => {
      if (!claimSpeech("quest")) return
      rememberGuide({ said: stepId })
      setTalk(true)
    }, 900)
    return () => window.clearTimeout(id)
  }, [stepId, canTalk, talk, speaking])
  // 01/12 (Alex): o card que fala fica embaixo e os botões do jogo sobem acima dele
  const talkRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const el = talkRef.current
    const root = document.documentElement
    if (!talk || !el) return
    const put = () => root.style.setProperty("--mm-guide-lift", `${Math.ceil(el.getBoundingClientRect().height) + 10}px`)
    put()
    const ro = new ResizeObserver(put)
    ro.observe(el)
    return () => {
      ro.disconnect()
      root.style.removeProperty("--mm-guide-lift")
    }
  }, [talk])
  // a tela cobriu (luta, painel, gaveta): o card sai e solta a vez de falar
  useEffect(() => {
    if (!canTalk && talk) closeTalk()
  }, [canTalk, talk, closeTalk])
  // entregou pelo card e a história tem um fecho: abre o capítulo para mostrar
  useEffect(() => {
    if (!beat || !talk) return
    closeTalk()
    setOpen(true)
  }, [beat, talk, closeTalk])

  /** Botões do passo de agora (o servidor confere; aqui só pede). */
  const actions = () => {
    if (!cur) return null
    const type = cur.check.split(":")[0]
    return (
      <div className="grid gap-1.5">
        {type === "tutorialFight" && (
          <AetherButton
            tone={cur.ready ? "secondary" : "primary"}
            onClick={() => {
              setOpen(false)
              onTutorialFight()
            }}
          >
            {t("questFight", "Lutar no treino")}
          </AetherButton>
        )}
        {type === "armory" && !cur.ready && <AetherButton onClick={() => void visitArmory()}>{t("questOpenArmory", "Abrir o Armeiro")}</AetherButton>}
        {type === "archive" && !cur.ready && (
          <AetherButton
            onClick={() => {
              setOpen(false)
              window.dispatchEvent(new CustomEvent(OPEN_ARCHIVE))
            }}
          >
            {arqTx(t, "arqOpen")}
          </AetherButton>
        )}
        {(type === "weapon" || type === "material") && !cur.ready && (
          <AetherButton
            onClick={() => {
              setOpen(false)
              onOpenGear("bag")
            }}
          >
            {t("questOpenBag", "Abrir a mochila")}
          </AetherButton>
        )}
        {cur.waiting ? (
          <p className={`${archivo.className} text-center text-[11.5px] font-semibold`} style={{ color: AE.muted }}>
            {tx(t, "questWaiting")}
          </p>
        ) : (
          <AetherButton tone={cur.ready ? "primary" : "secondary"} busy={busy} onClick={() => void deliver()}>
            {type === "ack" || type === "minigame" ? t("questUnderstood", "Entendi") : t("questDeliver", "Entregar")}
          </AetherButton>
        )}
      </div>
    )
  }

  if (!quest || quest.done) return null
  // o número do capítulo fica no cabeçalho do modal; na HUD, só o nome
  const missionName = tx(t, `qc_${quest.id}_title`)
  const lockedLine = quest.locked ? tx(t, "questLockedLevel").replace("{n}", String(quest.locked.level)) : null
  const progress = cur && cur.need > 1 ? ` · ${tx(t, "questProgress").replace("{have}", String(cur.have)).replace("{need}", String(cur.need))}` : ""
  /** A linha miúda do guia: pronto / chegamos / distância / onde. */
  const guideLine = (): { text: string; tone?: "ready" | "near" } | null => {
    if (!cur) return quest.locked ? { text: tx(t, "questTrainerNow").replace("{n}", String(state?.trainer ?? 1)) } : null
    if (cur.ready) return { text: t("questReady", "Pronto para entregar"), tone: "ready" }
    const where = stepTxt(t, quest.id, cur.key, "where")
    if (spec && layer === "quest" && !arrowHidden && gs.d != null) {
      if (gs.arrived) return { text: tx(t, "gdArrived"), tone: "near" }
      return { text: tx(t, gs.via === "exit" ? "gdViaExit" : "gdDistance").replace("{where}", where).replace("{d}", String(gs.d)) + progress }
    }
    return { text: `${where}${progress}` }
  }
  /** Os botões do card que fala (os mesmos do modal, no jeito do guia). */
  const talkActions = (): GuideAction[] => {
    if (!cur) return []
    const type = cur.check.split(":")[0]
    const out: GuideAction[] = []
    const then = (fn: () => void) => () => {
      closeTalk()
      fn()
    }
    if (type === "tutorialFight") out.push({ label: t("questFight", "Lutar no treino"), primary: !cur.ready, run: then(onTutorialFight) })
    if (type === "armory" && !cur.ready) out.push({ label: t("questOpenArmory", "Abrir o Armeiro"), run: then(() => void visitArmory()) })
    if (type === "archive" && !cur.ready) out.push({ label: arqTx(t, "arqOpen"), run: then(() => window.dispatchEvent(new CustomEvent(OPEN_ARCHIVE))) })
    if ((type === "weapon" || type === "material") && !cur.ready) out.push({ label: t("questOpenBag", "Abrir a mochila"), run: then(() => onOpenGear("bag")) })
    const ack = type === "ack" || type === "minigame"
    if (!cur.waiting && (cur.ready || ack)) out.push({ label: ack ? t("questUnderstood", "Entendi") : t("questDeliver", "Entregar"), primary: true, busy, run: () => void deliver() })
    // 07/12: "esconder a seta" e "história" moram na gaveta da missão (o card fica pequeno)
    if (eatHome && where === "centro") out.push({ label: tx(t, "gdGoBairro"), primary: true, run: then(onGoHome) })
    if (spec && !cur.ready) out.push({ label: tx(t, "gdLetsGo"), primary: !out.some((a) => a.primary), run: closeTalk })
    return out
  }
  const sub = guideLine()
  return (
    <>
      {!hidden && !drawerOpen && !covered && (
        // 07/12 (Alex): a missão é uma GAVETA de fundo transparente (só texto com sombra por cima
        // do jogo); a setinha abre e fecha. Tocar no objetivo chama o guia (ou a história).
        <div data-tour="mission" data-open={drawer ? "" : undefined} data-ready={cur?.ready ? "" : undefined} className={q.drawer} onPointerDown={(e) => e.stopPropagation()}>
          {drawer && (
            <div className={q.drawerBody}>
              <button type="button" className={q.drawerGoal} onClick={() => (cur ? openTalk() : setOpen(true))} aria-label={t("questOpen", "Abrir a missão")}>
                <span className={q.name}>{`${missionName}${cur ? ` · ${quest.step + 1}/${quest.total}` : ""}${bldMissions.length ? ` · +${bldMissions.length}` : ""}`}</span>
                <span className={q.goal}>
                  {cur ? <i className={q.mark} aria-hidden /> : <Lock className={q.lock} aria-hidden />}
                  {cur ? stepTxt(t, quest.id, cur.key, "what") : (lockedLine ?? "")}
                </span>
                {sub && (
                  <span className={q.where} data-tone={sub.tone}>
                    {sub.text}
                  </span>
                )}
              </button>
              <span className={q.drawerLinks}>
                <button type="button" onClick={() => setOpen(true)}>
                  {tx(t, "gdStory")}
                </button>
                {spec && (
                  <button
                    type="button"
                    onClick={() => {
                      setGuideHidden(!arrowHidden)
                      rememberGuide({ hidden: !arrowHidden })
                    }}
                  >
                    {arrowHidden ? tx(t, "gdArrowOn") : tx(t, "gdArrowOff")}
                  </button>
                )}
              </span>
            </div>
          )}
          <button
            type="button"
            data-mm-drawer-tab
            className={q.drawerTab}
            aria-expanded={drawer}
            aria-label={drawer ? tx(t, "gdDrawerClose") : t("questOpen", "Abrir a missão")}
            onClick={toggleDrawer}
          >
            <ChevronLeft strokeWidth={3} aria-hidden />
          </button>
        </div>
      )}
      {talk && cur && (
        <div
          ref={talkRef}
          data-mm-guide-talk
          className="pointer-events-none fixed inset-x-0 z-[74] flex justify-center px-2"
          style={{ bottom: "max(12px, env(safe-area-inset-bottom))" }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {/* 07/12 (Alex): UM objetivo por vez (o de agora), card pequeno; cumpriu, o próximo aparece sozinho */}
          <GuideCard
            slim
            art={emotionArt(body, moodOf(cur.check))}
            eyebrow={`${tx(t, "gdObjective")} ${quest.step + 1}/${quest.total}`}
            text={tx(t, speechOf(cur.check, !!spec, food)).replace("{where}", stepTxt(t, quest.id, cur.key, "where"))}
            voice={heroVoiceId(speechOf(cur.check, !!spec, food), temper)}
            sub={sub}
            list={[{ key: cur.key, label: stepTxt(t, quest.id, cur.key, "what"), state: "now" }]}
            actions={talkActions()}
            onClose={closeTalk}
            closeLabel={t("close", "Fechar")}
          >
            {msg && (
              <p role="status" className="mt-1 text-[12px] font-semibold" style={{ color: "#ffe2a0" }}>
                {msg}
              </p>
            )}
          </GuideCard>
        </div>
      )}
      {open && (
        <AetherModal eyebrow={tx(t, "questChapterN").replace("{n}", String(quest.chapter))} title={tx(t, `qc_${quest.id}_title`)} onClose={() => { setOpen(false); setVideo(undefined); setBeat(null) }} width={560}>
          {!state ? (
            <Loader2 className="mx-auto h-6 w-6 animate-spin" />
          ) : (
            <>
              {/* C1: o que a história conta na entrega do passo (e o gancho no fim do capítulo) */}
              {beat && (
                <div ref={beatRef} role="status" aria-live="polite" className={`${archivo.className} mb-3 grid gap-1.5 p-3`} style={{ background: AE.well, boxShadow: `inset 0 0 0 1px ${AE.brassLine}`, clipPath: chamfer(AE.cut.chip) }}>
                  {/* 18/11: a ilustração da cena do passo entregue */}
                  {scenesOfStep(beat.chapter, beat.step, state.clan)[0] && (
                    <div className="-mx-1 -mt-1 mb-1 overflow-hidden" style={{ clipPath: chamfer(AE.cut.chip) }}>
                      <SceneImage id={scenesOfStep(beat.chapter, beat.step, state.clan)[0].id} alt={tx(t, `qc_${beat.chapter}_title`)} />
                    </div>
                  )}
                  {beat.lines.map((k) => (
                    <p key={k} className="text-[14px] italic leading-snug" style={{ color: AE.text }}>
                      {tx(t, k)}
                    </p>
                  ))}
                  {beat.hook && (
                    <p className="text-[13px] font-semibold leading-snug" style={{ color: AE.goldSoft }}>
                      <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: AE.dim }}>
                        {tx(t, "questChapterEnd").replace("{n}", String(beat.n))}
                      </span>
                      {tx(t, beat.hook)}
                    </p>
                  )}
                  {beat.season && (
                    <p className="mt-1 text-[13px] font-bold leading-snug" style={{ color: AE.text }}>
                      {tx(t, beat.season)}
                    </p>
                  )}
                </div>
              )}
              <p className={`${archivo.className} mb-2 text-[12px] leading-snug`} style={{ color: AE.muted }}>
                {tx(t, `qc_${quest.id}_intro_${state.clan === "vampiro" ? "vampiro" : "raposa"}`)}
              </p>
              {/* o que o personagem acha do capítulo, pela personalidade dele */}
              {heroKey && (
                <p className={`${archivo.className} mb-2 border-l-2 pl-2 text-[13px] leading-snug`} style={{ color: AE.goldSoft, borderColor: AE.brassLine }}>
                  <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: AE.dim }}>
                    {tx(t, "questHeroSays")}
                  </span>
                  {tx(t, heroKey)}
                </p>
              )}
              {/* 18/11: as ilustrações da história (cenas dos passos já entregues) */}
              <StoryScenes
                key={quest.id}
                scenes={unlockedScenes(quest.id, (k) => quest.steps.some((st) => st.key === k && st.state === "done"), state.clan)}
                title={tx(t, `qc_${quest.id}_title`)}
                tx={(k) => tx(t, k)}
              />
              {/* F5: o vídeo do capítulo (o Alex sobe pelo admin; sem ele, imagem + texto) */}
              {video === undefined ? (
                <button
                  type="button"
                  className={`${archivo.className} mb-2 min-h-11 text-[12px] font-bold uppercase tracking-wide underline-offset-4 hover:underline`}
                  style={{ color: AE.goldSoft }}
                  onClick={() => {
                    const tk = getToken()
                    if (!tk) return
                    setVideo(null)
                    void getArchive(tk).then((r) => r.ok && setVideo(r.data.videos.chapter[quest.id] ?? null))
                  }}
                >
                  ▶ {arqTx(t, "arqChapterVideo")}
                </button>
              ) : (
                <div className="mb-2">
                  <LoreVideo data={video} title={tx(t, `qc_${quest.id}_title`)} t={t} soon={arqTx(t, "arqVideoSoon")} />
                </div>
              )}
              {lockedLine && (
                <p className={`${archivo.className} mb-2 text-[12px] font-semibold`} style={{ color: AE.goldSoft }}>
                  {lockedLine} · {tx(t, "questTrainerNow").replace("{n}", String(state.trainer))}
                </p>
              )}
              <QuestShelf quest={quest} clan={state.clan} sel={Math.min(sel, quest.steps.length - 1)} onSel={setSel} t={t} actions={actions} />
              {/* F6: prédios que abriram com o nível do treinador — uma missão curta cada */}
              {bldMissions.length > 0 && (
                <section className="mt-3 grid gap-2">
                  <p className={`${teko.className} text-[16px] font-semibold uppercase leading-none tracking-wide`} style={{ color: AE.goldSoft }}>
                    {bldTx(t, "bldMissions")}
                  </p>
                  {bldMissions.map((m) => (
                    <div key={m.id} className={`${archivo.className} flex items-center gap-3 p-2.5`} style={{ background: AE.steel, boxShadow: `inset 0 0 0 1px ${m.ready ? AE.gold : AE.brassLine}`, clipPath: chamfer(AE.cut.chip) }}>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-bold leading-tight" style={{ color: AE.text }}>
                          {bldTx(t, `bm_${m.id}_title`)}
                        </span>
                        <span className="block text-[11px] leading-snug" style={{ color: AE.muted }}>
                          {bldTx(t, `bm_${m.id}_what`)}
                        </span>
                      </span>
                      {m.check === "tutorialFight" && !m.ready && (
                        <AetherButton
                          onClick={() => {
                            setOpen(false)
                            onTutorialFight()
                          }}
                        >
                          {bldTx(t, "bldTrainFight")}
                        </AetherButton>
                      )}
                      <AetherButton disabled={!m.ready} busy={bldBusy === m.id} onClick={() => void deliverBld(m.id)}>
                        {bldTx(t, "bldDeliver")}
                      </AetherButton>
                    </div>
                  ))}
                </section>
              )}
            </>
          )}
          {msg && (
            <p role="status" className="mt-2 text-center text-[12px] font-semibold" style={{ color: AE.goldSoft }}>
              {msg}
            </p>
          )}
        </AetherModal>
      )}
    </>
  )
}

// ═══ os passos em cards (mm3d-60g, pedido do Alex: "como os de comida no STATUS") ═══
// Thumbnail GRANDE (66% do card) com slot de imagem: a arte de cada passo é
// /meu-mundo/missoes/<capítulo>_<passo>.webp. Sem o arquivo, aparece o desenho
// do tipo do objetivo — a composição não muda.
const CARD_W = 150
const CARD_H = 228
const IMG_K = 0.66
const thumbOf = (chapter: string, key: string) => `/meu-mundo/missoes/${chapter}_${key}.webp`

function QuestShelf({ quest, clan, sel, onSel, t, actions }: { quest: QuestView; clan: "raposa" | "vampiro" | null; sel: number; onSel: (i: number) => void; t: T; actions: () => React.ReactNode }) {
  const s = quest.steps[sel]
  const stateText = (st: string) => (st === "done" ? t("questDone", "Feito") : st === "current" ? t("questNow", "Agora") : t("questLocked", "Depois"))
  const stateColor = (st: string) => (st === "done" ? AE.good : st === "current" ? AE.gold : AE.dim)
  const checkOf = (i: number) => (quest.current && quest.current.index === i ? quest.current.check : undefined)
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <span className={`${teko.className} text-[16px] font-semibold uppercase leading-none tracking-wide`} style={{ color: AE.goldSoft }}>
          {t("questSteps", "Passos")}
        </span>
        <span className={`${archivo.className} text-[11px]`} style={{ color: AE.muted }}>
          {t("questStepN", "Passo {i} de {n}").replace("{i}", String(sel + 1)).replace("{n}", String(quest.total))}
        </span>
      </div>
      <Arc
        count={quest.steps.length}
        sel={sel}
        onSel={onSel}
        onPick={onSel}
        cardW={CARD_W}
        cardH={CARD_H}
        spacing={126}
        compact
        t={t}
        render={(i, active) => {
          const st = quest.steps[i]
          const locked = st.state === "locked"
          // 18/11: passo entregue mostra a cena da história dele (16:9, recortada no card)
          const scene = st.state === "done" ? scenesOfStep(quest.id, st.key, clan)[0] : undefined
          return (
            <Card
              active={active}
              empty={locked}
              art={
                <ItemImage
                  src={locked ? null : scene ? sceneSrc(scene.id, true) : thumbOf(quest.id, st.key)}
                  fit={scene ? "cover" : undefined}
                  category={artOf(checkOf(i))}
                  rarity={st.state === "done" ? "uncommon" : st.state === "current" ? "legendary" : "common"}
                  alt={locked ? t("questHidden", "???") : stepTxt(t, quest.id, st.key, "what")}
                  ratio={CARD_W / Math.round(CARD_H * IMG_K)}
                />
              }
              imgK={IMG_K}
              badge={st.state === "done" ? "✓" : `+${st.xp} XP`}
              w={CARD_W}
              h={CARD_H}
              compact
            >
              <div className={`${archivo.className} text-[9px] font-bold uppercase tracking-[0.14em]`} style={{ color: stateColor(st.state) }}>
                {i + 1}/{quest.total} · {stateText(st.state)}
              </div>
              <div className={`${teko.className} line-clamp-2 text-[15px] font-semibold uppercase leading-[0.95]`} style={{ color: AE.text }}>
                {locked ? t("questHidden", "???") : stepTxt(t, quest.id, st.key, "what")}
              </div>
            </Card>
          )
        }}
      />
      {/* o escolhido: onde, XP e os botões (só no passo de agora) */}
      {s && (
        <div className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className={`${archivo.className} min-w-0 text-[13px] font-bold leading-tight`} style={{ color: AE.text }}>
              {s.state === "locked" ? t("questHidden", "???") : stepTxt(t, quest.id, s.key, "what")}
            </span>
            <span className={`${archivo.className} shrink-0 text-[11px] font-semibold`} style={{ color: AE.goldSoft }}>
              ✦ {s.xp} XP
            </span>
          </div>
          {s.state !== "locked" && (
            <p className={`${archivo.className} text-[11px] font-semibold`} style={{ color: AE.aether }}>
              ⌖ {stepTxt(t, quest.id, s.key, "where")}
              {s.state === "current" && quest.current && quest.current.need > 1
                ? ` · ${tx(t, "questProgress").replace("{have}", String(quest.current.have)).replace("{need}", String(quest.current.need))}`
                : ""}
            </p>
          )}
          {s.state === "current" && <div className="mt-1">{actions()}</div>}
        </div>
      )}
    </div>
  )
}
