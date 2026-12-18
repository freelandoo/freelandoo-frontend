"use client"
// features/meu-mundo/ui/servers/server-modal.tsx — MODAL DE SERVIDORES da tela de título (18/12, pedido do Alex).
//
// Abre pelo botão "Escolher servidor" do título (opening-title.tsx). Refeito à noite de 18/12 pela imagem do
// Alex (MMORPG de fantasia sombria): cabeçalho com a arte dos portais à direita, card "Continue sua jornada"
// (o servidor desta aba, senão o último), UMA lista de servidores (no ar e, apagados, os fora do ar), linha
// escolhida com fundo dourado e ✓, rodapé fixo com o escolhido e UM botão "Entrar no servidor"; o histórico
// fica numa seção que abre e fecha. Lotado continua com "Pedir troca de vaga".
// Entrar = o mesmo `onPick` (pickServer da página) de antes; nada de regra mudou aqui, só a tela.
// Artes: public/meu-mundo/servidores/*.webp (trocar só o arquivo). Ícone de cada servidor em SVG.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { ArrowRight, Check, ChevronDown, History, Loader2, RefreshCw, Repeat, Sparkle, Users, X } from "lucide-react"
import { Cormorant_Garamond } from "next/font/google"
import { useTranslations } from "@/components/i18n/I18nProvider"
import type { GameServerInfo, ServerList, ServerSituation } from "../../servers"
import { archivo } from "../status/evo-skin"
import { SwapRequest } from "./server-select"
import st from "./server-modal.module.css"

const serif = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600", "700"], display: "swap" })

const ART = "/meu-mundo/servidores/"
const SIT_COLOR: Record<ServerSituation, string> = { tranquilo: "#4ade80", movimentado: "#fb923c", lotado: "#f43f5e" }
const OFF = "#8b8b93"

export interface ServerModalProps {
  list: ServerList
  /** Servidor em que esta aba já está (marca "Atual"). */
  currentId: string | null
  /** Recusa da última tentativa (lotou, desligando…), já traduzida. */
  error: string | null
  busyId: string | null
  /** Título cosmético da pessoa ("Bom vizinho"), quando tem. */
  title?: string | null
  onPick: (s: GameServerInfo) => void
  onClose: () => void
  onRefresh: () => void
}

function when(iso: string | null): string {
  if (!iso) return ""
  const d = new Date(iso)
  if (!Number.isFinite(d.getTime())) return ""
  return d.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" })
}

export function ServerModal({ list, currentId, error, busyId, title, onPick, onClose, onRefresh }: ServerModalProps) {
  const t = useTranslations("MeuMundo")
  const [swapFor, setSwapFor] = useState<GameServerInfo | null>(null)
  const [histOpen, setHistOpen] = useState(false)
  const dialog = useRef<HTMLDivElement | null>(null)
  const sitLabel = (s: ServerSituation) =>
    s === "tranquilo" ? t("svCalm", "Tranquilo") : s === "movimentado" ? t("svBusy", "Movimentado") : t("svFull", "Lotado")
  // Recomendado primeiro, depois o último; o resto na ordem do servidor (igual à tela cheia).
  const servers = useMemo(
    () => [...list.servers].sort((a, b) => Number(b.recomendado) - Number(a.recomendado) || Number(b.ultimo) - Number(a.ultimo)),
    [list.servers],
  )
  const fora = list.fora ?? []
  const historico = list.historico ?? []
  const byId = (id: string) => list.servers.find((s) => s.id === id) ?? null
  const nameOf = (id: string, nome?: string | null) => nome || byId(id)?.nome || fora.find((f) => f.id === id)?.nome || id
  // "Continue sua jornada": a aba; senão o último no ar; senão o mais recente do histórico (pode estar fora do ar)
  const hereId = currentId ?? list.ultimo ?? historico[0]?.id ?? null
  const here = hereId ? { id: hereId, nome: nameOf(hereId, historico.find((h) => h.id === hereId)?.nome), live: byId(hereId) } : null
  const hereIsTab = !!currentId && hereId === currentId

  // escolhido: o da jornada (se tem vaga) → recomendado → o primeiro com vaga → o primeiro
  const firstPick = () => {
    const ok = (s: GameServerInfo | null | undefined) => !!s && s.situacao !== "lotado"
    if (here?.live && ok(here.live)) return here.live.id
    const rec = list.recomendado ? byId(list.recomendado) : null
    if (rec && ok(rec)) return rec.id
    return servers.find(ok)?.id ?? servers[0]?.id ?? null
  }
  const [selId, setSelId] = useState<string | null>(firstPick)
  // a lista pode chegar/atualizar: se o escolhido sumiu, escolhe de novo
  useEffect(() => {
    if (!selId || !byId(selId)) setSelId(firstPick())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.servers])
  const sel = selId ? byId(selId) : null
  const selFull = sel?.situacao === "lotado"
  const connecting = !!busyId && busyId === sel?.id
  const enter = () => {
    if (sel && !selFull && !busyId) onPick(sel)
  }

  useEffect(() => {
    dialog.current?.focus()
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (swapFor) return
      if (e.key === "Escape") {
        e.stopPropagation()
        onClose()
        return
      }
      // setas trocam o escolhido; Enter entra (fora de botão, que já tem o próprio Enter)
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!servers.length) return
        e.preventDefault()
        const i = servers.findIndex((s) => s.id === selId)
        const n = e.key === "ArrowDown" ? Math.min(servers.length - 1, i + 1) : Math.max(0, i - 1)
        setSelId(servers[n].id)
        document.querySelector<HTMLElement>(`[data-server-row="${servers[n].id}"]`)?.scrollIntoView({ block: "nearest" })
      } else if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        enter()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  const heading = t("svModalTitle", "Escolher servidor")
  const friends = (n: number) => (n === 1 ? t("svFriendsOne", "1 amigo aqui") : t("svFriendsMany", "{n} amigos aqui").replace("{n}", String(n)))

  return (
    <div
      className={`${st.scrim} ${archivo.className}`}
      onPointerDown={(e) => {
        e.stopPropagation()
        if (e.target === e.currentTarget && !swapFor) onClose()
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label={heading} className={st.dialog}>
        <Ornaments />
        {/* ── cabeçalho com os portais ── */}
        <header className={st.head}>
          <div className={st.headArt} style={{ backgroundImage: `url(${ART}cabecalho-portais.webp)` }} aria-hidden />
          <div className={st.headText}>
            <h2 className={`${serif.className} ${st.title}`}>
              <Sparkle aria-hidden className={st.titleStar} />
              {heading}
            </h2>
            <p className={st.sub}>{t("svSubtitle", "Seu personagem e sua casa são os mesmos em todos.")}</p>
          </div>
          <div className={st.headBtns}>
            <button type="button" onClick={onRefresh} className={st.round} aria-label={t("svRefresh", "Atualizar lista")} title={t("svRefresh", "Atualizar lista")}>
              <RefreshCw />
            </button>
            <button type="button" onClick={onClose} className={st.round} aria-label={t("close", "Fechar")} title={t("close", "Fechar")}>
              <X />
            </button>
          </div>
        </header>

        <div className={st.body}>
          {/* ── continue sua jornada ── */}
          {here && (
            <button
              type="button"
              className={st.journey}
              data-off={here.live ? undefined : ""}
              data-sel={here.live && selId === here.live.id ? "" : undefined}
              disabled={!here.live}
              onClick={() => here.live && setSelId(here.live.id)}
              onDoubleClick={() => here.live && here.live.situacao !== "lotado" && !busyId && onPick(here.live)}
            >
              <span className={st.journeyArt} style={{ backgroundImage: `url(${ART}portal-card.webp)` }} aria-hidden />
              <span className={st.journeyText}>
                <span className={`${serif.className} ${st.journeyKicker}`}>{t("svContinue", "Continue sua jornada")}</span>
                <span className={st.journeyRow}>
                  <span className={`${serif.className} ${st.journeyName}`}>{here.nome}</span>
                  <span className={st.journeyBar} aria-hidden />
                  {here.live ? (
                    <Sit color={SIT_COLOR[here.live.situacao]}>{sitLabel(here.live.situacao)}</Sit>
                  ) : (
                    <Sit color={OFF}>{t("svOffline", "Fora do ar")}</Sit>
                  )}
                  {title && (
                    <span className={`${serif.className} ${st.chip}`}>
                      <LaurelIcon />
                      {title}
                    </span>
                  )}
                </span>
                <span className={st.journeyLabel}>{hereIsTab ? t("svYouAreIn", "Você está em") : t("svLastServerShort", "Último servidor")}</span>
              </span>
            </button>
          )}

          {/* ── lista ── */}
          <h3 className={`${serif.className} ${st.section}`}>
            <Sparkle aria-hidden className={st.sectionStar} />
            {t("svAvailable", "Servidores disponíveis")}
            <span className={st.sectionLine} aria-hidden />
          </h3>
          {error && (
            <p role="alert" className={st.error}>
              {error}
            </p>
          )}
          <div className={st.list} role="listbox" aria-label={t("svAvailable", "Servidores disponíveis")}>
            {servers.map((s) => {
              const full = s.situacao === "lotado"
              const on = s.id === selId
              return (
                <div
                  key={s.id}
                  role="option"
                  aria-selected={on}
                  tabIndex={0}
                  data-server-row={s.id}
                  data-server={s.id}
                  data-situacao={s.situacao}
                  data-sel={on ? "" : undefined}
                  className={st.row}
                  onClick={() => setSelId(s.id)}
                  onDoubleClick={() => !full && !busyId && onPick(s)}
                  onKeyDown={(e) => {
                    if (e.key === " ") {
                      e.preventDefault()
                      setSelId(s.id)
                    }
                  }}
                >
                  <PortalIcon kind={full ? "full" : s.situacao === "movimentado" ? "busy" : "calm"} />
                  <span className={st.rowBar} aria-hidden />
                  <span className={`${serif.className} ${st.rowName}`}>{s.nome || s.id}</span>
                  <span className={st.rowSit}>
                    <Sit color={SIT_COLOR[s.situacao]}>{sitLabel(s.situacao)}</Sit>
                  </span>
                  <span className={st.rowTags}>
                    {s.recomendado && (
                      <span className={`${serif.className} ${st.chip}`}>
                        <LaurelIcon />
                        {t("svRecommended", "Recomendado")}
                      </span>
                    )}
                    {s.novo && <span className={`${serif.className} ${st.chip}`}>{t("svNew", "Novo")}</span>}
                    {s.id === currentId && <span className={`${serif.className} ${st.chip}`}>{t("svCurrent", "Atual")}</span>}
                  </span>
                  <span className={st.rowEnd}>
                    {s.amigos > 0 && (
                      <span className={st.friends}>
                        <Users aria-hidden />
                        {friends(s.amigos)}
                      </span>
                    )}
                    {full && (
                      <button
                        type="button"
                        className={st.swap}
                        title={t("svFullHint", "Lotado: use um convite ou peça troca de vaga.")}
                        onClick={(e) => {
                          e.stopPropagation()
                          setSwapFor(s)
                        }}
                      >
                        <Repeat aria-hidden />
                        {t("svAskSwap", "Pedir troca de vaga")}
                      </button>
                    )}
                    <span className={st.check} aria-hidden>
                      {on && <Check />}
                    </span>
                  </span>
                </div>
              )
            })}
            {fora.map((f) => (
              <div key={f.id} className={st.row} data-off="" data-server={f.id} aria-disabled="true">
                <PortalIcon kind="off" />
                <span className={st.rowBar} aria-hidden />
                <span className={`${serif.className} ${st.rowName}`}>{f.nome || f.id}</span>
                <span className={st.rowSit}>
                  <Sit color={OFF}>{f.status === "draining" ? t("svDraining", "Desligando") : t("svOffline", "Fora do ar")}</Sit>
                </span>
                <span className={st.rowTags} />
                <span className={st.rowEnd} />
              </div>
            ))}
            {!servers.length && !fora.length && <p className={st.empty}>{t("svNoneOnline", "Nenhum servidor no ar agora.")}</p>}
          </div>

          {/* ── histórico (abre e fecha) ── */}
          <section className={st.hist} data-open={histOpen ? "" : undefined}>
            <button type="button" className={st.histToggle} aria-expanded={histOpen} onClick={() => setHistOpen((o) => !o)}>
              <History aria-hidden />
              <span className={serif.className}>{t("svHistory", "Por onde você já passou")}</span>
              {historico.length > 0 && <span className={st.histCount}>{historico.length}</span>}
              <ChevronDown aria-hidden className={st.histChevron} />
            </button>
            {histOpen &&
              (historico.length ? (
                <ol className={st.histList}>
                  {historico.map((h) => {
                    const live = h.no_ar ? byId(h.id) : null
                    return (
                      <li key={h.id}>
                        <button
                          type="button"
                          className={st.visit}
                          data-off={live ? undefined : ""}
                          data-sel={live && live.id === selId ? "" : undefined}
                          disabled={!live}
                          onClick={() => live && setSelId(live.id)}
                          onDoubleClick={() => live && live.situacao !== "lotado" && !busyId && onPick(live)}
                        >
                          <span className={`${serif.className} ${st.visitName}`}>{nameOf(h.id, h.nome)}</span>
                          <span className={st.visitWhen}>{when(h.ultimo_em) ? t("svVisitWhen", "Última vez: {data}").replace("{data}", when(h.ultimo_em)) : null}</span>
                          {live ? <Sit color={SIT_COLOR[live.situacao]}>{sitLabel(live.situacao)}</Sit> : <Sit color={OFF}>{t("svOffline", "Fora do ar")}</Sit>}
                        </button>
                      </li>
                    )
                  })}
                </ol>
              ) : (
                <p className={st.empty}>{t("svNoHistory", "Os servidores por onde você passar aparecem aqui.")}</p>
              ))}
          </section>
        </div>

        {/* ── rodapé fixo ── */}
        <footer className={st.foot}>
          <span className={st.footSel}>
            <Sparkle aria-hidden className={st.footStar} />
            <span>{sel ? t("svSelected", "{nome} selecionado").replace("{nome}", sel.nome || sel.id) : t("svNoneSelected", "Escolha um servidor")}</span>
          </span>
          <button type="button" className={`${serif.className} ${st.go}`} disabled={!sel || selFull || !!busyId} onClick={enter} aria-busy={connecting || undefined}>
            <span className={st.goShine} aria-hidden />
            <span className={st.goTxt}>{connecting ? t("svConnecting", "Conectando…") : t("svEnterServer", "Entrar no servidor")}</span>
            {connecting ? <Loader2 className={st.spin} aria-hidden /> : <ArrowRight className={st.goArrow} aria-hidden />}
          </button>
        </footer>
      </div>
      {swapFor && <SwapRequest server={swapFor} onClose={() => setSwapFor(null)} onReady={() => onPick(swapFor)} />}
    </div>
  )
}

function Sit({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className={st.sit} style={{ color }}>
      <span aria-hidden className={st.sitDot} style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
      {children}
    </span>
  )
}

// louro dourado dos selos (Recomendado, título)
function LaurelIcon() {
  // dois ramos curvos, folhas em gota apontando para cima
  const leaf = (x: number, y: number, r: number) => (
    <path key={`${x}-${y}`} d="M0 0 C-2.2 -2 -2.2 -5 0 -7 C2.2 -5 2.2 -2 0 0 Z" transform={`translate(${x} ${y}) rotate(${r})`} />
  )
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={st.laurel}>
      <g fill="currentColor">
        <path d="M11 22 C6 20 3.5 15.5 4.5 9" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M13 22 C18 20 20.5 15.5 19.5 9" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        {[leaf(4.6, 9.5, -8), leaf(4.6, 14, -40), leaf(7, 18.4, -62), leaf(19.4, 9.5, 8), leaf(19.4, 14, 40), leaf(17, 18.4, 62)]}
      </g>
    </svg>
  )
}

// moldura: filete de ouro velho com os enfeites no meio de cima/baixo e nos cantos (SVG leve, sem imagem)
function Ornaments() {
  const corner = (
    <svg viewBox="0 0 40 40" aria-hidden>
      <path d="M2 38 V10 Q2 2 10 2 H38" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7 38 V13 Q7 7 13 7 H38" fill="none" stroke="currentColor" strokeWidth="0.8" opacity=".6" />
      <path d="M2 2 h7 l-7 7 z" fill="currentColor" />
    </svg>
  )
  const mid = (
    <svg viewBox="0 0 120 18" aria-hidden>
      <path d="M0 9 H44 M76 9 H120" stroke="currentColor" strokeWidth="1" />
      <path d="M60 1 L69 9 L60 17 L51 9 Z" fill="#1a0f24" stroke="currentColor" strokeWidth="1.4" />
      <path d="M60 5 L64 9 L60 13 L56 9 Z" fill="currentColor" />
      <path d="M44 9 Q48 3 51 9 M76 9 Q72 3 69 9" fill="none" stroke="currentColor" strokeWidth="1" />
    </svg>
  )
  return (
    <div className={st.orn} aria-hidden>
      <span className={`${st.ornCorner} ${st.tl}`}>{corner}</span>
      <span className={`${st.ornCorner} ${st.tr}`}>{corner}</span>
      <span className={`${st.ornCorner} ${st.bl}`}>{corner}</span>
      <span className={`${st.ornCorner} ${st.br}`}>{corner}</span>
      <span className={`${st.ornMid} ${st.top}`}>{mid}</span>
      <span className={`${st.ornMid} ${st.bottom}`}>{mid}</span>
    </div>
  )
}

// ícone de portal mágico: arco de pedra com o miolo aceso (tranquilo/movimentado), arco com espinhos (lotado),
// arco apagado com cadeado (fora do ar)
function PortalIcon({ kind }: { kind: "calm" | "busy" | "full" | "off" }) {
  const off = kind === "off"
  return (
    <svg className={st.portal} viewBox="0 0 40 40" data-kind={kind} aria-hidden>
      {kind === "full" &&
        [0, 1, 2, 3, 4, 5, 6].map((i) => {
          const a = Math.PI * (1.05 + (i * 0.9) / 6)
          const p = (r: number) => `${(20 + Math.cos(a) * r).toFixed(1)} ${(21 + Math.sin(a) * r).toFixed(1)}`
          return <path key={i} d={`M${p(14.5)} L${p(18.5)}`} stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        })}
      <path d="M8 36 V20 a12 12 0 0 1 24 0 V36" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <path d="M11.5 36 V20.5 a8.5 8.5 0 0 1 17 0 V36" fill="none" stroke="currentColor" strokeWidth="1" opacity=".55" />
      {!off && <ellipse className={st.portalCore} cx="20" cy="27" rx="6.3" ry="8.3" />}
      {!off && kind !== "full" && <path d="M20 21.5 l1.1 3.3 l3.3 1.1 l-3.3 1.1 l-1.1 3.3 l-1.1 -3.3 l-3.3 -1.1 l3.3 -1.1 z" fill="#f5e1ff" />}
      {off && (
        <g fill="none" stroke="currentColor" strokeWidth="1.6">
          <rect x="15" y="25" width="10" height="8" rx="1" fill="currentColor" fillOpacity=".25" />
          <path d="M17 25 v-2.5 a3 3 0 0 1 6 0 V25" />
        </g>
      )}
      <path d="M5 36 H35" stroke="currentColor" strokeWidth="2" />
    </svg>
  )
}
