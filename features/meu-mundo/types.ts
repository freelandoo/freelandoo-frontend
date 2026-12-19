// features/meu-mundo/types.ts
//
// Contrato do bairro do Meu Mundo 3D. É exatamente a forma que o servidor
// devolve (`GET /meu-mundo/admin/neighborhood`). Desde o mm3d-02 o bairro é
// PERSISTENTE (mig 291): quem mora em cada casa vem do banco. Posição e
// orientação dos lotes e a lista de obstáculos de colisão vêm do servidor;
// ruas e casas são desenhadas pelo cliente a partir do layout.

import type { LifeSoul } from "./soul"
import { TALL_BODIES, YOUNG_BODIES, type TallBody, type YoungBody } from "./gods"
import { CLAN_BODIES, type ClanBody } from "./classes"
import type { NpcBody } from "./npc-bodies"
import { MONSTER_BODIES, type MonsterBody } from "./monster-bodies"
import { LINE_BODIES, type LineBody } from "./clan-lines"

export type Vec2 = { x: number; z: number }

export interface Lot {
  /** Estável: "lot-01" … "lot-20". */
  id: string
  number: number
  side: "north" | "east" | "south" | "west"
  position: Vec2
  /** A FRENTE da casa é o -Z local; esta rotação a vira para a rua. */
  rotationY: number
  width: number
  depth: number
  houseId: string
}

export interface House {
  /** Estável: "house-01" … "house-20". */
  id: string
  lotId: string
  /** Nível CONFIRMADO no servidor (01–10). */
  level: number
  /** Revisão do nível: só uma revisão maior substitui a atual. */
  levelRev?: number
  /** Variação visual estável (cores e detalhes). */
  variant: number
  /** Nome público do titular; null = casa disponível. Nunca e-mail ou id. */
  ownerName: string | null
  /** A casa é do jogador que está vendo. */
  isMine: boolean
}

/** Obstáculo de colisão (retângulo girado no plano XZ), vindo do servidor. */
export interface Box2Def {
  x: number
  z: number
  hx: number
  hz: number
  rot: number
  h: number
  /** Presente nas caixas da CASA: número do lote (trocadas quando o nível muda). */
  lot?: number
}

/**
 * Um nível de casa do catálogo do servidor (src/utils/meuMundoHouses.js).
 * Coordenadas LOCAIS do lote (metros, frente no -Z). O cliente nunca inventa
 * caminho de modelo: o asset vem daqui, com nome versionado por hash.
 */
export interface HouseLevelDef {
  level: number
  id: string
  available: boolean
  kind: "builtin" | "glb" | "missing"
  /** Arquivo de runtime (relativo a houseCatalog.basePath). null no 01 e no indisponível. */
  asset: string | null
  thumb: string | null
  size?: { width: number; depth: number; height: number }
  extent?: { minX: number; maxX: number; minZ: number; maxZ: number }
  /** Onde a origem do modelo (frente dos degraus, eixo do caminho) fica no lote. */
  origin?: Vec2
  door?: Vec2
  /** Fim do caminho que vem da calçada. */
  pathEnd?: Vec2
  /** [x, z, hx, hz, altura] — retângulos alinhados ao lote. */
  colliders?: [number, number, number, number, number][]
  /** Saídas de vapor [x, y, z] no quadro do lote (mm3d-51; chaminés do modelo). */
  vents?: [number, number, number][]
  bytes?: number
}

export interface HouseCatalog {
  assetVersion: string
  basePath: string
  levels: HouseLevelDef[]
}

/** Configuração do lote (coordenadas LOCAIS, metros, frente no -Z). */
export interface LotPlan {
  width: number
  depth: number
  setbacks: { front: number; side: number; back: number }
  /** Meio da fachada da casa: as casas maiores crescem daqui para trás e para os lados. */
  houseFront: Vec2
  /** Onde o lote encontra a calçada. */
  access: Vec2
  sign: Vec2
  hedge: { thickness: number; height: number; frontGap: number }
  tree: Vec2 & { scale: number }
  flowers: Vec2
  /** Casa nível 01 (medidas fixas). */
  house: { width: number; depth: number; height: number; pathWidth: number; stepDepth: number; stepWidth: number }
  /** Espaço máximo para as casas futuras. */
  buildable: { minX: number; maxX: number; minZ: number; maxZ: number }
}

/** [x, z, escala] */
export type TreeAt = [number, number, number]

/** Medidas do bairro (anel, calçadas, cerca, portão, gramado). */
export interface NeighborhoodDims {
  ring: number
  roadHalf: number
  sidewalk: number
  lotFront: number
  hedge: number
  gateX: number
  exitZ: number
  exitEnd: number
  innerWalk: number
  plazaTrees: TreeAt[]
  plazaFlowers: [number, number][]
  cornerTrees: TreeAt[]
  outerTrees: TreeAt[]
  /** mm3d-50: Aurion no meio e os outros deuses em púlpitos (ausente = backend anterior: canteiro). */
  statues?: StatueDef[]
  /** mm3d-50: as quatro pracinhas do gramado (piso, canteiro, bancos e poste). */
  square?: { r: number; bed: number; bench: number }
  squares?: [number, number][]
  /** gacha-v1b: a Fonte do Éter no meio de uma pracinha (no lugar da caldeira; r/h = bacia, radius = alcance do "Convocar"). */
  fountain?: Vec2 & { id: string; r: number; h: number; radius: number }
}

/** Lore v2 N3: um lado da corrida das estátuas (mL entregues, meta, estágio 0–4, cheia). */
export interface StatueWireSide {
  d: number
  g: number
  s: number
  f: boolean
}
/** Lore v2 N3: a corrida das estátuas como chega pelo socket (`mm:statue`) e pela sala (`statue`). */
export interface StatueWire {
  week: string
  raposa: StatueWireSide
  vampiro: StatueWireSide
}

/** Estátua de um deus (mm3d-50, src/utils/meuMundoStatues.js). Frente no −Z local. */
export interface StatueDef {
  id: string
  x: number
  z: number
  rot: number
  /** Altura da estátua em metros (o modelo tem 1 m). */
  height: number
  /** "none" = em cima da base de outra estátua (só a altura). */
  base: { kind: "pedestal" | "pulpit" | "none"; r: number; h: number }
}

/** Modelos publicados das estátuas (pipeline/publish_estatuas.py); null = só as bases. */
export interface StatueAssets {
  version: string
  basePath: string
  models: Record<string, string>
}

export interface Neighborhood {
  id: string
  name: string
  layout: "ring-20"
  /** Versão do desenho (2 = terrenos 18 × 24, mm3d-03). Ausente = mm3d-02. */
  layoutVersion?: number
  lotPlan?: LotPlan
  dims?: NeighborhoodDims
  capacity: number
  /** Titulares do bairro (permanentes; não confundir com quem está online). */
  residents: number
  lots: Lot[]
  houses: House[]
  spawn: Vec2 & { rotationY: number }
  exit: Vec2 & { id: string; label: string }
  /** A MESMA lista que a sala multiplayer usa para validar o movimento. */
  obstacles: Box2Def[]
  /** Catálogo dos níveis 01–10 (mm3d-06). Ausente = backend anterior: só o 01. */
  houseCatalog?: HouseCatalog
  statueAssets?: StatueAssets | null
  limit: number
  /** Lore v2 C1: a classe do bairro (null = bairro antigo sem classe). */
  clan?: "raposa" | "vampiro" | null
  /** Lore v2 C1: o vizinho da praça (Vizinha nas Matas, Vizinho na Cidade Baixa). */
  npcs?: StreetNpc[]
  /** Lore v2 C1: placa que se lê (o pedestal vazio da Cidade Baixa); `text` = chave de i18n. */
  signs?: StreetSign[]
}

export interface StreetSign {
  id: string
  text: string
  /** C3: a placa guarda um texto do Arquivo para ler ali (o livro do Ninho) */
  archive?: string
  x: number
  z: number
  radius: number
}

// 2026-11-14: o personagem padrão (normal/slim/fat/strong, pintável) e a feminina saíram; "ekaterina" = a personagem Ekaterina.
// mm3d-50: os deuses (gods.ts) — corpo e personagem com o mesmo id.
// mm3d-58: os corpos das classes (classes.ts) — a sala manda; nunca se escolhem direto.
/**
 * Monstros com corpo de avatar (2026-11-02: o Brutamontes, minotauro do Alex com o
 * machado). Também é personagem de teste de administrador, então está em BODY_IDS.
 */
export type MobBody = "brutamontes"
/** 22/11: + os NPCs (npc-bodies.ts) — corpo para desenhar, nunca de jogador (fora de BODY_IDS). */
/** 25/11: + os corpos JOVENS (gods.ts YOUNG_BODIES) — o servidor manda até a virada para adulto. */
/** 04/12: + os monstros dos Domínios v3 (monster-bodies.ts) — desenho e personagem de teste do admin. */
/** 05/12: + as linhas de corpo das classes (clan-lines.ts) — jovem e adulto, personagem de jogador. */
export type BodyId = "sergio" | "ekaterina" | TallBody | ClanBody | MobBody | NpcBody | YoungBody | MonsterBody | LineBody
// 04/12: + os monstros v3, personagem de teste do admin (sem eles a sala desenhava o Sergio no lugar)
export const BODY_IDS: BodyId[] = ["sergio", "ekaterina", ...TALL_BODIES, ...CLAN_BODIES, "brutamontes", ...YOUNG_BODIES, ...MONSTER_BODIES, ...LINE_BODIES]

export interface SeatReservation {
  name: string
  sessionId: string
  roomId: string
  processId: string
  [k: string]: unknown
}

export interface MultiplayerSession {
  wsPath: string
  /** Servidores do jogo (S4): `wss://<servidor>/mm-ws` absoluto; sem ele, backend público + wsPath. */
  endpoint?: string
  reservation: SeatReservation
  sceneKey?: string
}

/** Lugar numa sala do Paint (mm3d-35): POST /center/paint. */
/** Lugar na próxima largada da corrida em grupo (mm3d-39b): POST /center/corrida. */
export interface CorridaSession {
  multiplayer: MultiplayerSession
}

/** Lugar na próxima largada do Rolê Noturno em grupo (mm3d-42): POST /center/noturno. */
export interface NoturnoSession {
  multiplayer: MultiplayerSession
}

/** Lugar na próxima largada da Gincana em grupo (mm3d-47): POST /center/gincana. */
export interface GincanaSession {
  multiplayer: MultiplayerSession
}

export interface PaintSession {
  multiplayer: MultiplayerSession
  mode: "solo" | "1v1" | "2v2" | "3v3"
}

/** Lugar numa sala do jetpack (mm3d-63): POST /center/jetpack (grupo ou sozinho). */
export interface JetpackSession {
  multiplayer: MultiplayerSession
}

export interface NeighborhoodPayload {
  scene?: "neighborhood"
  /** Em que sala a reserva vale ("nb:<id>"). */
  sceneKey?: string
  release: string
  demo: boolean
  environment: string
  neighborhood: Neighborhood
  me: {
    name: string
    body: BodyId
    /** Cores do personagem (mm3d-36): código look; "" = visual próprio. */
    look?: string
    house: number
    newResidence: boolean
    home: Vec2 & { rotationY: number }
    /** Na rua de OUTRO bairro, por visita. */
    visitor?: boolean
    /** Casa que este jogador pode visitar aqui (visita ativa). */
    visiting?: { house: number; hostName: string } | null
    homeNeighborhood?: boolean
  }
  motion: { walkSpeed: number; runSpeed: number }
  multiplayer: MultiplayerSession | { error: string } | null
  visits?: VisitState
  life?: LifeSummary | null
}

// ═══ Vida do hóspede (mm3d-13) ══════════════════════════════════════════════
// Espelho do snapshot de freelandoo-backend/src/utils/meuMundoLife.js. Os
// cards (fase seguinte) leem GET /meu-mundo/admin/life; o payload de entrada
// traz só o hóspede e a carteira.

export type LifeTrained = "intelligence" | "strength" | "speed"
/** mm3d-59: os atributos de prática (B7: + acurácia, que ainda nada treina). */
export type PracticeAttr = "strength" | "intelligence" | "dexterity" | "speed" | "accuracy" | "vigor"

export type LifeActivity = "idle" | "lying" | "sleeping" | "studying" | "training" | "working" | "hospital" | "praying" | "jail"

export interface LifeCharacter {
  /** CLASSE (10/12/2026): quem é este personagem; `rank` = classe do indivíduo (E … divine = "Mítica"). */
  identity?: { rank?: string | null } & Record<string, unknown>
  generation: number
  bornAt: string
  deathSeen: boolean
  status: "alive" | "hospital" | "dead"
  deathCause: string | null
  diedAt: string | null
  /**
   * Morto (mm3d-34): velhice = a Freelandoo paga o funeral e o novo hóspede
   * herda 20% do pico; outra causa = o jogador paga e não há herança. null = vivo.
   */
  afterlife?: {
    natural: boolean
    funeral: { coins: number; paidBy: "freelandoo" | "player" }
    inherit: Record<LifeTrained, number> | null
  } | null
  personality: Record<"discipline" | "anxiety" | "optimism" | "appetite" | "resilience" | "metabolism", number>
  /** mm3d-72: personalidade nova, afeto, gosta/odeia, desejo e apelidos. Servidor antigo não manda. */
  soul?: LifeSoul
  /** T3/B7 (migs 334/335): poder gravado pelo servidor (regra única power/power.ts, soma do permanente). Servidor antigo não manda. */
  power?: number | null
  vitals: Record<"energy" | "satiety" | "mood" | "stress" | "health" | "vitality", number>
  /** `bodyHint` = leitura do físico (slim/normal/fat/strong); não é mais corpo de avatar (2026-11-14). */
  body: { heightM: number; weightKg: number; fatPct: number; leanKg: number; bodyHint: string }
  /** Inteligência, força e velocidade 0–1000 (a fertilidade saiu do jogo em 10/12/2026). */
  attributes: Record<"intelligence" | "strength" | "speed", number> & {
    /** mm3d-59: destreza (0–1000). Servidor antigo não manda. */
    dexterity?: number
    /** B7 (mig 334): acurácia (0–1000), nasce em 0; entra no Poder. Servidor antigo não manda. */
    accuracy?: number
    /** 2026-12-03: vigor = pontos de HP dos minijogos (cada ponto = +1 de vida máxima). Servidor antigo não manda. */
    vigor?: number
    /** Maior valor já alcançado e o piso que não se perde mais (0–1000). */
    peaks: Record<LifeTrained, number> & { dexterity?: number; accuracy?: number; vigor?: number }
    floors: Record<LifeTrained, number> & { dexterity?: number; accuracy?: number; vigor?: number }
    /** mm3d-59: orçamento de prática do dia (pontos-base gastos / teto). */
    budgetToday?: Partial<Record<PracticeAttr, { used: number; cap: number }>>
    /** Horas que ainda rendem hoje (estudo e treino têm teto por dia). */
    usefulToday: Record<"studying" | "training", { done: number; cap: number }>
  }
  /**
   * D8/D9/D10 (apresentação 05): glicemia, pressão, IMC, diabetes e pressão alta saíram
   * da tela e da regra (o servidor ainda manda os campos velhos para cliente antigo).
   * toxicity = Corrosão e cardiac = Desgaste na tela.
   */
  health: {
    /** VS1 (2026-11-14): a Cinza no sangue (0–100) = a exposição acumulada. Servidor antigo não manda. */
    cinza?: number
    toxicity: number
    cardiac: number
    diet: number
    awakeHours: number
  }
  activity: {
    kind: LifeActivity
    startedAt: string
    until: string | null
    remainingH: number | null
    inBed: boolean
    /** Onde treina/estuda (mm3d-37b): academia, universidade, biblioteca ou escola. */
    place?: string | null
    resume: { kind: LifeActivity; until: string; place?: string | null } | null
  }
  effects: { id: string; remainingH: number }[]
  /** Refeições de hoje (mm3d-28): aceitas de 2 h antes a 2 h depois; "late" = penalidade correndo. */
  meals: LifeMeal[]
  /** A refeição que um prato atenderia agora (pode ser de ontem, atrasada). */
  pendingMeal?: LifeMeal | null
  sleep?: { awakeHours: number; warnAt: number }
  /** Horas críticas acumuladas (o que separa um dia ruim de negligência). */
  exposure?: Record<"hunger" | "sleep" | "stress" | "health", number>
  /** Orçamento de vida em dias equivalentes (1 por dia bem cuidado). */
  life?: { budgetDays: number; wearDays: number; leftDays: number; wearRate: number }
  /** mm3d-58: jovem → adulto (o modelo da classe muda). Idade + treino; anabolizante adianta. */
  /** Crescer (2026-11-02): adulto com 1 mês de idade E força/inteligência no alvo (ganho desde que nasceu). */
  growth?: {
    stage: "young" | "adult"
    from: string
    at: string | null
    ageDays: number
    minDays: number
    target: { strength: number; intelligence: number }
    gained: { strength: number; intelligence: number }
    pct: number
  }
  /** Fôlego de corrida: segundos cheios e segundos para encher. `spent` = sem energia, não corre. */
  stamina?: { maxS: number; refillS: number; spent?: boolean }
  /**
   * SEM ENERGIA (03/12/2026, mig 478): zerou acordado — não luta nem entra em minijogo, vai para casa,
   * anda devagar e perde saúde até dormir. `grace` = lutas que o café ainda dá. null = normal.
   */
  spent?: { at: string; grace: number; coffee: boolean; coffeeFights: number } | null
  /**
   * IDADE PELA EXPERIÊNCIA (03/12/2026): dias de vida + vitórias ÷ dayWins. Adulto em adultAt, velho em
   * oldAt (perto da morte); selo de qualidade = chegou a velho com ≥ dayWins vitórias por dia.
   */
  age?: { stage: "young" | "adult" | "old"; days: number; wins: number; adultAt: number; oldAt: number; dayWins: number; quality: boolean; oldSince: string | null; final: boolean }
  /** LONGEVIDADE (status premium, 10/12/2026): o servidor decide; a página Vida só desenha. Servidor antigo não manda. */
  longevity?: LifeLongevity
  /** Necessidades de agora, da mais urgente para a mais leve. */
  needs?: LifeNeed[]
  /** VS1 (2026-11-14): males com nome do mundo, o grave primeiro (o servidor decide). Servidor antigo não manda. */
  ailments?: LifeAilment[]
  today: { day: string; score: number; label: "otima" | "boa" | "regular" | "ruim" | "critica"; hours: Record<LifeActivity, number> }
  /** Ritmo de caminhada: 1 normal, 0,7 cansado, 0,42 exausto. */
  pace: number
}

/** Os 7 Domínios, na ordem do `need` (a mesma dos frutos ancestrais). */
export type FruitDomain = "floresta" | "canion" | "gelo" | "fabrica" | "vulcao" | "orbital" | "vermelha"

/**
 * LONGEVIDADE (status premium, 10/12/2026; regra em meuMundoLife.js LONGEVITY): dias em "idade pela
 * experiência". `original` = base da espécie × vigor de nascença; `expected` = original × (1 + frutos) − perda;
 * `remaining` = faixa estimada (nunca o dia); `history` = [dia, expectativa, idade natural, perda] por dia fechado.
 */
export interface LifeLongevity {
  base: number
  vigor: number
  /** CLASSE do personagem (10/12/2026; substitui o vigorTier): E … divine, dá a faixa do vigor. */
  rank?: string | null
  fruitsPct: number
  lossDays: number
  original: number
  expected: number
  modifier: number
  age: number
  oldAt: number
  remaining: [number, number]
  dev: number
  fruits: Record<FruitDomain, number | null>
  fruitPct: Record<FruitDomain, number>
  history: [string, number, number, number][]
}

export type LifeMealState = "eaten" | "missed" | "open" | "partial" | "late" | "upcoming"

export interface LifeMeal {
  at: number
  id?: string
  opensAt?: string
  closesAt?: string
  penaltyEndsAt?: string
  credit?: number
  state: LifeMealState
}

/** VS1/VS3: ids neutros; o nome sai da classe (ui/status/life-voice.ts: Raposa = chama, Vampiro = sangue). */
export type LifeAilmentId = "cinza" | "corrosao" | "desgaste" | "exausto" | "doente" | "lesao"
export type LifeAilment = { id: LifeAilmentId; level: 1 | 2 }
export type LifeNeedId = "hospital" | "unwell" | "exhausted" | "starving" | "hungry" | "sleep" | "tired" | "stressed" | "aging" | "fridge_empty" | "spent" | "old"

/** level: 1 emergência, 2 saúde/exaustão, 3 fome intensa, 4 sono, 5 leves. */
export interface LifeNeed {
  id: LifeNeedId
  level: number
  hours?: number
  meal?: number | null
  /** spent: lutas que o café ainda dá */
  grace?: number
}

/** Estoque da geladeira (mig 301): itemId → quantidade. */
export type FridgeStock = Record<string, number>

export interface LifeSummary {
  now: string
  /** Geladeira (mm3d-28). */
  fridge?: FridgeStock
  character: LifeCharacter
  /** Moedas do jogo; `polens` (mm3d-30) = Poléns da carteira oficial, null = indisponível agora. */
  wallet: { coins: number; polens?: number | null }
  /** O que a sala desenha: o corpo do personagem ativo. */
  avatar?: BodyId
  /** 03/12: o que o personagem ativo come (null = tudo). Servidor antigo não manda (undefined). */
  diet?: Diet | null
}


export type LifeItemKind = "food" | "drink" | "supplement" | "medicine" | "stimulant" | "anabolic"

/** Item do catálogo (fonte: ITEMS em meuMundoLife.js). */
export interface LifeItem {
  id: string
  kind: LifeItemKind
  name: string
  price: number
  kcal: number
  sat: number
  sugar: number
  sodium: number
  nutri: number
  protein: number
  mood: number
  energy: number
  stress: number
  tox: number
  effect: { id: string; hours: number } | null
  /** Saúde na hora (comida natural, mm3d-36m). */
  heal?: number
  /** Crédito de refeição (1 quita; fração = lanche; 0 não conta). */
  meal?: number
  /** VS5 (2026-11-15): de quem é — "carne" (Raposa), "sangue" (Vampiro), "deus" (03/12, o banquete do Céu), null = de todos. Servidor antigo não manda. */
  diet?: Diet | null
  /** 17/11: classe de raridade (E…S), mesma escala das armas. Servidor antigo não manda. */
  rank?: "E" | "D" | "C" | "B" | "A" | "S" | "SS" | "SSR" | "legendary" | "divine"
  /** G2 (18/12): false = nenhuma loja vende (a comida fraca só cai). */
  shop?: boolean
  /** G2: comida fraca (Carne seca / Sangue velho / Migalhas do banquete). */
  weak?: boolean
}

export interface LifeDay {
  day: string
  closed: boolean
  hours: Record<LifeActivity, number>
  mealsEaten: number
  mealsMissed: number
  healthy: number
  junk: number
  avgMood: number | null
  minHealth: number
  maxStress: number
  coins: number
  condition: { score: number; label: LifeCharacter["today"]["label"] }
}

export interface LifeEvent {
  at: string
  kind: string
  data: Record<string, unknown>
}

/** B10: um aparelho/curso (meuMundoLife.js STATIONS). `min[i]` = atributo para o nível i+1; `mul[i]` = rendimento. */
export interface LifeStationDef {
  kind: "training" | "studying"
  attr: "strength" | "speed" | "intelligence" | null
  places: string[]
  maxTier: number
  placeMax: Record<string, number> | null
  min: number[]
  mul: number[]
}

/** GET /meu-mundo/admin/life */
export interface LifeFull extends LifeSummary {
  days: LifeDay[]
  events: LifeEvent[]
  catalog: {
    items: LifeItem[]
    activityHours: Record<string, [number, number]>
    /** B10: aparelhos e cursos por nível (servidor antigo não manda). */
    stations?: Record<string, LifeStationDef>
    attributes: { max: number; usefulH: Record<"studying" | "training", number>; floor: Record<LifeTrained, number> }
    clock: { offsetMin: number; meals: number[]; beforeH: number; afterH: number; penaltyH: number }
    mealPenalty?: Record<"satiety" | "energy" | "stress" | "health", number>
    /** Cardápio de cada restaurante do centro (mm3d-37c) e onde se compra para a geladeira. */
    menus?: Record<string, string[]>
    marketPlace?: string
  }
}

// ═══ Interiores (mm3d-09) ═══════════════════════════════════════════════════
/** `rubber` = piso de academia (mm3d-37). */
export type FloorMat = "wood" | "tile" | "carpet" | "stone" | "rubber"

export interface InteriorRoom {
  id: string
  name: string
  mat: FloorMat
  x0: number
  z0: number
  x1: number
  z1: number
  outdoor?: boolean
  /** Cela da delegacia (mm3d-37): fechada pela grade. */
  cell?: boolean
}

export interface InteriorWall {
  x: number
  z: number
  hx: number
  hz: number
  /** Altura relativa ao piso. */
  h: number
  kind: "ext" | "int" | "facade" | "rail"
}

export interface InteriorFurniture {
  t: string
  x: number
  z: number
  /** Giro em graus (múltiplos de 90). */
  r: number
  w?: number
  d?: number
  h?: number
  /** mm3d-37: o que se faz ali (sobrepõe o do tipo) e o NPC sentado. */
  use?: string
  npc?: string
  /** Salão do Hall da Fama (mm3d-48): qual dos Sete está no pedestal. */
  hero?: string
}

export interface InteriorFloor {
  y: number
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
  rooms: InteriorRoom[]
  walls: InteriorWall[]
  windows: { x: number; z: number; axis: "x" | "z"; inward: number }[]
  /** Laje (andares de cima): os cômodos menos o vão da escada. */
  slabs: { x0: number; z0: number; x1: number; z1: number; mat: FloorMat }[] | null
  furniture: InteriorFurniture[]
  /** A MESMA lista que a sala da casa usa (h absoluto, para a câmera). */
  boxes: Box2Def[]
}

export interface InteriorStair {
  x0: number
  x1: number
  z0: number
  z1: number
  dir: "+z" | "-z" | "+x" | "-x"
  from: number
  to: number
}

export interface InteriorSeat {
  id: string
  floor: number
  x: number
  z: number
  facing: number
  stand: Vec2
  kind: string
  /** mm3d-37: assento de estudar, rezar ou falar com o vendedor. */
  use?: PlaceUse
}

/** 03/12: quem come o quê — Raposa e humanos carne; Vampiro e monstros sangue; deuses o banquete do Céu. */
export type Diet = "carne" | "sangue" | "deus"

/** O que se faz num ponto de um prédio do centro (mm3d-37). */
export type PlaceUse = "train" | "study" | "pray" | "order" | "market" | "seller" | "police" | "forge" | "refine" | "armory" | "weapons" | "cryo" | "lab" | "summon" | "mix" | "tickets"

/** O vendedor do centro (mm3d-37e): GET /meu-mundo/admin/shop. */
export interface ShopCatalog {
  coins: number | null
  house: { level: number; paint: string } | null
  houses: { level: number; price: number; current: boolean }[]
  paints: { id: string; hex: string; price: number; owned: boolean }[]
}

/** Ponto de uso (mm3d-37): onde a pessoa fica, olhando para o móvel. */
export interface InteriorSpot {
  id: string
  floor: number
  x: number
  z: number
  facing: number
  use: PlaceUse
  /** Movimento de quem usa (academia: run, squat, punch…). */
  anim: string | null
  kind: string
  center: Vec2
  /** 03/12: o caixa do Empório vende a comida de uma dieta. */
  diet?: Diet
}

/** NPC do prédio (mm3d-37): atendente em pé ou o vendedor sentado. */
export interface InteriorNpc {
  role: string
  floor: number
  x: number
  z: number
  facing: number
  pose: "sit" | "stand"
  /** Lore v2 F4: o NPC conversa ("Falar" → talk:<id>). */
  talk?: string
  /** 22/11: corpo do NPC (npc-bodies.ts); sem = o do papel (NPC_LOOK de place-game.ts). */
  body?: string
}

/** Lore v2 F4: NPC parado na rua/praça (colisão vem na lista de obstáculos do servidor). */
export interface StreetNpc {
  id: string
  x: number
  z: number
  facing: number
  body: BodyId
  radius: number
  /** lore v2 C2: em pé em cima de um pedestal (altura da base, m); sem = no chão */
  y?: number
  /** lore v2 C2: só aparece de noite (18h–6h, Brasília); sem = sempre */
  hours?: "night"
}

/** Lugar de deitar numa cama (mm3d-13): o personagem fica no chão, no ponto; a pose traz a altura do colchão. */
export interface InteriorBed {
  id: string
  floor: number
  x: number
  z: number
  facing: number
  stand: Vec2
  kind: string
}

/** Geladeira (mm3d-28): onde a pessoa fica para abrir; `center`/`r` = o móvel. */
export interface InteriorFridge {
  id: string
  floor: number
  x: number
  z: number
  facing: number
  center: Vec2
  r: number
}

export interface InteriorDef {
  level: number
  version: string
  name: string
  floors: InteriorFloor[]
  stairs: InteriorStair[]
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
  seats: InteriorSeat[]
  seatTop: number
  /** mm3d-13 — ausente em backend antigo. */
  beds?: InteriorBed[]
  /** mm3d-28: ponto em pé em frente a cada geladeira, olhando para ela. */
  fridges?: InteriorFridge[]
  /** mm3d-37: pontos de uso, NPCs e o tema de cores do prédio. */
  spots?: InteriorSpot[]
  npcs?: InteriorNpc[]
  theme?: string | null
  bedTop?: number
  /** Medidas-padrão de cada tipo de móvel (largura, profundidade, altura). */
  furnitureTypes: Record<string, { w: number; d: number; h: number }>
  entry: Vec2 & { facing: number; floor: number }
  exit: Vec2 & { radius: number; floor: number }
  door: Vec2 & { w: number }
}

export interface HousePayload {
  scene: "house"
  sceneKey: string
  release: string
  environment: string
  house: {
    id: string
    number: number
    level: number
    ownerName: string
    neighborhoodName: string
    isMine: boolean
  }
  interior: InteriorDef
  me: { name: string; body: BodyId; look?: string; role: "owner" | "guest" }
  motion: { walkSpeed: number; runSpeed: number }
  multiplayer: MultiplayerSession | { error: string } | null
  visits?: VisitState
  life?: LifeSummary | null
}

// ═══ Centro da cidade (mm3d-17) ═════════════════════════════════════════════
// Espelho de freelandoo-backend/src/utils/meuMundoCenter.js (a planta é a
// mesma para todas as salas; o cliente desenha a partir dela).
export type CenterPlaceId =
  | "pizzaria"
  | "hamburgueria"
  | "supermercado"
  | "universidade"
  | "biblioteca"
  | "escola"
  | "academia"
  | "forja"
  | "arsenal"
  | "criolab"
  | "jetpack"
  | "paint"
  | "corrida"
  | "noturno"
  | "boxe"
  | "gincana"
  | "laminas"
  | "igreja"
  | "delegacia"
  | "hospital"

export interface CenterPlace {
  id: CenterPlaceId
  zone: "comercial" | "educacional" | "atividades" | "civica"
  /** Chave de tradução do nome (namespace MeuMundo). */
  nameKey: string
  rect: { x0: number; x1: number; z0: number; z1: number }
  size: { w: number; d: number; h: number; peak: number }
  center: Vec2
  /** "rot" = prédio girado (hospital, mm3d-26): `rect` é só a caixa que o envolve. */
  front: "n" | "s" | "e" | "w" | "rot"
  /** Giro do modelo (frente no -Z local). */
  rotationY: number
  /** Origem do modelo: meio da fachada, no chão. */
  origin: Vec2
  model: { width: number; depth: number; doorX: number }
  door: Vec2 & { width: number }
  entry: Vec2 & { facing: number }
  interact: Vec2 & { radius: number }
  return: Vec2 & { facing: number }
  /** Interior futuro ("interior:<id>"). */
  destination: string
  /** false nesta entrega: nenhum interior existe ainda. */
  available: boolean
  /** Minijogo em grupo: até N na mesma partida (mm3d-21, jetpack = 4). */
  party?: number
}

export interface CenterSpot {
  x: number
  z: number
  facing: number
}

/** 03/12: portão de um Domínio no muro do centro (arco a 1,4 m da cerca; pilares a ±span ao longo do muro). */
export interface CenterGate extends Vec2 {
  id: string
  domain: string
  /** 1 = o primeiro da travessia. */
  order: number
  side: "n" | "s" | "e" | "w"
  /** Para onde o arco olha (para dentro da cidade). */
  facing: number
  radius: number
  span: number
  h: number
  nameKey: string
}

export interface CenterLayout {
  id: string
  version: number
  capacity: number
  dims: {
    plaza: number
    ring: number
    roadHalf: number
    sidewalk: number
    cornerR: number
    ringIn: number
    ringOut: number
    outerWalk: number
    front: number
    bound: number
    avenue: { z: number; half: number; x0: number; x1: number }
    portalX: number
    planter: { half: number; h: number; from: number; to: number }
    bollard: number
  }
  places: CenterPlace[]
  plaza: {
    id: "praca"
    nameKey: string
    half: number
    monument: Vec2 & { radius: number; h: number }
    /** mm3d-50: Morkhan e a fera sobre o monumento (ausente = a fonte antiga). */
    statues?: StatueDef[]
    trees: [number, number, number][]
    benches: [number, number, number][]
    lamps: [number, number][]
    flowers: [number, number][]
    planters: { x: number; z: number; hx: number; hz: number; rot: number }[]
    bollards: [number, number][]
  }
  crosswalks: { x: number; z: number; axis: "x" | "z" }[]
  parking: { id: string; rect: [number, number, number, number]; slots: CenterSpot[] }[]
  streetLamps: [number, number][]
  streetTrees: [number, number, number][]
  /** Chão extra girado (pátio, pista e calçada do hospital, mm3d-26). w = X local, d = Z local. */
  grounds?: { kind: "pave" | "asphalt" | "walk" | "mark"; x: number; z: number; w: number; d: number; rot: number }[]
  /** Objetos parados com modelo próprio (ambulância). */
  props?: { id: string; x: number; z: number; facing: number }[]
  /** Interiores que abrem (destino "interior:<id>", mm3d-26: o hospital). */
  /** Só o hospital vem no payload; os outros prédios são buscados ao entrar (mm3d-37). */
  interiors?: { hospital?: InteriorDef }
  statueAssets?: StatueAssets | null
  arrival: CenterSpot
  portal: Vec2 & { id: string; radius: number; nameKey: string }
  /** 03/12: os portões dos Domínios no muro da cidade (um por Domínio, `order` = ordem da travessia). */
  domainGates?: CenterGate[]
  /** Lore v2 F4: os NPCs da praça. */
  npcs?: StreetNpc[]
  obstacles: Box2Def[]
  limit: number
  /** Modelos publicados (null = só os blocos de reserva). */
  assets: {
    version: string
    basePath: string
    places: Partial<Record<CenterPlaceId, string>>
    props?: Record<string, string>
    /** mm3d-53: por prédio, engrenagens que giram [x, y, z, raio, espessura, rad/s, eixo 0 x|1 y|2 z] e saídas de vapor [x, y, z], no quadro do modelo. */
    fx?: Partial<Record<CenterPlaceId, { gears: number[][]; vents: number[][] }>>
  } | null
}

export interface CenterPayload {
  scene: "center"
  /** "center:<id da sala>" */
  sceneKey: string
  release: string
  environment: string
  center: CenterLayout
  /** house = vaga nesta sala (definida ao entrar); driving = veículo que veio junto. */
  me: { name: string; body: BodyId; look?: string; house: number; driving: number; visitor?: boolean }
  motion: { walkSpeed: number; runSpeed: number }
  multiplayer: MultiplayerSession | { error: string } | null
  visits?: VisitState
  life?: LifeSummary | null
}

/** GET /meu-mundo/hospital (mm3d-26). */
export interface HospitalInfo {
  interior: InteriorDef
  /** Leito do usuário na enfermaria (sempre o mesmo para a mesma pessoa). */
  bed: string
  /** Saúde a partir da qual a vida dá alta. */
  dischargeAt: number
  life: LifeSummary
}

export type ScenePayload = (NeighborhoodPayload & { scene?: "neighborhood" }) | HousePayload | CenterPayload

export interface VisitPublic {
  id: string
  status: "pending" | "active"
  hostName: string
  guestName: string
  house: number
  neighborhoodName: string
  expiresAt: string
  expiresIn: number
  role?: "host" | "guest"
}

export interface VisitState {
  outgoing: VisitPublic | null
  incoming: VisitPublic[]
  /** S8: `otherServer` = o outro lado está noutro servidor do jogo. */
  active: (VisitPublic & { role: "host" | "guest"; otherServer?: OtherServer }) | null
  rules: { inviteTtlMs: number; disconnectGraceMs: number }
}

/** Estado da casa de um lote: o confirmado pelo servidor × o que está na tela. */
export interface HouseVisual {
  lot: number
  confirmed: number
  shown: number
  status: "ok" | "loading" | "error"
  /** 0–1 durante o download do modelo. */
  progress?: number
}

export type NetStatus = "connecting" | "online" | "reconnecting" | "offline" | "replaced" | "moved"

/** O que o jogador pode acionar quando está perto. */
export type Interactable =
  | { kind: "house"; id: string; x: number; z: number; radius: number; lot: Lot; house: House }
  | { kind: "exit"; id: string; x: number; z: number; radius: number; label: string }
  | { kind: "door"; id: string; x: number; z: number; radius: number }
  | { kind: "seat"; id: string; x: number; z: number; radius: number; seat: InteriorSeat }
  | { kind: "bed"; id: string; x: number; z: number; radius: number; bed: InteriorBed }
  // Geladeira da casa (mm3d-28): só o titular abre.
  | { kind: "fridge"; id: string; x: number; z: number; radius: number; fridge: InteriorFridge }
  // Carro (mm3d-11): entrar no próprio carro / sair dirigindo.
  // Veículo livre para "Usar" (mm3d-14): vid = id do veículo, vkind = modalidade.
  | { kind: "car"; id: string; x: number; z: number; radius: number; lot: number; vid: number; vkind: "car" | "bike" | "skate" | "skates" }
  | { kind: "car-exit"; id: string; x: number; z: number; radius: number }
  // Centro (mm3d-17): entrada de um estabelecimento ("Em breve") e o portal de volta.
  | { kind: "place"; id: string; x: number; z: number; radius: number; place: CenterPlace }
  // Ponto de uso dentro de um prédio do centro (mm3d-37).
  | { kind: "spot"; id: string; x: number; z: number; radius: number; spot: InteriorSpot }
  | { kind: "portal"; id: string; x: number; z: number; radius: number }
  // 03/12: o portão de um Domínio no muro da cidade (abre o mapa daquele Domínio, ou a recusa).
  | { kind: "domains"; id: string; x: number; z: number; radius: number; domain: string; order: number }
  // gacha-v1b: a Fonte do Éter (abre as Convocações).
  | { kind: "fountain"; id: string; x: number; z: number; radius: number }
  // Lore v2 F4: conversar com um NPC (rua ou prédio).
  | { kind: "npc"; id: string; x: number; z: number; radius: number; npc: string }
  // Lore v2 C1: ler uma placa (texto do cenário, `qw_*`).
  | { kind: "sign"; id: string; x: number; z: number; radius: number; text: string; archive?: string }
  // Lore v2 N3: a estátua do deus (Aurion no bairro, Morkhan na praça) — abre a entrega do domingo.
  | { kind: "statue"; id: string; x: number; z: number; radius: number; god: "aurion" | "morkhan" }
  // Monstro de uma invasão (mm3d-48b): o portal aos pés dele leva à Arena das Lâminas.
  | { kind: "monster"; id: string; x: number; z: number; radius: number; mobId: number; mobKind: "cavaleiro" | "wolf" | "ciborgue" | "garras" | "brute" | "stone" }

export interface GameStats {
  /** Carros desenhados no bairro (mm3d-11). */
  cars?: number
  fps: number
  frameMs: number | null
  meshes: number
  activeMeshes: number
  materials: number
  drawCalls: number | null
  webgl: number
  liveGames: number
  /** Posição do personagem (metros). */
  x: number
  z: number
  /** Avatares com esqueleto e animação próprios na cena (local + remotos). */
  avatars: number
  /** Níveis de casa com modelo na GPU agora. */
  houseModels: number[]
  /** Qualidade em uso (mm3d-19): perfil e resolução de desenho (pixels por pixel CSS). */
  quality?: "low" | "mid" | "high"
  renderScale?: number
  /** Dirigindo (mm3d-12): telemetria do SEU carro, só no painel técnico. */
  car?: {
    kmh: number
    gear: number
    steerDeg: number
    slip: number
    betaDeg: number
    drifting: boolean
    contacts: number
    handbrake: number
    /** Distância entre a sua previsão e a posição confirmada pela sala (m). */
    serverErr: number
  } | null
}

// ═══ mm3d-30: sino, correio interno, itens e as duas moedas ════════════════
/** Moeda de um produto: as do jogo ou Poléns (a moeda paga da Freelandoo). */
export type Currency = "coins" | "polens"

/** "dm" (mm3d-33) é só do aparelho: mensagem 1:1 que chegou jogando — não vai ao sino. */
export type NoticeKind = "need" | "life" | "gift" | "official" | "promo" | "purchase" | "dm"

export interface MailGift {
  /** "character" = personagem novo na cápsula. "skin" = valor de carta antiga (antes dos personagens): o servidor entrega como character. */
  type: "item" | "skin" | "coins" | "character"
  id: string
  qty: number
}

/** Uma linha do histórico do sino (tb_mm_notice). */
export interface MMNotice {
  id: string
  kind: NoticeKind
  /** need: id da necessidade · life: evento · gift/official/promo · purchase: polens_credited */
  code: string
  /** 1 = mais urgente */
  priority: number
  data: { hours?: number; title?: string; polens?: number; gift?: MailGift; generation?: number; from?: string; conversationId?: string; paidBy?: "freelandoo" | "player"; coins?: number; minutes?: number; reason?: string; wish?: string; emotion?: string; /** fala do personagem: o assunto (cada assunto tem a própria espera) */ topic?: string; /** B8: desafio do Hall */ name?: string; seat?: number | null; seatWon?: number | null; /** lore v2 N2: néctar da semana (mL) */ ml?: number; week?: string; /** legend-v1: o minijogo do prêmio Lendário */ game?: string; qty?: number; /** 08/12: a fala falada (ids de engine/audio/voice.ts) */ voice?: string[] }
  mailId: string | null
  createdAt: string
  read: boolean
}

export type MailKind = "gift" | "official" | "promo" | "receipt"

/** Uma carta do correio interno (tb_mm_mail). Título/texto oficiais vêm do admin (não traduzem). */
export interface MMMail {
  id: string
  kind: MailKind
  title: string
  body: string
  data: { from?: string; polens?: number; product?: string | null; session?: string }
  gift: MailGift | null
  claimedAt: string | null
  claimResult: (MailGift & { where: string; alreadyOwned?: boolean }) | null
  createdAt: string
  read: boolean
}

export interface InboxCounts {
  notices: number
  mail: number
  gifts: number
}

export type NoticeFilter = "all" | "unread" | "character" | "rewards" | "official"
export type MailTab = "all" | "gift" | "official" | "promo" | "receipt"

export type VehicleKind = "car" | "bike" | "skate" | "skates"

export interface InventoryResult extends LifeSummary {
  /** catálogo da vida (nomes, tipo, efeitos) para os slots da geladeira */
  items: LifeItem[]
  inventory: {
    vehicles: { kind: VehicleKind; where: "spot" | "street" | "house" }[]
    house: { level: number; lot: number; neighborhood: string } | null
    recentGifts: { gift: MailGift; claimedAt: string }[]
  }
}

/** Os dois saldos. `polens: null` = indisponível agora (nunca um zero inventado). */
export interface Wallets {
  coins: number
  polens: number | null
}

/** Pacote da Loja de Polén (GET /polens/products). */
export interface PolenProduct {
  id: string
  name: string
  description?: string | null
  price_cents: number
  polens_amount: number
  bonus_polens: number
  image_url?: string | null
}

/**
 * Card de perfil de outro jogador (mm3d-31, GET /players/:session). Projeção
 * pública do perfil-conta de quem foi TOCADO; `unavailable` (bloqueio, conta
 * bloqueada) traz só o nome que a sala já mostra.
 */
export interface PlayerProfile {
  sessionId: string
  name: string | null
  online: boolean
  unavailable: boolean
  profileId?: string
  displayName?: string | null
  username?: string | null
  avatarUrl?: string | null
  coverUrl?: string | null
  /** "Município, UF" do perfil (null = a pessoa não preencheu) */
  city?: string | null
  posts?: number
  followers?: number
  following?: number
  ratings?: { count: number; avg: number }
  isFollowing?: boolean
  /** perfil-conta de quem olha: o "ator" do Seguir */
  viewerProfileId?: string | null
  /** T3 (mig 334): poder do hóspede dele (null = sem hóspede ainda) */
  power?: number | null
}

// ═══ B3 (mig 340): PERSONAGENS (cada um com certidão e vida próprias) ═══════════════════════════
export type CharacterStatus = "alive" | "capsule" | "dead" | "fused"

/** Um personagem (o ativo ou um da cápsula), como GET /characters devolve. */
export interface CharacterSummary {
  id: string
  serial: number
  serialText: string
  certCode: string
  status: CharacterStatus
  species: string | null
  sex: "m" | "f"
  body: BodyId
  height: number
  stage: "young" | "adult"
  adult: boolean
  activeDays: number
  /** Dias treinados com a pessoa (sem os 15 anos de chegada); a mistura pede 1 ou mais. */
  trainedDays?: number
  /** 03/12/2026: idade pela experiência — velho (perto da morte), selo de qualidade e morto guardado pela Nívea. Servidor antigo não manda. */
  age?: { stage: "young" | "adult" | "old"; quality: boolean; final: boolean }
  /** 03/12/2026: a nota dele na mistura (selo 15%, velho 5%, longe da morte 2,5%). */
  mixGrade?: "quality" | "old" | "young"
  lifeLeftDays: number
  lineage: number
  origin: string
  /** Runas v2 F6: convocado no Laboratório — número de série da espécie ("Íris nº 3"). */
  summonSeries?: number | null
  /** CLASSE do personagem (10/12/2026): E … divine ("Mítica"). */
  rank?: string | null
  petName: string | null
  temper: string | null
  attrs: Record<string, number>
  peaks: Record<string, number>
  power: number | null
  frozenAt: string | null
  bornAt: string | null
  /** Quantas misturas tem a linha dele (0 = nunca misturado). */
  mixCount?: number
}

/**
 * O Laboratório de Criogenia (refeito em 02/12/2026): freezer, mistura, "Usar fragmentos" e a loja de
 * fragmentos. Embrião, genética, acelerador e Cápsula saíram do jogo. Preços em Esmeralda; admin = grátis.
 */
export interface CharacterLab {
  free: boolean
  /** Quanto o primeiro da mistura passa de cada atributo (0,2). */
  inherit?: number
  /** Os jogáveis por fragmento: quanto tem, quanto desperta, preço e quanto ainda compra hoje. */
  fragments?: FragmentOffer[]
  fragDaily?: number
  fragBatch?: number[]
}

/** Um personagem na loja de fragmentos do Laboratório (tudo vem do servidor). */
export interface FragmentOffer {
  species: string
  kind: "special" | "god"
  /** O fragmento (`frag_personagem_<id>` / `frag_deus_<id>`). */
  item: string
  /** Quantos despertam o personagem (especial 200, deus 250). */
  need: number
  have: number
  /** Esmeralda por fragmento (0 = admin). */
  price: number
  /** Quantos ainda pode comprar hoje. */
  left: number
}

export interface CharactersResult extends LifeSummary {
  characters: { list: CharacterSummary[]; capsule: { used: number; slots: number }; species: string[]; lab?: CharacterLab }
  avatar?: BodyId
  height?: number
  swapped?: { from: string; to: string }
  fused?: { child: string; certCode?: string; species: string; sex: "m" | "f"; inherited: Record<string, number>; temper?: string | null; active?: boolean; rank?: CharacterRankRecord | null }
  repeat?: boolean
  granted?: string[]
  /** "Usar fragmentos": quem despertou (e saiu andando). */
  summoned?: { id: string; species: string; used: number; rank?: string | null } | null
}

export interface CertificateParent {
  serialText: string
  certCode: string
  species: string | null
  sex: "m" | "f" | null
  lineage: number
  status: CharacterStatus
  parents: CertificateParent[]
}

/** 09/11: a mistura que gerou o personagem (certidão). */
export interface CertificateMixSide {
  kind: "character" | "genetics"
  serial?: number
  serialText?: string
  certCode?: string
  species: string | null
  sex: "m" | "f" | null
  power?: number
  temper: string | null
  name?: string | null
  /** CLASSE (10/12/2026) de cada pai na hora da mistura. */
  rank?: string | null
}
/** Resultado fixo (09/11): o primeiro ("a") passa personalidade e 20% dos atributos; `species` = de quem veio a espécie escolhida. */
export interface CertificateMix {
  count: number
  a: CertificateMixSide
  b: CertificateMixSide
  first: "a"
  species: "a" | "b"
  temper: string | null
}

export interface CharacterCertificate {
  serial: number
  serialText: string
  species: string | null
  sex: "m" | "f"
  name: string | null
  owner: string | null
  bornAt: string | null
  status: CharacterStatus
  diedAt: string | null
  deathCause: string | null
  origin: string
  /** Runas v2 F6: convocado no Laboratório — número de série da espécie. */
  summonSeries?: number | null
  lineage: number
  stage: "young" | "adult"
  activeDays: number
  height: number
  genetics: { seed: number; personality: Record<string, number>; temper: string | null; attrs: Record<string, number>; birthHeight: number; inherited?: Record<string, number>; legacy?: boolean; mix?: CertificateMix; rank?: CharacterRankRecord | null }
  peaks: Record<string, number>
  parents: CertificateParent[]
  /** CLASSE do personagem (10/12/2026). */
  rank?: string | null
  /** Registro de compra e venda (mig 490, só cresce): só apelido do jogo, data, tipo e valor. */
  trades?: CertificateTrade[]
}

/** Uma linha do registro de compra e venda. `price` = Marcos (marks) ou centavos (brl). */
export interface CertificateTrade {
  kind: "sale" | "refund" | "admin"
  at: string
  currency: "marks" | "brl"
  price: number
  from: string | null
  to: string | null
}

/** CLASSE gravada na genética (10/12/2026): `origin` summon | grant | mix | legacy; na mistura, a base (maior dos pais) e se subiu. */
export interface CharacterRankRecord {
  id: string
  origin: string
  base?: string
  up?: boolean
  chance?: number
  at?: string
}

/** S8: servidor do jogo em que a outra pessoa está (visita, convite de visita). */
export interface OtherServer {
  id: string
  nome: string
  url: string | null
  endpoint: string | null
  situacao: string
  precisa_convite: boolean
  pode_entrar: boolean
}
