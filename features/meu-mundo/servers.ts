/**
 * Servidores do jogo (S6/S8/S9, front): lista, convite, ir até o amigo, troca de
 * servidor e troca de vaga.
 *
 * Tudo aqui fica atrás da flag `mm_server_select` (desligada = o jogo entra
 * direto, como antes da separação). A lista vem do site (`/api`, todos os papéis
 * respondem); o resto vai DIRETO ao servidor de jogo envolvido (o papel `site`
 * não monta as rotas de dentro do jogo).
 *
 * Trocar de servidor = `POST <atual>/servers/sair` (grava lugar, carro e vida) →
 * escolher o destino (`setGameServer`) → (convite) `POST <destino>/convite/aceitar`
 * → a página relê `GET <destino>/meu-mundo/admin/neighborhood` (a porta `enter`:
 * a `session` não devolve o lugar salvo) e remonta o jogo, com uma tela curta.
 */
import { getGameServer, gameApiUrl, rememberGameServers, setGameServer, type GameServerRef } from "./game-server"
import { serverErrorText } from "./server-errors"

export const SERVER_SELECT_FLAG = "mm_server_select"

export type ServerSituation = "tranquilo" | "movimentado" | "lotado"

export interface GameServerInfo {
  id: string
  nome: string
  url: string
  situacao: ServerSituation
  recomendado: boolean
  novo: boolean
  ultimo: boolean
  amigos: number
}

/** Servidor registrado que não está no ar (modal da tela de título, B1 de 18/12). */
export interface OfflineServer {
  id: string
  nome: string
  /** "draining" = desligando; "off" = fora do ar. */
  status: "off" | "draining"
}

/** Um servidor por onde a pessoa já passou (até 30, mais recente primeiro). */
export interface ServerVisit {
  id: string
  /** null = o servidor já não está registrado (mostra o id). */
  nome: string | null
  ultimo_em: string | null
  no_ar: boolean
}

export interface ServerList {
  servers: GameServerInfo[]
  recomendado: string | null
  ultimo: string | null
  /** Back antigo não manda: vazio. */
  fora?: OfflineServer[]
  historico?: ServerVisit[]
}

export type Result<T> = { ok: true; data: T } | { ok: false; status: number; error: string; code?: string }

/** Erro do servidor (texto pt traduzido pelo dicionário `MeuMundoServer`). */
async function call<T>(token: string, url: string, method: "GET" | "POST" = "GET", body?: unknown): Promise<Result<T>> {
  let res: Response
  try {
    res = await fetch(url, {
      method,
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}`, ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    return { ok: false, status: 0, error: "network" }
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string; code?: string }) | null
  if (!res.ok || !data) return { ok: false, status: res.status, error: serverErrorText(data?.error || `http ${res.status}`), code: data?.code }
  return { ok: true, data }
}

/** A flag lida do servidor (fail-closed: sem resposta = desligada = entra direto). */
export async function serverSelectEnabled(): Promise<boolean> {
  try {
    const r = await fetch("/api/feature-flags", { cache: "no-store" })
    const d = (await r.json().catch(() => null)) as { flags?: Record<string, boolean> } | null
    return d?.flags?.[SERVER_SELECT_FLAG] === true
  } catch {
    return false
  }
}

function cleanList(raw: unknown): ServerList {
  const d = (raw ?? {}) as Partial<ServerList>
  const servers = (Array.isArray(d.servers) ? d.servers : [])
    .filter((s): s is GameServerInfo => !!s && typeof s.id === "string" && typeof s.url === "string" && !!s.url)
    .map((s) => ({ ...s, amigos: Number(s.amigos) || 0 }))
  const fora = (Array.isArray(d.fora) ? d.fora : [])
    .filter((f): f is OfflineServer => !!f && typeof f.id === "string")
    .map((f) => ({ id: f.id, nome: typeof f.nome === "string" ? f.nome : "", status: f.status === "draining" ? ("draining" as const) : ("off" as const) }))
  const historico = (Array.isArray(d.historico) ? d.historico : [])
    .filter((h): h is ServerVisit => !!h && typeof h.id === "string")
    .map((h) => ({ id: h.id, nome: typeof h.nome === "string" ? h.nome : null, ultimo_em: typeof h.ultimo_em === "string" ? h.ultimo_em : null, no_ar: h.no_ar === true }))
  return { servers, recomendado: d.recomendado ?? null, ultimo: d.ultimo ?? null, fora, historico }
}

/** `GET /meu-mundo/servers` pelo site. */
export async function listServers(token: string): Promise<Result<ServerList>> {
  const r = await call<ServerList>(token, "/api/meu-mundo/servers")
  if (!r.ok) return r
  const list = cleanList(r.data)
  rememberGameServers(list.servers)
  return { ok: true, data: list }
}

/**
 * Endereço do servidor de jogo para um pedido feito na TELA DE TÍTULO, antes de a pessoa escolher
 * um (o site não monta as rotas do jogo: daria 404). Vale o desta aba, o recomendado, o último ou o
 * primeiro da lista. Não muda a escolha da pessoa. `null` = sem lista (vai pelo caminho de sempre).
 */
export async function titleServerUrl(token: string): Promise<string | null> {
  const cur = getGameServer()
  if (cur) return cur.url
  const r = await listServers(token)
  if (!r.ok) return null
  const { servers, recomendado, ultimo } = r.data
  return (servers.find((s) => s.id === recomendado) ?? servers.find((s) => s.id === ultimo) ?? servers[0])?.url.replace(/\/+$/, "") ?? null
}

export const toRef = (s: { id: string; url: string; nome?: string | null }): GameServerRef => ({ id: s.id, url: s.url, ...(s.nome ? { nome: s.nome } : {}) })

/** Endereço HTTP a partir do `endpoint` do WebSocket (`wss://host/mm-ws` → `https://host`). */
export function urlFromEndpoint(endpoint: unknown): string | null {
  if (typeof endpoint !== "string") return null
  const m = /^(wss?):\/\/([^/\s]+)/i.exec(endpoint.trim())
  return m ? `${m[1].toLowerCase() === "wss" ? "https" : "http"}://${m[2]}` : null
}

/** Servidor do token do convite (`base64url(JSON).hmac`, campo `s`). Só para saber para onde ir: quem confere é o servidor. */
export function inviteServerId(token: string): string | null {
  const body = token.split(".")[0]
  if (!body) return null
  try {
    const b64 = body.replace(/-/g, "+").replace(/_/g, "/")
    const p = JSON.parse(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4))) as { s?: unknown }
    return typeof p.s === "string" && p.s ? p.s : null
  } catch {
    return null
  }
}

const at = (s: GameServerRef | { url: string }, path: string) => `${s.url}${path}`

export const acceptInvite = (token: string, server: GameServerRef, inviteToken: string) =>
  call<{ ok: boolean; server_id: string; reservada_ate: string | null }>(token, at(server, "/meu-mundo/servers/convite/aceitar"), "POST", { token: inviteToken })

/** Convida um amigo para o servidor em que estou (`to` = id do usuário). */
export const sendServerInvite = (token: string, to: string) =>
  call<{ token: string; server_id: string; expira_em: string }>(token, gameApiUrl("/meu-mundo/servers/convite"), "POST", { to })

export interface FriendWhere {
  amigo: { id_user: string }
  online: boolean
  mesmo_servidor: boolean
  server: null | {
    id: string
    nome: string
    url: string | null
    endpoint: string | null
    situacao: ServerSituation | "desligando"
    precisa_convite: boolean
    pode_entrar: boolean
  }
}

/** Onde o amigo (id do usuário ou do perfil pessoal) está jogando. */
export const friendWhere = (token: string, id: string) => call<FriendWhere>(token, `/api/meu-mundo/servers/amigo/${encodeURIComponent(id)}`)

export interface SwapOpen {
  id: string
  status: string
  expira_em: string
  servidor: { id: string; nome: string }
  avisados: number
}

/** Pedido de troca de vaga no servidor CHEIO em que o amigo está. */
export const requestSwap = (token: string, server: GameServerRef, amigo: string) =>
  call<SwapOpen>(token, at(server, "/meu-mundo/servers/troca"), "POST", { amigo })
export const cancelSwap = (token: string, server: GameServerRef, id: string) =>
  call<{ ok: true }>(token, at(server, `/meu-mundo/servers/troca/${encodeURIComponent(id)}/cancelar`), "POST", {})

export interface SwapDestino {
  server_id: string
  server_nome: string
  url?: string | null
  endpoint?: string | null
  token?: string | null
}
/** Aceitar a troca: vai ao servidor em que ESTOU (o cheio). A resposta já é depois do `sair`. */
export const acceptSwap = (token: string, id: string) =>
  call<{ ok: true; id: string; saiu: boolean; destino: SwapDestino | null; recompensa: unknown; reservada_ate: string | null }>(
    token,
    gameApiUrl(`/meu-mundo/servers/troca/${encodeURIComponent(id)}/aceitar`),
    "POST",
    {},
  )

export interface PlayerTitle {
  id: string
  key: string | null
  text: string
  vezes: number
}
export const getTitles = (token: string) => call<{ titulos: PlayerTitle[] }>(token, "/api/meu-mundo/servers/titulos")

// ── troca de servidor ─────────────────────────────────────────────────────────

/** A página escuta: relê o bairro no servidor já escolhido e remonta o jogo. */
export const SERVER_SWITCH = "mm:server-switch"
export interface ServerSwitchDetail {
  nome: string
}

/** O fechamento 4011 (`server_switch`) da sala antiga não é "entrou em outro lugar". */
let switching = 0
export const isSwitchingServer = () => Date.now() - switching < 15_000

/**
 * Sai do servidor atual (se houver um escolhido) e passa a jogar em `target`.
 * `inviteToken`: aceita o convite lá antes de entrar. `alreadyLeft`: o aceite da troca de
 * vaga já fez o `sair`. Erro do `sair` (minijogo, rede) = fica onde está.
 */
export async function switchServer(
  token: string,
  target: GameServerRef,
  opts: { inviteToken?: string | null; alreadyLeft?: boolean } = {},
): Promise<{ ok: true } | { ok: false; error: string }> {
  const cur = getGameServer()
  switching = Date.now()
  if (!opts.alreadyLeft && cur && cur.id !== target.id) {
    const out = await call<{ ok: true }>(token, at(cur, "/meu-mundo/servers/sair"), "POST", {})
    // 409 no_game_server = o atual não é servidor de jogo (nada a gravar além do de sempre)
    if (!out.ok && out.code !== "no_game_server") {
      switching = 0
      return { ok: false, error: out.status === 0 ? serverErrorText("Não deu certo agora. Tente de novo.") : out.error }
    }
  }
  setGameServer(target)
  if (opts.inviteToken) {
    // falhou (expirou, lotou de vez): a porta do destino responde e a página mostra
    await acceptInvite(token, target, opts.inviteToken).catch(() => null)
  }
  window.dispatchEvent(new CustomEvent<ServerSwitchDetail>(SERVER_SWITCH, { detail: { nome: target.nome || target.id } }))
  return { ok: true }
}
