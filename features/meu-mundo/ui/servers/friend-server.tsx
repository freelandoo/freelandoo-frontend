"use client"
// features/meu-mundo/ui/servers/friend-server.tsx — "Ir para o servidor do amigo" (S8), na
// conversa 1:1 do chat do jogo (a lista de amigos do jogo é a de conversas). Só aparece com a
// flag `mm_server_select` e quando o amigo (seguimento mútuo) joga noutro servidor.
// Lotado: entra com o convite dele ou pede troca de vaga (S9). Desligando: desabilitado.

import { useEffect, useState } from "react"
import { Loader2, LogIn, Repeat } from "lucide-react"
import { useFeatureStrict } from "@/components/feature-flags/FeatureFlagsProvider"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { friendWhere, SERVER_SELECT_FLAG, switchServer, urlFromEndpoint, type FriendWhere } from "../../servers"
import { MM } from "../hud/tokens"
import { SwapRequest } from "./server-select"

export function FriendServer({ token, peerId, name }: { token: string | null; peerId: string | null | undefined; name: string }) {
  const on = useFeatureStrict(SERVER_SELECT_FLAG)
  const t = useTranslations("MeuMundo")
  const [where, setWhere] = useState<FriendWhere | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [swap, setSwap] = useState(false)

  useEffect(() => {
    if (!on || !token || !peerId) return
    let live = true
    void friendWhere(token, peerId).then((r) => live && r.ok && setWhere(r.data))
    return () => {
      live = false
    }
  }, [on, token, peerId])

  const srv = where?.server
  const url = srv ? srv.url || urlFromEndpoint(srv.endpoint) : null
  if (!on || !where?.online || where.mesmo_servidor || !srv || !url) return null
  const ref = { id: srv.id, url, nome: srv.nome }
  const blocked = !srv.pode_entrar

  const go = async () => {
    if (!token || busy) return
    setBusy(true)
    setError(null)
    const r = await switchServer(token, ref)
    setBusy(false)
    if (!r.ok) setError(r.error)
  }

  return (
    <div className="mb-2 shrink-0 p-2 text-xs" data-friend-server={srv.id} style={{ background: MM.card, border: `1.5px solid ${MM.border}` }}>
      <p style={{ color: MM.muted }}>
        {t("svFriendOn", "{nome} está jogando no servidor {servidor}.").replace("{nome}", name).replace("{servidor}", srv.nome || srv.id)}
        {srv.precisa_convite && ` ${t("svFriendFull", "Está lotado: peça um convite ou uma troca de vaga.")}`}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={blocked || busy || srv.precisa_convite}
          onClick={() => void go()}
          className="inline-flex h-9 items-center gap-1.5 px-3 text-[11px] font-black uppercase tracking-wider"
          style={blocked || srv.precisa_convite ? { background: "#22262D", border: "2px solid #3A3F47", color: MM.disabledText } : { background: MM.rubyFill, border: `2px solid ${MM.rubyBorder}`, color: "#FFF6DF" }}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
          {t("svGoToFriend", "Ir para o servidor de {nome}").replace("{nome}", name)}
        </button>
        {srv.precisa_convite && !blocked && (
          <button type="button" onClick={() => setSwap(true)} className="inline-flex h-9 items-center gap-1.5 px-3 text-[11px] font-bold uppercase tracking-wider" style={{ border: `2px solid ${MM.goldBorder}`, color: MM.gold }}>
            <Repeat className="h-4 w-4" />
            {t("svAskSwap", "Pedir troca de vaga")}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-1 font-semibold" style={{ color: "#FFB3BE" }}>
          {error}
        </p>
      )}
      {swap && (
        <SwapRequest
          server={ref}
          friend={{ id: where.amigo.id_user, name }}
          onClose={() => setSwap(false)}
          onReady={() => {
            setSwap(false)
            void go()
          }}
        />
      )}
    </div>
  )
}
