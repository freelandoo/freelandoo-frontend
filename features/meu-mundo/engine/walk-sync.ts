// features/meu-mundo/engine/walk-sync.ts
//
// Reconciliação da pessoa A PÉ prevista com a sala (2026-11-29).
//
// O PROBLEMA QUE ISTO RESOLVE: a posição que a sala manda chega atrasada
// (meia latência + até 100 ms do patch + o passo de 50 ms). A correção antiga
// comparava essa posição VELHA com a posição de AGORA: correndo, a diferença
// já era de metros só pelo atraso. Passou da folga (pico de 4G, rede
// oscilando, centro cheio), o personagem era puxado para trás a cada quadro
// e, acima de 6 m, teletransportado — o "travando ao correr pelo centro". Ao
// parar, convergia para a sala que ainda vinha chegando: recuava e voltava.
//
// COMO FICOU (mesma ideia do carro, car-sync.ts): guardamos o nosso próprio
// passado (2 s). Cada posição nova da sala é comparada com o ponto do passado
// MAIS PARECIDO (posição + rumo) — isso absorve o atraso sem medir ping — e só
// a diferença real (colisão divergente, curva aplicada um pouco depois na
// sala) é corrigida, aos poucos. O passado anda junto com a correção já
// aplicada, para o próximo estado não corrigir duas vezes. Acima de 6 m (aba
// que voltou, sala que te parou) assume a posição da sala.

/** Quanto passado guardar (ms): cobre ping + patch + um pico de rede. */
const KEEP_MS = 2000
/** Tempo de assentamento da correção (s). */
const SETTLE_S = 0.3
/** Acima disso, assume a posição da sala de uma vez (m). */
export const WALK_SNAP_M = 6
/**
 * Velocidade máxima da correção (m/s). A sala aplica a intenção quando ela
 * CHEGA: num pico de rede a curva vale lá mais tarde e o trajeto diverge de
 * verdade (metros). Corrigir isso em 0,3 s era um tranco de ~0,2 m por quadro;
 * com teto vira um deslize contínuo, bem abaixo da corrida.
 */
const MAX_FIX_MPS = 2
/** Abaixo disso não corrige (m): oscilação da rede numa curva, arredondamento. */
const DEADZONE_M = 0.15
/** Peso do rumo na busca do ponto mais parecido (m por rad). */
const YAW_WEIGHT = 0.5

interface Past {
  t: number
  x: number
  z: number
  facing: number
}

export interface WalkBody {
  x: number
  z: number
  facing: number
}

const wrap = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}

export class WalkReconciler {
  private past: Past[] = []
  private key = ""
  private pend = { x: 0, z: 0 }
  /** Distância entre o previsto e a sala no último estado (painel técnico). */
  err = 0

  reset() {
    this.past.length = 0
    this.key = ""
    this.pend = { x: 0, z: 0 }
    this.err = 0
  }

  /** Guarda a posição prevista deste quadro (depois do passo e da correção). */
  record(b: WalkBody, now: number) {
    this.past.push({ t: now, x: b.x, z: b.z, facing: b.facing })
    while (this.past.length && this.past[0].t < now - KEEP_MS) this.past.shift()
  }

  /**
   * Posição da sala. Só faz conta quando ela muda (a sala manda a 10 Hz).
   * Devolve "snap" quando assumiu a posição da sala de uma vez.
   */
  observe(b: WalkBody, x: number, z: number, facing: number): "snap" | "soft" | "none" {
    const key = `${x}|${z}|${facing}`
    if (key === this.key) return "none"
    this.key = key
    let best: Past | null = null
    let bestD = Infinity
    for (const p of this.past) {
      const d = Math.hypot(x - p.x, z - p.z) + YAW_WEIGHT * Math.abs(wrap(facing - p.facing))
      if (d < bestD) {
        bestD = d
        best = p
      }
    }
    const h = best ?? { t: 0, x: b.x, z: b.z, facing: b.facing }
    const dx = x - h.x
    const dz = z - h.z
    this.err = Math.hypot(dx, dz)
    if (this.err > WALK_SNAP_M) {
      b.x = x
      b.z = z
      this.past.length = 0
      this.pend = { x: 0, z: 0 }
      return "snap"
    }
    this.pend = this.err < DEADZONE_M ? { x: 0, z: 0 } : { x: dx, z: dz }
    return "soft"
  }

  /** Aplica a parte da correção que cabe neste quadro. */
  apply(b: WalkBody, dt: number) {
    const p = this.pend
    if (!p.x && !p.z) return
    const k = 1 - Math.exp(-dt / SETTLE_S)
    const left = Math.hypot(p.x, p.z)
    const cap = MAX_FIX_MPS * dt
    const f = left * k > cap ? cap / left : k
    const sx = p.x * f
    const sz = p.z * f
    b.x += sx
    b.z += sz
    p.x -= sx
    p.z -= sz
    if (Math.abs(p.x) < 1e-4 && Math.abs(p.z) < 1e-4) this.pend = { x: 0, z: 0 }
    // O passado anda junto: o próximo estado da sala não corrige de novo.
    for (const h of this.past) {
      h.x += sx
      h.z += sz
    }
  }
}
