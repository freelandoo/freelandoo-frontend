// features/meu-mundo/laminas/engine/show/tier.ts — ESCADA DE BRILHO (Show na luta, pedido do Alex, 16/12).
//
// "Conforme vai upando, as coisas ficam mais e mais com brilho." A régua é o Poder do personagem
// (power/power.ts, `powerScore`: atributos + vida do nível + equipamento). Os números ficam AQUI,
// num lugar só, para o Alex ajustar:
//   degrau 0  < 2.000   só o chão: fumaça pequena, faísca, número na cor do golpe, tremor leve
//   degrau 1  2.000+    + clarão no alvo, fumaça maior
//   degrau 2  5.000+    + lampejo em cruz, mais brilho (bloom), tremor médio
//   degrau 3  10.000+   máximo: cenário escurece LEVE no Poder, bloom cheio, número maior, tremor forte
// 17/12 (o Alex reprovou): nada de tingir a tela; o escuro é leve, neutro e só na hora do Poder.
// Cada camada declara o degrau mínimo em `SHOW_MIN`; dentro do degrau a força sobe suave (`k`).
// Só desenho: o degrau nunca muda dano, alcance nem recarga.

/** Onde cada degrau começa (Poder). */
export const TIER_STEPS = [2000, 5000, 10000] as const

/** Degrau mínimo de cada camada do show. */
export const SHOW_MIN = {
  /** Número na cor do golpe (sempre: ajuda a entender quem bateu). */
  number: 0,
  /** Tremor e parada por força (escala com o degrau). */
  feel: 0,
  /** Fumaça saindo do chão. */
  smoke: 0,
  /** Clarão de luz no corpo de quem apanha. */
  flare: 1,
  /** Lampejo em cruz por cima do clarão (habilidade, crítico, Poder). */
  cross: 2,
  /** Cenário escurecendo (leve) na hora do Poder. */
  dim: 3,
} as const
export type ShowLayer = keyof typeof SHOW_MIN

export interface ShowTier {
  /** 0–3. */
  tier: number
  /** 0–1 dentro do degrau (o 3 sobe até 15.000 e para). */
  k: number
  /** 0–1 na escada inteira (0 = Poder 0, 1 = máximo). */
  all: number
}

const TOP = 15000

export function showTier(power: number): ShowTier {
  const p = Math.max(0, Number(power) || 0)
  const edges = [0, ...TIER_STEPS, TOP]
  let tier = 0
  while (tier < 3 && p >= TIER_STEPS[tier]) tier++
  const k = Math.min(1, (p - edges[tier]) / (edges[tier + 1] - edges[tier]))
  // escada inteira: cada degrau vale ¼, com a parte de dentro suave
  return { tier, k, all: Math.min(1, (tier + k) / 4) }
}

export const layerOn = (t: ShowTier, layer: ShowLayer) => t.tier >= SHOW_MIN[layer]

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Valor que sobe pela escada (de `lo` no Poder 0 até `hi` no máximo). */
export const byTier = (t: ShowTier, lo: number, hi: number) => lerp(lo, hi, t.all)

/** Força da camada de brilho da luta (a GlowLayer já era 0,5 para todos: nunca abaixo disso; máximo 0,56). */
export const glowOf = (t: ShowTier) => byTier(t, 0.5, 0.56)
/** No Poder a camada de brilho baixa para isto (× glowOf): os acertos empilhados estouravam em branco. */
export const GLOW_ULT = 0.3
/** Quanto o mundo fica na hora do Poder (0,78 = 22% mais escuro: leve, para o poder brilhar). */
export const DIM_POWER = 0.78
/** Quadro de anime de quem é da onda: escuro neutro (antes a cor do golpe cobria a tela inteira de vinho). */
export const SHOW_FRAME = "#0b0b10"
/** Multiplica tremor e parada (degrau 0 = leve; máximo = a tabela cheia). */
export const feelOf = (t: ShowTier) => byTier(t, 0.45, 1)
/** Multiplica o tamanho da fumaça e o número de baforadas. */
export const smokeOf = (t: ShowTier) => byTier(t, 0.6, 1.15)
/** Multiplica o tamanho do número de dano (máximo = maior). */
export const numberOf = (t: ShowTier) => byTier(t, 0.85, 1.2)
