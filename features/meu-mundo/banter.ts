// features/meu-mundo/banter.ts — o personagem REAGE ao que está em volta, pela personalidade.
//
// Pedido do Alex (2026-11-10): "os nossos personagens reagem a tudo ao seu
// redor, conhecem até quem está perto; se é um Deus: olha que Deus de merda;
// olha aquele brutamontes chifrudo". Falas humanas e informais; só o bondoso é
// mais formal; o psicopata xinga e é sarcástico.
//
// Só apresentação: nada aqui muda regra, prêmio ou luta. O motor (engine/game.ts)
// e as telas avisam O QUE aconteceu (`emitBanter`); a casca do jogo escolhe a
// fala pela personalidade e mostra como card do personagem (não vai ao sino).
// Texto: ui/inbox/banter-text.json ([pt, en, es]; scripts/i18n-meu-mundo-falas-merge.js).

import type { Temper } from "./soul"
import type { CenterPlaceId } from "./types"
import TEXT from "./ui/inbox/banter-text.json"
import type { Emotion } from "./ui/portraits"
import { myClan, type Clan } from "./classes"
import { heroVoiceId } from "./engine/audio/voice"
import { TALL_NAMES } from "./gods"
import { VOICE_PT, pickFresh, pickSticky, withVariants } from "./ui/inbox/voice-pick"

const PT: Record<string, string[]> = TEXT
type Tr = (key: string, fallback: string) => string

export const MOB_TOPICS = ["mob_brute", "mob_wolf", "mob_stone", "mob_ciborgue", "mob_garras", "mob_cavaleiro"] as const
export const PLACE_TOPICS = [
  "place_food",
  "place_market",
  "place_study",
  "place_gym",
  "place_forge",
  "place_lab",
  "place_game",
  "place_arena",
  "place_church",
  "place_police",
  "place_hospital",
] as const
/** Em volta, fora dos prédios: NPC, casa (a dele e a dos outros), geladeira, carro. */
export const LIFE_TOPICS = ["see_npc", "house_mine", "house_other", "fridge", "ride_car", "ride_crash"] as const
/**
 * Dentro dos minijogos e da luta (prefixo `mg_`): quem fala é o balão do
 * minijogo (ui/inbox/minigame-banter.tsx), não o card da rua. Aqui o personagem
 * comenta o JEITO de quem joga: bateu, caiu, tá parado, tá ruim de controle.
 */
export const MINIGAME_TOPICS = ["mg_start", "mg_crash", "mg_fall", "mg_careful", "mg_good", "mg_boost", "mg_fuel", "mg_hurt", "mg_cat", "mg_bad", "mg_idle", "mg_win", "mg_lose"] as const
export const BANTER_TOPICS = ["see_god", "see_monster_char", "see_rival", "see_kin", "see_crowd", ...MOB_TOPICS, "fight_win", "fight_lose", ...PLACE_TOPICS, ...LIFE_TOPICS, ...MINIGAME_TOPICS] as const
export type BanterTopic = (typeof BANTER_TOPICS)[number]

export interface BanterEvent {
  topic: BanterTopic
  /** Nome que entra na fala ({god}): o deus ou o monstro que ele viu. */
  god?: string
  /** Quem/qual foi visto: o mesmo alvo não rende duas falas seguidas. */
  target?: string
}

const SHORT: Record<Temper, string> = {
  psicopata: "psy",
  covarde: "cow",
  comilao: "glu",
  bondoso: "kind",
  competitivo: "comp",
  preguicoso: "lazy",
  vaidoso: "vain",
  rabugento: "grump",
  palhaco: "clown",
  carente: "needy",
  paoduro: "cheap",
  fofoqueiro: "gossip",
  narcisista: "narc",
}
export const TEMPERS = Object.keys(SHORT) as Temper[]

/** Prédio do centro → assunto da fala. */
export const PLACE_TOPIC: Record<CenterPlaceId, (typeof PLACE_TOPICS)[number]> = {
  pizzaria: "place_food",
  hamburgueria: "place_food",
  supermercado: "place_market",
  universidade: "place_study",
  biblioteca: "place_study",
  escola: "place_study",
  academia: "place_gym",
  forja: "place_forge",
  arsenal: "place_forge",
  criolab: "place_lab",
  jetpack: "place_game",
  paint: "place_game",
  corrida: "place_game",
  noturno: "place_game",
  gincana: "place_game",
  boxe: "place_arena",
  laminas: "place_arena",
  igreja: "place_church",
  delegacia: "place_police",
  hospital: "place_hospital",
}
export const placeTopic = (id: string): BanterTopic | null => (Object.prototype.hasOwnProperty.call(PLACE_TOPIC, id) ? PLACE_TOPIC[id as CenterPlaceId] : null)

/**
 * Assuntos de comida: a fala muda pela CLASSE (2026-11-15, plano das expressões novas §5) — o Vampiro vive de
 * sangue (Banco de Sangue, presas), a Raposa caça (Açougue, carne). Chave `bt_<assunto>_<p>_<classe>_<n>`;
 * sem classe (deus, outros personagens) = as falas de sempre.
 */
const CLAN_TOPICS = new Set<BanterTopic>(["place_food", "fridge"])

/** As chaves de fala de um assunto para uma personalidade (`bt_<assunto>_<p>_<n>`, ou a da classe). */
export function banterKeys(topic: BanterTopic, temper: Temper, clan: Clan | null = myClan()): string[] {
  const prefix = `bt_${topic}_${SHORT[temper]}_`
  if (clan && CLAN_TOPICS.has(topic)) {
    const own = Object.keys(PT).filter((k) => k.startsWith(`${prefix}${clan}_`))
    if (own.length) return own
  }
  // 2026-11-17: era `/^d+$/` (a barra se perdeu no 7f77cdf5) e calava TODA reação fora da comida
  return Object.keys(PT).filter((k) => k.startsWith(prefix) && /^\d+$/.test(k.slice(prefix.length)))
}

/**
 * O rosto que acompanha a fala. 2026-11-15: 12 emoções — as 6 antigas + medo, susto, deboche, gargalhada,
 * fome e determinado (plano MEU MUNDO 3D/planos/2026-11-15-expressoes-novas.md §5). Sem a arte nova num
 * corpo, `emotionArt` mostra a antiga mais perto.
 */
export function banterEmotion(topic: BanterTopic, temper: Temper): Emotion {
  const mob = topic.startsWith("mob_")
  const is = (...list: BanterTopic[]) => list.includes(topic)
  const win = is("fight_win", "mg_win")
  /** Bateu, caiu, levou pancada: o susto vem antes de qualquer outra cara. */
  const shock = is("mg_crash", "mg_fall", "mg_hurt", "ride_crash")
  /** Deu ruim: bateu, caiu, apanhou, perdeu, acabou o combustível. */
  const bad = shock || is("fight_lose", "mg_lose", "mg_fuel")
  const food = is("place_food", "fridge")
  switch (temper) {
    case "psicopata":
      // regra do Alex: cara de raiva quase sempre, só ri quando ganha — o deboche é a raiva de quem zoa
      if (win) return "laughing"
      if (food) return "hungry"
      if (is("see_god", "see_monster_char", "see_rival", "see_crowd", "place_police", "place_church", "place_study", "ride_crash", "mg_idle", "mg_bad", "mg_careful")) return "smug"
      return "angry"
    case "covarde":
      if (shock) return "surprised"
      if (mob || is("see_god", "see_monster_char", "see_crowd", "place_hospital", "place_police", "place_arena", "mg_start")) return "scared"
      if (win || is("see_kin", "place_church", "place_study", "place_food", "mg_good", "house_mine", "fridge", "see_npc", "mg_cat")) return "happy"
      return "sad"
    case "comilao":
      if (shock) return "surprised"
      if (food || is("place_market")) return "hungry"
      if (win) return "laughing"
      if (bad || is("place_hospital", "mob_stone", "mob_wolf", "mg_bad")) return "sad"
      return "happy"
    case "bondoso":
      if (shock) return "surprised"
      if (mob) return "scared"
      if (bad) return "sad"
      if (is("see_kin", "see_god", "place_church", "place_lab", "house_mine", "see_npc", "mg_cat")) return "loving"
      return "happy"
    case "competitivo":
      if (win) return "laughing"
      if (bad || is("mg_bad", "mg_idle")) return "angry"
      if (is("see_rival", "mg_start", "mg_boost", "mg_careful", "place_gym", "place_arena", "mob_brute", "mob_wolf", "mob_stone")) return "determined"
      return "happy"
    case "preguicoso":
      return bad || is("place_gym", "mg_start", "mg_boost", "mg_careful") ? "tired" : "happy"
    case "vaidoso":
      return bad || mob ? "sad" : is("see_crowd", "mg_win", "fight_win") ? "loving" : "happy"
    case "rabugento":
      return is("mg_win", "fight_win") ? "happy" : "angry"
    case "palhaco":
      return is("fight_lose", "mg_lose") ? "sad" : "happy"
    case "carente":
      return bad || is("mg_idle") ? "sad" : "loving"
    case "paoduro":
      return is("place_market", "place_food", "place_forge", "mg_fuel") || bad ? "sad" : "happy"
    case "fofoqueiro":
      return bad ? "sad" : "happy"
    case "narcisista":
      return bad ? "angry" : is("see_crowd", "see_kin", "see_rival", "see_npc", "fight_win", "mg_win") ? "loving" : "happy"
  }
}

/** Uma fala para o que aconteceu (sorteio por `roll` 0–1, para dar para testar). */
export function banterLine(temper: Temper, e: BanterEvent, t: Tr, roll = Math.random()): { title: string; emotion: Emotion; voice: string[] } | null {
  const keys = banterKeys(e.topic, temper)
  if (!keys.length) return null
  // sem repetir as últimas do mesmo assunto (voice-pick.ts)
  const key = pickFresh(`bt:${e.topic}:${temper}`, keys, roll)
  const title = t(key, PT[key]?.[0] ?? key).replaceAll("{god}", e.god ?? "")
  // 08/12: a fala falada (engine/audio/voice.ts) — com {god}, o arquivo do deus/monstro visto
  return { title, emotion: banterEmotion(e.topic, temper), voice: heroVoiceId(key, temper, e.god ? (TALL_ID[e.god] ?? null) : null) }
}

/** Nome na tela → id do corpo (o arquivo de voz da fala com {god}). */
const TALL_ID: Record<string, string> = Object.fromEntries(Object.entries(TALL_NAMES).map(([id, n]) => [n, id]))

/** A frase de uma necessidade na voz da personalidade (null = a frase padrão). */
export function needVoice(need: string, temper: Temper | null | undefined, t: Tr, clan: Clan | null = myClan()): string | null {
  const key = needKey(need, temper, clan)
  return key ? t(key, PT[key]?.[0] ?? VOICE_PT[key]?.[0] ?? key) : null
}

/** A chave sorteada da necessidade (a mesma de `needVoice` enquanto o card fica: pickSticky). */
function needKey(need: string, temper: Temper | null | undefined, clan: Clan | null): string | null {
  if (!temper) return null
  // fome e despensa vazia falam pela classe (sangue × caça), quando a chave existe
  const own = clan ? `need_${need}_${SHORT[temper]}_${clan}` : null
  const base = own && PT[own] ? own : `need_${need}_${SHORT[temper]}`
  if (!PT[base]) return null
  // 2026-11-17 (Alex): a frase + 5 versões, sem repetir as últimas (a mesma enquanto o card fica)
  return pickSticky(`need:${base}`, withVariants(base))
}

/** 08/12: os arquivos da fala falada da necessidade (engine/audio/voice.ts); null = sem voz própria. */
export function needVoiceIds(need: string, temper: Temper | null | undefined, clan: Clan | null = myClan()): string[] | null {
  const key = needKey(need, temper, clan)
  return key ? heroVoiceId(key, temper) : null
}

/** A resposta do personagem a uma conversa de NPC / a um capítulo (sufixo da chave). */
export const temperSuffix = (temper: Temper) => SHORT[temper]

// ── quando ele fala (para não virar matraca) ────────────────────────────────
// 2026-12-09 (Alex): na rua falava demais — 15 min entre reações (eram 25 s),
// 1 h para repetir o assunto (eram 3 min) e 3 h para o mesmo alvo (eram 10 min).
// O minijogo segue no MINIGAME_PACE.
/** Entre duas reações quaisquer. */
export const BANTER_GAP_MS = 15 * 60_000
/** O mesmo assunto de novo. */
export const BANTER_TOPIC_MS = 60 * 60_000
/** O mesmo alvo (aquele jogador, aquele monstro, aquele prédio) de novo. */
export const BANTER_TARGET_MS = 3 * 60 * 60_000
/** Fim de luta e de partida falam sempre (é a reação que a pessoa espera). */
const ALWAYS = new Set<BanterTopic>(["fight_win", "fight_lose", "mg_win", "mg_lose"])

/** O ritmo de quem fala: `gap` entre duas falas, `topic` para repetir o assunto, `target` o alvo. */
export interface BanterPace {
  gap: number
  topic: number
  target: number
  /** Assuntos com espera própria (a bronca não pode virar ladainha). */
  slow?: Partial<Record<BanterTopic, number>>
}
export const WORLD_PACE: BanterPace = { gap: BANTER_GAP_MS, topic: BANTER_TOPIC_MS, target: BANTER_TARGET_MS }
/** Minijogo é rápido: ele fala mais, mas a bronca ("ruim de controle", "olha pra tela") demora a voltar. */
export const MINIGAME_PACE: BanterPace = { gap: 7_000, topic: 30_000, target: 30_000, slow: { mg_bad: 75_000, mg_idle: 60_000, mg_start: 0 } }
export const isMinigameTopic = (topic: BanterTopic) => topic.startsWith("mg_")

export interface BanterMemory {
  last: number
  topics: Partial<Record<BanterTopic, number>>
  targets: Record<string, number>
}
export const emptyBanterMemory = (): BanterMemory => ({ last: -Infinity, topics: {}, targets: {} })

/** Pode falar agora? Se pode, já anota na memória. */
export function banterGate(m: BanterMemory, e: BanterEvent, now: number, pace: BanterPace = WORLD_PACE): boolean {
  if (!ALWAYS.has(e.topic)) {
    if (now - m.last < pace.gap) return false
    if (now - (m.topics[e.topic] ?? -Infinity) < (pace.slow?.[e.topic] ?? pace.topic)) return false
    if (e.target && now - (m.targets[e.target] ?? -Infinity) < pace.target) return false
  }
  m.last = now
  m.topics[e.topic] = now
  if (e.target) {
    m.targets[e.target] = now
    const keys = Object.keys(m.targets)
    if (keys.length > 80) for (const k of keys.slice(0, keys.length - 80)) delete m.targets[k]
  }
  return true
}

// ── o aviso (motor e telas → casca do jogo) ─────────────────────────────────
/** Recebe os candidatos em ordem de interesse; fala o primeiro que a memória deixar. */
type Listener = (events: BanterEvent[]) => void
const listeners = new Set<Listener>()
export function emitBanter(...events: BanterEvent[]) {
  if (events.length) for (const l of listeners) l(events)
}
export function onBanter(l: Listener) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

// ── dentro dos minijogos: o que a partida avisou → o assunto da fala ────────
export type MinigameId = "corrida" | "noturno" | "jetpack" | "gincana" | "paint" | "luta"
/** O aviso do minijogo, só com o que interessa aqui (cada jogo tem o seu tipo completo). */
export interface MinigameNotice {
  kind: string
  place?: number
  best?: boolean
  mine?: boolean
  on?: boolean
}

const placeTopicOf = (place: number | undefined): BanterTopic | null => (place === 1 ? "mg_win" : place !== undefined && place >= 3 ? "mg_lose" : null)

/** Puro: o assunto de um aviso (null = ele não comenta). */
export function minigameTopic(game: MinigameId, n: MinigameNotice): BanterTopic | null {
  if (n.kind === "go") return "mg_start"
  switch (game) {
    case "corrida":
      if (n.kind === "wall") return "mg_crash"
      if (n.kind === "fell") return "mg_fall"
      if (n.kind === "pad" || n.kind === "turbo") return "mg_boost"
      if (n.kind === "lap") return n.best ? "mg_good" : null
      if (n.kind === "finish") return placeTopicOf(n.place)
      return null
    case "noturno":
      if (n.kind === "stumble") return "mg_crash"
      if (n.kind === "trick") return "mg_good"
      if (n.kind === "power" || n.kind === "smash") return "mg_boost"
      return null
    case "jetpack":
      if (n.kind === "low" || n.kind === "empty") return "mg_fuel"
      if (n.kind === "can") return "mg_good"
      return null
    case "gincana":
      if (n.kind === "hit") return "mg_crash"
      if (n.kind === "splash") return "mg_fall"
      if (n.kind === "cp") return "mg_good"
      if (n.kind === "logo") return "mg_boost"
      if (n.kind === "finish") return placeTopicOf(n.place)
      if (n.kind === "timeout") return "mg_lose"
      return null
    case "paint":
      if (n.kind === "hurt") return "mg_hurt"
      if (n.kind === "fell") return "mg_fall"
      if (n.kind === "cat") return n.mine ? "mg_cat" : null
      if (n.kind === "ko") return "mg_good"
      if (n.kind === "out") return "mg_lose"
      if (n.kind === "morkhan") return n.on && n.mine ? "mg_careful" : null
      return null
    case "luta":
      if (n.kind === "low") return "mg_hurt"
      if (n.kind === "danger") return "mg_careful"
      return null
  }
}

/** Erros seguidos que viram bronca: BAD.n em BAD.ms = "nossa, você é ruim de controle". */
export const BAD = { n: 3, ms: 25_000 } as const
const MISTAKES = new Set<BanterTopic>(["mg_crash", "mg_fall", "mg_hurt"])
export interface PlayWatch {
  mistakes: number[]
}
export const emptyPlayWatch = (): PlayWatch => ({ mistakes: [] })

/** Puro: os candidatos de um aviso, com a bronca na frente quando os erros se acumulam. */
export function minigameEvents(watch: PlayWatch, game: MinigameId, n: MinigameNotice, now: number): BanterEvent[] {
  const topic = minigameTopic(game, n)
  if (!topic) return []
  if (topic === "mg_start") watch.mistakes = []
  if (!MISTAKES.has(topic)) return [{ topic }]
  watch.mistakes = [...watch.mistakes.filter((at) => now - at < BAD.ms), now]
  return watch.mistakes.length >= BAD.n ? [{ topic: "mg_bad" }, { topic }] : [{ topic }]
}

const playWatch = emptyPlayWatch()
/** As telas dos minijogos chamam no `onNotice` (uma linha por jogo). */
export function emitMinigame(game: MinigameId, n: MinigameNotice, now = Date.now()) {
  emitBanter(...minigameEvents(playWatch, game, n, now))
}

/** Parado há IDLE_MS com a partida rodando = "olha pra tela, para de conversar aí". */
export const IDLE_MS = 9_000

// ── o rosto de quem fala (a Corrida não recebe o corpo: a casca do jogo avisa) ──
let face: string | null = null
export function setBanterBody(body: string | null) {
  face = body
}
export const banterBody = () => face

// ── o que ele VÊ (o motor chama a cada ~1,5 s; puro, para dar para testar) ──
export interface SeenPlayer {
  sid: string
  body: string
  /** distância em metros */
  d: number
}
export interface SeenMob {
  id: number
  kind: string
  d: number
}
export const SIGHT = { player: 9, mob: 16, crowd: 5 } as const

const clanOf = (body: string): "raposa" | "vampiro" | null => (body.startsWith("raposa") ? "raposa" : body.startsWith("vampir") ? "vampiro" : null)

/**
 * O que vale um comentário agora, do mais chamativo ao menos: monstro, deus,
 * jogador com corpo de monstro, multidão, povo rival, o próprio povo.
 * `names` traduz o id do corpo no nome que entra na fala.
 */
export function sightEvents(myBody: string, players: SeenPlayer[], mobs: SeenMob[], gods: readonly string[], monsters: readonly string[], names: Record<string, string>): BanterEvent[] {
  const out: BanterEvent[] = []
  const mob = mobs.filter((m) => m.d <= SIGHT.mob).sort((a, b) => a.d - b.d)[0]
  if (mob && (MOB_TOPICS as readonly string[]).includes(`mob_${mob.kind}`)) out.push({ topic: `mob_${mob.kind}` as BanterTopic, target: `mob:${mob.id}` })
  const near = players.filter((p) => p.d <= SIGHT.player).sort((a, b) => a.d - b.d)
  const god = near.find((p) => gods.includes(p.body))
  if (god) out.push({ topic: "see_god", god: names[god.body] ?? god.body, target: `p:${god.sid}` })
  const monster = near.find((p) => monsters.includes(p.body))
  if (monster) out.push({ topic: "see_monster_char", god: names[monster.body] ?? monster.body, target: `p:${monster.sid}` })
  if (near.length >= SIGHT.crowd) out.push({ topic: "see_crowd" })
  const mine = clanOf(myBody)
  if (mine) {
    const rival = near.find((p) => clanOf(p.body) && clanOf(p.body) !== mine)
    if (rival) out.push({ topic: "see_rival", target: `p:${rival.sid}` })
    const kin = near.find((p) => clanOf(p.body) === mine)
    if (kin) out.push({ topic: "see_kin", target: `p:${kin.sid}` })
  }
  return out
}
