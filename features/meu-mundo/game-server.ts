/**
 * Servidores do jogo (S4): para qual servidor de jogo vão o WebSocket e as
 * chamadas HTTP do Meu Mundo.
 *
 * - WebSocket: a resposta de sessão/viagem/casa/minijogo traz `multiplayer.endpoint`
 *   (`wss://<servidor>/mm-ws`, absoluto) quando o processo é um servidor de jogo.
 *   Sem ele, o de sempre: backend público + `wsPath`.
 * - HTTP: o processo só do site não monta `/meu-mundo/admin|public`; com um
 *   servidor escolhido (tela de servidores, convite, troca de vaga) as chamadas vão
 *   direto a ele. Sem escolha, o proxy `/api` de sempre.
 *
 * A escolha fica na aba (`sessionStorage`): recarregar a página volta ao mesmo
 * servidor; outra aba começa pela tela de servidores.
 */
import { getPublicBackendUrl } from "@/lib/backend-public"

export interface GameServerRef {
  /** `GAME_SERVER_ID` (ex.: "jogo-1"). */
  id: string
  url: string
  nome?: string
}

const STORAGE_KEY = "mm:gameServer"

/** undefined = ainda não lido do sessionStorage. */
let current: GameServerRef | null | undefined
const known = new Map<string, GameServerRef>()

function cleanUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null
  const url = raw.trim().replace(/\/+$/, "")
  return /^https?:\/\/[^/\s]+/i.test(url) ? url : null
}

function normalize(s: unknown): GameServerRef | null {
  const o = s as Partial<GameServerRef> | null
  const id = o?.id == null ? "" : String(o.id).trim()
  const url = cleanUrl(o?.url)
  if (!id || !url) return null
  return { id, url, ...(typeof o?.nome === "string" ? { nome: o.nome } : {}) }
}

/** Servidor de jogo escolhido nesta aba (null = o de sempre, pelo site). */
export function getGameServer(): GameServerRef | null {
  if (current !== undefined) return current
  current = null
  if (typeof window === "undefined") return current
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    current = raw ? normalize(JSON.parse(raw)) : null
  } catch {
    current = null
  }
  return current
}

/** Escolhe o servidor de jogo (null = voltar ao de sempre). */
export function setGameServer(s: GameServerRef | null): void {
  current = s ? normalize(s) : null
  if (current) known.set(current.id, current)
  if (typeof window === "undefined") return
  try {
    if (current) window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(current))
    else window.sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    /* aba sem storage: a escolha vale até recarregar */
  }
}

/** Guarda os endereços da lista de servidores (`GET /meu-mundo/servers`). */
export function rememberGameServers(list: readonly unknown[]): void {
  for (const s of list) {
    const ref = normalize(s)
    if (ref) known.set(ref.id, ref)
  }
}

/**
 * Endereço HTTP (sem barra no fim) de um servidor de jogo: o pedido por id, se
 * conhecido; senão o escolhido; senão o backend público de sempre.
 */
export function gameServerUrl(serverId?: string | null): string {
  if (serverId) {
    const ref = known.get(serverId)
    if (ref) return ref.url
  }
  return getGameServer()?.url ?? getPublicBackendUrl()
}

/**
 * URL de uma chamada HTTP do jogo. `path` começa em `/meu-mundo/…`.
 * Com servidor escolhido: direto nele; sem: o proxy `/api` (como sempre).
 */
export function gameApiUrl(path: string): string {
  const s = getGameServer()
  return s ? `${s.url}${path}` : `/api${path}`
}

/** Endereço do WebSocket de uma reserva: `endpoint` quando vem; senão o de sempre. */
export function gameWsEndpoint(mp: { wsPath: string; endpoint?: string | null }): string {
  const ep = typeof mp.endpoint === "string" ? mp.endpoint.trim() : ""
  if (/^wss?:\/\//i.test(ep)) return ep
  return getPublicBackendUrl().replace(/^http/, "ws") + mp.wsPath
}
