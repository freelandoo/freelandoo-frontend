"use client"

// Mercado de empresas (B8, contrato A7) no polo industrial e no centro comercial:
// os projetos ganhos (fase e progresso), a vitrine de projetos fictícios do prédio
// (janela, critérios, compatibilidade da cidade sem pacote) e a candidatura com
// a resposta da empresa na hora. A oferta dos outros nunca aparece.

import { useCallback, useEffect, useRef, useState } from "react"
import type { CityHandle } from "../scene/city"
import { Building2, ChevronDown, ChevronRight, Loader2, Mail, Send } from "lucide-react"
import { getMarket, postBid, withdrawBid, type ApiError, type FixtureKey } from "../api"
import type { MarketBid, MarketOffer, MarketProject, MarketProjectWon, MarketView } from "../types"
import { DOT, Fact, Section, brl } from "./BuildingPanel"

type Tr = (key: string, fallback: string) => string
const GOLD = "#F2B705"

const fmtDay = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" })

export function phaseLabel(tr: Tr, p: MarketProjectWon["phase"]) {
  const m: Record<MarketProjectWon["phase"], [string, string]> = {
    contratado: ["sim3dPhContratado", "Contratado"],
    licenciamento: ["sim3dPhLicenciamento", "Licenciamento"],
    obra: ["sim3dPhObra", "Em obra"],
    rampa: ["sim3dPhRampa", "Começando a operar"],
    operacao: ["sim3dPhOperacao", "Em operação"],
  }
  return tr(m[p][0], m[p][1])
}

function bidStatus(tr: Tr, b: MarketBid) {
  switch (b.status) {
    case "submitted":
      return tr("sim3dBidSubmitted", "Em disputa até o fechamento")
    case "withdrawn":
      return tr("sim3dBidWithdrawn", "Retirada")
    case "won":
      return tr("sim3dBidWon", "Venceu: a empresa escolheu a cidade")
    case "lost":
      return b.reason === "incompativel" ? tr("sim3dBidLostIncompat", "Perdeu: a cidade não atendeu os mínimos") : tr("sim3dBidLost", "Perdeu: outra cidade teve nota maior")
    case "frustrated":
      return tr("sim3dBidFrustrated", "Vaga perdida na hora de fechar (reclassificada)")
  }
}

function errMsg(tr: Tr, e: ApiError) {
  const m: Record<string, [string, string]> = {
    janela_nao_abriu: ["sim3dErrWindowSoon", "A janela deste projeto ainda não abriu."],
    janela_fechada: ["sim3dErrWindowClosed", "A janela deste projeto já fechou."],
    condicao_ilegal: ["sim3dErrIllegal", "Condição fora da lei municipal (ISS mínimo de 2%, isenção de até 10 anos, infraestrutura de até 20% do investimento)."],
    fora_da_competencia: ["sim3dErrCompetence", "O município só mexe nos tributos municipais (ISS, IPTU)."],
    sem_caixa: ["sim3dErrCash", "A infraestrutura passa do caixa + crédito livre."],
    limite_candidaturas: ["sim3dErrMaxBids", "Já há 3 candidaturas em disputa. Retire uma para disputar outra."],
    limite_revisoes: ["sim3dErrMaxRev", "Esta candidatura já foi revisada 3 vezes."],
    mercado_indisponivel_no_modelo: ["sim3dMarketSoon", "O mercado de empresas começa na temporada de janeiro."],
  }
  const k = e.code ? m[e.code] : null
  return k ? tr(k[0], k[1]) : e.message || tr("sim3dErrAction", "Não deu certo agora. Tente de novo.")
}

export function MarketBody({ building, fixture, onChanged, tr }: { building: "polo_industrial" | "centro_comercial"; fixture: FixtureKey | null; onChanged: () => void; tr: Tr }) {
  const [mv, setMv] = useState<MarketView | null>(null)
  const [err, setErr] = useState<ApiError | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const load = useCallback(() => {
    let cancelled = false
    getMarket(fixture)
      .then((v) => !cancelled && (setMv(v), setErr(null)))
      .catch((e: ApiError) => !cancelled && setErr(e))
    return () => {
      cancelled = true
    }
  }, [fixture])
  useEffect(() => load(), [load])

  if (err)
    return <p className="opacity-90">{err.status === 401 || err.status === 404 ? tr("sim3dNoSessionAny", "Entre na temporada pelo modo lista para ver este prédio na sua cidade.") : tr("sim3dMarketError", "Não deu para ler o mercado agora.")}</p>
  if (!mv)
    return (
      <p className="flex items-center gap-2 opacity-80">
        <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: GOLD }} /> {tr("sim3dLoadingMarket", "Lendo a vitrine de empresas…")}
      </p>
    )
  if (!mv.market_available)
    return mv.reason === "mercado_indisponivel_no_cargo" ? (
      <p className="fl-sharp border border-[#0B0B0D] bg-white/5 px-2 py-1 opacity-90" data-sim3d="market-off-role">
        {tr("sim3dMarketNoRole", "O mercado de empresas é municipal: quem disputa as fábricas e lojas são as prefeituras. No seu cargo, este prédio mostra só o setor.")}
      </p>
    ) : (
      <p className="opacity-80">{tr("sim3dMarketSoon", "O mercado de empresas começa na temporada de janeiro.")}</p>
    )

  const mine = mv.my_projects.filter((p) => p.building === building)
  const projects = mv.projects.filter((p) => p.building === building)
  const openBids = mv.projects.filter((p) => p.my_bid?.status === "submitted").length
  return (
    <div className="space-y-3" data-sim3d="market">
      <p className="fl-sharp border border-[#0B0B0D] bg-white/5 px-2 py-1 text-[10px] opacity-80">{tr("sim3dMarketFict", "Empresas e projetos fictícios, iguais para todos os jogadores da temporada. A empresa compara as cidades e escolhe na meia-noite do fechamento.")}</p>
      {mine.length > 0 && (
        <Section title={tr("sim3dMyProjects", "Projetos ganhos")}>
          <ul className="space-y-1.5" data-sim3d="my-projects">
            {mine.map((p) => (
              <li key={p.id} className="fl-sharp border-2 border-[#0B0B0D] bg-white/5 px-2 py-1.5">
                <p className="flex items-center gap-1 font-black">
                  <Building2 className="h-3.5 w-3.5" style={{ color: GOLD }} /> {p.label}
                </p>
                <p className="opacity-75">
                  {p.company.name} <Selo tr={tr} />
                </p>
                <div className="mt-1 flex justify-between text-[10px] font-bold">
                  <span>{phaseLabel(tr, p.phase)}</span>
                  <span className="opacity-70">
                    {p.jobs_now}/{p.jobs} {tr("sim3dJobs", "empregos")}
                  </span>
                </div>
                <div className="fl-sharp mt-0.5 h-2 border border-[#0B0B0D] bg-white/10">
                  <div className="h-full" style={{ width: `${Math.round(p.progress * 100)}%`, background: p.phase === "operacao" ? DOT.green : GOLD }} />
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <Section title={`${tr("sim3dShowcase", "Vitrine")} · ${openBids}/${mv.limits.max_open_bids} ${tr("sim3dInDispute", "em disputa")}`}>
        {projects.length === 0 && <p className="opacity-80">{tr("sim3dNoProjects", "Nenhum projeto para este prédio nesta temporada.")}</p>}
        <ul className="space-y-1.5" data-sim3d="projects">
          {projects.map((p) => (
            <ProjectCard
              key={p.id}
              p={p}
              mv={mv}
              open={open === p.id}
              onToggle={() => setOpen(open === p.id ? null : p.id)}
              fixture={fixture}
              onChanged={() => {
                load()
                onChanged()
              }}
              tr={tr}
            />
          ))}
        </ul>
      </Section>
    </div>
  )
}

function Selo({ tr }: { tr: Tr }) {
  return <span className="fl-sharp ml-1 border border-[#F2B705] px-1 text-[9px] font-extrabold uppercase tracking-wider" style={{ color: GOLD }}>{tr("sim3dFictional", "fictícia")}</span>
}

function WindowBadge({ p, tr }: { p: MarketProject; tr: Tr }) {
  const w = p.window
  const txt = w.status === "aberta" ? `${tr("sim3dWinOpen", "Aberta até")} ${fmtDay(w.closes_at)}` : w.status === "em_breve" ? `${tr("sim3dWinSoon", "Abre em")} ${fmtDay(w.opens_at)}` : tr("sim3dWinClosed", "Encerrada")
  const bg = w.status === "aberta" ? DOT.green : w.status === "em_breve" ? "#5DADE2" : "#7F8C8D"
  return <span className="fl-sharp border border-[#0B0B0D] px-1 text-[9px] font-extrabold text-[#0B0B0D]" style={{ background: bg }}>{txt}</span>
}

function ProjectCard({ p, mv, open, onToggle, fixture, onChanged, tr }: { p: MarketProject; mv: MarketView; open: boolean; onToggle: () => void; fixture: FixtureKey | null; onChanged: () => void; tr: Tr }) {
  const f = p.fit
  return (
    <li className={`fl-sharp border-2 ${open ? "border-[#F2B705]" : "border-[#0B0B0D]"} bg-white/5`} data-sim3d-project={p.id} data-window={p.window.status}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-start gap-1.5 px-2 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#F2B705]">
        {open ? <ChevronDown className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1 font-black">
            {p.type.label} <WindowBadge p={p} tr={tr} />
            {p.invited && (
              <span className="fl-sharp flex items-center gap-0.5 border border-[#0B0B0D] bg-[#F2B705] px-1 text-[9px] font-extrabold text-[#0B0B0D]">
                <Mail className="h-2.5 w-2.5" /> {tr("sim3dInvited", "convite")}
              </span>
            )}
          </span>
          <span className="block opacity-75">
            {p.company.name} <Selo tr={tr} />
          </span>
          <span className="mt-0.5 block text-[10px]">
            {brl(p.capex_cents)} · {p.jobs} {tr("sim3dJobs", "empregos")} ·{" "}
            <b style={{ color: f.compatible ? DOT.green : DOT.red }}>
              {f.compatible ? tr("sim3dCompatible", "Compatível") : tr("sim3dIncompatible", "Incompatível")} ({Math.round(f.fit * 100)}%)
            </b>
          </span>
          {p.my_bid && <span className="block text-[10px] font-extrabold" style={{ color: GOLD }}>{bidStatus(tr, p.my_bid)}</span>}
        </span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-[#0B0B0D] px-2 py-2">
          {p.invitation && <p className="fl-sharp border border-[#F2B705] bg-[#F2B705]/10 px-2 py-1 italic">{p.invitation.message}</p>}
          <div>
            <p className="mb-0.5 text-[10px] font-extrabold uppercase tracking-[0.15em]" style={{ color: GOLD }}>
              {tr("sim3dCriteria", "O que a empresa pesa")} · {tr("sim3dMinScore", "nota mínima")} {p.criteria.min_score}
            </p>
            <ul className="space-y-0.5">
              {Object.entries(p.criteria.weights).map(([k, w]) => {
                const fac = f.factors[k as keyof typeof f.factors]
                const elim = p.criteria.eliminatory.find((e) => e.factor === k)
                return (
                  <li key={k} className="grid grid-cols-[1fr_auto] items-center gap-2 text-[10px]">
                    <span className="truncate">
                      {fac?.label ?? k} <span className="opacity-50">×{w}</span>
                      {elim && <span className="ml-1 font-bold text-[#E67E22]">({tr("sim3dMin", "mín.")} {Math.round(elim.min * 100)}%)</span>}
                    </span>
                    <span className="flex w-24 items-center gap-1">
                      <span className="fl-sharp relative h-2 flex-1 border border-[#0B0B0D] bg-white/10">
                        {fac?.value != null && <span className="absolute inset-y-0 left-0" style={{ width: `${fac.value * 100}%`, background: elim && fac.value < elim.min ? DOT.red : DOT.green }} />}
                      </span>
                      <span className="w-7 text-right tabular-nums">{fac?.value == null ? tr("sim3dNoData", "s/d") : Math.round(fac.value * 100)}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
            {f.eliminated.length > 0 && <p className="mt-1 font-bold text-[#E74C3C]">{tr("sim3dEliminated", "Elimina a cidade")}: {f.eliminated.map((e) => e.label).join(", ")}</p>}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Fact label={tr("sim3dEnergy", "Energia")} value={`${p.demands.energia_mw} MW`} />
            <Fact label={tr("sim3dWater", "Água")} value={`${p.demands.agua_m3_dia} m³/d`} />
            <Fact label={tr("sim3dTrucks", "Caminhões")} value={`${p.demands.caminhoes_dia}/d`} />
          </div>
          {p.result && (
            <div className="fl-sharp border border-[#0B0B0D] bg-black/25 p-2" data-sim3d="market-result">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.15em]" style={{ color: GOLD }}>
                {tr("sim3dResult", "Resultado")} · {p.result.filled}/{p.result.slots} {tr("sim3dSlots", "vagas")} · {p.result.candidates} {tr("sim3dCandidates", "cidades")}
              </p>
              <ul>
                {p.result.winners.map((w) => (
                  <li key={w.slot} className="flex justify-between">
                    <span>
                      {w.slot}. {w.municipio.nome} · {w.municipio.uf}
                    </span>
                    <span className="tabular-nums">{w.score.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {p.my_bid && <BidBox bid={p.my_bid} fixture={fixture} onChanged={onChanged} tr={tr} />}
          {p.window.status === "aberta" && (!p.my_bid || p.my_bid.status === "submitted" || p.my_bid.status === "withdrawn") && (
            <OfferForm p={p} mv={mv} fixture={fixture} onChanged={onChanged} tr={tr} />
          )}
        </div>
      )}
    </li>
  )
}

function BidBox({ bid, fixture, onChanged, tr }: { bid: MarketBid; fixture: FixtureKey | null; onChanged: () => void; tr: Tr }) {
  const [busy, setBusy] = useState(false)
  const e = bid.evaluation
  return (
    <div className="fl-sharp space-y-1 border-2 border-[#F2B705] bg-black/30 p-2" data-sim3d="bid">
      <p className="text-[10px] font-extrabold uppercase tracking-[0.15em]" style={{ color: GOLD }}>
        {tr("sim3dYourBid", "Sua candidatura")} · {tr("sim3dRevision", "revisão")} {bid.revision}
      </p>
      <p className="italic" data-sim3d="bid-feedback">
        “{bid.feedback.message}”
      </p>
      <div className="grid grid-cols-3 gap-2">
        <Fact label={tr("sim3dScore", "Nota")} value={e.score.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} />
        <Fact label={tr("sim3dPackage", "Pacote")} value={brl(e.package_value_cents)} />
        <Fact label={tr("sim3dRenuncia", "Renúncia/ano")} value={brl(e.cost.renuncia_year_cents)} />
      </div>
      {bid.requires_law && <p className="text-[10px] opacity-70">{tr("sim3dBidLaw", "Corte de ISS ou isenção de IPTU passa pela Câmara: renúncia total até 3% da receita própria.")}</p>}
      {bid.status === "submitted" && (
        <button
          type="button"
          disabled={busy}
          data-sim3d="bid-withdraw"
          onClick={async () => {
            setBusy(true)
            try {
              await withdrawBid(bid.id, fixture)
              onChanged()
            } finally {
              setBusy(false)
            }
          }}
          className="fl-sharp border border-[#0B0B0D] px-2 py-0.5 text-[11px] font-bold hover:bg-white/10 disabled:opacity-60"
        >
          {tr("sim3dWithdraw", "Retirar")}
        </button>
      )}
    </div>
  )
}

function OfferForm({ p, mv, fixture, onChanged, tr }: { p: MarketProject; mv: MarketView; fixture: FixtureKey | null; onChanged: () => void; tr: Tr }) {
  const L = mv.legal
  const prev = p.my_bid?.status === "submitted" ? p.my_bid.offer : null
  const counter = p.my_bid?.status === "submitted" ? p.my_bid.feedback.counter : null
  const [o, setO] = useState<MarketOffer>(prev ?? { infra_cents: 0, training_monthly_cents: 0, iss_cut_pts: 0, iptu_years: 0, land: false, local_hiring_pct: 30 })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const maxInfra = Math.floor((p.capex_cents * L.infra_max_capex_pct) / 100)
  const maxTrain = Math.floor((p.capex_cents * L.training_max_capex_pct) / 100 / 12)
  const step = Math.max(100000, Math.round(maxInfra / 40 / 100000) * 100000)
  const send = async (offer: MarketOffer) => {
    setBusy(true)
    setErr(null)
    try {
      await postBid(p.id, offer, fixture, `${p.id}:${JSON.stringify(offer)}`)
      onChanged()
    } catch (e) {
      setErr(errMsg(tr, e as ApiError))
    } finally {
      setBusy(false)
    }
  }
  const row = (label: string, value: string, input: React.ReactNode) => (
    <label className="block">
      <span className="flex justify-between text-[10px] font-bold">
        <span>{label}</span>
        <span className="tabular-nums" style={{ color: GOLD }}>
          {value}
        </span>
      </span>
      {input}
    </label>
  )
  const range = (v: number, max: number, st: number, on: (n: number) => void) => <input type="range" min={0} max={max} step={st} value={v} onChange={(e) => on(Number(e.target.value))} className="w-full accent-[#F2B705]" />
  return (
    <div className="space-y-1.5" data-sim3d="offer">
      <p className="text-[10px] font-extrabold uppercase tracking-[0.15em]" style={{ color: GOLD }}>
        {prev ? tr("sim3dReviseOffer", "Revisar a oferta") : tr("sim3dMakeOffer", "Montar a oferta da prefeitura")}
      </p>
      {row(tr("sim3dOfInfra", "Infraestrutura de acesso"), brl(o.infra_cents), range(o.infra_cents, maxInfra, step, (n) => setO({ ...o, infra_cents: n })))}
      {row(tr("sim3dOfTraining", "Capacitação por mês"), brl(o.training_monthly_cents), range(o.training_monthly_cents, maxTrain, Math.max(10000, Math.round(maxTrain / 20)), (n) => setO({ ...o, training_monthly_cents: n })))}
      {row(tr("sim3dOfIss", "ISS da empresa"), `${L.iss_base_pct - o.iss_cut_pts}%`, range(o.iss_cut_pts, L.iss_base_pct - L.iss_min_pct, 1, (n) => setO({ ...o, iss_cut_pts: n })))}
      {row(tr("sim3dOfIptu", "Isenção de IPTU"), `${o.iptu_years} ${tr("sim3dYears", "anos")}`, range(o.iptu_years, L.iptu_years_max, 1, (n) => setO({ ...o, iptu_years: n })))}
      {row(tr("sim3dOfHiring", "Contratação local"), `${o.local_hiring_pct}%`, range(o.local_hiring_pct, L.local_hiring_max_pct, 5, (n) => setO({ ...o, local_hiring_pct: n })))}
      <label className="flex items-center gap-2 text-[11px] font-bold">
        <input type="checkbox" checked={o.land} onChange={(e) => setO({ ...o, land: e.target.checked })} className="accent-[#F2B705]" />
        {tr("sim3dOfLand", "Ceder terreno")}
        {p.needs_land && <span className="text-[10px] font-normal opacity-70">({tr("sim3dNeedsLand", "a empresa exige terreno")})</span>}
      </label>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => send(o)}
          disabled={busy}
          data-sim3d="offer-send"
          className="fl-sharp flex items-center gap-1 border-2 border-[#0B0B0D] px-3 py-1 text-xs font-extrabold text-[#0B0B0D] shadow-[2px_2px_0_0_#0B0B0D] disabled:opacity-60"
          style={{ background: GOLD }}
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          {prev ? tr("sim3dOfResend", "Enviar revisão") : tr("sim3dOfSend", "Enviar candidatura")}
        </button>
        {counter && (
          <button
            type="button"
            onClick={() => {
              const n = { ...o, infra_cents: Math.min(maxInfra, counter.infra_cents) }
              setO(n)
              send(n)
            }}
            disabled={busy}
            data-sim3d="offer-counter"
            className="fl-sharp border-2 border-[#0B0B0D] bg-[#F5F1E8] px-2 py-1 text-[11px] font-extrabold text-[#0B0B0D] disabled:opacity-60"
          >
            {tr("sim3dOfCounter", "Aceitar contraproposta")} ({brl(counter.infra_cents)})
          </button>
        )}
      </div>
      {err && <p className="font-bold text-[#E74C3C]">{err}</p>}
    </div>
  )
}

/** Rótulo de cada projeto ganho no mapa (fase e progresso), segue a câmera. */
export function ProjectChips({ city, projects, onSelect, tr }: { city: CityHandle | null; projects: MarketProjectWon[]; onSelect: (p: MarketProjectWon) => void; tr: Tr }) {
  const refs = useRef(new Map<string, HTMLButtonElement>())
  useEffect(() => {
    if (!city || projects.length === 0) return
    let raf = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      for (const a of city.projectAnchors()) {
        const el = refs.current.get(a.id)
        if (!el) continue
        el.style.visibility = a.onScreen ? "visible" : "hidden"
        el.style.transform = `translate3d(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px, 0) translate(-50%, -100%)`
      }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [city, projects])
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {projects.map((p) => (
        <button
          key={p.id}
          ref={(el) => {
            if (el) refs.current.set(p.id, el)
            else refs.current.delete(p.id)
          }}
          type="button"
          tabIndex={-1}
          onClick={() => onSelect(p)}
          data-sim3d-project-chip={p.id}
          className="fl-sharp pointer-events-auto absolute left-0 top-0 border-2 border-[#0B0B0D] bg-[#F5F1E8] px-1.5 py-0.5 text-left text-[10px] font-black text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D]"
          style={{ visibility: "hidden" }}
        >
          <span className="flex items-center gap-1">
            <Building2 className="h-3 w-3" /> {p.label}
          </span>
          <span className="block font-bold opacity-70">
            {phaseLabel(tr, p.phase)}
            {p.phase !== "operacao" && ` · ${Math.round(p.progress * 100)}%`}
          </span>
          <span aria-hidden className="absolute left-1/2 top-full h-2 w-0.5 -translate-x-1/2 bg-[#0B0B0D]" />
        </button>
      ))}
    </div>
  )
}
