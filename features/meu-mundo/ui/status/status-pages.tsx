// features/meu-mundo/ui/status/status-pages.tsx — o CONTEÚDO dos seis modais
// do STATUS do hóspede (mm3d-13), na silhueta dos modais do STATUS do EVO
// Brazil: cabeçalho com STATUS, o subtítulo da página, o retrato
// redondo, o nome e a linha de resumo; embaixo, os blocos de cada página.
//
// Nenhum número é calculado aqui: tudo vem de GET /meu-mundo/admin/life
// (meuMundoLife.js no backend). Aqui só se escolhe palavra e cor para o
// número (faixas de leitura: "TENSO", "CANSADO"…).

import { useState, type ReactNode } from "react"
import {
  Activity,
  BedDouble,
  BookOpen,
  Briefcase,
  Clock,
  Dumbbell,
  Heart,
  HeartPulse,
  Hospital,
  Lock,
  Skull,
  Sparkles,
  Square,
  Swords,
  Utensils,
  Zap,
  Users,
  Loader2,
} from "lucide-react"
import type { BodyId, LifeActivity, LifeAilment, LifeCharacter, LifeFull, LifeItem } from "../../types"
import type { ApiResult, GearBag, GearOut, GearSlot } from "../../data"
import { EquipPage } from "./equip-page"
import { SheetStage } from "./sheet-stage"
import { Bar, Chamfer, CountUp, EVO, Plate, Ring, archivo, cinzel, teko, toneFor } from "./evo-skin"
import { MM } from "../hud/tokens"
import { faceForPortrait } from "../portraits"
import { clanBodyName, clanOfBody, isClanBody, type Clan } from "../../classes"
import { speciesName } from "../../characters/names"
import { CHAR_RANK_PCT, rankedStats } from "../../characters/rules"
import { lifeRank } from "../../characters/life-rank"
import { CharRankTag } from "../kit/rank-seal"
import { LifePage } from "./life-page"
import { ailmentWords, collapseWords, exhaustCauseWords, exhaustedQuoteWords, hospitalStayWords } from "./life-voice"
import { heroLevelScale, heroSheet } from "../../laminas/sim/fight"
import { PowerPlate, StatBars, StatCard, useStatRows, type StatRow } from "./stat-bars"
import { SoulLine } from "./soul-panel"
import { temperLabel } from "../../soul"
import { Active, shownEffects, type LoadoutData } from "./loadout-page"
import { CertificateDoc } from "./certificate-doc"
import { ArchivePage } from "../archive/archive-page"

type Tr = (key: string, fallback: string) => string

/** B6: "loadout" = Equipado e efeitos (equipamento, efeitos ativos, origem dos atributos, Poder, personagem). */
/** 09/11: "certificate" = a certidão de nascimento do personagem ativo (a bolinha da certidão). */
/** Lore v2 F5: "archive" = o Arquivo (textos destravados pela história e os vídeos). */
/**
 * Apresentação 03 (D7, 2026-11-11): 4 páginas — Ficha · Alma · Rotina · Registro.
 * As páginas antigas (overview, body, attributes, loadout, market, history, certificate,
 * archive) saem da navegação; o código delas sai numa limpeza à parte.
 */
/** 2026-11-12: + "equip" = Equipamentos (o personagem no palco com as 8 casas; equipar com brilho, número e som). */
/** 2026-11-25 (pedido do Alex): a página Alma sumiu — a fertilidade virou barra da Ficha e o gosta/odeia foi para o cabeçalho. */
/** Status premium S1 (10/12/2026): 5 abas — Visão geral · Vida (nova) · Equipamentos · Rotina · Registro. */
export const PAGES = ["sheet", "life", "equip", "routine", "record"] as const
export type PageId = (typeof PAGES)[number]

export interface PageActions {
  busy: boolean
  activity: (kind: "studying" | "training" | "working" | "idle", hours?: number) => void
  /** Mercado → geladeira (mm3d-28): compra e guarda; comer é na geladeira da casa. */
  buy: (item: string) => void
  /** Está no supermercado (mm3d-37c): fora dele o Mercado só mostra. */
  canBuy: boolean
  newcomer: () => void
  /** Abre os PERSONAGENS (a cápsula). */
  openCharacters: () => void
  /** Adquirir Poléns pelo checkout oficial (mm3d-30). */
  openPolens?: () => void
  /** E6: abre a mochila filtrada por um slot (tocar o slot no Equipado). */
  openBag?: (slot: GearSlot) => void
  /** Página Equipamentos: equipa (item) ou tira (null) e devolve a mochila nova; null = o servidor recusou. */
  equip?: (slot: GearSlot, item: string | null, instance?: string | null) => Promise<GearBag | null>
  /** Ação da oficina na tela Equipamentos (engastar/tirar runa): chave de idempotência por tentativa; devolve a mochila nova. */
  gearOp?: (run: (token: string, key: string) => Promise<ApiResult<GearOut>>, done?: string) => Promise<GearBag | null>
}

/** Nível de aventura e o XP dentro dele (mm3d-60g). */
export interface AdvXp {
  level: number
  into: number
  need: number
  /** F2: o nível do TREINADOR (a conta), ao lado do nível do personagem. */
  trainer?: { level: number; into: number; need: number } | null
}

export interface PageProps {
  /** Nível e XP de aventura (null = ainda carregando). */
  adv?: AdvXp | null
  page: PageId
  life: LifeFull
  name: string
  portrait: string
  /** Apresentação 14: com o corpo, a Ficha mostra o palco 3D no lugar do retrato. */
  body?: BodyId
  compact: boolean
  t: Tr
  act: PageActions
  /** B6: equipamento e personagem (carregados pela tela; null = carregando). */
  loadout?: LoadoutData
}

// ─── leitura das faixas (palavra e cor para cada número) ─────────────────────
const r0 = (v: number) => Math.round(v)
export function hoursText(h: number | null) {
  if (h == null) return ""
  const total = Math.max(0, Math.round(h * 60))
  const hh = Math.floor(total / 60)
  const mm = total % 60
  return hh ? `${hh}h${mm ? String(mm).padStart(2, "0") : ""}` : `${mm}min`
}

function energyTag(v: number, t: Tr) {
  if (v >= 70) return t("stEnergyHigh", "Disposto")
  if (v >= 40) return t("stEnergyOk", "Bem")
  if (v >= 15) return t("stEnergyTired", "Cansado")
  return t("stEnergyExhausted", "Exausto")
}
function stressTag(v: number, t: Tr) {
  if (v < 20) return t("stStressCalm", "Calmo")
  if (v < 40) return t("stStressEasy", "Tranquilo")
  if (v < 60) return t("stStressTense", "Tenso")
  if (v < 80) return t("stStressHigh", "Estressado")
  return t("stStressLimit", "No limite")
}
function moodTag(v: number, t: Tr) {
  if (v >= 70) return t("stMoodHappy", "Feliz")
  if (v >= 40) return t("stMoodOk", "Normal")
  if (v >= 20) return t("stMoodSad", "Triste")
  return t("stMoodDown", "Deprimido")
}
function healthTag(v: number, t: Tr) {
  if (v >= 80) return t("stHealthGreat", "Ótima")
  if (v >= 60) return t("stHealthGood", "Boa")
  if (v >= 35) return t("stHealthWeak", "Fraca")
  return t("stHealthBad", "Grave")
}
function satietyTag(v: number, t: Tr) {
  if (v >= 75) return t("stFull", "Satisfeito")
  if (v >= 40) return t("stFed", "Alimentado")
  if (v >= 15) return t("stHungry", "Com fome")
  return t("stStarving", "Faminto")
}
export function conditionLabel(l: string, t: Tr) {
  return (
    {
      otima: t("condGreat", "Ótima"),
      boa: t("condGood", "Boa"),
      regular: t("condRegular", "Regular"),
      ruim: t("condBad", "Ruim"),
      critica: t("condCritical", "Crítica"),
    } as Record<string, string>
  )[l] ?? l
}
export function activityLabel(k: LifeActivity | string, t: Tr) {
  return (
    {
      idle: t("actIdle", "À toa"),
      lying: t("actLying", "Deitado"),
      sleeping: t("actSleeping", "Dormindo"),
      studying: t("actStudying", "Estudando"),
      training: t("actTraining", "Treinando"),
      working: t("actWorking", "Trabalhando"),
      hospital: t("actHospital", "Na Enfermaria"),
      praying: t("actPraying", "Rezando"),
      jail: t("actJail", "Preso"),
    } as Record<string, string>
  )[k] ?? k
}
const ACT_ICON: Record<string, ReactNode> = {
  idle: <Square className="h-5 w-5" />,
  lying: <BedDouble className="h-5 w-5" />,
  sleeping: <BedDouble className="h-5 w-5" />,
  studying: <BookOpen className="h-5 w-5" />,
  training: <Dumbbell className="h-5 w-5" />,
  working: <Briefcase className="h-5 w-5" />,
  hospital: <Hospital className="h-5 w-5" />,
  praying: <Sparkles className="h-5 w-5" />,
  jail: <Lock className="h-5 w-5" />,
}
function causeLabel(c: string | null, t: Tr, clan: Clan | null = null) {
  if (!c) return ""
  return (
    {
      infarto: t("causeInfarct", "Coração vencido pelo Desgaste"),
      overdose: t("causeOverdose", "Corrosão por tônico demais"),
      exaustao: exhaustCauseWords(clan, t),
      fome: t("causeHunger", "Fome"),
      sono: t("causeSleep", "Dias sem dormir"),
      // D9: diabetes e pressão alta saíram da regra; mortes antigas por elas viram "mal antigo"
      diabetes: t("causeOldIllness", "Um mal antigo"),
      hipertensao: t("causeOldIllness", "Um mal antigo"),
      dieta: t("causeDiet", "Má alimentação"),
      estresse: t("causeStress", "Estresse extremo"),
      complicacoes: t("causeComplications", "Complicações no hospital"),
      velhice: t("causeOldAge", "Velhice"),
    } as Record<string, string>
  )[c] ?? c
}
/**
 * Na tela de morte. 03/12/2026 (Alex): sem funeral nem herança — a Nívea leva o corpo para o freezer
 * com metade dos status (só para a mistura) e chega um hóspede novo. Servidor antigo: o funeral.
 */
function afterlifeLines(c: LifeCharacter, coins: number, t: Tr): { funeral: string; heir: string; button: string } | null {
  const a = c.afterlife
  if (!a) return null
  if (c.age)
    return {
      funeral: t("stNivea", "A Nívea leva o corpo para o freezer do Laboratório: ele perde 50% dos status."),
      heir: t("stNiveaMix", "Lá ele só serve para a mistura. Um novo hóspede chega agora."),
      button: t("stNiveaButton", "Chamar a Nívea e receber novo hóspede"),
    }
  if (a.natural && a.inherit)
    return {
      funeral: t("stFuneralFree", "Morreu de velhice: a Freelandoo pagou o funeral."),
      heir: t("stHeirInherit", "O novo hóspede herda 20%: inteligência {i}, força {s}, velocidade {v}.")
        .replace("{i}", String(Math.round(a.inherit.intelligence)))
        .replace("{s}", String(Math.round(a.inherit.strength)))
        .replace("{v}", String(Math.round(a.inherit.speed))),
      button: t("stNewcomer", "Receber novo hóspede"),
    }
  return {
    // Cobra até o que houver na carteira (nunca negativa): mostra o que vai sair de fato.
    funeral: t("stFuneralPaid", "O funeral custa {n} moedas e é você quem paga.").replace("{n}", String(Math.min(a.funeral.coins, Math.floor(coins)))),
    heir: t("stHeirNone", "Sem herança: o novo hóspede começa do zero."),
    button: t("stNewcomerPay", "Pagar funeral e receber novo hóspede"),
  }
}

const TRAITS = ["discipline", "anxiety", "optimism", "appetite", "resilience", "metabolism"] as const
/** mm3d-72: a personalidade nova (psicopata, covarde…); servidor antigo cai no jeito pelos traços. */
export function characterTemper(c: LifeCharacter, t: Tr) {
  return c.soul ? temperLabel(c.soul.temper, t) : personalityLabel(c.personality, t)
}
/** O traço que mais se afasta do meio vira o "jeito" dele (como o CENTRADO do EVO). */
export function personalityLabel(p: LifeCharacter["personality"], t: Tr) {
  const words: Record<string, [string, string]> = {
    discipline: [t("ptLazy", "Preguiçoso"), t("ptDisciplined", "Disciplinado")],
    anxiety: [t("ptSerene", "Sereno"), t("ptAnxious", "Ansioso")],
    optimism: [t("ptGloomy", "Pessimista"), t("ptOptimist", "Otimista")],
    appetite: [t("ptPicky", "Come pouco"), t("ptGlutton", "Comilão")],
    resilience: [t("ptFragile", "Frágil"), t("ptTough", "Resistente")],
    metabolism: [t("ptSlow", "Metabolismo lento"), t("ptFast", "Acelerado")],
  }
  let best: (typeof TRAITS)[number] = "discipline"
  for (const k of TRAITS) if (Math.abs(p[k] - 0.5) > Math.abs(p[best] - 0.5)) best = k
  if (Math.abs(p[best] - 0.5) < 0.12) return t("ptBalanced", "Equilibrado")
  return words[best][p[best] >= 0.5 ? 1 : 0]
}
function quote(c: LifeCharacter, t: Tr, clan: Clan | null = null) {
  const v = c.vitals
  if (c.status === "dead") return t("qDead", "Ele se foi.")
  if (c.status === "hospital") return t("qHospital", "Ele está na Enfermaria.")
  if (v.satiety <= 10) return t("qHungry", "Ele está com fome.")
  if (v.energy < 15) return exhaustedQuoteWords(clan, t)
  if (v.energy < 30) return t("qTired", "Ele está cansado.")
  if (v.stress >= 80) return t("qStressed", "Ele está muito estressado.")
  if (v.health < 40) return t("qUnwell", "Ele não está bem.")
  if (v.mood >= 70) return t("qHappy", "Ele está feliz.")
  return t("qFine", "Ele está bem.")
}
/**
 * As duas moedas, separadas (mm3d-30): as do jogo e Poléns (a moeda paga da
 * Freelandoo, da carteira oficial). Poléns ainda não lidos não aparecem;
 * indisponível mostra "—" — nunca um zero que não foi confirmado.
 */
export function walletText(life: LifeFull, t: Tr) {
  const coins = t("stCoins", "{n} moedas").replace("{n}", String(life.wallet.coins))
  const p = life.wallet.polens
  if (p === undefined) return coins
  return `${coins} · ${p === null ? t("stPolensOff", "Poléns —") : t("stPolens", "{n} Poléns").replace("{n}", String(p))}`
}

export function itemName(it: LifeItem, t: Tr) {
  return t(`item_${it.id}`, it.name)
}
function eventText(kind: string, data: Record<string, unknown>, t: Tr, items: Map<string, LifeItem>, clan: Clan | null = null) {
  const item = typeof data.item === "string" ? items.get(data.item) : null
  switch (kind) {
    case "fruit_eaten":
      return t("evFruitEaten", "Comeu o {fruit}: a expectativa de vida subiu {p}% para sempre.")
        .replace("{fruit}", t(`gear_fruto_${String(data.fruit)}`, String(data.fruit)))
        .replace("{p}", String(data.pct ?? "").replace(".", ","))
    case "longevity_loss":
      return t("evLongevityLoss", "Os maus-tratos tiraram {d} dia(s) da expectativa de vida (agora {e} dias).")
        .replace("{d}", String(data.days ?? 1))
        .replace("{e}", String(Math.round(Number(data.expected) || 0)))
    case "born":
      return t("evBorn", "Chegou um novo hóspede (geração {n}).").replace("{n}", String(data.generation ?? ""))
    case "meal":
      return t("evMeal", "Refeição das {h} h: {item}.").replace("{h}", String(data.meal)).replace("{item}", item ? itemName(item, t) : "")
    case "meal_missed":
      return t("evMealMissed", "Perdeu a refeição das {h} h.").replace("{h}", String(data.meal))
    case "meal_part":
      return t("evMealPart", "Parte da refeição das {h} h: {item}.").replace("{h}", String(data.meal)).replace("{item}", item ? itemName(item, t) : "")
    case "meal_lost":
      return t("evMealLost", "A refeição das {h} h ficou para trás (a penalidade terminou).").replace("{h}", String(data.meal))
    case "buy":
      return t("evBuy", "Comprou {n}× {item} para a geladeira ({p} moedas).")
        .replace("{n}", String(data.qty ?? 1))
        .replace("{item}", item ? itemName(item, t) : String(data.item ?? ""))
        .replace("{p}", String(data.price ?? ""))
    case "consume":
      return t("evConsume", "Consumiu {item}.").replace("{item}", item ? itemName(item, t) : String(data.item ?? ""))
    case "activity":
      return data.hours
        ? t("evActivityHours", "{act} por {h}.").replace("{act}", activityLabel(String(data.kind), t)).replace("{h}", hoursText(Number(data.hours)))
        : t("evActivity", "{act}.").replace("{act}", activityLabel(String(data.kind), t))
    case "activity_end":
      return t("evActivityEnd", "Terminou: {act}.").replace("{act}", activityLabel(String(data.kind), t))
    case "collapse":
      return collapseWords(clan, t)
    case "routine_meal":
      if (data.from === "fridge") return t("evRoutineFridge", "Rotina: comeu {item} da geladeira.").replace("{item}", item ? itemName(item, t) : String(data.item ?? ""))
      return t("evRoutineMeal", "Rotina: comprou e comeu {item} ({n} moedas).")
        .replace("{item}", item ? itemName(item, t) : String(data.item ?? ""))
        .replace("{n}", String(data.price ?? ""))
    case "routine_pause":
      return (
        data.reason === "energy"
          ? t("evPauseEnergy", "Rotina: sem energia, foi dormir {h} e depois volta a {act}.")
          : data.reason === "stress"
            ? t("evPauseStress", "Rotina: estressado, deitou {h} e depois volta a {act}.")
            : data.reason === "night"
              ? t("evPauseNight", "Rotina: hora de dormir ({h}); amanhã volta a {act}.")
              : t("evPauseCap", "Rotina: já rendeu o máximo de {act} hoje; descansa {h}.")
      )
        .replace("{h}", hoursText(Number(data.hours)))
        .replace("{act}", activityLabel(String(data.during), t).toLowerCase())
    case "hospital_in":
      return data.reason === "boxe" ? t("evHospitalInBoxe", "Saiu da arena de boxe direto para o hospital.") : t("evHospitalIn", "Foi internado no hospital.")
    case "boxe":
      return (
        data.outcome === "win"
          ? t("evBoxeWin", "Venceu uma luta de boxe ({how}).")
          : data.outcome === "loss"
            ? t("evBoxeLoss", "Perdeu uma luta de boxe ({how}).")
            : t("evBoxeDraw", "Empatou uma luta de boxe.")
      )
        .replace(
          "{how}",
          data.method === "ko"
            ? t("evBoxeKo", "nocaute")
            : data.method === "tko"
              ? t("evBoxeTko", "nocaute técnico")
              : data.method === "towel"
                ? t("evBoxeTowel", "toalha")
                : t("evBoxePoints", "pontos"),
        )
        .concat(Number(data.coins) > 0 ? " " + t("evBoxeCoins", "+{n} moedas.").replace("{n}", String(data.coins)) : "")
    case "hospital_out":
      return t("evHospitalOut", "Teve alta do hospital.")
    case "heart_attack":
      return t("evHeartAttack", "O coração cedeu ao Desgaste.")
    case "adult":
      return t("evAdult", "Virou adulto: +20% em inteligência, força e velocidade; saúde 100.")
    // "skin_bought" (antes dos personagens) não aparece: cada personagem tem só a vida dele
    case "death":
      return t("evDeath", "Morreu: {cause}.").replace("{cause}", causeLabel(String(data.cause ?? ""), t, clan))
    // apresentação 03: a linha do tempo mostrava a chave crua ("fight", "wish"…)
    case "fight":
      return data.abandoned ? t("evFightLeft", "Saiu de uma luta no meio.") : data.win ? t("evFightWin", "Venceu uma luta.") : t("evFightLose", "Perdeu uma luta.")
    case "wish":
      return t("evWish", "Pediu uma coisa a você.")
    case "wish_ok":
      return t("evWishOk", "Ganhou o que pediu.")
    case "wish_fail":
      return t("evWishFail", "Ficou sem o que pediu.")
    case "quest":
      return t("evQuest", "Avançou na história.")
    case "minigame":
      return t("evMinigame", "Jogou um minijogo.")
    case "gift":
      return t("evGift", "Recebeu um presente.")
    case "house_bought":
      return t("evHouse", "Mudou de casa.")
    case "fused":
      return t("evFused", "Entrou numa mistura da Criogenia.")
    case "capsule_in":
      return t("evCapsule", "Foi para a cápsula.")
    default:
      return ""
  }
}
function eventIcon(kind: string) {
  if (kind === "meal" || kind === "meal_missed" || kind === "meal_part" || kind === "meal_lost" || kind === "consume" || kind === "routine_meal" || kind === "buy")
    return <Utensils className="h-5 w-5" />
  if (kind === "hospital_in" || kind === "hospital_out") return <Hospital className="h-5 w-5" />
  if (kind === "heart_attack") return <HeartPulse className="h-5 w-5" />
  if (kind === "death") return <Skull className="h-5 w-5" />
  if (kind === "collapse") return <Zap className="h-5 w-5" />
  if (kind === "boxe") return <Swords className="h-5 w-5" />
  if (kind === "fruit_eaten") return <Sparkles className="h-5 w-5" />
  if (kind === "longevity_loss") return <Heart className="h-5 w-5" />
  if (kind === "born") return <Heart className="h-5 w-5" />
  return <Clock className="h-5 w-5" />
}
/** "Dormiu 7h · 3 refeições" — só as partes que existem; nada = "". */
function diaryLine(d: LifeFull["days"][number], t: Tr) {
  const out: string[] = []
  if ((d.hours.sleeping ?? 0) > 0) out.push(t("stDiarySlept", "Dormiu {s}").replace("{s}", hoursText(d.hours.sleeping ?? 0)))
  if (d.mealsEaten > 0) out.push(t("stDiaryMeals", "{m} refeições").replace("{m}", String(d.mealsEaten)))
  if (d.mealsMissed > 0) out.push(t("stDiaryMissed", "perdeu {x}").replace("{x}", String(d.mealsMissed)))
  return out.join(" · ")
}
function timeOf(iso: string, offsetMin: number) {
  const d = new Date(new Date(iso).getTime() + offsetMin * 60000)
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")} ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`
}

// ─── peças comuns ─────────────────────────────────────────────────────────────
const SUBTITLE: Record<PageId, [string, string]> = {
  sheet: ["stPageOverview", "Visão geral"],
  life: ["stPageLife", "Vida"],
  equip: ["stPageEquip", "Equipamentos"],
  routine: ["stPageRoutine2", "Rotina"],
  record: ["stPageRecord", "Registro"],
}
export const pageTitle = (p: PageId, t: Tr) => t(SUBTITLE[p][0], SUBTITLE[p][1])
/** Nome curto da aba no celular (5 abas em ~380 px, letra de 12 px). */
const SHORT: Record<PageId, [string, string]> = {
  sheet: ["stTabShortOverview", "Geral"],
  life: ["stPageLife", "Vida"],
  equip: ["stTabShortEquip", "Equip."],
  routine: ["stPageRoutine2", "Rotina"],
  record: ["stPageRecord", "Registro"],
}
export const pageShortTitle = (p: PageId, t: Tr) => t(SHORT[p][0], SHORT[p][1])

/** Espécie visível do corpo ativo (classe, linha, deus, monstro). */
function speciesOf(body: string | null | undefined, t: Tr) {
  if (!body) return null
  if (isClanBody(body)) return clanBodyName(body, t)
  const base = body.replace(/_jovem$/, "")
  const n = speciesName(base, t)
  // corpo sem nome próprio (o "normal" de antigamente): melhor nada que o código cru
  return n === base ? null : n
}

function Portrait({ src, size, round = false }: { src: string; size: number; round?: boolean }) {
  return (
    <div
      className="relative shrink-0 overflow-hidden"
      style={{
        width: size,
        height: round ? size : size * 1.25,
        borderRadius: round ? "50%" : 0,
        background: "radial-gradient(circle at 50% 40%, #ffe15a 0%, #ffc21a 45%, #ff8a00 100%)",
        boxShadow: round ? "0 0 0 2px #0A0D11, 0 0 0 4px #E8B65B, 0 0 0 5px #5E3B12, 0 0 16px rgba(32,217,233,0.45)" : "inset 0 0 0 1px #8A6430",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- retrato pequeno, local, só no jogo (admin) */}
      <img src={round ? faceForPortrait(src) : src} alt="" decoding="async" className="absolute inset-0 h-full w-full object-cover object-top" draggable={false} />
    </div>
  )
}

/** F2: nível do TREINADOR (a conta) — mesma linha do XP, em ciano (não confunde com o dourado do personagem). */
const TRAINER_COLOR = "#7FD8FF"
function TrainerLine({ tr, t, small = false }: { tr: NonNullable<AdvXp["trainer"]>; t: Tr; small?: boolean }) {
  const p = tr.need > 0 ? Math.min(1, tr.into / tr.need) : 1
  return (
    <div className={`flex items-center ${small ? "gap-1.5" : "gap-2.5"}`}>
      <span className={`${teko.className} shrink-0 font-semibold uppercase leading-none`} style={{ fontSize: small ? 13 : 22, color: TRAINER_COLOR }}>
        {t("hudTrainer", "Treinador {n}").replace("{n}", String(tr.level))}
      </span>
      <div className="min-w-0 flex-1" style={{ maxWidth: small ? 120 : 260 }}>
        <Bar value={p * 100} color={TRAINER_COLOR} height={small ? 4 : 8} />
      </div>
      <span className={`${archivo.className} shrink-0 tabular-nums`} style={{ fontSize: small ? 9.5 : 13, color: EVO.mudo }}>
        {tr.need > 0 ? `${tr.into} / ${tr.need} XP` : "MAX"}
      </span>
    </div>
  )
}

/** Nível no cabeçalho: "NV 30" em Teko + a barrinha de XP (cabe nos 64 px). */
function LevelChip({ adv, t, small = false }: { adv: AdvXp; t: Tr; small?: boolean }) {
  const p = adv.need > 0 ? Math.min(1, adv.into / adv.need) : 1
  return (
    <div className="flex shrink-0 flex-col items-end gap-0.5" title={adv.need > 0 ? `${adv.into} / ${adv.need} XP` : "MAX"}>
      <span className={`${teko.className} font-semibold uppercase leading-none`} style={{ fontSize: small ? 18 : 26, color: "#FFD23F" }}>
        {t("hudLevel", "Nv. {n}").replace("{n}", String(adv.level))}
      </span>
      <div style={{ width: small ? 54 : 110 }}>
        <Bar value={p * 100} color="#FFD23F" height={small ? 3 : 4} />
      </div>
      {!small && (
        <span className={`${archivo.className} tabular-nums leading-none`} style={{ fontSize: 12, color: EVO.mudo }}>
          {adv.need > 0 ? `${adv.into} / ${adv.need} XP` : "MAX"}
        </span>
      )}
    </div>
  )
}

/**
 * Status premium S1: UM cabeçalho de ~64 px (no celular ~44) — retrato redondo, nome, espécie ·
 * geração · temperamento, nível e Poder. O título STATUS saiu: a aba diz onde se está. O treinador
 * e o gosta/odeia moram na Visão geral.
 */
function Header({ life, name, portrait, page, compact, t, adv }: Omit<PageProps, "act">) {
  const c = life.character
  const days = Math.max(1, Math.floor((new Date(life.now).getTime() - new Date(c.bornAt).getTime()) / 86400000) + 1)
  const rank = lifeRank(c)
  const sub = [speciesOf(life.avatar, t), t("stGeneration", "Geração {n}").replace("{n}", String(c.generation)), characterTemper(c, t)].filter(Boolean).join(" · ")
  if (compact) {
    return (
      <div className="flex h-11 shrink-0 items-center gap-2 border-b pb-1" style={{ borderColor: "rgba(232,182,91,0.28)" }}>
        <Portrait src={portrait} size={32} round />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className={`${cinzel.className} truncate text-[16px] font-bold uppercase leading-tight`} style={{ color: EVO.branco }}>
              {name}
            </span>
            {rank && <CharRankTag rank={rank} t={t} size="sm" />}
          </div>
          <div className={`${archivo.className} truncate text-[12px] leading-tight`} style={{ color: EVO.mudo }}>
            {sub}
          </div>
        </div>
        {adv && <LevelChip adv={adv} t={t} small />}
        {/* celular: na Visão geral e em Equipamentos o Poder já está grande no palco (o nome não cabe com os dois) */}
        {c.power != null && page !== "sheet" && page !== "equip" && <PowerPlate power={c.power} t={t} small />}
      </div>
    )
  }
  return (
    <div className="flex h-16 shrink-0 items-center gap-4 border-b pb-2" style={{ borderColor: "rgba(232,182,91,0.28)" }}>
      <Portrait src={portrait} size={44} round />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`${cinzel.className} truncate text-[24px] font-bold uppercase leading-[1.1]`} style={{ color: EVO.branco, textShadow: "0 2px 0 #000" }}>
            {name}
          </span>
          {/* CLASSE do personagem (10/12/2026) ao lado do nome */}
          {rank && <CharRankTag rank={rank} t={t} />}
        </div>
        <div className={`${archivo.className} truncate text-[13px] leading-snug`} style={{ color: EVO.mudo }}>
          <span style={{ color: EVO.douradoClaro }}>{sub}</span> · {t("stDaysLived", "{n} dias de vida").replace("{n}", String(days))} ·{" "}
          {t("stToday", "Hoje: {c}").replace("{c}", conditionLabel(c.today.label, t))} · {walletText(life, t)}
        </div>
      </div>
      {adv && <LevelChip adv={adv} t={t} />}
      {c.power != null && <PowerPlate power={c.power} t={t} small />}
    </div>
  )
}

function GoldButton({ children, onClick, disabled, active }: { children: ReactNode; onClick: () => void; disabled?: boolean; active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${archivo.className} inline-flex min-h-11 items-center justify-center gap-2 px-4 text-[15px] font-semibold leading-none transition-transform duration-[140ms] active:scale-[0.97] disabled:cursor-not-allowed`}
      style={{
        borderRadius: MM.radius.button,
        background: disabled ? MM.card : active ? MM.rubyFill : MM.surface,
        color: disabled ? MM.disabledText : EVO.branco,
        border: `1px solid ${disabled ? MM.border : active ? MM.rubyBorder : MM.goldBorder}`,
      }}
    >
      {children}
    </button>
  )
}

/** A tela de morte (o que sobrou da Visão geral antiga; limpeza 03-b). */
function DeadPage({ life, portrait, compact, t, act }: PageProps) {
  const c = life.character
  const lines = afterlifeLines(c, life.wallet.coins, t)
  const after = lines && { ...lines, free: !!c.afterlife?.natural }
  return (
    <div className={`grid gap-5 ${compact ? "" : "grid-cols-[minmax(0,560px)_1fr]"}`}>
      <div className="flex justify-center">
        <div style={{ filter: "grayscale(1) brightness(0.55)" }}>
          <Portrait src={portrait} size={compact ? 220 : 380} />
        </div>
      </div>
      <Plate title={t("stDeadTitle", "Seu hóspede morreu")}>
        <div className="flex items-start gap-4">
          <Ring color={EVO.perigo} size={56}>
            <Skull className="h-7 w-7" />
          </Ring>
          <div>
            <div className={`${teko.className} text-[40px] font-bold uppercase leading-none`} style={{ color: EVO.branco }}>
              {causeLabel(c.deathCause, t, clanOfBody(life.avatar))}
            </div>
            <p className={`${archivo.className} mt-2 text-[17px]`} style={{ color: EVO.mudo }}>
              {t("stDeadText", "A casa e as moedas continuam suas. Um novo hóspede pode chegar agora.")}
            </p>
            {after && (
              <>
                <p className={`${archivo.className} mt-3 text-[17px] font-semibold`} style={{ color: after.free ? EVO.bom : EVO.douradoClaro }}>
                  {after.funeral}
                </p>
                <p className={`${archivo.className} mt-1 text-[16px]`} style={{ color: EVO.mudo }}>
                  {after.heir}
                </p>
              </>
            )}
          </div>
        </div>
        <div className="mt-6">
          <GoldButton onClick={act.newcomer} disabled={act.busy} active>
            {after?.button ?? t("stNewcomer", "Receber novo hóspede")}
          </GoldButton>
        </div>
      </Plate>
    </div>
  )
}

const HOUR_CHOICES = [1, 2, 4, 8, 12, 24, 48, 72]

// ─── celular (compacto) ───────────────────────────────────────────────────────
// No celular cada página cabe na tela (~600 px de altura úteis), sem rolagem,
// como no computador: letra menor, grades de 2 colunas, listas limitadas ao que
// cabe e textos longos trocados por resumos. O layout do computador (acima)
// não passa por aqui.

/** Ícones de 20 px das tabelas acima, encolhidos para os anéis pequenos. */
const SM_ICON = "flex [&>svg]:h-3.5 [&>svg]:w-3.5"

/** Placa do celular: título de 15 px, recheio de 8 px. */
function MiniPlate({ title, aside, children, className = "" }: { title?: string; aside?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <Chamfer cut={10} className={className}>
      <div className="h-full p-2">
        {title && (
          <div className="mb-1 flex items-baseline justify-between gap-2">
            <h3 className={`${cinzel.className} truncate text-[12.5px] font-bold uppercase leading-none tracking-[0.06em]`} style={{ color: "#FFD68A", textShadow: "0 1px 0 #000" }}>
              {title}
            </h3>
            {aside}
          </div>
        )}
        {children}
      </div>
    </Chamfer>
  )
}

function MiniTag({ children, tone = "ouro" }: { children: ReactNode; tone?: "ouro" | "perigo" | "bom" | "mudo" }) {
  const bg = tone === "perigo" ? EVO.perigo : tone === "bom" ? EVO.bom : tone === "mudo" ? EVO.fumaca : EVO.douradoClaro
  return (
    <span
      className={`${archivo.className} inline-block min-w-0 max-w-full truncate whitespace-nowrap px-1.5 text-[11px] font-bold uppercase leading-[16px] tracking-wide`}
      style={{ background: bg, color: tone === "mudo" ? EVO.branco : EVO.preto }}
    >
      {children}
    </span>
  )
}

/** Linha "nome … valor" de 26 px (rótulo 12 px, valor 13 px; S7: a letra miúda saiu). */
function MiniRow({ label, value, tone }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <div className="flex h-[26px] items-center justify-between gap-2 border-b" style={{ borderColor: EVO.linha }}>
      <span className={`${archivo.className} truncate text-[12px]`} style={{ color: EVO.branco }}>
        {label}
      </span>
      <span className={`${archivo.className} shrink-0 whitespace-nowrap text-[13px] font-semibold tabular-nums`} style={{ color: tone ?? EVO.douradoClaro }}>
        {value}
      </span>
    </div>
  )
}

function MiniButton({
  children,
  onClick,
  disabled,
  active,
  h = 34,
  className = "",
  label,
  tight = false,
  primary = false,
}: {
  children: ReactNode
  onClick: () => void
  disabled?: boolean
  active?: boolean
  h?: number
  className?: string
  label?: string
  /** Menos respiro (botões de 3 por linha em 320 px). */
  tight?: boolean
  /** Ação principal (rubi), sem ser alternância como `active`. */
  primary?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      className={`${archivo.className} inline-flex items-center justify-center gap-1 font-semibold leading-none ${tight ? "px-1" : "px-2"} transition-transform duration-[140ms] active:scale-[0.97] disabled:cursor-not-allowed ${className}`}
      style={{
        height: h,
        fontSize: tight ? 11 : h >= 32 ? 13 : 12,
        background: disabled ? MM.card : active || primary ? MM.rubyFill : MM.surface,
        color: disabled ? MM.disabledText : EVO.branco,
        border: `1px solid ${disabled ? MM.border : active || primary ? MM.rubyBorder : MM.goldBorder}`,
      }}
    >
      {children}
    </button>
  )
}

/** Anel de progresso pequeno (o Gauge do computador tem número de 54 px). */
function MiniGauge({ value, label, size = 64, color = EVO.ambar }: { value: number; label: string; size?: number; color?: string }) {
  const r = size / 2 - 4
  const c = 2 * Math.PI * r
  const p = Math.max(0, Math.min(1, value / 100))
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="rgba(0,0,0,0.5)" stroke={EVO.fumaca} strokeWidth={5} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeOpacity={0.25} strokeWidth={9} strokeDasharray={`${c * p} ${c}`} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={5} strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`${teko.className} font-bold leading-[0.85]`} style={{ fontSize: Math.round(size * 0.36), color: EVO.branco }}>
          <CountUp value={Math.round(value)} />
        </span>
        <span className={`${archivo.className} max-w-full truncate px-1 text-[8.5px] font-semibold uppercase`} style={{ color: EVO.douradoClaro }}>
          {label}
        </span>
      </div>
    </div>
  )
}

/** Indicador do celular: anel 26 px, rótulo 10 px, número 16 px, barra fina. */
function MiniMeter({ icon, color, label, value, max = 100, barColor, tag }: { icon: ReactNode; color: string; label: string; value: number; max?: number; barColor?: string; tag?: string }) {
  return (
    <Chamfer cut={9}>
      <div className="flex items-center gap-2 px-2 py-1.5">
        <Ring color={color} size={26}>
          <span className={SM_ICON}>{icon}</span>
        </Ring>
        <div className="min-w-0 flex-1">
          <div className={`${archivo.className} truncate text-[10px] font-semibold uppercase tracking-wide`} style={{ color: EVO.branco }}>
            {label}
          </div>
          {/* sem espaço (tablet deitado), a palavra desce para baixo do número em vez de virar "ÓTI…" */}
          <div className="flex flex-wrap items-center justify-between gap-x-1 gap-y-0.5">
            <span className={`${teko.className} shrink-0 whitespace-nowrap font-bold leading-none`} style={{ fontSize: 18, color: EVO.branco }}>
              <CountUp value={r0(value)} />
              {/* "/ 100" só quando o teto não é 100 (a saúde vai até a vitalidade) */}
              {r0(max) !== 100 && <span style={{ color: EVO.mudo, fontSize: 13 }}> / {r0(max)}</span>}
            </span>
            {tag && <MiniTag>{tag}</MiniTag>}
          </div>
          <div className="mt-0.5">
            <Bar value={value} max={max} color={barColor ?? color} height={4} />
          </div>
        </div>
      </div>
    </Chamfer>
  )
}

/** Cor e palavra de cada estado de refeição (mm3d-28: aberta, parcial, atrasada…). */
function mealLook(s: string, t: Tr): [string, string] {
  if (s === "eaten") return [EVO.bom, t("mealEaten", "Comeu")]
  if (s === "open") return [EVO.ambar, t("mealOpen", "Agora")]
  if (s === "partial") return [EVO.ambar, t("mealPartial", "Parcial")]
  if (s === "late") return [EVO.perigo, t("mealLate", "Atrasada")]
  if (s === "missed") return [EVO.perigo, t("mealMissed", "Perdeu")]
  return [EVO.mudoEscuro, t("mealLater", "Depois")]
}

/** As 4 refeições do dia numa linha só. */
function MealChips({ meals, t }: { meals: LifeCharacter["meals"]; t: Tr }) {
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {meals.map((m) => {
        const [color, word] = mealLook(m.state, t)
        return (
          <div key={m.at} className="flex flex-col items-center justify-center rounded-none py-1" style={{ boxShadow: `inset 0 0 0 1px ${color}aa`, background: "rgba(0,0,0,0.35)" }}>
            <span className={`${teko.className} text-[17px] font-bold leading-none`} style={{ color: EVO.branco }}>
              {t("mealAt", "{h} h").replace("{h}", String(m.at))}
            </span>
            <span className={`${archivo.className} max-w-full truncate px-0.5 text-[9.5px] font-bold uppercase leading-tight`} style={{ color }}>
              {word}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** A tela de morte (o que sobrou da Visão geral antiga; limpeza 03-b). */
function DeadPageC({ life, portrait, t, act }: PageProps) {
  const c = life.character
  const lines = afterlifeLines(c, life.wallet.coins, t)
  const after = lines && { ...lines, free: !!c.afterlife?.natural }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-center" style={{ filter: "grayscale(1) brightness(0.55)" }}>
        <Portrait src={portrait} size={150} />
      </div>
      <MiniPlate title={t("stDeadTitle", "Seu hóspede morreu")}>
        <div className="flex items-start gap-2">
          <Ring color={EVO.perigo} size={30}>
            <Skull className="h-4 w-4" />
          </Ring>
          <div className="min-w-0">
            <div className={`${teko.className} text-[20px] font-bold uppercase leading-none`} style={{ color: EVO.branco }}>
              {causeLabel(c.deathCause, t, clanOfBody(life.avatar))}
            </div>
            <p className={`${archivo.className} mt-1 text-[11px] leading-snug`} style={{ color: EVO.mudo }}>
              {t("stDeadText", "A casa e as moedas continuam suas. Um novo hóspede pode chegar agora.")}
            </p>
            {after && (
              <p className={`${archivo.className} mt-1 text-[11px] font-semibold leading-snug`} style={{ color: after.free ? EVO.bom : EVO.douradoClaro }}>
                {after.funeral} {after.heir}
              </p>
            )}
          </div>
        </div>
        <MiniButton onClick={act.newcomer} disabled={act.busy} active className="mt-2 w-full">
          {after?.button ?? t("stNewcomer", "Receber novo hóspede")}
        </MiniButton>
      </MiniPlate>
    </div>
  )
}

/**
 * Status premium S7 — o AGORA da Rotina em destaque: a atividade grande, quanto falta (barra), a
 * pausa da rotina, Parar, e embaixo a duração + Trabalhar. Celular e computador (letra ≥ 12/13 px).
 */
function RoutineNow({ life, t, act, compact }: PageProps) {
  const c = life.character
  const a = c.activity
  const busy = act.busy || c.status !== "alive"
  const [hours, setHours] = useState(4)
  // Treino e estudo só no prédio do centro (mm3d-37b): aqui só se marca trabalho.
  const kinds = [["working", <Briefcase key="w" className="hidden h-4 w-4 shrink-0 min-[380px]:block" />, t("actDoWork", "Trabalhar")]] as const
  const total = a.until ? (new Date(a.until).getTime() - new Date(a.startedAt).getTime()) / 3600000 : null
  const progress = total && a.remainingH != null ? Math.max(0, Math.min(1, 1 - a.remainingH / total)) : null
  const fs = compact ? "text-[12px]" : "text-[13px]"
  return (
    <section className={compact ? "p-2.5" : "p-4"} style={{ background: "linear-gradient(135deg, rgba(42,36,24,0.85), rgba(14,17,24,0.9))", boxShadow: `inset 0 0 0 1px ${MM.goldBorder}` }}>
      <div className={`${archivo.className} text-[12px] font-bold uppercase tracking-[0.16em]`} style={{ color: EVO.douradoClaro }}>
        {t("stDoNow", "O que ele faz agora")}
      </div>
      <div className={`mt-1.5 flex items-center ${compact ? "gap-2.5" : "gap-4"}`}>
        <Ring color={EVO.ambar} size={compact ? 40 : 56}>
          {ACT_ICON[a.kind]}
        </Ring>
        <div className="min-w-0 flex-1">
          <div className={`${teko.className} truncate font-bold uppercase leading-none`} style={{ fontSize: compact ? 28 : 44, color: EVO.branco }}>
            {activityLabel(a.kind, t)}
          </div>
          <div className={`${archivo.className} ${fs} mt-0.5 leading-snug`} style={{ color: EVO.mudo }}>
            {a.resume && a.remainingH != null
              ? t("stRoutinePause", "Pausa da rotina: em {h} volta a {act}.").replace("{h}", hoursText(a.remainingH)).replace("{act}", activityLabel(a.resume.kind, t).toLowerCase())
              : a.remainingH != null
                ? t("stUntil", "Faltam {h}. Ele continua mesmo com o jogo fechado.").replace("{h}", hoursText(a.remainingH))
                : a.kind === "hospital"
                  ? hospitalStayWords(clanOfBody(life.avatar), t)
                  : t("stIdleText", "Sem nada marcado.")}
          </div>
          {progress != null && (
            <div className="mt-1.5" style={{ maxWidth: 520 }}>
              <Bar value={progress * 100} height={compact ? 5 : 7} color={`linear-gradient(90deg, ${EVO.ambarFundo}, ${EVO.ambar})`} />
            </div>
          )}
        </div>
        {(a.kind === "studying" || a.kind === "training" || a.kind === "working" || a.resume) && (
          <MiniButton onClick={() => act.activity("idle")} disabled={busy} h={compact ? 36 : 44}>
            <Square className="h-3.5 w-3.5" /> {t("stStop", "Parar")}
          </MiniButton>
        )}
      </div>
      <div className={`mt-3 flex flex-wrap items-center gap-1 ${compact ? "" : "border-t pt-3"}`} style={{ borderColor: "rgba(232,182,91,0.2)" }}>
        <span className={`${archivo.className} mr-1 shrink-0 text-[12px] font-semibold uppercase`} style={{ color: EVO.mudo }}>
          {t("stForHours", "Por")}
        </span>
        {HOUR_CHOICES.map((h) => (
          <MiniButton key={h} onClick={() => setHours(h)} active={hours === h} h={compact ? 32 : 36} tight className={compact ? "min-w-0 flex-1" : "w-12"}>
            {h}h
          </MiniButton>
        ))}
        {kinds.map(([kind, icon, label]) => (
          <MiniButton key={kind} onClick={() => act.activity(kind, hours)} disabled={busy} active={a.kind === kind} h={compact ? 36 : 36} className={compact ? "mt-1 w-full" : "ml-auto min-w-[150px]"}>
            {icon}
            <span className="truncate">{label}</span>
          </MiniButton>
        ))}
      </div>
      <p className={`${archivo.className} mt-2 ${fs} leading-snug`} style={{ color: EVO.mudo }}>
        {t("stWhereShort", "Treinar: na academia do centro. Estudar: na biblioteca, na escola ou na universidade.")}{" "}
        {t("stRoutineShort", "É uma rotina: rende nas primeiras horas do dia (estudo 5 h, treino 4 h), descansa, dorme às 23 h e volta às 7 h. Constância rende mais que maratona.")}
      </p>
    </section>
  )
}

/** Horas de hoje: a nota do dia (anel) e as horas por atividade. */
function HoursPlate({ life, t, compact }: PageProps) {
  const c = life.character
  const done = (["sleeping", "studying", "training", "working", "lying", "hospital"] as const).filter((k) => (c.today.hours[k] ?? 0) > 0.01)
  return (
    <MiniPlate title={t("stHoursToday", "Horas de hoje")}>
      <div className="flex items-center gap-3">
        <MiniGauge value={c.today.score} label={conditionLabel(c.today.label, t)} size={compact ? 64 : 80} color={c.today.score >= 60 ? EVO.bom : c.today.score >= 40 ? EVO.ambar : EVO.perigo} />
        {done.length ? (
          <div className="grid min-w-0 flex-1 grid-cols-2 gap-x-3 gap-y-0.5">
            {done.map((k) => (
              <MiniRow key={k} label={activityLabel(k, t)} value={hoursText(c.today.hours[k])} />
            ))}
          </div>
        ) : (
          <p className={`${archivo.className} ${compact ? "text-[12px]" : "text-[13px]"}`} style={{ color: EVO.mudo }}>
            {t("stNoHoursYet", "Nada contado hoje ainda.")}
          </p>
        )}
      </div>
    </MiniPlate>
  )
}

/** Refeições de hoje: os horários e a regra da geladeira. */
function MealsPlate({ life, t, compact }: PageProps) {
  return (
    <MiniPlate title={t("stMeals", "Refeições de hoje")}>
      <MealChips meals={life.character.meals} t={t} />
      <p className={`${archivo.className} mt-1.5 ${compact ? "text-[12px]" : "text-[13px]"} leading-snug`} style={{ color: EVO.mudo }}>
        {t("stMealsRuleFridge", "Coma de 2 h antes até 2 h depois de cada horário, pela geladeira da sua casa. Depois disso, ele vai perdendo saciedade, energia e saúde por 2 h.")}
      </p>
    </MiniPlate>
  )
}

/** Celular: a Rotina inteira numa coluna (o Agora primeiro). */
function RoutineC(props: PageProps) {
  return (
    <div className="flex flex-col gap-2">
      <RoutineNow {...props} />
      <HoursPlate {...props} />
      <MealsPlate {...props} />
    </div>
  )
}

/** Quantos dias e eventos cabem no celular (o histórico real é longo). */
const DIARY_MAX_C = 3
const EVENTS_MAX_C = 8

const NO_LOADOUT: LoadoutData = { gear: null, chars: null }
/** A certidão do personagem ativo (o código vem da lista de personagens do B6). */
function ArchiveStatusPage(p: PageProps) {
  return <ArchivePage t={p.t} compact={p.compact} />
}

function CertificatePage(p: PageProps) {
  const chars = p.loadout?.chars?.characters.list ?? null
  const me = chars ? (chars.find((c) => c.status === "alive") ?? chars.find((c) => c.status === "dead") ?? null) : null
  if (!chars) return <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin" style={{ color: EVO.mudo }} />
  return (
    <div className={p.compact ? "pb-4" : "h-full overflow-y-auto pb-4 pr-1"}>
      <CertificateDoc code={me?.certCode ?? null} t={p.t} compact={p.compact} />
    </div>
  )
}

// ═══ apresentação 03: Ficha · Alma · Rotina · Registro ═══════════════════════
/** Retrato + Personagens + "agora" + a fala (o topo da Ficha). */
function NowBlock({ life, portrait, t, act, body }: PageProps) {
  const c = life.character
  const v = c.vitals
  const a = c.activity
  const total = a.until ? (new Date(a.until).getTime() - new Date(a.startedAt).getTime()) / 3600000 : null
  const progress = total && a.remainingH != null ? Math.max(0, Math.min(1, 1 - a.remainingH / total)) : null
  return (
    <div className={body ? "flex flex-col" : "grid grid-cols-[112px_minmax(0,1fr)] gap-2.5"}>
      {!body && (
        <div className="flex flex-col items-center gap-1">
          <Portrait src={portrait} size={112} />
          <MiniButton onClick={act.openCharacters} active h={28} className="w-full">
            <Users className="h-3.5 w-3.5" /> {t("stCharacters", "Personagens")}
          </MiniButton>
        </div>
      )}
      <div className="flex min-w-0 flex-col gap-2">
        <Chamfer cut={9}>
          <div className="flex items-center gap-2 px-2 py-1.5">
            <Ring color={EVO.ambar} size={28}>
              <span className={SM_ICON}>{ACT_ICON[a.kind]}</span>
            </Ring>
            <div className="min-w-0 flex-1">
              <div className={`${archivo.className} text-[11px] font-semibold uppercase tracking-[0.14em]`} style={{ color: EVO.mudo }}>
                {t("stNow", "Agora")}
              </div>
              <div className={`${teko.className} truncate text-[24px] font-bold uppercase leading-none`} style={{ color: EVO.branco }}>
                {activityLabel(a.kind, t)}
              </div>
              {a.remainingH != null && (
                <div className={`${archivo.className} truncate text-[11px]`} style={{ color: EVO.ambar }}>
                  {t("stRemaining", "faltam {h}").replace("{h}", hoursText(a.remainingH))}
                </div>
              )}
              {progress != null && (
                <div className="mt-0.5">
                  <Bar value={progress * 100} height={4} color={`linear-gradient(90deg, ${EVO.ambarFundo}, ${EVO.ambar})`} />
                </div>
              )}
            </div>
          </div>
        </Chamfer>
        <div className={`${archivo.className} line-clamp-3 text-[13px] font-semibold leading-snug`} style={{ color: EVO.branco }}>
          “{quote(c, t, clanOfBody(life.avatar))}”
        </div>
        <div className={`${archivo.className} text-[11px] uppercase leading-snug`} style={{ color: EVO.mudo }}>
          {t("stMoodIs", "Humor: {m}").replace("{m}", moodTag(v.mood, t))}
        </div>
      </div>
    </div>
  )
}

/** Os 4 vitais do dia (Saúde, Energia, Estresse, Saciedade) em 2 × 2. */
function VitalMeters({ life, t }: { life: LifeFull; t: Tr }) {
  const v = life.character.vitals
  return (
    <div className="grid grid-cols-2 gap-1.5">
      <MiniMeter icon={<Heart />} color={EVO.perigo} label={t("stHealth", "Saúde")} value={v.health} max={Math.max(1, v.vitality)} barColor={toneFor(v.health)} tag={healthTag(v.health, t)} />
      <MiniMeter icon={<Zap />} color={EVO.ambar} label={t("stEnergy", "Energia")} value={v.energy} barColor={`linear-gradient(90deg, ${EVO.ambarFundo}, ${EVO.ambar})`} tag={energyTag(v.energy, t)} />
      <MiniMeter icon={<Activity />} color={EVO.roxo} label={t("stStress", "Estresse")} value={v.stress} barColor={toneFor(v.stress, "low")} tag={stressTag(v.stress, t)} />
      <MiniMeter icon={<Utensils />} color={EVO.bom} label={t("stSatiety", "Saciedade")} value={v.satiety} barColor={toneFor(v.satiety)} tag={satietyTag(v.satiety, t)} />
    </div>
  )
}

/** Os 5 vitais (4 + Vitalidade), o Porte e, só quando passam de 30%, Desgaste e Corrosão (D8, D10); a Cinza (VS2) a partir de 25. */
function VitalsBlock({ life, t, meters = true }: PageProps & { meters?: boolean }) {
  const c = life.character
  const v = c.vitals
  const h = c.health
  const wear = Math.max(0, Math.min(100, h.cardiac))
  const rust = Math.max(0, Math.min(100, (h.toxicity / 120) * 100))
  const ash = Math.max(0, Math.min(100, h.cinza ?? 0))
  const gauges = [
    wear > 30 ? ([t("stWear", "Desgaste"), wear] as const) : null,
    rust > 30 ? ([t("stCorrosion", "Corrosão"), rust] as const) : null,
    ash >= 25 ? ([t("stCinza", "Cinza"), ash] as const) : null,
  ].filter((g): g is readonly [string, number] => !!g)
  return (
    <div className="flex flex-col gap-1.5">
      {meters && <VitalMeters life={life} t={t} />}
      <MiniPlate
        title={t("stVitality", "Vitalidade")}
      >
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <Bar value={v.vitality} color={toneFor(v.vitality)} height={6} />
          </div>
          <span className={`${teko.className} text-[24px] font-bold leading-none tabular-nums`} style={{ color: EVO.branco }}>
            {r0(v.vitality)}
          </span>
        </div>
        {gauges.length > 0 && (
          <div className={`mt-1.5 grid gap-3 ${gauges.length > 2 ? "grid-cols-3" : "grid-cols-2"}`}>
            {gauges.map(([label, val]) => (
              <div key={label} className="min-w-0">
                <div className={`${archivo.className} flex justify-between gap-1 text-[11px] uppercase`} style={{ color: EVO.branco }}>
                  <span className="truncate">{label}</span>
                  <span style={{ color: EVO.douradoClaro }}>{r0(val)}%</span>
                </div>
                <Bar value={val} color={toneFor(val, "low")} height={5} />
              </div>
            ))}
          </div>
        )}
      </MiniPlate>
      <AilmentsPlate ailments={c.ailments} clan={clanOfBody(life.avatar)} t={t} />
    </div>
  )
}

/** VS2/VS4: os males (nome pela classe + o que fazem), o grave primeiro; some quando não há nenhum. */
function AilmentsPlate({ ailments, clan, t }: { ailments?: LifeAilment[]; clan: Clan | null; t: Tr }) {
  if (!ailments?.length) return null
  return (
    <MiniPlate title={t("stAilments", "Males")}>
      <div className="flex flex-col gap-1.5">
        {ailments.map((a) => {
          const [label, text] = ailmentWords(a.id, clan, t)
          const tone = a.level >= 2 ? EVO.perigo : EVO.ambar
          return (
            <div key={a.id} className="min-w-0">
              <div className={`${teko.className} flex items-baseline gap-2 text-[17px] font-bold uppercase leading-none`} style={{ color: tone }}>
                <span className="truncate">{label}</span>
                {a.level >= 2 && <span className={`${archivo.className} text-[10px] font-semibold`}>{t("ail_grave", "grave")}</span>}
              </div>
              <p className={`${archivo.className} mt-0.5 text-[11px] leading-snug`} style={{ color: EVO.mudo }}>
                {text}
              </p>
            </div>
          )
        })}
      </div>
    </MiniPlate>
  )
}

/** As parcelas de um atributo para o cartão (treino, piso, nível, equipamento). */
function statOrigin(key: StatRow["key"], life: LifeFull, adv: AdvXp | null | undefined, loadout: LoadoutData | undefined, t: Tr): [string, string][] {
  const at = life.character.attributes as unknown as Record<string, number> & { floors?: Record<string, number> }
  const level = adv?.level ?? 1
  const raw = { strength: at.strength, speed: at.speed, intelligence: at.intelligence, dexterity: at.dexterity ?? 0 }
  // CLASSE (10/12/2026): a classe multiplica os atributos na ficha (rankedStats, o mesmo da luta)
  const rank = lifeRank(life.character)
  const rankPct = rank ? CHAR_RANK_PCT[rank] : 0
  const stats = rankedStats(raw, rank)
  const rankRow: [string, string][] = rankPct > 0 ? [[t("lkRank", "Classe"), `+${rankPct}%`]] : []
  // a ficha da luta nova (status da classe): sem peça = classGear vazio
  const bag = loadout?.gear?.bag
  const none = { flat: {}, pct: {} }
  const base = heroSheet(life.avatar, 1, stats, undefined, undefined, none)
  const lv = heroSheet(life.avatar, level, stats, undefined, undefined, none)
  const full = heroSheet(life.avatar, level, stats, bag?.bonus, undefined, bag?.classGear ?? none)
  const sign = (n: number) => (Math.round(n) > 0 ? `+${Math.round(n)}` : Math.round(n) < 0 ? String(Math.round(n)) : "—")
  // fertilidade não tem parcelas (é um % da vida)
  if (key === "fert") return []
  if (key === "hp") {
    return [
      [t("lkBase", "Personagem"), String(Math.round(base.hp))],
      [t("lkLevelFight2", "Nível"), sign(lv.hp - base.hp)],
      [t("lkGear", "Equipamento"), sign(full.hp - lv.hp)],
    ]
  }
  if (key === "def" || key === "atk") {
    return [
      [t("lkBase", "Personagem"), String(Math.round(base[key]))],
      [t("lkLevelFight2", "Nível"), sign(lv[key] - base[key])],
      [t("lkGear", "Equipamento"), sign(full[key] - lv[key])],
    ]
  }
  const k = ({ str: "strength", int: "intelligence", dex: "dexterity", spd: "speed" } as const)[key]
  const trainedV = Math.round(Number(at[k]) || 0)
  const floorV = String(Math.round(Number(at.floors?.[k]) || 0))
  const lvAttr = heroLevelScale(level).attr
  // acuracidade e velocidade = valor do personagem × (100% + treino + nível)
  if (key === "str" || key === "spd") {
    const zero = heroSheet(life.avatar, 1, { strength: 0, speed: 0, intelligence: 0, dexterity: 0 })
    return [
      [t("lkBase", "Personagem"), String(Math.round(key === "str" ? zero.acc : zero.spd))],
      [t("lkTrained", "Treino"), `${sign(trainedV)}%`],
      ...rankRow,
      [t("lkLevelFight2", "Nível"), lvAttr ? `${sign(lvAttr)}%` : "—"],
      [t("lkGear", "Equipamento"), sign(key === "str" ? full.acc - lv.acc : full.spd - lv.spd)],
      [t("lkFloor", "Piso"), floorV],
    ]
  }
  return [
    [t("lkTrained", "Treino"), String(trainedV)],
    ...(rankPct > 0 ? [[t("lkRank", "Classe"), sign((Number(stats[k]) || 0) - (Number(raw[k]) || 0))] as [string, string]] : []),
    [t("lkLevelFight2", "Nível"), sign(lvAttr)],
    [t("lkFloor", "Piso"), floorV],
  ]
}

/**
 * Status premium S2 — VISÃO GERAL: o palco 3D ocupa a coluna da esquerda inteira (temperamento,
 * vigor, Poder); à direita, "Agora" + os 4 vitais, as 8 barras, treinador/gosta-odeia e a
 * vitalidade com os males. O Equipado mora na aba Equipamentos.
 */
function SheetPage(props: PageProps) {
  const { life, t, adv, loadout, compact } = props
  const rows = useStatRows(life, adv?.level, t, loadout?.gear?.bag)
  const [pick, setPick] = useState<StatRow["key"] | null>(null)
  const c = life.character
  if (c.status === "dead") return compact ? <DeadPageC {...props} /> : <DeadPage {...props} />
  const row = pick ? rows.find((r) => r.key === pick) : undefined
  const stage = props.body && (
    <SheetStage
      body={props.body}
      portrait={props.portrait}
      name={props.name}
      temper={characterTemper(c, t)}
      power={c.power ?? null}
      level={adv?.level ?? null}
      rank={lifeRank(c)}
      height={compact ? 300 : "fill"}
      t={t}
    >
      <MiniButton onClick={props.act.openCharacters} active h={compact ? 28 : 34}>
        <Users className="h-3.5 w-3.5" /> {t("stCharacters", "Personagens")}
      </MiniButton>
    </SheetStage>
  )
  const extra = (adv?.trainer || c.soul) && (
    <MiniPlate>
      {adv?.trainer && <TrainerLine tr={adv.trainer} t={t} small={compact} />}
      {c.soul && (
        <div className={adv?.trainer ? "mt-1.5" : ""}>
          <SoulLine soul={c.soul} t={t} clan={clanOfBody(life.avatar)} />
        </div>
      )}
    </MiniPlate>
  )
  const effects = shownEffects(life).length > 0 && (
    <MiniPlate title={t("lkActive", "Efeitos ativos")}>
      <Active life={life} t={t} />
    </MiniPlate>
  )
  return (
    <>
      {compact ? (
        <div className="flex flex-col gap-2 pb-3">
          {stage}
          <NowBlock {...props} />
          <VitalMeters life={life} t={t} />
          <StatBars life={life} level={adv?.level} t={t} small onPick={setPick} bag={loadout?.gear?.bag} />
          {extra}
          <VitalsBlock {...props} meters={false} />
          {effects}
        </div>
      ) : (
        <div className="grid h-full grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)] gap-5">
          <div className="flex min-h-0 flex-col">{stage}</div>
          <div className="flex min-h-0 flex-col gap-2.5 overflow-y-auto pr-1">
            <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-2.5">
              <NowBlock {...props} />
              <VitalMeters life={life} t={t} />
            </div>
            <StatBars life={life} level={adv?.level} t={t} small onPick={setPick} bag={loadout?.gear?.bag} />
            {extra}
            <VitalsBlock {...props} meters={false} />
            {effects}
          </div>
        </div>
      )}
      {row && <StatCard row={row} origin={statOrigin(row.key, life, adv, loadout, t)} t={t} onClose={() => setPick(null)} />}
    </>
  )
}

/** Equipamentos: o palco com as 8 casas (ui/status/equip-page.tsx). Morto não equipa: cai na Ficha. */
function EquipStatusPage(props: PageProps) {
  const c = props.life.character
  if (c.status === "dead") return <SheetPage {...props} />
  return (
    <EquipPage body={props.body} portrait={props.portrait} name={props.name} temper={characterTemper(c, props.t)} power={c.power ?? null} data={props.loadout ?? NO_LOADOUT} compact={props.compact} busy={props.act.busy} onEquip={props.act.equip} onGearOp={props.act.gearOp} t={props.t} />
  )
}

/** Diário: um dia por linha (data, horas e refeições, a nota do dia). */
function DiaryBlock({ life, t, compact }: PageProps) {
  const max = compact ? DIARY_MAX_C : 7
  return (
    <MiniPlate title={t("stDiary", "Diário")}>
      {life.days.length === 0 && (
        <p className={`${archivo.className} text-[13px]`} style={{ color: EVO.mudo }}>
          {t("stNoEvents", "Nada aconteceu ainda.")}
        </p>
      )}
      {life.days.slice(0, max).map((d) => (
        <div key={d.day} className={`flex items-center gap-2.5 border-b ${compact ? "min-h-8" : "min-h-10"}`} style={{ borderColor: EVO.linha }}>
          <span className={`${teko.className} w-12 shrink-0 font-semibold leading-none`} style={{ fontSize: compact ? 17 : 20, color: EVO.branco }}>
            {d.day.slice(8, 10)}/{d.day.slice(5, 7)}
          </span>
          <div className={`${archivo.className} min-w-0 flex-1 truncate ${compact ? "text-[12px]" : "text-[13px]"}`} style={{ color: EVO.mudo }}>
            {diaryLine(d, t)}
          </div>
          <MiniTag tone={d.condition.score >= 60 ? "bom" : d.condition.score >= 40 ? "ouro" : "perigo"}>{conditionLabel(d.condition.label, t)}</MiniTag>
        </div>
      ))}
    </MiniPlate>
  )
}

/** Tom do marco na linha do tempo (vida, perigo, conquista, rotina). */
function eventTone(kind: string) {
  if (kind === "death" || kind === "heart_attack" || kind === "collapse" || kind === "hospital_in" || kind === "meal_missed" || kind === "meal_lost" || kind === "longevity_loss") return EVO.perigo
  if (kind === "born" || kind === "adult" || kind === "fruit_eaten" || kind === "wish_ok" || kind === "house_bought" || kind === "fused" || kind === "gift") return EVO.bom
  if (kind === "fight" || kind === "boxe" || kind === "quest" || kind === "minigame") return EVO.douradoClaro
  return EVO.mudo
}

/**
 * Status premium S7 — LINHA DO TEMPO do Registro: um trilho vertical com os marcos agrupados por
 * dia (nascimento, refeições, hospital, frutos, perdas de expectativa, conquistas). Os 12 últimos;
 * "ver tudo" abre o resto. Nada de dado privado: só o que a vida do personagem registrou.
 */
function TimelineBlock({ life, t, compact }: PageProps) {
  const [all, setAll] = useState(false)
  const items = new Map(life.catalog.items.map((i) => [i.id, i]))
  const off = life.catalog.clock.offsetMin
  const clan = clanOfBody(life.avatar)
  const events = life.events.map((e) => ({ e, text: eventText(e.kind, e.data, t, items, clan) })).filter((x) => x.text)
  const max = compact ? EVENTS_MAX_C : 12
  const shown = (all ? events : events.slice(0, max)).map((x, i, arr) => {
    const stamp = timeOf(x.e.at, off)
    return { ...x, stamp, head: i === 0 || stamp.slice(0, 5) !== timeOf(arr[i - 1].e.at, off).slice(0, 5) }
  })
  return (
    <MiniPlate
      title={t("stTimeline", "Linha do tempo")}
      aside={
        events.length > max ? (
          <button type="button" onClick={() => setAll((v) => !v)} className={`${archivo.className} min-h-9 px-1 text-[12px] font-bold uppercase`} style={{ color: EVO.douradoClaro }}>
            {all ? t("stSeeLess", "ver menos") : t("stSeeAll", "ver tudo")}
          </button>
        ) : undefined
      }
    >
      {events.length === 0 && (
        <p className={`${archivo.className} text-[13px]`} style={{ color: EVO.mudo }}>
          {t("stNoEvents", "Nada aconteceu ainda.")}
        </p>
      )}
      <ol className="relative ml-1.5 border-l" style={{ borderColor: "rgba(232,182,91,0.3)" }}>
        {shown.map(({ e, text, stamp, head }, i) => {
          const day = stamp.slice(0, 5)
          const tone = eventTone(e.kind)
          return (
            <li key={`${e.at}-${i}`} className="relative pl-4">
              {head && (
                <div className={`${teko.className} -ml-4 mb-0.5 mt-1.5 pl-4 text-[15px] font-semibold uppercase leading-none tracking-[0.06em]`} style={{ color: EVO.douradoClaro }}>
                  {day}
                </div>
              )}
              <div className={`relative flex items-start gap-2 py-1 ${compact ? "text-[12px]" : "text-[13px]"} leading-snug`}>
                <span aria-hidden className="absolute -left-[23px] top-[7px] flex h-3.5 w-3.5 items-center justify-center" style={{ background: "#0E121A", boxShadow: `inset 0 0 0 1.5px ${tone}` }}>
                  <span className="h-1.5 w-1.5" style={{ background: tone }} />
                </span>
                <span className={`${archivo.className} w-11 shrink-0 font-semibold tabular-nums`} style={{ color: EVO.mudo }}>
                  {stamp.slice(6)}
                </span>
                <span className="mt-[1px] inline-flex shrink-0 [&>svg]:h-3.5 [&>svg]:w-3.5" style={{ color: tone }}>
                  {eventIcon(e.kind)}
                </span>
                <span className={`${archivo.className} min-w-0 flex-1`} style={{ color: EVO.branco }}>
                  {text}
                </span>
              </div>
            </li>
          )
        })}
      </ol>
    </MiniPlate>
  )
}

/** Rotina (S7): o Agora em destaque em cima; embaixo horas e refeições ao lado do diário. */
function RoutinePage(props: PageProps) {
  if (props.compact)
    return (
      <div className="flex flex-col gap-2 pb-3">
        <RoutineC {...props} />
        <DiaryBlock {...props} />
      </div>
    )
  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto pr-1">
      <RoutineNow {...props} />
      <div className="grid min-h-0 grid-cols-2 gap-4">
        <div className="flex flex-col gap-2.5">
          <HoursPlate {...props} />
          <MealsPlate {...props} />
        </div>
        <DiaryBlock {...props} />
      </div>
    </div>
  )
}

/** Registro (S7): a certidão (o documento, preservado) e a linha do tempo; o Arquivo embaixo dela. */
function RecordPage(props: PageProps) {
  if (props.compact)
    return (
      <div className="flex flex-col gap-3 pb-3">
        <CertificatePage {...props} />
        <TimelineBlock {...props} />
        <ArchiveStatusPage {...props} />
      </div>
    )
  return (
    <div className="grid h-full grid-cols-2 gap-5 overflow-hidden">
      <CertificatePage {...props} />
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto pr-1">
        <TimelineBlock {...props} />
        <ArchiveStatusPage {...props} />
      </div>
    </div>
  )
}

export function StatusPage(props: PageProps) {
  const P = { sheet: SheetPage, life: LifePage, equip: EquipStatusPage, routine: RoutinePage, record: RecordPage }[props.page]
  // Celular: a página rola dentro do card; computador: cada página cuida da altura.
  return (
    <div className={`${archivo.className} flex h-full flex-col gap-2`}>
      <Header {...props} />
      <div className={`min-h-0 flex-1 ${props.compact ? "overflow-y-auto" : "overflow-hidden"}`}>
        <P {...props} />
      </div>
    </div>
  )
}
