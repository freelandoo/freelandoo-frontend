// features/meu-mundo/laminas/engine/show/dim.ts — o cenário escurece no golpe forte (Show na luta, S1, 16/12).
//
// Na arena de areia ao sol o efeito some no claro. Durante habilidade, crítico e Poder o mundo
// baixa (as luzes do palco, o fundo e a neblina, pelo `setDim` do laminas-game) e o que é efeito
// continua aceso: os materiais de efeito não usam luz, e os corpos têm emissiva própria (o avatar
// fica aceso no escuro, o cenário não). Entra rápido, segura e volta suave.
//
// Sem luz nova: os materiais da luta já passam do limite de 4 luzes (hemi, sol, vfx, assinatura);
// uma luz a mais empurraria a luz da assinatura para fora dos shaders.

export interface DimKick {
  /** Quanto o mundo fica (0,4 = 40% da luz). */
  depth: number
  /** Segura escuro por (s), depois da entrada. */
  hold: number
}

const IN = 0.07
const OUT = 0.3

export class ShowDim {
  private t = 0
  private life = 0
  private depth = 1
  private active = false

  constructor(private readonly apply: (k: number) => void) {}

  /** Escurece (o mais escuro e o mais longo vencem quando dois golpes caem juntos). */
  kick(k: DimKick) {
    // continua de onde está (sem pulo de luz): o relógio volta ao ponto da entrada com o mesmo nível
    const cur = this.level()
    const remaining = this.active ? this.life - this.t : 0
    this.depth = this.active ? Math.min(this.depth, k.depth) : k.depth
    this.t = IN * cur
    this.life = Math.max(IN + k.hold + OUT, this.t + remaining)
    this.active = true
  }

  /** 0 = aceso, 1 = no fundo do escuro. */
  private level() {
    if (!this.active) return 0
    if (this.t < IN) return this.t / IN
    const out = this.life - this.t
    return out < OUT ? Math.max(0, out / OUT) : 1
  }

  get on() {
    return this.active
  }

  /** `blocked` = o cinema do Poder cuida da luz sozinho: corta sem mexer. */
  tick(dt: number, blocked: boolean) {
    if (!this.active) return
    if (blocked) {
      this.active = false
      return
    }
    this.t += dt
    if (this.t >= this.life) {
      this.active = false
      this.apply(1)
      return
    }
    const s = this.level()
    this.apply(1 - (1 - this.depth) * s * s * (3 - 2 * s))
  }

  /** Corta na hora, devolvendo a luz. */
  stop() {
    if (this.active) this.apply(1)
    this.active = false
  }
}
