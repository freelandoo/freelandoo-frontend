// features/meu-mundo/arcade.ts — ARCADE (18/12/2026, pedido do Alex): minijogos com amigos, FORA do RPG.
//
// Pela tela de servidores, botão "Arcade": escolhe Vampiro ou Raposa (os jovens clássicos), um minijogo e uma
// sala por CÓDIGO (criar = código novo + link; entrar = digitar o código ou abrir o link). Os views dos minijogos
// são os mesmos do centro; só o `join` muda: vai para POST /arcade/join, que põe a pessoa na sala do código.
// No servidor a sala de Arcade não pede centro/porta/energia e não premia ninguém (sem medidor de prática),
// então nada daqui mexe no save do RPG. O treino (sozinho, no aparelho) continua igual.
//
// 19/12 — DUPLA: quem convida (anfitrião, com acesso ao jogo) abre a sala e comanda tudo; o convidado entra por
// /meu-mundo/convite SEM CADASTRO (ui/arcade/arcade-guest.tsx) e cai em cada partida que o anfitrião abrir. A
// dupla mora no servidor (MeuMundoArcadePartyService). Vitória só conta para quem tem cadastro.

import { getToken } from "@/lib/auth"
import { postArcadeCancel, postArcadeJoin } from "./data"
import type { ArcadeAuto } from "./arcade-mode"
import { getGameServer } from "./game-server"
import { getPublicBackendUrl } from "@/lib/backend-public"
import { serverErrorText } from "./server-errors"
import type { MultiplayerSession } from "./types"
import type { JetpackJoin } from "./jetpack/ui/jetpack-view"
import type { PaintJoin } from "./paint/ui/paint-view"
import type { NoturnoJoin } from "./noturno/ui/run-view"
import type { CorridaJoin } from "./corrida/ui/race-view"
import type { GincanaJoin } from "./gincana/ui/gincana-view"

export type ArcadeGame = "jetpack" | "paint" | "noturno" | "corrida" | "gincana"
export type ArcadeBody = "vampiro" | "raposa"

export const ARCADE_BODIES: ArcadeBody[] = ["vampiro", "raposa"]

export interface ArcadeGameInfo {
  id: ArcadeGame
  /** chave i18n do nome / fallback pt */
  nameKey: string
  name: string
  descKey: string
  desc: string
  thumb: string
}

export const ARCADE_GAMES: ArcadeGameInfo[] = [
  { id: "jetpack", nameKey: "arcGameJetpack", name: "Jetpack", descKey: "arcGameJetpackDesc", desc: "Voe pelo túnel desviando dos obstáculos.", thumb: "/meu-mundo/jetpack/fases-v2/floresta.webp" },
  { id: "paint", nameKey: "arcGamePaint", name: "Paint", descKey: "arcGamePaintDesc", desc: "Pinte o mapa com a sua cor, time contra time.", thumb: "/meu-mundo/paint/mapas-v2/cidade.webp" },
  { id: "noturno", nameKey: "arcGameNoturno", name: "Rolê Noturno", descKey: "arcGameNoturnoDesc", desc: "Corra pela rua à noite até o fim da rota.", thumb: "/meu-mundo/noturno/rotas-v2/classica.webp" },
  { id: "corrida", nameKey: "arcGameCorrida", name: "Corrida", descKey: "arcGameCorridaDesc", desc: "Corrida de naves antigravidade.", thumb: "/meu-mundo/corrida/pistas/neon-overdrive.webp" },
  { id: "gincana", nameKey: "arcGameGincana", name: "Gincana", descKey: "arcGameGincanaDesc", desc: "Provas e obstáculos: chegue antes de todos.", thumb: "/meu-mundo/gincana/fases/cidade.webp" },
]

export const isArcadeGame = (g: unknown): g is ArcadeGame => typeof g === "string" && ARCADE_GAMES.some((x) => x.id === g)

/** Digitado → normalizado (igual ao servidor) ou null. */
export function normalizeArcadeCode(raw: string): string | null {
  const c = raw.toUpperCase().replace(/[\s-]/g, "")
  return /^[A-Z0-9]{4,8}$/.test(c) ? c : null
}

/** Link de convite: a tela do convidado, já com o código. */
export function arcadeInviteUrl(code: string): string {
  const u = new URL("/meu-mundo/convite", window.location.origin)
  u.searchParams.set("c", code)
  return u.toString()
}

/** Link antigo (18/12, `/meu-mundo/admin?arcade=CÓDIGO`): para onde mandar, ou null. */
export function oldInviteTarget(): string | null {
  const raw = new URLSearchParams(window.location.search).get("arcade")
  const code = raw == null ? null : normalizeArcadeCode(raw)
  return raw == null ? null : `/meu-mundo/convite${code ? `?c=${code}` : ""}`
}

// ═══ a dupla ═════════════════════════════════════════════════════════════════

export interface ArcadeSide {
  name: string
  body: ArcadeBody
  online: boolean
  /** Vitórias nesta sala / somadas desde sempre. null = sem cadastro, não contabiliza. */
  wins: number | null
  total: number | null
}
export interface ArcadeParty {
  code: string
  rounds: number
  host: ArcadeSide
  guest: (ArcadeSide & { registered: boolean }) | null
  /** Partida que o anfitrião abriu agora. */
  launch: { seq: number; game: ArcadeGame; extra: ArcadeAuto } | null
  server: { id: string; url: string } | null
}

type Session = { multiplayer: MultiplayerSession; mode?: "1v1" | "2v2" | "3v3" | "solo" }
type Extra = Record<string, string | undefined | null>
type Ask = (game: ArcadeGame, signal: AbortSignal, extra?: Extra) => Promise<Session | null>

/** A sala é pedida com o que o anfitrião escolheu; sair da espera cancela para os dois. */
async function hostSession(game: ArcadeGame, code: string, body: ArcadeBody, signal: AbortSignal, extra: Extra = {}): Promise<Session | null> {
  const token = getToken()
  if (!token) return null
  const r = await postArcadeJoin(token, { game, code, body, ...extra })
  if (!r.ok) return null
  const seq = r.data.launch
  if (seq != null) {
    const cancel = () => void postArcadeCancel(token, seq)
    if (signal.aborted) cancel()
    else signal.addEventListener("abort", cancel, { once: true })
  }
  return r.data
}

/** Os `join` dos views para o ANFITRIÃO, presos ao código e ao personagem. */
export function arcadeJoins(code: string, body: ArcadeBody) {
  return makeJoins((game, signal, extra) => hostSession(game, code, body, signal, extra))
}

export interface ArcadeJoins {
  jetpack: JetpackJoin
  paint: PaintJoin
  noturno: NoturnoJoin
  corrida: CorridaJoin
  gincana: GincanaJoin
}

function makeJoins(ask: Ask): ArcadeJoins {
  return {
    jetpack: async (_solo, _body, hooks, phase) => (await import("./jetpack/engine/net")).joinJetpack(() => ask("jetpack", hooks.signal, { phase }), hooks),
    paint: async (mode, hooks) =>
      (await import("./paint/engine/join")).makePaintJoin(async (m, roomId, map) => {
        const s = await ask("paint", hooks.signal, { mode: m, roomId, map })
        return s ? { multiplayer: s.multiplayer, mode: (s.mode ?? m) as Exclude<typeof m, "solo"> } : null
      })(mode, hooks),
    noturno: async (ride, _body, hooks, phase) => (await import("./noturno/engine/net")).joinNoturno(() => ask("noturno", hooks.signal, { ride, phase }), hooks),
    corrida: async (hooks) => (await import("./corrida/engine/net")).joinCorrida(() => ask("corrida", hooks.signal, { ship: hooks.ship, track: hooks.track }), hooks),
    gincana: async (_body, hooks, phase) => (await import("./gincana/engine/net")).joinGincana(() => ask("gincana", hooks.signal, { phase }), hooks),
  }
}

// ═══ convidado (sem cadastro) ════════════════════════════════════════════════

export type GuestResult<T> = { ok: true; data: T } | { ok: false; status: number; error: string; code?: string }

/** Direto no servidor (não pelo /api do site): a espera pergunta a cada segundo. */
async function guestCall<T>(path: string, body: unknown, token?: string | null): Promise<GuestResult<T>> {
  try {
    const res = await fetch(`${getGameServer()?.url ?? getPublicBackendUrl()}/meu-mundo/arcade${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
      cache: "no-store",
    })
    const data = (await res.json().catch(() => null)) as (T & { error?: string; code?: string }) | null
    if (!res.ok || !data) return { ok: false, status: res.status, error: serverErrorText(data?.error || `http ${res.status}`), code: data?.code }
    return { ok: true, data }
  } catch {
    return { ok: false, status: 0, error: "network" }
  }
}

/** Entrar com o código (ou trocar de personagem, com o passe de antes). Com login, as vitórias contam. */
export const guestEnter = (code: string, body: ArcadeBody, pass?: string | null) =>
  guestCall<{ pass: string; party: ArcadeParty }>("/entrar", { code, body, pass: pass ?? undefined }, getToken())
export const guestState = (code: string, pass: string) => guestCall<{ party: ArcadeParty }>("/estado", { code, pass })
export const guestLeave = (code: string, pass: string) => guestCall<{ ok: boolean }>("/sair", { code, pass })

/** Os `join` dos views para o CONVIDADO: a sala é a da partida `seq`; o resto quem decide é o servidor. */
export function guestJoins(code: string, pass: string, seq: number, onStart: () => void): ArcadeJoins {
  const j = makeJoins(async (_game, signal, extra) => {
    // rede do celular falhou na hora: tenta de novo enquanto a sala ainda espera
    for (let n = 0; n < 3 && !signal.aborted; n++) {
      const r = await guestCall<Session>("/jogar", { code, pass, seq, roomId: extra?.roomId ?? undefined })
      if (r.ok) return r.data
      if (r.status !== 0 && r.status < 500) return null
      await new Promise((res) => setTimeout(res, 700))
    }
    return null
  })
  // avisa a largada em qualquer um dos minijogos
  const mark =
    <A extends unknown[], R>(fn: (...a: A) => Promise<R>) =>
    async (...a: A) => {
      const r = await fn(...a)
      if (r) onStart()
      return r
    }
  return { jetpack: mark(j.jetpack), paint: mark(j.paint), noturno: mark(j.noturno), corrida: mark(j.corrida), gincana: mark(j.gincana) }
}
