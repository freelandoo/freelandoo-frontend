// features/meu-mundo/laminas/combat-av/sfx-layers.ts — som em CAMADAS dos poderes (piloto Combat AV, 07/12).
//
// Um poder não é um arquivo: é carga + lançamento + viagem + impacto + rabo, cada um disparado
// pela MESMA marca da timeline que dispara o efeito e o gesto (combat-av.ts). Arquivos em
// /meu-mundo/laminas/av/sfx/<id>.mp3 (Stable Audio 3 local, tratados no ffmpeg; manifesto em
// MEU MUNDO 3D/pipeline/combat-av/comfy/manifest-sfx.json). Sai no canal "sfx" do mixer do jogo:
// o volume de efeitos que o jogador já ajusta vale aqui. Baixa e decodifica no warm(), nunca no golpe.
//
// Mistura: no máximo MAX_VOICES ao mesmo tempo (a mais velha cede), 2 cópias do mesmo id; cada
// disparo varia ±3% de tom e ±10% de volume (golpe repetido não soa carimbado). Laços (vento do
// escudo) entram e saem com rampa de 80 ms. `solo` deixa ouvir uma camada sozinha (Combat Studio).

import { audioBus, audioContext } from "../../engine/audio/mixer"

const BASE = "/meu-mundo/laminas/av/sfx/"
const MAX_VOICES = 8
const PER_ID = 2

export interface SfxCue {
  id: string
  /** Atraso a partir da marca (s, tempo de tela). */
  at?: number
  gain?: number
  /** Laço até `stopLoop(id)`. */
  loop?: boolean
  /** Variação de tom (fração). Padrão 0,03. */
  pitch?: number
}

interface Voice {
  id: string
  src: AudioBufferSourceNode
  g: GainNode
  born: number
}

export class SfxLayers {
  private ctx: AudioContext | null
  private out: GainNode | null = null
  private buf = new Map<string, AudioBuffer>()
  private voices: Voice[] = []
  private loops = new Map<string, Voice>()
  muted = false
  /** Combat Studio: só esta camada toca (null = todas). */
  solo: string | null = null
  /** Volume geral dos poderes (Combat Studio). */
  volume = 1

  constructor() {
    this.ctx = audioContext()
    if (!this.ctx) return
    this.out = this.ctx.createGain()
    this.out.gain.value = 0.9
    this.out.connect(audioBus("sfx") ?? this.ctx.destination)
  }

  /** Baixa e decodifica (antes da luta). Falha = aquele som fica mudo, nunca derruba. */
  async warm(ids: string[]) {
    const ctx = this.ctx
    if (!ctx) return
    await Promise.all(
      ids
        .filter((id) => !this.buf.has(id))
        .map(async (id) => {
          try {
            const r = await fetch(`${BASE}${id}.mp3`)
            if (!r.ok) return
            this.buf.set(id, await ctx.decodeAudioData(await r.arrayBuffer()))
          } catch {
            /* sem som desta camada */
          }
        }),
    )
  }

  has(id: string) {
    return this.buf.has(id)
  }

  get loaded() {
    return this.buf.size
  }

  play(c: SfxCue) {
    const ctx = this.ctx
    const b = this.buf.get(c.id)
    if (!ctx || !this.out || !b || this.muted) return
    if (this.solo && this.solo !== c.id) return
    if (c.loop && this.loops.has(c.id)) return
    const same = this.voices.filter((v) => v.id === c.id)
    if (same.length >= PER_ID) this.kill(same[0], 0.03)
    if (this.voices.length >= MAX_VOICES) this.kill(this.voices[0], 0.03)
    const src = ctx.createBufferSource()
    src.buffer = b
    src.loop = !!c.loop
    const pv = c.pitch ?? 0.03
    src.playbackRate.value = 1 + (Math.random() * 2 - 1) * pv
    const g = ctx.createGain()
    const vol = (c.gain ?? 1) * this.volume * (1 + (Math.random() * 2 - 1) * 0.1)
    const t0 = ctx.currentTime + Math.max(0, c.at ?? 0)
    if (c.loop) {
      g.gain.setValueAtTime(0, t0)
      g.gain.linearRampToValueAtTime(vol, t0 + 0.08)
    } else g.gain.value = vol
    src.connect(g).connect(this.out)
    src.start(t0)
    const v: Voice = { id: c.id, src, g, born: t0 }
    this.voices.push(v)
    if (c.loop) this.loops.set(c.id, v)
    src.onended = () => {
      this.voices = this.voices.filter((x) => x !== v)
      if (this.loops.get(c.id) === v) this.loops.delete(c.id)
    }
  }

  stopLoop(id: string, fade = 0.25) {
    const v = this.loops.get(id)
    if (v) this.kill(v, fade)
  }

  private kill(v: Voice, fade: number) {
    const ctx = this.ctx
    if (!ctx) return
    const t = ctx.currentTime
    try {
      v.g.gain.cancelScheduledValues(t)
      v.g.gain.setValueAtTime(v.g.gain.value, t)
      v.g.gain.linearRampToValueAtTime(0, t + fade)
      v.src.stop(t + fade + 0.01)
    } catch {
      /* já parou */
    }
    this.voices = this.voices.filter((x) => x !== v)
    if (this.loops.get(v.id) === v) this.loops.delete(v.id)
  }

  /** Corta tudo (fim do poder cortado, fim da luta). */
  stopAll(fade = 0.08) {
    for (const v of [...this.voices]) this.kill(v, fade)
  }

  dispose() {
    this.stopAll(0.02)
    this.out?.disconnect()
    this.out = null
    this.buf.clear()
  }
}
