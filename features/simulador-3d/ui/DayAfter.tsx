"use client"

// "Dia seguinte" (B6): o que a meia-noite fez na cidade. Três peças:
//  - PendingBadge: antes do tique passar, "resultados pendentes" com o estado
//    do lote (`GET /tick`); quando publica, relê a cidade. Atrasado = sem número.
//  - DaySummary: cartão do último tique ainda não visto (votos, entregas,
//    alertas novos e resolvidos, empresas, eventos, jornal, popularidade).
//  - Timeline: o mandato (48 meses) e os dias já vistos neste aparelho.

import { useEffect, useRef, useState } from "react"
import { CalendarClock, CheckCircle2, Clock3, Factory, Landmark, Loader2, Newspaper, Scale, Sunrise, Wallet, TrendingDown, TrendingUp, X } from "lucide-react"
import { getTick, type FixtureKey } from "../api"
import { brl } from "./BuildingPanel"
import { CareerDayBlock } from "./Career"
import type { BuildingId, CityHud, LastTick, TickStatus } from "../types"

type Tr = (key: string, fallback: string) => string
const PANEL = "fl-sharp border-2 border-[#0B0B0D] bg-[#111A26]/95 text-[#F5F1E8] shadow-[4px_4px_0_0_#0B0B0D]"
const GOLD = "#F2B705"
const RESULT_TONE = { approved: "#2ECC71", rejected: "#E74C3C", amended: GOLD } as const
const POLL_MS = 60_000

const fmtDay = (d: string) => {
  const [y, m, dd] = d.split("-")
  return `${dd}/${m}/${y}`
}

// ── histórico local dos dias vistos ──────────────────────────────────────────

const histKey = (sessionId: string) => `sim3d_ticks_${sessionId}`
export function readHistory(sessionId: string): LastTick[] {
  try {
    return JSON.parse(window.localStorage.getItem(histKey(sessionId)) || "[]") as LastTick[]
  } catch {
    return []
  }
}
function remember(sessionId: string, t: LastTick) {
  try {
    const all = readHistory(sessionId).filter((x) => x.date !== t.date)
    all.unshift(t)
    all.sort((a, b) => (a.date < b.date ? 1 : -1))
    window.localStorage.setItem(histKey(sessionId), JSON.stringify(all.slice(0, 60)))
  } catch {}
}
const seenKey = (sessionId: string, date: string) => `sim3d_tick_seen_${sessionId}_${date}`
export function tickSeen(sessionId: string, date: string) {
  try {
    return !!window.localStorage.getItem(seenKey(sessionId, date))
  } catch {
    return true
  }
}
export function markTickSeen(sessionId: string, t: LastTick) {
  try {
    window.localStorage.setItem(seenKey(sessionId, t.date), "1")
  } catch {}
  remember(sessionId, t)
}

/** Algo para contar? (dia em que o mês andou sem fato nenhum ainda vale o cartão). */
export function tickHasNews(t: LastTick) {
  return t.to_month > t.from_month || t.voted.length > 0 || t.completed.length > 0 || t.alerts.length > 0 || (t.resolved?.length ?? 0) > 0 || (t.market_won?.length ?? 0) > 0 || (t.ethics?.dilemmas.length ?? 0) > 0 || (t.ethics?.audits.length ?? 0) > 0 || (t.career?.xp_gained ?? 0) > 0
}

// ── resultados pendentes ─────────────────────────────────────────────────────

export function PendingBadge({ hud, fixture, onPublished, tr }: { hud: CityHud | null; fixture: FixtureKey | null; onPublished: () => void; tr: Tr }) {
  const [tick, setTick] = useState<TickStatus | null>(null)
  const pending = !!hud?.pending_results
  const cb = useRef(onPublished)
  useEffect(() => {
    cb.current = onPublished
  }, [onPublished])
  useEffect(() => {
    if (!pending) return
    let cancelled = false
    let fired = false
    const poll = () =>
      getTick(fixture)
        .then((t) => {
          if (cancelled) return
          setTick(t)
          // publicou: a sessão já foi passada pelo lote; relê a cidade uma vez
          if (t.status === "publicado" && !t.late && !fired && !fixture) {
            fired = true
            cb.current()
          }
        })
        .catch(() => {})
    poll()
    const iv = window.setInterval(poll, POLL_MS)
    return () => {
      cancelled = true
      window.clearInterval(iv)
    }
  }, [pending, fixture])
  if (!pending) return null
  const late = tick?.late
  const sub = late
    ? tr("sim3dTickLate", "Atrasado: a apuração passou das 2h. Os números voltam quando o lote terminar.")
    : tick?.status === "processando"
      ? tr("sim3dTickRunning", "A meia-noite está apurando as cidades agora…")
      : tr("sim3dTickWaiting", "A Câmara vota e o mês anda à meia-noite (horário de Brasília). Até lá, os números são os de ontem.")
  return (
    <div
      className="fl-sharp pointer-events-auto max-w-[280px] border-2 border-[#0B0B0D] px-2 py-1 text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D]"
      style={{ background: late ? "#E67E22" : GOLD }}
      role="status"
      data-sim3d="pending"
      data-tick={late ? "atrasado" : tick?.status ?? ""}
    >
      <p className="flex items-center gap-1 text-[11px] font-extrabold">
        {tick?.status === "processando" && !late ? <Loader2 className="h-3 w-3 animate-spin" /> : <Clock3 className="h-3 w-3" />}
        {late ? tr("sim3dPendingLate", "Resultados atrasados") : tr("sim3dPending", "Resultados pendentes")}
      </p>
      <p className="text-[10px] font-bold leading-tight opacity-85">{sub}</p>
    </div>
  )
}

// ── cartão do dia seguinte ───────────────────────────────────────────────────

export function DaySummary({
  tick,
  nameOf,
  onGo,
  onOpenProposal,
  onOpenNews,
  onOpenDilemma,
  onClose,
  tr,
}: {
  tick: LastTick
  nameOf: (id: BuildingId) => string
  onGo: (id: BuildingId) => void
  onOpenProposal: (id: string) => void
  onOpenNews?: () => void
  /** B10: abrir a folha de um dilema novo. */
  onOpenDilemma?: (id: string) => void
  onClose: () => void
  tr: Tr
}) {
  const eth = tick.ethics
  const res = (r: "approved" | "rejected" | "amended") =>
    r === "approved" ? tr("sim3dOpApproved", "Aprovada") : r === "rejected" ? tr("sim3dOpRejected", "Rejeitada") : tr("sim3dOpAmended", "Aprovada com emenda")
  const pop = tick.population
  const months = tick.to_month - tick.from_month
  const headRef = useRef<HTMLHeadingElement | null>(null)
  useEffect(() => headRef.current?.focus({ preventScroll: true }), [])
  return (
    <section
      role="dialog"
      aria-label={tr("sim3dDayAfter", "Dia seguinte")}
      data-sim3d="day-summary"
      className={`${PANEL} absolute left-1/2 top-[88px] z-30 flex max-h-[calc(100dvh-180px)] w-[min(94vw,420px)] -translate-x-1/2 flex-col`}
    >
      <header className="flex items-start gap-2 border-b-2 border-[#0B0B0D] px-3 py-2">
        <Sunrise className="mt-0.5 h-5 w-5 shrink-0" style={{ color: GOLD }} />
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em]" style={{ color: GOLD }}>
            {tr("sim3dDayAfter", "Dia seguinte")} · {fmtDay(tick.date)}
          </p>
          <h2 ref={headRef} tabIndex={-1} className="text-base font-black leading-tight outline-none">
            {months > 0
              ? tr("sim3dDayMonths", "O mandato andou do mês {a} para o {b}").replace("{a}", String(tick.from_month)).replace("{b}", String(tick.to_month))
              : tr("sim3dDayNoMonth", "A Câmara se reuniu esta noite")}
          </h2>
          {tick.closed && <p className="text-[11px] font-bold" style={{ color: GOLD }}>{tr("sim3dDayClosed", "O mandato terminou: veja o resultado final no ranking.")}</p>}
        </div>
        <button type="button" onClick={onClose} aria-label={tr("sim3dClose", "Fechar")} className="fl-sharp border-2 border-[#0B0B0D] bg-[#F5F1E8] p-1 text-[#0B0B0D]">
          <X className="h-4 w-4" />
        </button>
      </header>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-2 text-xs">
        {tick.career && tick.career.xp_gained > 0 && <CareerDayBlock career={tick.career} tr={tr} />}
        {pop && (pop.popularity != null || pop.trust != null) && (
          <div className="grid grid-cols-2 gap-2">
            <Delta label={tr("sim3dPopularity", "Popularidade")} value={pop.popularity} delta={pop.popularity_delta} />
            <Delta label={tr("sim3dTrust", "Confiança")} value={pop.trust} delta={pop.trust_delta} />
          </div>
        )}
        {tick.news?.headline && (
          <button type="button" onClick={onOpenNews} disabled={!onOpenNews} className="fl-sharp flex w-full gap-2 border-2 border-[#0B0B0D] bg-[#F5F1E8] px-2 py-1.5 text-left text-[#0B0B0D] disabled:cursor-default">
            <Newspaper className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0">
              <span className="block text-[9px] font-extrabold uppercase tracking-[0.15em] opacity-70">{tr("sim3dDayPaper", "Manchete do jornal (simulação)")}</span>
              <span className="block font-serif text-sm font-bold leading-snug">{tick.news.headline}</span>
            </span>
          </button>
        )}
        {tick.voted.length > 0 && (
          <Block title={tr("sim3dDayVotes", "Votações da Câmara")}>
            {tick.voted.map((v) => (
              <Row key={v.id} onClick={() => onOpenProposal(v.id)} data={`vote-${v.id}`}>
                <span className="min-w-0 flex-1 truncate font-bold">{v.code}</span>
                <span className="font-extrabold" style={{ color: RESULT_TONE[v.result] }}>
                  {res(v.result)}
                </span>
              </Row>
            ))}
          </Block>
        )}
        {tick.completed.length > 0 && (
          <Block title={tr("sim3dDayDone", "Entregas concluídas")}>
            {tick.completed.map((c) => (
              <Row key={c.id} onClick={() => onOpenProposal(c.id)}>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#2ECC71]" />
                <span className="min-w-0 flex-1 truncate font-bold">{c.code}</span>
              </Row>
            ))}
          </Block>
        )}
        {eth && (eth.dilemmas.length > 0 || eth.audits.length > 0 || eth.expired > 0 || eth.salary_cents > 0) && (
          <Block title={tr("sim3dDayEthics", "Patrimônio e fiscalização")}>
            {eth.dilemmas.map((d) => (
              <Row key={d.id} onClick={onOpenDilemma ? () => onOpenDilemma(d.id) : () => onGo("residencia")} data={`day-dilemma-${d.id}`}>
                <Scale className="h-3.5 w-3.5 shrink-0" style={{ color: GOLD }} />
                <span className="min-w-0 flex-1 truncate">
                  <b>{tr("sim3dDayDilemma", "Decisão pessoal")}</b> · {d.title}
                </span>
              </Row>
            ))}
            {eth.audits.map((a) => (
              <Row key={a.id} onClick={() => onGo("fiscalizacao")}>
                <Landmark className="h-3.5 w-3.5 shrink-0" style={{ color: a.status === "responsabilizado" ? "#E74C3C" : GOLD }} />
                <span className="min-w-0 flex-1 truncate">
                  {a.status === "responsabilizado" ? tr("sim3dDayAuditResp", "A fiscalização responsabilizou um benefício irregular") : tr("sim3dDayAuditNone", "Uma auditoria fechou sem apurar (o registro fica)")}
                </span>
              </Row>
            ))}
            {eth.expired > 0 && (
              <Row>
                <Clock3 className="h-3.5 w-3.5 shrink-0 opacity-70" />
                <span className="min-w-0 flex-1 truncate">{tr("sim3dDayExpired", "Decisões com prazo vencido (valem como recusa)")}: {eth.expired}</span>
              </Row>
            )}
            {eth.salary_cents > 0 && (
              <Row onClick={() => onGo("residencia")}>
                <Wallet className="h-3.5 w-3.5 shrink-0 text-[#2ECC71]" />
                <span className="min-w-0 flex-1 truncate">
                  {tr("sim3dDaySalary", "Salário fictício do cargo")}: <b>+{brl(eth.salary_cents)}</b>
                </span>
              </Row>
            )}
          </Block>
        )}
        {(tick.market_won?.length ?? 0) > 0 && (
          <Block title={tr("sim3dDayMarket", "Empresas que escolheram a cidade")}>
            {tick.market_won!.map((m) => (
              <Row key={m.id} onClick={() => onGo(m.building)}>
                <Factory className="h-3.5 w-3.5 shrink-0" style={{ color: GOLD }} />
                <span className="min-w-0 flex-1 truncate">
                  <b>{m.label}</b> · {m.company}
                </span>
              </Row>
            ))}
          </Block>
        )}
        {tick.alerts.length > 0 && (
          <Block title={tr("sim3dDayAlerts", "Problemas novos")}>
            {tick.alerts.map((a) => (
              <Row key={`${a.building}-${a.id}`} onClick={() => onGo(a.building)}>
                <span className="fl-sharp h-2.5 w-2.5 shrink-0 border border-[#0B0B0D]" style={{ background: a.severity === "critico" ? "#E74C3C" : GOLD }} aria-hidden />
                <span className="min-w-0 flex-1 truncate">
                  <b>{a.title}</b> · {nameOf(a.building)}
                </span>
              </Row>
            ))}
          </Block>
        )}
        {(tick.resolved?.length ?? 0) > 0 && (
          <Block title={tr("sim3dDayResolved", "Resolvidos sozinhos")}>
            {tick.resolved!.map((a) => (
              <Row key={`${a.building}-${a.id}`} onClick={() => onGo(a.building)}>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#2ECC71]" />
                <span className="min-w-0 flex-1 truncate">
                  {a.title} · {nameOf(a.building)}
                </span>
              </Row>
            ))}
          </Block>
        )}
        {(tick.events?.length ?? 0) > 0 && (
          <Block title={tr("sim3dDayEvents", "Na rua")}>
            {tick.events!.map((e) => (
              <Row key={e.id} onClick={e.building ? () => onGo(e.building!) : undefined}>
                <span className="fl-sharp shrink-0 border border-[#0B0B0D] px-1 text-[9px] font-extrabold uppercase" style={{ background: e.kind === "elogio" || e.kind === "oportunidade" ? "#2ECC71" : e.kind === "crise" ? "#E74C3C" : GOLD, color: "#0B0B0D" }}>
                  {tr(`sim3dEv_${e.kind}`, e.kind)}
                </span>
                <span className="min-w-0 flex-1 truncate">{e.title}</span>
              </Row>
            ))}
          </Block>
        )}
        {!tickHasNews(tick) && <p className="opacity-80">{tr("sim3dDayQuiet", "Noite calma: nada mudou na cidade.")}</p>}
      </div>
      <footer className="border-t-2 border-[#0B0B0D] px-3 py-2">
        <button type="button" onClick={onClose} data-sim3d="day-ok" className="fl-sharp w-full border-2 border-[#0B0B0D] px-3 py-1.5 text-sm font-extrabold text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D]" style={{ background: GOLD }}>
          {tr("sim3dDayOk", "Ver a cidade")}
        </button>
      </footer>
    </section>
  )
}

function Delta({ label, value, delta }: { label: string; value: number | null; delta: number | null }) {
  const up = (delta ?? 0) >= 0
  return (
    <div className="fl-sharp border border-[#0B0B0D] bg-white/5 px-2 py-1">
      <p className="text-[9px] font-bold uppercase tracking-wider opacity-70">{label}</p>
      <p className="flex items-center gap-1 font-black tabular-nums">
        {value == null ? "—" : value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}
        {delta != null && delta !== 0 && (
          <span className="flex items-center text-[11px]" style={{ color: up ? "#2ECC71" : "#E74C3C" }}>
            {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {up ? "+" : ""}
            {delta.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}
          </span>
        )}
      </p>
    </div>
  )
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-[10px] font-extrabold uppercase tracking-[0.18em]" style={{ color: GOLD }}>
        {title}
      </p>
      <ul className="space-y-1">{children}</ul>
    </div>
  )
}

function Row({ children, onClick, data }: { children: React.ReactNode; onClick?: () => void; data?: string }) {
  const cls = "fl-sharp flex w-full items-center gap-2 border border-[#0B0B0D] bg-white/5 px-2 py-1 text-left"
  return (
    <li>
      {onClick ? (
        <button type="button" onClick={onClick} data-sim3d-row={data} className={`${cls} outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#F2B705]`}>
          {children}
        </button>
      ) : (
        <div className={cls}>{children}</div>
      )}
    </li>
  )
}

// ── linha do tempo do mandato ────────────────────────────────────────────────

export function Timeline({ hud, sessionId, current, onOpenDay, onClose, tr }: { hud: CityHud | null; sessionId: string | null; current: LastTick | null; onOpenDay: (t: LastTick) => void; onClose: () => void; tr: Tr }) {
  const [days, setDays] = useState<LastTick[]>([])
  useEffect(() => {
    if (!sessionId) return
    const h = readHistory(sessionId)
    if (current && !h.some((d) => d.date === current.date)) h.unshift(current)
    setDays(h)
  }, [sessionId, current])
  const total = hud?.monthsTotal ?? 48
  const month = hud?.month ?? 0
  return (
    <section role="dialog" aria-label={tr("sim3dTimeline", "Linha do tempo")} data-sim3d="timeline" className={`${PANEL} absolute left-1/2 top-[88px] z-30 flex max-h-[calc(100dvh-180px)] w-[min(94vw,460px)] -translate-x-1/2 flex-col`}>
      <header className="flex items-center gap-2 border-b-2 border-[#0B0B0D] px-3 py-2">
        <CalendarClock className="h-5 w-5" style={{ color: GOLD }} />
        <h2 className="flex-1 text-base font-black">{tr("sim3dTimeline", "Linha do tempo")}</h2>
        <button type="button" onClick={onClose} aria-label={tr("sim3dClose", "Fechar")} className="fl-sharp border-2 border-[#0B0B0D] bg-[#F5F1E8] p-1 text-[#0B0B0D]">
          <X className="h-4 w-4" />
        </button>
      </header>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-2 text-xs">
        <div>
          <div className="flex justify-between text-[10px] font-bold">
            <span>
              {tr("sim3dMonth", "Mês")} {month}/{total}
            </span>
            <span className="opacity-60">{tr("sim3dTimelineNote", "1 ou 2 meses por dia, à meia-noite")}</span>
          </div>
          <div className="fl-sharp relative mt-1 flex h-4 border border-[#0B0B0D] bg-white/10" aria-hidden>
            {Array.from({ length: total }, (_, i) => {
              const m = i + 1
              const lastStep = current && m > current.from_month && m <= current.to_month
              return <div key={m} className="h-full flex-1 border-r border-[#0B0B0D]/40 last:border-r-0" style={{ background: m <= month ? (lastStep ? GOLD : "#2E86C1") : "transparent" }} title={`${m}`} />
            })}
          </div>
          <div className="mt-0.5 flex justify-between text-[9px] opacity-60">
            <span>1</span>
            <span>12</span>
            <span>24</span>
            <span>36</span>
            <span>{total}</span>
          </div>
        </div>
        <div>
          <p className="mb-1 text-[10px] font-extrabold uppercase tracking-[0.18em]" style={{ color: GOLD }}>
            {tr("sim3dTimelineDays", "Noites")}
          </p>
          {days.length === 0 && <p className="opacity-80">{tr("sim3dTimelineEmpty", "Ainda não houve meia-noite nesta temporada para a sua cidade.")}</p>}
          <ol className="space-y-1" data-sim3d="timeline-days">
            {days.map((d) => (
              <li key={d.date}>
                <button type="button" onClick={() => onOpenDay(d)} className="fl-sharp flex w-full items-center gap-2 border border-[#0B0B0D] bg-white/5 px-2 py-1 text-left outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#F2B705]">
                  <span className="w-[72px] shrink-0 font-black tabular-nums">{fmtDay(d.date)}</span>
                  <span className="shrink-0 opacity-80">
                    {tr("sim3dMonth", "Mês")} {d.from_month}→{d.to_month}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-right opacity-70">
                    {[
                      d.voted.length ? `${d.voted.length} ${tr("sim3dTlVotes", "votação(ões)")}` : "",
                      d.alerts.length ? `${d.alerts.length} ${tr("sim3dTlAlerts", "alerta(s)")}` : "",
                      d.completed.length ? `${d.completed.length} ${tr("sim3dTlDone", "entrega(s)")}` : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
