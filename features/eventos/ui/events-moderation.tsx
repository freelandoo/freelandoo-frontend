"use client"

// Admin interno (sem i18n) — fila de moderação da plataforma Eventos (E7):
// eventos cadastrados à mão, correções sugeridas, denúncias e o cinema (E6).
// Montada como aba em /administracao/moderacao?tab=eventos.

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Loader2, RefreshCw } from "lucide-react"
import { formatWhen } from "@/features/eventos/events-api"
import { moderationApi, type AdminQueue } from "@/features/eventos/submit-api"

const btn = "border px-2.5 py-1 text-xs font-semibold disabled:opacity-50"
const ok = `${btn} border-green-600 text-green-700 hover:bg-green-50`
const no = `${btn} border-red-600 text-red-700 hover:bg-red-50`
const neutral = `${btn} border-gray-400 text-gray-700 hover:bg-gray-50`

function Section({ title, n, children }: { title: string; n: number; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-bold uppercase tracking-wide">
        {title} <span className="text-gray-500">({n})</span>
      </h2>
      {n === 0 ? <p className="text-sm text-gray-500">Nada na fila.</p> : children}
    </section>
  )
}

export function EventsModerationConfig() {
  const [q, setQ] = useState<AdminQueue | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<number, string>>({})

  const load = useCallback(() => {
    setErr(null)
    moderationApi
      .queue()
      .then(setQ)
      .catch((e) => setErr(e?.message || "Falha ao carregar"))
  }, [])
  useEffect(load, [load])

  async function act(key: string, fn: () => Promise<unknown>) {
    setBusy(key)
    try {
      await fn()
      load()
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Falha")
    } finally {
      setBusy(null)
    }
  }

  if (err && !q) return <p className="text-sm text-red-600">{err}</p>
  if (!q) return <Loader2 className="h-5 w-5 animate-spin" />

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-600">
          Eventos cadastrados à mão por quem não é verificado, suspeitas de duplicado, correções e denúncias.
        </p>
        <span className="flex gap-2">
          <Link href="/administracao/eventos" className={neutral}>
            Painel de eventos
          </Link>
          <button type="button" onClick={load} className={neutral}>
            <RefreshCw className="mr-1 inline h-3 w-3" /> Atualizar
          </button>
        </span>
      </div>
      {err && <p className="text-sm text-red-600">{err}</p>}

      <Section title="Eventos pendentes" n={q.events.length}>
        {q.events.map((e) => (
          <div key={e.id_event} className="space-y-2 border p-3 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-bold">
                #{e.id_event} {e.title}
              </p>
              <span className="text-xs text-gray-500">
                por @{e.created_by_username || "?"} · {e.category} · {e.municipio}/{e.uf}
              </span>
            </div>
            {e.moderation_note && <p className="text-xs font-semibold text-amber-700">{e.moderation_note}</p>}
            {e.possible_duplicate_of && (
              <p className="text-xs font-semibold text-amber-700">
                Pode ser duplicado de{" "}
                <Link className="underline" href={`/eventos/${e.possible_duplicate_of}`} target="_blank">
                  #{e.possible_duplicate_of} {e.possible_duplicate_title}
                </Link>
              </p>
            )}
            {e.reports > 0 && <p className="text-xs font-semibold text-red-700">{e.reports} denúncia(s) em aberto</p>}
            <p className="whitespace-pre-line text-gray-700">{e.description}</p>
            <p className="text-xs text-gray-600">
              Local: {e.venue_name || "—"}
              {e.venue_address ? `, ${e.venue_address}` : ""} · Datas:{" "}
              {e.occurrences.map((o) => formatWhen(o.starts_at, "pt-BR", true)).join(" · ")}
            </p>
            <p className="text-xs text-gray-600">
              {e.is_free ? "Grátis" : e.price_text || "Preço não informado"}
              {e.ticket_url ? ` · ingresso: ${e.ticket_url}` : ""}
              {e.site_url ? ` · site: ${e.site_url}` : ""}
              {e.pending_series_name ? ` · série nova: "${e.pending_series_name}"` : e.series_name ? ` · série: ${e.series_name}` : ""}
            </p>
            {e.image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={e.image_url} alt="" className="h-28 w-48 object-cover" />
            )}
            <input
              className="w-full border px-2 py-1 text-xs"
              placeholder="Motivo da recusa (o autor vê)"
              value={notes[e.id_event] || ""}
              onChange={(ev) => setNotes((n) => ({ ...n, [e.id_event]: ev.target.value }))}
            />
            <div className="flex flex-wrap gap-2">
              <button type="button" className={ok} disabled={!!busy} onClick={() => act(`e${e.id_event}`, () => moderationApi.event(e.id_event, "approved"))}>
                Aprovar
              </button>
              <button
                type="button"
                className={no}
                disabled={!!busy}
                onClick={() => act(`e${e.id_event}`, () => moderationApi.event(e.id_event, "rejected", notes[e.id_event]))}
              >
                Recusar
              </button>
              {e.possible_duplicate_of && (
                <button
                  type="button"
                  className={no}
                  disabled={!!busy}
                  onClick={() =>
                    act(`e${e.id_event}`, () =>
                      moderationApi.event(e.id_event, "rejected", notes[e.id_event] || "Este evento já está na agenda.", e.possible_duplicate_of)
                    )
                  }
                >
                  Recusar como duplicado
                </button>
              )}
            </div>
          </div>
        ))}
      </Section>

      <Section title="Correções sugeridas" n={q.suggestions.length}>
        {q.suggestions.map((s) => (
          <div key={s.id_suggestion} className="space-y-1 border p-3 text-sm">
            <p className="font-bold">
              <Link className="underline" href={`/eventos/${s.id_event}`} target="_blank">
                #{s.id_event} {s.title}
              </Link>{" "}
              <span className="text-xs font-normal text-gray-500">
                ({s.origin === "import" ? "importado" : "manual"}) · por @{s.username || "?"}
              </span>
            </p>
            {s.fields.title && <p>Título → <b>{s.fields.title}</b></p>}
            {s.fields.category && <p>Categoria: {s.category} → <b>{s.fields.category}</b></p>}
            {s.fields.description && <p className="whitespace-pre-line">Descrição → {s.fields.description}</p>}
            {s.fields.image_url && <p>Nova capa: {s.fields.image_url}</p>}
            {s.note && <p className="text-gray-600">Recado: {s.note}</p>}
            <div className="flex gap-2 pt-1">
              <button type="button" className={ok} disabled={!!busy} onClick={() => act(`s${s.id_suggestion}`, () => moderationApi.suggestion(s.id_suggestion, "approved"))}>
                Aplicar
              </button>
              <button type="button" className={no} disabled={!!busy} onClick={() => act(`s${s.id_suggestion}`, () => moderationApi.suggestion(s.id_suggestion, "rejected"))}>
                Descartar
              </button>
            </div>
          </div>
        ))}
      </Section>

      <Section title="Denúncias" n={q.reports.length}>
        {q.reports.map((r) => (
          <div key={r.id_event} className="space-y-1 border p-3 text-sm">
            <p className="font-bold">
              <Link className="underline" href={`/eventos/${r.id_event}`} target="_blank">
                #{r.id_event} {r.title}
              </Link>{" "}
              <span className="text-xs font-normal text-gray-500">
                {r.n} denúncia(s) · {r.origin === "import" ? "importado" : "manual"} · {r.moderation}
              </span>
            </p>
            <p className="text-xs">Motivos: {r.reasons.join(", ")}</p>
            {r.texts?.map((tx, i) => (
              <p key={i} className="text-xs text-gray-600">“{tx}”</p>
            ))}
            <div className="flex gap-2 pt-1">
              <button type="button" className={neutral} disabled={!!busy} onClick={() => act(`r${r.id_event}`, () => moderationApi.reports(r.id_event, "dismissed"))}>
                Dispensar
              </button>
              <button type="button" className={no} disabled={!!busy} onClick={() => act(`r${r.id_event}`, () => moderationApi.reports(r.id_event, "actioned"))}>
                Tirar o evento do ar
              </button>
            </div>
          </div>
        ))}
      </Section>

      <Section title="Cinema — cinemas cadastrados" n={q.cinema.cinemas.length}>
        {q.cinema.cinemas.map((c) => (
          <div key={c.id_venue} className="flex flex-wrap items-center justify-between gap-2 border p-3 text-sm">
            <span>
              <b>{c.name}</b> — {c.address || "sem endereço"} · {c.municipio}/{c.uf} · por @{c.created_by_username || "?"}
              {c.website ? ` · ${c.website}` : ""}
            </span>
            <span className="flex gap-2">
              <button type="button" className={ok} disabled={!!busy} onClick={() => act(`c${c.id_venue}`, () => moderationApi.cinema("cinema", c.id_venue, "approved"))}>
                Aprovar
              </button>
              <button type="button" className={no} disabled={!!busy} onClick={() => act(`c${c.id_venue}`, () => moderationApi.cinema("cinema", c.id_venue, "rejected"))}>
                Recusar
              </button>
            </span>
          </div>
        ))}
      </Section>

      <Section title="Cinema — sessões cadastradas" n={q.cinema.showtimes.length}>
        {q.cinema.showtimes.map((s) => (
          <div key={s.id_showtime} className="flex flex-wrap items-center justify-between gap-2 border p-3 text-sm">
            <span>
              <b>{s.title}</b> — {s.venue_name} ({s.municipio}/{s.uf}) · {formatWhen(s.starts_at, "pt-BR", true)} · {s.format}/{s.audio}
              {s.room ? ` · sala ${s.room}` : ""} · por @{s.created_by_username || "?"}
            </span>
            <span className="flex gap-2">
              <button type="button" className={ok} disabled={!!busy} onClick={() => act(`t${s.id_showtime}`, () => moderationApi.cinema("showtime", s.id_showtime, "approved"))}>
                Aprovar
              </button>
              <button type="button" className={no} disabled={!!busy} onClick={() => act(`t${s.id_showtime}`, () => moderationApi.cinema("showtime", s.id_showtime, "rejected"))}>
                Recusar
              </button>
            </span>
          </div>
        ))}
      </Section>
    </div>
  )
}
