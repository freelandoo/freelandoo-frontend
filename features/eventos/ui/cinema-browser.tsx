"use client"

// A ABA CINEMA (fatia E6 do plano `docs/eventos/PLANO_EVENTOS.md`). Um
// componente só para `/eventos?aba=cinema` e a aba Cinema de Minha cidade
// (`embedded`). Mesma régua de cidade da agenda: a escolhida aqui (guardada
// no navegador), senão a do perfil, senão o seletor.
//
// - Cinemas: OpenStreetMap (crédito ODbL), buscados 1× por mês por cidade —
//   na primeira abertura a lista ainda está chegando ("buscando no mapa").
// - Em cartaz: SÓ sessões cadastradas por cinemas/organizadores. Não há fonte
//   aberta de horários; nada é simulado — vazio é vazio, com convite a cadastrar.
// - Estreias: Wikidata (CC0), nacional, com a data de estreia no Brasil.

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { AlertCircle, ChevronDown, ExternalLink, Loader2, MapPin, Plus, Search, Ticket } from "lucide-react"
import { useLocale, useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import {
  cinemaApi,
  formatWhen,
  readSavedCity,
  saveCity,
  type Cinema,
  type CinemaOverview,
  type EventCity,
  type MovieCardData,
  type Showtime,
} from "../events-api"
import { CityPicker } from "./events-browser"
import { MovieCard } from "./movie-card"
import { CinemaForm, ShowtimeForm } from "./showtime-form"

const BOX = "border-2 border-[#0B0B0D] bg-[#15120E]"
const SHADOW = { boxShadow: "3px 3px 0 0 #0B0B0D" }

function goLogin(next: string) {
  window.location.href = `/login?next=${encodeURIComponent(next)}`
}

export function useShowtimeLabels() {
  const t = useTranslations("Eventos")
  const fmt: Record<string, string> = { "2d": "2D", "3d": "3D", imax: "IMAX", "4dx": "4DX", vip: "VIP", other: t("cnFmtOther", "Outro") }
  const audio: Record<string, string> = {
    dublado: t("cnDub", "Dublado"), legendado: t("cnSub", "Legendado"), nacional: t("cnNational", "Nacional"),
    original: t("cnOriginal", "Original sem legenda"),
  }
  return (s: Pick<Showtime, "format" | "audio" | "room">) => [fmt[s.format] || s.format, audio[s.audio] || s.audio, s.room].filter(Boolean).join(" · ")
}

/** Uma linha de sessão (horário de Brasília). Mostra o filme ou o cinema. */
export function ShowtimeRow({ s, show, onDelete }: { s: Showtime; show: "movie" | "venue"; onDelete?: (id: number) => void }) {
  const t = useTranslations("Eventos")
  const locale = useLocale()
  const label = useShowtimeLabels()
  const ticket = s.ticket_url && /^https:\/\//i.test(s.ticket_url) ? s.ticket_url : null
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[#F5F1E8]/10 py-2 text-xs last:border-0">
      <span className="font-black text-[#F2B705]">{formatWhen(s.starts_at, locale)}</span>
      {show === "movie" ? (
        <Link href={`/eventos/filme/${s.id_movie}`} className="font-bold hover:text-[#F2B705] hover:underline">
          {s.title}
        </Link>
      ) : (
        <span className="font-bold">{s.venue_name}</span>
      )}
      <span className="text-[#F5F1E8]/60">{label(s)}</span>
      {s.price_text && <span className="text-[#F5F1E8]/60">{s.price_text}</span>}
      {s.moderation === "pending" && (
        <span className="border border-[#F2B705] px-1 text-[10px] font-black uppercase text-[#F2B705]">{t("cnPending", "em análise")}</span>
      )}
      {ticket && (
        <a href={ticket} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 font-black text-[#F2B705] hover:underline">
          <Ticket className="h-3.5 w-3.5" aria-hidden />
          {t("cnTickets", "Ingressos")}
        </a>
      )}
      {s.mine && onDelete && (
        <button type="button" onClick={() => onDelete(s.id_showtime)} className="text-[10px] font-bold text-[#F87171] hover:underline">
          {t("cnDelete", "Apagar")}
        </button>
      )}
    </li>
  )
}

function CinemaItem({ c, onAddSession }: { c: Cinema; onAddSession: (id: number) => void }) {
  const t = useTranslations("Eventos")
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Showtime[] | null>(null)
  const load = useCallback(() => {
    cinemaApi
      .sessions({ venue: c.id_venue })
      .then((d) => setItems(d.items))
      .catch(() => setItems([]))
  }, [c.id_venue])
  useEffect(() => {
    if (open && items === null) load()
  }, [open, items, load])
  const del = async (id: number) => {
    await cinemaApi.deleteShowtime(id).catch(() => {})
    load()
  }
  const site = c.website && /^https?:\/\//i.test(c.website) ? c.website : null
  const map = c.lat != null && c.lon != null ? `https://www.openstreetmap.org/?mlat=${c.lat}&mlon=${c.lon}#map=18/${c.lat}/${c.lon}` : null
  return (
    <li className={BOX} style={SHADOW}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-start justify-between gap-3 p-3 text-left hover:bg-[#1D1810]"
      >
        <span className="min-w-0">
          <span className="block text-sm font-black">{c.name}</span>
          {(c.address || c.bairro) && (
            <span className="mt-0.5 block text-[11px] text-[#F5F1E8]/60">{[c.address, c.bairro].filter(Boolean).join(" · ")}</span>
          )}
          <span className="mt-1 block text-[11px] font-bold text-[#F2B705]">
            {c.moderation === "pending"
              ? t("cnCinemaPending", "Cadastro em análise")
              : c.n_sessions > 0
                ? t("cnSessionsN", "{n} sessões nos próximos 14 dias").replace("{n}", String(c.n_sessions))
                : t("cnNoSessionsShort", "Sem sessões cadastradas")}
          </span>
        </span>
        <ChevronDown className={`mt-1 h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="border-t-2 border-[#0B0B0D] p-3">
          {items === null ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#F2B705]" />
          ) : items.length ? (
            <ul>
              {items.map((s) => (
                <ShowtimeRow key={s.id_showtime} s={s} show="movie" onDelete={del} />
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[#F5F1E8]/65">
              {t("cnVenueEmpty", "Ninguém cadastrou as sessões deste cinema ainda. Se você trabalha aqui ou organiza sessões, cadastre.")}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-3 text-[11px] font-black uppercase">
            <button type="button" onClick={() => onAddSession(c.id_venue)} className="inline-flex items-center gap-1 text-[#F2B705] hover:underline">
              <Plus className="h-3.5 w-3.5" aria-hidden />
              {t("cnAddShowtime", "Cadastrar sessão")}
            </button>
            {site && (
              <a href={site} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-[#F5F1E8]/80 hover:text-[#F2B705]">
                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                {t("cnSite", "Site do cinema")}
              </a>
            )}
            {map && (
              <a href={map} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#F5F1E8]/80 hover:text-[#F2B705]">
                <MapPin className="h-3.5 w-3.5" aria-hidden />
                {t("cnMap", "Ver no mapa")}
              </a>
            )}
          </div>
        </div>
      )}
    </li>
  )
}

function Section({ title, children, note }: { title: string; children: React.ReactNode; note?: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[13px] font-black uppercase tracking-[0.14em] text-[#F2B705]">{title}</h2>
      {children}
      {note && <p className="text-[10px] text-[#F5F1E8]/50">{note}</p>}
    </section>
  )
}

function MovieGrid({ items, extra }: { items: MovieCardData[]; extra?: (m: MovieCardData) => React.ReactNode }) {
  return (
    <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
      {items.map((m) => (
        <MovieCard key={m.id_movie} m={m} extra={extra?.(m)} />
      ))}
    </div>
  )
}

function MovieSearch() {
  const t = useTranslations("Eventos")
  const [q, setQ] = useState("")
  const [items, setItems] = useState<MovieCardData[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [remoteDone, setRemoteDone] = useState(false)
  const term = q.trim()
  useEffect(() => {
    setRemoteDone(false)
    if (term.length < 2) {
      setItems(null)
      return
    }
    const ctrl = new AbortController()
    const id = setTimeout(() => {
      setBusy(true)
      cinemaApi
        .search(term, false, ctrl.signal)
        .then((d) => setItems(d.items))
        .catch(() => {})
        .finally(() => setBusy(false))
    }, 350)
    return () => {
      clearTimeout(id)
      ctrl.abort()
    }
  }, [term])
  const remote = () => {
    if (!getToken()) return goLogin("/eventos?aba=cinema")
    setBusy(true)
    cinemaApi
      .search(term, true)
      .then((d) => setItems(d.items))
      .catch(() => {})
      .finally(() => {
        setBusy(false)
        setRemoteDone(true)
      })
  }
  return (
    <div className="flex flex-col gap-2">
      <label className="flex items-center gap-2 border-2 border-[#0B0B0D] bg-[#F5F1E8] px-2 py-1.5 text-[#0B0B0D]">
        <Search className="h-4 w-4 shrink-0" aria-hidden />
        <span className="sr-only">{t("cnSearchAria", "Buscar filme")}</span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength={80}
          placeholder={t("cnSearchPlaceholder", "Buscar um filme para marcar, avaliar ou ver sessões")}
          className="w-full bg-transparent text-sm outline-none placeholder:text-[#0B0B0D]/50"
        />
        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      </label>
      {items && items.length > 0 && <MovieGrid items={items} />}
      {items && !busy && !remoteDone && (
        <button type="button" onClick={remote} className="self-start text-[11px] font-bold text-[#F2B705] underline-offset-2 hover:underline">
          {t("cnSearchWikidata", "Não achou? Buscar no Wikidata")}
        </button>
      )}
      {items && items.length === 0 && remoteDone && !busy && (
        <p className="text-[11px] text-[#F5F1E8]/60">{t("cnNoMovie", "Nenhum filme com esse nome.")}</p>
      )}
    </div>
  )
}

export function CinemaBrowser({ embedded = false }: { embedded?: boolean }) {
  const t = useTranslations("Eventos")
  const locale = useLocale()
  const [picked, setPicked] = useState<EventCity | null>(null)
  const [ready, setReady] = useState(false)
  const [data, setData] = useState<CinemaOverview | null>(null)
  const [state, setState] = useState<"loading" | "ready" | "off" | "error">("loading")
  const [pickerOpen, setPickerOpen] = useState(false)
  const [form, setForm] = useState<null | { kind: "showtime"; venue?: number | null } | { kind: "cinema" }>(null)
  const [notice, setNotice] = useState("")
  const polls = useRef(0)
  const seq = useRef(0)

  useEffect(() => {
    setPicked(readSavedCity())
    setReady(true)
  }, [])

  const load = useCallback(
    async (quiet = false) => {
      const my = ++seq.current
      if (!quiet) setState("loading")
      try {
        const d = await cinemaApi.overview(picked?.cod_municipio ?? null)
        if (my !== seq.current) return
        setData(d)
        setState("ready")
      } catch (e) {
        if (my !== seq.current) return
        const status = (e as { status?: number }).status
        setState(status === 403 || status === 404 ? "off" : "error")
      }
    },
    [picked]
  )

  useEffect(() => {
    if (!ready) return
    polls.current = 0
    void load()
  }, [ready, load])

  // Primeira abertura da cidade: os cinemas chegam do mapa em ~1 min.
  useEffect(() => {
    if (!data?.cinemas_status?.syncing || polls.current >= 8) return
    const id = setTimeout(() => {
      polls.current += 1
      void load(true)
    }, 15_000)
    return () => clearTimeout(id)
  }, [data, load])

  const choose = (c: EventCity | null) => {
    saveCity(c)
    setPicked(c)
    setPickerOpen(false)
  }

  const openForm = (f: NonNullable<typeof form>) => {
    if (!getToken()) return goLogin(embedded ? "/minha-cidade?lugar=cinema" : "/eventos?aba=cinema")
    setNotice("")
    setForm(f)
  }

  const done = (pending: boolean, what: "showtime" | "cinema") => {
    setForm(null)
    setNotice(
      pending
        ? what === "cinema"
          ? t("cnCinemaSentReview", "Cinema enviado. Ele aparece para todos depois da análise (você já vê aqui).")
          : t("cnSentReview", "Sessão enviada. Ela aparece para todos depois da análise.")
        : t("cnPublished", "Publicado.")
    )
    void load(true)
  }

  if (state === "off") {
    return <p className="text-sm text-[#F5F1E8]/70">{t("offDesc", "Eventos ainda não estão disponíveis.")}</p>
  }

  const city = data?.city ?? (picked?.nome ? picked : null)
  const cinemas = data?.cinemas ?? []
  const creditOsm = (
    <>
      {t("cnCinemasFrom", "Lista de cinemas:")}{" "}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline hover:text-[#F2B705]">
        {data?.credits.osm || "© colaboradores do OpenStreetMap (ODbL)"}
      </a>
    </>
  )
  const creditWd = (
    <a href="https://www.wikidata.org/" target="_blank" rel="noopener noreferrer" className="underline hover:text-[#F2B705]">
      {data?.credits.wikidata || "Dados de filmes: Wikidata (CC0)"}
    </a>
  )

  return (
    <div className={`flex w-full flex-col gap-6 ${embedded ? "px-3 md:px-0" : ""}`}>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setPickerOpen((o) => !o)}
          aria-expanded={pickerOpen}
          className="inline-flex items-center gap-2 border-2 border-[#0B0B0D] bg-[#15120E] px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] hover:bg-[#1D1810]"
          style={SHADOW}
        >
          <MapPin className="h-3.5 w-3.5 text-[#F2B705]" aria-hidden />
          {city ? `${city.nome} · ${city.uf}` : t("chooseCity", "Escolher cidade")}
          <span className="text-[#9A938A]">· {t("changeCity", "Trocar")}</span>
        </button>
        {picked && getToken() && (
          <button type="button" onClick={() => choose(null)} className="text-[11px] font-bold text-[#F2B705] hover:underline">
            {t("useProfileCity", "Usar a cidade do meu perfil")}
          </button>
        )}
        {city && (
          <button
            type="button"
            onClick={() => openForm({ kind: "showtime" })}
            className="ml-auto inline-flex items-center gap-1.5 border-2 border-[#0B0B0D] bg-[#F2B705] px-3 py-1.5 text-[11px] font-black uppercase text-[#0B0B0D]"
            style={SHADOW}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            {t("cnAddShowtime", "Cadastrar sessão")}
          </button>
        )}
      </div>
      {(pickerOpen || data?.needs_city) && (
        <div className={`${BOX} p-3`} style={SHADOW}>
          {data?.needs_city && (
            <p className="mb-2 text-xs font-bold">{t("cnNeedsCity", "Escolha a cidade para ver os cinemas e as sessões.")}</p>
          )}
          <CityPicker onPick={(c) => choose(c)} autoFocus={pickerOpen} />
        </div>
      )}
      {notice && <p className="border-2 border-[#F2B705] bg-[#1D1810] p-2 text-xs font-bold">{notice}</p>}

      {state === "loading" && !data && (
        <div className="flex items-center gap-2 text-xs text-[#F5F1E8]/70">
          <Loader2 className="h-4 w-4 animate-spin text-[#F2B705]" />
          {t("loading", "Carregando…")}
        </div>
      )}
      {state === "error" && (
        <p className="flex items-center gap-2 text-sm">
          <AlertCircle className="h-4 w-4 text-[#F2B705]" />
          {t("cnLoadFail", "Não deu para carregar o cinema agora.")}
          <button type="button" onClick={() => load()} className="font-black text-[#F2B705] underline">
            {t("retry", "Tentar de novo")}
          </button>
        </p>
      )}

      {data && city && (
        <>
          <Section title={t("cnNowShowing", "Em cartaz em {city}").replace("{city}", city.nome)}>
            {data.now_showing && data.now_showing.length > 0 ? (
              <MovieGrid
                items={data.now_showing}
                extra={(m) => (
                  <p className="text-[10px] font-bold text-[#F2B705]">
                    {t("cnSessionsShort", "{n} sessões").replace("{n}", String(m.n_sessions ?? 0))} ·{" "}
                    {formatWhen(m.next_at, locale)}
                  </p>
                )}
              />
            ) : (
              <div className={`${BOX} p-4`} style={{ boxShadow: "4px 4px 0 0 #F2B705" }}>
                <p className="text-sm font-black uppercase">{t("cnNoShowtimes", "Nenhuma sessão cadastrada nesta cidade ainda")}</p>
                <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[#F5F1E8]/70">
                  {t(
                    "cnNoShowtimesDesc",
                    "Não existe fonte aberta de horários de cinema no Brasil, então aqui só aparecem as sessões que os próprios cinemas e organizadores cadastram. Nada é inventado."
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => openForm({ kind: "showtime" })}
                  className="mt-3 border-2 border-[#0B0B0D] bg-[#F2B705] px-3 py-1.5 text-xs font-black uppercase text-[#0B0B0D]"
                >
                  {t("cnAddShowtime", "Cadastrar sessão")}
                </button>
              </div>
            )}
          </Section>

          <Section title={t("cnCinemasIn", "Cinemas em {city}").replace("{city}", city.nome)} note={creditOsm}>
            {data.cinemas_status?.syncing && cinemas.length === 0 ? (
              <p className="flex items-center gap-2 text-xs text-[#F5F1E8]/70">
                <Loader2 className="h-4 w-4 animate-spin text-[#F2B705]" />
                {t("cnSyncing", "Procurando os cinemas da cidade no mapa… isso leva um minuto na primeira vez.")}
              </p>
            ) : cinemas.length ? (
              <ul className="grid gap-2.5 md:grid-cols-2">
                {cinemas.map((c) => (
                  <CinemaItem key={c.id_venue} c={c} onAddSession={(id) => openForm({ kind: "showtime", venue: id })} />
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#F5F1E8]/70">{t("cnNoCinemas", "Nenhum cinema desta cidade no mapa aberto.")}</p>
            )}
            <button
              type="button"
              onClick={() => openForm({ kind: "cinema" })}
              className="self-start text-[11px] font-bold text-[#F2B705] underline-offset-2 hover:underline"
            >
              {t("cnMissingCinema", "Falta um cinema? Cadastre")}
            </button>
          </Section>
        </>
      )}

      {data && (
        <>
          {data.releases.recent.length > 0 && (
            <Section title={t("cnRecent", "Estreias recentes")} note={creditWd}>
              <MovieGrid items={data.releases.recent} />
            </Section>
          )}
          {data.releases.upcoming.length > 0 && (
            <Section title={t("cnUpcoming", "Em breve nos cinemas")} note={creditWd}>
              <MovieGrid items={data.releases.upcoming} />
            </Section>
          )}
          <Section title={t("cnSearchTitle", "Buscar filme")}>
            <MovieSearch />
          </Section>
          <Link href="/eventos/filmes" className="self-start text-[11px] font-black uppercase tracking-[0.12em] text-[#F2B705] hover:underline">
            {t("cnMyMovies", "Meus filmes")} →
          </Link>
        </>
      )}

      {form?.kind === "showtime" && (
        <ShowtimeForm
          cinemas={cinemas}
          initialCinema={form.venue}
          onClose={() => setForm(null)}
          onDone={(p) => done(p, "showtime")}
        />
      )}
      {form?.kind === "cinema" && city && (
        <CinemaForm city={city} onClose={() => setForm(null)} onDone={(p) => done(p, "cinema")} />
      )}
    </div>
  )
}
