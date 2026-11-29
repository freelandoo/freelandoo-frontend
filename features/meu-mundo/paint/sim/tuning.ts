// features/meu-mundo/paint/sim/tuning.ts — PAINT (mm3d-35): os números do jogo.
//
// Regra única: o navegador e a sala (src/utils/meuMundoPaint.js, GERADO deste
// diretório por scripts/build-paint-sim.js no back) usam os mesmos valores.
// Unidades: metros, segundos, m/s. y para cima; o chão das ilhas é o topo.

/**
 * As quatro tintas. O índice é o que viaja na rede. mm3d-46 (pedido do Alex):
 * a ponte virou LARANJA, o dano PRETO, a cama elástica VERMELHA e entrou o
 * MURO (amarelo holográfico, mm3d-46b) — munição só pelo ícone da Freelandoo.
 */
export const PAINT = {
  /** Laranja: plataforma (ponte). */
  BRIDGE: 0,
  /** Preto: dano; apaga a tinta do outro time (o muro aguenta `wallHits`). */
  HARM: 1,
  /** Vermelho: cama elástica (mm3d-35e: quem pisa é lançado para cima). */
  STEP: 2,
  /**
   * Turquesa (mm3d-62, pedido do Alex): muro de gelatina em pé, igual à cama
   * elástica vermelha — quem bate nele é EMPURRADO para trás. Jogado num
   * adversário (de preferência no ar) ele voa longe.
   */
  WALL: 3,
} as const
export type PaintColor = 0 | 1 | 2 | 3

export const PAINT_COLORS = ["#FF7A1A", "#1A161D", "#E5222E", "#16D6C4"] as const

export const TUNING = {
  /** Passo fixo da física do corpo. */
  step: 1 / 60,
  gravity: 22,
  walk: 4.4,
  run: 6.6,
  /** Pulo: 7,6 m/s com g 22 → ~1,31 m de altura, ~0,69 s no ar. */
  jumpV: 7.6,
  /** Pulo duplo (mm3d-35c, pedido do Alex): mais um pulo no ar, um pouco mais baixo. */
  maxJumps: 2,
  airJumpV: 7.0,
  /** Controle no ar (fração da aceleração no chão). */
  airControl: 0.55,
  accel: 30,
  /** Quanto o corpo sobe sozinho num degrau (sem pular). */
  stepUp: 0.42,
  /** Raio e altura do corpo (cápsula). */
  bodyR: 0.4,
  bodyH: 1.75,
  /** Abaixo disto caiu nas nuvens: volta à base. */
  fallY: -26,
  /** Tolerância de "pisando" para pular logo depois de sair da borda. */
  coyote: 0.12,

  /** Munição por cor: começa, máximo, recarga da cápsula. */
  ammoStart: 45,
  ammoMax: 90,
  capsuleGive: 35,
  capsuleRespawn: 10,
  capsuleR: 1.1,
  /** Tiros por segundo segurando o botão (índice = cor). */
  fireRate: [7, 6, 3.5, 4] as readonly number[],
  /** Custo em munição de cada tiro (índice = cor). */
  cost: [1, 1, 2, 1] as readonly number[],
  /**
   * Alcance (m) do raio de cada cor. mm3d-63: ponte, cama elástica e muro vão
   * longe (48 m). Pedido do Alex (29/11): a PRETA é a de MAIOR alcance — 340 m
   * cobre de uma borda à outra de todos os mapas (o mais largo, a Cidade, tem
   * 328 m). Antes eram 24 m e o rastro ia até a mira: a bolinha "chegava" no
   * adversário e não acertava. A troca é a pontaria: o raio é instantâneo e o
   * alvo (cápsula de 1,1 m) fica pequeno de longe; dano e cadência ficaram.
   */
  range: [48, 340, 48, 48] as readonly number[],

  /**
   * Ponte (laranja): placa QUADRADA (mm3d-62c, pedido do Alex: laranja,
   * vermelha e turquesa quadradas e do mesmo tamanho — a laranja de base com
   * as pontas completas). `bridgeR` = meio lado; gira para a mira.
   */
  bridgeR: 1.25,
  bridgeH: 0.34,
  /** Cama elástica (amarelo, mm3d-35e): almofada baixa (dá para entrar andando) que lança para cima. */
  stepR: 1.25,
  stepH: 0.34,
  /** Velocidade do lançamento: ~4,6 m de altura (+ o pulo no ar; o topo pede 5,2 m). */
  bounceV: 14.6, // mm3d-62c: a placa ficou 6 cm mais baixa — ~4,85 m
  /**
   * Muro (mm3d-46): placa em pé atravessada na mira, nasce no chão onde ela
   * bate (ou logo à frente). Comprimento, espessura e altura (o pulo duplo
   * não passa por cima; a cama elástica passa). Começa sem munição: o ícone
   * da Freelandoo dá `wallGive`.
   */
  wallLen: 2.5,
  wallT: 0.34,
  wallH: 2.5,
  wallReach: 46, // mm3d-62b: o muro vai longe (ilha de cima, do outro lado do vão)
  /** Tiros pretos do outro time até o muro cair. */
  wallHits: 3,
  wallStart: 0,
  wallGive: 15,
  wallMax: 30,
  /**
   * Empurrão do muro (mm3d-62): quem encosta sai para trás (horizontal) e um
   * pouco para cima; o tiro do muro que pega o adversário em cheio empurra
   * para longe de quem atirou (no ar quase não há controle: cai da ilha).
   */
  wallBounce: 11,
  wallBounceLift: 5,
  wallShove: 12.5,
  wallShoveLift: 6,
  /** O ícone volta depois de (s). */
  logoRespawn: 18,
  /** Tinta some depois de (s) e cada jogador tem no máximo N manchas. */
  blobLife: 45,
  blobsPerPlayer: 60,

  /** Sangue (mm3d-38: barra no lugar dos 5 corações), soco e dano. */
  hpMax: 100,
  harmDmg: 20,
  punchDmg: 15,
  punchRange: 1.8,
  punchCos: 0.5, // cone de 60° para cada lado
  punchCooldown: 0.6,
  punchKnock: 8.5,
  punchLift: 4.5,
  harmKnock: 3.2,
  harmLift: 2,
  /** Raio do alvo do tiro (cápsula do outro jogador). */
  hitR: 0.55,
  /** Nocaute: s até voltar à base; depois de voltar, s sem tomar dano. */
  koTime: 3,
  shield: 2,

  /** Gatinhos. */
  catR: 1.3,
  catsToPortal: 20,
  portalR: 1.8,

  /** Chefão (mm3d-38: gato-gorila de porcelana, 10 m — o Alex pediu +5 m; anda apoiado nas mãos). */
  bossHp: 4000,
  bossHarm: 20,
  bossPunch: 10,
  bossR: 3.8,
  bossH: 10,
  /** Anda até a vítima (m/s), vira (rad/s) e não sai deste raio do centro da ilha. */
  bossWalk: 3.6,
  bossTurn: 2.2,
  bossLeash: 16,
  /** Pausa entre um golpe e outro (s). */
  bossRest: 1.1,
  /**
   * Golpes: `hit` = s depois do começo em que acerta, `dur` = duração toda.
   * Patada: cone na frente. Tapa no chão: círculo à frente dele (pula e bate
   * as duas mãos). Rugido: sem dano (quando o primeiro chega e na metade da vida).
   */
  bossSwipe: { reach: 9, cos: 0.35, hit: 0.75, dur: 1.7, dmg: 30, knock: 7, lift: 4.5 },
  bossSlam: { ahead: 6, r: 7.5, hit: 1.15, dur: 2.4, dmg: 45, knock: 5.5, lift: 6.5 },
  bossRoar: { dur: 2.2 },

  /**
   * B11 (cronograma 2026-11): o MORKHAN persegue quem completa os 20 gatinhos
   * do time até a pessoa entrar no portal ou cair. Segue o RASTRO de quem ele
   * caça (os pontos em que ela pisou): não atravessa o vazio, salta só onde
   * ela saltou. Corre a 90% da corrida e arranca de tempos em tempos; o golpe
   * é o empurrão do muro (`wallShove`/`wallShoveLift`), sem dano.
   */
  morkhan: {
    /** s parado surgindo antes de correr (a vantagem de quem foge). */
    rise: 1.8,
    /** Velocidade (m/s) = 90% da corrida; na arrancada × `dashK`. */
    speed: 5.94,
    dashK: 1.55,
    dashEvery: 6.5,
    dashDur: 1.1,
    /** Nasce este tanto (m de rastro) atrás de quem caça. */
    behind: 14,
    /** Rastro: um ponto a cada `trailStep` m pisados; guarda `trailKeep` de cada um. */
    trailStep: 0.6,
    trailKeep: 60,
    /** Passo andando entre dois pontos (o resto é salto). */
    walkGap: 1.5,
    walkRise: 0.7,
    /** Salto: velocidade horizontal e altura extra do arco. */
    leapV: 7.5,
    leapLift: 1.4,
    /** Golpe: alcance para começar, para acertar, quando acerta, duração e descanso. */
    reach: 2.4,
    hitReach: 3.1,
    hit: 0.42,
    dur: 0.95,
    rest: 1.4,
    /** Altura do corpo (o deus de 3,2 m). */
    h: 3.2,
  },

  /** Partida. */
  matchTime: 600,
  countdown: 5,
} as const

/** Modos de partida: jogadores por time. */
export const PAINT_MODES = { solo: 1, "1v1": 1, "2v2": 2, "3v3": 3 } as const
export type PaintMode = keyof typeof PAINT_MODES
export function modeTeams(mode: PaintMode) {
  return mode === "solo" ? 1 : 2
}
export function modeCapacity(mode: PaintMode) {
  return PAINT_MODES[mode] * modeTeams(mode)
}
/** Teto de munição da cor (o muro tem o dele). */
export function ammoCap(c: PaintColor) {
  return c === PAINT.WALL ? TUNING.wallMax : TUNING.ammoMax
}
