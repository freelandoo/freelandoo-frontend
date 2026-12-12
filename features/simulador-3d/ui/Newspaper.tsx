"use client"

// Imprensa e população (B9, contrato A8).
//  - NewsBody: painel do prédio da imprensa, com a última manchete e as edições.
//  - NewspaperModal: a edição inteira "em papel" (selo SIMULAÇÃO e aviso sempre).
//  - PopulationBody: painel da praça, com os humores da população agregada,
//    o que puxa a popularidade e os eventos abertos e recentes.

import { useEffect, useRef, useState } from "react"
import { Loader2, Newspaper as NewsIcon, Quote, TrendingDown, TrendingUp, X } from "lucide-react"
import { getLazer, getNews, type ApiError, type FixtureKey } from "../api"
import type { BuildingId, LazerView, NewsColumn, NewsEdition, NewsView, PopEvent } from "../types"
import { DOT, Section } from "./BuildingPanel"

type Tr = (key: string, fallback: string) => string
const GOLD = "#F2B705"

const fmtDay = (d: string) => {
  const [y, m, dd] = d.split("-")
  return `${dd}/${m}/${y}`
}
const KIND_BG: Record<PopEvent["kind"], string> = { elogio: "#2ECC71", oportunidade: "#2ECC71", crise: "#E74C3C", reclamacao: GOLD }

function useNews(fixture: FixtureKey | null) {
  const [nv, setNv] = useState<NewsView | null>(null)
  const [err, setErr] = useState<ApiError | null>(null)
  useEffect(() => {
    let cancelled = false
    getNews(fixture)
      .then((v) => !cancelled && setNv(v))
      .catch((e: ApiError) => !cancelled && setErr(e))
    return () => {
      cancelled = true
    }
  }, [fixture])
  return { nv, err }
}

export function NewsBody({ fixture, onOpen, tr }: { fixture: FixtureKey | null; onOpen: (e: NewsEdition) => void; tr: Tr }) {
  const { nv, err } = useNews(fixture)
  if (err) return <p className="opacity-90">{err.status === 401 || err.status === 404 ? tr("sim3dNoSessionAny", "Entre na temporada pelo modo lista para ver este prédio na sua cidade.") : tr("sim3dNewsError", "Não deu para ler o jornal agora.")}</p>
  if (!nv)
    return (
      <p className="flex items-center gap-2 opacity-80">
        <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: GOLD }} /> {tr("sim3dLoadingNews", "Buscando o jornal de hoje…")}
      </p>
    )
  if (!nv.news_available) return <p className="opacity-80">{tr("sim3dNewsSoon", "O jornal da cidade começa a circular na temporada de janeiro.")}</p>
  const [last, ...older] = nv.editions
  return (
    <div className="space-y-3" data-sim3d="news">
      <p className="fl-sharp border border-[#E74C3C] px-2 py-1 text-[10px] font-bold text-[#F5B7B1]">
        {nv.selo} · {nv.disclaimer}
      </p>
      {nv.pending_results && <p className="font-bold" style={{ color: GOLD }}>{tr("sim3dNewsPending", "A edição de hoje sai depois da meia-noite.")}</p>}
      {!last && <p className="opacity-80">{tr("sim3dNoEditions", "Ainda não saiu nenhuma edição nesta temporada.")}</p>}
      {last && (
        <button type="button" onClick={() => onOpen(last)} data-sim3d="news-latest" className="fl-sharp block w-full border-2 border-[#0B0B0D] bg-[#FBF7EC] p-2 text-left text-[#1C1A16] shadow-[3px_3px_0_0_#0B0B0D]">
          <span className="block font-sans text-[9px] font-extrabold uppercase tracking-[0.18em] text-[#5A5242]">
            {last.paper} · {fmtDay(last.date)}
          </span>
          <span className="block font-serif text-base font-bold leading-snug">{last.headline.title}</span>
          <span className="mt-0.5 block font-serif text-[12px] opacity-80">{last.headline.body}</span>
          <span className="mt-1 block font-sans text-[10px] font-extrabold text-[#1F4E8C]">{tr("sim3dReadEdition", "Ler a edição")} →</span>
        </button>
      )}
      {older.length > 0 && (
        <Section title={tr("sim3dEditions", "Edições anteriores")}>
          <ul className="space-y-1">
            {older.map((e) => (
              <li key={e.date}>
                <button type="button" onClick={() => onOpen(e)} className="fl-sharp flex w-full gap-2 border border-[#0B0B0D] bg-white/5 px-2 py-1 text-left hover:bg-white/10">
                  <span className="w-[72px] shrink-0 font-black tabular-nums">{fmtDay(e.date)}</span>
                  <span className="min-w-0 flex-1 truncate">{e.headline.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {nv.open_events.length > 0 && <Events title={tr("sim3dOpenEvents", "Assuntos em aberto")} list={nv.open_events} tr={tr} />}
    </div>
  )
}

function Col({ label, c }: { label: string; c: NewsColumn }) {
  return (
    <div className="border-l border-[#1C1A16]/30 px-2 first:border-l-0">
      <p className="font-sans text-[9px] font-extrabold uppercase tracking-[0.15em] text-[#5A5242]">{label}</p>
      <p className="flex items-center gap-1 font-serif text-lg font-bold tabular-nums">
        {c ? c.value.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "—"}
        {c && c.delta !== 0 && (
          <span className={`flex items-center font-sans text-[11px] ${c.delta > 0 ? "text-[#1E7B45]" : "text-[#B0261C]"}`}>
            {c.delta > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {c.delta > 0 ? "+" : ""}
            {c.delta.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}
          </span>
        )}
      </p>
    </div>
  )
}

/** Edição inteira. Sem `edition`, busca a mais nova (atalho do "dia seguinte"). */
export function NewspaperModal({ edition, fixture, onClose, onGo, tr }: { edition: NewsEdition | null; fixture: FixtureKey | null; onClose: () => void; onGo?: (id: BuildingId) => void; tr: Tr }) {
  const [ed, setEd] = useState<NewsEdition | null>(edition)
  const [missing, setMissing] = useState(false)
  const boxRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (edition) return
    let cancelled = false
    getNews(fixture, 1)
      .then((v) => !cancelled && (v.editions[0] ? setEd(v.editions[0]) : setMissing(true)))
      .catch(() => !cancelled && setMissing(true))
    return () => {
      cancelled = true
    }
  }, [edition, fixture])
  useEffect(() => boxRef.current?.focus({ preventScroll: true }), [ed])
  return (
    <div className="absolute inset-0 z-40 flex items-start justify-center overflow-y-auto bg-[#0B0B0D]/55 p-3 pt-16 md:pt-20" role="dialog" aria-modal="true" aria-label={tr("sim3dNewspaper", "Jornal")} data-sim3d="newspaper">
      <div ref={boxRef} tabIndex={-1} className="w-full max-w-[640px] outline-none">
        <div className="mb-2 flex justify-end">
          <button type="button" onClick={onClose} aria-label={tr("sim3dClose", "Fechar")} className="fl-sharp border-2 border-[#0B0B0D] bg-[#F5F1E8] p-1 text-[#0B0B0D]">
            <X className="h-4 w-4" />
          </button>
        </div>
        {!ed && !missing && (
          <p className="fl-sharp flex items-center gap-2 border-2 border-[#0B0B0D] bg-[#111A26] p-3 text-sm text-[#F5F1E8]">
            <Loader2 className="h-4 w-4 animate-spin" style={{ color: GOLD }} /> {tr("sim3dLoadingNews", "Buscando o jornal de hoje…")}
          </p>
        )}
        {missing && <p className="fl-sharp border-2 border-[#0B0B0D] bg-[#111A26] p-3 text-sm text-[#F5F1E8]">{tr("sim3dNoEditions", "Ainda não saiu nenhuma edição nesta temporada.")}</p>}
        {ed && (
          <article className="border border-[#CFC6AE] bg-[#FBF7EC] px-4 py-4 text-[#1C1A16] shadow-[6px_6px_0_0_#0B0B0D] sm:px-7" data-sim3d="edition">
            <p className="mb-2 border border-[#B0261C] px-2 py-0.5 text-center font-sans text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#B0261C]">
              {ed.selo} — {ed.disclaimer}
            </p>
            <header className="border-b-4 border-double border-[#1C1A16] pb-2 text-center">
              <p className="font-serif text-3xl font-black tracking-tight sm:text-4xl">{ed.paper}</p>
              <p className="mt-1 flex justify-between font-sans text-[10px] font-bold uppercase tracking-[0.15em] text-[#5A5242]">
                <span>{ed.city}</span>
                <span>
                  {fmtDay(ed.date)} · {tr("sim3dMonth", "Mês")} {ed.month}
                </span>
              </p>
            </header>
            <h3 className="mt-3 font-serif text-2xl font-black leading-tight" data-sim3d="edition-headline">
              {ed.headline.title}
            </h3>
            <p className="mt-1 font-serif text-[14px] leading-relaxed">{ed.headline.body}</p>
            <div className="mt-3 grid grid-cols-3 border-y border-[#1C1A16] py-1.5">
              <Col label={tr("sim3dPopularity", "Popularidade")} c={ed.columns.popularity} />
              <Col label={tr("sim3dTrust", "Confiança")} c={ed.columns.trust} />
              <Col label={tr("sim3dGovernability", "Governabilidade")} c={ed.columns.governability} />
            </div>
            <div className="mt-3 gap-5 sm:columns-2">
              {ed.items.map((it) => (
                <section key={it.id} className="mb-3 break-inside-avoid border-b border-[#D9D0B8] pb-2">
                  <span className="inline-block px-1 font-sans text-[9px] font-extrabold uppercase tracking-wider text-[#0B0B0D]" style={{ background: KIND_BG[it.kind] }}>
                    {tr(`sim3dEv_${it.kind}`, it.kind)}
                  </span>
                  <h4 className="mt-0.5 font-serif text-[15px] font-bold leading-snug">{it.title}</h4>
                  <p className="font-serif text-[13px] leading-relaxed">{it.body}</p>
                  {it.quote && (
                    <blockquote className="mt-1 flex gap-1 font-serif text-[13px] italic">
                      <Quote className="mt-0.5 h-3 w-3 shrink-0 text-[#5A5242]" />
                      <span>
                        “{it.quote.text}” <span className="not-italic text-[11px] text-[#5A5242]">— {it.quote.npc}, {it.quote.role}, {it.quote.place} ({tr("sim3dFictResident", "morador fictício")})</span>
                      </span>
                    </blockquote>
                  )}
                  {it.building && onGo && (
                    <button type="button" onClick={() => onGo(it.building!)} className="mt-1 font-sans text-[10px] font-extrabold text-[#1F4E8C] hover:underline">
                      {tr("sim3dSeeOnMap", "Ver no mapa")} →
                    </button>
                  )}
                </section>
              ))}
            </div>
            {ed.pulse && <p className="mt-1 font-sans text-[10px] text-[#5A5242]">{ed.pulse}</p>}
            <p className="mt-2 break-all text-right font-mono text-[8.5px] text-[#5A5242]">sha256 {ed.hash}</p>
          </article>
        )}
      </div>
    </div>
  )
}

function Events({ title, list, tr }: { title: string; list: PopEvent[]; tr: Tr }) {
  return (
    <Section title={title}>
      <ul className="space-y-1">
        {list.map((e) => (
          <li key={e.id} className="fl-sharp flex items-start gap-2 border border-[#0B0B0D] bg-white/5 px-2 py-1">
            <span className="fl-sharp shrink-0 border border-[#0B0B0D] px-1 text-[9px] font-extrabold uppercase text-[#0B0B0D]" style={{ background: KIND_BG[e.kind] }}>
              {tr(`sim3dEv_${e.kind}`, e.kind)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{e.title}</span>
              <span className="block text-[10px] opacity-70">
                {e.cause} · {tr("sim3dMonth", "Mês")} {e.month}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Section>
  )
}

export function PopulationBody({ fixture, tr }: { fixture: FixtureKey | null; tr: Tr }) {
  const [lv, setLv] = useState<LazerView | null>(null)
  const [err, setErr] = useState<ApiError | null>(null)
  useEffect(() => {
    let cancelled = false
    getLazer(fixture)
      .then((v) => !cancelled && setLv(v))
      .catch((e: ApiError) => !cancelled && setErr(e))
    return () => {
      cancelled = true
    }
  }, [fixture])
  if (err) return <p className="opacity-90">{err.code === "setor_em_breve" ? tr("sim3dSoonAny", "Este prédio abre numa próxima fase do simulador.") : tr("sim3dSectorErrorAny", "Não deu para ler este prédio agora. Tente de novo em instantes.")}</p>
  if (!lv)
    return (
      <p className="flex items-center gap-2 opacity-80">
        <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: GOLD }} /> {tr("sim3dLoadingAny", "Lendo o prédio…")}
      </p>
    )
  if (!lv.population.available) return <p className="opacity-80">{tr("sim3dPopSoon", "A população reage às suas decisões a partir da temporada de janeiro.")}</p>
  return (
    <div className="space-y-3" data-sim3d="population">
      <Section title={tr("sim3dMood", "Humor da cidade")}>
        <ul className="space-y-1">
          {lv.population.attributes.map((a) => (
            <li key={a.key}>
              <p className="flex justify-between text-[10px] font-bold">
                <span>{a.label}</span>
                <span className="tabular-nums">{a.value == null ? "—" : a.value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}</span>
              </p>
              <div className="fl-sharp h-2 border border-[#0B0B0D] bg-white/10">
                {a.value != null && <div className="h-full" style={{ width: `${a.value}%`, background: a.value >= 55 ? DOT.green : a.value >= 40 ? DOT.yellow : DOT.red }} />}
              </div>
            </li>
          ))}
        </ul>
      </Section>
      {lv.population.components.length > 0 && (
        <Section title={tr("sim3dWhyPop", "O que puxa a popularidade")}>
          <ul className="space-y-0.5">
            {lv.population.components.map((c) => (
              <li key={c.key} title={c.why}>
                <p className="flex justify-between">
                  <span className="font-bold">{c.label}</span>
                  <span className="tabular-nums" style={{ color: (c.value ?? 0) >= 0 ? DOT.green : DOT.red }}>
                    {(c.value ?? 0) > 0 ? "+" : ""}
                    {c.value == null ? "—" : c.value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}
                  </span>
                </p>
                <p className="text-[10px] opacity-60">{c.why}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {lv.events.open.length > 0 && <Events title={tr("sim3dOpenEvents", "Assuntos em aberto")} list={lv.events.open} tr={tr} />}
      {lv.events.recent.length > 0 && <Events title={tr("sim3dRecentEvents", "Aconteceu há pouco")} list={lv.events.recent} tr={tr} />}
      <p className="text-[10px] opacity-60">{lv.population.note}</p>
      <p className="flex items-center gap-1 text-[10px] opacity-50">
        <NewsIcon className="h-3 w-3" /> {tr("sim3dPopFoot", "Os moradores citados no jornal são personagens fictícios.")}
      </p>
    </div>
  )
}
