// features/meu-mundo/engine/remote-walker.ts
//
// Pessoa dos OUTROS a pé (mm3d-27; rede ruim 2026-11-29): desenhada um pouco
// no passado, entre dois estados da sala.
//
// mm3d-27: antes o boneco perseguia o último ponto (anda-e-freia a cada
// pacote). Passou a seguir uma linha do tempo com atraso FIXO de 150 ms.
//
// 2026-11-29 — "os outros e os robôs interpolando demais": com a rede
// oscilando (4G, centro cheio) o atraso fixo não bastava. A sala manda a cada
// 100 ms; um pacote 60 ms atrasado já deixava o desenho sem o próximo ponto:
// o boneco PARAVA e depois corria para alcançar. Num pico (TCP segura e
// entrega em rajada) a linha do tempo seguia a CHEGADA: os pacotes
// represados viravam pontos a 20 ms um do outro e o boneco disparava.
//
// COMO FICOU (mesma ideia da correção do meu boneco, walk-sync.ts: separar o
// atraso da rede do movimento de verdade):
// - Cada estado ganha o horário EM QUE SAIU da sala — o ritmo fixo dela
//   (100 ms por estado numa sequência), não o horário em que chegou. Rajada
//   não comprime mais o trajeto.
// - O atraso de desenho se ADAPTA: mede quanto os estados chegam atrasados
//   em relação ao mais rápido dos últimos segundos e desenha com essa folga
//   (rede boa ≈ 150 ms, como antes; 4G ruim até 600 ms). Assim quase nunca
//   falta o próximo ponto.
// - O relógio de desenho muda de folga devagar (±15 % de velocidade), nunca
//   aos saltos.
//
// Só TypeScript que pode ser apagado: o teste do backend carrega este arquivo.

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
/** Acima disto (m) entre estados é teletransporte (porta, portal, sala nova). */
const JUMP = 8
/** Intervalo sem estado (s) que quebra a linha do tempo (parado, aba escondida, rede caiu). */
const GAP = 0.6
const KEEP = 16

interface Sample {
  /** Horário em que saiu da sala (relógio local, ritmo da sala). */
  t: number
  x: number
  z: number
  y: number
  facing: number
  /** Lore v2 B5: o estado de movimento do pacote (andar, correr, sentar…); -1 = não veio. */
  move: number
}

export interface WalkerPose {
  x: number
  z: number
  y: number
  facing: number
  /** B5: o estado do pacote do instante desenhado (o clipe anda junto com o corpo). */
  move?: number
}

const wrap = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}

export class RemoteWalker {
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
  push(now: number, x: number, z: number, facing: number, y = 0, move = -1) {
    const key = `${x}|${z}|${facing}|${y}|${move}`
    if (key === this.key) return
    this.key = key
    const prev = this.s[this.s.length - 1]
    const base = this.base()
    let t: number
    if (prev && (Math.hypot(x - prev.x, z - prev.z) > JUMP || Math.abs(y - prev.y) > 2)) {
      // Teletransporte: sem deslizar.
      this.s.length = 0
      this.rt = null
      t = now - base
    } else if (!prev || now - this.lastArrive > GAP) {
      // Primeiro estado, ou ficou parado / a aba sumiu: recomeça a linha do
      // tempo a partir de onde está desenhado agora, sem "percorrer" o
      // intervalo vazio.
      t = now - base
      if (prev) {
        const from = this.drawn(prev)
        this.s.length = 0
        this.s.push({ ...from, t: t - NOMINAL })
      }
    } else {
      // Na sequência: saiu da sala um intervalo depois do anterior. O relógio
      // da sala escorrega sob carga (intervalo de 105–110 ms): aproxima-se da
      // chegada só um pouco por estado (≤ 20 ms), para seguir esse
      // escorregão sem que um pico de rede distorça o trajeto. A referência
      // é o atraso MÉDIO (oscilação soma zero), não o mínimo.
      const expect = prev.t + NOMINAL
      const pull = Math.max(-0.02, Math.min(0.02, (now - expect - this.meanLag) * 0.05))
      t = expect + pull
    }
    this.lastArrive = now
    const l = now - t
    this.meanLag = this.lag.length ? this.meanLag + (l - this.meanLag) * 0.1 : l
    this.lag.push([now, l])
    while (this.lag.length && this.lag[0][0] < now - WINDOW) this.lag.shift()
    this.s.push({ t, x, z, y, facing, move })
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

  /** Onde `p` está desenhado agora (para recomeçar de lá). */
  private drawn(p: Sample): Sample {
    if (this.rt === null) return p
    const out: WalkerPose = { x: p.x, z: p.z, y: p.y, facing: p.facing, move: p.move }
    this.sample(this.rt, out)
    return { t: p.t, x: out.x, z: out.z, y: out.y, facing: out.facing, move: out.move ?? p.move }
  }

  /** Pose para desenhar em `now` (s). false = sem estado ainda. */
  pose(now: number, out: WalkerPose): boolean {
    if (!this.s.length) return false
    this.delay = this.wantDelay()
    const target = now - this.base() - this.delay
    const dt = this.lastNow === null ? 0 : Math.max(0, now - this.lastNow)
    this.lastNow = now
    if (this.rt === null || Math.abs(target - this.rt) > 0.5 || dt > 0.5) this.rt = target
    else {
      // Muda de folga aos poucos: o boneco anda um pouco mais rápido ou
      // devagar, nunca para nem salta.
      const err = target - (this.rt + dt)
      this.rt += dt + Math.max(-SLEW * dt, Math.min(SLEW * dt, err))
    }
    // Faltou o próximo ponto (pico maior que a folga): o relógio espera no
    // último em vez de seguir sozinho — senão, quando a rajada chega, o
    // boneco salta até onde o relógio foi. Depois alcança acelerando ≤ 15 %.
    const last = this.s[this.s.length - 1]
    if (this.rt > last.t) this.rt = last.t
    this.sample(this.rt, out)
    return true
  }

  private sample(rt: number, out: WalkerPose) {
    const s = this.s
    const last = s[s.length - 1]
    if (rt >= last.t) {
      // Sem extrapolar: parada, a sala não manda estado novo (a posição não
      // muda) e o boneco seguiria além do ponto em que a pessoa parou.
      out.x = last.x
      out.z = last.z
      out.y = last.y
      out.facing = last.facing
      out.move = last.move
      return
    }
    if (rt <= s[0].t) {
      out.x = s[0].x
      out.z = s[0].z
      out.y = s[0].y
      out.facing = s[0].facing
      out.move = s[0].move
      return
    }
    let i = s.length - 2
    while (i > 0 && s[i].t > rt) i--
    const a = s[i]
    const b = s[i + 1]
    const u = Math.min(1, Math.max(0, (rt - a.t) / Math.max(1e-3, b.t - a.t)))
    out.x = a.x + (b.x - a.x) * u
    out.z = a.z + (b.z - a.z) * u
    out.y = a.y + (b.y - a.y) * u
    out.facing = wrap(a.facing + wrap(b.facing - a.facing) * u)
    // o estado vale a partir do pacote: até chegar ao próximo, é o do anterior
    out.move = a.move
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
