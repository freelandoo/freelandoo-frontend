"use client"

// Panorama regional (B12, contrato A11). Tudo rotulado SIMULAÇÃO:
//  - RegionChip: cargo e ente no HUD (abre o painel).
//  - RegionPanel: abas Panorama (números oficiais do ente; cinza = sem dado,
//    "laboratório" = não pontua), Estados (mapa simbólico das 27 UFs; trocar a
//    UF é só da Presidência e muda os DADOS, nunca a cena nem dá poder sobre o
//    ente) e Competências (o que cada cargo decide, casa, ato e tributo).

import { useEffect, useRef, useState } from "react"
import { Building2, FlaskConical, Globe2, Landmark, Loader2, Lock, X } from "lucide-react"
import { getRegion, type ApiError, type FixtureKey } from "../api"
import type { CareerRole, CitySession, RegionMetric, RegionUf, RegionView, SimCoverage } from "../types"
import { Fact, Section, brl, num } from "./BuildingPanel"
import { roleLabel } from "./CareerCard"

type Tr = (key: string, fallback: string) => string

const PANEL = "fl-sharp border-2 border-[#0B0B0D] bg-[#111A26]/95 text-[#F5F1E8] shadow-[4px_4px_0_0_#0B0B0D]"
const GOLD = "#F2B705"
const COLOR: Record<string, string> = { green: "#2ECC71", yellow: GOLD, red: "#E74C3C", gray: "#7F8C8D" }

/** Rótulo do cargo com o ente (governador/presidente) ou a cidade. */
export function officeLine(session: CitySession | null | undefined): string | null {
  if (!session) return null
  const role = session.role ?? "prefeito"
  if (role === "prefeito") return `${session.municipio.nome} · ${session.municipio.uf}`
  return session.ente?.label ?? session.office?.ente?.label ?? null
}

/** Nome da casa legislativa sem o "(simulação)" (o selo já está na tela). */
export const casaName = (casa: string | null | undefined) => (casa ? casa.replace(/\s*\(simula[çc][ãa]o\)\s*$/i, "") : null)

export function metricValue(m: Pick<RegionMetric, "value" | "unit">): string {
  if (m.value == null) return "—"
  switch (m.unit) {
    case "brl":
    case "brl_pc":
      return brl(Math.round(m.value * 100))
    case "pct":
      return `${num(m.value)}%`
    case "people":
      return m.value >= 1e6 ? `${num(m.value / 1e6)} mi` : num(m.value, 0)
    default:
      return num(m.value)
  }
}

// Rótulos de reserva para as métricas que o catálogo ainda não nomeia (o back manda a chave).
const METRIC_PT: Record<string, string> = {
  "seg.gasto": "Gasto em segurança",
  "san.gasto": "Gasto em saneamento",
  "ass.gasto": "Gasto em assistência social",
}

function metricLabel(tr: Tr, m: RegionMetric) {
  const pt = METRIC_PT[m.key]
  if (!pt && m.label !== m.key) return m.label
  return tr(`sim3dRegionM_${m.key.replace(/\./g, "_")}`, pt ?? m.key)
}

export function RegionChip({ session, onOpen, tr }: { session: CitySession | null; onOpen: () => void; tr: Tr }) {
  const role = session?.role ?? "prefeito"
  const lab = !!session?.coverage?.lab
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`${PANEL} pointer-events-auto flex items-center gap-1.5 px-2.5 py-2 text-[11px] font-extrabold outline-none hover:bg-[#1A2636] focus-visible:ring-2 focus-visible:ring-[#F2B705]`}
      aria-label={tr("sim3dRegionOpen", "Abrir o panorama regional")}
      data-sim3d="region-chip"
    >
      {role === "presidente" ? <Globe2 className="h-3.5 w-3.5" style={{ color: GOLD }} /> : <Landmark className="h-3.5 w-3.5" style={{ color: GOLD }} />}
      <span>{tr("sim3dRegionChip", "Panorama")}</span>
      {lab && (
        <span className="fl-sharp flex items-center gap-0.5 border border-[#0B0B0D] bg-[#7F8C8D] px-1 text-[9px] font-black uppercase text-[#0B0B0D]" title={session?.coverage?.note}>
          <FlaskConical className="h-2.5 w-2.5" /> {tr("sim3dLab", "Laboratório")}
        </span>
      )}
    </button>
  )
}

// Mapa simbólico (grade): posição só para a pessoa se achar; nada é geográfico.
const TILES: Record<string, [number, number]> = {
  RR: [2, 0], AP: [4, 0],
  AM: [1, 1], PA: [3, 1], MA: [4, 1], CE: [5, 1], RN: [6, 1],
  AC: [0, 2], RO: [1, 2], MT: [2, 2], TO: [3, 2], PI: [4, 2], PE: [5, 2], PB: [6, 2],
  MS: [2, 3], GO: [3, 3], DF: [4, 3], BA: [5, 3], SE: [6, 3], AL: [7, 3],
  PR: [2, 4], SP: [3, 4], MG: [4, 4], ES: [5, 4],
  SC: [2, 5], RJ: [4, 5],
  RS: [2, 6],
}

const STATUS_BG: Record<RegionUf["status"], string> = { ok: "#2F6B4F", sem_dados: "#5B6670", nao_carregado: "#1E2A38" }

type Tab = "panorama" | "estados" | "competencias"

export function RegionPanel({ fixture, session, onClose, tr }: { fixture: FixtureKey | null; session: CitySession | null; onClose: () => void; tr: Tr }) {
  const [view, setView] = useState<RegionView | null>(null)
  const [err, setErr] = useState<ApiError | null>(null)
  const [uf, setUf] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<Tab>("panorama")
  const closeRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => closeRef.current?.focus(), [])
  useEffect(() => {
    const ac = new AbortController()
    setLoading(true)
    setErr(null)
    getRegion(uf, fixture, ac.signal)
      .then((v) => !ac.signal.aborted && setView(v))
      .catch((e: ApiError) => !ac.signal.aborted && setErr(e))
      .finally(() => !ac.signal.aborted && setLoading(false))
    return () => ac.abort()
  }, [uf, fixture])

  const pick = (sig: string) => {
    setUf(sig)
    setTab("panorama")
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: "panorama", label: tr("sim3dRegionTabPanorama", "Panorama") },
    { key: "estados", label: tr("sim3dRegionTabStates", "Estados") },
    { key: "competencias", label: tr("sim3dRegionTabCompetences", "Competências") },
  ]

  return (
    <div className="absolute inset-0 z-30 flex items-stretch justify-center bg-[#0B0B0D]/45 p-2 pb-20 md:items-center md:p-6" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section role="dialog" aria-modal="true" aria-labelledby="sim3d-region-title" className={`${PANEL} flex max-h-full w-full max-w-2xl flex-col overflow-hidden`} data-sim3d="region">
        <header className="flex items-center gap-2 border-b-2 border-[#0B0B0D] px-3 py-2">
          <Landmark className="h-4 w-4" style={{ color: GOLD }} />
          <h2 id="sim3d-region-title" className="text-sm font-black uppercase tracking-[0.14em]">
            {tr("sim3dRegionTitle", "Panorama regional")}
          </h2>
          {loading && view && <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: GOLD }} aria-label={tr("sim3dRegionLoading", "Lendo o panorama…")} />}
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={tr("sim3dClose", "Fechar")}
            className="fl-sharp ml-auto border border-[#0B0B0D] p-1 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#F2B705]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {view && (
          <p className="border-b-2 border-[#0B0B0D] px-3 py-1 text-[10px] font-bold text-[#F5B7B1]" data-sim3d="selo">
            {/^simula/i.test(view.disclaimer) ? view.disclaimer.replace(/^simula[çc][ãa]o\.?\s*/i, `${view.selo} · `) : `${view.selo} · ${view.disclaimer}`}
          </p>
        )}

        {view && (
          <div className="flex gap-1 border-b-2 border-[#0B0B0D] px-3 py-1.5" role="tablist" aria-label={tr("sim3dRegionTitle", "Panorama regional")}>
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                data-sim3d={`region-tab-${t.key}`}
                className={`fl-sharp min-w-0 flex-1 truncate border-2 border-[#0B0B0D] px-1.5 py-1 text-[11px] font-extrabold ${tab === t.key ? "text-[#0B0B0D]" : "hover:bg-white/10"}`}
                style={tab === t.key ? { background: GOLD } : undefined}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-2 text-xs">
          {!view && !err && (
            <p className="flex items-center gap-2 opacity-80">
              <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: GOLD }} /> {tr("sim3dRegionLoading", "Lendo o panorama…")}
            </p>
          )}
          {err && (
            <p className="fl-sharp border border-[#E74C3C] px-2 py-1 font-bold" role="alert">
              {err.status === 401
                ? tr("sim3dRegionLogin", "Entre na sua conta para ver o panorama.")
                : err.status === 400
                  ? tr("sim3dRegionBadUf", "Essa UF não existe. Escolha outra no mapa.")
                  : tr("sim3dRegionError", "Não deu para ler o panorama agora. Tente de novo em instantes.")}
            </p>
          )}
          {view && tab === "panorama" && <PanoramaTab view={view} coverage={view.coverage ?? session?.coverage ?? null} onBack={uf ? () => setUf(null) : null} tr={tr} />}
          {view && tab === "estados" && <StatesTab view={view} busy={loading} onPick={pick} tr={tr} />}
          {view && tab === "competencias" && <CompetencesTab view={view} tr={tr} />}
        </div>
      </section>
    </div>
  )
}

function roleName(tr: Tr, role: CareerRole, _fallback?: string) {
  return roleLabel(tr, role)
}

function PanoramaTab({ view, coverage, onBack, tr }: { view: RegionView; coverage: SimCoverage | null; onBack: (() => void) | null; tr: Tr }) {
  const sel = view.selected
  const o = view.office
  return (
    <>
      <Section title={tr("sim3dRegionOffice", "Seu cargo")}>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" data-sim3d="region-office">
          <Fact label={tr("sim3dRegionRole", "Cargo")} value={roleName(tr, view.role, view.role_label)} />
          <Fact label={tr("sim3dRegionEnte", "Ente")} value={view.own_ente?.label ?? "—"} />
          <Fact label={tr("sim3dRegionCasa", "Casa legislativa")} value={casaName(o.casa) ?? "—"} />
          <Fact label={tr("sim3dRegionTax", "Tributo")} value={o.tributo} />
        </div>
      </Section>

      <Section title={tr("sim3dRegionShowing", "Mostrando")}>
        <div className="flex flex-wrap items-center gap-2" data-sim3d="region-selected">
          <p className="text-base font-black">{sel.ente.label}</p>
          {sel.governs ? (
            <span className="fl-sharp border border-[#0B0B0D] px-1.5 text-[10px] font-black uppercase text-[#0B0B0D]" style={{ background: GOLD }}>
              {tr("sim3dRegionYours", "Você governa")}
            </span>
          ) : (
            <span className="fl-sharp flex items-center gap-1 border border-[#F5F1E8]/40 px-1.5 text-[10px] font-black uppercase" data-sim3d="region-readonly">
              <Lock className="h-2.5 w-2.5" /> {tr("sim3dRegionReadOnly", "Só leitura")}
            </span>
          )}
          {onBack && (
            <button type="button" onClick={onBack} className="fl-sharp border border-[#0B0B0D] px-1.5 py-0.5 text-[10px] font-bold hover:bg-white/10">
              {tr("sim3dRegionBackOwn", "Voltar ao meu ente")}
            </button>
          )}
        </div>
        {!sel.governs && (
          <p className="mt-1 opacity-70">{tr("sim3dRegionNoPower", "Ver outro ente muda só os dados do painel: a cidade 3D continua a sua e você não decide nada por ele.")}</p>
        )}
        {sel.year != null && (
          <p className="mt-1 opacity-60">
            {tr("sim3dRegionYear", "Dados de")} {sel.year}
          </p>
        )}
      </Section>

      {sel.status === "indisponivel" ? (
        <p className="fl-sharp border border-[#E74C3C] px-2 py-1 font-bold" role="alert">
          {tr("sim3dRegionDown", "O SICONFI não respondeu agora. Os dados deste ente aparecem quando a busca der certo (nova tentativa em 1 hora).")}
        </p>
      ) : sel.status === "sem_dados" ? (
        <p className="fl-sharp border border-[#7F8C8D] px-2 py-1 font-bold">
          {tr("sim3dRegionNoData", "Este ente ainda não tem dados publicados no SICONFI. Fica cinza, sem nota.")}
        </p>
      ) : null}

      <Section title={tr("sim3dRegionNumbers", "Números oficiais")}>
        <ul className="grid gap-1 sm:grid-cols-2" data-sim3d="region-metrics">
          {sel.metrics.map((m) => (
            <li key={m.key} className="fl-sharp flex items-start gap-2 border border-[#0B0B0D] bg-white/5 px-1.5 py-1" data-sim3d-metric={m.origin ?? "cinza"}>
              <span className="mt-1 h-2 w-2 shrink-0 border border-[#0B0B0D]" style={{ background: COLOR[m.color] ?? COLOR.gray }} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[10px] font-bold opacity-80">{metricLabel(tr, m)}</span>
                <span className="block font-black tabular-nums">{metricValue(m)}</span>
                <span className="block truncate text-[9px] opacity-60">
                  {m.origin ? `${m.source ?? ""}${m.period != null ? ` · ${m.period}` : ""}` : tr("sim3dRegionGray", "Sem dado oficial: cinza, não pontua")}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </Section>

      {coverage && (
        <Section title={tr("sim3dRegionCoverage", "Oficial × laboratório")}>
          <div className="fl-sharp space-y-1 border border-[#7F8C8D] bg-white/5 p-2" data-sim3d="region-coverage">
            <p className="flex items-center gap-1 font-black">
              <FlaskConical className="h-3 w-3" style={{ color: GOLD }} />
              {tr("sim3dRegionCovCount", "{a} da nota com dado oficial · {b} em laboratório (cinza)")
                .replace("{a}", String(coverage.official.length))
                .replace("{b}", String(coverage.missing.length))}
            </p>
            <p className="opacity-80">{coverage.note}</p>
            {coverage.estimated_envelopes.length > 0 && (
              <p className="opacity-70">
                {tr("sim3dRegionEstimated", "Orçamentos estimados")}: {coverage.estimated_envelopes.join(", ")}
              </p>
            )}
          </div>
        </Section>
      )}

      <p className="opacity-60">{view.mutations.note}</p>
    </>
  )
}

function StatesTab({ view, busy, onPick, tr }: { view: RegionView; busy: boolean; onPick: (uf: string) => void; tr: Tr }) {
  const enabled = view.selector.enabled
  const current = view.selected.ente.uf
  const ufs = view.selector.ufs
  return (
    <>
      <p className="fl-sharp border border-[#0B0B0D] bg-white/5 px-2 py-1 font-bold" data-sim3d="region-selector-note">
        {enabled ? <Globe2 className="mr-1 inline h-3 w-3" style={{ color: GOLD }} /> : <Lock className="mr-1 inline h-3 w-3" />}
        {view.selector.note}
      </p>
      {enabled && (
        <button
          type="button"
          onClick={() => onPick("BR")}
          disabled={busy}
          aria-pressed={current === "BR"}
          data-sim3d="region-uf-BR"
          className={`fl-sharp border-2 border-[#0B0B0D] px-2 py-1 text-[11px] font-extrabold shadow-[3px_3px_0_0_#0B0B0D] disabled:opacity-60 ${current === "BR" ? "text-[#0B0B0D]" : "bg-[#F5F1E8] text-[#0B0B0D]"}`}
          style={current === "BR" ? { background: GOLD } : undefined}
        >
          {tr("sim3dRegionUniao", "União (Brasil)")}
        </button>
      )}
      <div className="mx-auto grid w-full max-w-[360px] gap-1" style={{ gridTemplateColumns: "repeat(8, minmax(0, 1fr))", gridTemplateRows: "repeat(7, auto)" }} data-sim3d="region-map" role="group" aria-label={tr("sim3dRegionMap", "Mapa simbólico das 27 UFs")}>
        {ufs.map((u) => {
          const [c, r] = TILES[u.uf] ?? [0, 0]
          const on = u.uf === current
          return (
            <button
              key={u.uf}
              type="button"
              onClick={() => enabled && onPick(u.uf)}
              disabled={!enabled || busy}
              aria-pressed={on}
              aria-label={`${u.nome}: ${statusText(tr, u.status)}`}
              title={`${u.nome} · ${statusText(tr, u.status)}`}
              data-sim3d={`region-uf-${u.uf}`}
              className={`fl-sharp aspect-square min-w-0 border-2 text-[10px] font-black outline-none focus-visible:ring-2 focus-visible:ring-[#F2B705] sm:text-[11px] ${on ? "border-[#F2B705] text-[#0B0B0D]" : "border-[#0B0B0D]"} ${enabled ? "cursor-pointer hover:brightness-125" : "cursor-default"}`}
              style={{ gridColumn: c + 1, gridRow: r + 1, background: on ? GOLD : STATUS_BG[u.status] }}
            >
              {u.uf}
            </button>
          )
        })}
      </div>
      <ul className="flex flex-wrap gap-2 text-[10px]">
        {(["ok", "sem_dados", "nao_carregado"] as const).map((s) => (
          <li key={s} className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 border border-[#0B0B0D]" style={{ background: STATUS_BG[s] }} /> {statusText(tr, s)}
          </li>
        ))}
      </ul>
      <Section title={tr("sim3dRegionTable", "As 27 UFs")}>
        <div className="overflow-x-auto">
          <table className="w-full text-left tabular-nums" data-sim3d="region-table">
            <thead className="text-[9px] uppercase tracking-wider opacity-70">
              <tr>
                <th className="py-0.5 pr-2">{tr("sim3dRegionColUf", "UF")}</th>
                <th className="py-0.5 pr-2">{tr("sim3dRegionColPop", "População")}</th>
                <th className="py-0.5 pr-2">{tr("sim3dRegionColRevenue", "Receita")}</th>
                <th className="py-0.5 pr-2">{tr("sim3dRegionColResult", "Resultado")}</th>
                <th className="py-0.5">{tr("sim3dRegionColPayroll", "Pessoal ÷ RCL")}</th>
              </tr>
            </thead>
            <tbody>
              {ufs.map((u) => (
                <tr key={u.uf} className={`border-t border-white/10 ${u.origin ? "" : "text-[#9AA5B1]"}`}>
                  <td className="py-0.5 pr-2 font-black">{u.uf}</td>
                  <td className="py-0.5 pr-2">{metricValue({ value: u.populacao, unit: "people" })}</td>
                  <td className="py-0.5 pr-2">{metricValue({ value: u.receita_total?.value ?? null, unit: "brl" })}</td>
                  <td className="py-0.5 pr-2">{metricValue({ value: u.resultado?.value ?? null, unit: "pct" })}</td>
                  <td className="py-0.5">{metricValue({ value: u.pessoal_rcl?.value ?? null, unit: "pct" })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  )
}

function statusText(tr: Tr, s: RegionUf["status"]) {
  return s === "ok" ? tr("sim3dRegionStOk", "Com dados") : s === "sem_dados" ? tr("sim3dRegionStNone", "Sem dados") : tr("sim3dRegionStLater", "Ainda não buscado")
}

function CompetencesTab({ view, tr }: { view: RegionView; tr: Tr }) {
  return (
    <>
      <Section title={tr("sim3dRegionLimits", "O que não é botão")}>
        <ul className="list-disc space-y-0.5 pl-4">
          {view.office.restricoes.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </Section>
      <div className="grid gap-2 md:grid-cols-3" data-sim3d="region-competences">
        {view.competences.map((c) => {
          const mine = c.role === view.role
          return (
            <div key={c.role} className={`fl-sharp space-y-1 border-2 p-2 ${mine ? "border-[#F2B705] bg-[#F2B705]/10" : "border-[#0B0B0D] bg-white/5"}`} data-sim3d={`region-comp-${c.role}`}>
              <p className="flex items-center gap-1 font-black">
                <Building2 className="h-3 w-3" style={{ color: GOLD }} /> {roleName(tr, c.role, c.label)}
                {mine && <span className="ml-auto text-[9px] font-black uppercase" style={{ color: GOLD }}>{tr("sim3dRegionYou", "Você")}</span>}
              </p>
              <p className="opacity-80">
                {tr("sim3dRegionCasa", "Casa legislativa")}: {casaName(c.casa)}
              </p>
              <p className="opacity-80">
                {tr("sim3dRegionAct", "Ato")}: {c.ato}
              </p>
              <p className="opacity-80">
                {tr("sim3dRegionTax", "Tributo")}: {c.tributo}
              </p>
              <p className="opacity-80">
                {tr("sim3dRegionMarket", "Mercado de empresas")}: {c.market ? tr("sim3dYes", "sim") : tr("sim3dNo", "não")}
              </p>
              {c.forbidden_actions.length > 0 && (
                <details>
                  <summary className="cursor-pointer font-bold">
                    {tr("sim3dRegionForbidden", "Fora da esfera")} ({c.forbidden_actions.length + c.forbidden_programs.length})
                  </summary>
                  <ul className="mt-0.5 list-disc pl-4 opacity-80">
                    {[...c.forbidden_actions, ...c.forbidden_programs].map((a) => (
                      <li key={a.key}>{a.label}</li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}
