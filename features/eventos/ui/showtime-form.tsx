"use client"

// Cadastro manual de sessão e de cinema (Cinema, fatia E6). Não existe fonte
// aberta de horários no Brasil: quem cadastra é o cinema ou o organizador.
// Perfil verificado publica direto; os outros entram em análise (moderação).
// O horário digitado é o de Brasília.

import { useEffect, useState } from "react"
import { Loader2, Search, X } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import {
  EventsApiError,
  SHOWTIME_AUDIOS,
  SHOWTIME_FORMATS,
  cinemaApi,
  type Cinema,
  type EventCity,
  type MovieCardData,
  type NewShowtime,
} from "../events-api"

const INPUT =
  "w-full border-2 border-[#0B0B0D] bg-[#F5F1E8] px-2 py-1.5 text-sm text-[#0B0B0D] outline-none placeholder:text-[#0B0B0D]/45 focus:border-[#F2B705]"

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const t = useTranslations("Eventos")
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", k)
    return () => window.removeEventListener("keydown", k)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4" role="dialog" aria-modal>
      <div
        className="fl-sharp max-h-[92dvh] w-full max-w-lg overflow-y-auto border-2 border-[#0B0B0D] bg-[#15120E] p-4 text-[#F5F1E8]"
        style={{ boxShadow: "5px 5px 0 0 #F2B705" }}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-black uppercase tracking-[0.1em]">{title}</h2>
          <button type="button" onClick={onClose} aria-label={t("cnClose", "Fechar")} className="p-1 text-[#F5F1E8]/70 hover:text-[#F2B705]">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-[11px] font-black uppercase tracking-[0.08em] text-[#F5F1E8]/80">
      {label}
      {children}
    </label>
  )
}

function errMsg(e: unknown, fallback: string) {
  return e instanceof EventsApiError && e.message && e.message !== "save" ? e.message : fallback
}

/** Busca de filme: catálogo local e, se não achar, o Wikidata (pelo back). */
function MoviePicker({ value, onPick }: { value: MovieCardData | null; onPick: (m: MovieCardData | null) => void }) {
  const t = useTranslations("Eventos")
  const [q, setQ] = useState("")
  const [items, setItems] = useState<MovieCardData[]>([])
  const [busy, setBusy] = useState(false)
  const [searched, setSearched] = useState<"" | "local" | "remote">("")
  const term = q.trim()

  useEffect(() => {
    if (term.length < 2) {
      setItems([])
      setSearched("")
      return
    }
    const ctrl = new AbortController()
    const id = setTimeout(() => {
      setBusy(true)
      cinemaApi
        .search(term, false, ctrl.signal)
        .then((d) => {
          setItems(d.items)
          setSearched("local")
        })
        .catch(() => {})
        .finally(() => setBusy(false))
    }, 300)
    return () => {
      clearTimeout(id)
      ctrl.abort()
    }
  }, [term])

  const remote = () => {
    setBusy(true)
    cinemaApi
      .search(term, true)
      .then((d) => {
        setItems(d.items)
        setSearched("remote")
      })
      .catch(() => setSearched("remote"))
      .finally(() => setBusy(false))
  }

  if (value) {
    return (
      <div className="flex items-center justify-between gap-2 border-2 border-[#F2B705] bg-[#1D1810] px-2 py-1.5 text-sm font-bold">
        {value.title}
        <button type="button" onClick={() => onPick(null)} className="text-[11px] font-black uppercase text-[#F2B705]">
          {t("changeCity", "Trocar")}
        </button>
      </div>
    )
  }
  return (
    <div>
      <div className="flex items-center gap-2 border-2 border-[#0B0B0D] bg-[#F5F1E8] px-2 py-1.5 text-[#0B0B0D]">
        <Search className="h-4 w-4 shrink-0" aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength={80}
          placeholder={t("cnMoviePlaceholder", "Nome do filme")}
          className="w-full bg-transparent text-sm outline-none placeholder:text-[#0B0B0D]/50"
        />
        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      </div>
      {items.length > 0 && (
        <ul className="mt-1 flex max-h-52 flex-col overflow-y-auto border-2 border-[#0B0B0D]">
          {items.map((m) => (
            <li key={m.id_movie}>
              <button
                type="button"
                onClick={() => onPick(m)}
                className="w-full bg-[#1D1810] px-3 py-2 text-left text-xs font-bold hover:bg-[#F2B705] hover:text-[#0B0B0D]"
              >
                {m.title}
                <span className="ml-1 font-normal opacity-60">{(m.release_br || m.release_date || "").slice(0, 4)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {searched === "local" && !busy && (
        <button type="button" onClick={remote} className="mt-1 text-[11px] font-bold text-[#F2B705] underline-offset-2 hover:underline">
          {t("cnSearchWikidata", "Não achou? Buscar no Wikidata")}
        </button>
      )}
      {searched === "remote" && !busy && items.length === 0 && (
        <p className="mt-1 text-[11px] text-[#F5F1E8]/60">{t("cnNoMovie", "Nenhum filme com esse nome.")}</p>
      )}
    </div>
  )
}

export function ShowtimeForm({
  cinemas,
  initialCinema,
  initialMovie,
  onClose,
  onDone,
}: {
  cinemas: Cinema[]
  initialCinema?: number | null
  initialMovie?: MovieCardData | null
  onClose: () => void
  onDone: (pending: boolean) => void
}) {
  const t = useTranslations("Eventos")
  const [venue, setVenue] = useState<number | "">(initialCinema || (cinemas.length === 1 ? cinemas[0].id_venue : ""))
  const [movie, setMovie] = useState<MovieCardData | null>(initialMovie || null)
  const [date, setDate] = useState("")
  const [time, setTime] = useState("")
  const [format, setFormat] = useState<NewShowtime["format"]>("2d")
  const [audio, setAudio] = useState<NewShowtime["audio"]>("dublado")
  const [room, setRoom] = useState("")
  const [price, setPrice] = useState("")
  const [ticket, setTicket] = useState("")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState("")

  const fmtLabel: Record<string, string> = {
    "2d": "2D", "3d": "3D", imax: "IMAX", "4dx": "4DX", vip: "VIP", other: t("cnFmtOther", "Outro"),
  }
  const audioLabel: Record<string, string> = {
    dublado: t("cnDub", "Dublado"), legendado: t("cnSub", "Legendado"), nacional: t("cnNational", "Nacional"),
    original: t("cnOriginal", "Original sem legenda"),
  }

  const submit = async () => {
    setErr("")
    if (!venue || !movie || !date || !time) {
      setErr(t("cnFillAll", "Escolha cinema, filme, dia e hora."))
      return
    }
    setBusy(true)
    try {
      const r = await cinemaApi.addShowtime({
        id_movie: movie.id_movie,
        id_venue: Number(venue),
        // Horário de Brasília (o Brasil não tem horário de verão desde 2019).
        starts_at: `${date}T${time}:00-03:00`,
        format,
        audio,
        room: room.trim() || undefined,
        price_text: price.trim() || undefined,
        ticket_url: ticket.trim() || undefined,
      })
      onDone(r.pending)
    } catch (e) {
      setErr(errMsg(e, t("cnSaveFail", "Não deu para salvar. Tente de novo.")))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={t("cnAddShowtime", "Cadastrar sessão")} onClose={onClose}>
      <p className="mb-3 text-[11px] leading-relaxed text-[#F5F1E8]/65">
        {t(
          "cnAddShowtimeHint",
          "Para cinemas e organizadores. Perfis verificados publicam na hora; os outros passam por análise antes de aparecer."
        )}
      </p>
      <div className="flex flex-col gap-3">
        <Field label={t("cnCinema", "Cinema")}>
          <select value={venue} onChange={(e) => setVenue(e.target.value ? Number(e.target.value) : "")} className={INPUT}>
            <option value="">{t("cnPickCinema", "Escolha o cinema")}</option>
            {cinemas.map((c) => (
              <option key={c.id_venue} value={c.id_venue}>
                {c.name}
                {c.moderation === "pending" ? ` (${t("cnPending", "em análise")})` : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("cnMovie", "Filme")}>
          <MoviePicker value={movie} onPick={setMovie} />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label={t("cnDay", "Dia")}>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={INPUT} />
          </Field>
          <Field label={t("cnTimeBrt", "Hora (Brasília)")}>
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={INPUT} />
          </Field>
          <Field label={t("cnFormat", "Formato")}>
            <select value={format} onChange={(e) => setFormat(e.target.value as NewShowtime["format"])} className={INPUT}>
              {SHOWTIME_FORMATS.map((f) => (
                <option key={f} value={f}>
                  {fmtLabel[f]}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("cnAudio", "Áudio")}>
            <select value={audio} onChange={(e) => setAudio(e.target.value as NewShowtime["audio"])} className={INPUT}>
              {SHOWTIME_AUDIOS.map((a) => (
                <option key={a} value={a}>
                  {audioLabel[a]}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("cnRoom", "Sala (opcional)")}>
            <input value={room} onChange={(e) => setRoom(e.target.value)} maxLength={40} className={INPUT} />
          </Field>
          <Field label={t("cnPrice", "Preço (opcional)")}>
            <input value={price} onChange={(e) => setPrice(e.target.value)} maxLength={120} placeholder="R$ 30" className={INPUT} />
          </Field>
        </div>
        <Field label={t("cnTicket", "Link do ingresso (opcional)")}>
          <input value={ticket} onChange={(e) => setTicket(e.target.value)} maxLength={500} placeholder="https://" className={INPUT} />
        </Field>
        {err && <p className="text-xs font-bold text-[#F87171]">{err}</p>}
        <button
          type="button"
          disabled={busy}
          onClick={submit}
          className="border-2 border-[#0B0B0D] bg-[#F2B705] px-3 py-2 text-xs font-black uppercase text-[#0B0B0D] disabled:opacity-60"
          style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}
        >
          {busy ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : t("cnSave", "Salvar sessão")}
        </button>
      </div>
    </Modal>
  )
}

export function CinemaForm({ city, onClose, onDone }: { city: EventCity; onClose: () => void; onDone: (pending: boolean) => void }) {
  const t = useTranslations("Eventos")
  const [name, setName] = useState("")
  const [address, setAddress] = useState("")
  const [bairro, setBairro] = useState("")
  const [website, setWebsite] = useState("")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState("")
  const submit = async () => {
    setErr("")
    if (name.trim().length < 3) {
      setErr(t("cnNameShort", "Nome do cinema muito curto."))
      return
    }
    setBusy(true)
    try {
      const r = await cinemaApi.addCinema({
        city: city.cod_municipio,
        name: name.trim(),
        address: address.trim() || undefined,
        bairro: bairro.trim() || undefined,
        website: website.trim() || undefined,
      })
      onDone(r.pending)
    } catch (e) {
      setErr(errMsg(e, t("cnSaveFail", "Não deu para salvar. Tente de novo.")))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal title={t("cnAddCinema", "Cadastrar cinema")} onClose={onClose}>
      <p className="mb-3 text-[11px] text-[#F5F1E8]/65">
        {city.nome} · {city.uf}
      </p>
      <div className="flex flex-col gap-3">
        <Field label={t("cnCinemaName", "Nome do cinema")}>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={240} className={INPUT} />
        </Field>
        <Field label={t("cnAddress", "Endereço (opcional)")}>
          <input value={address} onChange={(e) => setAddress(e.target.value)} maxLength={400} className={INPUT} />
        </Field>
        <Field label={t("cnBairro", "Bairro (opcional)")}>
          <input value={bairro} onChange={(e) => setBairro(e.target.value)} maxLength={160} className={INPUT} />
        </Field>
        <Field label={t("cnWebsite", "Site (opcional)")}>
          <input value={website} onChange={(e) => setWebsite(e.target.value)} maxLength={300} placeholder="https://" className={INPUT} />
        </Field>
        {err && <p className="text-xs font-bold text-[#F87171]">{err}</p>}
        <button
          type="button"
          disabled={busy}
          onClick={submit}
          className="border-2 border-[#0B0B0D] bg-[#F2B705] px-3 py-2 text-xs font-black uppercase text-[#0B0B0D] disabled:opacity-60"
          style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}
        >
          {busy ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : t("cnSaveCinema", "Salvar cinema")}
        </button>
      </div>
    </Modal>
  )
}
