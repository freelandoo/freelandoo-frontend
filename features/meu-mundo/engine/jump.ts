// features/meu-mundo/engine/jump.ts — o PULO a pé (02/12, pedido do Alex: pular na cidade, nos bairros
// e nos Domínios).
//
// Na rua (bairro e centro) o pulo é só DESENHO: a sala continua decidindo x/z (motion.ts) e o corpo
// sobe e desce por cima disso; os outros veem pela mensagem "jump" da sala. No Domínio o movimento é
// do aparelho, então ali o pulo é física de verdade (dominio/engine/domain-motion.ts): sobe em pedra,
// cai do barranco.

import type { Character } from "./player"

export const JUMP = {
  /** Velocidade de saída (m/s): com G = 18 o pulo chega a ~0,87 m. */
  V0: 5.6,
  G: 18,
  /** Degrau que se sobe andando, sem pular (m). */
  STEP: 0.42,
  /** Rampa mais íngreme que se sobe andando (subida ÷ distância; 0,9 ≈ 42°). */
  MAX_SLOPE: 0.9,
  /** Controle no ar (fração da aceleração do chão). */
  AIR_CONTROL: 0.35,
  /** Pausa mínima entre um pouso e o pulo seguinte (s). */
  COOLDOWN: 0.12,
}

/** Altura máxima do pulo (m). */
export const JUMP_APEX = (JUMP.V0 * JUMP.V0) / (2 * JUMP.G)

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

/** Fase do voo para o clipe (0 saindo do chão, 0,5 no alto, 1 chegando). */
export const airPhase = (vy: number) => clamp01((JUMP.V0 - vy) / (2 * JUMP.V0))

/** Pulo de desenho (rua): `y` = altura acima do chão. */
export class Hop {
  y = 0
  vy = 0
  air = false
  private rest = 0

  /** Começa um pulo; false se já está no ar ou acabou de pousar. */
  start() {
    if (this.air || this.rest > 0) return false
    this.vy = JUMP.V0
    this.air = true
    return true
  }

  step(dt: number) {
    if (!this.air) {
      this.rest = Math.max(0, this.rest - dt)
      return
    }
    this.vy -= JUMP.G * dt
    this.y += this.vy * dt
    if (this.y <= 0) this.reset()
  }

  reset() {
    if (this.air) this.rest = JUMP.COOLDOWN
    this.y = 0
    this.vy = 0
    this.air = false
  }
}

/**
 * Pose no ar: liga o clipe na decolagem, põe o quadro pela fase e solta ao pousar. `wasAir` = o
 * estado do quadro anterior (quem chama guarda).
 */
export function airPose(char: Character, air: boolean, vy: number, wasAir: boolean) {
  if (air && !wasAir) char.jump(0)
  if (air) char.setAirPhase(airPhase(vy))
  if (air !== wasAir) char.setAir(air)
}
