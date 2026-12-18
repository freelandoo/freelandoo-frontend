"use client"
// features/meu-mundo/ui/servers/server-notices.tsx — avisos dos servidores do jogo DENTRO do
// jogo (S8/S9): convite de um amigo para outro servidor, pedido de troca de vaga (aceitar =
// trocar de servidor por uma recompensa), "sua vaga está pronta", pedido expirado e a oferta
// de ir ao servidor de quem você vai visitar. Um card por vez, no topo.
//
// A casca repassa as mensagens da sala por `pushServerNotice` (tipos em engine/net.ts);
// aceitar chama `switchServer` (servers.ts), que sai daqui e a página remonta o jogo lá.

import { useCallback, useEffect, useState } from "react"
import { Loader2, Repeat, Send, X } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { acceptSwap, listServers, sendServerInvite, switchServer, toRef, urlFromEndpoint } from "../../servers"
import type { GameServerRef } from "../../game-server"
import { MM } from "../hud/tokens"

export const SERVER_NOTICE = "mm:server-notice"

type Vars = Record<string, string | number | null | undefined>
type Keyed = { key?: string; text?: string; vars?: Vars }

export type ServerNotice =
  | { type: "server_invite"; payload: Keyed & { token: string; server_id: string; server_nome?: string; endpoint?: string | null; expira_em?: string } }
  | {
      type: "slot_swap_request"
      payload: Keyed & { id: string; destino?: { server_nome?: string } | null; recompensa?: { aviso?: Keyed } | null; expira_em?: string }
    }
  | { type: "slot_swap_closed"; payload: { id: string; motivo?: string } }
  | { type: "slot_swap_ready"; payload: Keyed & { id: string; server_id: string; server_nome?: string; endpoint?: string | null } }
  | { type: "slot_swap_expired"; payload: Keyed & { id: string; amigo?: { id_user: string; nome?: string } } }
  /** S8: visitar/receber visita de quem está noutro servidor. */
  | { type: "visit_other_server"; payload: { name?: string | null; server: { id: string; nome?: string; url?: string | null; endpoint?: string | null; pode_entrar?: boolean } } }

export const SERVER_NOTICE_TYPES = new Set(["server_invite", "slot_swap_request", "slot_swap_closed", "slot_swap_ready", "slot_swap_expired"])

/** A casca (mensagem da sala) e a visita chamam aqui. */
export function pushServerNotice(n: ServerNotice) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<ServerNotice>(SERVER_NOTICE, { detail: n }))
}

const fill = (text: string, vars?: Vars) =>
  Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(v == null ? "" : String(v)), text)

function refOf(p: { server_id?: string; id?: string; server_nome?: string; nome?: string; url?: string | null; endpoint?: string | null }): GameServerRef | null {
  const id = p.server_id ?? p.id
  const url = p.url || urlFromEndpoint(p.endpoint)
  return id && url ? { id, url, ...((p.server_nome ?? p.nome) ? { nome: p.server_nome ?? p.nome } : {}) } : null
}

type Card = ServerNotice & { uid: number }
let uid = 0

export function ServerNotices({ say }: { say: (text: string) => void }) {
  const t = useTranslations("MeuMundo")
  const [cards, setCards] = useState<Card[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const tk = useCallback((k: Keyed | undefined, fallback = "") => fill(k?.key ? t(k.key, k.text ?? fallback) : (k?.text ?? fallback), k?.vars), [t])

  useEffect(() => {
    const on = (e: Event) => {
      const n = (e as CustomEvent<ServerNotice>).detail
      if (!n) return
      if (n.type === "slot_swap_closed") {
        setCards((l) => l.filter((c) => !(c.type === "slot_swap_request" && c.payload.id === n.payload.id)))
        return
      }
      setCards((l) => [...l.filter((c) => !(c.type === n.type && "id" in c.payload && "id" in n.payload && c.payload.id === n.payload.id)).slice(-5), { ...n, uid: ++uid }])
    }
    window.addEventListener(SERVER_NOTICE, on)
    return () => window.removeEventListener(SERVER_NOTICE, on)
  }, [])

  const card = cards[0] ?? null
  const close = useCallback(() => {
    setError(null)
    setCards((l) => l.slice(1))
  }, [])

  // pedido de troca e convite expiram sozinhos
  useEffect(() => {
    if (!card) return
    const exp = "expira_em" in card.payload ? card.payload.expira_em : undefined
    const ms = exp ? Date.parse(exp) - Date.now() : NaN
    if (!Number.isFinite(ms)) return
    const timer = window.setTimeout(close, Math.max(0, ms))
    return () => window.clearTimeout(timer)
  }, [card, close])

  if (!card) return null

  const go = async (target: GameServerRef | null, opts: { inviteToken?: string | null; alreadyLeft?: boolean } = {}) => {
    const token = getToken()
    if (!token || !target || busy) return
    setBusy(true)
    setError(null)
    const r = await switchServer(token, target, opts)
    setBusy(false)
    if (!r.ok) setError(r.error)
    else close()
  }

  const accept = async () => {
    const token = getToken()
    if (!token || busy) return
    if (card.type === "server_invite") return go(refOf(card.payload), { inviteToken: card.payload.token })
    if (card.type === "slot_swap_ready") return go(refOf(card.payload))
    if (card.type === "visit_other_server") return go(refOf(card.payload.server))
    if (card.type === "slot_swap_expired") {
      const amigo = card.payload.amigo
      if (!amigo) return close()
      setBusy(true)
      const r = await sendServerInvite(token, amigo.id_user)
      setBusy(false)
      if (!r.ok) return setError(r.error)
      say(t("svInviteSent", "Convite enviado para {nome}.").replace("{nome}", amigo.nome ?? ""))
      return close()
    }
    if (card.type === "slot_swap_request") {
      setBusy(true)
      setError(null)
      const r = await acceptSwap(token, card.payload.id)
      if (!r.ok) {
        setBusy(false)
        return setError(r.error)
      }
      // já saiu daqui: destino = servidor de onde veio quem pediu (com convite) ou o recomendado
      let target = r.data.destino ? refOf(r.data.destino) : null
      if (!target) {
        const l = await listServers(token)
        const rec = l.ok ? (l.data.servers.find((s) => s.recomendado) ?? l.data.servers.find((s) => s.situacao !== "lotado")) : null
        target = rec ? toRef(rec) : null
      }
      setBusy(false)
      if (!target) {
        setError(t("svNoServerFree", "Nenhum servidor com vaga agora. Volte à tela de início."))
        return
      }
      const reward = r.data.recompensa as { aviso?: Keyed } | null
      if (reward?.aviso) say(tk(reward.aviso))
      return go(target, { inviteToken: r.data.destino?.token ?? null, alreadyLeft: true })
    }
  }

  let text = ""
  let primary = ""
  let extra: string | null = null
  if (card.type === "server_invite") {
    text = tk(card.payload, "")
    primary = t("svGoNow", "Ir agora")
  } else if (card.type === "slot_swap_request") {
    text = tk(card.payload)
    primary = t("svAcceptSwap", "Aceitar troca")
    const parts: string[] = []
    if (card.payload.destino?.server_nome) parts.push(t("svSwapDest", "Você vai para o servidor {servidor}.").replace("{servidor}", card.payload.destino.server_nome))
    if (card.payload.recompensa?.aviso) parts.push(tk(card.payload.recompensa.aviso))
    extra = parts.join(" ") || null
  } else if (card.type === "slot_swap_ready") {
    text = tk(card.payload)
    primary = t("svEnterNow", "Entrar agora")
  } else if (card.type === "slot_swap_expired") {
    text = tk(card.payload)
    primary = t("svCallFriend", "Chamar {nome}").replace("{nome}", card.payload.amigo?.nome ?? "")
  } else if (card.type === "visit_other_server") {
    const nome = card.payload.server.nome || card.payload.server.id
    text = t("svVisitOtherServer", "{nome} está no servidor {servidor}. Quer trocar de servidor para a visita?")
      .replace("{nome}", card.payload.name ?? "")
      .replace("{servidor}", nome)
    primary = t("svSwitchServer", "Trocar de servidor")
  }
  const disabled = busy || (card.type === "visit_other_server" && card.payload.server.pode_entrar === false)

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[72] flex justify-center px-3">
      <div role="alertdialog" aria-live="assertive" data-server-notice={card.type} className="pointer-events-auto w-full max-w-md p-3" style={{ background: MM.surface, border: `2px solid ${MM.borderStrong}`, boxShadow: MM.shadow, color: MM.text }}>
        <div className="flex items-start gap-2">
          <Repeat className="mt-0.5 h-5 w-5 shrink-0" style={{ color: MM.gold }} />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">{text}</p>
            {extra && <p className="mt-1 text-xs" style={{ color: MM.gold }}>{extra}</p>}
            {error && (
              <p role="alert" className="mt-1 text-xs font-semibold" style={{ color: "#FFB3BE" }}>
                {error}
              </p>
            )}
          </div>
          <button type="button" onClick={close} aria-label={t("svClose", "Fechar")} className="grid h-8 w-8 shrink-0 place-items-center" style={{ color: MM.muted }}>
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" onClick={close} className="inline-flex h-10 items-center px-3 text-[11px] font-bold uppercase tracking-wider" style={{ border: `2px solid ${MM.goldBorder}`, color: MM.text }}>
            {t("svNotNow", "Agora não")}
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => void accept()}
            className="inline-flex h-10 items-center gap-1.5 px-3 text-[11px] font-black uppercase tracking-wider"
            style={disabled ? { background: "#22262D", border: "2px solid #3A3F47", color: MM.disabledText } : { background: MM.rubyFill, border: `2px solid ${MM.rubyBorder}`, color: "#FFF6DF" }}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : card.type === "slot_swap_expired" ? <Send className="h-4 w-4" /> : null}
            {primary}
          </button>
        </div>
      </div>
    </div>
  )
}
