// features/meu-mundo/laminas/engine/show/feel.ts — tremor e parada no impacto por FORÇA (Show na luta, S1, 16/12).
//
// O Alex pediu a tela tremendo e o mundo parando no golpe, como nos RPGs de ação de anime. Uma
// tabela só, para quem bate e para quem apanha: básico pequeno, habilidade médio, Poder grande.
// Só desenho: não muda dano, alcance nem recarga. O tremor é o "trauma" do laminas-game
// (0–1, a câmera anda por trauma²), a parada é em segundos de mundo quase parado.

/** 0 = básico leve · 1 = básico forte/2º do combo · 2 = habilidade/crítico · 3 = Poder, S, nocaute. */
export type ShowForce = 0 | 1 | 2 | 3

export interface ImpactFeel {
  shake: number
  stop: number
}

const FEEL: readonly ImpactFeel[] = [
  { shake: 0.2, stop: 0.045 },
  { shake: 0.28, stop: 0.06 },
  { shake: 0.42, stop: 0.085 },
  { shake: 0.62, stop: 0.12 },
]

/** Quando quem apanha é o próprio jogador, o tremor vem um pouco menor (a tela não pode virar borrão). */
export function impactFeel(force: number, calm: boolean, onMe = false): ImpactFeel {
  const f = FEEL[Math.max(0, Math.min(3, Math.round(force)))]
  const k = onMe ? 0.85 : 1
  // movimento reduzido: tremor a 30% e o mundo nunca para
  return calm ? { shake: f.shake * 0.3 * k, stop: 0 } : { shake: f.shake * k, stop: f.stop }
}
