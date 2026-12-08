// features/meu-mundo/engine/audio/voice.ts — as FALAS faladas (vozes dos personagens, 08/12/2026).
//
// Pedido do Alex: voz em todas as falas (NPCs, deuses, narradora, guia e as falas do próprio personagem), em
// pt/en/es. Os arquivos vêm do VoxCPM2 local (MEU MUNDO 3D/pipeline/vozes, gerar_lote.py) e moram em
// public/meu-mundo/audio/voz/<lingua>/<id>.v1.mp3 — <id> = a chave i18n da fala, mais o deus/monstro citado
// ({god}), a personalidade e o sexo do personagem quando a fala é dele (`heroVoiceId`).
//
// Celular (pedido do Alex): nada baixa no carregamento. A fala baixa quando o balão aparece, toca por UM
// <audio> só (no canal "voice" do mixer) e sai da memória quando termina; uma fala nova corta a anterior.
// Fala sem arquivo = silêncio (a lista do que existe vem de voz/<lingua>/index.json, um pedido por língua).

import { audioBus, audioContext } from "./mixer"

const BASE = "/meu-mundo/audio/voz/"
const VER = "v1"
export type VoiceLang = "pt" | "en" | "es"

let el: HTMLAudioElement | null = null
let wired = false
const lists = new Map<VoiceLang, Promise<Set<string>>>()
let current: string | null = null
let mySex: "m" | "f" = "m"

/** O sexo do personagem de agora (a casca do jogo chama quando o avatar troca; characters/rules.ts bodySex). */
export function setVoiceSex(sex: "m" | "f") {
  mySex = sex
}

/** A língua da fala = a do site (html lang; o i18n grava pt-BR / en / es). */
export function voiceLang(): VoiceLang {
  const l = (typeof document !== "undefined" ? document.documentElement.lang : "") || "pt"
  return l.startsWith("en") ? "en" : l.startsWith("es") ? "es" : "pt"
}

function list(lang: VoiceLang): Promise<Set<string>> {
  let p = lists.get(lang)
  if (!p) {
    p = fetch(`${BASE}${lang}/index.json`, { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : { ids: [] }))
      .then((j: { ids?: string[] }) => new Set(j.ids ?? []))
      .catch(() => new Set<string>())
    lists.set(lang, p)
  }
  return p
}

function element(): HTMLAudioElement | null {
  if (el) return el
  if (typeof window === "undefined") return null
  el = new Audio()
  el.preload = "none"
  el.addEventListener("ended", next)
  el.addEventListener("error", release)
  return el
}

/** Liga o <audio> no canal "voice" (volume próprio nas configurações). Sem Web Audio: toca direto. */
function wire(a: HTMLAudioElement) {
  if (wired) return
  const ctx = audioContext()
  const bus = audioBus("voice")
  if (!ctx || !bus) return
  try {
    ctx.createMediaElementSource(a).connect(bus)
    wired = true
  } catch {
    /* já ligado ou navegador sem suporte: toca pelo volume do próprio elemento */
  }
}

let queue: (string | readonly string[])[] = []
let queueLang: VoiceLang = "pt"

/** Terminou uma fala: a próxima da fila (speakAll) ou solta. */
function next() {
  release()
  const n = queue.shift()
  if (n) void play(n, queueLang)
}

/** Solta o arquivo (sai da memória) — no fim da fala, ao fechar o balão, ou quando outra fala corta. */
function release() {
  current = null
  if (!el) return
  el.removeAttribute("src")
  el.load()
}

/**
 * Fala as chaves na ordem (a primeira que tiver arquivo). Devolve true se achou alguma.
 * `ids` = candidatos já resolvidos (ver heroVoiceId). Corta a fala anterior.
 */
export function speak(ids: string | readonly string[], lang: VoiceLang = voiceLang()): Promise<boolean> {
  queue = []
  return play(ids, lang)
}

/** Várias falas em sequência (o trecho da história e o comentário do personagem). Corta o que estava tocando. */
export function speakAll(items: readonly (string | readonly string[])[], lang: VoiceLang = voiceLang()): Promise<boolean> {
  queue = items.slice(1)
  queueLang = lang
  return items.length ? play(items[0], lang) : Promise.resolve(false)
}

async function play(ids: string | readonly string[], lang: VoiceLang): Promise<boolean> {
  const a = element()
  if (!a) return false
  const have = await list(lang)
  const id = (typeof ids === "string" ? [ids] : ids).find((k) => have.has(k))
  if (!id) {
    // sem arquivo: segue para a próxima da fila
    const n = queue.shift()
    return n ? play(n, lang) : false
  }
  if (current === id && !a.paused) return true
  if (current) {
    a.pause() // corta a anterior sem mexer na fila
    release()
  }
  wire(a)
  current = id
  a.src = `${BASE}${lang}/${encodeURIComponent(id)}.${VER}.mp3`
  try {
    await a.play()
    return true
  } catch {
    release()
    return false
  }
}

/** Para a fala de agora (avançou, fechou o balão, saiu da tela). Com `only`: só se a de agora for uma delas
 *  (o balão que some não cala a fala do balão que já entrou no lugar). */
export function stopVoice(only?: readonly string[]) {
  if (!el || !current) return
  if (only && !only.includes(current)) return
  queue = []
  el.pause()
  release()
}

/** Personalidade → sufixo dos arquivos (o mesmo de banter.ts). */
const P: Record<string, string> = {
  psicopata: "psy", covarde: "cow", comilao: "glu", bondoso: "kind", competitivo: "comp", preguicoso: "lazy", narcisista: "narc",
}

/**
 * Os candidatos de uma fala do PERSONAGEM do jogador: `<chave>[.<valor>][.<p>].<sexo>`.
 * As falas próprias de uma personalidade (banter, qh, `_re_`) não levam `.<p>`; as de todos (guia, tour,
 * pensamentos "Você") levam. `value` = o id do deus/monstro citado em {god}.
 */
export function heroVoiceId(key: string, temper: string | null | undefined, value?: string | null, sex: "m" | "f" = mySex): string[] {
  const sx = sex
  const head = value ? `${key}.${value}` : key
  const p = temper ? (P[temper] ?? temper) : null
  // personalidade sem falas próprias (vaidoso, rabugento…): o guia sai no jeito do bondoso
  return p ? [`${head}.${sx}`, `${head}.${p}.${sx}`, `${head}.kind.${sx}`] : [`${head}.${sx}`, `${head}.kind.${sx}`]
}

/** Para medir/depurar. */
export function voiceState() {
  return { current, wired, lang: voiceLang() }
}
