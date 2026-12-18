// features/meu-mundo/engine/anim-machine.ts — a MÁQUINA DE ANIMAÇÕES (08/12, Alex: "cria uma máquina de animações
// que junta tudo"; animações do Tripo no jogo).
//
// Um lugar só decide QUAL camada manda no corpo a cada quadro e com que rapidez a troca acontece (crossfade).
// O AvatarRig (avatars.ts) só toca: pede `pickLayer` e, dentro da camada, os pesos de cada clipe.
//
// Camadas, da que vence para a que cede:
//   gincana > luta (boxe/lâminas/monstro) > aparelho (prédio) > paint/ar > veículo > emote > voo > chão
// - chão: parado (idles do Tripo, variações depois de 1 min) → andar → correr; pulo (fase do voo) → pouso;
// - voo: corpos que não tocam o chão (VOADORES) pairam, voam devagar ou rápido; pulo = subir; sem os clipes de voo
//   (vêm da frente A, texto→movimento no Tripo) o voador usa o chão, com o marcador `flyReady` falso;
// - emote: dança, aceno, riso... por comando no chat ("/dançar"); sai sozinho ao andar ou no fim do clipe;
// - luta, veículo, aparelho, paint e gincana continuam com os clipes de cada modo (cada um tem o seu dono).

/** Camadas da máquina, da que vence para a que cede. */
export const LAYERS = ["gincana", "fight", "place", "paint", "ride", "emote", "fly", "ground"] as const
export type AnimLayer = (typeof LAYERS)[number]

export interface LayerInput {
  gincana: boolean
  fight: boolean
  place: boolean
  /** Paint armado, soco ou no ar (o pulo do chão também passa aqui: clipe pela fase do voo). */
  paint: boolean
  ride: boolean
  emote: boolean
  fly: boolean
}

/** A camada que manda neste quadro: a primeira ligada na ordem de LAYERS. */
export function pickLayer(i: LayerInput): AnimLayer {
  for (const l of LAYERS) if (l !== "ground" && i[l]) return l
  return "ground"
}

/**
 * Rapidez da troca (1/s, aproximação exponencial dos pesos): ~3/rate segundos até assentar. Entrar num emote é
 * mais lento que sair dele andando (o corpo responde ao controle na hora).
 */
export const BLEND: Record<AnimLayer | "emoteOut" | "land", number> = {
  gincana: 12,
  fight: 14,
  place: 10,
  paint: 10,
  ride: 7,
  emote: 7,
  emoteOut: 12,
  fly: 6,
  ground: 10,
  land: 16,
}

// ── voo ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Corpos que VOAM (Alex: "o vampiro Brasa voa"): no lugar do chão, pairam e voam. Lista configurável — corpo novo
 * que voa entra aqui (jovem e adulto).
 * 10/12 (Alex: "a raposa Manopla voa igualzinha ao Vampiro Brasa"): a Manopla entra com os mesmos clipes de voo,
 * o pairar na luta e a rajada de energia no ar — é a Brasa do lado das raposas.
 */
export const FLYING_BODIES: ReadonlySet<string> = new Set([
  "vampiro_brasa", "vampira_brasa", "vampiro_brasa_jovem", "vampira_brasa_jovem",
  "raposa_manopla", "raposa_manopla_f", "raposa_manopla_jovem", "raposa_manopla_f_jovem",
])
export const isFlyer = (body: string) => FLYING_BODIES.has(body)

/** Clipes do voo (nomes no motor; arquivo anim-tripo-voo-<conjunto>). FlyHover é o que liga o voo. */
// FlyAtk1..4/FlyCombo (08/12): golpes comuns da Brasa no ar, rajada de energia (laminas/combat-av/family/common.ts FLY_FAM)
export const FLY_CLIPS = ["FlyHover", "FlyUp", "FlyDown", "FlyTakeoff", "FlyLand", "FlyAtk1", "FlyAtk2", "FlyAtk3", "FlyAtk4", "FlyCombo"] as const
export type FlyClip = (typeof FLY_CLIPS)[number]

/** Altura (m, × escala do esqueleto) em que o voador paira: os pés nunca encostam. */
export const HOVER_HEIGHT = 0.35
/** Balanço do pairar (m e Hz): sobe e desce devagar, como quem flutua. */
export const HOVER_BOB = { amp: 0.06, hz: 0.45 }

/**
 * Pesos do voo (09/12, Alex: "não precisa de animações para andar e correr… como um carro"): andando ou correndo, o
 * voador fica no FlyHover e só INCLINA (FLY_LEAN); no pulo, subindo. 10/12: FlyForward/FlyFast saíram de vez (arquivo
 * `-t4` e esta lista; Alex: "isso é um erro" — dobravam o quadril e punham a mão na cabeça).
 */
export function flyTargets(up: boolean, have: (c: FlyClip) => boolean): Partial<Record<FlyClip, number>> {
  if (up && have("FlyUp")) return { FlyUp: 1 }
  return { FlyHover: 1 }
}

/** Inclinação para a frente do voador (graus): andando 5°, correndo 10°, parado volta a 0. `k` = rapidez da troca. */
export const FLY_LEAN = { walk: 5, run: 10, k: 6 }

/** Inclinação alvo (graus) pela velocidade: 0 parado, 5 até andar, sobe a 10 até o meio entre andar e correr. */
export function flyLean(speed: number, natural: { walk: number; run: number }): number {
  if (speed < 0.25) return 0
  const mid = (natural.walk + natural.run) / 2
  const t = Math.max(0, Math.min(1, (speed - natural.walk) / Math.max(0.1, mid - natural.walk)))
  return FLY_LEAN.walk + (FLY_LEAN.run - FLY_LEAN.walk) * t
}

// ── chão: pouso ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Pouso pesado (Land) só depois de uma queda longa: o pulinho de 0,6 s não agacha. */
export const LAND = { minAir: 0.75, dur: 0.55, from: 0.25, to: 0.75 }

// ── emotes ───────────────────────────────────────────────────────────────────────────────────────────────────────

export interface EmoteDef {
  /** Clipes do Tripo (arquivo anim-tripo-extra, nome `T_<clipe>`); um sorteado por vez. */
  clips: readonly string[]
  /** Em laço até andar (dança, cantar); sem = uma vez e volta ao parado. */
  loop?: boolean
}

/**
 * Emotes por comando no chat (sem acento e sem barra; o comando vem como "/dancar", "/dançar 2"...). Fora: esporte
 * (Alex) e os clipes que ficaram ruins no rig (sentado no ar, deitado no ar, subir sem parede).
 */
export const EMOTES: Record<string, EmoteDef> = {
  dancar: { clips: ["dance_01", "dance_02", "dance_03", "dance_04", "dance_05", "dance_06"], loop: true },
  cantar: { clips: ["sing_01", "sing_02", "sing_03", "sing_04"], loop: true },
  acenar: { clips: ["greet_01", "greet_02", "greet_03", "greet_04"] },
  tchau: { clips: ["wave_goodbye_01", "wave_goodbye_02"] },
  palmas: { clips: ["clap"] },
  comemorar: { clips: ["cheer", "victory_celebration"] },
  vitoria: { clips: ["victory_celebration", "t2m_victory_pose"] },
  derrota: { clips: ["defeat_02", "defeat_03", "t2m_kneel_defeat"] },
  rir: { clips: ["laugh_01", "laugh_02"] },
  chorar: { clips: ["cry", "sob"] },
  raiva: { clips: ["angry_01", "angry_02", "angry_03"] },
  medo: { clips: ["afraid", "frightened", "scared_01", "scared_02"] },
  frustrado: { clips: ["frustrated_01", "frustrated_02"] },
  reclamar: { clips: ["complain_01", "complain_02"] },
  reverencia: { clips: ["bow"] },
  coracao: { clips: ["heart_pose"] },
  concordar: { clips: ["agree"] },
  abraco: { clips: ["hug"] },
  telefone: { clips: ["make_a_call_01", "make_a_call_02"], loop: true },
  celular: { clips: ["play_mobile_game"], loop: true },
  flexao: { clips: ["press-up"], loop: true },
  aquecer: { clips: ["warm_up"], loop: true },
  abdominal: { clips: ["cross_body_crunch"], loop: true },
  corda: { clips: ["jump_rope_01", "jump_rope_02"], loop: true },
  cavar: { clips: ["dig", "shovel"], loop: true },
  peso: { clips: ["lift_heavy"], loop: true },
  provocar: { clips: ["t2m_taunt"] },
  poder: { clips: ["t2m_power_up"] },
  mortal: { clips: ["flip"] },
  doido: { clips: ["freaky"] },
  surfar: { clips: ["surf"], loop: true },
}

/** Todos os clipes de emote (os que o arquivo extra precisa ter). */
export const EMOTE_CLIPS: readonly string[] = [...new Set(Object.values(EMOTES).flatMap((e) => e.clips))]

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()

/**
 * Comando de emote no chat: "/dançar" (sorteia), "/dançar 3" (o terceiro). null = fala comum. O sorteio usa a janela
 * de 10 s do relógio: quem vê na mesma hora vê o mesmo clipe.
 */
export function parseEmote(text: string, now = Date.now()): { name: string; clip: string; loop: boolean } | null {
  const m = /^\/(\S+)(?:\s+(\d+))?\s*$/.exec(text.trim())
  if (!m) return null
  const name = fold(m[1])
  const def = EMOTES[name]
  if (!def) return null
  const n = def.clips.length
  const want = m[2] ? Number(m[2]) - 1 : -1
  const i = want >= 0 && want < n ? want : Math.floor(now / 10_000) % n
  return { name, clip: def.clips[i], loop: !!def.loop }
}

/** Nome do clipe de emote no motor. */
export const emoteClipName = (clip: string) => `T_${clip}`
