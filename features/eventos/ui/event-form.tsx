"use client"

// Eventos (E7) — formulário de cadastro/edição de evento. Hora digitada =
// horário de Brasília (-03:00, sem horário de verão desde 2019). Capa só pelo
// upload próprio. Se o back achar parecidos na cidade, mostra a lista antes e
// só envia de novo quando a pessoa confirma que é outro evento.

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { ImagePlus, Loader2, Plus, Trash2, X } from "lucide-react"
import { useLocale, useTranslations } from "@/components/i18n/I18nProvider"
import { EVENT_CATEGORIES } from "@/features/eventos/eventCategories"
import { EventsApiError, formatWhen, type EventCity } from "@/features/eventos/events-api"
import { CityPicker } from "@/features/eventos/ui/events-browser"
import {
  AGE_RATINGS,
  submitApi,
  type DuplicateCandidate,
  type EditPayload,
  type EventInput,
  type SeriesHit,
  type SubmitResult,
  type Venue,
} from "@/features/eventos/submit-api"

const field =
  "w-full border-2 border-[#F5F1E8]/15 bg-[#15120E] px-3 py-2 text-sm text-[#F5F1E8] placeholder:text-[#F5F1E8]/35 focus:border-[#F2B705] focus:outline-none"
const label = "mb-1 block text-[11px] font-black uppercase tracking-[0.12em] text-[#F5F1E8]/70"

type Row = { date: string; start: string; end: string }

/** ISO → data/hora de Brasília para os campos. */
function toLocal(iso: string | null): { date: string; time: string } {
  if (!iso) return { date: "", time: "" }
  const d = new Date(new Date(iso).getTime() - 3 * 3600_000)
  return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16) }
}

function rowsToOccurrences(rows: Row[]) {
  return rows
    .filter((r) => r.date && r.start)
    .map((r) => {
      const starts_at = `${r.date}T${r.start}:00-03:00`
      let ends_at: string | null = null
      if (r.end) {
        // Término antes do começo = passa da meia-noite (termina no dia seguinte).
        const endDate = r.end <= r.start ? new Date(new Date(`${r.date}T12:00:00-03:00`).getTime() + 86400_000).toISOString().slice(0, 10) : r.date
        ends_at = `${endDate}T${r.end}:00-03:00`
      }
      return { starts_at, ends_at }
    })
}

export type FormDone = { id_event: number; pending: boolean }

export function EventForm({ initial, onDone }: { initial?: EditPayload; onDone: (r: FormDone) => void }) {
  const t = useTranslations("Eventos")
  const locale = useLocale()
  const ev = initial?.event
  const [city, setCity] = useState<EventCity | null>(
    ev ? { cod_municipio: ev.cod_municipio, nome: ev.municipio, uf: ev.uf } : null
  )
  const [title, setTitle] = useState(ev?.title || "")
  const [category, setCategory] = useState(ev?.category || "")
  const [description, setDescription] = useState(ev?.description || "")
  const [rows, setRows] = useState<Row[]>(() => {
    if (initial?.occurrences?.length) {
      return initial.occurrences.map((o) => {
        const s = toLocal(o.starts_at)
        return { date: s.date, start: s.time, end: o.ends_at ? toLocal(o.ends_at).time : "" }
      })
    }
    return [{ date: "", start: "", end: "" }]
  })
  const [venue, setVenue] = useState<Venue | null>(
    ev?.id_venue ? { id_venue: ev.id_venue, name: ev.venue_name || "", address: ev.venue_address, bairro: ev.venue_bairro, kind: "venue" } : null
  )
  const [venueQ, setVenueQ] = useState("")
  const [venueHits, setVenueHits] = useState<Venue[]>([])
  const [newVenue, setNewVenue] = useState(false)
  const [vName, setVName] = useState("")
  const [vAddress, setVAddress] = useState("")
  const [vBairro, setVBairro] = useState("")
  const [vCep, setVCep] = useState("")
  const [isFree, setIsFree] = useState<boolean | null>(ev ? ev.is_free : null)
  const [priceText, setPriceText] = useState(ev?.is_free ? "" : ev?.price_text || "")
  const [priceMin, setPriceMin] = useState(ev?.price_min_cents && !ev.is_free ? String(ev.price_min_cents / 100) : "")
  const [ticketUrl, setTicketUrl] = useState(ev?.ticket_url || "")
  const [siteUrl, setSiteUrl] = useState(ev?.site_url || "")
  const [imageUrl, setImageUrl] = useState<string | null>(ev?.image_url || null)
  const [uploading, setUploading] = useState(false)
  const [age, setAge] = useState(ev?.age_rating || "")
  const [organizer, setOrganizer] = useState(ev?.organizer_name || "")
  const [edition, setEdition] = useState(ev?.edition_label || "")
  const [series, setSeries] = useState<SeriesHit | null>(
    ev?.id_series ? { id_series: ev.id_series, slug: "", name: ev.series_name || "", category: ev.category } : null
  )
  const [seriesQ, setSeriesQ] = useState(ev?.pending_series_name || "")
  const [seriesHits, setSeriesHits] = useState<SeriesHit[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dups, setDups] = useState<DuplicateCandidate[] | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const cats = useMemo(() => EVENT_CATEGORIES.filter((c) => !c.virtual), [])

  // Locais conhecidos da cidade (busca com atraso curto).
  useEffect(() => {
    if (!city || venue || newVenue) return
    const q = venueQ.trim()
    const h = setTimeout(() => {
      submitApi.venues(city.cod_municipio, q).then((r) => setVenueHits(r.venues)).catch(() => setVenueHits([]))
    }, 250)
    return () => clearTimeout(h)
  }, [city, venueQ, venue, newVenue])

  useEffect(() => {
    if (series) return
    const q = seriesQ.trim()
    if (q.length < 2) {
      setSeriesHits([])
      return
    }
    const h = setTimeout(() => {
      submitApi.series(q).then((r) => setSeriesHits(r.series)).catch(() => setSeriesHits([]))
    }, 250)
    return () => clearTimeout(h)
  }, [seriesQ, series])

  async function pickFile(f: File | undefined) {
    if (!f) return
    setUploading(true)
    setError(null)
    try {
      setImageUrl(await submitApi.uploadCover(f))
    } catch (e) {
      setError(e instanceof EventsApiError ? e.message : t("subUploadFail", "Não foi possível enviar a imagem."))
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ""
    }
  }

  function payload(confirm: boolean): EventInput | string {
    if (!city) return t("subNeedCity", "Escolha a cidade.")
    if (!title.trim()) return t("subNeedTitle", "Dê um nome ao evento.")
    if (!category) return t("subNeedCategory", "Escolha a categoria.")
    const occurrences = rowsToOccurrences(rows)
    if (!occurrences.length) return t("subNeedDate", "Informe a data e o horário de início.")
    if (!venue && !vName.trim()) return t("subNeedVenue", "Escolha ou cadastre o local.")
    return {
      title: title.trim(),
      category,
      description: description.trim(),
      occurrences,
      city: city.cod_municipio,
      ...(venue
        ? { id_venue: venue.id_venue }
        : { venue_name: vName.trim(), venue_address: vAddress.trim(), venue_bairro: vBairro.trim(), venue_cep: vCep.trim() }),
      is_free: isFree,
      price_text: priceText.trim(),
      price_min: priceMin.trim(),
      ticket_url: ticketUrl.trim(),
      site_url: siteUrl.trim(),
      image_url: imageUrl,
      age_rating: age || null,
      organizer_name: organizer.trim(),
      edition_label: edition.trim(),
      id_series: series?.id_series || null,
      series_name: series ? "" : seriesQ.trim(),
      ...(ev ? { status: ev.status } : {}),
      confirm_not_duplicate: confirm,
    }
  }

  async function submit(confirm = false) {
    const body = payload(confirm)
    if (typeof body === "string") {
      setError(body)
      return
    }
    setBusy(true)
    setError(null)
    try {
      const r: SubmitResult = ev ? await submitApi.update(ev.id_event, body) : await submitApi.create(body)
      if (r.needs_confirm) {
        setDups(r.candidates)
        return
      }
      setDups(null)
      onDone({ id_event: r.id_event, pending: r.pending })
    } catch (e) {
      setError(e instanceof EventsApiError && e.message !== "save" ? e.message : t("subSaveFail", "Não foi possível salvar. Tente de novo."))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        void submit(false)
      }}
    >
      {/* Cidade */}
      <div>
        <span className={label}>{t("subCity", "Cidade")}</span>
        {city ? (
          <div className="flex items-center justify-between border-2 border-[#F5F1E8]/15 bg-[#15120E] px-3 py-2 text-sm">
            <span className="font-bold">
              {city.nome} — {city.uf}
            </span>
            <button
              type="button"
              className="text-[11px] font-black uppercase text-[#F2B705]"
              onClick={() => {
                setCity(null)
                setVenue(null)
              }}
            >
              {t("subChange", "Trocar")}
            </button>
          </div>
        ) : (
          <CityPicker onPick={(c) => setCity(c)} />
        )}
      </div>

      <div>
        <label className={label} htmlFor="ev-title">{t("subTitle", "Nome do evento")}</label>
        <input id="ev-title" className={field} value={title} maxLength={300} onChange={(e) => setTitle(e.target.value)} />
      </div>

      <div>
        <span className={label}>{t("subCategory", "Categoria")}</span>
        <div className="flex flex-wrap gap-2">
          {cats.map((c) => {
            const on = category === c.key
            return (
              <button
                key={c.key}
                type="button"
                aria-pressed={on}
                onClick={() => setCategory(c.key)}
                className={`border-2 px-2.5 py-1 text-[11px] font-black uppercase ${on ? "text-[#0B0B0D]" : "border-[#F5F1E8]/15 text-[#F5F1E8]/75"}`}
                style={on ? { background: c.color, borderColor: c.color } : undefined}
              >
                {t(`cat_${c.key}`, c.label)}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <label className={label} htmlFor="ev-desc">{t("subDescription", "Sobre o evento")}</label>
        <textarea
          id="ev-desc"
          className={`${field} min-h-[120px]`}
          value={description}
          maxLength={5000}
          placeholder={t("subDescriptionPh", "O que vai ter, para quem é, como chegar…")}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      {/* Datas */}
      <div>
        <span className={label}>{t("subDates", "Datas e horários (horário de Brasília)")}</span>
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-[1fr_auto_auto_auto] items-end gap-2">
              <input
                type="date"
                aria-label={t("subDate", "Data")}
                className={field}
                value={r.date}
                onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, date: e.target.value } : x)))}
              />
              <input
                type="time"
                aria-label={t("subStart", "Início")}
                className={`${field} w-[6.5rem]`}
                value={r.start}
                onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))}
              />
              <input
                type="time"
                aria-label={t("subEnd", "Término (opcional)")}
                title={t("subEnd", "Término (opcional)")}
                className={`${field} w-[6.5rem]`}
                value={r.end}
                onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))}
              />
              <button
                type="button"
                aria-label={t("subRemoveDate", "Tirar esta data")}
                disabled={rows.length === 1}
                onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
                className="p-2 text-[#F5F1E8]/60 hover:text-[#E8505B] disabled:opacity-30"
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </button>
            </div>
          ))}
        </div>
        <p className="mt-1 text-[11px] text-[#F5F1E8]/50">{t("subDatesHint", "Início e término; se terminar depois da meia-noite, vale o dia seguinte.")}</p>
        {rows.length < 30 && (
          <button
            type="button"
            onClick={() => setRows((rs) => [...rs, { date: "", start: rs[rs.length - 1]?.start || "", end: rs[rs.length - 1]?.end || "" }])}
            className="mt-2 inline-flex items-center gap-1 text-[11px] font-black uppercase text-[#F2B705]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden /> {t("subAddDate", "Outra data")}
          </button>
        )}
      </div>

      {/* Local */}
      <div>
        <span className={label}>{t("subVenue", "Local")}</span>
        {!city ? (
          <p className="text-xs text-[#F5F1E8]/50">{t("subVenueNeedCity", "Escolha a cidade primeiro.")}</p>
        ) : venue ? (
          <div className="flex items-center justify-between border-2 border-[#F5F1E8]/15 bg-[#15120E] px-3 py-2 text-sm">
            <span>
              <b>{venue.name}</b>
              {venue.address ? <span className="text-[#F5F1E8]/60"> — {venue.address}</span> : null}
            </span>
            <button type="button" className="text-[11px] font-black uppercase text-[#F2B705]" onClick={() => setVenue(null)}>
              {t("subChange", "Trocar")}
            </button>
          </div>
        ) : newVenue ? (
          <div className="grid gap-2 sm:grid-cols-2">
            <input className={field} placeholder={t("subVenueName", "Nome do local")} value={vName} maxLength={240} onChange={(e) => setVName(e.target.value)} />
            <input className={field} placeholder={t("subVenueAddress", "Endereço")} value={vAddress} maxLength={400} onChange={(e) => setVAddress(e.target.value)} />
            <input className={field} placeholder={t("subVenueBairro", "Bairro")} value={vBairro} maxLength={160} onChange={(e) => setVBairro(e.target.value)} />
            <input className={field} placeholder={t("subVenueCep", "CEP")} value={vCep} maxLength={9} inputMode="numeric" onChange={(e) => setVCep(e.target.value)} />
            <button type="button" className="text-left text-[11px] font-black uppercase text-[#F2B705]" onClick={() => setNewVenue(false)}>
              {t("subVenueSearchBack", "Procurar um local já cadastrado")}
            </button>
          </div>
        ) : (
          <div>
            <input
              className={field}
              placeholder={t("subVenueSearch", "Procure o local (teatro, praça, bar…)")}
              value={venueQ}
              onChange={(e) => setVenueQ(e.target.value)}
            />
            {venueHits.length > 0 && (
              <ul className="mt-1 max-h-52 overflow-auto border-2 border-[#F5F1E8]/10">
                {venueHits.map((v) => (
                  <li key={v.id_venue}>
                    <button
                      type="button"
                      onClick={() => setVenue(v)}
                      className="w-full px-3 py-2 text-left text-sm hover:bg-[#F2B705]/10"
                    >
                      <b>{v.name}</b>
                      {v.bairro ? <span className="text-[#F5F1E8]/55"> — {v.bairro}</span> : null}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              className="mt-2 text-[11px] font-black uppercase text-[#F2B705]"
              onClick={() => {
                setNewVenue(true)
                setVName(venueQ.trim())
              }}
            >
              + {t("subVenueNew", "O local não está na lista")}
            </button>
          </div>
        )}
      </div>

      {/* Preço */}
      <div>
        <span className={label}>{t("subPrice", "Entrada")}</span>
        <div className="flex flex-wrap gap-2">
          {([
            [true, t("subFree", "Grátis")],
            [false, t("subPaid", "Pago")],
            [null, t("subPriceUnknown", "Não sei")],
          ] as const).map(([v, l]) => (
            <button
              key={String(v)}
              type="button"
              aria-pressed={isFree === v}
              onClick={() => setIsFree(v)}
              className={`border-2 px-3 py-1 text-[11px] font-black uppercase ${isFree === v ? "border-[#F2B705] bg-[#F2B705] text-[#0B0B0D]" : "border-[#F5F1E8]/15 text-[#F5F1E8]/75"}`}
            >
              {l}
            </button>
          ))}
        </div>
        {isFree === false && (
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <input className={field} placeholder={t("subPriceText", "Valores (ex.: R$ 40 inteira, R$ 20 meia)")} value={priceText} maxLength={160} onChange={(e) => setPriceText(e.target.value)} />
            <input className={field} placeholder={t("subPriceMin", "Menor preço em R$ (opcional)")} value={priceMin} inputMode="decimal" onChange={(e) => setPriceMin(e.target.value)} />
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="ev-ticket">{t("subTicketUrl", "Link do ingresso")}</label>
          <input id="ev-ticket" className={field} placeholder="https://" value={ticketUrl} onChange={(e) => setTicketUrl(e.target.value)} />
        </div>
        <div>
          <label className={label} htmlFor="ev-site">{t("subSiteUrl", "Site ou rede social")}</label>
          <input id="ev-site" className={field} placeholder="https://" value={siteUrl} onChange={(e) => setSiteUrl(e.target.value)} />
        </div>
        <div>
          <label className={label} htmlFor="ev-org">{t("subOrganizer", "Quem organiza")}</label>
          <input id="ev-org" className={field} value={organizer} maxLength={240} onChange={(e) => setOrganizer(e.target.value)} />
        </div>
        <div>
          <label className={label} htmlFor="ev-age">{t("subAge", "Classificação indicativa")}</label>
          <select id="ev-age" className={field} value={age} onChange={(e) => setAge(e.target.value)}>
            <option value="">{t("subAgeNone", "Não informada")}</option>
            {AGE_RATINGS.map((a) => (
              <option key={a} value={a}>
                {a === "L" ? t("subAgeL", "Livre") : t("subAgeN", "{n} anos").replace("{n}", a)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Capa */}
      <div>
        <span className={label}>{t("subCover", "Imagem de capa (opcional)")}</span>
        <div className="flex items-center gap-3">
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt="" className="h-20 w-32 border-2 border-[#F5F1E8]/15 object-cover" />
          ) : null}
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 border-2 border-[#F5F1E8]/25 px-3 py-1.5 text-[11px] font-black uppercase hover:border-[#F2B705]"
          >
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <ImagePlus className="h-3.5 w-3.5" aria-hidden />}
            {imageUrl ? t("subCoverChange", "Trocar imagem") : t("subCoverPick", "Escolher imagem")}
          </button>
          {imageUrl && (
            <button type="button" aria-label={t("subCoverRemove", "Tirar imagem")} onClick={() => setImageUrl(null)} className="p-1 text-[#F5F1E8]/60">
              <X className="h-4 w-4" aria-hidden />
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void pickFile(e.target.files?.[0])} />
        </div>
      </div>

      {/* Série */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <span className={label}>{t("subSeries", "Faz parte de um evento que se repete? (opcional)")}</span>
          {series ? (
            <div className="flex items-center justify-between border-2 border-[#F5F1E8]/15 bg-[#15120E] px-3 py-2 text-sm">
              <b>{series.name}</b>
              <button type="button" className="text-[11px] font-black uppercase text-[#F2B705]" onClick={() => setSeries(null)}>
                {t("subChange", "Trocar")}
              </button>
            </div>
          ) : (
            <>
              <input
                className={field}
                placeholder={t("subSeriesPh", "Ex.: Festival de Jazz da Praia")}
                value={seriesQ}
                maxLength={240}
                onChange={(e) => setSeriesQ(e.target.value)}
              />
              {seriesHits.length > 0 && (
                <ul className="mt-1 border-2 border-[#F5F1E8]/10">
                  {seriesHits.map((s) => (
                    <li key={s.id_series}>
                      <button type="button" onClick={() => setSeries(s)} className="w-full px-3 py-1.5 text-left text-sm hover:bg-[#F2B705]/10">
                        {s.name}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
        <div>
          <label className={label} htmlFor="ev-edition">{t("subEdition", "Edição (opcional)")}</label>
          <input id="ev-edition" className={field} placeholder={t("subEditionPh", "Ex.: 2027, 10ª edição")} value={edition} maxLength={80} onChange={(e) => setEdition(e.target.value)} />
        </div>
      </div>

      {dups && (
        <div className="border-2 border-[#F2B705] bg-[#F2B705]/10 p-4" role="alert">
          <p className="text-sm font-black">{t("subDupTitle", "Parece que este evento já está na agenda:")}</p>
          <ul className="mt-2 space-y-1 text-sm">
            {dups.map((d) => (
              <li key={d.id_event}>
                <Link href={`/eventos/${d.id_event}`} target="_blank" className="font-bold text-[#F2B705] underline">
                  {d.title}
                </Link>
                <span className="text-[#F5F1E8]/60">
                  {d.venue_name ? ` — ${d.venue_name}` : ""}
                  {d.next_at ? ` — ${formatWhen(d.next_at, locale)}` : ""}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-[#F5F1E8]/70">
            {t("subDupHint", "Se for outro evento, envie mesmo assim: a equipe confere antes de publicar.")}
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void submit(true)}
            className="mt-3 border-2 border-[#F2B705] px-3 py-1.5 text-[11px] font-black uppercase text-[#F2B705] hover:bg-[#F2B705]/10"
          >
            {t("subDupConfirm", "É outro evento, enviar")}
          </button>
        </div>
      )}

      {error && <p className="text-sm font-bold text-[#E8505B]" role="alert">{error}</p>}

      <button
        type="submit"
        disabled={busy || uploading}
        className="inline-flex items-center gap-2 border-2 border-[#0B0B0D] bg-[#F2B705] px-5 py-2.5 text-sm font-black uppercase text-[#0B0B0D] disabled:opacity-60"
        style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}
      >
        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {ev ? t("subSave", "Salvar alterações") : t("subSend", "Enviar evento")}
      </button>
      <p className="text-[11px] text-[#F5F1E8]/50">
        {t("subModerationNote", "Eventos de perfis verificados entram direto; os outros passam pela equipe antes de aparecer.")}
      </p>
    </form>
  )
}
