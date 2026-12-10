// public/meu-mundo/audio/voz-tom.worklet.js — muda o TOM da fala sem mudar o ritmo (09/12/2026).
// Usado por features/meu-mundo/engine/audio/voice.ts nas falas do personagem do jogador: o playbackRate já
// muda tom e timbre juntos; este passo muda só o tom (duas cabeças de leitura numa linha de atraso, com
// cruzamento sin², janela de 50 ms). Fator < 1 = mais grave, > 1 = mais agudo, 1 = passa direto.
// O fator chega por port.postMessage(número).
class VozTom extends AudioWorkletProcessor {
  constructor() {
    super()
    this.s = 1
    this.W = Math.max(64, Math.round(0.05 * sampleRate))
    this.N = 1
    while (this.N < this.W + 8) this.N <<= 1
    this.mask = this.N - 1
    this.buf = []
    this.w = 0
    this.ph = 0
    this.port.onmessage = (e) => {
      const v = Number(e.data)
      this.s = v > 0.25 && v < 2 ? v : 1
    }
  }

  read(b, d) {
    const p = this.w - d
    const i = Math.floor(p)
    const f = p - i
    return b[i & this.mask] * (1 - f) + b[(i + 1) & this.mask] * f
  }

  process(inputs, outputs) {
    const inp = inputs[0]
    const out = outputs[0]
    if (!inp || !inp.length || !out || !out.length) return true
    const n = out[0].length
    const W = this.W
    const inc = (1 - this.s) / W
    const pass = Math.abs(this.s - 1) < 0.001
    while (this.buf.length < inp.length) this.buf.push(new Float32Array(this.N))
    const w0 = this.w
    const ph0 = this.ph
    for (let c = 0; c < out.length; c++) {
      const src = inp[Math.min(c, inp.length - 1)]
      const b = this.buf[Math.min(c, inp.length - 1)]
      const o = out[c]
      this.w = w0
      this.ph = ph0
      for (let i = 0; i < n; i++) {
        if (c < inp.length) b[this.w] = src[i]
        if (pass) o[i] = src[i]
        else {
          const p0 = this.ph
          const p1 = p0 < 0.5 ? p0 + 0.5 : p0 - 0.5
          const g = Math.sin(Math.PI * p0)
          const g0 = g * g
          o[i] = g0 * this.read(b, p0 * W) + (1 - g0) * this.read(b, p1 * W)
        }
        this.w = (this.w + 1) & this.mask
        this.ph += inc
        if (this.ph >= 1) this.ph -= 1
        else if (this.ph < 0) this.ph += 1 // fator > 1 (mais agudo): a fase anda para trás
      }
    }
    return true
  }
}

registerProcessor("voz-tom", VozTom)
