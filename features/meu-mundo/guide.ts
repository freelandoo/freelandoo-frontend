// features/meu-mundo/guide.ts — o GUIA (01/12, pedido do Alex): regra pura, sem React nem Babylon.
//
//  • `questGuide`: o passo de missão de agora → para onde a seta aponta (ou nada,
//    quando o passo é de tela: mochila, escolha da classe, Arquivo…);
//  • `speechOf`: o que o personagem diz quando o passo começa (pelo tipo do objetivo);
//  • `guideMemory`: o que a pessoa já viu (tour do mundo, tour da luta, "tem um
//    monstro ali") — no aparelho, por conta (localStorage). O guia não dá prêmio
//    nenhum: é só apresentação, então não precisa do servidor.

import type { GuideSpec } from "./engine/guide-target"
import { myClan } from "./classes"

/** Prédios do centro por função (ids de `meuMundoCenter.js`). */
export const FOOD_PLACES = ["hamburgueria", "pizzaria", "supermercado"] as const
export const STUDY_PLACES = ["universidade", "escola", "biblioteca"] as const
export const GAME_PLACES = ["paint", "corrida", "gincana", "noturno", "jetpack", "boxe", "laminas"] as const

/** Onde mora cada NPC das conversas (talk:<npc>). */
const NPC_SPOT: Record<string, GuideSpec> = {
  nivea: { to: "place", id: "criolab" },
  delegado: { to: "place", id: "delegacia" },
  raposa_velha: { to: "praca" },
  vampiro_velho: { to: "praca" },
  ciborgue: { to: "place", id: "laminas" },
  // 18/12 (auditoria): o Fulvo fica em cima do monumento da praça (de noite)
  fulvo: { to: "monument" },
  pipa: { to: "place", id: "boxe" },
  cavaleiro: { to: "portal" },
}

/** Pontos de visita que não são porta de prédio. */
const VISIT_SPOT: Record<string, GuideSpec> = {
  praca: { to: "praca" },
  estatua_morkhan: { to: "monument" },
  portal: { to: "portal" },
  bairro: { to: "aurion" },
  casa: { to: "home" },
  estatua_aurion: { to: "aurion" },
  laminas_fundo: { to: "place", id: "laminas" },
  boxe_pipa: { to: "place", id: "boxe" },
  portal_cavaleiro: { to: "portal" },
  // 18/12 (auditoria): a clareira da Pedra Verde e o Golem ficam no Domínio da Floresta
  pedraverde: { to: "gate", domain: "floresta" },
  golem: { to: "gate", domain: "floresta" },
}

/** O tipo e o argumento do objetivo ("visit:praca" → ["visit", "praca"]). */
export function parseCheck(check: string | undefined): [string, string] {
  const s = String(check || "")
  const i = s.indexOf(":")
  return i < 0 ? [s, ""] : [s.slice(0, i), s.slice(i + 1)]
}

/** Para onde a seta aponta neste passo (null = o passo é de tela, sem lugar). */
export function questGuide(check: string | undefined, food = 0): GuideSpec | null {
  const [type, arg] = parseCheck(check)
  switch (type) {
    case "visit":
      return VISIT_SPOT[arg] ?? (arg && arg !== "portal_dominios" ? { to: "place", id: arg } : null)
    case "talk":
      return NPC_SPOT[arg] ?? null
    case "ate":
      // 01/12 (Alex): compra no mercado e come na geladeira de casa
      return food > 0 ? { to: "fridge" } : { to: "place", id: "supermercado" }
    case "sleep":
      // 18/12 (auditoria): na rua leva à porta de casa; dentro de casa, até a cama
      return { to: "bed" }
    case "buy":
      return arg === "food" || arg === "drink" || !arg ? { to: "place", id: "supermercado" } : null
    case "practice":
      if (arg === "studying") return { to: "nearest", ids: STUDY_PLACES }
      // 18/12 (auditoria): rezar é na Igreja, não na Academia
      return arg === "praying" ? { to: "place", id: "igreja" } : { to: "place", id: "academia" }
    case "stat":
      return { to: "place", id: "academia" }
    case "mix":
      return { to: "place", id: "criolab" }
    case "armory":
      return { to: "place", id: "arsenal" }
    case "forge":
      return { to: "place", id: "forja" }
    case "tutorialFight":
      return { to: "place", id: "laminas" }
    case "game":
      return arg ? { to: "place", id: arg } : { to: "nearest", ids: GAME_PLACES }
    case "games":
    case "minigame":
      return { to: "nearest", ids: GAME_PLACES }
    case "fightWin":
      // 18/12 (auditoria): o Campeão (brute) é o adversário do ringue do Boxe
      return arg === "brute" ? { to: "place", id: "boxe" } : { to: "place", id: "laminas" }
    case "nightKill":
      return { to: "mob" }
    case "hallChallenge":
      // 18/12 (auditoria): o Hall fica dentro da Arena das Lâminas (não há prédio "hall")
      return { to: "place", id: "laminas" }
    case "nectar":
      // 18/12 (auditoria): Raposa entrega ao Aurion (meio do bairro); Vampiro ao Morkhan (praça do centro)
      return myClan() === "raposa" ? { to: "aurion" } : { to: "monument" }
    case "paintTop":
      return { to: "place", id: "paint" }
    default:
      return null
  }
}

/**
 * A fala do personagem quando o passo começa: [chave, texto pt]. `{where}` é o
 * lugar do passo (texto do capítulo). A chave do tipo vem antes da genérica.
 */
export function speechOf(check: string | undefined, hasPlace: boolean, food = 0): string {
  const [type, arg] = parseCheck(check)
  if (type === "practice") return arg === "studying" ? "gdSayStudy" : "gdSayTrain"
  if (type === "visit") return arg === "casa" || arg === "bairro" ? "gdSayHome" : "gdSayVisit"
  if (type === "talk") return "gdSayTalk"
  if (type === "ate") return food > 0 ? "gdSayEatHome" : "gdSayEat"
  if (type === "sleep") return "gdSaySleep"
  if (type === "buy") return "gdSayBuy"
  if (type === "weapon" || type === "material") return "gdSayBag"
  if (type === "armory" || type === "forge") return "gdSayGear"
  if (type === "tutorialFight" || type === "fightWin") return "gdSayFight"
  if (type === "nightKill") return "gdSayNight"
  if (type === "game" || type === "games" || type === "minigame") return "gdSayGames"
  if (type === "clan") return "gdSayClan"
  return hasPlace ? "gdSayGo" : "gdSayAck"
}

// ── a geladeira de casa (01/12): já tem comida? Vem das respostas da vida ─────
let food = 0
const foodListeners = new Set<() => void>()
/** Estoque da geladeira (itemId → quantidade) que voltou do servidor. */
export function setGuideFridge(stock: Record<string, number> | null | undefined) {
  if (!stock || typeof stock !== "object") return
  let n = 0
  for (const v of Object.values(stock)) if (typeof v === "number" && v > 0) n += v
  if (n === food) return
  food = n
  for (const l of foodListeners) l()
}
/** Quantos itens há na geladeira de casa. */
export const guideFood = () => food
export function onGuideFridge(l: () => void) {
  foodListeners.add(l)
  return () => {
    foodListeners.delete(l)
  }
}

// ── memória do guia (no aparelho, por conta) ────────────────────────────────
export interface GuideMemory {
  /** Tour do mundo (HUD, menu, Personagem) visto. */
  world?: boolean
  /** Tour da primeira luta visto. */
  fight?: boolean
  /** Última vez que perguntou "vamos naquele monstro?" (ms). */
  mobAsk?: number
  /** Seta escondida pela pessoa. */
  hidden?: boolean
  /** Último passo apresentado pelo personagem ("cap1:fome"). */
  said?: string
  /** 02/12: lições do guia que já saíram (ui/guide/lessons.ts). */
  lessons?: string[]
  /** 02/12: nível do treinador da última vez (subiu → as lições do que abriu). */
  trainer?: number
}

const KEY = "freelandoo:mm-guide:"
let who = "anon"

/** Quem joga (id da conta): cada conta tem a própria memória no aparelho. */
export function setGuideUser(id: string | number | null | undefined) {
  who = id == null || id === "" ? "anon" : String(id)
}

export function guideMemory(): GuideMemory {
  try {
    const raw = localStorage.getItem(KEY + who)
    const v = raw ? (JSON.parse(raw) as unknown) : null
    return v && typeof v === "object" ? (v as GuideMemory) : {}
  } catch {
    return {}
  }
}

export function rememberGuide(patch: Partial<GuideMemory>): GuideMemory {
  const next = { ...guideMemory(), ...patch }
  try {
    localStorage.setItem(KEY + who, JSON.stringify(next))
  } catch {
    /* modo privado: vale só nesta sessão */
  }
  return next
}

/** Pergunta do monstro: no máximo uma a cada 20 min, e só até a primeira luta. */
export const MOB_ASK_MS = 20 * 60 * 1000
export const MOB_ASK_R = 45

/** Evento para (re)abrir um tour: detail = "world" | "fight". */
export const GUIDE_TOUR = "mm:guide-tour"
