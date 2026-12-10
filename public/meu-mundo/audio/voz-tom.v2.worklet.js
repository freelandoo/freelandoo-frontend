// public/meu-mundo/audio/voz-tom.worklet.js — muda o TOM da fala sem mudar o ritmo NEM as vogais.
// Usado por features/meu-mundo/engine/audio/voice.ts nas falas do personagem do jogador.
//
// 10/12/2026 (Alex: "os grandões estão tão graves que não dá para entender"; "meio chiado, como no telefone"):
// a versão anterior lia uma linha de atraso em outra velocidade, então descia junto o timbre (as vogais), e
// emendava pedaços de 50 ms sem alinhar as ondas (o chiado). Agora é PSOLA: acha o período da voz, recorta um
// grão por período e só muda a DISTÂNCIA entre os grãos. O timbre fica; consoante sem voz (s, f, ch) passa limpa.
// O fator chega por port.postMessage(número): < 1 = mais grave, > 1 = mais agudo, 1 = passa direto.
class VozTom extends AudioWorkletProcessor {
  constructor() {
    super()
    this.s = 1
    this.N = 16384
    this.mask = this.N - 1
    this.x = new Float32Array(this.N) // entrada
    this.acc = new Float32Array(this.N) // soma dos grãos
    this.win = new Float32Array(this.N) // soma das janelas
    this.t = 0 // amostras lidas
    this.maxP = Math.round(sampleRate / 75)
    this.minP = Math.round(sampleRate / 520)
    this.unv = Math.round(sampleRate * 0.005) // passo sem voz
    this.lat = this.maxP * 3 // atraso fixo (~40 ms)
    this.mark = this.maxP * 2 // próximo grão, no tempo da entrada
    this.prev = -1 // centro do último grão com voz
    this.P = 0
    this.D = 4
    this.M = Math.round((sampleRate * 0.024) / this.D)
    this.ds = new Float32Array(this.M + Math.ceil(this.maxP / this.D) + 4)
    this.port.onmessage = (e) => {
      const v = Number(e.data)
      this.s = v > 0.25 && v < 2 ? v : 1
    }
  }

  /** Período da voz em volta de `c` (amostras), ou 0 se não há voz (consoante, sopro, silêncio). */
  period(c) {
    const { D, M, ds, x, mask } = this
    const lo = Math.floor(this.minP / D)
    const hi = Math.ceil(this.maxP / D)
    const n = M + hi + 2
    const from = c - ((n * D) >> 1)
    let mean = 0
    for (let i = 0; i < n; i++) {
      let v = 0
      for (let k = 0; k < D; k++) v += x[(from + i * D + k) & mask]
      ds[i] = v / D
      mean += ds[i]
    }
    mean /= n
    for (let i = 0; i < n; i++) ds[i] -= mean
    let e0 = 0
    for (let i = 0; i < M; i++) e0 += ds[i] * ds[i]
    if (e0 / M < 1e-6) return 0
    let el = 0
    for (let i = lo; i < lo + M; i++) el += ds[i] * ds[i]
    const r = this.r || (this.r = new Float32Array(hi + 2))
    let best = 0
    for (let L = lo; L <= hi; L++) {
      let a = 0
      for (let i = 0; i < M; i++) a += ds[i] * ds[i + L]
      r[L] = a / Math.sqrt(e0 * el + 1e-12)
      if (r[L] > best) best = r[L]
      el += ds[L + M] * ds[L + M] - ds[L] * ds[L]
    }
    if (best < (this.P ? 0.5 : 0.6)) return 0
    // o primeiro pico perto do melhor (não cai uma oitava)
    for (let L = lo + 1; L < hi; L++) {
      if (r[L] >= best * 0.88 && r[L] >= r[L - 1] && r[L] >= r[L + 1]) {
        const q = r[L - 1] - 2 * r[L] + r[L + 1]
        return (L + (q ? (0.5 * (r[L - 1] - r[L + 1])) / q : 0)) * D
      }
    }
    return 0
  }

  /** Centro do grão perto de `c`: o ponto mais parecido com o grão anterior (ondas alinhadas). */
  align(c, P) {
    const { x, mask } = this
    const h = Math.round(P / 2)
    let at = c
    let top = -Infinity
    for (let d = -h; d <= h; d += 2) {
      let a = 0
      if (this.prev < 0) a = Math.abs(x[(c + d) & mask])
      else for (let i = -h; i <= h; i += 4) a += x[(c + d + i) & mask] * x[(Math.round(this.prev) + i) & mask]
      if (a > top) {
        top = a
        at = c + d
      }
    }
    if (this.prev < 0) return at
    // ajuste fino, com fração de amostra (sem ele a emenda chia nos agudos)
    const q = Math.round(this.prev)
    const sim = (k) => {
      let a = 0
      for (let i = -h; i <= h; i += 2) a += x[(k + i) & mask] * x[(q + i) & mask]
      return a
    }
    let b = 3
    let sb = -Infinity
    const v = []
    for (let k = at - 3; k <= at + 3; k++) v.push(sim(k))
    for (let k = 1; k < 6; k++) if (v[k] > sb) { sb = v[k]; b = k }
    const den = v[b - 1] - 2 * v[b] + v[b + 1]
    const f = den < 0 ? (0.5 * (v[b - 1] - v[b + 1])) / den : 0
    return at - 3 + b + Math.max(-0.5, Math.min(0.5, f)) + (this.prev - q)
  }

  /** Leitura entre amostras (Hermite de 4 pontos). */
  read(p) {
    const { x, mask } = this
    const i = Math.floor(p)
    const f = p - i
    const a = x[(i - 1) & mask]
    const b = x[i & mask]
    const c = x[(i + 1) & mask]
    const d = x[(i + 2) & mask]
    const m = 0.5 * (c - a)
    const k3 = 1.5 * (b - c) + 0.5 * (d - a)
    return ((k3 * f + (a - 2.5 * b + 2 * c - 0.5 * d)) * f + m) * f + b
  }

  grain() {
    const { x, acc, win, mask } = this
    const c = Math.round(this.mark)
    const P = this.period(c)
    this.P = P
    let h = this.unv
    let step = this.unv
    let at = c
    if (P) {
      h = Math.round(P)
      step = P / this.s
      at = this.align(c, P)
      this.prev = at
      at += c - this.mark // o centro de verdade fica entre duas amostras
    } else this.prev = -1
    for (let i = -h + 1; i < h; i++) {
      const w = 0.5 + 0.5 * Math.cos((Math.PI * i) / h)
      acc[(c + i) & mask] += w * (P ? this.read(at + i) : x[(at + i) & mask])
      win[(c + i) & mask] += w
    }
    this.mark += step
  }

  process(inputs, outputs) {
    const inp = inputs[0]
    const out = outputs[0]
    if (!inp || !inp.length || !out || !out.length) return true
    const n = out[0].length
    const { x, acc, win, mask, lat } = this
    const pass = Math.abs(this.s - 1) < 0.001
    for (let i = 0; i < n; i++) {
      let v = 0
      for (let c = 0; c < inp.length; c++) v += inp[c][i]
      x[(this.t + i) & mask] = v / inp.length
    }
    this.t += n
    if (pass) {
      this.mark = Math.max(this.mark, this.t - this.maxP * 2)
      this.prev = -1
      this.P = 0
    } else while (this.mark < this.t - this.maxP * 2) this.grain()
    for (let i = 0; i < n; i++) {
      const p = this.t - n + i - lat - this.maxP
      const k = p & mask
      const v = pass ? x[k] : acc[k] / Math.max(1, win[k])
      acc[k] = 0
      win[k] = 0
      for (let c = 0; c < out.length; c++) out[c][i] = v
    }
    return true
  }
}

registerProcessor("voz-tom", VozTom)
