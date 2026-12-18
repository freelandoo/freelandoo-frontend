// features/meu-mundo/laminas/engine/show/tier.ts — o show da luta CRESCE COM O PERSONAGEM (Show na luta).
//
// 18/12 (Alex): "tira a regra de 2.000, 5.000 e 10.000; deixa conforme vai passando o tempo; quando fica adulto,
// todos os golpes ficam 100%". A régua deixou de ser o Poder: é a IDADE do personagem (combat-av/growth.ts,
// `growthOfLife`: dias de vida + vitórias até o adulto), de 0 (nasceu) a 1 (adulto). As peças dos poderes
// acendem uma a uma pela idade (Kit, combat-av/family/fx.ts); aqui ficam as camadas do jogo (número, tremor,
// fumaça, clarão, lampejo, escuro do Poder), cada uma com a idade em que aparece.
// Só desenho: a idade nunca muda dano, alcance nem recarga.

/** Idade (0–1) em que cada camada do show aparece. */
export const SHOW_MIN = {
  /** Número na cor do golpe (sempre: ajuda a entender quem bateu). */
  number: 0,
  /** Tremor e parada por força (sobe com a idade). */
  feel: 0,
  /** Fumaça saindo do chão. */
  smoke: 0,
  /** Clarão de luz no corpo de quem apanha. */
  flare: 0.3,
  /** Lampejo em cruz por cima do clarão (habilidade, crítico, Poder). */
  cross: 0.6,
  /** Cenário escurecendo (leve) na hora do Poder. */
  dim: 0.9,
} as const
export type ShowLayer = keyof typeof SHOW_MIN

export interface ShowTier {
  /** 0–1: a idade do show (1 = adulto, tudo). */
  all: number
}

/** A idade do show (0 = nasceu, 1 = adulto). */
export function showTier(growth: number): ShowTier {
  const g = Number(growth)
  return { all: Math.max(0, Math.min(1, Number.isFinite(g) ? g : 1)) }
}

export const layerOn = (t: ShowTier, layer: ShowLayer) => t.all >= SHOW_MIN[layer]

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Valor que sobe pela escada (de `lo` no nascimento até `hi` no adulto). */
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
