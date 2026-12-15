"use client"

// Admin interno (sem i18n) — painel da plataforma Eventos (E9): fontes,
// corridas e erros, cobertura por município, duplicados, situação
// (cancelados/adiados), cinemas e o varredor de avisos (E8). A fila de
// moderação continua em /administracao/moderacao?tab=eventos.

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { ExternalLink, Loader2, Play, RefreshCw, Bell } from "lucide-react"
import { PageBackLink } from "@/components/tabloide/PageBackLink"
import {
  eventsAdminApi,
  type AdminCinemas,
  type AdminCoverage,
  type AdminDuplicates,
  type AdminOverview,
  type AdminRun,
  type AdminSource,
  type AdminStatusRow,
  type EventStatus,
} from "@/features/eventos/submit-api"

const BTN =
  "fl-sharp inline-flex items-center gap-1.5 border-2 border-[#0B0B0D] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.08em] disabled:opacity-50"
const BTN_DARK = `${BTN} bg-[#1D1810] text-[#F5F1E8] hover:bg-[#2A2318]`
const BTN_Y = `${BTN} bg-[#F2B705] text-[#0B0B0D] shadow-[3px_3px_0_#0B0B0D]`
const BOX = "fl-sharp border-2 border-[#0B0B0D] bg-[#15120E] p-3"
const INPUT = "fl-sharp border-2 border-[#0B0B0D] bg-[#0B0B0D] px-2 py-1 text-sm text-[#F5F1E8]"
const MUTED = "text-[#9A938A]"

type Tab = "fontes" | "corridas" | "cobertura" | "duplicados" | "situacao" | "cinemas"
const TABS: { id: Tab; label: string }[] = [
  { id: "fontes", label: "Fontes" },
  { id: "corridas", label: "Corridas e erros" },
  { id: "cobertura", label: "Cobertura" },
  { id: "duplicados", label: "Duplicados" },
  { id: "situacao", label: "Cancelados" },
  { id: "cinemas", label: "Cinemas" },
]

const STATUS_LABEL: Record<EventStatus, string> = { scheduled: "Normal", cancelled: "Cancelado", postponed: "Adiado" }

function when(iso: string | null | undefined) {
  if (!iso) return "—"
  return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
}
function interval(min: number) {
  if (min % 1440 === 0) return `${min / 1440} d`
  if (min % 60 === 0) return `${min / 60} h`
  return `${min} min`
}

export function EventsAdminPanel() {
  const [tab, setTab] = useState<Tab>("fontes")
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const act = useCallback(async (key: string, fn: () => Promise<unknown>, done?: (r: unknown) => void) => {
    setBusy(key)
    setMsg(null)
    try {
      const r = await fn()
      done?.(r)
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(null)
    }
  }, [])

  return (
    <main className="fl-sharp mx-auto min-h-[100dvh] max-w-6xl px-4 pb-24 pt-6 text-[#F5F1E8]">
      <PageBackLink href="/admin" />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="fl-display text-3xl">Eventos · painel</h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/administracao/moderacao?tab=eventos" className={BTN_DARK}>
            Fila de moderação
          </Link>
          <button
            type="button"
            className={BTN_Y}
            disabled={busy === "notify"}
            onClick={() =>
              act("notify", () => eventsAdminApi.runNotify(), (r) => {
                const o = r as { users?: number; sent?: number; skipped?: string }
                setMsg(o.skipped ? `Avisos: pulado (${o.skipped}).` : `Avisos: ${o.users ?? 0} pessoas olhadas, ${o.sent ?? 0} avisos enviados.`)
              })
            }
          >
            {busy === "notify" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bell className="h-3.5 w-3.5" />} Rodar avisos agora
          </button>
        </div>
      </div>
      <p className={`mt-1 text-sm ${MUTED}`}>
        Fontes abertas (Mapas Culturais, Wikidata, OpenStreetMap), o que cada corrida trouxe, onde há agenda, a mesma atração repetida e os cinemas.
      </p>
      {msg && <p className="mt-3 text-sm text-[#F2B705]">{msg}</p>}

      <nav className="mt-5 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)} className={tab === t.id ? BTN_Y : BTN_DARK}>
            {t.label}
          </button>
        ))}
      </nav>

      <div className="mt-5">
        {tab === "fontes" && <SourcesTab act={act} busy={busy} setMsg={setMsg} />}
        {tab === "corridas" && <RunsTab />}
        {tab === "cobertura" && <CoverageTab />}
        {tab === "duplicados" && <DuplicatesTab act={act} busy={busy} setMsg={setMsg} />}
        {tab === "situacao" && <StatusTab act={act} busy={busy} setMsg={setMsg} />}
        {tab === "cinemas" && <CinemasTab act={act} busy={busy} setMsg={setMsg} />}
      </div>
    </main>
  )
}

type ActProps = {
  act: (key: string, fn: () => Promise<unknown>, done?: (r: unknown) => void) => Promise<void>
  busy: string | null
  setMsg: (m: string | null) => void
}

function useLoad<T>(fn: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const load = useCallback(() => {
    setErr(null)
    fn().then(setData).catch((e) => setErr(e?.message || "Falha ao carregar"))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(load, [load])
  return { data, err, load, setData }
}

function Loading({ err }: { err: string | null }) {
  return err ? <p className="text-sm text-red-400">{err}</p> : <Loader2 className="h-5 w-5 animate-spin" />
}

// ─── Fontes ─────────────────────────────────────────────────────────────────
function SourcesTab({ act, busy, setMsg }: ActProps) {
  const { data, err, load } = useLoad<AdminOverview>(() => eventsAdminApi.overview())
  if (!data) return <Loading err={err} />
  const notifyDays = Array.from(new Set(data.notify.map((n) => String(n.day).slice(0, 10))))
  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button type="button" onClick={load} className={BTN_DARK}>
          <RefreshCw className="h-3.5 w-3.5" /> Atualizar
        </button>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {data.sources.map((s) => (
          <SourceCard key={s.id_source} s={s} act={act} busy={busy} setMsg={setMsg} reload={load} />
        ))}
      </div>

      <section className={BOX}>
        <h2 className="text-sm font-extrabold uppercase tracking-wide">Agenda por estado (eventos futuros)</h2>
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          {data.by_uf.length === 0 && <span className={MUTED}>Nenhum evento futuro.</span>}
          {data.by_uf.map((u) => (
            <span key={u.uf} className="border border-[#3A3226] px-2 py-0.5">
              <b>{u.uf}</b> {u.n} eventos · {u.cities} cidades
            </span>
          ))}
        </div>
      </section>

      <section className={BOX}>
        <h2 className="text-sm font-extrabold uppercase tracking-wide">Avisos enviados (7 dias)</h2>
        {notifyDays.length === 0 ? (
          <p className={`mt-2 text-xs ${MUTED}`}>Nenhum aviso registrado.</p>
        ) : (
          <table className="mt-2 w-full text-xs">
            <tbody>
              {notifyDays.map((d) => (
                <tr key={d} className="border-t border-[#2A2318]">
                  <td className="py-1 pr-3 font-bold">{new Date(`${d}T12:00:00`).toLocaleDateString("pt-BR")}</td>
                  <td className="py-1">
                    {data.notify
                      .filter((n) => String(n.day).slice(0, 10) === d)
                      .map((n) => `${n.kind}: ${n.n}`)
                      .join(" · ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className={BOX}>
        <h2 className="text-sm font-extrabold uppercase tracking-wide">O que o admin fez</h2>
        {data.log.length === 0 ? (
          <p className={`mt-2 text-xs ${MUTED}`}>Nada ainda.</p>
        ) : (
          <ul className="mt-2 space-y-1 text-xs">
            {data.log.map((l) => (
              <li key={l.id_log}>
                <span className={MUTED}>{when(l.created_at)}</span> @{l.username || "?"} · <b>{l.action}</b> {l.target || ""}{" "}
                <span className={MUTED}>{Object.keys(l.detail || {}).length ? JSON.stringify(l.detail) : ""}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function SourceCard({ s, act, busy, setMsg, reload }: ActProps & { s: AdminSource; reload: () => void }) {
  const [intervalMin, setIntervalMin] = useState(String(s.interval_min))
  const [windowDays, setWindowDays] = useState(String(s.window_days))
  const dirty = intervalMin !== String(s.interval_min) || windowDays !== String(s.window_days)
  const bad = s.fail_count > 0 || !!s.last_error
  return (
    <div className={`${BOX} space-y-2 text-sm ${s.is_enabled ? "" : "opacity-70"}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-extrabold">{s.label}</p>
          <p className={`text-[11px] ${MUTED}`}>
            {s.source_key}
            {s.on_demand ? " · roda por cidade" : ""}
          </p>
        </div>
        <span className={`border px-2 py-0.5 text-[10px] font-extrabold uppercase ${s.is_enabled ? (bad ? "border-red-500 text-red-400" : "border-green-500 text-green-400") : "border-[#9A938A] text-[#9A938A]"}`}>
          {!s.is_enabled ? "desligada" : s.running ? "rodando" : bad ? `falhou ${s.fail_count}×` : "ok"}
        </span>
      </div>
      <p className="text-xs">
        <b>{s.n_upcoming ?? 0}</b> eventos futuros · {s.n_events ?? 0} no total · 7 dias: {s.runs_7d ?? 0} corridas, {s.fails_7d ?? 0} falhas,{" "}
        {s.upserted_7d ?? 0} gravados
      </p>
      <p className={`text-xs ${MUTED}`}>
        Última: {when(s.last_run_at)} · última ok: {when(s.last_ok_at)} · próxima: {s.on_demand ? "quando alguém abre a cidade" : when(s.next_run_at)}
      </p>
      {s.config?.needs && !s.is_enabled && (
        <p className="text-xs font-semibold text-[#F2B705]">Precisa de: {s.config.needs} — sem isso a corrida só registra &quot;inativo&quot;.</p>
      )}
      {s.last_error && <p className="break-words text-xs font-semibold text-red-400">{s.last_error}</p>}
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-[11px] font-bold">
          Intervalo (min)
          <input className={`${INPUT} ml-1 w-20`} inputMode="numeric" value={intervalMin} onChange={(e) => setIntervalMin(e.target.value)} />
        </label>
        <label className="text-[11px] font-bold">
          Janela (dias)
          <input className={`${INPUT} ml-1 w-16`} inputMode="numeric" value={windowDays} onChange={(e) => setWindowDays(e.target.value)} />
        </label>
        {dirty && (
          <button
            type="button"
            className={BTN_Y}
            disabled={busy === `save-${s.id_source}`}
            onClick={() =>
              act(`save-${s.id_source}`, () =>
                eventsAdminApi.updateSource(s.id_source, { interval_min: Number(intervalMin), window_days: Number(windowDays) }), reload)
            }
          >
            Salvar
          </button>
        )}
        <span className={`text-[11px] ${MUTED}`}>(agora: {interval(s.interval_min)})</span>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={BTN_DARK}
          disabled={busy === `toggle-${s.id_source}`}
          onClick={() => act(`toggle-${s.id_source}`, () => eventsAdminApi.updateSource(s.id_source, { is_enabled: !s.is_enabled }), reload)}
        >
          {s.is_enabled ? "Desligar" : "Ligar"}
        </button>
        {!s.on_demand && (
          <button
            type="button"
            className={BTN_DARK}
            disabled={s.running || busy === `run-${s.id_source}`}
            onClick={() =>
              act(`run-${s.id_source}`, () => eventsAdminApi.runSource(s.id_source), (r) => {
                const o = r as { started: boolean }
                setMsg(o.started ? `${s.label}: rodando em segundo plano — veja em "Corridas e erros".` : `${s.label}: já está rodando.`)
                reload()
              })
            }
          >
            <Play className="h-3.5 w-3.5" /> Rodar agora
          </button>
        )}
        {s.base_url && (
          <a href={s.base_url} target="_blank" rel="noreferrer" className={BTN_DARK}>
            <ExternalLink className="h-3.5 w-3.5" /> Site
          </a>
        )}
      </div>
    </div>
  )
}

// ─── Corridas ───────────────────────────────────────────────────────────────
function RunsTab() {
  const [errorsOnly, setErrorsOnly] = useState(false)
  const [runs, setRuns] = useState<AdminRun[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const load = useCallback(() => {
    setErr(null)
    eventsAdminApi.runs(undefined, errorsOnly).then((r) => setRuns(r.runs)).catch((e) => setErr(e?.message || "Falha"))
  }, [errorsOnly])
  useEffect(load, [load])
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={errorsOnly} onChange={(e) => setErrorsOnly(e.target.checked)} /> Só com erro
        </label>
        <button type="button" onClick={load} className={BTN_DARK}>
          <RefreshCw className="h-3.5 w-3.5" /> Atualizar
        </button>
      </div>
      {!runs ? (
        <Loading err={err} />
      ) : runs.length === 0 ? (
        <p className={`text-sm ${MUTED}`}>Nenhuma corrida.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className={MUTED}>
              <tr className="text-left">
                <th className="py-1 pr-2">Início</th>
                <th className="pr-2">Fonte</th>
                <th className="pr-2">Situação</th>
                <th className="pr-2">Pedidos</th>
                <th className="pr-2">Lidos</th>
                <th className="pr-2">Gravados</th>
                <th className="pr-2">Pulados</th>
                <th className="pr-2">Tempo</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => (
                <tr key={r.id_run} className="border-t border-[#2A2318] align-top">
                  <td className="py-1 pr-2 whitespace-nowrap">{when(r.started_at)}</td>
                  <td className="pr-2">{r.label}</td>
                  <td className="pr-2">
                    {r.finished_at == null ? (
                      <span className="text-[#F2B705]">rodando</span>
                    ) : r.ok ? (
                      <span className="text-green-400">ok</span>
                    ) : (
                      <span className="text-red-400">falhou</span>
                    )}
                    {r.error && <p className="max-w-md break-words text-red-400">{r.error}</p>}
                  </td>
                  <td className="pr-2">{r.requests}</td>
                  <td className="pr-2">{r.fetched}</td>
                  <td className="pr-2">{r.upserted}</td>
                  <td className="pr-2">{r.skipped}</td>
                  <td className="pr-2">{r.seconds != null ? `${r.seconds}s` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ─── Cobertura ──────────────────────────────────────────────────────────────
function CoverageTab() {
  const [uf, setUf] = useState("")
  const [q, setQ] = useState("")
  const [data, setData] = useState<AdminCoverage | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const load = useCallback(() => {
    setErr(null)
    eventsAdminApi.coverage(uf, q).then(setData).catch((e) => setErr(e?.message || "Falha"))
  }, [uf, q])
  useEffect(() => {
    const t = setTimeout(load, 300)
    return () => clearTimeout(t)
  }, [load])
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <input className={`${INPUT} w-20 uppercase`} placeholder="UF" maxLength={2} value={uf} onChange={(e) => setUf(e.target.value)} />
        <input className={`${INPUT} w-60`} placeholder="Cidade" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {!data ? (
        <Loading err={err} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <section className={`${BOX} lg:col-span-2`}>
            <h2 className="text-sm font-extrabold uppercase tracking-wide">Cidades com agenda (eventos futuros)</h2>
            {data.cities.length === 0 ? (
              <p className={`mt-2 text-xs ${MUTED}`}>Nenhuma cidade neste filtro.</p>
            ) : (
              <table className="mt-2 w-full text-xs">
                <thead className={MUTED}>
                  <tr className="text-left">
                    <th className="py-1">Cidade</th>
                    <th>Eventos</th>
                    <th>À mão</th>
                    <th>Canc./adiados</th>
                    <th>Cinemas</th>
                    <th>Fontes</th>
                  </tr>
                </thead>
                <tbody>
                  {data.cities.map((c) => (
                    <tr key={c.cod_municipio} className="border-t border-[#2A2318]">
                      <td className="py-1">
                        <Link href={`/eventos?cidade=${c.cod_municipio}`} target="_blank" className="underline">
                          {c.nome}/{c.uf}
                        </Link>
                      </td>
                      <td className="font-bold">{c.n}</td>
                      <td>{c.n_manual}</td>
                      <td>{c.n_off}</td>
                      <td>{c.cinemas}</td>
                      <td className={MUTED}>{(c.sources || []).join(", ") || "manual"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
          <section className={BOX}>
            <h2 className="text-sm font-extrabold uppercase tracking-wide">Gente cadastrada, nenhum evento</h2>
            <p className={`mt-1 text-[11px] ${MUTED}`}>Onde falta fonte (ou cadastro manual).</p>
            <ul className="mt-2 space-y-1 text-xs">
              {data.uncovered.map((c) => (
                <li key={c.cod_municipio}>
                  {c.nome}/{c.uf} · <b>{c.users}</b> pessoas
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}

// ─── Duplicados ─────────────────────────────────────────────────────────────
function DuplicatesTab({ act, busy, setMsg }: ActProps) {
  const { data, err, load } = useLoad<AdminDuplicates>(() => eventsAdminApi.duplicates())
  const [mains, setMains] = useState<Record<string, number>>({})
  if (!data) return <Loading err={err} />
  const sameVenue = data.groups.filter((g) => g.same_venue).length
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={`text-sm ${MUTED}`}>
          Mesmo título na mesma cidade com data futura. Juntar = o principal fica na agenda com todas as datas; os outros saem (dá para desfazer).
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className={BTN_Y}
            disabled={!sameVenue || busy === "mergeall"}
            onClick={() =>
              act("mergeall", () => eventsAdminApi.mergeAll(true), (r) => {
                const o = r as { groups: number; merged: number }
                setMsg(`Juntados ${o.merged} eventos em ${o.groups} grupos (mesmo local).`)
                load()
              })
            }
          >
            Juntar todos do mesmo local ({sameVenue})
          </button>
          <button type="button" onClick={load} className={BTN_DARK}>
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-extrabold uppercase tracking-wide">Repetidos ({data.groups.length})</h2>
        {data.groups.length === 0 && <p className={`text-sm ${MUTED}`}>Nenhum repetido.</p>}
        {data.groups.map((g) => {
          const main = mains[g.key] ?? g.main
          return (
            <div key={g.key} className={`${BOX} space-y-2 text-sm`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-extrabold">
                  {g.title} <span className={`text-xs font-normal ${MUTED}`}>· {g.municipio}/{g.uf} · {g.members.length} eventos</span>
                </p>
                <span className={`text-[10px] font-extrabold uppercase ${g.same_venue ? "text-[#F2B705]" : MUTED}`}>
                  {g.same_venue ? "mesmo local" : "locais diferentes"}
                </span>
              </div>
              <ul className="space-y-1 text-xs">
                {g.members.map((m) => (
                  <li key={m.id_event} className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-1">
                      <input type="radio" name={g.key} checked={main === Number(m.id_event)} onChange={() => setMains({ ...mains, [g.key]: Number(m.id_event) })} />
                      principal
                    </label>
                    <Link href={`/eventos/${m.id_event}`} target="_blank" className="underline">
                      #{m.id_event}
                    </Link>
                    <span>{m.venue_name || "sem local"}</span>
                    <span className={MUTED}>
                      {m.source_label || m.origin} · próxima {when(m.next_at)} · {m.n_occ} datas
                      {m.status !== "scheduled" ? ` · ${STATUS_LABEL[m.status]}` : ""}
                    </span>
                    {m.external_url && (
                      <a href={m.external_url} target="_blank" rel="noreferrer" className={MUTED}>
                        <ExternalLink className="inline h-3 w-3" />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className={BTN_Y}
                disabled={busy === `merge-${g.key}`}
                onClick={() =>
                  act(`merge-${g.key}`, () =>
                    eventsAdminApi.merge(main, g.members.map((m) => Number(m.id_event)).filter((id) => id !== main)), load)
                }
              >
                Juntar no #{main}
              </button>
            </div>
          )
        })}
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-extrabold uppercase tracking-wide">Possível duplicado no cadastro ({data.possible.length})</h2>
        {data.possible.length === 0 && <p className={`text-sm ${MUTED}`}>Nada na fila.</p>}
        {data.possible.map((p) => (
          <div key={p.id_event} className={`${BOX} flex flex-wrap items-center justify-between gap-2 text-xs`}>
            <span>
              <Link href={`/eventos/${p.id_event}`} target="_blank" className="underline">
                #{p.id_event} {p.title}
              </Link>{" "}
              ({p.moderation}, @{p.created_by_username || "?"}) parece{" "}
              <Link href={`/eventos/${p.possible_duplicate_of}`} target="_blank" className="underline">
                #{p.possible_duplicate_of} {p.possible_title}
              </Link>
            </span>
            <span className="flex gap-2">
              <button type="button" className={BTN_Y} disabled={!!busy} onClick={() => act(`pd-${p.id_event}`, () => eventsAdminApi.possible(p.id_event, "duplicate"), load)}>
                É duplicado
              </button>
              <button type="button" className={BTN_DARK} disabled={!!busy} onClick={() => act(`pd-${p.id_event}`, () => eventsAdminApi.possible(p.id_event, "not_duplicate"), load)}>
                Não é
              </button>
            </span>
          </div>
        ))}
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-extrabold uppercase tracking-wide">Juntados recentes</h2>
        {data.merged.length === 0 && <p className={`text-sm ${MUTED}`}>Nenhum.</p>}
        <ul className="space-y-1 text-xs">
          {data.merged.map((m) => (
            <li key={m.id_event} className="flex flex-wrap items-center gap-2">
              <span>
                #{m.id_event} {m.title} → <Link href={`/eventos/${m.duplicate_of}`} target="_blank" className="underline">#{m.duplicate_of}</Link>
              </span>
              <span className={MUTED}>
                {m.municipio}/{m.uf} · {m.source_label || "manual"} · {when(m.updated_at)}
              </span>
              <button type="button" className={BTN_DARK} disabled={!!busy} onClick={() => act(`un-${m.id_event}`, () => eventsAdminApi.unmerge(m.id_event), load)}>
                Desfazer
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

// ─── Situação (cancelados/adiados) ──────────────────────────────────────────
function StatusTab({ act, busy, setMsg }: ActProps) {
  const [q, setQ] = useState("")
  const [data, setData] = useState<{ off: AdminStatusRow[]; found: AdminStatusRow[] } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const load = useCallback(() => {
    setErr(null)
    eventsAdminApi.statusList(q).then(setData).catch((e) => setErr(e?.message || "Falha"))
  }, [q])
  useEffect(() => {
    const t = setTimeout(load, 300)
    return () => clearTimeout(t)
  }, [load])

  const row = (e: AdminStatusRow) => (
    <div key={e.id_event} className={`${BOX} flex flex-wrap items-center justify-between gap-2 text-xs`}>
      <span>
        <Link href={`/eventos/${e.duplicate_of || e.id_event}`} target="_blank" className="underline">
          #{e.id_event} {e.title}
        </Link>{" "}
        <span className={MUTED}>
          {e.municipio}/{e.uf} · {e.source_label || e.origin} · próxima {when(e.next_at)}
          {e.duplicate_of ? ` · juntado no #${e.duplicate_of}` : ""}
          {e.moderation && e.moderation !== "approved" ? ` · ${e.moderation}` : ""}
        </span>{" "}
        <b className={e.status === "scheduled" ? "text-green-400" : "text-red-400"}>{STATUS_LABEL[e.status]}</b>
        {e.status_by_admin && <span className={MUTED}> (pelo admin)</span>}
        {e.sponsored && <b className="text-[#F2B705]"> · {e.sponsor_label || "Patrocinado"}</b>}
      </span>
      <span className="flex gap-1">
        {e.sponsored !== undefined && (
          <button
            type="button"
            className={BTN_DARK}
            disabled={!!busy}
            onClick={() => {
              if (e.sponsored) {
                void act(`sp-${e.id_event}`, () => eventsAdminApi.setSponsor(e.id_event, { sponsored: false }), load)
                return
              }
              const label = window.prompt("Rótulo do selo (vazio = \"Patrocinado\")", "")
              if (label === null) return
              const url = window.prompt("Link de afiliado/ingresso (opcional, http/https)", "")
              if (url === null) return
              void act(`sp-${e.id_event}`, () => eventsAdminApi.setSponsor(e.id_event, { sponsored: true, sponsor_label: label || null, affiliate_url: url || null }), load)
            }}
          >
            {e.sponsored ? "Tirar patrocínio" : "Patrocinado"}
          </button>
        )}
        {(["scheduled", "postponed", "cancelled"] as EventStatus[])
          .filter((s) => s !== e.status)
          .map((s) => (
            <button
              key={s}
              type="button"
              className={s === "scheduled" ? BTN_Y : BTN_DARK}
              disabled={!!busy}
              onClick={() =>
                act(`st-${e.id_event}`, () => eventsAdminApi.setStatus(e.id_event, s), (r) => {
                  const o = r as { notified?: number }
                  setMsg(`#${e.id_event}: ${STATUS_LABEL[s]}${o.notified ? ` — ${o.notified} pessoa(s) avisada(s)` : ""}.`)
                  load()
                })
              }
            >
              {s === "scheduled" ? "Reativar" : s === "postponed" ? "Adiar" : "Cancelar"}
            </button>
          ))}
      </span>
    </div>
  )

  return (
    <div className="space-y-6">
      <p className={`text-sm ${MUTED}`}>
        Cancelar ou adiar vale também para evento importado (a fonte não traz a situação) e avisa quem salvou, vai ou tem interesse.
        Na busca dá também para marcar o selo &quot;Patrocinado&quot; (só o selo e o link; nenhuma cobrança passa por aqui).
      </p>
      <input className={`${INPUT} w-80`} placeholder="Buscar evento por título ou número" value={q} onChange={(e) => setQ(e.target.value)} />
      {!data ? (
        <Loading err={err} />
      ) : (
        <>
          {q.trim().length >= 1 && (
            <section className="space-y-2">
              <h2 className="text-sm font-extrabold uppercase tracking-wide">Encontrados ({data.found.length})</h2>
              {data.found.map(row)}
            </section>
          )}
          <section className="space-y-2">
            <h2 className="text-sm font-extrabold uppercase tracking-wide">Cancelados e adiados com data futura ({data.off.length})</h2>
            {data.off.length === 0 && <p className={`text-sm ${MUTED}`}>Nenhum.</p>}
            {data.off.map(row)}
          </section>
        </>
      )}
    </div>
  )
}

// ─── Cinemas ────────────────────────────────────────────────────────────────
function CinemasTab({ act, busy, setMsg }: ActProps) {
  const { data, err, load } = useLoad<AdminCinemas>(() => eventsAdminApi.cinemas())
  const [city, setCity] = useState("")
  if (!data) return <Loading err={err} />
  const t = data.totals
  const resync = (cod: number) =>
    act(`cin-${cod}`, () => eventsAdminApi.resyncCinemas(cod), () => {
      setMsg(`Cidade ${cod}: reconsultando o OpenStreetMap (leva ~1 min).`)
      setTimeout(load, 5000)
    })
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="border border-[#3A3226] px-2 py-0.5"><b>{t.cinemas}</b> cinemas</span>
        <span className="border border-[#3A3226] px-2 py-0.5"><b>{t.movies}</b> filmes</span>
        <span className="border border-[#3A3226] px-2 py-0.5"><b>{t.showtimes}</b> sessões futuras</span>
        <Link href="/administracao/moderacao?tab=eventos" className="border border-[#F2B705] px-2 py-0.5 text-[#F2B705]">
          {t.cinemas_pending} cinemas e {t.showtimes_pending} sessões na fila
        </Link>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input className={`${INPUT} w-48`} placeholder="Código IBGE da cidade" inputMode="numeric" value={city} onChange={(e) => setCity(e.target.value.replace(/\D/g, ""))} />
        <button type="button" className={BTN_Y} disabled={city.length !== 7 || !!busy} onClick={() => resync(Number(city))}>
          Consultar cinemas
        </button>
        <button type="button" onClick={load} className={BTN_DARK}>
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>
      <table className="w-full text-xs">
        <thead className={MUTED}>
          <tr className="text-left">
            <th className="py-1">Cidade</th>
            <th>Cinemas</th>
            <th>Última consulta</th>
            <th>Próxima</th>
            <th>Situação</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {data.cities.map((c) => (
            <tr key={c.cod_municipio} className="border-t border-[#2A2318] align-top">
              <td className="py-1">
                <Link href={`/eventos?aba=cinema&cidade=${c.cod_municipio}`} target="_blank" className="underline">
                  {c.nome}/{c.uf}
                </Link>
              </td>
              <td>{c.cinemas}</td>
              <td>{when(c.last_run_at)}</td>
              <td>{when(c.next_run_at)}</td>
              <td>
                {c.ok == null ? <span className={MUTED}>na fila</span> : c.ok ? <span className="text-green-400">ok ({c.found})</span> : <span className="text-red-400">falhou</span>}
                {c.last_error && <p className="max-w-xs break-words text-red-400">{c.last_error}</p>}
              </td>
              <td>
                <button type="button" className={BTN_DARK} disabled={!!busy} onClick={() => resync(c.cod_municipio)}>
                  Reconsultar
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
