// features/meu-mundo/soul.ts — a "alma" do hóspede na tela (mm3d-72).
//
// A regra é do servidor (freelandoo-backend/src/utils/meuMundoSoul.js): aqui só
// os nomes e as frases. Pedido do Alex (2026-11-07): personalidade (psicopata,
// covarde, comilão, bondoso, competitivo), quanto ele gosta do dono, o que mais
// gosta e mais odeia, e o apelido com que ele chama o dono. Desde 2026-11-15 há
// mais oito só de voz (preguiçoso, narcisista…): mudam as falas (banter.ts), não
// a luta; o servidor só deixa nascer as que já têm falas (BORN_TEMPERS).

import { myClan, myDiet, type Clan } from "./classes"

export type Temper =
  | "psicopata"
  | "covarde"
  | "comilao"
  | "bondoso"
  | "competitivo"
  | "preguicoso"
  | "vaidoso"
  | "rabugento"
  | "palhaco"
  | "carente"
  | "paoduro"
  | "fofoqueiro"
  | "narcisista"
export type SoulAct = "training" | "studying" | "working" | "praying" | "sleeping" | "fight" | "minigame"
export type WishId = "fight" | "home_night" | "eat_more" | "fav_food" | "pray" | "rest" | "minigame"

export interface LifeSoul {
  temper: Temper
  /** 0 sem teto. */
  affection: number
  likes: { food: string; act: SoulAct }
  hates: { food: string; act: SoulAct }
  /** Apelido que o dono deu ao hóspede. */
  petName: string | null
  /** Como ele chama o dono agora (o servidor decide pelo afeto). */
  call: { kind: "nick" } | { kind: "like"; food: string } | { kind: "hate"; food: string }
  wish: { id: WishId; until: string } | null
  /** Apelido que o dono escolheu para si (tb_mm_player); null = ainda não escolheu. */
  nickname: string | null
  /** Quanto o afeto mudou nesta leitura. */
  felt?: number
}

/** A partir daqui ele chama o dono pelo que mais gosta (espelho de AFFECTION.NAME_AT). */
export const AFFECTION_NAME_AT = 200

type Tr = (key: string, fallback: string) => string

export const TEMPER_COLOR: Record<Temper, string> = {
  psicopata: "#FF2E4D",
  covarde: "#9FB4FF",
  comilao: "#FFB13B",
  bondoso: "#7CFFB2",
  competitivo: "#FFE45C",
  preguicoso: "#B8A98F",
  vaidoso: "#FF8AD8",
  rabugento: "#9C8C7A",
  palhaco: "#FF7A3D",
  carente: "#FF9EB5",
  paoduro: "#7FD36B",
  fofoqueiro: "#C08BFF",
  narcisista: "#FFD700",
}

export function temperLabel(x: Temper, t: Tr) {
  return {
    psicopata: t("soulPsycho", "Psicopata"),
    covarde: t("soulCoward", "Covarde"),
    comilao: t("soulGlutton", "Comilão"),
    bondoso: t("soulKind", "Bondoso"),
    competitivo: t("soulCompetitive", "Competitivo"),
    preguicoso: t("soulLazy", "Preguiçoso"),
    vaidoso: t("soulVain", "Vaidoso"),
    rabugento: t("soulGrumpy", "Rabugento"),
    palhaco: t("soulClown", "Palhaço"),
    carente: t("soulNeedy", "Carente"),
    paoduro: t("soulCheap", "Pão-duro"),
    fofoqueiro: t("soulGossip", "Fofoqueiro"),
    narcisista: t("soulNarcissist", "Narcisista"),
  }[x]
}

export function temperLine(x: Temper, t: Tr) {
  return {
    psicopata: t("soulPsychoLine", "Ataca às vezes sem querer e entra em luta só de passar perto. Contra inimigo bem mais forte, solta o Poder Máximo três vezes."),
    covarde: t("soulCowardLine", "Às vezes recusa lutas e às vezes desiste no meio. De noite prefere ficar em casa."),
    comilao: t("soulGluttonLine", "Quer comer mais do que o normal e fica feliz com qualquer lanche."),
    bondoso: t("soulKindLine", "Gosta de cuidar, rezar e descansar. Fica magoado fácil."),
    competitivo: t("soulCompetitiveLine", "Quer ficar indo nos minijogos e lutar para ganhar."),
    preguicoso: t("soulLazyLine", "Reclama de tudo que dá trabalho e só pensa em sentar."),
    vaidoso: t("soulVainLine", "Só pensa no cabelo, na roupa e no próprio reflexo."),
    rabugento: t("soulGrumpyLine", "Reclama de tudo e de todos. No tempo dele era melhor."),
    palhaco: t("soulClownLine", "Faz piada de tudo, principalmente da própria desgraça."),
    carente: t("soulNeedyLine", "Quer a atenção e o carinho do treinador o tempo todo."),
    paoduro: t("soulCheapLine", "Sofre com cada moeda gasta e acha tudo caro."),
    fofoqueiro: t("soulGossipLine", "Sabe da vida de todo mundo e conta tudo."),
    narcisista: t("soulNarcissistLine", "Só fala de si mesmo e passa cantada em todo adulto que vê."),
  }[x]
}

/** VS5: o par de sangue de cada comida (o Vampiro gosta e chama pelo nome do par). */
const BLOOD_SHORT: Record<string, [string, string]> = {
  salmao_legumes: ["soulFoodSalmon_vampiro", "Bolsa de sangue"],
  frango_salada: ["soulFoodChicken_vampiro", "Sangue de cervo"],
  prato_integral: ["soulFoodWholegrain_vampiro", "Caldo de sangue"],
  bowl_frutas: ["soulFoodFruit_vampiro", "Ameixinha"],
  omelete_legumes: ["soulFoodOmelette_vampiro", "Chouriço"],
  iogurte_aveia: ["soulFoodYogurt_vampiro", "Pudim"],
  sopa_legumes: ["soulFoodSoup_vampiro", "Sopa escura"],
  prato_feito: ["soulFoodPF_vampiro", "Prato da madrugada"],
  hamburguer: ["soulFoodBurger_vampiro", "Torta de sangue"],
  pizza: ["soulFoodPizza_vampiro", "Pão de sangue"],
  cachorro_quente: ["soulFoodHotdog_vampiro", "Morcela"],
  coxinha: ["soulFoodCoxinha_vampiro", "Bolinho de sangue"],
  chocolate: ["soulFoodChocolate_vampiro", "Bala de sangue"],
  miojo: ["soulFoodNoodles_vampiro", "Caldo ralo"],
  salgadinho: ["soulFoodChips_vampiro", "Lascas"],
  biscoito_recheado: ["soulFoodCookie_vampiro", "Biscoito de sangue"],
  refrigerante: ["soulFoodSoda_vampiro", "Soda de sangue"],
}

/** 03/12: o par do Céu de cada comida (o deus gosta e chama pelo nome do banquete). */
const GOD_SHORT: Record<string, [string, string]> = {
  salmao_legumes: ["soulFoodSalmon_deus", "Ambrosia"],
  frango_salada: ["soulFoodChicken_deus", "Faisão"],
  prato_integral: ["soulFoodWholegrain_deus", "Prato dourado"],
  bowl_frutas: ["soulFoodFruit_deus", "Figo de ouro"],
  omelete_legumes: ["soulFoodOmelette_deus", "Ovo de fênix"],
  iogurte_aveia: ["soulFoodYogurt_deus", "Creme de nuvem"],
  sopa_legumes: ["soulFoodSoup_deus", "Sopa de estrelas"],
  prato_feito: ["soulFoodPF_deus", "Banquete"],
  hamburguer: ["soulFoodBurger_deus", "Torta celeste"],
  pizza: ["soulFoodPizza_deus", "Pernil dourado"],
  cachorro_quente: ["soulFoodHotdog_deus", "Espeto do trovão"],
  coxinha: ["soulFoodCoxinha_deus", "Bolinho de ambrosia"],
  chocolate: ["soulFoodChocolate_deus", "Doce de ouro"],
  miojo: ["soulFoodNoodles_deus", "Caldo de nuvem"],
  salgadinho: ["soulFoodChips_deus", "Lascas de ouro"],
  biscoito_recheado: ["soulFoodCookie_deus", "Biscoito de estrela"],
  refrigerante: ["soulFoodSoda_deus", "Espumante"],
}

/** Nome curto da comida (é também o apelido que ele usa: "Ei, Bolinho!"); o Vampiro diz o par de sangue,
 * o deus o do Céu (03/12: a dieta do personagem ativo, vinda do servidor; sem ela, a da classe). */
export function foodShort(id: string, t: Tr, clan: Clan | null = myClan()) {
  const d = myDiet()
  const diet = d !== undefined ? d : clan === "vampiro" ? "sangue" : null
  const pair = diet === "deus" ? GOD_SHORT[id] : diet === "sangue" ? BLOOD_SHORT[id] : null
  if (pair) return t(pair[0], pair[1])
  const m: Record<string, [string, string]> = {
    salmao_legumes: ["soulFoodSalmon", "Truta"],
    frango_salada: ["soulFoodChicken", "Coelho"],
    prato_integral: ["soulFoodWholegrain", "Prato da toca"],
    bowl_frutas: ["soulFoodFruit", "Amora"],
    omelete_legumes: ["soulFoodOmelette", "Ovinho"],
    iogurte_aveia: ["soulFoodYogurt", "Mingau"],
    sopa_legumes: ["soulFoodSoup", "Sopinha"],
    prato_feito: ["soulFoodPF", "Prato do caçador"],
    hamburguer: ["soulFoodBurger", "Empadão"],
    pizza: ["soulFoodPizza", "Costela"],
    cachorro_quente: ["soulFoodHotdog", "Linguiça"],
    coxinha: ["soulFoodCoxinha", "Bolinho"],
    chocolate: ["soulFoodChocolate", "Mel"],
    miojo: ["soulFoodNoodles", "Caldo"],
    salgadinho: ["soulFoodChips", "Pururuca"],
    biscoito_recheado: ["soulFoodCookie", "Biscoito"],
    refrigerante: ["soulFoodSoda", "Sidra"],
    agua_coco: ["soulFoodCoconut", "Água da fonte"],
  }
  const e = m[id]
  return e ? t(e[0], e[1]) : id
}

export function actLabel(a: SoulAct, t: Tr) {
  return {
    training: t("soulActTraining", "Treinar"),
    studying: t("soulActStudying", "Estudar"),
    working: t("soulActWorking", "Trabalhar"),
    praying: t("soulActPraying", "Rezar"),
    sleeping: t("soulActSleeping", "Dormir"),
    fight: t("soulActFight", "Lutar"),
    minigame: t("soulActMinigame", "Minijogos"),
  }[a]
}

/** Como ele chama o dono agora: o apelido escolhido, ou o que mais gosta/odeia. */
export function callName(s: LifeSoul | null | undefined, t: Tr, clan: Clan | null = myClan()) {
  if (!s) return ""
  if (s.call.kind === "like" || s.call.kind === "hate") return foodShort(s.call.food, t, clan)
  return s.nickname || ""
}

/** O que ele quer (o desejo em curso). */
export function wishLine(id: WishId, t: Tr) {
  return {
    fight: t("soulWishFight", "Quero lutar!"),
    home_night: t("soulWishHome", "Ficou de noite. Melhor nem sairmos de casa hoje."),
    eat_more: t("soulWishEat", "Me dá alguma coisa pra comer?"),
    fav_food: t("soulWishFav", "Tô com vontade da minha comida favorita!"),
    pray: t("soulWishPray", "Vamos na igreja rezar um pouco?"),
    rest: t("soulWishRest", "Queria descansar um pouco."),
    minigame: t("soulWishMinigame", "Bora jogar um minijogo? Quero ganhar!"),
  }[id]
}

// ── a alma de agora, para quem não recebe o aviso "life" (a rua, mob-encounter.tsx) ──
let current: LifeSoul | null = null
/** A casca do jogo grava a cada "life". */
export function setCurrentSoul(s: LifeSoul | null) {
  current = s
}
export function currentSoul() {
  return current
}

/**
 * mm3d-72 (regra do Alex): o COVARDE às vezes recusa a luta na rua. Quanto mais
 * ele gosta do dono, menor a chance (afeto 0: 40%; 100: 20%; 300: 10%).
 */
export const COWARD_REFUSE = { p: 0.4, affHalf: 100 }
export function cowardRefuses(s: LifeSoul | null, roll = Math.random()) {
  if (!s || s.temper !== "covarde") return false
  return roll < COWARD_REFUSE.p / (1 + Math.max(0, s.affection) / COWARD_REFUSE.affHalf)
}
