// features/meu-mundo/arcade.ts — ARCADE (18/12/2026, pedido do Alex): minijogos com amigos, FORA do RPG.
//
// Pela tela de servidores, botão "Arcade": escolhe Vampiro ou Raposa (os jovens clássicos), um minijogo e uma
// sala por CÓDIGO (criar = código novo + link; entrar = digitar o código ou abrir o link). Os views dos minijogos
// são os mesmos do centro; só o `join` muda: vai para POST /arcade/join, que põe a pessoa na sala do código.
// No servidor a sala de Arcade não pede centro/porta/energia e não premia ninguém (sem medidor de prática),
// então nada daqui mexe no save do RPG. O treino (sozinho, no aparelho) continua igual.

import { getToken } from "@/lib/auth"
import { postArcadeJoin } from "./data"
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

// sem 0/O/1/I (lido em voz alta ou digitado no celular sem confusão)
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

/** Código novo de 6 letras (o servidor aceita 4–8, A–Z e 0–9). */
export function newArcadeCode(): string {
  const out = new Uint32Array(6)
  crypto.getRandomValues(out)
  return Array.from(out, (n) => ALPHA[n % ALPHA.length]).join("")
}

/** Digitado → normalizado (igual ao servidor) ou null. */
export function normalizeArcadeCode(raw: string): string | null {
  const c = raw.toUpperCase().replace(/[\s-]/g, "")
  return /^[A-Z0-9]{4,8}$/.test(c) ? c : null
}

/** Link de convite: abre o Arcade já na sala (com o minijogo e o servidor de quem chamou). */
export function arcadeInviteUrl(code: string, game: ArcadeGame, serverId?: string | null): string {
  const u = new URL("/meu-mundo/admin", window.location.origin)
  u.searchParams.set("arcade", code)
  u.searchParams.set("jogo", game)
  if (serverId) u.searchParams.set("srv", serverId)
  return u.toString()
}

export interface ArcadeInvite {
  code: string
  game: ArcadeGame | null
  serverId: string | null
}

/** `?arcade=CÓDIGO&jogo=…&srv=…`: lê uma vez e tira da barra. */
export function takeArcadeParam(): ArcadeInvite | null {
  const url = new URL(window.location.href)
  const raw = url.searchParams.get("arcade")
  if (raw == null) return null
  const game = url.searchParams.get("jogo")
  const srv = url.searchParams.get("srv")
  for (const k of ["arcade", "jogo", "srv"]) url.searchParams.delete(k)
  window.history.replaceState(window.history.state, "", url.pathname + (url.search || "") + url.hash)
  return { code: normalizeArcadeCode(raw) ?? "", game: isArcadeGame(game) ? game : null, serverId: srv && srv.trim() ? srv.trim() : null }
}

async function arcadeSession(game: ArcadeGame, code: string, body: ArcadeBody, extra: Record<string, string | undefined | null> = {}) {
  const token = getToken()
  if (!token) return null
  const r = await postArcadeJoin(token, { game, code, body, ...extra })
  return r.ok ? r.data : null
}

/** Os `join` dos views, presos ao código e ao personagem do Arcade. */
export function arcadeJoins(code: string, body: ArcadeBody) {
  const jetpack: JetpackJoin = async (_solo, _body, hooks, phase) =>
    (await import("./jetpack/engine/net")).joinJetpack(() => arcadeSession("jetpack", code, body, { phase }), hooks)
  const paint: PaintJoin = async (mode, hooks) =>
    (await import("./paint/engine/join")).makePaintJoin(async (m, roomId, map) => {
      const s = await arcadeSession("paint", code, body, { mode: m, roomId, map })
      return s ? { multiplayer: s.multiplayer, mode: s.mode ?? (m as Exclude<typeof m, "solo">) } : null
    })(mode, hooks)
  const noturno: NoturnoJoin = async (ride, _body, hooks, phase) =>
    (await import("./noturno/engine/net")).joinNoturno(() => arcadeSession("noturno", code, body, { ride, phase }), hooks)
  const corrida: CorridaJoin = async (hooks) =>
    (await import("./corrida/engine/net")).joinCorrida(() => arcadeSession("corrida", code, body, { ship: hooks.ship, track: hooks.track }), hooks)
  const gincana: GincanaJoin = async (_body, hooks, phase) =>
    (await import("./gincana/engine/net")).joinGincana(() => arcadeSession("gincana", code, body, { phase }), hooks)
  return { jetpack, paint, noturno, corrida, gincana }
}
