"use client"
// features/meu-mundo/ui/servers/server-select.tsx — TELA DE SERVIDORES (S6), depois de
// "Entrar no jogo" e antes do mundo, como nos MMOs de celular: cada servidor com a
// situação (faixa de cor), Recomendado / Último / Novo, "N amigos aqui" e Entrar.
// Lotado: Entrar desabilitado; entra pelo convite de um amigo ou pela troca de vaga (S9),
// que daqui escolhe o amigo que está lá e espera alguém aceitar.
// Celular primeiro: uma coluna, botões de 44 px; no PC a mesma coluna, centralizada.
// Cantos retos e sombra dura (linguagem do jogo, ui/hud/tokens.ts).

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ArrowLeft, Check, Loader2, RefreshCw, Repeat, Users } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { getConversations } from "../../data"
import { cancelSwap, friendWhere, requestSwap, toRef, type GameServerInfo, type ServerList, type ServerSituation, type SwapOpen } from "../../servers"
import { MM } from "../hud/tokens"
import { anton } from "../hud/fight-plate"
import { archivo } from "../status/evo-skin"

const SIT_COLOR: Record<ServerSituation, string> = { tranquilo: "#38E881", movimentado: "#F2B705", lotado: "#FF5A6E" }

export interface ServerSelectProps {
  list: ServerList
  /** Servidor em que esta aba já está (marca "Atual"). */
  currentId: string | null
  /** Recusa da última tentativa (lotou, desligando…), já traduzida. */
  error: string | null
  busyId: string | null
  /** Título cosmético da pessoa ("Bom vizinho"), quando tem. */
  title?: string | null
  onPick: (s: GameServerInfo) => void
  onBack: () => void
  onRefresh: () => void
}

export function ServerSelect({ list, currentId, error, busyId, title, onPick, onBack, onRefresh }: ServerSelectProps) {
  const t = useTranslations("MeuMundo")
  const [swapFor, setSwapFor] = useState<GameServerInfo | null>(null)
  const sitLabel = (s: ServerSituation) =>
    s === "tranquilo" ? t("svCalm", "Tranquilo") : s === "movimentado" ? t("svBusy", "Movimentado") : t("svFull", "Lotado")
  // Recomendado primeiro, depois o último; o resto na ordem do servidor.
  const servers = useMemo(
    () => [...list.servers].sort((a, b) => Number(b.recomendado) - Number(a.recomendado) || Number(b.ultimo) - Number(a.ultimo)),
    [list.servers],
  )

  return (
    <div className={`fixed inset-0 z-[60] flex flex-col overflow-hidden ${archivo.className}`} style={{ background: "radial-gradient(120% 80% at 50% 0%, #2A2112 0%, #0E1014 60%)", color: MM.text }}>
      <header className="flex shrink-0 items-center gap-3 px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))]" style={{ borderBottom: `2px solid ${MM.border}` }}>
        <button type="button" onClick={onBack} aria-label={t("svBack", "Voltar à tela de início")} className="grid h-11 w-11 shrink-0 place-items-center" style={{ border: `2px solid ${MM.goldBorder}`, background: MM.card, boxShadow: MM.shadowSoft }}>
          <ArrowLeft className="h-5 w-5" style={{ color: MM.gold }} />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className={`${anton.className} truncate text-2xl uppercase leading-none tracking-wide`} style={{ fontFamily: anton.style.fontFamily, color: MM.gold }}>
            {t("svTitle", "Escolha o servidor")}
          </h1>
          <p className="mt-1 truncate text-xs" style={{ color: MM.muted }}>
            {t("svSubtitle", "Seu personagem e sua casa são os mesmos em todos.")}
          </p>
        </div>
        <button type="button" onClick={onRefresh} aria-label={t("svRefresh", "Atualizar lista")} className="grid h-11 w-11 shrink-0 place-items-center" style={{ border: `2px solid ${MM.goldBorder}`, background: MM.card, boxShadow: MM.shadowSoft }}>
          <RefreshCw className="h-5 w-5" style={{ color: MM.gold }} />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto flex w-full max-w-xl flex-col gap-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {title && (
            <div className="self-start px-2 py-1 text-[11px] font-bold uppercase tracking-wider" style={{ border: `2px solid ${MM.gold}`, color: MM.gold, background: MM.rubySoft }}>
              {t("svYourTitle", "Seu título: {titulo}").replace("{titulo}", title)}
            </div>
          )}
          {error && (
            <p role="alert" className="px-3 py-2 text-sm font-semibold" style={{ border: `2px solid ${MM.danger}`, background: "#2A1016", color: "#FFD5DB" }}>
              {error}
            </p>
          )}
          {servers.map((s) => {
            const full = s.situacao === "lotado"
            const busy = busyId === s.id
            const color = SIT_COLOR[s.situacao] ?? MM.muted
            return (
              <article
                key={s.id}
                data-server={s.id}
                data-situacao={s.situacao}
                className="relative flex flex-col gap-2 p-3 pl-5"
                style={{ background: s.recomendado ? MM.rubySoft : MM.card, border: `2px solid ${s.recomendado ? MM.borderStrong : MM.border}`, boxShadow: MM.shadow }}
              >
                <span aria-hidden className="absolute inset-y-0 left-0 w-2" style={{ background: color }} />
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className={`${anton.className} truncate text-xl uppercase leading-none`} style={{ fontFamily: anton.style.fontFamily }}>
                        {s.nome || s.id}
                      </h2>
                      {s.recomendado && <Badge color={MM.gold}>{t("svRecommended", "Recomendado")}</Badge>}
                      {s.ultimo && <Badge color="#9FD3FF">{t("svLast", "Último")}</Badge>}
                      {s.novo && <Badge color="#6CF2E0">{t("svNew", "Novo")}</Badge>}
                      {currentId === s.id && <Badge color={MM.online}>{t("svCurrent", "Atual")}</Badge>}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                      <span className="inline-flex items-center gap-1.5 font-bold" style={{ color }}>
                        <span aria-hidden className="inline-block h-2.5 w-2.5" style={{ background: color }} />
                        {sitLabel(s.situacao)}
                      </span>
                      {s.amigos > 0 && (
                        <span className="inline-flex items-center gap-1" style={{ color: MM.text }}>
                          <Users className="h-4 w-4" style={{ color: MM.gold }} />
                          {(s.amigos === 1 ? t("svFriendsOne", "1 amigo aqui") : t("svFriendsMany", "{n} amigos aqui")).replace("{n}", String(s.amigos))}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={full || !!busyId}
                    onClick={() => onPick(s)}
                    className="inline-flex h-11 min-w-[96px] shrink-0 items-center justify-center gap-1.5 px-4 text-sm font-black uppercase tracking-wider"
                    style={
                      full
                        ? { background: "#22262D", border: "2px solid #3A3F47", color: MM.disabledText, cursor: "not-allowed" }
                        : { background: MM.rubyFill, border: `2px solid ${MM.rubyBorder}`, color: "#FFF6DF", boxShadow: MM.shadowSoft }
                    }
                  >
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {t("svEnter", "Entrar")}
                  </button>
                </div>
                {full && (
                  <div className="flex flex-wrap items-center gap-2 pt-1" style={{ borderTop: `1px dashed ${MM.border}` }}>
                    <p className="min-w-0 flex-1 text-xs" style={{ color: MM.muted }}>
                      {t("svFullHint", "Lotado: use um convite ou peça troca de vaga.")}
                    </p>
                    <button
                      type="button"
                      onClick={() => setSwapFor(s)}
                      className="inline-flex h-10 items-center gap-1.5 px-3 text-[11px] font-bold uppercase tracking-wider"
                      style={{ border: `2px solid ${MM.goldBorder}`, background: MM.surface, color: MM.gold }}
                    >
                      <Repeat className="h-4 w-4" />
                      {t("svAskSwap", "Pedir troca de vaga")}
                    </button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      </div>
      {swapFor && <SwapRequest server={swapFor} onClose={() => setSwapFor(null)} onReady={() => onPick(swapFor)} />}
    </div>
  )
}

function Badge({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span className="px-1.5 py-0.5 text-[10px] font-black uppercase leading-none tracking-wider" style={{ border: `1.5px solid ${color}`, color }}>
      {children}
    </span>
  )
}

type Friend = { id: string; name: string }

/**
 * Troca de vaga a partir da tela: escolhe o amigo que está no servidor lotado (das conversas
 * 1:1, conferidas uma a uma em `/servers/amigo/:id`), pede e espera. Quem pediu não está em
 * sala nenhuma, então o "pronto" não chega pela ponte: a espera tenta a porta a cada 4 s
 * (a vaga guardada pelo aceite é só desta pessoa).
 */
export function SwapRequest({ server, friend, onClose, onReady }: { server: { id: string; nome?: string; url: string }; friend?: Friend; onClose: () => void; onReady: () => void }) {
  const t = useTranslations("MeuMundo")
  const [friends, setFriends] = useState<Friend[] | null>(friend ? [friend] : null)
  const [open, setOpen] = useState<SwapOpen | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const readyRef = useRef(onReady)
  useEffect(() => {
    readyRef.current = onReady
  }, [onReady])
  const ref = useMemo(() => toRef(server), [server])

  useEffect(() => {
    if (friend) return
    const token = getToken()
    if (!token) return
    let live = true
    void (async () => {
      const c = await getConversations(token)
      const peers = c.ok ? c.data.items.filter((r) => r.peerId).slice(0, 20) : []
      const found = await Promise.all(
        peers.map(async (p) => {
          const w = await friendWhere(token, p.peerId!)
          return w.ok && w.data.online && w.data.server?.id === server.id ? { id: w.data.amigo.id_user, name: p.title } : null
        }),
      )
      if (live) setFriends(found.filter((f): f is Friend => !!f))
    })()
    return () => {
      live = false
    }
  }, [friend, server.id])

  const ask = useCallback(
    async (f: Friend) => {
      const token = getToken()
      if (!token || sending) return
      setSending(true)
      setError(null)
      const r = await requestSwap(token, ref, f.id)
      setSending(false)
      if (r.ok) setOpen(r.data)
      else setError(r.status === 0 ? t("levelNetError", "Sem conexão. Tente de novo.") : r.error)
    },
    [ref, sending, t],
  )

  // espera: relógio + tentativa de entrar
  useEffect(() => {
    if (!open) return
    const token = getToken()
    const tick = window.setInterval(() => setNow(Date.now()), 1000)
    const probe = window.setInterval(async () => {
      if (!token) return
      const res = await fetch(`${ref.url}/meu-mundo/admin/neighborhood`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }).catch(() => null)
      if (res?.ok) readyRef.current()
    }, 4000)
    return () => {
      window.clearInterval(tick)
      window.clearInterval(probe)
    }
  }, [open, ref])

  const cancel = async () => {
    const token = getToken()
    if (open && token) await cancelSwap(token, ref, open.id).catch(() => null)
    onClose()
  }
  const left = open ? Math.max(0, Math.round((Date.parse(open.expira_em) - now) / 1000)) : 0
  const expired = !!open && left <= 0

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center" style={{ background: "rgba(6,8,12,0.72)" }} role="dialog" aria-modal="true" aria-labelledby="mm-swap-title">
      <div className="w-full max-w-md p-4 pb-[max(1rem,env(safe-area-inset-bottom))]" style={{ background: MM.surface, borderTop: `3px solid ${MM.borderStrong}`, boxShadow: MM.shadow }}>
        <h2 id="mm-swap-title" className={`${anton.className} text-xl uppercase`} style={{ fontFamily: anton.style.fontFamily, color: MM.gold }}>
          {t("svSwapTitle", "Troca de vaga")} · {server.nome || server.id}
        </h2>
        {!open && (
          <>
            <p className="mt-1 text-sm" style={{ color: MM.muted }}>
              {t("svSwapPick", "Escolha o amigo com quem quer jogar. Quem está lá recebe o pedido e pode trocar de servidor para liberar a vaga.")}
            </p>
            <div className="mt-3 flex max-h-[40vh] flex-col gap-2 overflow-y-auto">
              {friends === null && (
                <p className="inline-flex items-center gap-2 text-sm" style={{ color: MM.muted }}>
                  <Loader2 className="h-4 w-4 animate-spin" /> {t("svSwapLooking", "Procurando seus amigos neste servidor…")}
                </p>
              )}
              {friends?.length === 0 && <p className="text-sm">{t("svSwapNoFriend", "Nenhum amigo seu está neste servidor agora. Peça um convite a quem estiver lá.")}</p>}
              {friends?.map((f) => (
                <button key={f.id} type="button" disabled={sending} onClick={() => ask(f)} className="flex h-11 items-center justify-between px-3 text-left text-sm font-bold" style={{ background: MM.card, border: `2px solid ${MM.border}` }}>
                  <span className="truncate">{f.name}</span>
                  <Repeat className="h-4 w-4 shrink-0" style={{ color: MM.gold }} />
                </button>
              ))}
            </div>
          </>
        )}
        {open && (
          <div className="mt-2 text-sm" role="status" aria-live="polite">
            {expired ? (
              <p>{t("svSwapExpired", "Ninguém aceitou a tempo. Tente outro servidor ou peça um convite ao seu amigo.")}</p>
            ) : (
              <p className="inline-flex items-start gap-2">
                <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" style={{ color: MM.gold }} />
                <span>
                  {t("svSwapWaiting", "Pedido enviado a {n} jogador(es). Esperando alguém aceitar… {tempo}")
                    .replace("{n}", String(open.avisados))
                    .replace("{tempo}", `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`)}
                </span>
              </p>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="mt-2 text-sm font-semibold" style={{ color: "#FFB3BE" }}>
            {error}
          </p>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={cancel} className="inline-flex h-11 items-center gap-1.5 px-4 text-xs font-bold uppercase tracking-wider" style={{ border: `2px solid ${MM.goldBorder}`, color: MM.text }}>
            {open && !expired ? t("svSwapCancel", "Cancelar pedido") : t("svClose", "Fechar")}
          </button>
          {open && !expired && (
            <span className="inline-flex h-11 items-center gap-1 px-2 text-xs" style={{ color: MM.muted }}>
              <Check className="h-4 w-4" style={{ color: MM.online }} /> {t("svSwapSent", "Pedido aberto")}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
