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
// 14/12/2026 (Alex: "não gostei das vozes, tira tudo, deixa sem voz mesmo"): o jogo fica SEM falas faladas. Os
// arquivos saíram de public/meu-mundo/audio/voz; speak/speakAll devolvem false sem pedir nada à rede.
const VOICES_ON = false
export type VoiceLang = "pt" | "en" | "es"

let el: HTMLAudioElement | null = null
let wired = false
const lists = new Map<VoiceLang, Promise<Set<string>>>()
let current: string | null = null
let mySex: "m" | "f" = "m"

// 10/12/2026 (Alex: "a notificação sai em ~3 s, mas o áudio é maior: o áudio tem que terminar e só depois vem
// outra notificação"): quem precisa saber se há fala tocando (a fila de notificações) se inscreve aqui.
const busyListeners = new Set<(busy: boolean) => void>()
let busyNow = false
function setBusy(b: boolean) {
  if (b === busyNow) return
  busyNow = b
  for (const f of busyListeners) f(b)
}
/** Há fala tocando (ou carregando) agora? */
export function voiceBusy(): boolean {
  return busyNow
}
/** Avisa quando a fala começa/termina. Devolve o cancelamento. */
export function onVoiceBusy(f: (busy: boolean) => void): () => void {
  busyListeners.add(f)
  return () => {
    busyListeners.delete(f)
  }
}

/** O sexo do personagem de agora (a casca do jogo chama quando o avatar troca; characters/rules.ts bodySex). */
export function setVoiceSex(sex: "m" | "f") {
  mySex = sex
}

// 09/12/2026 (Alex: "jovem e adulto têm a mesma voz"; "de Morkhan a voz é normal, a amostra aprovada dava
// medo"; "mais grave, mais agudo alguns personagens"): as falas do personagem saem em 2 vozes (m/f), e o TOM
// muda aqui, por corpo (characters/rules.ts bodyVoicePitch = fator total do tom). Ele se divide em `rate` =
// playbackRate sem preservar o tom (tom e timbre andam juntos; os arquivos já saem 1,15× mais rápidos, então
// até ~0,87 o ritmo fica natural) e `pitch` = o worklet public/meu-mundo/audio/voz-tom.v2.worklet.js, que muda só
// o tom e deixa o timbre no lugar (as vogais): o timbre só anda pelo `rate`, no máximo 16% (10/12/2026: a versão
// anterior descia o timbre junto e o Morkhan ficava abafado, sem dar para entender).
// Falas de NPC, deus e narradora tocam como foram geradas.
type Tone = { rate: number; pitch: number }
export function toneOf(p: number): Tone {
  if (!(p > 0) || Math.abs(p - 1) < 0.005) return { rate: 1, pitch: 1 }
  const rate = p < 1 ? Math.max(0.84, 1 - (1 - p) * 0.45) : 1 + (p - 1) * 0.5
  return { rate, pitch: p / rate }
}
let myPitch = 1
/** Os ids que vieram de heroVoiceId (as falas do personagem do jogador). */
const heroIds = new Set<string>()

/** O corpo de agora: sexo (qual das 2 vozes) e o fator do tom (bodyVoicePitch). A casca chama quando o avatar troca. */
export function setVoiceBody(sex: "m" | "f", pitch: number, group: string | null = null) {
  mySex = sex
  myPitch = pitch
  myGroup = group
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
    const src = ctx.createMediaElementSource(a)
    src.connect(bus)
    wired = true
    // o worklet do tom entra no meio quando carregar; sem ele, só o playbackRate muda o tom
    if (ctx.audioWorklet && typeof AudioWorkletNode !== "undefined") {
      ctx.audioWorklet
        .addModule("/meu-mundo/audio/voz-tom.v2.worklet.js")
        .then(() => {
          const node = new AudioWorkletNode(ctx, "voz-tom")
          src.disconnect()
          src.connect(node).connect(bus)
          shifter = node
          node.port.postMessage(shift)
        })
        .catch(() => {})
    }
  } catch {
    /* já ligado ou navegador sem suporte: toca pelo volume do próprio elemento */
  }
}

let shifter: AudioWorkletNode | null = null
let shift = 1
/** Teste do Alex (11/12): false = toda voz toca no tom do arquivo, sem descer pelo corpo. true volta o tom por corpo. */
const BODY_TONE = false

/** O tom desta fala: o degrau do corpo se for do personagem; o normal nas outras. */
function applyTone(a: HTMLAudioElement, id: string) {
  const t = toneOf(BODY_TONE && heroIds.has(id) ? myPitch : 1)
  const m = a as HTMLAudioElement & { webkitPreservesPitch?: boolean; mozPreservesPitch?: boolean }
  const keep = t.rate === 1
  m.preservesPitch = keep
  m.webkitPreservesPitch = keep
  m.mozPreservesPitch = keep
  a.defaultPlaybackRate = t.rate
  a.playbackRate = t.rate
  shift = t.pitch
  shifter?.port.postMessage(shift)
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
  setBusy(false)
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
  if (!VOICES_ON) return false
  const a = element()
  if (!a) return false
  const have = await list(lang)
  const id = withVariant(typeof ids === "string" ? [ids] : ids).find((k) => have.has(k))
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
  setBusy(true)
  a.src = `${BASE}${lang}/${encodeURIComponent(id)}.${VER}.mp3`
  applyTone(a, id) // depois do src: trocar a fonte (load) volta o playbackRate ao default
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
  const ids = p ? [`${head}.${sx}`, `${head}.${p}.${sx}`, `${head}.kind.${sx}`] : [`${head}.${sx}`, `${head}.kind.${sx}`]
  for (const i of ids) heroIds.add(i) // o tom do corpo vale para estas (applyTone)
  return ids
}

// 12/12/2026 (Alex, troca de voz pelo Seed-VC): cada fala do herói e dos NPCs adultos tem VARIANTES por grupo de
// voz, `<id>.<grupo>.v1.mp3` (MEU MUNDO 3D/pipeline/vozes/seedvc/lote.py). Herói: o grupo do corpo de agora
// (characters/rules.ts bodyVoiceGroup; f* só nas falas .f). NPC: grupo fixo pela voz (seedvc/grupos.json
// "elenco"). Sem a variante no index.json toca o arquivo de sempre.
let myGroup: string | null = null
const NPC_GROUP: Record<string, string> = {
  doutor: "h", delegado: "h", vampiro_velho: "h", vizinho_vampiro: "h", arauto: "h", forjador: "h", armeiro: "h",
  fulvo: "h", acougueiro: "h", professor: "h", personal: "h", padre: "h", cavaleiro: "h", ciborgue: "h",
  nivea: "fr", armeira: "fr", bibliotecaria: "fr", sacerdotisa: "fr", caixa: "fr", secretaria: "fr", professora: "fr",
  recepcionista: "fr", raposa_velha: "fs", vizinha_raposa: "fs", atendente_sangue: "fs",
}
function variantGroup(id: string): string | null {
  if (heroIds.has(id)) {
    if (!myGroup) return null
    return id.endsWith(".f") === myGroup.startsWith("f") ? myGroup : null
  }
  if (!id.startsWith("npc_")) return null
  let best = ""
  for (const v in NPC_GROUP) if (id.startsWith(`npc_${v}_`) && v.length > best.length) best = v
  return best ? NPC_GROUP[best] : null
}
/** Os candidatos com a variante do grupo na frente de cada um. */
function withVariant(ids: readonly string[]): string[] {
  const out: string[] = []
  for (const k of ids) {
    const g = variantGroup(k)
    if (g) out.push(`${k}.${g}`)
    out.push(k)
  }
  return out
}

/** Para medir/depurar. */
export function voiceState() {
  return { current, wired, lang: voiceLang(), sex: mySex, body: myPitch, group: myGroup, rate: el?.playbackRate ?? 1, pitch: shift, worklet: !!shifter }
}
