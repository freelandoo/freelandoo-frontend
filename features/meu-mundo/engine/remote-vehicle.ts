// features/meu-mundo/engine/remote-vehicle.ts
//
// Veículo dos OUTROS (mm3d-22): desenhado um pouco no passado (DELAY), entre
// dois estados da sala, por Hermite com a velocidade que a sala manda — o
// caminho segue a curva de verdade e a frente acompanha o movimento.
//
// Antes, o veículo perseguia o último ponto (filtro exponencial a 10 Hz):
// andava na CORDA entre os pontos com a frente atrasada e acelerava/freava a
// cada pacote — nas curvas parecia ser empurrado de lado.
//
// 2026-11-29 — rede ruim: mesma linha do tempo do remote-walker.ts (a pé).
// Cada estado ganha o horário em que SAIU da sala (ritmo de 100 ms), não o
// da chegada — antes a rajada do TCP depois de um pico virava pontos a 20 ms
// e o Hermite, com a velocidade da sala num intervalo de 20 ms, fazia o
// veículo disparar. A folga se adapta à fila medida (150–600 ms) e o relógio
// de desenho muda de folga a ±15 %; sem ponto novo segue pela velocidade até
// MAX_EXTRA e espera lá.
//
// Só TypeScript que pode ser apagado: o teste do backend carrega este arquivo
// (por isso a conta da folga está repetida aqui e no remote-walker.ts — um
// import entre os dois quebraria o carregamento pelo Node).

/** Intervalo entre estados da sala (s) — `PATCH_MS` de meuMundo.js. */
const NOMINAL = 0.1
/** Folga mínima e máxima de desenho (s). */
const DELAY_MIN = 0.15
const DELAY_MAX = 0.6
/** Margem acima da pior chegada recente (s). */
const MARGIN = 0.03
/** Janela (s) da medida de atraso da rede. */
const WINDOW = 3
/** Quanto o relógio de desenho pode acelerar/frear para mudar de folga. */
const SLEW = 0.15
/** Sem estado novo, segue pela velocidade no máximo isto (s). */
const MAX_EXTRA = 0.25
/** Acima disto (m) entre estados, é teletransporte: não interpola. */
const JUMP = 12
/** Intervalo sem estado (s) que quebra a linha do tempo (mm3d-27: aba escondida, rede caiu). */
const GAP = 0.6
const KEEP = 16

interface Sample {
  t: number
  x: number
  z: number
  facing: number
  vx: number
  vz: number
}

export interface RemotePose {
  x: number
  z: number
  facing: number
}

const wrap = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}

export class RemoteVehicle {
  private s: Sample[] = []
  private key = ""
  /** Chegadas recentes: [horário de chegada, atraso em relação ao horário de saída]. */
  private lag: [number, number][] = []
  private lastArrive = -Infinity
  private meanLag = 0
  /** Relógio de desenho (horário de saída que está sendo desenhado). */
  private rt: number | null = null
  private lastNow: number | null = null
  /** Folga de desenho atual (s) — painel técnico e teste. */
  delay = DELAY_MIN

  /** Estado da sala (chamar a cada quadro; só conta quando muda). `now` em s. */
  push(now: number, x: number, z: number, facing: number, vx = 0, vz = 0) {
    const key = `${x}|${z}|${facing}`
    if (key === this.key) return
    this.key = key
    const prev = this.s[this.s.length - 1]
    const base = this.base()
    let t: number
    if (prev && Math.hypot(x - prev.x, z - prev.z) > JUMP) {
      // Teletransporte: não interpola.
      this.s.length = 0
      this.rt = null
      t = now - base
    } else if (!prev || now - this.lastArrive > GAP) {
      // Primeiro estado, ou parado / sem rede por um tempo: recomeça de onde
      // está desenhado, sem atravessar o vazio.
      t = now - base
      if (prev) {
        const from: RemotePose = { x: prev.x, z: prev.z, facing: prev.facing }
        if (this.rt !== null) this.sample(this.rt, from)
        this.s.length = 0
        this.s.push({ t: t - NOMINAL, x: from.x, z: from.z, facing: from.facing, vx: 0, vz: 0 })
      }
    } else {
      // Na sequência: saiu um intervalo depois do anterior; aproxima-se da
      // chegada (pelo atraso MÉDIO) ≤ 20 ms por estado, para seguir o relógio
      // da sala sob carga sem que um pico distorça o trajeto.
      const expect = prev.t + NOMINAL
      const pull = Math.max(-0.02, Math.min(0.02, (now - expect - this.meanLag) * 0.05))
      t = expect + pull
    }
    this.lastArrive = now
    const l = now - t
    this.meanLag = this.lag.length ? this.meanLag + (l - this.meanLag) * 0.1 : l
    this.lag.push([now, l])
    while (this.lag.length && this.lag[0][0] < now - WINDOW) this.lag.shift()
    this.s.push({ t, x, z, facing, vx, vz })
    if (this.s.length > KEEP) this.s.shift()
  }

  /** Atraso da chegada mais rápida da janela (a "rede sem fila"). */
  private base() {
    let m = Infinity
    for (const [, l] of this.lag) if (l < m) m = l
    return Number.isFinite(m) ? m : 0
  }

  /** Folga para quase nunca faltar o próximo ponto: um intervalo + a pior fila recente. */
  private wantDelay() {
    const b = this.base()
    let worst = 0
    for (const [, l] of this.lag) if (l - b > worst) worst = l - b
    return Math.min(DELAY_MAX, Math.max(DELAY_MIN, NOMINAL + worst + MARGIN))
  }

  /** Pose para desenhar em `now` (s). false = sem estado ainda. */
  pose(now: number, out: RemotePose): boolean {
    if (!this.s.length) return false
    this.delay = this.wantDelay()
    const target = now - this.base() - this.delay
    const dt = this.lastNow === null ? 0 : Math.max(0, now - this.lastNow)
    this.lastNow = now
    if (this.rt === null || Math.abs(target - this.rt) > 0.5 || dt > 0.5) this.rt = target
    else {
      const err = target - (this.rt + dt)
      this.rt += dt + Math.max(-SLEW * dt, Math.min(SLEW * dt, err))
    }
    // Faltou o próximo ponto: segue pela velocidade até MAX_EXTRA e espera
    // lá — o relógio não corre sozinho (senão salta quando a rajada chega).
    const last = this.s[this.s.length - 1]
    if (this.rt > last.t + MAX_EXTRA) this.rt = last.t + MAX_EXTRA
    this.sample(this.rt, out)
    return true
  }

  private sample(rt: number, out: RemotePose) {
    const s = this.s
    const last = s[s.length - 1]
    if (rt >= last.t) {
      const e = Math.min(rt - last.t, MAX_EXTRA)
      out.x = last.x + last.vx * e
      out.z = last.z + last.vz * e
      out.facing = last.facing
      return
    }
    if (rt <= s[0].t) {
      out.x = s[0].x
      out.z = s[0].z
      out.facing = s[0].facing
      return
    }
    let i = s.length - 2
    while (i > 0 && s[i].t > rt) i--
    const a = s[i]
    const b = s[i + 1]
    const dt = Math.max(1e-3, b.t - a.t)
    const u = (rt - a.t) / dt
    const u2 = u * u
    const u3 = u2 * u
    const h00 = 2 * u3 - 3 * u2 + 1
    const h10 = u3 - 2 * u2 + u
    const h01 = -2 * u3 + 3 * u2
    const h11 = u3 - u2
    out.x = h00 * a.x + h10 * dt * a.vx + h01 * b.x + h11 * dt * b.vx
    out.z = h00 * a.z + h10 * dt * a.vz + h01 * b.z + h11 * dt * b.vz
    out.facing = wrap(a.facing + wrap(b.facing - a.facing) * u)
  }

  reset() {
    this.s.length = 0
    this.key = ""
    this.lag.length = 0
    this.lastArrive = -Infinity
    this.meanLag = 0
    this.rt = null
    this.lastNow = null
  }
}
