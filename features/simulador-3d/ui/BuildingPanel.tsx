"use client"

// Painel sobreposto do prédio escolhido. Hospital (setor saúde): estado, nível,
// indicadores com a cor da régua, lotação, orçamento e as ações com custo; marcar
// ações e "Simular" chama a PRÉVIA do back (nada é gravado). Os outros prédios
// abrem na fatia de setores e mostram "em breve".

import { useEffect, useMemo, useRef, useState } from "react"
import { AlertTriangle, FilePen, Loader2, Lock, Scale, X } from "lucide-react"
import { getSector, postPreview, postProposal, type ApiError, type FixtureKey } from "../api"
import type { BuildingId, CityAlert, Dilemma, CityBuilding, MetricColor, NewsEdition, PreviewResult, Proposal, SectorView } from "../types"
import { LegislativoBody } from "./LegislativoPanel"
import { SectorBody } from "./SectorBody"
import { MarketBody } from "./MarketPanel"
import { NewsBody, PopulationBody } from "./Newspaper"
import { FiscalBody, ResidenceBody } from "./Ethics"
import { SEV_BG, SEV_FG } from "./AlertMarkers"
import type { CityHandle } from "../scene/city"
import { GameDrawer, rpgCss } from "../rpg/frame"
import { SectorHeader } from "../rpg/SectorHeader"

type Tr = (key: string, fallback: string) => string

const PANEL = "fl-sharp border-2 border-[#0B0B0D] bg-[#111A26]/95 text-[#F5F1E8] shadow-[4px_4px_0_0_#0B0B0D]"
const GOLD = "#F2B705"
export const DOT: Record<MetricColor, string> = {
  green: "#2ECC71",
  yellow: "#F2B705",
  red: "#E74C3C",
  gray: "#7F8C8D",
}
/** Setor de cada prédio no back (A6: os 10 de gestão; A8: praça e imprensa). */
export const SECTOR_OF: Partial<Record<BuildingId, string>> = {
  prefeitura: "administracao",
  hospital: "saude",
  escola: "educacao",
  bairros: "habitacao",
  polo_industrial: "industria",
  centro_comercial: "comercio",
  transporte: "transporte",
  seguranca: "seguranca",
  saneamento: "saneamento",
  rural: "rural",
  praca: "lazer",
  imprensa: "imprensa",
  fiscalizacao: "fiscalizacao",
  residencia: "patrimonio",
}
export const SECTOR_PT: Record<string, string> = {
  administracao: "Administração",
  saude: "Saúde",
  educacao: "Educação",
  habitacao: "Habitação",
  industria: "Indústria",
  comercio: "Comércio",
  transporte: "Transporte",
  seguranca: "Segurança",
  saneamento: "Saneamento",
  rural: "Rural",
  lazer: "População",
  imprensa: "Imprensa",
  fiscalizacao: "Fiscalização",
  patrimonio: "Patrimônio",
  legislativo: "Legislativo",
}
const PREVIEW_MONTHS = 12

export function brl(cents: number | null | undefined) {
  if (cents == null) return "—"
  const v = cents / 100
  const abs = Math.abs(v)
  if (abs >= 1e9) return `R$ ${(v / 1e9).toFixed(1).replace(".", ",")} bi`
  if (abs >= 1e6) return `R$ ${(v / 1e6).toFixed(1).replace(".", ",")} mi`
  if (abs >= 1e3) return `R$ ${(v / 1e3).toFixed(0)} mil`
  return `R$ ${v.toFixed(0)}`
}
export const num = (v: number | null | undefined, d = 1) => (v == null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: d }))

export function statusLabel(tr: Tr, s: string | undefined) {
  switch (s) {
    case "ok":
      return tr("sim3dStOk", "Funcionando bem")
    case "atencao":
      return tr("sim3dStAtencao", "Atenção")
    case "saturado":
      return tr("sim3dStSaturado", "Lotado")
    case "sem_dados":
      return tr("sim3dStSemDados", "Sem dados")
    case "funcional":
      return tr("sim3dStFuncional", "Funcionando")
    case "em_breve":
      return tr("sim3dStEmBreve", "Em breve")
    default:
      return s ?? "—"
  }
}

/** Ganchos do Legislativo (B5): rascunho gerado, folha aberta, pauta recarregada. */
export type LegHooks = {
  onDraft: (p: Proposal) => void
  onOpenDoc: (p: Proposal) => void
  onChanged: () => void
  focusId: string | null
  reloadKey: number
  /** B9: abrir uma edição do jornal. */
  onOpenNews: (e: NewsEdition) => void
  /** B10: abrir a folha de um dilema; ir a outro prédio. */
  onOpenDilemma: (d: Dilemma) => void
  onGo: (id: BuildingId) => void
}

export function BuildingPanel({
  id,
  name,
  building,
  fixture,
  onClose,
  leg,
  initialTab,
  rpg = false,
  city = null,
  tr,
}: {
  id: BuildingId
  name: string
  building: CityBuilding | undefined
  fixture: FixtureKey | null
  onClose: () => void
  leg: LegHooks
  /** B8: abrir direto na aba de empresas (clique no projeto do mapa). */
  initialTab?: "setor" | "empresas"
  /** B9: no modo RPG o mesmo conteúdo abre no painel lateral dourado (foto, nível, abas do jogo) */
  rpg?: boolean
  city?: CityHandle | null
  tr: Tr
}) {
  const isLeg = id === "legislativo"
  const hasMarket = id === "polo_industrial" || id === "centro_comercial"
  const [tab, setTab] = useState<"setor" | "empresas">(initialTab ?? "setor")
  // prédio "em breve" no /me/city nem chama o setor (evita 404 à toa)
  // praça e imprensa (B9), residência e fiscalização (B10) têm corpo próprio; o resto lê o setor
  const special = id === "praca" || id === "imprensa" || id === "residencia" || id === "fiscalizacao"
  const sector = building?.status === "em_breve" || special ? undefined : SECTOR_OF[id]
  const specialOpen = special && building?.status !== "em_breve"
  const [view, setView] = useState<SectorView | null>(null)
  const [err, setErr] = useState<ApiError | null>(null)
  const [loading, setLoading] = useState(false)
  const headRef = useRef<HTMLHeadingElement | null>(null)

  useEffect(() => {
    headRef.current?.focus({ preventScroll: true })
  }, [id])

  useEffect(() => {
    setView(null)
    setErr(null)
    if (!sector) return
    let cancelled = false
    setLoading(true)
    getSector(sector, fixture)
      .then((v) => !cancelled && setView(v))
      .catch((e: ApiError) => !cancelled && setErr(e))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [sector, fixture])

  const status = view?.status ?? building?.status
  const level = view?.level ?? building?.level ?? null
  const alerts = view?.alerts?.length ? view.alerts : (building?.alerts ?? [])

  const kicker = isLeg ? tr("sim3dLegislative", "Legislativo") : SECTOR_OF[id] && (sector || specialOpen) ? tr(`sim3dSector_${SECTOR_OF[id]}`, SECTOR_PT[SECTOR_OF[id]!] ?? SECTOR_OF[id]!) : tr("sim3dBuilding", "Prédio")
  const tabs = hasMarket && (
    <div role="tablist" className={rpg ? "mx-5 mt-4 flex gap-2" : "flex border-b-2 border-[#0B0B0D] text-[11px] font-extrabold"}>
      {(["setor", "empresas"] as const).map((t) => (
        <button
          key={t}
          type="button"
          role="tab"
          aria-selected={tab === t}
          data-sim3d-tab={t}
          data-active={rpg && tab === t ? "1" : undefined}
          onClick={() => setTab(t)}
          className={rpg ? `${rpgCss.tab} flex-1` : `flex-1 px-2 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-[#F2B705] ${tab === t ? "text-[#0B0B0D]" : "hover:bg-white/10"}`}
          style={!rpg && tab === t ? { background: GOLD } : undefined}
        >
          {t === "setor" ? tr("sim3dTabSector", "Setor") : tr("sim3dTabCompanies", "Empresas")}
        </button>
      ))}
    </div>
  )
  const body = (
    <>
      {hasMarket && tab === "empresas" && (
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2 text-xs">
          <MarketBody building={id as "polo_industrial" | "centro_comercial"} fixture={fixture} onChanged={leg.onChanged} tr={tr} />
        </div>
      )}
      <div className={`min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-2 text-xs ${hasMarket && tab === "empresas" ? "hidden" : ""}`}>
        {alerts.length > 0 && <AlertList alerts={alerts} tr={tr} />}

        {isLeg && <LegislativoBody fixture={fixture} focusId={leg.focusId} reloadKey={leg.reloadKey} onOpenDoc={leg.onOpenDoc} onChanged={leg.onChanged} tr={tr} />}
        {specialOpen && id === "praca" && <PopulationBody fixture={fixture} tr={tr} />}
        {specialOpen && id === "imprensa" && <NewsBody fixture={fixture} onOpen={leg.onOpenNews} tr={tr} />}
        {specialOpen && id === "residencia" && <ResidenceBody fixture={fixture} reloadKey={leg.reloadKey} onOpenDilemma={leg.onOpenDilemma} onChanged={leg.onChanged} onGo={leg.onGo} tr={tr} />}
        {specialOpen && id === "fiscalizacao" && <FiscalBody fixture={fixture} reloadKey={leg.reloadKey} onOpenDilemma={leg.onOpenDilemma} tr={tr} />}
        {((!sector && !isLeg && !specialOpen) || err?.code === "setor_em_breve") && <p className="opacity-80">{tr("sim3dSoonAny", "Este prédio abre numa próxima fase do simulador.")}</p>}
        {sector && loading && (
          <p className="flex items-center gap-2 opacity-80">
            <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: GOLD }} /> {tr("sim3dLoadingAny", "Lendo o prédio…")}
          </p>
        )}
        {sector && err && err.code !== "setor_em_breve" && (
          <p className="opacity-90">
            {err.status === 401 || err.status === 404
              ? tr("sim3dNoSessionAny", "Entre na temporada pelo modo lista para ver este prédio na sua cidade.")
              : tr("sim3dSectorErrorAny", "Não deu para ler este prédio agora. Tente de novo em instantes.")}
          </p>
        )}
        {view && view.capacity && view.demand && <HealthBody view={view} fixture={fixture} onDraft={leg.onDraft} tr={tr} />}
        {view && !(view.capacity && view.demand) && !isLeg && <SectorBody view={view} fixture={fixture} onDraft={leg.onDraft} tr={tr} />}
      </div>
    </>
  )

  if (rpg) {
    return (
      <GameDrawer onClose={onClose} label={name}>
        <div role="region" aria-label={name} data-sim3d-panel={id} data-rpg-building={id} className="flex flex-col pb-4">
          <SectorHeader id={id} name={name} level={level} dev={view?.summary?.development ?? null} city={city} tr={tr} kicker={`${kicker} · ${statusLabel(tr, status)}`} />
          {tabs}
          <div className={`${rpgCss.legacy} mt-3`} data-rpg-legacy>
            {body}
          </div>
        </div>
      </GameDrawer>
    )
  }

  return (
    <section
      role="region"
      aria-label={name}
      data-sim3d-panel={id}
      className={`${PANEL} absolute inset-x-2 bottom-20 z-20 flex max-h-[55dvh] flex-col md:inset-x-auto md:bottom-3 md:right-3 md:top-[92px] md:max-h-none md:w-[380px]`}
    >
      <header className="flex items-start gap-2 border-b-2 border-[#0B0B0D] px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em]" style={{ color: GOLD }}>
            {kicker}
          </p>
          <h2 ref={headRef} tabIndex={-1} className="truncate text-base font-black leading-tight outline-none">
            {name}
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
            <span className="fl-sharp border border-[#0B0B0D] bg-white/10 px-1.5">{statusLabel(tr, status)}</span>
            {level != null && (
              <span className="fl-sharp border border-[#0B0B0D] px-1.5 text-[#0B0B0D]" style={{ background: GOLD }}>
                {tr("sim3dLevel", "Nível")} {level}/5
              </span>
            )}
            {view && (
              <span className="opacity-60">
                {tr("sim3dMonth", "Mês")} {view.month} · {view.model_version}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={tr("sim3dClose", "Fechar")}
          data-sim3d-close
          className="fl-sharp border-2 border-[#0B0B0D] bg-[#F5F1E8] p-1 text-[#0B0B0D] outline-none focus-visible:ring-2 focus-visible:ring-[#F2B705]"
        >
          <X className="h-4 w-4" />
        </button>
      </header>

      {tabs}
      {body}
    </section>
  )
}

export function AlertList({ alerts, tr }: { alerts: CityAlert[]; tr: Tr }) {
  return (
    <ul className="space-y-1" aria-label={tr("sim3dAlerts", "Alertas")}>
      {alerts.map((a) => (
        <li key={a.id} className="fl-sharp flex gap-2 border-2 border-[#0B0B0D] px-2 py-1" style={{ background: SEV_BG[a.severity], color: SEV_FG[a.severity] }}>
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <div className="min-w-0">
            <p className="font-black">{a.title}</p>
            <p className="opacity-90">{a.cause}</p>
            {(a.deadline_month != null || a.since_month != null) && (
              <p className="font-bold">
                {a.since_month != null && `${tr("sim3dSince", "Aberto desde o mês")} ${a.since_month}`}
                {a.since_month != null && a.deadline_month != null && " · "}
                {a.deadline_month != null && `${tr("sim3dDeadline", "Prazo: mês")} ${a.deadline_month}`}
              </p>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-[10px] font-extrabold uppercase tracking-[0.18em]" style={{ color: GOLD }}>
        {title}
      </p>
      {children}
    </div>
  )
}

function HealthBody({ view, fixture, onDraft, tr }: { view: SectorView; fixture: FixtureKey | null; onDraft: (p: Proposal) => void; tr: Tr }) {
  const demand = view.demand!
  const capacity = view.capacity!
  const occ = demand.occupancy
  const labelOf = useMemo(() => new Map(view.metrics.map((m) => [m.key, m.label])), [view.metrics])
  return (
    <>
      <Section title={tr("sim3dIndicators", "Indicadores")}>
        <ul className="space-y-1">
          {view.metrics.map((m) => (
            <li key={m.key} className="flex items-center gap-2">
              <span className="fl-sharp h-2.5 w-2.5 shrink-0 border border-[#0B0B0D]" style={{ background: DOT[m.color] }} aria-hidden />
              <span className="min-w-0 flex-1 truncate" title={[m.source, m.period].filter(Boolean).join(" · ")}>
                {m.label}
              </span>
              <span className="font-black tabular-nums">
                {num(m.value)} <span className="font-bold opacity-60">{m.unit}</span>
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={tr("sim3dBeds", "Leitos e lotação")}>
        <div className="grid grid-cols-3 gap-2">
          <Fact label={tr("sim3dBedsCount", "Leitos")} value={num(capacity.beds, 0)} />
          <Fact label={tr("sim3dBedsNeeded", "Necessários")} value={num(demand.beds_needed, 0)} />
          <Fact label={tr("sim3dAps", "Atenção básica")} value={capacity.aps_coverage_pct == null ? "—" : `${num(capacity.aps_coverage_pct)}%`} />
        </div>
        {occ != null && (
          <div className="mt-2">
            <div className="flex justify-between text-[10px] font-bold">
              <span>
                {tr("sim3dOccupancy", "Ocupação")} {Math.round(occ * 100)}%
              </span>
              <span className="opacity-60">
                {tr("sim3dTarget", "meta")} {Math.round(demand.target_occupancy * 100)}%
              </span>
            </div>
            <div className="fl-sharp relative mt-0.5 h-2.5 border border-[#0B0B0D] bg-white/10">
              <div
                className="h-full"
                style={{
                  width: `${Math.min(100, (occ / 1.5) * 100)}%`,
                  background: occ > 1 ? DOT.red : occ > demand.target_occupancy ? DOT.yellow : DOT.green,
                }}
              />
              <div className="absolute inset-y-0 w-0.5 bg-[#F5F1E8]" style={{ left: `${(demand.target_occupancy / 1.5) * 100}%` }} aria-hidden />
            </div>
            {demand.origin === "estimado" && <p className="mt-0.5 text-[10px] opacity-60">{tr("sim3dEstimated", "Demanda estimada (sem retrato do SIH para esta temporada)")}</p>}
          </div>
        )}
      </Section>

      <Section title={tr("sim3dBudget", "Orçamento da saúde")}>
        <div className="grid grid-cols-3 gap-2">
          <Fact label={tr("sim3dShare", "Da receita")} value={`${num(view.budget.share_pct)}%`} />
          <Fact label={tr("sim3dFloor", "Piso")} value={`${num(view.budget.floor_pct)}%`} />
          <Fact label={tr("sim3dPerMonth", "Por mês")} value={brl(view.budget.monthly_cents)} />
        </div>
      </Section>

      <Section title={tr("sim3dActions", "Ações do hospital")}>
        {view.actions_available ? (
          <ActionsPreview view={view} fixture={fixture} labelOf={labelOf} onDraft={onDraft} tr={tr} />
        ) : (
          <p className="opacity-80">{tr("sim3dActionsSoon", "As ações do hospital começam na temporada de janeiro. Nesta temporada, a saúde se mexe pelo orçamento, no modo lista.")}</p>
        )}
      </Section>
    </>
  )
}

export function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="fl-sharp min-w-0 border border-[#0B0B0D] bg-white/5 px-1.5 py-1">
      <p className="truncate text-[9px] font-bold uppercase tracking-wider opacity-70">{label}</p>
      <p className="truncate font-black tabular-nums">{value}</p>
    </div>
  )
}

export function ActionsPreview({ view, fixture, labelOf, onDraft, tr }: { view: SectorView; fixture: FixtureKey | null; labelOf: Map<string, string>; onDraft: (p: Proposal) => void; tr: Tr }) {
  const initial = useMemo(() => view.actions.filter((a) => a.active).map((a) => a.key), [view.actions])
  const [picked, setPicked] = useState<string[]>(initial)
  const [res, setRes] = useState<PreviewResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  useEffect(() => () => abortRef.current?.abort(), [])

  const changed = picked.length !== initial.length || picked.some((k) => !initial.includes(k))
  const [drafting, setDrafting] = useState(false)
  const [draftErr, setDraftErr] = useState<string | null>(null)
  // a proposta liga (`actions`) e desliga (`actions_off`): só a diferença
  const on = picked.filter((k) => !initial.includes(k))
  const off = initial.filter((k) => !picked.includes(k))
  const needsLaw = [...on, ...off].some((k) => view.actions.find((a) => a.key === k)?.requires_law)
  const draft = async () => {
    setDrafting(true)
    setDraftErr(null)
    try {
      const p = await postProposal(
        {
          kind: needsLaw ? "pl" : "ato",
          sector: view.sector,
          changes: {
            ...(on.length ? { actions: on } : {}),
            ...(off.length ? { actions_off: off } : {}),
          },
          client_key: `${view.sector}:${view.month}:${[...on].sort().join(",")}|${[...off].sort().join(",")}`,
        },
        fixture,
      )
      onDraft(p)
    } catch (e) {
      const ae = e as ApiError
      setDraftErr(
        ae.code === "legislativo_indisponivel_no_modelo"
          ? tr("sim3dLegSoon", "A Câmara começa a votar na temporada de janeiro. Nesta temporada, as decisões são tomadas direto no modo lista.")
          : ae.code === "fora_da_competencia"
            ? tr("sim3dOutOfScopeErr", "Uma das ações marcadas não é da competência do seu cargo. Desmarque as travadas e tente de novo.")
            : ae.message || tr("sim3dErrAction", "Não deu certo agora. Tente de novo."),
      )
    } finally {
      setDrafting(false)
    }
  }
  const toggle = (k: string) => {
    setRes(null)
    setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]))
  }
  const simulate = async () => {
    abortRef.current?.abort()
    const ac = new AbortController()
    abortRef.current = ac
    setBusy(true)
    setFailed(false)
    try {
      // `actions` substitui a lista inteira: vai o conjunto marcado
      const r = await postPreview({ actions: picked }, PREVIEW_MONTHS, fixture, ac.signal)
      if (!ac.signal.aborted) setRes(r)
    } catch {
      if (!ac.signal.aborted) setFailed(true)
    } finally {
      if (!ac.signal.aborted) setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      <ul className="space-y-1">
        {view.actions.map((a) => {
          const on = picked.includes(a.key)
          // A11: fora da esfera do cargo = travada (desligar sempre pode)
          const locked = a.competence?.allowed === false && !on
          return (
            <li key={a.key}>
              <label
                className={`fl-sharp flex gap-2 border-2 px-2 py-1 ${locked ? "cursor-not-allowed border-[#0B0B0D] bg-black/30 opacity-70" : on ? "cursor-pointer border-[#F2B705] bg-[#F2B705]/10" : "cursor-pointer border-[#0B0B0D] bg-white/5"}`}
                data-sim3d-action={a.key}
                data-sim3d-locked={locked ? "1" : undefined}
              >
                <input type="checkbox" checked={on} disabled={locked} onChange={() => toggle(a.key)} className="mt-0.5 accent-[#F2B705]" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1 font-black">
                    {a.label}
                    {a.requires_law && <Scale className="h-3 w-3 shrink-0" style={{ color: GOLD }} aria-label={tr("sim3dNeedsLaw", "Precisa de lei")} />}
                  </span>
                  <span className="block opacity-70">
                    {brl(a.cost_initial_cents)} {tr("sim3dUpfront", "de entrada")} · {brl(a.cost_recurring_cents)}/{tr("sim3dMonthShort", "mês")} · {tr("sim3dEffectIn", "efeito em")} {a.lag_months}{" "}
                    {tr("sim3dMonthsShort", "meses")}
                  </span>
                  {locked && (
                    <span className="flex items-center gap-1 font-bold text-[#F5B7B1]">
                      <Lock className="h-3 w-3 shrink-0" />
                      {a.competence?.reason ?? tr("sim3dOutOfScope", "Fora da competência do seu cargo.")}
                    </span>
                  )}
                  {a.active && a.since_month != null && (
                    <span className="block font-bold" style={{ color: GOLD }}>
                      {tr("sim3dActiveSince", "Ligada desde o mês")} {a.since_month}
                    </span>
                  )}
                </span>
              </label>
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        onClick={simulate}
        disabled={busy}
        data-sim3d-simulate
        className="fl-sharp flex w-full items-center justify-center gap-1.5 border-2 border-[#0B0B0D] px-3 py-1.5 text-sm font-extrabold text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D] disabled:opacity-60"
        style={{ background: GOLD }}
      >
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        {tr("sim3dSimulate", "Simular 12 meses")}
      </button>
      {changed && (
        <button
          type="button"
          onClick={draft}
          disabled={drafting}
          data-sim3d="draft"
          className="fl-sharp flex w-full items-center justify-center gap-1.5 border-2 border-[#0B0B0D] bg-[#F5F1E8] px-3 py-1.5 text-sm font-extrabold text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D] disabled:opacity-60"
        >
          {drafting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FilePen className="h-4 w-4" />}
          {needsLaw ? tr("sim3dDraftPl", "Escrever projeto de lei") : tr("sim3dDraftAct", "Assinar portaria")}
        </button>
      )}
      {draftErr && <p className="font-bold text-[#E74C3C]">{draftErr}</p>}
      <p className="text-[10px] opacity-60">
        {changed
          ? tr("sim3dPreviewNote", "Prévia: nada é gravado. Ligar a ação de verdade passa pela Câmara (ações com balança precisam de lei).")
          : tr("sim3dPreviewSame", "Sem mudança: a prévia mostra o caminho atual.")}
      </p>
      {failed && <p className="font-bold text-[#E74C3C]">{tr("sim3dPreviewError", "A prévia falhou. Tente de novo.")}</p>}
      {res && <PreviewBox res={res} labelOf={labelOf} tr={tr} />}
    </div>
  )
}

function PreviewBox({ res, labelOf, tr }: { res: PreviewResult; labelOf: Map<string, string>; tr: Tr }) {
  // só os indicadores deste prédio (os rótulos vêm do painel)
  const health = res.deltas.filter((d) => labelOf.has(d.key) && d.delta != null)
  const up = res.score.delta >= 0
  return (
    <div data-sim3d-preview className="fl-sharp space-y-1.5 border-2 border-[#F2B705] bg-black/30 p-2">
      <p className="font-black">{tr("sim3dPreviewTitle", "Em 12 meses (mês {a} → {b})").replace("{a}", String(res.month_from)).replace("{b}", String(res.month_to))}</p>
      <div className="grid grid-cols-2 gap-2">
        <Fact label={tr("sim3dScore", "Nota")} value={`${num(res.score.scenario)} (${up ? "+" : ""}${num(res.score.delta)})`} />
        <Fact label={tr("sim3dTreasury", "Caixa")} value={res.treasury_after_cents == null ? "—" : `${brl(res.treasury_after_cents)}`} />
      </div>
      {res.treasury_after_cents != null && res.treasury_baseline_cents != null && (
        <p className="text-[10px] opacity-70">
          {tr("sim3dVsBaseline", "Sem mudança seria")} {brl(res.treasury_baseline_cents)}
        </p>
      )}
      <ul className="space-y-0.5">
        {health.map((d) => (
          <li key={d.key} className="flex justify-between gap-2">
            <span className="min-w-0 truncate opacity-80">{labelOf.get(d.key) ?? d.key}</span>
            <span className="font-black tabular-nums">
              {d.delta! > 0 ? "+" : ""}
              {num(d.delta, 2)} {d.unit}
            </span>
          </li>
        ))}
      </ul>
      {res.violations.length > 0 && (
        <ul className="space-y-0.5">
          {res.violations.map((v) => (
            <li key={v.code} className="font-bold" style={{ color: v.severity === "aviso" ? GOLD : "#E74C3C" }}>
              {v.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
