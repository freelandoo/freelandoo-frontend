// features/meu-mundo/laminas/sim/fight.ts — ARENA DAS LÂMINAS (mm3d-48a): a regra da luta.
//
// Luta de espada contra a máquina (pedido do Alex, 29/10): o jogador anda,
// ataca em combo de 3 golpes e esquiva; cada inimigo é uma máquina de
// estados com AVISO antes de cada golpe (o anel vermelho no chão) e brecha
// depois dele. Tudo em passo fixo de 1/60 s e sorteio com semente, para a
// mesma regra poder rodar na sala depois (como a Gincana e o Paint).
//
// Atributos da vida (0–1000) pesam com teto: força = dano (0,85×–1,35×),
// velocidade = ritmo de ataque e passada, inteligência = aviso mais longo
// (até +35%). Sem atributos, todos valem 300.
// mm3d-59: DESTREZA = economia de fôlego (até 15% no ataque e na esquiva),
// recuperação depois do golpe até 10% menor e 30% do peso no ranque do golpe
// (a regra ÚNICA de golpe superior: inteligência 70% + destreza 30%).
//
// Coordenadas: x/z no chão, centro da arena na origem; rumo 0 = +z.

export const DT = 1 / 60
/** Raio do chão de luta (m). */
export const ARENA_R = 11
export const PLAYER_R = 0.45

// Lore v2 (F1, 2026-11-10): ids renomeados — `cavaleiro` (o Soldado de Pedra/Cavaleiro Dourado, ex-"soldier"),
// `ciborgue` (ex-"golem"), `garras` (ex-"harpy") e o novo `stone` (o Golem de Pedra, que antes
// dividia o id com o Soldado). O servidor ainda aceita os ids antigos (LEGACY_MOB_KIND).
export type MobKind = "cavaleiro" | "wolf" | "ciborgue" | "garras" | "brute" | "stone"
export const MOB_KINDS: MobKind[] = ["cavaleiro", "wolf", "ciborgue", "garras", "brute", "stone"]
/** Ids de antes da F1 → os de agora (aparelho com página antiga, recibos e troféus gravados). */
export const LEGACY_MOB_KIND: Record<string, MobKind> = { soldier: "cavaleiro", golem: "ciborgue", harpy: "garras" }
export const mobKindOf = (k: unknown): MobKind | null => {
  const id = typeof k === "string" ? (LEGACY_MOB_KIND[k] ?? k) : ""
  return (MOB_KINDS as string[]).includes(id) ? (id as MobKind) : null
}

export interface Stats {
  strength: number
  speed: number
  intelligence: number
  dexterity: number
  /** 2026-12-03: pontos de HP que os minijogos dão (cada ponto = +1 de vida máxima). Ausente = 0. */
  vigor?: number
}
/** Vida a mais pelo vigor (inteira; nunca negativa). */
export const vigorHp = (s: { vigor?: number } | null | undefined) => Math.max(0, Math.round(Number(s?.vigor) || 0))
const BASE_STATS: Stats = { strength: 300, speed: 300, intelligence: 300, dexterity: 300 }

// ── o jogador ──────────────────────────────────────────────────────────────
/** Golpe do combo: duração, instante do corte, alcance, abertura (rad), dano, avanço (m/s até o corte). */
export interface Swing {
  dur: number
  hitAt: number
  range: number
  arc: number
  dmg: number
  lunge: number
}
/** Três golpes (gancho = corte, direto = corte de volta, o terceiro é o forte). Tempos no ritmo 1. */
export const COMBO: Swing[] = [
  { dur: 0.62, hitAt: 0.29, range: 2.1, arc: 1.9, dmg: 14, lunge: 2.2 },
  { dur: 0.66, hitAt: 0.31, range: 2.1, arc: 1.9, dmg: 16, lunge: 2.2 },
  { dur: 0.86, hitAt: 0.42, range: 2.4, arc: 2.4, dmg: 26, lunge: 3.2 },
]
/**
 * MAGA (raposa, pedido do Alex em 2026-11-01: "os magos soltam bolas de
 * fogo"): o golpe não corta — no instante do disparo sai uma BOLA DE FOGO
 * que voa até o inimigo (mira automática dentro de `arc`) e explode ao tocar;
 * a terceira é a grande, que explode em área. Mesmos tempos do combo.
 */
export const MAGE_COMBO: Swing[] = [
  { dur: 0.62, hitAt: 0.29, range: 10, arc: 1.2, dmg: 12, lunge: 0 },
  { dur: 0.66, hitAt: 0.31, range: 10, arc: 1.2, dmg: 14, lunge: 0 },
  { dur: 0.86, hitAt: 0.42, range: 11, arc: 1.4, dmg: 24, lunge: 0 },
]
export const SHOT = { speed: 15, radius: 0.45, blast: 2.0, y: 1.25 }
export interface Shot {
  id: number
  x: number
  y: number
  z: number
  dx: number
  dz: number
  left: number
  dmg: number
  heavy: boolean
  rank: Rank
}

/**
 * RANQUES (pedido do Alex em 2026-11-01): cada ATACAR sorteia um golpe C, B, A
 * ou S. O normal (C) é o mais comum; o S é raro, dá muito mais dano e é o mais
 * brilhante. Treinar INTELIGÊNCIA (0–1000) puxa a sorte para os fortes.
 * `slot` = qual dos 3 tempos/alcances do combo o golpe usa.
 */
export const RANKS = ["C", "B", "A", "S"] as const
export type Rank = 0 | 1 | 2 | 3
export const RANK = {
  /** Peso no sorteio com inteligência 0 e com 1000 (interpolado). */
  weight0: [64, 24, 9, 3],
  weight1: [34, 30, 22, 14],
  dmg: [1, 1.3, 1.7, 2.6],
  slot: [0, 1, 2, 2],
  /** Mais devagar no S (a preparação do golpe especial). */
  durK: [1, 1, 1, 1.15],
}
/** Chance de cada ranque: inteligência (70%) e destreza (30%), 0–1000. Sem destreza = só a inteligência. */
export function rankOdds(intelligence: number, dexterity: number = intelligence): number[] {
  const k = 0.7 * clamp(intelligence / 1000, 0, 1) + 0.3 * clamp(dexterity / 1000, 0, 1)
  const w = RANK.weight0.map((a, i) => a + (RANK.weight1[i] - a) * k)
  const sum = w.reduce((a, b) => a + b, 0)
  return w.map((x) => x / sum)
}
/** Golpes seguidos antes de voltar à guarda. */
const MAX_CHAIN = 3

/** Apertou de novo até isto depois do corte: o próximo golpe do combo encadeia. */
const CHAIN_AFTER = 0.05
const DODGE = { dur: 0.46, iframeFrom: 0.04, iframeTo: 0.36, speed: 8.2, stam: 24 }
const PLAYER = { hp: 100, walk: 3.4, run: 5.6, stam: 100, stamRegen: 30, attackStam: 9, hurt: 0.32, heavyHurt: 0.7 }

export type PlayerState = "idle" | "attack" | "dodge" | "hurt" | "down" | "win" | "power" | "skill"

/**
 * PODER (pedido do Alex em 2026-11-01: "poderes que brilham desde o chão"):
 * a barra enche com os acertos; cheia, o poder da classe. Durante ele quem
 * joga não leva dano. Maga = explosão de fogo em volta (área); lâmina =
 * golpe de sangue à frente que devolve vida.
 * 2026-11-03 (combate premium): carga mais longa (1,6 s, dispara em 0,85 s)
 * e recarga de SKILLS.ult.cd depois de usar.
 */
export const POWER = { max: 100, perHit: 14, perHeavy: 22, dur: 1.6, fireAt: 0.85, mageR: 4.6, mageDmg: 46, bladeRange: 4.8, bladeArc: 2.0, bladeDmg: 42, heal: 22 }

/**
 * HABILIDADES (pedido do Alex, 2026-11-03 — "combate mobile RPG premium"):
 * números num lugar só. Todas contam no servidor (a gravação re-simula).
 *  - slash  CORTE MÁGICO: lâmina de luz curva que sai à frente, atravessa e
 *           acerta cada inimigo uma vez no caminho;
 *  - dash   INVESTIDA RELÂMPAGO: avanço rápido na direção do joystick (sem
 *           direção = para o alvo), sem levar golpe, acerta quem encostar;
 *  - shield ESCUDO DE LUZ: cúpula por `dur` s que corta `cut` do dano e
 *           impede a queda (não trava o movimento);
 *  - ult    recarga do PODER depois de usar (a barra continua enchendo).
 */
export const SKILLS = {
  slash: { cd: 8, dur: 0.55, fireAt: 0.22, speed: 17, range: 7.5, width: 1.7, dmg: 30 },
  dash: { cd: 6, dur: 0.3, dist: 5.4, width: 0.9, dmg: 14 },
  shield: { cd: 18, dur: 4, cut: 0.7 },
  ult: { cd: 12 },
}
export type SkillId = "slash" | "dash" | "shield"
/** Recarga restante de cada habilidade (s). */
export interface Cooldowns {
  slash: number
  dash: number
  shield: number
  ult: number
  /** Show na luta (16/12): recarga do pulo. */
  jump: number
}

/**
 * PULO (Show na luta, Alex 16/12/2026: "mais mobilidade, pulos"): sobe `h` m e volta em `dur` s,
 * anda no ar como no chão, recarga `cd` s e gasta `stam` de fôlego. Acima de `over` m passa por
 * cima do que corre no chão (golpe de ÁREA e raio reto); golpe de perto (cone) pega no ar.
 * Atacar no ar = MERGULHO: desce a `plunge` m/s e o pouso bate em volta (`slamR` m, `slamDmg`).
 * Só para os corpos de JUMP_BODIES. Luta antiga não tem o botão na gravação: re-simula igual.
 */
export const JUMP = { cd: 1.1, h: 1.5, dur: 0.6, stam: 12, over: 0.9, plunge: 16, minPlunge: 0.4, slamR: 2.4, slamDmg: 18 }
/** Aceleração do pulo (m/s²) e a velocidade da decolagem (m/s), tiradas de `h` e `dur`. */
export const JUMP_G = (8 * JUMP.h) / (JUMP.dur * JUMP.dur)
export const JUMP_V = (4 * JUMP.h) / JUMP.dur
/**
 * Quem pode pular (ordem do Alex, 16/12: "primeiro nas raposas e nos vampiros"): ONDA 1 = os corpos de
 * classe (CLAN_BODIES, classes.ts) e das linhas (LINE_BODIES, clan-lines.ts) — cópia da lista aqui porque
 * a regra roda no servidor sem os outros módulos (o unit do back confere que bate com as duas listas).
 * Deuses e monstros entram nas ondas 2 e 3. Corpo fora da lista = a luta de antes.
 */
export const JUMP_BODIES: readonly string[] = [
  "raposa", "raposa_f", "raposa_adulto", "raposa_adulta", "vampiro", "vampira", "vampiro_adulto", "vampira_adulta",
  "vampiro_brasa_jovem", "vampiro_brasa", "vampira_brasa_jovem", "vampira_brasa",
  "vampiro_rochedo_jovem", "vampiro_rochedo", "vampira_rochedo_jovem", "vampira_rochedo",
  "raposa_manopla_jovem", "raposa_manopla", "raposa_manopla_f_jovem", "raposa_manopla_f",
  "raposa_bruxa_jovem", "raposa_bruxa", "raposa_bruxa_f_jovem", "raposa_bruxa_f",
]
export const canJump = (body: string | null | undefined) => JUMP_BODIES.includes(body ?? "")
/** Lâmina do Corte Mágico no ar. */
export interface Wave {
  id: number
  x: number
  z: number
  dx: number
  dz: number
  left: number
  dmg: number
  /** Quem já levou (cada inimigo uma vez). */
  hit: number[]
}
export interface PlayerBody {
  x: number
  z: number
  vx: number
  vz: number
  facing: number
  hp: number
  stam: number
  state: PlayerState
  /** Tempo no estado atual (s). */
  t: number
  /** Golpe do combo em curso (0–2). */
  combo: number
  /** Já cortou neste golpe. */
  struck: boolean
  /** Pediu o próximo golpe durante este. */
  queued: boolean
  dodgeX: number
  /** 25/11: esta esquiva foi a sozinha (pela razão), não a do botão — não dá a janela de 90% do botão. */
  autoDodged?: boolean
  dodgeZ: number
  /** Ritmo do ataque (velocidade da vida). */
  rate: number
  /** Barra do poder (0–POWER.max). */
  power: number
  /** Vida máxima (cresce com o nível de aventura — heroLevelScale). */
  hpMax: number
  /** Ranque do golpe em curso (0 C … 3 S) e quantos já encadeou. */
  rank: Rank
  chain: number
  /** Habilidade em curso (estado "skill"). */
  skill: SkillId | null
  cd: Cooldowns
  /** Escudo de luz ativo até (tempo da luta, s). */
  shieldUntil: number
  /** Investida: quem já levou. */
  dashHit: number[]
  /** Pulo (Show na luta): altura dos pés (m), velocidade vertical (m/s), no ar, mergulhando. */
  y: number
  vy: number
  air: boolean
  plunge: boolean
}

// ── os inimigos ────────────────────────────────────────────────────────────
/**
 * Golpe de inimigo: aviso (windup), ativo, recuperação; alcance e abertura
 * (cone à frente) ou ÁREA (círculo de raio `area` a `reach` m à frente);
 * avanço durante o ativo (m/s); peso no sorteio; mínimo e máximo de
 * distância para escolher este golpe.
 */
export interface MobAttack {
  id: string
  windup: number
  active: number
  recover: number
  range: number
  arc: number
  area?: number
  reach?: number
  dmg: number
  lunge: number
  weight: number
  minD: number
  maxD: number
  heavy?: boolean
  /** Salta até perto de quem joga: o ativo cobre a distância e o golpe só vale no pouso. */
  leap?: boolean
  /** Raio reto: meia largura (m). Vale a linha à frente, sem o cone. */
  line?: number
  /** Raio contínuo: uma pancada a cada `flow` s enquanto dura o ativo, sem derrubar. */
  flow?: number
  /** Investida: quem é pego vai junto até o fim do ativo. */
  ram?: boolean
  /** Golpe máximo: só sai de novo depois de tantos segundos. */
  max?: number
  /** mm3d-72: poder de personagem (Corte, Investida, Escudo, Poder Máximo) e a recarga própria (s). */
  skill?: "slash" | "dash" | "shield" | "ult"
  cd?: number
}
export interface MobDef {
  hp: number
  radius: number
  speed: number
  /** Distância que tenta manter antes de golpear. */
  engage: number
  /** Pancadas que aguenta antes de cambalear (0 = cambaleia sempre). */
  poise: number
  attacks: MobAttack[]
  /** Pausa entre golpes (s). */
  rest: [number, number]
  /** Harpia: voa entre os golpes. */
  flies?: boolean
  /** Golpes de monstro na Arena e na rua, como o personagem; no ringue é gente de luva e fica nos golpes de cima. */
  arena?: { engage: number; attacks: MobAttack[] }
}

/**
 * mm3d-72 (Alex, 2026-11-07: "os monstros que são personagens ganham os poderes"): o Golem de
 * Pedra, o Ciborgue, a Dama e o Brutamontes, na Arena e na rua, usam os mesmos 4 poderes de
 * quem joga — Corte (raio reto), Investida (avanço que arrasta), Escudo (−70% por 4 s, só
 * machucado) e Poder Máximo (área em volta) —, cada um com a sua recarga.
 */
export const MOB_SKILL_KINDS: readonly MobKind[] = ["cavaleiro", "ciborgue", "garras", "brute", "stone"]
export const MOB_SKILLS: readonly MobAttack[] = [
  { id: "skSlash", windup: 0.6, active: 0.14, recover: 0.7, range: 7.5, arc: 0, line: 0.85, dmg: 16, lunge: 0, weight: 2, minD: 2.5, maxD: 7.5, heavy: true, skill: "slash", cd: 8 },
  { id: "skDash", windup: 0.45, active: 0.35, recover: 0.8, range: 1.8, arc: 1.8, dmg: 12, lunge: 15, ram: true, weight: 2, minD: 3, maxD: 8, skill: "dash", cd: 6 },
  { id: "skShield", windup: 0.3, active: 0.1, recover: 0.3, range: 0, arc: 0, dmg: 0, lunge: 0, weight: 3, minD: 0, maxD: 99, skill: "shield", cd: 18 },
  { id: "skUlt", windup: 1.2, active: 0.2, recover: 1.2, range: 0, arc: 0, area: 4.2, reach: 0, dmg: 34, lunge: 0, weight: 4, minD: 0, maxD: 3.6, heavy: true, skill: "ult", cd: 16 },
]
/** Escudo do monstro: quanto corta, quanto dura e abaixo de que vida ele usa. */
export const MOB_SHIELD = { cut: 0.7, dur: 4, below: 0.6 }

/**
 * Lore v2 D4: o DEUS chefão do setor 10 luta em FASES pela vida (100 → 66 → 33%). Cada fase
 * deixa o deus mais rápido, descansa menos entre golpes e soma golpes novos; na troca ele para
 * `BOSS_ROAR` s (estado "roar": grita, a arena muda) e não cambaleia logo depois. Só vale com
 * `setup.boss` (o servidor grava no ticket do setor 10): lutas sem chefão não mudam nada, nem
 * uma luta aberta antes desta regra (o ticket dela não tem `boss`), então sem RULES_VERSION.
 * Os golpes novos entram DEPOIS da conta do dano (como os poderes): a força dos de sempre fica.
 */
export type BossId = "noctis" | "zephyra" | "maru" | "aeryn" | "kragor" | "iris" | "varkos"
export const BOSS_IDS: readonly BossId[] = ["noctis", "zephyra", "maru", "aeryn", "kragor", "iris", "varkos"]
export interface BossPhase {
  /** A fase começa quando a vida cai a esta fração (ou menos). */
  below: number
  /** Pausa entre golpes × isto. */
  rest: number
  /** Velocidade de andar × isto. */
  speed: number
  /** Golpes que somam nesta fase. */
  add: MobAttack[]
}
export const BOSS_ROAR = 1.2
export const BOSSES: Record<BossId, readonly BossPhase[]> = {
  // Noctis, a Onça da Lua (historia/v2/04-mundo-exploravel.md §1: "a arena escurece a cada fase").
  // Arma de fogo, tiro reto (regra do Alex). Fase 2 (Lua Minguante): o Eclipse, um tiro reto largo
  // e pesado, também à queima-roupa. Fase 3 (Lua Nova): a onça solta a arma de lado — garra de
  // perto e salto para quem foge.
  noctis: [
    {
      below: 0.66,
      rest: 0.8,
      speed: 1.15,
      add: [{ id: "eclipse", windup: 0.95, active: 0.16, recover: 0.8, range: 11, arc: 0, line: 0.6, dmg: 22, lunge: 0, weight: 4, minD: 0, maxD: 11.5, heavy: true }],
    },
    {
      below: 0.33,
      rest: 0.6,
      speed: 1.3,
      add: [
        { id: "moonClaw", windup: 0.55, active: 0.2, recover: 0.6, range: 2.4, arc: 2.4, dmg: 16, lunge: 3, weight: 4, minD: 0, maxD: 3 },
        { id: "moonPounce", windup: 0.8, active: 0.5, recover: 0.9, range: 2.2, arc: 2.2, dmg: 20, lunge: 11, leap: true, weight: 4, minD: 3, maxD: 22, heavy: true },
      ],
    },
  ],
  // lore v2 D5: Zéphyra, a Deusa-Chacal das Tempestades (historia/v2/04-mundo-exploravel.md §2: "a luta
  // é em movimento, num trilho de pista"). Espada (a regra do Cavaleiro, como o personagem). Fase 2 (Vento que
  // Derruba): o Corte de Vento, uma rajada reta e larga que sai da lâmina (todo tiro é reto). Fase 3
  // (Rastro de Raio): ela corre o trilho — avanço longo que arrasta quem pega — e gira a lâmina de perto.
  zephyra: [
    {
      below: 0.66,
      rest: 0.8,
      speed: 1.2,
      add: [{ id: "gale", windup: 0.85, active: 0.16, recover: 0.75, range: 10, arc: 0, line: 0.9, dmg: 16, lunge: 0, weight: 4, minD: 2.5, maxD: 10.5, heavy: true }],
    },
    {
      below: 0.33,
      rest: 0.6,
      speed: 1.35,
      add: [
        { id: "boltRush", windup: 0.7, active: 0.6, recover: 0.9, range: 1.8, arc: 1.8, dmg: 18, lunge: 14, ram: true, weight: 4, minD: 3, maxD: 14, heavy: true },
        { id: "stormCut", windup: 0.5, active: 0.25, recover: 0.6, range: 2.6, arc: 2.8, dmg: 14, lunge: 2, weight: 3, minD: 0, maxD: 3 },
      ],
    },
  ],
  // Domínios v2 (os quatro últimos, historia/v2/04-mundo-exploravel.md §3–6), no mesmo molde: cada fase
  // só ACRESCENTA golpes (a força dos de sempre fica) e todo tiro é reto.
  // Marú, o Tritão-Axolote (espada, regra do Cavaleiro). Fase 2 (Maré Alta): a onda reta e larga que
  // sai da lâmina. Fase 3 (Gelo Partido): a estocada que desliza no gelo e o redemoinho de perto.
  maru: [
    {
      below: 0.66,
      rest: 0.82,
      speed: 1.15,
      add: [{ id: "tide", windup: 0.9, active: 0.18, recover: 0.8, range: 10, arc: 0, line: 1.1, dmg: 15, lunge: 0, weight: 4, minD: 2.5, maxD: 10.5, heavy: true }],
    },
    {
      below: 0.33,
      rest: 0.62,
      speed: 1.3,
      add: [
        { id: "icePike", windup: 0.7, active: 0.55, recover: 0.9, range: 1.8, arc: 1.8, dmg: 18, lunge: 12, ram: true, weight: 4, minD: 3, maxD: 12, heavy: true },
        { id: "whirlpool", windup: 0.55, active: 0.3, recover: 0.6, range: 2.8, arc: 3.1, dmg: 14, lunge: 1.5, weight: 3, minD: 0, maxD: 3 },
      ],
    },
  ],
  // Aeryn, a Águia de Bronze (arqueira de flechas de luz: regra de tiro do Ciborgue). Fase 2 (Chuva de
  // Bronze): a flechada pesada, reta e larga. Fase 3 (Voo da Águia): o mergulho de longe e as garras de perto.
  aeryn: [
    {
      below: 0.66,
      rest: 0.8,
      speed: 1.15,
      add: [{ id: "bronzeVolley", windup: 0.9, active: 0.16, recover: 0.8, range: 12, arc: 0, line: 0.8, dmg: 20, lunge: 0, weight: 4, minD: 0, maxD: 12.5, heavy: true }],
    },
    {
      below: 0.33,
      rest: 0.6,
      speed: 1.3,
      add: [
        { id: "eagleDive", windup: 0.8, active: 0.5, recover: 0.9, range: 2.2, arc: 2.2, dmg: 20, lunge: 12, leap: true, weight: 4, minD: 3, maxD: 22, heavy: true },
        { id: "talon", windup: 0.55, active: 0.2, recover: 0.6, range: 2.4, arc: 2.4, dmg: 15, lunge: 3, weight: 4, minD: 0, maxD: 3 },
      ],
    },
  ],
  // Kragor, o Minotauro de Basalto (machado, regra do Brutamontes; "cada fase ele troca de arma").
  // Fase 2 (Martelo de Basalto): a pancada pesada de perto. Fase 3 (Chifres de Lava): a carga que
  // arrasta e o giro de magma.
  kragor: [
    {
      below: 0.66,
      rest: 0.85,
      speed: 1.1,
      add: [{ id: "basaltSlam", windup: 1.0, active: 0.2, recover: 0.9, range: 3.2, arc: 2.6, dmg: 24, lunge: 2, weight: 4, minD: 0, maxD: 3.6, heavy: true }],
    },
    {
      below: 0.33,
      rest: 0.65,
      speed: 1.25,
      add: [
        { id: "lavaCharge", windup: 0.75, active: 0.6, recover: 1.0, range: 2, arc: 2, dmg: 20, lunge: 14, ram: true, weight: 4, minD: 3, maxD: 14, heavy: true },
        { id: "magmaSweep", windup: 0.6, active: 0.3, recover: 0.7, range: 3, arc: 3.2, dmg: 16, lunge: 1, weight: 3, minD: 0, maxD: 3.3 },
      ],
    },
  ],
  // Íris, a Deusa-Camaleão (arqueira de luz: regra de tiro do Ciborgue). Fase 2 (Prisma): o feixe
  // reto e largo. Fase 3 (Mil Cores): o avanço em arco-íris que arrasta e a explosão de cor de perto.
  iris: [
    {
      below: 0.66,
      rest: 0.78,
      speed: 1.2,
      add: [{ id: "prismBeam", windup: 0.85, active: 0.18, recover: 0.75, range: 12, arc: 0, line: 1.2, dmg: 18, lunge: 0, weight: 4, minD: 0, maxD: 12.5, heavy: true }],
    },
    {
      below: 0.33,
      rest: 0.58,
      speed: 1.35,
      add: [
        { id: "chromaDash", windup: 0.65, active: 0.55, recover: 0.85, range: 1.9, arc: 1.9, dmg: 18, lunge: 13, ram: true, weight: 4, minD: 3, maxD: 13, heavy: true },
        { id: "rainbowBurst", windup: 0.5, active: 0.25, recover: 0.6, range: 2.6, arc: 3, dmg: 14, lunge: 2, weight: 3, minD: 0, maxD: 3 },
      ],
    },
  ],
  // 22/11: Varkos, o Leão da Guerra (o 7º Domínio, a Floresta Vermelha; o último e o mais forte). Lança-estandarte
  // (regra do Cavaleiro, como o personagem). Fase 2 (Estandarte em Chamas): a estocada reta e longa da lança, que
  // solta a brasa da bandeira (todo tiro é reto). Fase 3 (Rugido da Guerra): a investida do leão que arrasta e a
  // juba de lâminas girando de perto. Descansa menos que os outros seis.
  varkos: [
    {
      below: 0.66,
      rest: 0.76,
      speed: 1.2,
      add: [{ id: "bannerLance", windup: 0.85, active: 0.18, recover: 0.75, range: 11, arc: 0, line: 1.1, dmg: 20, lunge: 0, weight: 4, minD: 2.5, maxD: 11.5, heavy: true }],
    },
    {
      below: 0.33,
      rest: 0.55,
      speed: 1.38,
      add: [
        { id: "lionCharge", windup: 0.65, active: 0.6, recover: 0.85, range: 2, arc: 2, dmg: 20, lunge: 15, ram: true, weight: 4, minD: 3, maxD: 15, heavy: true },
        { id: "maneBlades", windup: 0.5, active: 0.3, recover: 0.6, range: 3, arc: 3.3, dmg: 16, lunge: 1.5, weight: 3, minD: 0, maxD: 3.2 },
      ],
    },
  ],
}
export const bossIdOf = (b: unknown): BossId | null => (BOSS_IDS.includes(b as BossId) ? (b as BossId) : null)

/**
 * Lore v2 N4 — O DEUS SOLTO: estátua cheia no domingo → na semana seguinte o deus daquele povo
 * anda e caça a raça oposta. Alcançou = luta um contra um em que o deus tem 2× o status de QUEM
 * ENFRENTA (decisão D1 do Alex, 10/11): a ficha dele é a do herói × GOD_PEER (vida, acuracidade,
 * velocidade, ataque e defesa), como o adversário à altura do ringue. Os golpes são os do tipo de
 * GOD_KINDS (Aurion = espada e escudo do Cavaleiro Dourado; Morkhan = a força do Brutamontes).
 * Só vale com `setup.god` (o servidor grava no ticket): luta antiga não tem, sem RULES_VERSION.
 */
export type GodId = "aurion" | "morkhan"
export const GOD_IDS: readonly GodId[] = ["aurion", "morkhan"]
export const GOD_PEER = 2
export const GOD_KINDS: Record<GodId, MobKind> = { aurion: "cavaleiro", morkhan: "brute" }
export const godIdOf = (g: unknown): GodId | null => (GOD_IDS.includes(g as GodId) ? (g as GodId) : null)

/**
 * mm3d-72 (regras do Alex, 2026-11-08): a PERSONALIDADE mexe na luta por probabilidade, e o
 * afeto pelo dono muda a chance.
 *  - Psicopata: o Poder Máximo pode sair 3 vezes seguidas ("PSICOPATA" na tela). Contra
 *    inimigo com mais de 1,5× a minha força (ataque) ou defesa a chance é alta; fora disso
 *    ela existe e cresce com o afeto.
 *  - Covarde: com a vida baixa, às vezes desiste — avisa ("tô com medo dessa luta, vou
 *    sair") e sai `cowardWarn` s depois. Quanto mais gosta do dono, menor a chance.
 * Os sorteios só acontecem para quem tem a personalidade: a luta dos outros não muda.
 */
export const SOUL_FIGHT = {
  psychoRatio: 1.5,
  psychoStrong: 0.75,
  psychoPerAff: 0.0015,
  psychoAffMax: 0.35,
  /** Disparos extras do Poder Máximo depois do primeiro (s). */
  psychoExtra: [0.45, 0.9],
  cowardHp: 0.5,
  cowardPerS: 0.06,
  cowardAffHalf: 150,
  cowardWarn: 2,
}
export type FightTemper = "psicopata" | "covarde" | "comilao" | "bondoso" | "competitivo"

export const MOBS: Record<MobKind, MobDef> = {
  // o Cavaleiro Dourado / Soldado de Pedra: espada (corte e estocada), na Arena, no treino e no ringue
  cavaleiro: {
    hp: 60,
    radius: 0.5,
    speed: 2.3,
    engage: 1.7,
    poise: 0,
    rest: [0.9, 1.6],
    attacks: [
      { id: "cut", windup: 0.7, active: 0.2, recover: 0.7, range: 2.0, arc: 1.4, dmg: 10, lunge: 1.5, weight: 3, minD: 0, maxD: 2.4 },
      { id: "thrust", windup: 0.85, active: 0.25, recover: 0.9, range: 2.6, arc: 0.7, dmg: 14, lunge: 4, weight: 1, minD: 1.4, maxD: 3.2 },
    ],
  },
  wolf: {
    hp: 34,
    radius: 0.9, // lobo grande (29/10): 4 m de comprimento
    speed: 5.2,
    engage: 3.4,
    poise: 0,
    rest: [1.6, 3.0],
    attacks: [
      { id: "bite", windup: 0.5, active: 0.18, recover: 0.6, range: 1.5, arc: 1.2, dmg: 7, lunge: 2, weight: 2, minD: 0, maxD: 1.9 },
      { id: "pounce", windup: 0.6, active: 0.35, recover: 0.9, range: 1.4, arc: 1.4, dmg: 10, lunge: 9, weight: 3, minD: 2.2, maxD: 4.6 },
    ],
    // pedido do Alex (2026-11-06): raio roxo pela boca; o golpe máximo é a investida brilhando,
    // que leva quem joga no peito
    arena: {
      engage: 4,
      attacks: [
        { id: "bite", windup: 0.5, active: 0.18, recover: 0.6, range: 1.5, arc: 1.2, dmg: 7, lunge: 2, weight: 2, minD: 0, maxD: 1.9 },
        { id: "pounce", windup: 0.6, active: 0.35, recover: 0.9, range: 1.4, arc: 1.4, dmg: 10, lunge: 9, weight: 3, minD: 2.2, maxD: 4.6 },
        { id: "breath", windup: 0.7, active: 0.16, recover: 0.6, range: 9, arc: 0, line: 0.35, dmg: 8, lunge: 0, weight: 3, minD: 3, maxD: 9.5 },
        { id: "rush", windup: 0.8, active: 0.7, recover: 0.9, range: 1.7, arc: 1.8, dmg: 12, lunge: 15, ram: true, weight: 12, minD: 2.5, maxD: 12, heavy: true, max: 10 },
      ],
    },
  },
  ciborgue: {
    hp: 220,
    radius: 1.0,
    speed: 1.5,
    engage: 2.4,
    poise: 4,
    rest: [1.0, 1.8],
    attacks: [
      { id: "swipe", windup: 0.95, active: 0.3, recover: 1.0, range: 3.0, arc: 2.2, dmg: 18, lunge: 0.8, weight: 2, minD: 0, maxD: 3.3, heavy: true },
      { id: "slam", windup: 1.3, active: 0.2, recover: 1.5, range: 0, arc: 0, area: 2.6, reach: 2.2, dmg: 28, lunge: 0, weight: 2, minD: 0, maxD: 4.4, heavy: true },
    ],
    // regra do Alex (2026-11-06): o Ciborgue encontrado é o do personagem: atira, reto, de longe
    arena: {
      engage: 6,
      attacks: [
        { id: "shot", windup: 0.75, active: 0.12, recover: 0.7, range: 9.5, arc: 0.35, dmg: 16, lunge: 0, weight: 3, minD: 0, maxD: 10 },
        { id: "blast", windup: 1.15, active: 0.14, recover: 1.1, range: 10.5, arc: 0.6, dmg: 26, lunge: 0, weight: 2, minD: 2.5, maxD: 11, heavy: true },
      ],
    },
  },
  garras: {
    hp: 80,
    radius: 0.55,
    speed: 3.2,
    engage: 2.6,
    poise: 2,
    rest: [0.9, 1.7],
    // 2026-11-03 (Alex: "deixa a dama sem ficar voando"): luta NO CHÃO, sempre pode levar golpe.
    // 2026-11-06 (Alex): garras abertas, salta para perto como o Brutamontes.
    attacks: [
      { id: "claw", windup: 0.45, active: 0.2, recover: 0.5, range: 2.0, arc: 1.7, dmg: 9, lunge: 2, weight: 3, minD: 0, maxD: 2.6 },
      { id: "rake", windup: 0.6, active: 0.3, recover: 0.6, range: 2.2, arc: 2.2, dmg: 13, lunge: 3, weight: 2, minD: 0, maxD: 3 },
      { id: "leap", windup: 0.75, active: 0.5, recover: 0.7, range: 2, arc: 2.2, dmg: 16, lunge: 11, leap: true, weight: 4, minD: 3, maxD: 22, heavy: true },
    ],
  },
  brute: {
    hp: 320,
    radius: 0.85,
    speed: 2.1,
    engage: 2.3,
    poise: 5,
    rest: [0.8, 1.4],
    attacks: [
      { id: "sweep", windup: 0.9, active: 0.3, recover: 0.9, range: 2.8, arc: 2.6, dmg: 20, lunge: 1, weight: 3, minD: 0, maxD: 3.1, heavy: true },
      { id: "charge", windup: 1.0, active: 0.6, recover: 1.3, range: 1.8, arc: 1.4, dmg: 26, lunge: 9, weight: 2, minD: 3.2, maxD: 9, heavy: true },
      { id: "smash", windup: 1.25, active: 0.2, recover: 1.4, range: 0, arc: 0, area: 2.2, reach: 1.8, dmg: 30, lunge: 0, weight: 1, minD: 0, maxD: 3.5, heavy: true },
    ],
  },
  // o Golem de Pedra (F1): na Arena e na rua, com os golpes que eram do "soldier" nesses lugares
  stone: {
    hp: 60,
    radius: 0.5,
    speed: 2.3,
    engage: 2.2,
    poise: 0,
    rest: [0.9, 1.6],
    attacks: [
      { id: "jab", windup: 0.5, active: 0.16, recover: 0.45, range: 2.4, arc: 1.6, dmg: 9, lunge: 1.2, weight: 3, minD: 0, maxD: 3.0 },
      { id: "hook", windup: 0.75, active: 0.2, recover: 0.7, range: 2.7, arc: 1.9, dmg: 14, lunge: 1.5, weight: 2, minD: 0, maxD: 3.2 },
    ],
    // regra do Alex (2026-11-06): o Golem salta para perto e dá socos de boxe; as duas pedras atrás
    // dos ombros soltam raio verde, e o golpe máximo é o raio das duas juntas, em fluxo contínuo
    arena: {
      engage: 2.2,
      attacks: [
        { id: "jab", windup: 0.5, active: 0.16, recover: 0.45, range: 2.4, arc: 1.6, dmg: 9, lunge: 1.2, weight: 3, minD: 0, maxD: 3.0 },
        { id: "hook", windup: 0.75, active: 0.2, recover: 0.7, range: 2.7, arc: 1.9, dmg: 14, lunge: 1.5, weight: 2, minD: 0, maxD: 3.2 },
        { id: "leap", windup: 0.9, active: 0.6, recover: 0.8, range: 2.2, arc: 2.2, dmg: 18, lunge: 9, leap: true, weight: 3, minD: 3.4, maxD: 22, heavy: true },
        { id: "zap", windup: 0.7, active: 0.14, recover: 0.6, range: 10, arc: 0, line: 0.35, dmg: 9, lunge: 0, weight: 2, minD: 3.4, maxD: 10 },
        { id: "max", windup: 1.3, active: 2.4, recover: 1.0, range: 14, arc: 0, line: 0.75, flow: 0.3, dmg: 5, lunge: 0, weight: 12, minD: 0, maxD: 22, max: 11 },
      ],
    },
  },
}

export type MobState = "spawn" | "chase" | "circle" | "windup" | "strike" | "recover" | "hurt" | "dead" | "fly" | "roar"
export interface Mob {
  id: number
  kind: MobKind
  x: number
  z: number
  /** Altura (harpia no ar). */
  y: number
  facing: number
  hp: number
  hpMax: number
  state: MobState
  t: number
  /** Golpes deste (os do tipo ou, com arma de fogo, os do `gun`) e a distância que mantém. */
  attacks: MobAttack[]
  engage: number
  /** Golpe escolhido (índice em `attacks`). */
  atk: number
  /** Duração do aviso deste golpe (já com a inteligência de quem joga). */
  windup: number
  /** Onde o golpe de área vai cair (fixado no fim do aviso). */
  aimX: number
  aimZ: number
  struck: boolean
  hits: number
  restLeft: number
  /** Lobo: lado em que circula (+1/−1). */
  side: number
  dmgMul: number
  /** Depois de cambalear, não cambaleia de novo até aqui (sem combo infinito). */
  armorUntil: number
  /** Postura deste (cresce com o nível). */
  poise: number
  /** Acuracidade, velocidade, ataque e defesa na luta por status. */
  rate: FightRate
  /** O último golpe dele em mim pegou? E o meu nele? (quem tem menos de 50% não acerta 2 seguidos). */
  landed: boolean
  /** Recarga do golpe máximo (s). */
  maxLeft: number
  /** Velocidade do salto em curso (m/s), acertada na decolagem. */
  leapV: number
  /** Próxima pancada do raio contínuo (s). */
  flowLeft: number
  /** A investida pegou: quem joga vai junto. */
  ramming: boolean
  /** mm3d-72: recarga de cada poder (s) e o escudo ligado até (tempo da luta). */
  skillCd: Record<string, number>
  shieldUntil: number
  /** D4: fase do chefão (0 = a primeira) e o que ela muda na pausa e no passo. */
  phase: number
  restMul: number
  speedMul: number
}

export type FightEvent =
  | { t: "swing"; combo: number; rank: Rank }
  | { t: "hit"; on: "mob"; id: number; dmg: number; x: number; y: number; z: number; heavy: boolean; dead: boolean; rank: Rank; src?: "skill" | "ult" }
  | { t: "hit"; on: "me"; dmg: number; x: number; z: number; heavy: boolean; dead: boolean; shield?: boolean }
  | { t: "whiff"; id: number }
  | { t: "warn"; id: number; attack: string }
  | { t: "strike"; id: number; attack: string }
  | { t: "dodge" }
  /** Golpe que não pegou: `on` = quem escapou; `auto` = sem apertar esquivar. */
  | { t: "miss"; on: "me" | "mob"; x: number; y: number; z: number; auto: boolean }
  | { t: "evade"; id: number }
  | { t: "stagger"; id: number }
  /** `quit`: desistiu — "me" (apertou Desistir) ou "coward" (o covarde saiu sozinho). */
  | { t: "end"; win: boolean; quit?: "me" | "coward" }
  /** mm3d-72: o psicopata solta o Poder Máximo 3 vezes; o covarde avisa que vai sair; escudo do monstro. */
  | { t: "psycho" }
  | { t: "fleeWarn" }
  | { t: "mobShield"; id: number; until: number }
  | { t: "phase"; id: number; phase: number }
  /** Bola de fogo saiu (maga). */
  | { t: "cast"; id: number; heavy: boolean; rank: Rank }
  /** Bola de fogo explodiu (acertando ou não). */
  | { t: "boom"; id: number; x: number; y: number; z: number; heavy: boolean; rank: Rank }
  /** O poder começou (desenho: círculo e coluna de luz) e quando dispara. */
  | { t: "power"; x: number; z: number; facing: number }
  | { t: "powerFire"; x: number; z: number; facing: number; heal: number; n?: number }
  /** Habilidade começou (desenho e som). */
  | { t: "skill"; id: SkillId; x: number; z: number; facing: number }
  /** A lâmina do Corte Mágico saiu / sumiu. */
  | { t: "wave"; id: number }
  | { t: "waveEnd"; id: number; x: number; z: number }
  /** O escudo acabou. */
  | { t: "shieldEnd" }
  /** Tocou numa habilidade ainda recarregando. */
  | { t: "denied"; id: SkillId | "ult" | "jump" }
  /** Show na luta: decolou, atacou no ar (mergulho) e pousou (`slam` = o pouso do mergulho bateu em volta). */
  | { t: "jump"; x: number; z: number; facing: number }
  | { t: "plunge"; x: number; y: number; z: number; facing: number }
  | { t: "land"; x: number; z: number; slam: boolean }

export interface Input {
  /** Direção no chão (mundo), módulo 0–1. */
  mx: number
  mz: number
  run: boolean
  attack: boolean
  dodge: boolean
  /** Soltar o poder (barra cheia). */
  power?: boolean
  /** Habilidades (Corte Mágico, Investida, Escudo). */
  slash?: boolean
  dash?: boolean
  shield?: boolean
  /** mm3d-72: Desistir (a luta acaba em derrota). */
  quit?: boolean
  /** Show na luta: pular (no ar, atacar = mergulho). */
  jump?: boolean
}

/** Uma luta: quem entra e com que força. `level` (1–60; o Soldado só 1–2) multiplica vida, dano e firmeza. */
export interface FightSetup {
  kind: MobKind
  level?: number
  seed?: number
  stats?: Partial<Stats>
  /** "mage" = a raposa (bolas de fogo); sem = corte de espada. */
  style?: "mage"
  /**
   * mm3d-59: bônus do equipamento (frações, JÁ com o teto somado do servidor —
   * meuMundoGear.js GEAR_CAP): dano, defesa, fôlego, aviso, carga do poder.
   * Modos competitivos/recordes não passam isto.
   */
  gear?: Partial<GearBonus>
  /**
   * Nível de AVENTURA de quem joga (1–60; o servidor lê e grava no ticket).
   * Cada nível soma vida, defesa, ataque e pontos nos 4 atributos — heroLevelScale.
   */
  hero?: number
  /**
   * Ringue do Boxe (pedido do Alex, 2026-11-05): o adversário copia os status de
   * quem joga, vezes este fator — peerOf.
   */
  peer?: number
  /**
   * Monstros pela ficha (MOB_SHEETS): "arena" no nível de quem joga, "street" no nível dele.
   * Lore v2 D1: "domain" = o monstro de um setor dos Domínios, no nível que o servidor
   * escolhe pelo setor (como a rua: o nível é o dele, não o de quem joga).
   */
  tier?: "arena" | "street" | "domain"
  /** Corpo vestido: os pesos que multiplicam os status (BODY_SHEETS). */
  body?: string
  /** mm3d-72: personalidade do hóspede e quanto ele gosta do dono (o servidor grava no ticket). */
  temper?: FightTemper
  affection?: number
  /** Lore v2 D4: o deus chefão do setor 10 (fases pela vida, BOSSES). O servidor grava no ticket. */
  boss?: BossId
  /** Lore v2 N4: o deus solto (ficha = a de quem enfrenta × GOD_PEER). O servidor grava no ticket. */
  god?: GodId
  /**
   * Trilha E16: consumível de PREPARO gasto ao abrir a luta (o servidor grava no ticket): soma até
   * PREP_MAX numa chave DEPOIS do teto do equipamento. Não entra no Poder. Ticket sem isto = igual a antes.
   */
  prep?: { key: keyof GearBonus; v: number }
  /**
   * Status da CLASSE das peças vestidas (2026-11-17, R2): o número inteiro e a porcentagem somados pelo
   * servidor (mmItems/rules/classStats.js). Ticket COM isto = luta nova (dano = ataque − defesa com piso de
   * 10%, monstro com o kit da classe do nível); ticket antigo sem isto re-simula igual a antes.
   */
  classGear?: ClassGear
}

/**
 * Trilha E4 (A12): equipamento PROPORCIONAL — cada chave multiplica a ficha (1 + chave), então vale
 * o mesmo do nível 1 ao 500. Chaves novas: hp, acc (acuracidade), spd, int, dex. Chave ausente = 0
 * (ticket antigo re-simula igual).
 */
export interface GearBonus {
  dmg: number
  def: number
  stam: number
  warn: number
  power: number
  hp: number
  acc: number
  spd: number
  int: number
  dex: number
}
const NO_GEAR: GearBonus = { dmg: 0, def: 0, stam: 0, warn: 0, power: 0, hp: 0, acc: 0, spd: 0, int: 0, dex: 0 }
/** Teto de segurança do lado da regra (o servidor já corta antes). §6.3 do plano da trilha E. */
export const GEAR_MAX: GearBonus = { dmg: 0.35, def: 0.25, stam: 0.12, warn: 0.12, power: 0.18, hp: 0.25, acc: 0.2, spd: 0.15, int: 0.15, dex: 0.15 }
function clampGear(g?: Partial<GearBonus>): GearBonus {
  const out = { ...NO_GEAR }
  if (!g) return out
  for (const k of Object.keys(NO_GEAR) as (keyof GearBonus)[]) out[k] = clamp(Number(g[k]) || 0, 0, GEAR_MAX[k])
  return out
}
/** E16: o preparo soma no máximo isto numa chave, por cima do teto do equipamento. */
export const PREP_MAX = 0.05
/** E16: equipamento (já com teto) + o preparo da luta. Chave desconhecida ou valor inválido = nada. */
function withPrep(g: GearBonus, prep?: FightSetup["prep"]): GearBonus {
  if (!prep || !(prep.key in NO_GEAR)) return g
  return { ...g, [prep.key]: g[prep.key] + clamp(Number(prep.v) || 0, 0, PREP_MAX) }
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)

// ═══ NÍVEL DO MONSTRO (mm3d-60m, regra do Alex) ═══ — o monstro da rua tem
// nível sorteado (pode vir bem acima ou abaixo do seu) e os status crescem
// com ele. Base = o nível 1 de hoje; 1–3 ficam EXATAMENTE como antes (a Arena
// usa); do 3 em diante cada nível soma +0,25× vida, +0,08× dano, +0,25 firmeza.
export function mobLevelScale(level: number): { hp: number; dmg: number; poise: number } {
  const l = Math.max(1, Math.round(level))
  const low = Math.min(l, 3) - 1
  const over = Math.max(0, l - 3)
  return { hp: 1 + 0.45 * low + 0.25 * over, dmg: 1 + 0.3 * low + 0.08 * over, poise: 2 * low + 0.25 * over }
}
// ═══ NÍVEL DE QUEM JOGA (pedido do Alex, 2026-11-03) ═══ — "todo level up tem
// um aumento de status geral". Nível 1 = como sempre foi (100 de vida, sem
// defesa). Cada nível: +9 de vida, +0,5% de defesa (teto 30%), +22% de ataque
// e +3 pontos em força/velocidade/inteligência/destreza (só na luta; a vida
// guarda os atributos sem o bônus). Desenhado contra mobLevelScale: lutar com
// um monstro do MESMO nível dá quase o mesmo número de golpes que no nível 1.
// Espelho para a tela: meuMundoAdventure.js heroLevelScale (o unit confere).
export const HERO_LEVEL = { hp: 9, def: 0.005, defMax: 0.3, dmg: 0.22, attr: 3 }
/** Defesa total (nível + equipamento) nunca passa disto. */
export const DEF_MAX = 0.6
export function heroLevelScale(level: number): { hp: number; def: number; dmg: number; attr: number } {
  const n = Math.max(1, Math.round(Number(level) || 1)) - 1
  return {
    hp: PLAYER.hp + HERO_LEVEL.hp * n,
    def: Math.min(HERO_LEVEL.defMax, Math.round(HERO_LEVEL.def * n * 1000) / 1000),
    dmg: Math.round((1 + HERO_LEVEL.dmg * n) * 100) / 100,
    attr: HERO_LEVEL.attr * n,
  }
}
/** Atributos de luta = os da vida + o bônus do nível (sem teto). */
export function heroStats(stats: Stats, level: number): Stats {
  const a = heroLevelScale(level).attr
  const up = (v: number) => Math.max(0, v + a)
  return { strength: up(stats.strength), speed: up(stats.speed), intelligence: up(stats.intelligence), dexterity: up(stats.dexterity ?? 300) }
}

// ═══ ADVERSÁRIO À ALTURA (regra do Alex, 2026-11-05) ═══ — no ringue do Boxe o
// adversário copia os status de quem joga; o Campeão tem 20% a mais.
export const PEER_ELITE = 1.2
export function peerOf(kind: MobKind): number {
  return kind === "brute" ? PEER_ELITE : 1
}

// ═══ FICHAS (regra do Alex, 2026-11-06) ═══ — os pesos de cada personagem: vida,
// ataque, defesa, acuracidade, velocidade, em %. Multiplicam os status de quem veste:
// com tudo em 200, o Aurion fica com 320 de vida. O personagem padrão (normal, magro,
// gordo, forte) não está aqui: pesa 100 em tudo.
export type Sheet = readonly [number, number, number, number, number]
export const BASE_SHEET: Sheet = [100, 100, 100, 100, 100]
export const BODY_SHEETS: Record<string, Sheet> = {
  aurion: [160, 140, 150, 140, 120],
  morkhan: [130, 180, 90, 150, 130],
  kragor: [220, 150, 160, 100, 70],
  zephyra: [100, 120, 80, 120, 200],
  maru: [180, 100, 100, 90, 120],
  iris: [90, 120, 80, 200, 110],
  noctis: [100, 130, 90, 150, 170],
  aeryn: [90, 110, 90, 180, 150],
  // 22/11: Varkos, o Leão da Guerra — o mais forte dos deuses (vida e ataque altos, armadura das armas dos mortos)
  varkos: [170, 160, 140, 140, 110],
  cavaleiro: [140, 110, 180, 110, 80],
  golem: [160, 110, 150, 80, 50],
  ciborgue: [130, 130, 130, 150, 70],
  garras: [90, 120, 80, 160, 140],
  brutamontes: [200, 160, 140, 120, 90],
  sergio: [110, 130, 100, 100, 110],
  ekaterina: [100, 110, 90, 130, 120],
  female: [90, 100, 90, 110, 110],
  raposa: [90, 110, 90, 130, 110],
  raposa_f: [90, 105, 90, 135, 115],
  raposa_adulto: [110, 130, 100, 150, 120],
  raposa_adulta: [105, 125, 100, 155, 125],
  vampiro: [100, 120, 90, 100, 130],
  vampira: [95, 115, 90, 105, 135],
  vampiro_adulto: [130, 150, 110, 110, 140],
  vampira_adulta: [120, 145, 105, 115, 150],
}
/**
 * Monstros: ficha sobre os status do nível (mobBase). `stone` = o Golem de Pedra; o
 * bando divide a vida. Regra do Alex (2026-11-06): todas as raças na dificuldade do Brutamontes,
 * cada uma com o seu jeito. Números medidos com robô lutando (vitórias próximas às do Brutamontes
 * com os mesmos heróis). Esta ficha é da LUTA; a de quem joga com o personagem é BODY_SHEETS.
 */
export const MOB_SHEETS: Record<MobKind, Sheet> = {
  cavaleiro: [170, 130, 170, 90, 70],
  stone: [175, 120, 165, 95, 60],
  wolf: [225, 125, 125, 75, 100],
  ciborgue: [180, 170, 150, 180, 80],
  garras: [125, 150, 110, 120, 130],
  brute: [200, 160, 140, 120, 90],
}
/**
 * Status normais de um monstro do nível (regra do Alex, 2026-11-06): o nível 15 vale o que o 18
 * valia (Brutamontes do 15 = 506/575/503/431/323). Valer o 27 ficou impossível de ganhar. O nível
 * 1 não muda; segue nesse passo, sem teto.
 */
export function mobBase(level: number): { hp: number; rate: number } {
  const n = ((Math.max(1, Math.round(Number(level) || 1)) - 1) * 17) / 14
  return { hp: PLAYER.hp + HERO_LEVEL.hp * n, rate: 100 + (900 * n) / 59 }
}
// ═══ STATUS DA CLASSE E DANO PELA DIFERENÇA (regra do Alex, 2026-11-17, R2) ═══
// Cada peça tem um número inteiro e uma porcentagem pela classe (E…Divina; dobro da E até a A, triplo do
// S para cima, sem teto), divididos pelo tipo da peça. Na luta: status = (ficha + número) × (1 + %).
// Dano = ataque do golpe − defesa de quem apanha pelo FILTRO (strike): piso de 5% da força no empate.
// Acerto = acerto ÷ esquiva (hitChance, já era assim). O fôlego deixa golpe e esquiva mais baratos.
export type ClassKey = "hp" | "atk" | "def" | "acc" | "spd" | "stam" | "dmg"
export interface ClassGear {
  /** Número inteiro somado das peças, por status. */
  flat?: Partial<Record<ClassKey, number>>
  /** Porcentagem somada das peças, por chave (em %, 10 = +10%). */
  pct?: Partial<Record<ClassKey, number>>
}
/** Escada das classes (espelho de mmItems/rules/classStats.js; o unit confere). */
export const CLASS_RANKS = ["E", "D", "C", "B", "A", "S", "SS", "SSR", "legendary", "divine"] as const
export type ClassRank = (typeof CLASS_RANKS)[number]
export const CLASS_NUMBER: Record<ClassRank, number> = { E: 5, D: 10, C: 20, B: 40, A: 80, S: 240, SS: 720, SSR: 2160, legendary: 6480, divine: 19440 }
export const CLASS_PERCENT: Record<ClassRank, number> = { E: 20, D: 25, C: 30, B: 35, A: 40, S: 45, SS: 50, SSR: 55, legendary: 60, divine: 110 }
/** Classe de arma/escudo pelo nível: 1=E, 2=D, 3=C, 4=B, 5=A, 6=S, 7–8=SS, 9 em diante = SSR. */
export function classByLevel(level: number): ClassRank {
  const n = Math.max(1, Math.round(Number(level) || 1))
  return n >= 9 ? "SSR" : (["E", "E", "D", "C", "B", "A", "S", "SS", "SS"] as const)[n]
}
/** Piso do dano (Alex, 2026-11-17): com força = defesa passa 5% da força. */
export const STRIKE_FLOOR = 0.05
/**
 * FILTRO DE DANO: a diferença (força − defesa) passa filtrada — 5% da força + 95% da diferença; com a
 * defesa igual ou maior, só os 5%. 100 contra 100 = 5; 200 contra 100 = 105; 100 contra 300 = 5.
 */
export function strike(atk: number, def: number) {
  const a = Math.max(0, atk)
  const d = a - Math.max(0, def)
  return STRIKE_FLOOR * a + (d > 0 ? (1 - STRIKE_FLOOR) * d : 0)
}
/**
 * 25/11/2026 (Alex: "se tá batendo 13, o S tem que ser no máximo 50"): o PESO do golpe (golpe ÷ golpe médio)
 * multiplica o dano JÁ passado pela defesa. Antes multiplicava o ataque e depois tirava a defesa: com ataque
 * perto da defesa o golpe normal caía no piso (13) e o Poder/habilidade passava longe dela (106, 393).
 * Agora o golpe forte vale sempre peso × o golpe normal (Poder ≈ 2,3×, combo 0,75×–1,4×); a média do combo não muda.
 */
export function strikeWeighted(atk: number, def: number, weight: number) {
  return strike(atk, def) * Math.max(0, weight)
}
/**
 * (SEM USO desde a decisão do Alex de manter os monstros como estavam; fica para comparar.)
 * Kit do monstro na luta nova: uma arma (espada) e um escudo da classe do nível dele (chefão de Domínio =
 * Lendária), na média da classe. Assim o monstro do seu nível tem o mesmo orçamento de quem está equipado.
 */
export function mobKit(level: number, boss = false, domain = false): Required<ClassGear> {
  // Domínio (Alex, 2026-11-17): monstros hiper fortes — o kit vem uma classe acima do nível
  const base = classByLevel(level)
  const r: ClassRank = boss ? "legendary" : domain ? CLASS_RANKS[Math.min(CLASS_RANKS.length - 1, CLASS_RANKS.indexOf(base) + 1)] : base
  const n = CLASS_NUMBER[r]
  const p = CLASS_PERCENT[r]
  return {
    flat: { acc: Math.round(n * 0.4), atk: Math.round(n * 0.4), spd: Math.round(n * 0.2), hp: Math.round(n * 0.4), def: Math.round(n * 0.4), stam: Math.round(n * 0.2) },
    pct: { dmg: p * 0.5, atk: p * 0.5, def: p * 0.5, hp: p * 0.5 },
  }
}
/**
 * Fichas dos monstros na luta nova (R2). A ficha de MOB_SHEETS foi medida para o dano por razão; com o dano
 * pela diferença ela ficaria 2 a 6 vezes mais dura. Estas dão, no nível 1 e sem equipamento, o MESMO número
 * de golpes para cada lado que a ficha antiga dava (defesa 125 = quem tem ataque 100 bate no piso). A vida é a
 * metade da conta com piso de 10%: com o piso de 5% a luta igual volta aos mesmos ~15 golpes.
 */
export const MOB_SHEETS_V2: Record<MobKind, Sheet> = {
  cavaleiro: [78, 124, 125, 90, 70],
  stone: [78, 122, 125, 95, 60],
  wolf: [76, 123, 125, 75, 100],
  ciborgue: [73, 132, 125, 180, 80],
  garras: [37, 128, 125, 120, 130],
  brute: [75, 130, 125, 120, 90],
}
const pctOf = (c: ClassGear | undefined, k: ClassKey) => 1 + Math.max(0, Number(c?.pct?.[k]) || 0) / 100
const flatOf = (c: ClassGear | undefined, k: ClassKey) => Math.max(0, Number(c?.flat?.[k]) || 0)

/** O que o nível soma em ataque, defesa e, nos monstros, acuracidade e velocidade (0 no 1, 900 no 60, e segue). */
const levelRate = (level: number) => (900 * (Math.max(1, Math.round(Number(level) || 1)) - 1)) / 59
/**
 * Status de luta de quem joga: (100 + nível + treino) × (1 + equipamento) × peso do personagem.
 * Trilha E4 (A12): até a E3 o equipamento SOMAVA até 150 em ataque e defesa (valia muito no nível 1
 * e quase nada no 500); agora multiplica — no teto de tudo a troca de golpes vale ×2,11 em qualquer nível.
 */
export function heroSheet(body: string | null | undefined, level: number, stats: Omit<Stats, "dexterity"> & { dexterity?: number }, gear?: Partial<GearBonus>, prep?: FightSetup["prep"], cls?: ClassGear) {
  // 25/11: o corpo jovem (`<espécie>_jovem`) luta com a ficha do adulto (golpes e identidade são do personagem)
  const [hp, atk, def, acc, spd] = BODY_SHEETS[body ?? ""] ?? BODY_SHEETS[String(body ?? "").replace(/_jovem$/, "")] ?? BASE_SHEET
  const h = heroLevelScale(level)
  const f = heroStats({ ...stats, dexterity: stats.dexterity ?? 0 }, level)
  const g = withPrep(clampGear(gear), prep)
  if (cls) {
    // R2: (ficha + número da classe) × (1 + equipamento) × (1 + % da classe). A vida cresce no passo do
    // ataque (100 + nível), senão o piso de 10% mataria mais rápido a cada nível.
    const rate = 100 + levelRate(level)
    return {
      hp: Math.round(((rate * hp) / 100 + flatOf(cls, "hp")) * (1 + g.hp) * pctOf(cls, "hp")) + vigorHp(stats),
      atk: ((rate * atk) / 100 + flatOf(cls, "atk")) * (1 + g.dmg) * pctOf(cls, "atk"),
      def: ((rate * def) / 100 + flatOf(cls, "def")) * (1 + g.def) * pctOf(cls, "def"),
      acc: (((100 + f.strength) * acc) / 100 + flatOf(cls, "acc")) * (1 + g.acc) * pctOf(cls, "acc"),
      spd: (((100 + f.speed) * spd) / 100 + flatOf(cls, "spd")) * (1 + g.spd) * pctOf(cls, "spd"),
    }
  }
  return {
    hp: Math.round((h.hp * (1 + g.hp) * hp) / 100) + vigorHp(stats),
    atk: ((100 + levelRate(level)) * (1 + g.dmg) * atk) / 100,
    def: ((100 + levelRate(level)) * (1 + g.def) * def) / 100,
    acc: ((100 + f.strength) * (1 + g.acc) * acc) / 100,
    spd: ((100 + f.speed) * (1 + g.spd) * spd) / 100,
  }
}
/** E4: inteligência e destreza de LUTA com o equipamento (antes do rankOdds e do statEffects; só na luta por status). */
function gearMind(s: Stats, g: GearBonus, rated: boolean): Stats {
  if (!rated || (!g.int && !g.dex)) return s
  return { ...s, intelligence: s.intelligence * (1 + g.int), dexterity: (s.dexterity ?? 300) * (1 + g.dex) }
}

// ═══ ACERTO, ESQUIVA E DANO (regra do Alex, 2026-11-06) ═══ — vale para os dois
// lados. A acuracidade (o antigo atributo força)
// disputa com a velocidade: 100 contra 1000 acerta 10%, 1000 contra 100 sempre acerta.
// Quem não aperta esquivar escapa sozinho do que sobra (90% no exemplo). Apertar
// esquivar escapa na razão inversa, até 90%: no empate funciona e, contra 1000 de
// acuracidade com 100 de velocidade, quase nunca. Quem tem menos de 50% não acerta 2
// seguidos. O dano segue a mesma conta, em porcentagem pura: um golpe de 200 com
// ataque 50 tira 100 em defesa 100 e 10 em defesa 1000; ataque 100 contra defesa 50
// tira 400. Em luta igual o golpe médio tira a mesma fatia da vida em todo nível.
export interface FightRate {
  acc: number
  spd: number
  atk: number
  def: number
}
export const DODGE_MAX = 0.9
/**
 * 25/11/2026 (Alex: "com o mesmo status meu personagem desviava sozinho de todos; isso deveria acontecer se eu
 * tivesse 3× mais, o dobro ainda seria 50%"): o desvio SOZINHO pela razão esquiva ÷ acerto — igual ou menos = 0%,
 * o dobro = 50%, o triplo ou mais = desvia de todos (linear no meio). Antes: 1 − acerto ÷ esquiva (3× = 67%).
 */
export function autoDodgeChance(acc: number, spd: number) {
  return clamp((Math.max(0, spd) / Math.max(1, acc) - 1) / 2, 0, 1)
}
export function hitChance(acc: number, spd: number) {
  return 1 - autoDodgeChance(acc, spd)
}
export function dodgeChance(acc: number, spd: number) {
  return Math.max(1 - hitChance(acc, spd), Math.min(DODGE_MAX, spd / Math.max(1, acc)))
}
export function damageRatio(atk: number, def: number) {
  return Math.max(0, atk) / Math.max(1, def)
}

const angDiff = (a: number, b: number) => {
  let d = a - b
  while (d > Math.PI) d -= 2 * Math.PI
  while (d < -Math.PI) d += 2 * Math.PI
  return d
}
const turnTo = (cur: number, to: number, max: number) => cur + clamp(angDiff(to, cur), -max, max)

/** Sorteio com semente (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** O que os atributos valem na luta (com teto de vantagem). */
export function statEffects(s: Stats) {
  const k = (v: number) => Math.max(0, v / 1000)
  return {
    dmg: 0.85 + 0.5 * k(s.strength),
    rate: 0.92 + 0.3 * k(s.speed),
    move: 0.95 + 0.2 * k(s.speed),
    warn: 1 + 0.35 * k(s.intelligence),
    intelligence: Math.max(0, s.intelligence),
    dexterity: Math.max(0, s.dexterity ?? 300),
    /** Fôlego gasto (ataque e esquiva): até −15%. */
    stamK: Math.max(0.1, 1 - 0.15 * k(s.dexterity ?? 300)),
    /** Recuperação depois do corte: até −10%. */
    recoverK: Math.max(0.2, 1 - 0.1 * k(s.dexterity ?? 300)),
  }
}

/** Quantos e onde nascem: lobos em bando de 3, o resto sozinho. */
function spawnList(kind: MobKind): { x: number; z: number }[] {
  if (kind === "wolf") return [{ x: -3.6, z: 5.5 }, { x: 0, z: 7 }, { x: 3.6, z: 5.5 }]
  return [{ x: 0, z: 5.5 }]
}

export class Fight {
  readonly R: () => number
  readonly me: PlayerBody
  readonly mobs: Mob[] = []
  fx: ReturnType<typeof statEffects>
  readonly level: number
  readonly kind: MobKind
  time = 0
  over: null | { win: boolean; at: number; quit?: "me" | "coward" } = null
  /** mm3d-72: personalidade e afeto (probabilidades da luta). */
  readonly temper: FightTemper | null
  readonly affection: number
  /** D4: o chefão com fases (null = luta comum). */
  readonly boss: BossId | null
  /** Este Poder Máximo sai 3 vezes (psicopata). */
  private psychoTriple = false
  /** Covarde: sai quando o relógio passar disto (0 = não vai sair). */
  private fleeAt = 0
  private lastSecond = 0
  /** Eventos do último passo (quem desenha consome). */
  events: FightEvent[] = []
  /** Lobo que tem a vez de atacar (os outros circulam). */
  private token = -1
  /** Bolas de fogo no ar (maga). */
  readonly shots: Shot[] = []
  private shotSeq = 0
  /** Monstros em que meu último golpe pegou. */
  private readonly meLanded = new Set<number>()
  readonly combo: Swing[]
  private prevAttack = false
  private prevDodge = false
  private prevPower = false
  private prevSkill = { slash: false, dash: false, shield: false }
  private prevJump = false
  /** Show na luta: este corpo pula (onda 1 — JUMP_BODIES). */
  readonly jumps: boolean
  /** Lâminas do Corte Mágico no ar. */
  readonly waves: Wave[] = []
  private waveSeq = 0
  /** Só conferência (harness): força o ranque dos próximos golpes. */
  forceRank: Rank | null = null
  /** mm3d-59: bônus do equipamento (com teto). */
  readonly gear: GearBonus
  /** Nível de aventura de quem joga e o que ele dá. */
  readonly heroLevel: number
  readonly hero: ReturnType<typeof heroLevelScale>
  /** Luta com acerto e esquiva por status (adversário à altura). */
  readonly rated: boolean
  readonly rate: FightRate
  /** Defesa total (nível + equipamento, com teto). */
  readonly def: number
  /** R2: luta nova (ticket com `classGear`): dano = ataque − defesa com piso, status com a classe. */
  readonly v2: boolean
  /** R2: × no dano que passa (a % de dano das peças de quem joga e do kit do adversário). */
  private dmgK = 1
  private foeDmgK = 1
  /** R2: golpe médio de quem joga e do monstro (o golpe vale ataque × golpe ÷ média). */
  private comboMean = 1
  private mobSwingRef = 1
  /** R2: × no fôlego gasto pelo fôlego da classe (1 = nada). */
  private stamCls = 1

  constructor(setup: FightSetup) {
    // luta aberta antes da F1 (ou aparelho com a página antiga): o id antigo vira o de agora;
    // o "soldier" da Arena e da rua era o Golem de Pedra
    const legacy = (setup.kind as string) === "soldier" && setup.tier ? "stone" : mobKindOf(setup.kind)
    if (legacy && legacy !== setup.kind) setup = { ...setup, kind: legacy }
    this.R = rng(setup.seed ?? (Date.now() & 0x7fffffff))
    this.temper = setup.temper ?? null
    this.affection = Math.max(0, Number(setup.affection) || 0)
    this.boss = bossIdOf(setup.boss)
    this.kind = setup.kind
    this.jumps = canJump(setup.body)
    this.combo = setup.style === "mage" ? MAGE_COMBO : COMBO
    // O Golem de Pedra do menu tem só os níveis 1 e 2 (Alex, 29/10) — quem corta é o
    // servidor (e o menu); na rua (2026-11-03) ele vem com o nível sorteado, até 60.
    this.level = Math.max(1, Math.round(setup.level ?? 1))
    const stats = { ...BASE_STATS, ...(setup.stats ?? {}) }
    this.gear = withPrep(clampGear(setup.gear), setup.prep)
    this.heroLevel = Math.max(1, Math.round(Number(setup.hero) || 1))
    this.hero = heroLevelScale(this.heroLevel)
    this.def = clamp(this.gear.def + this.hero.def, 0, DEF_MAX)
    // N4: o deus solto entra com 2× o status de quem enfrenta (o "peer" do ringue, fixo)
    const peer = godIdOf(setup.god) ? GOD_PEER : clamp(Number(setup.peer) || 0, 0, 2)
    this.rated = peer > 0 || !!setup.tier
    this.fx = this.withGear(statEffects(gearMind(heroStats(stats, this.heroLevel), this.gear, this.rated)))
    this.v2 = this.rated && !!setup.classGear
    const cls = this.v2 ? setup.classGear : undefined
    const sheet = heroSheet(setup.body, this.heroLevel, stats, setup.gear, setup.prep, cls)
    if (cls) {
      this.dmgK = pctOf(cls, "dmg")
      // fôlego da classe: golpe e esquiva gastam menos (100 ÷ (100 + número), ÷ (1 + %))
      this.stamCls = 100 / (100 + flatOf(cls, "stam")) / pctOf(cls, "stam")
      this.fx = { ...this.fx, stamK: this.fx.stamK * this.stamCls }
    }
    this.rate = { acc: Math.max(1, sheet.acc), spd: Math.max(1, sheet.spd), atk: sheet.atk, def: sheet.def }
    const hpMax = this.rated ? sheet.hp : this.hero.hp + vigorHp(stats)
    this.me = {
      x: 0,
      z: -5,
      vx: 0,
      vz: 0,
      facing: 0,
      hp: hpMax,
      hpMax,
      stam: PLAYER.stam,
      state: "idle",
      t: 0,
      combo: 0,
      struck: false,
      queued: false,
      dodgeX: 0,
      dodgeZ: 1,
      rate: this.fx.rate,
      power: 0,
      rank: 0,
      chain: 0,
      skill: null,
      cd: { slash: 0, dash: 0, shield: 0, ult: 0, jump: 0 },
      shieldUntil: 0,
      dashHit: [],
      y: 0,
      vy: 0,
      air: false,
      plunge: false,
    }
    const def = MOBS[setup.kind]
    const lv = mobLevelScale(this.level)
    const spots = spawnList(setup.kind)
    const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length
    const foeLevel = setup.tier === "street" || setup.tier === "domain" ? this.level : this.heroLevel
    const base = setup.tier ? mobBase(foeLevel) : { hp: heroLevelScale(foeLevel).hp, rate: 100 + levelRate(foeLevel) }
    const normal = base.hp
    const rated = base.rate
    const ms = MOB_SHEETS[setup.kind]
    let foe: FightRate = peer
      ? { acc: this.rate.acc * peer, spd: this.rate.spd * peer, atk: this.rate.atk * peer, def: this.rate.def * peer }
      : { acc: (rated * ms[3]) / 100, spd: (rated * ms[4]) / 100, atk: (rated * ms[1]) / 100, def: (rated * ms[2]) / 100 }
    let hp = Math.round(peer ? (this.me.hpMax * peer) / spots.length : setup.tier ? (normal * ms[0]) / 100 / spots.length : def.hp * lv.hp)
    if (this.v2) {
      this.comboMean = mean(this.combo.map((c) => c.dmg))
      this.mobSwingRef = mean((setup.tier && def.arena ? def.arena : def).attacks.map((a) => a.dmg))
      // Alex (2026-11-17): "os monstros e deuses mantêm como estavam" — monstro, chefão e Domínio ficam com a
      // ficha de antes (MOB_SHEETS, vida de mobBase), SEM kit de classe; o deus solto e o Boxe copiam quem joga.
      // Da regra nova eles só usam o dano pela diferença (strike). mobKit/MOB_SHEETS_V2 ficam sem uso.
      if (peer) this.foeDmgK = this.dmgK
    }
    const moves = setup.tier && def.arena ? def.arena : def
    const dmgMul = this.rated ? (mean(this.combo.map((c) => c.dmg)) * (normal / PLAYER.hp)) / mean(moves.attacks.map((a) => a.dmg)) : lv.dmg
    // os poderes entram DEPOIS da conta do dano (não mudam a força dos golpes de sempre)
    const attacks = setup.tier && MOB_SKILL_KINDS.includes(setup.kind) ? [...moves.attacks, ...MOB_SKILLS] : moves.attacks
    spots.forEach((p, i) =>
      this.mobs.push({
        id: i + 1,
        kind: setup.kind,
        x: p.x,
        z: p.z,
        y: 0,
        facing: Math.PI,
        hp,
        hpMax: hp,
        state: "spawn",
        t: -0.35 * i,
        attacks,
        engage: moves.engage,
        atk: 0,
        windup: 0,
        aimX: 0,
        aimZ: 0,
        struck: false,
        hits: 0,
        restLeft: 0.6 + 0.5 * i,
        side: i % 2 ? 1 : -1,
        dmgMul,
        armorUntil: 0,
        poise: this.rated ? def.poise : def.poise + lv.poise,
        rate: { ...foe },
        landed: false,
        maxLeft: 6 + 3 * i,
        leapV: 0,
        flowLeft: 0,
        ramming: false,
        skillCd: {},
        shieldUntil: 0,
        phase: 0,
        restMul: 1,
        speedMul: 1,
      }),
    )
  }

  /** Inimigo vivo mais perto (alvo da câmera e do golpe). */
  target(): Mob | null {
    let best: Mob | null = null
    let bd = Infinity
    for (const m of this.mobs) {
      if (m.state === "dead") continue
      const d = Math.hypot(m.x - this.me.x, m.z - this.me.z)
      if (d < bd) {
        bd = d
        best = m
      }
    }
    return best
  }

  step(inp: Input) {
    this.events = []
    this.time += DT
    const attackPressed = inp.attack && !this.prevAttack
    const dodgePressed = inp.dodge && !this.prevDodge
    this.prevAttack = inp.attack
    this.prevDodge = inp.dodge
    const powerPressed = !!inp.power && !this.prevPower
    this.prevPower = !!inp.power
    const skillPressed: SkillId | null =
      inp.slash && !this.prevSkill.slash ? "slash" : inp.dash && !this.prevSkill.dash ? "dash" : inp.shield && !this.prevSkill.shield ? "shield" : null
    this.prevSkill = { slash: !!inp.slash, dash: !!inp.dash, shield: !!inp.shield }
    const jumpPressed = !!inp.jump && !this.prevJump
    this.prevJump = !!inp.jump
    if (this.over) {
      this.stepPlayerIdle()
      this.stepAir()
      return
    }
    const cd = this.me.cd
    cd.slash = Math.max(0, cd.slash - DT)
    cd.dash = Math.max(0, cd.dash - DT)
    cd.shield = Math.max(0, cd.shield - DT)
    cd.ult = Math.max(0, cd.ult - DT)
    cd.jump = Math.max(0, cd.jump - DT)
    if (this.me.shieldUntil > 0 && this.time >= this.me.shieldUntil) {
      this.me.shieldUntil = 0
      this.events.push({ t: "shieldEnd" })
    }
    if (inp.quit) return this.quit("me")
    this.stepCoward()
    if (this.over) return
    this.stepPower(powerPressed)
    if (skillPressed) this.startSkill(skillPressed, inp)
    if (jumpPressed) this.startJump()
    this.stepPlayer(inp, attackPressed, dodgePressed)
    this.stepAir()
    this.stepShots()
    this.stepWaves()
    this.pickToken()
    for (const m of this.mobs) this.stepMob(m)
    this.separate()
    if (this.me.hp <= 0 && !this.over) {
      this.over = { win: false, at: this.time }
      this.events.push({ t: "end", win: false })
    } else if (this.mobs.every((m) => m.state === "dead") && !this.over) {
      this.over = { win: true, at: this.time }
      this.me.state = "win"
      this.me.t = 0
      this.events.push({ t: "end", win: true })
    }
  }

  /** Atributos da vida que chegam depois de a luta abrir (o pedido ao servidor é em paralelo). */
  /** Os bônus do equipamento por cima do que os atributos dão. */
  private withGear(fx: ReturnType<typeof statEffects>) {
    const g = this.gear
    // nas lutas por status o golpe acompanha a vida do nível; quem pesa é ataque contra defesa
    return { ...fx, dmg: this.rated ? this.hero.hp / PLAYER.hp : fx.dmg * (1 + g.dmg) * this.hero.dmg, warn: fx.warn * (1 + g.warn), stamK: fx.stamK * (1 - g.stam) * this.stamCls }
  }

  setStats(stats: Partial<Stats>) {
    this.fx = this.withGear(statEffects(gearMind(heroStats({ ...BASE_STATS, ...stats }, this.heroLevel), this.gear, this.rated)))
    this.me.rate = this.fx.rate
  }

  /** mm3d-72: desistir (botão, ou o covarde sozinho) = derrota. */
  private quit(who: "me" | "coward") {
    if (this.over) return
    this.over = { win: false, at: this.time, quit: who }
    this.events.push({ t: "end", win: false, quit: who })
  }

  /** Covarde: uma vez por segundo, com a vida baixa, sorteia se desiste (avisa antes). */
  private stepCoward() {
    if (this.temper !== "covarde") return
    if (this.fleeAt) {
      if (this.time >= this.fleeAt) this.quit("coward")
      return
    }
    const sec = Math.floor(this.time)
    if (sec === this.lastSecond) return
    this.lastSecond = sec
    if (this.me.hp >= SOUL_FIGHT.cowardHp * this.me.hpMax || this.me.state === "down") return
    const chance = SOUL_FIGHT.cowardPerS / (1 + this.affection / SOUL_FIGHT.cowardAffHalf)
    if (this.R() >= chance) return
    this.fleeAt = this.time + SOUL_FIGHT.cowardWarn
    this.events.push({ t: "fleeWarn" })
  }

  /** Psicopata: este Poder Máximo sai 3 vezes? */
  private psychoRoll() {
    if (this.temper !== "psicopata") return false
    const k = SOUL_FIGHT.psychoRatio
    const strong = this.mobs.some((m) => m.state !== "dead" && (m.rate.atk >= k * this.rate.atk || m.rate.def >= k * this.rate.def))
    const chance = strong ? SOUL_FIGHT.psychoStrong : Math.min(SOUL_FIGHT.psychoAffMax, this.affection * SOUL_FIGHT.psychoPerAff)
    return chance > 0 && this.R() < chance
  }

  /** Duração do Poder Máximo (o triplo do psicopata dura mais). */
  powerDur() {
    return POWER.dur + (this.psychoTriple ? SOUL_FIGHT.psychoExtra[SOUL_FIGHT.psychoExtra.length - 1] : 0)
  }

  /** Poder: começa com a barra cheia (parado ou golpeando); dispara em fireAt. */
  private stepPower(pressed: boolean) {
    const p = this.me
    if (pressed && (p.power < POWER.max || p.cd.ult > 0)) this.events.push({ t: "denied", id: "ult" })
    else if (pressed && !p.air && (p.state === "idle" || p.state === "attack")) {
      p.power = 0
      this.psychoTriple = this.psychoRoll()
      // a recarga começa quando o poder termina
      p.cd.ult = SKILLS.ult.cd + this.powerDur()
      p.vx = 0
      p.vz = 0
      this.faceNearest()
      this.setPlayer("power")
      this.events.push({ t: "power", x: p.x, z: p.z, facing: p.facing })
      if (this.psychoTriple) this.events.push({ t: "psycho" })
      return
    }
    if (p.state !== "power") return
    // stepPlayer avança o relógio; aqui só o disparo (uma vez, no quadro que cruza cada instante)
    const t = p.t + DT
    if (p.t < POWER.fireAt && t >= POWER.fireAt) this.firePower(1)
    if (this.psychoTriple)
      SOUL_FIGHT.psychoExtra.forEach((d, i) => {
        const at = POWER.fireAt + d
        if (p.t < at && t >= at) this.firePower(i + 2)
      })
  }

  private faceNearest() {
    const p = this.me
    let best = Infinity
    for (const m of this.mobs) {
      if (m.state === "dead" || m.state === "spawn") continue
      const d = Math.hypot(m.x - p.x, m.z - p.z)
      if (d < best) {
        best = d
        p.facing = Math.atan2(m.x - p.x, m.z - p.z)
      }
    }
  }

  /** Toque numa habilidade: recarga, estado permitido e o começo de cada uma. */
  private startSkill(id: SkillId, inp: Input) {
    const p = this.me
    if (p.cd[id] > 0) {
      this.events.push({ t: "denied", id })
      return
    }
    // escudo: a qualquer hora em pé (também levando pancada); as outras: parado ou na volta do golpe
    const free = p.state === "idle" || (p.state === "attack" && p.struck)
    if (id === "shield" ? p.state === "down" || p.state === "win" || p.state === "power" : !free || p.air) return
    p.cd[id] = SKILLS[id].cd
    if (id === "shield") {
      p.shieldUntil = this.time + SKILLS.shield.dur
      this.events.push({ t: "skill", id, x: p.x, z: p.z, facing: p.facing })
      return
    }
    if (id === "dash") {
      let dx = inp.mx
      let dz = inp.mz
      if (Math.hypot(dx, dz) < 0.2) {
        this.faceNearest()
        dx = Math.sin(p.facing)
        dz = Math.cos(p.facing)
      }
      const l = Math.hypot(dx, dz) || 1
      p.dodgeX = dx / l
      p.dodgeZ = dz / l
      p.facing = Math.atan2(p.dodgeX, p.dodgeZ)
      p.dashHit = []
    } else this.faceNearest()
    p.vx = 0
    p.vz = 0
    p.struck = false
    p.queued = false
    this.setPlayer("skill")
    p.skill = id
    this.events.push({ t: "skill", id, x: p.x, z: p.z, facing: p.facing })
  }

  /** Show na luta: decola (parado ou na volta do golpe), com recarga e fôlego. */
  private startJump() {
    const p = this.me
    if (!this.jumps || p.air) return
    if (p.cd.jump > 0) {
      this.events.push({ t: "denied", id: "jump" })
      return
    }
    const free = p.state === "idle" || (p.state === "attack" && p.struck)
    const stam = JUMP.stam * this.fx.stamK
    if (!free || p.stam < stam) return
    p.stam -= stam
    p.cd.jump = JUMP.cd
    p.air = true
    p.plunge = false
    p.vy = JUMP_V
    p.queued = false
    if (p.state === "attack") this.setPlayer("idle")
    this.events.push({ t: "jump", x: p.x, z: p.z, facing: p.facing })
  }

  /** Show na luta: sobe e desce; o pouso do mergulho bate em volta. */
  private stepAir() {
    const p = this.me
    if (!p.air) return
    p.vy -= JUMP_G * DT
    p.y += p.vy * DT
    if (p.y > 0) return
    const slam = p.plunge && p.state === "idle" && !this.over
    p.y = 0
    p.vy = 0
    p.air = false
    p.plunge = false
    if (slam) {
      for (const m of this.mobs) {
        if (m.state === "dead" || m.state === "spawn" || m.y > 1.6) continue
        const dx = m.x - p.x
        const dz = m.z - p.z
        if (Math.hypot(dx, dz) > JUMP.slamR + MOBS[m.kind].radius) continue
        this.damageMob(m, Math.round(JUMP.slamDmg * this.fx.dmg), true, dx, dz, 3, "skill")
      }
    }
    this.events.push({ t: "land", x: p.x, z: p.z, slam })
  }

  private stepWaves() {
    const S = SKILLS.slash
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i]
      const step = S.speed * DT
      w.x += w.dx * step
      w.z += w.dz * step
      w.left -= step
      for (const m of this.mobs) {
        if (m.state === "dead" || m.state === "spawn" || m.y > 1.6 || w.hit.includes(m.id)) continue
        if (Math.hypot(m.x - w.x, m.z - w.z) > S.width / 2 + MOBS[m.kind].radius) continue
        w.hit.push(m.id)
        this.damageMob(m, w.dmg, true, w.dx, w.dz, 3, "skill")
      }
      if (w.left > 0 && Math.hypot(w.x, w.z) <= ARENA_R + 0.5) continue
      this.waves.splice(i, 1)
      this.events.push({ t: "waveEnd", id: w.id, x: w.x, z: w.z })
    }
  }

  private firePower(n = 1) {
    const p = this.me
    const mage = this.combo === MAGE_COMBO
    let healed = 0
    for (const m of this.mobs) {
      if (m.state === "dead" || m.state === "spawn") continue
      const dx = m.x - p.x
      const dz = m.z - p.z
      const d = Math.hypot(dx, dz) - MOBS[m.kind].radius
      if (mage) {
        if (d > POWER.mageR) continue
        this.damageMob(m, Math.round(POWER.mageDmg * this.fx.dmg), true, dx, dz, 3, "ult")
      } else {
        if (d > POWER.bladeRange || Math.abs(angDiff(Math.atan2(dx, dz), p.facing)) > POWER.bladeArc / 2) continue
        this.damageMob(m, Math.round(POWER.bladeDmg * this.fx.dmg), true, dx, dz, 3, "ult")
        healed = POWER.heal
      }
    }
    // a cura do poder cresce junto com a vida máxima
    if (healed) p.hp = Math.min(p.hpMax, p.hp + Math.round((healed * p.hpMax) / PLAYER.hp))
    this.events.push({ t: "powerFire", x: p.x, z: p.z, facing: p.facing, heal: healed, n })
  }

  private stepPlayerIdle() {
    const p = this.me
    p.t += DT
    p.vx *= 0.8
    p.vz *= 0.8
  }

  private setPlayer(s: PlayerState) {
    this.me.state = s
    this.me.t = 0
  }

  private stepPlayer(inp: Input, attackPressed: boolean, dodgePressed: boolean) {
    const p = this.me
    p.t += DT
    const mag = Math.min(1, Math.hypot(inp.mx, inp.mz))
    const tgt = this.target()
    const faceTarget = () => {
      if (tgt) p.facing = Math.atan2(tgt.x - p.x, tgt.z - p.z)
      else if (mag > 0.1) p.facing = Math.atan2(inp.mx, inp.mz)
    }
    if (p.state !== "dodge" && p.state !== "hurt" && p.state !== "down") p.stam = Math.min(PLAYER.stam, p.stam + PLAYER.stamRegen * DT * (p.state === "attack" ? 0.3 : 1))

    // Esquiva: corta o golpe (antes do corte) e a recuperação de qualquer golpe.
    const dodgeStam = DODGE.stam * this.fx.stamK
    const atkStam = PLAYER.attackStam * this.fx.stamK
    if (dodgePressed && !p.air && p.stam >= dodgeStam && (p.state === "idle" || (p.state === "attack" && (!p.struck || p.t > this.combo[p.combo].hitAt / p.rate + 0.08)))) {
      p.stam -= dodgeStam
      let dx = inp.mx
      let dz = inp.mz
      if (mag < 0.2) {
        // Sem direção: para trás, longe do alvo.
        dx = -Math.sin(p.facing)
        dz = -Math.cos(p.facing)
      }
      const l = Math.hypot(dx, dz) || 1
      p.dodgeX = dx / l
      p.dodgeZ = dz / l
      p.autoDodged = false
      this.setPlayer("dodge")
      this.events.push({ t: "dodge" })
    }

    switch (p.state) {
      case "idle": {
        if (attackPressed && p.air) {
          // no ar o golpe é o mergulho (uma vez por pulo, já com alguma altura)
          if (!p.plunge && p.y >= JUMP.minPlunge) {
            p.plunge = true
            p.vy = Math.min(p.vy, -JUMP.plunge)
            faceTarget()
            this.events.push({ t: "plunge", x: p.x, y: p.y, z: p.z, facing: p.facing })
          }
        } else if (attackPressed && p.stam >= atkStam) {
          this.startSwing(0)
          faceTarget()
          break
        }
        const sp = (inp.run ? PLAYER.run : PLAYER.walk) * this.fx.move
        p.vx = inp.mx * sp
        p.vz = inp.mz * sp
        if (tgt && Math.hypot(tgt.x - p.x, tgt.z - p.z) < 9) faceTargetSmooth(p, tgt)
        else if (mag > 0.1) p.facing = turnTo(p.facing, Math.atan2(inp.mx, inp.mz), 12 * DT)
        break
      }
      case "attack": {
        const sw = this.combo[p.combo]
        const hitAt = (sw.hitAt * RANK.durK[p.rank]) / p.rate
        // Destreza encurta só a volta da arma (depois do corte), nunca o golpe.
        const dur = hitAt + ((sw.dur * RANK.durK[p.rank]) / p.rate - hitAt) * this.fx.recoverK
        if (attackPressed && p.chain < MAX_CHAIN - 1) p.queued = true
        // Avança até o corte, depois para.
        const lunge = p.t < hitAt ? sw.lunge : 0
        p.vx = Math.sin(p.facing) * lunge
        p.vz = Math.cos(p.facing) * lunge
        if (!p.struck && p.t >= hitAt) {
          p.struck = true
          this.playerStrike(sw)
        }
        if (p.struck && p.queued && p.t >= hitAt + CHAIN_AFTER && p.stam >= atkStam) {
          this.startSwing(p.chain + 1)
          faceTarget()
        } else if (p.t >= dur) this.setPlayer("idle")
        break
      }
      case "dodge": {
        const k = 1 - Math.max(0, p.t - DODGE.dur * 0.6) / (DODGE.dur * 0.4)
        p.vx = p.dodgeX * DODGE.speed * k
        p.vz = p.dodgeZ * DODGE.speed * k
        if (p.t >= DODGE.dur) this.setPlayer("idle")
        break
      }
      case "hurt":
      case "down": {
        p.vx *= 0.85
        p.vz *= 0.85
        const limit = p.state === "down" ? PLAYER.heavyHurt : PLAYER.hurt
        if (p.t >= limit) this.setPlayer("idle")
        break
      }
      case "win":
        p.vx = 0
        p.vz = 0
        break
      case "power":
        p.vx = 0
        p.vz = 0
        if (p.t >= this.powerDur()) {
          this.psychoTriple = false
          this.setPlayer("idle")
        }
        break
      case "skill":
        if (p.skill === "slash") {
          p.vx = 0
          p.vz = 0
          if (!p.struck && p.t >= SKILLS.slash.fireAt) {
            p.struck = true
            this.castWave()
          }
          if (p.t >= SKILLS.slash.dur) this.endSkill()
        } else {
          const D = SKILLS.dash
          const sp = D.dist / D.dur
          p.vx = p.dodgeX * sp
          p.vz = p.dodgeZ * sp
          for (const m of this.mobs) {
            if (m.state === "dead" || m.state === "spawn" || m.y > 1.6 || p.dashHit.includes(m.id)) continue
            const dx = m.x - p.x
            const dz = m.z - p.z
            if (Math.hypot(dx, dz) > MOBS[m.kind].radius + PLAYER_R + D.width) continue
            p.dashHit.push(m.id)
            this.damageMob(m, Math.round(D.dmg * this.fx.dmg), false, dx, dz, 3, "skill")
          }
          if (p.t >= D.dur) {
            p.vx *= 0.25
            p.vz *= 0.25
            this.endSkill()
          }
        }
        break
    }
    p.x += p.vx * DT
    p.z += p.vz * DT
    const r = Math.hypot(p.x, p.z)
    const max = ARENA_R - PLAYER_R
    if (r > max) {
      p.x *= max / r
      p.z *= max / r
    }
  }

  private endSkill() {
    this.me.skill = null
    this.setPlayer("idle")
  }

  /** Corte Mágico: a lâmina de luz sai à frente de quem joga. */
  private castWave() {
    const p = this.me
    const S = SKILLS.slash
    const w: Wave = { id: ++this.waveSeq, x: p.x + Math.sin(p.facing) * 0.8, z: p.z + Math.cos(p.facing) * 0.8, dx: Math.sin(p.facing), dz: Math.cos(p.facing), left: S.range, dmg: Math.round(S.dmg * this.fx.dmg), hit: [] }
    this.waves.push(w)
    this.events.push({ t: "wave", id: w.id })
  }

  /** Golpe novo: o ranque é sorteado (inteligência puxa para os fortes). `chain` = quantos já seguidos. */
  private startSwing(chain: number) {
    const p = this.me
    p.stam -= PLAYER.attackStam * this.fx.stamK
    const odds = rankOdds(this.fx.intelligence, this.fx.dexterity)
    let roll = this.R()
    let rank = 0 as Rank
    for (let i = 0; i < odds.length; i++) {
      roll -= odds[i]
      if (roll <= 0) {
        rank = i as Rank
        break
      }
    }
    if (this.forceRank !== null) rank = this.forceRank
    p.rank = rank
    p.chain = chain
    p.combo = RANK.slot[rank]
    p.struck = false
    p.queued = false
    this.setPlayer("attack")
    this.events.push({ t: "swing", combo: p.combo, rank })
  }

  /** Maga: a bola de fogo sai do cajado, mirando o inimigo mais perto dentro do cone. */
  private castShot(sw: Swing) {
    const p = this.me
    let dir = p.facing
    let best = Infinity
    for (const m of this.mobs) {
      if (m.state === "dead" || m.state === "spawn") continue
      const a = Math.atan2(m.x - p.x, m.z - p.z)
      const d = Math.hypot(m.x - p.x, m.z - p.z)
      if (d <= sw.range && Math.abs(angDiff(a, p.facing)) <= sw.arc / 2 + 0.2 && d < best) {
        best = d
        dir = a
      }
    }
    const heavy = p.rank >= 2
    const shot: Shot = { id: ++this.shotSeq, x: p.x + Math.sin(dir) * 0.6, y: SHOT.y, z: p.z + Math.cos(dir) * 0.6, dx: Math.sin(dir), dz: Math.cos(dir), left: sw.range, dmg: Math.round(sw.dmg * this.fx.dmg * RANK.dmg[p.rank]), heavy, rank: p.rank }
    this.shots.push(shot)
    this.events.push({ t: "cast", id: shot.id, heavy, rank: p.rank })
  }

  private stepShots() {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]
      const step = SHOT.speed * DT
      s.x += s.dx * step
      s.z += s.dz * step
      s.left -= step
      let hit: Mob | null = null
      for (const m of this.mobs) {
        if (m.state === "dead" || m.state === "spawn" || m.y > 1.6) continue
        if (Math.hypot(m.x - s.x, m.z - s.z) <= MOBS[m.kind].radius + SHOT.radius) {
          hit = m
          break
        }
      }
      const wall = Math.hypot(s.x, s.z) > ARENA_R + 1
      if (!hit && s.left > 0 && !wall) continue
      this.shots.splice(i, 1)
      this.events.push({ t: "boom", id: s.id, x: s.x, y: s.y, z: s.z, heavy: s.heavy, rank: s.rank })
      if (!hit) continue
      // a grande explode em área; a pequena só no alvo
      for (const m of this.mobs) {
        if (m.state === "dead" || m.state === "spawn" || m.y > 1.6) continue
        const d = Math.hypot(m.x - s.x, m.z - s.z)
        const blast = s.rank === 3 ? SHOT.blast * 1.6 : SHOT.blast
        if (m === hit || (s.heavy && d <= blast + MOBS[m.kind].radius)) this.damageMob(m, s.dmg, s.heavy, m.x - s.x + s.dx * 0.3, m.z - s.z + s.dz * 0.3, s.rank)
      }
    }
  }

  /** O corte do jogador: todo inimigo vivo no cone à frente. */
  private playerStrike(sw: Swing) {
    if (this.combo === MAGE_COMBO) return this.castShot(sw)
    const p = this.me
    let any = false
    for (const m of this.mobs) {
      if (m.state === "dead" || m.state === "spawn") continue
      // Harpia alta só leva quando desce.
      if (m.y > 1.6) continue
      const dx = m.x - p.x
      const dz = m.z - p.z
      const d = Math.hypot(dx, dz) - MOBS[m.kind].radius
      if (d > sw.range) continue
      if (Math.abs(angDiff(Math.atan2(dx, dz), p.facing)) > sw.arc / 2 + 0.25) continue
      any = true
      const heavy = p.rank >= 2
      this.damageMob(m, Math.round(sw.dmg * this.fx.dmg * RANK.dmg[p.rank]), heavy, dx, dz, p.rank)
    }
    if (!any) this.events.push({ t: "whiff", id: 0 })
  }

  /** Dano num inimigo (corte ou bola de fogo); (dx, dz) = de onde veio, para o empurrão. */
  private damageMob(m: Mob, base: number, heavy: boolean, dx: number, dz: number, rank: Rank = 3, src?: "skill" | "ult") {
    if (this.rated && src !== "ult") {
      const chance = hitChance(this.rate.acc, m.rate.spd)
      const miss = (chance < 0.5 && this.meLanded.has(m.id)) || this.R() >= chance
      if (miss) {
        this.meLanded.delete(m.id)
        this.events.push({ t: "miss", on: "mob", x: m.x, y: m.y, z: m.z, auto: true })
        return
      }
      this.meLanded.add(m.id)
    }
    // Pancada na brecha (logo depois do golpe dele) dói mais.
    const opening = m.state === "recover" ? 1.25 : 1
    // mm3d-72: escudo do monstro corta o dano
    const guard = m.shieldUntil > this.time ? 1 - MOB_SHIELD.cut : 1
    // R2: o golpe vale ataque × (golpe ÷ golpe médio); passa ataque − defesa, com piso de 10%
    const dmg = this.v2
      ? Math.max(1, Math.round(strikeWeighted(this.rate.atk * opening * guard, m.rate.def, base / (this.comboMean * this.fx.dmg)) * this.dmgK))
      : Math.max(1, Math.round(base * opening * guard * (this.rated ? damageRatio(this.rate.atk, m.rate.def) : 1)))
    m.hp = Math.max(0, m.hp - dmg)
    const dead = m.hp <= 0
    this.events.push({ t: "hit", on: "mob", id: m.id, dmg, x: m.x, y: m.y, z: m.z, heavy, dead, rank, src })
    if (this.me.state !== "power") this.me.power = Math.min(POWER.max, this.me.power + (heavy ? POWER.perHeavy : POWER.perHit) * (1 + this.gear.power))
    if (dead) {
      m.state = "dead"
      m.t = 0
      return
    }
    if (this.boss && this.bossPhase(m)) return
    m.hits++
    const def = MOBS[m.kind]
    // Cambaleia: sem postura, ou quando a postura quebra, ou no golpe forte — mas nunca no meio do golpe dele (só pancada).
    if (m.state !== "strike" && this.time >= m.armorUntil && (m.poise === 0 || m.hits >= m.poise || (heavy && m.poise <= 2))) {
      m.hits = 0
      m.armorUntil = this.time + 1.8
      m.state = "hurt"
      m.t = 0
      m.y = 0
      this.events.push({ t: "stagger", id: m.id })
    }
    // Empurrão.
    const l = Math.hypot(dx, dz) || 1
    const push = heavy ? 0.9 : 0.35
    m.x += (dx / l) * push * (m.poise ? 0.5 : 1)
    m.z += (dz / l) * push * (m.poise ? 0.5 : 1)
  }

  /**
   * D4: a vida do chefão passou de uma fase? Troca a pausa, o passo e soma os golpes; ele para
   * gritando (`roar`) e não cambaleia logo em seguida. Pulo de duas fases num golpe só soma as duas.
   */
  private bossPhase(m: Mob): boolean {
    const phases = BOSSES[this.boss!]
    let changed = false
    while (m.phase < phases.length && m.hp <= phases[m.phase].below * m.hpMax) {
      const ph = phases[m.phase]
      m.phase++
      m.restMul = ph.rest
      m.speedMul = ph.speed
      m.attacks = [...m.attacks, ...ph.add]
      changed = true
    }
    if (!changed) return false
    m.hits = 0
    m.y = 0
    m.ramming = false
    m.armorUntil = this.time + BOSS_ROAR + 1.8
    m.restLeft = 0.4
    this.setMob(m, "roar")
    // a fase como se conta na tela: 2 (Lua Minguante), 3 (Lua Nova)
    this.events.push({ t: "phase", id: m.id, phase: m.phase + 1 })
    return true
  }

  /** Bando: só um lobo ataca por vez; os outros rodeiam. */
  private pickToken() {
    if (this.kind !== "wolf") return
    const cur = this.mobs.find((m) => m.id === this.token)
    if (cur && cur.state !== "dead" && cur.state !== "circle" && cur.state !== "chase") return
    if (cur && (cur.state === "chase" || cur.state === "circle") && cur.restLeft > 0) return
    const alive = this.mobs.filter((m) => m.state !== "dead" && m.state !== "spawn")
    if (!alive.length) return
    alive.sort((a, b) => Math.hypot(a.x - this.me.x, a.z - this.me.z) - Math.hypot(b.x - this.me.x, b.z - this.me.z))
    this.token = alive[0].id
  }

  private setMob(m: Mob, s: MobState) {
    m.state = s
    m.t = 0
  }

  private stepMob(m: Mob) {
    const def = MOBS[m.kind]
    const p = this.me
    m.t += DT
    const dx = p.x - m.x
    const dz = p.z - m.z
    const dist = Math.hypot(dx, dz)
    const toMe = Math.atan2(dx, dz)
    const speed = def.speed * m.speedMul
    m.maxLeft -= DT
    for (const k in m.skillCd) m.skillCd[k] -= DT
    switch (m.state) {
      case "spawn":
        if (m.t >= 0.9) this.setMob(m, def.flies ? "fly" : "chase")
        return
      case "dead":
        m.y = Math.max(0, m.y - 6 * DT)
        return
      case "hurt":
        if (m.t >= 0.5) this.setMob(m, def.flies ? "fly" : "chase")
        return
      case "roar":
        m.facing = turnTo(m.facing, toMe, 3 * DT)
        if (m.t >= BOSS_ROAR) this.setMob(m, "chase")
        return
      case "fly":
      case "chase":
      case "circle": {
        m.restLeft -= DT
        if (def.flies) m.y += (2.6 - m.y) * Math.min(1, 3 * DT)
        const myTurn = this.kind !== "wolf" || this.token === m.id
        // Escolhe golpe quando descansou e está no alcance de algum.
        if (myTurn && m.restLeft <= 0 && p.state !== "down") {
          const opts = m.attacks
            .map((a, i) => ({ a, i }))
            .filter(
              ({ a }) =>
                dist >= a.minD &&
                dist <= a.maxD &&
                (!a.max || m.maxLeft <= 0) &&
                (!a.cd || (m.skillCd[a.id] ?? 0) <= 0) &&
                (a.skill !== "shield" || (m.hp < MOB_SHIELD.below * m.hpMax && m.shieldUntil <= this.time)),
            )
          if (opts.length) {
            let sum = opts.reduce((s, o) => s + o.a.weight, 0) * this.R()
            let pick = opts[0]
            for (const o of opts) {
              sum -= o.a.weight
              if (sum <= 0) {
                pick = o
                break
              }
            }
            m.atk = pick.i
            if (pick.a.max) m.maxLeft = pick.a.max
            if (pick.a.cd) m.skillCd[pick.a.id] = pick.a.cd
            m.windup = pick.a.windup * this.fx.warn
            m.struck = false
            m.facing = toMe
            this.setMob(m, "windup")
            this.events.push({ t: "warn", id: m.id, attack: pick.a.id })
            return
          }
        }
        // Anda: chega na distância de luta; quem não tem a vez rodeia.
        let vx = 0
        let vz = 0
        const want = myTurn ? m.engage : m.engage + 1.6
        if (dist > want + 0.3) {
          vx = (dx / dist) * speed
          vz = (dz / dist) * speed
        } else if (dist < want - 0.6) {
          vx = (-dx / dist) * speed * 0.6
          vz = (-dz / dist) * speed * 0.6
        }
        if (!myTurn || dist <= want + 0.3) {
          // De lado, em volta do jogador.
          vx += (dz / Math.max(dist, 0.1)) * m.side * speed * 0.45
          vz += (-dx / Math.max(dist, 0.1)) * m.side * speed * 0.45
        }
        m.x += vx * DT
        m.z += vz * DT
        m.facing = turnTo(m.facing, toMe, 6 * DT)
        if (this.R() < 0.004) m.side = -m.side
        return
      }
      case "windup": {
        const a = m.attacks[m.atk]
        // Durante o aviso acompanha o jogador devagar (o golpe de área marca o ponto no fim).
        m.facing = turnTo(m.facing, toMe, (a.area ? 2.5 : 1.6) * DT)
        if (a.id === "dive" && def.flies) m.y += (3.4 - m.y) * Math.min(1, 4 * DT)
        if (m.t >= m.windup) {
          const reach = a.reach ?? 0
          m.aimX = m.x + Math.sin(m.facing) * reach
          m.aimZ = m.z + Math.cos(m.facing) * reach
          if (a.leap) {
            // o salto vai até a distância de luta, em linha com a mira do fim do aviso
            m.leapV = Math.max(0, dist - def.radius - PLAYER_R - 0.5) / a.active
          }
          m.flowLeft = 0
          m.ramming = false
          this.setMob(m, "strike")
          this.events.push({ t: "strike", id: m.id, attack: a.id })
          if (a.skill === "shield") {
            // o escudo não bate: liga e pronto
            m.struck = true
            m.shieldUntil = this.time + MOB_SHIELD.dur
            this.events.push({ t: "mobShield", id: m.id, until: m.shieldUntil })
          }
        }
        return
      }
      case "strike": {
        const a = m.attacks[m.atk]
        const v = a.leap ? m.leapV : a.lunge
        // o raio contínuo segue quem joga devagar: dá para sair da linha andando
        if (a.flow) m.facing = turnTo(m.facing, toMe, 0.8 * DT)
        m.x += Math.sin(m.facing) * v * DT
        m.z += Math.cos(m.facing) * v * DT
        if (m.ramming) {
          p.x += Math.sin(m.facing) * v * DT
          p.z += Math.cos(m.facing) * v * DT
          const r = Math.hypot(p.x, p.z)
          const edge = ARENA_R - PLAYER_R
          if (r > edge) {
            p.x *= edge / r
            p.z *= edge / r
          }
        }
        if (a.flow) {
          m.flowLeft -= DT
          if (m.flowLeft <= 0) {
            m.flowLeft = a.flow
            m.struck = false
            this.mobHit(m, a)
          }
        } else if (!m.struck && (!a.leap || m.t >= a.active * 0.75)) this.mobHit(m, a)
        if (m.t >= a.active) {
          this.setMob(m, "recover")
          if (!m.struck) this.events.push({ t: "evade", id: m.id })
        }
        return
      }
      case "recover": {
        const a = m.attacks[m.atk]
        if (def.flies) m.y = Math.max(0, m.y - 4 * DT)
        if (m.t >= a.recover) {
          m.restLeft = (def.rest[0] + (def.rest[1] - def.rest[0]) * this.R()) * m.restMul
          this.setMob(m, def.flies ? "fly" : "chase")
          if (this.kind === "wolf") this.token = -1
        }
        return
      }
    }
  }

  /**
   * mm3d-72 (Alex: "se ele tem muito speed, quando esquivar sozinho, fazer ele realmente esquivar
   * como se tivesse apertado"): a esquiva pela velocidade vira a esquiva do botão — de lado, para
   * longe do golpe —, sem gastar fôlego e sem sorteio (o lado sai da posição).
   */
  private autoDodge(m: Mob) {
    const p = this.me
    const free = p.state === "idle" || (p.state === "attack" && (!p.struck || p.t > this.combo[p.combo].hitAt / p.rate + 0.08))
    if (!free) return
    const dx = p.x - m.x
    const dz = p.z - m.z
    const l = Math.hypot(dx, dz) || 1
    // perpendicular ao golpe, do lado em que já estou em relação à frente dele
    const side = Math.sin(m.facing) * dz - Math.cos(m.facing) * dx >= 0 ? 1 : -1
    let ex = (-dz / l) * side + (dx / l) * 0.35
    let ez = (dx / l) * side + (dz / l) * 0.35
    const el = Math.hypot(ex, ez) || 1
    ex /= el
    ez /= el
    p.dodgeX = ex
    p.dodgeZ = ez
    p.queued = false
    p.autoDodged = true
    this.setPlayer("dodge")
    this.events.push({ t: "dodge" })
  }

  /** O golpe do inimigo acerta? (cone à frente ou área marcada; esquiva na hora certa passa). */
  private mobHit(m: Mob, a: MobAttack) {
    const p = this.me
    const dodging = p.state === "dodge" && p.t >= DODGE.iframeFrom && p.t <= DODGE.iframeTo
    if (dodging && !this.rated) return
    if (p.state === "down" || p.state === "power" || (p.state === "skill" && p.skill === "dash")) return
    let hit = false
    if (a.area) {
      // Área: só no primeiro quadro do ativo.
      if (m.t > DT * 1.5) return
      hit = Math.hypot(p.x - m.aimX, p.z - m.aimZ) <= a.area + PLAYER_R
      m.struck = true
    } else {
      const dx = p.x - m.x
      const dz = p.z - m.z
      const d = Math.hypot(dx, dz) - PLAYER_R
      if (a.line) {
        const along = dx * Math.sin(m.facing) + dz * Math.cos(m.facing)
        const off = Math.abs(dx * Math.cos(m.facing) - dz * Math.sin(m.facing))
        hit = along > 0 && d <= a.range && off <= a.line + PLAYER_R
      } else hit = d <= a.range && Math.abs(angDiff(Math.atan2(dx, dz), m.facing)) <= a.arc / 2 + 0.2
    }
    if (!hit) return
    m.struck = true
    // Show na luta: no alto do pulo, a área e o raio reto passam por baixo
    if (p.air && p.y >= JUMP.over && (a.area || a.line)) {
      this.events.push({ t: "miss", on: "me", x: p.x, y: p.y, z: p.z, auto: false })
      return
    }
    if (this.rated) {
      const chance = hitChance(m.rate.acc, this.rate.spd)
      // 25/11: só a esquiva do BOTÃO usa a chance do botão; a sozinha (autoDodge) segue a regra sozinha — antes um
      // desvio de sorte abria a janela de 90% e os golpes seguintes (a matilha, a 2ª mordida) caíam em corrente
      const manual = dodging && !p.autoDodged
      const evaded = (chance < 0.5 && m.landed) || this.R() < (manual ? dodgeChance(m.rate.acc, this.rate.spd) : 1 - chance)
      m.landed = !evaded
      if (evaded) {
        this.events.push({ t: "miss", on: "me", x: p.x, y: 0, z: p.z, auto: !dodging })
        if (!dodging) this.autoDodge(m)
        return
      }
    }
    // Escudo de luz: corta o dano e segura de pé (sem queda nem pancada)
    const shield = p.shieldUntil > this.time
    const cut = this.rated ? damageRatio(m.rate.atk, this.rate.def) : 1 - this.def
    const dmg = this.v2
      ? Math.max(1, Math.round(strikeWeighted(m.rate.atk, this.rate.def, a.dmg / this.mobSwingRef) * this.foeDmgK * (shield ? 1 - SKILLS.shield.cut : 1)))
      : Math.max(1, Math.round(a.dmg * m.dmgMul * cut * (shield ? 1 - SKILLS.shield.cut : 1)))
    p.hp = Math.max(0, p.hp - dmg)
    const heavy = !!a.heavy
    this.events.push({ t: "hit", on: "me", dmg, x: p.x, z: p.z, heavy, dead: p.hp <= 0, shield })
    // O raio contínuo queima sem derrubar: cada pancada só empurra um pouco.
    const l = Math.hypot(p.x - m.x, p.z - m.z) || 1
    if (a.flow && p.hp > 0) {
      p.x += ((p.x - m.x) / l) * 0.12
      p.z += ((p.z - m.z) / l) * 0.12
      return
    }
    if (a.ram && !shield) m.ramming = true
    // Empurrão para longe de quem bateu.
    if (shield && p.hp > 0) {
      p.x += ((p.x - m.x) / l) * 0.3
      p.z += ((p.z - m.z) / l) * 0.3
      return
    }
    const push = heavy ? 1.4 : 0.6
    p.x += ((p.x - m.x) / l) * push
    p.z += ((p.z - m.z) / l) * push
    p.queued = false
    this.setPlayer(p.hp <= 0 ? "down" : heavy ? "down" : "hurt")
  }

  /** Ninguém atravessa ninguém nem sai da arena. */
  private separate() {
    const p = this.me
    for (const m of this.mobs) {
      if (m.state === "dead" || m.y > 1.2) continue
      const r = MOBS[m.kind].radius
      const dx = m.x - p.x
      const dz = m.z - p.z
      const d = Math.hypot(dx, dz)
      const min = r + PLAYER_R
      if (d < min && d > 1e-4) {
        const push = (min - d) / 2
        m.x += (dx / d) * push
        m.z += (dz / d) * push
        p.x -= (dx / d) * push
        p.z -= (dz / d) * push
      }
    }
    for (let i = 0; i < this.mobs.length; i++) {
      for (let j = i + 1; j < this.mobs.length; j++) {
        const a = this.mobs[i]
        const b = this.mobs[j]
        if (a.state === "dead" || b.state === "dead") continue
        const dx = b.x - a.x
        const dz = b.z - a.z
        const d = Math.hypot(dx, dz)
        const min = MOBS[a.kind].radius + MOBS[b.kind].radius
        if (d < min && d > 1e-4) {
          const push = (min - d) / 2
          a.x -= (dx / d) * push
          a.z -= (dz / d) * push
          b.x += (dx / d) * push
          b.z += (dz / d) * push
        }
      }
    }
    for (const m of this.mobs) {
      const r = Math.hypot(m.x, m.z)
      const max = ARENA_R - MOBS[m.kind].radius
      if (r > max) {
        m.x *= max / r
        m.z *= max / r
      }
    }
  }
}

function faceTargetSmooth(p: PlayerBody, m: Mob) {
  p.facing = turnTo(p.facing, Math.atan2(m.x - p.x, m.z - p.z), 10 * DT)
}

/** Golpe atual do inimigo (para desenhar o aviso). */
export function mobAttack(m: Mob): MobAttack | null {
  if (m.state !== "windup" && m.state !== "strike") return null
  return m.attacks[m.atk] ?? null
}
