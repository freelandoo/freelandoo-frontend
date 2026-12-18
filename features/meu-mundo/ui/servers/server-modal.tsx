"use client"
// features/meu-mundo/ui/servers/server-modal.tsx — MODAL DE SERVIDORES da tela de título (18/12, pedido do Alex).
//
// Abre pelo botão "Escolher servidor" do título (opening-title.tsx) no lugar da tela cheia antiga
// (server-select.tsx, que segue para quem a usa por outro caminho). Moldura e jeito do MODAL DO MAPA
// (city-map-ui.tsx: véu, SteamFrame, título em Cinzel, fechar no canto), DIVIDIDO NO MEIO:
//   • esquerda — TODOS os servidores: os no ar (situação, Recomendado/Novo/Último, amigos, Entrar; lotado
//     com "Pedir troca de vaga", como na tela cheia) e, embaixo, os fora do ar/desligando, apagados, sem Entrar;
//   • direita — o servidor em que a pessoa está (desta aba, senão o último) e TODOS por onde já passou
//     (histórico do back, migration 783), com a data, mesmo os que não dá mais para entrar.
// Escolher um servidor no ar = o mesmo `onPick` (pickServer da página) de antes → entra no jogo.
// Celular deitado: as duas metades lado a lado, cada uma rola sozinha; em pé (estreito) uma embaixo da outra.

import { useEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react"
import { History, Loader2, MapPin, PowerOff, RefreshCw, Repeat, Users, X } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import type { GameServerInfo, ServerList, ServerSituation } from "../../servers"
import { SteamFrame } from "../kit/steam/steam-frame"
import { Shape } from "../hud/shape"
import { archivo, cinzel } from "../status/evo-skin"
import { SwapRequest } from "./server-select"
import st from "./server-modal.module.css"

const SIT_COLOR: Record<ServerSituation, string> = { tranquilo: "#38E881", movimentado: "#F2B705", lotado: "#FF5A6E" }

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
  // "Você está em": a aba; senão o último no ar; senão o mais recente do histórico (pode estar fora do ar)
  const hereId = currentId ?? list.ultimo ?? historico[0]?.id ?? null
  const here = hereId ? { id: hereId, nome: nameOf(hereId, historico.find((h) => h.id === hereId)?.nome), live: byId(hereId) } : null
  const hereIsTab = !!currentId && hereId === currentId

  useEffect(() => {
    dialog.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !swapFor) {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose, swapFor])

  const heading = t("svModalTitle", "Escolher servidor")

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
        <SteamFrame className="h-full min-h-0" cornerSize={44}>
          <div className={st.inner}>
            <header className={st.head}>
              <div className={st.headText}>
                <h2 className={`${cinzel.className} ${st.title}`}>{heading}</h2>
                <p className={st.sub}>{t("svSubtitle", "Seu personagem e sua casa são os mesmos em todos.")}</p>
              </div>
              <button type="button" onClick={onRefresh} className={st.iconBtn} aria-label={t("svRefresh", "Atualizar lista")} title={t("svRefresh", "Atualizar lista")}>
                <RefreshCw />
              </button>
              <button type="button" onClick={onClose} className={st.iconBtn} aria-label={t("close", "Fechar")} title={t("close", "Fechar")}>
                <X />
              </button>
            </header>

            <div className={st.split}>
              {/* ── esquerda: todos os servidores ── */}
              <section className={st.col} aria-label={t("svAllServers", "Servidores")}>
                <h3 className={st.colTitle}>{t("svAllServers", "Servidores")}</h3>
                <div className={st.scroll}>
                  {error && (
                    <p role="alert" className={st.error}>
                      {error}
                    </p>
                  )}
                  {servers.map((s) => {
                    const full = s.situacao === "lotado"
                    const color = SIT_COLOR[s.situacao] ?? "#9aa0a6"
                    return (
                      <article key={s.id} className={st.card} data-server={s.id} data-situacao={s.situacao} data-rec={s.recomendado ? "" : undefined}>
                        <span aria-hidden className={st.strip} style={{ background: color }} />
                        <div className={st.cardRow}>
                          <div className={st.cardMain}>
                            <div className={st.nameRow}>
                              <span className={st.name}>{s.nome || s.id}</span>
                              {s.recomendado && <Badge color="#F2B705">{t("svRecommended", "Recomendado")}</Badge>}
                              {s.ultimo && <Badge color="#9FD3FF">{t("svLast", "Último")}</Badge>}
                              {s.novo && <Badge color="#6CF2E0">{t("svNew", "Novo")}</Badge>}
                              {currentId === s.id && <Badge color="#38E881">{t("svCurrent", "Atual")}</Badge>}
                            </div>
                            <div className={st.meta}>
                              <span className={st.sit} style={{ color }}>
                                <span aria-hidden className={st.sitDot} style={{ background: color }} />
                                {sitLabel(s.situacao)}
                              </span>
                              {s.amigos > 0 && (
                                <span className={st.friends}>
                                  <Users />
                                  {(s.amigos === 1 ? t("svFriendsOne", "1 amigo aqui") : t("svFriendsMany", "{n} amigos aqui")).replace("{n}", String(s.amigos))}
                                </span>
                              )}
                            </div>
                          </div>
                          <Placa className={st.enter} disabled={full || !!busyId} onClick={() => onPick(s)}>
                            {busyId === s.id ? <Loader2 className={st.spin} /> : null}
                            {t("svEnter", "Entrar")}
                          </Placa>
                        </div>
                        {full && (
                          <div className={st.fullRow}>
                            <p>{t("svFullHint", "Lotado: use um convite ou peça troca de vaga.")}</p>
                            <Placa className={st.swap} onClick={() => setSwapFor(s)}>
                              <Repeat />
                              {t("svAskSwap", "Pedir troca de vaga")}
                            </Placa>
                          </div>
                        )}
                      </article>
                    )
                  })}
                  {fora.length > 0 && (
                    <>
                      <h4 className={st.groupTitle}>{t("svOfflineGroup", "Fora do ar")}</h4>
                      {fora.map((f) => (
                        <article key={f.id} className={st.card} data-off="" data-server={f.id}>
                          <span aria-hidden className={st.strip} />
                          <div className={st.cardRow}>
                            <div className={st.cardMain}>
                              <span className={st.name}>{f.nome || f.id}</span>
                              <div className={st.meta}>
                                <span className={st.sit}>
                                  <PowerOff />
                                  {f.status === "draining" ? t("svDraining", "Desligando") : t("svOffline", "Fora do ar")}
                                </span>
                              </div>
                            </div>
                          </div>
                        </article>
                      ))}
                    </>
                  )}
                  {!servers.length && !fora.length && <p className={st.empty}>{t("svNoneOnline", "Nenhum servidor no ar agora.")}</p>}
                </div>
              </section>

              <div className={st.divider} aria-hidden />

              {/* ── direita: onde está e por onde passou ── */}
              <section className={st.col} aria-label={t("svYouAreIn", "Você está em")}>
                <h3 className={st.colTitle}>{hereIsTab ? t("svYouAreIn", "Você está em") : t("svLastServer", "Seu último servidor")}</h3>
                <div className={st.scroll}>
                  {here ? (
                    <article className={st.here} data-off={here.live ? undefined : ""}>
                      <MapPin className={st.hereIcon} />
                      <div className={st.cardMain}>
                        <span className={st.name}>{here.nome}</span>
                        <div className={st.meta}>
                          {here.live ? (
                            <span className={st.sit} style={{ color: SIT_COLOR[here.live.situacao] }}>
                              <span aria-hidden className={st.sitDot} style={{ background: SIT_COLOR[here.live.situacao] }} />
                              {sitLabel(here.live.situacao)}
                            </span>
                          ) : (
                            <span className={st.sit}>
                              <PowerOff />
                              {t("svOffline", "Fora do ar")}
                            </span>
                          )}
                          {title && <span className={st.titleChip}>{t("svYourTitle", "Seu título: {titulo}").replace("{titulo}", title)}</span>}
                        </div>
                      </div>
                      {here.live && here.live.situacao !== "lotado" && (
                        <Placa className={st.enter} disabled={!!busyId} onClick={() => onPick(here.live!)}>
                          {busyId === here.id ? <Loader2 className={st.spin} /> : null}
                          {t("svEnter", "Entrar")}
                        </Placa>
                      )}
                    </article>
                  ) : (
                    <p className={st.empty}>{t("svNoCurrent", "Você ainda não entrou em nenhum servidor.")}</p>
                  )}

                  <h4 className={st.groupTitle}>
                    <History />
                    {t("svHistory", "Por onde você já passou")}
                  </h4>
                  {historico.length ? (
                    <ol className={st.history}>
                      {historico.map((h) => {
                        const live = h.no_ar ? byId(h.id) : null
                        return (
                          <li key={h.id} className={st.visit} data-off={live ? undefined : ""}>
                            <div className={st.cardMain}>
                              <span className={st.visitName}>{nameOf(h.id, h.nome)}</span>
                              <span className={st.visitWhen}>
                                {when(h.ultimo_em) ? t("svVisitWhen", "Última vez: {data}").replace("{data}", when(h.ultimo_em)) : null}
                              </span>
                            </div>
                            {live ? (
                              <Placa className={st.visitEnter} disabled={!!busyId || live.situacao === "lotado"} onClick={() => onPick(live)}>
                                {t("svEnter", "Entrar")}
                              </Placa>
                            ) : (
                              <span className={st.visitOff}>{t("svOffline", "Fora do ar")}</span>
                            )}
                          </li>
                        )
                      })}
                    </ol>
                  ) : (
                    <p className={st.empty}>{t("svNoHistory", "Os servidores por onde você passar aparecem aqui.")}</p>
                  )}
                </div>
              </section>
            </div>
          </div>
        </SteamFrame>
      </div>
      {swapFor && <SwapRequest server={swapFor} onClose={() => setSwapFor(null)} onReady={() => onPick(swapFor)} />}
    </div>
  )
}

// placa pontuda do menu do bairro, em roxo neon (aro em SVG, brilho que passa, sem recorte para o neon vazar)
function Placa({ className = "", children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={`${st.placa} ${className}`} {...rest}>
      <Shape kind="point" c={12} tone="roxo" className={st.placaShape} />
      <span aria-hidden className={st.placaShine} />
      <span className={st.placaTxt}>{children}</span>
    </button>
  )
}

function Badge({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className={st.badge} style={{ borderColor: color, color }}>
      {children}
    </span>
  )
}
