"use client"

// /eventos/filme/[id] — a ficha de um filme (Cinema, fatia E6). Ficha do
// Wikidata (CC0), cartaz só de licença livre com crédito (senão capa gerada),
// sessões cadastradas na cidade e as ações: quero ver / vi / favorito / nota /
// resenha com marca de spoiler.
//
// ⚠️ "Vi" é só sim/não: a tela nunca pergunta nem mostra ONDE ou QUANDO a
// pessoa assistiu. Resenha com spoiler vem oculta do back até quem lê pedir.

import { useCallback, useEffect, useState } from "react"
import { AlertCircle, Check, Eye, EyeOff, Heart, Loader2, Star } from "lucide-react"
import { PageBackLink } from "@/components/tabloide"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import {
  EventsApiError,
  cinemaApi,
  readSavedCity,
  type MovieDetail,
  type MovieMe,
  type MovieReview,
  type MovieSocialResult,
} from "@/features/eventos/events-api"
import { ClassindBadge, MovieCover, useReleaseLabel } from "@/features/eventos/ui/movie-card"
import { ShowtimeRow } from "@/features/eventos/ui/cinema-browser"
import { MovieTrailer } from "@/features/eventos/ui/movie-trailer"

const SHADOW = { boxShadow: "3px 3px 0 0 #0B0B0D" }

function Toggle({ on, onClick, icon, label, busy }: { on: boolean; onClick: () => void; icon: React.ReactNode; label: string; busy?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={busy}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 border-2 border-[#0B0B0D] px-3 py-2 text-[11px] font-black uppercase disabled:opacity-60 ${
        on ? "bg-[#F2B705] text-[#0B0B0D]" : "bg-[#15120E] text-[#F5F1E8] hover:bg-[#1D1810]"
      }`}
      style={SHADOW}
    >
      {icon}
      {label}
    </button>
  )
}

function Stars({ value, onPick, size = "h-6 w-6" }: { value: number; onPick?: (n: number) => void; size?: string }) {
  return (
    <span className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => {
        const Icon = <Star className={`${size} ${n <= value ? "fill-[#F2B705] text-[#F2B705]" : "text-[#F5F1E8]/35"}`} />
        return onPick ? (
          <button key={n} type="button" onClick={() => onPick(n)} aria-label={`${n}`} className="p-0.5">
            {Icon}
          </button>
        ) : (
          <span key={n}>{Icon}</span>
        )
      })}
    </span>
  )
}

function ReviewItem({ r, onReveal }: { r: MovieReview; onReveal: () => void }) {
  const t = useTranslations("Eventos")
  return (
    <li className="border-b border-[#F5F1E8]/10 py-3 last:border-0">
      <div className="flex items-center gap-2">
        {r.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={r.avatar_url} alt="" className="h-7 w-7 rounded-full object-cover" />
        ) : (
          <span className="h-7 w-7 rounded-full bg-[#1D1810]" />
        )}
        <span className="text-xs font-black">{r.display_name}</span>
        <Stars value={r.rating} size="h-3.5 w-3.5" />
      </div>
      {r.spoiler && r.review === null ? (
        <button
          type="button"
          onClick={onReveal}
          className="mt-2 inline-flex items-center gap-1.5 border-2 border-dashed border-[#F2B705]/60 px-2 py-1 text-[11px] font-bold text-[#F2B705]"
        >
          <EyeOff className="h-3.5 w-3.5" aria-hidden />
          {t("cnSpoilerHidden", "Resenha com spoiler — toque para mostrar")}
        </button>
      ) : (
        <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[#F5F1E8]/85">
          {r.spoiler && (
            <span className="mr-1.5 border border-[#F2B705] px-1 text-[10px] font-black uppercase text-[#F2B705]">{t("cnSpoilerTag", "spoiler")}</span>
          )}
          {r.review}
        </p>
      )}
    </li>
  )
}

export function MovieDetailView({ id }: { id: string }) {
  const t = useTranslations("Eventos")
  const release = useReleaseLabel()
  const [d, setD] = useState<MovieDetail | null>(null)
  const [state, setState] = useState<"loading" | "ready" | "notfound" | "off" | "error">("loading")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState("")
  const [rating, setRating] = useState(0)
  const [text, setText] = useState("")
  const [spoiler, setSpoiler] = useState(false)
  const [editing, setEditing] = useState(false)
  const [reviews, setReviews] = useState<MovieReview[]>([])
  const [spoilers, setSpoilers] = useState(false)
  const [more, setMore] = useState(false)
  const [page, setPage] = useState(0)

  useEffect(() => {
    const ctrl = new AbortController()
    cinemaApi
      .movie(id, readSavedCity()?.cod_municipio ?? null, ctrl.signal)
      .then((x) => {
        setD(x)
        setState("ready")
        setRating(x.me?.rating ?? 0)
        setText(x.me?.review ?? "")
        setSpoiler(!!x.me?.review_spoiler)
      })
      .catch((e) => {
        if (ctrl.signal.aborted) return
        const s = e instanceof EventsApiError ? e.status : 0
        setState(s === 404 || s === 400 ? "notfound" : s === 403 ? "off" : "error")
      })
    return () => ctrl.abort()
  }, [id])

  const loadReviews = useCallback(
    (p: number, withSpoilers: boolean) => {
      cinemaApi
        .reviews(id, p, withSpoilers)
        .then((r) => {
          setReviews((prev) => (p === 0 ? r.items : [...prev, ...r.items]))
          setMore(r.hasMore)
          setPage(p)
        })
        .catch(() => {})
    },
    [id]
  )
  useEffect(() => {
    loadReviews(0, spoilers)
  }, [loadReviews, spoilers])

  const apply = (r: MovieSocialResult) => setD((x) => (x ? { ...x, me: r.me, counts: r.counts } : x))

  const act = async (fn: () => Promise<MovieSocialResult>) => {
    if (!getToken()) {
      window.location.href = `/login?next=${encodeURIComponent(`/eventos/filme/${id}`)}`
      return
    }
    setBusy(true)
    setErr("")
    try {
      apply(await fn())
    } catch (e) {
      setErr(e instanceof EventsApiError && e.message !== "save" ? e.message : t("cnSaveFail", "Não deu para salvar. Tente de novo."))
    } finally {
      setBusy(false)
    }
  }

  const mid = d?.movie.id_movie ?? 0
  const me: MovieMe | null = d?.me ?? null
  const toggle = (patch: Partial<Pick<MovieMe, "want" | "watched" | "favorite" | "showcase_hidden">>) =>
    act(() => cinemaApi.interaction(mid, patch))

  const unwatch = () => {
    if (me?.rating && !window.confirm(t("cnUnwatchConfirm", "Desmarcar \"vi\" apaga sua nota e resenha. Continuar?"))) return
    void toggle({ watched: false })
  }

  const saveReview = async () => {
    if (!rating) {
      setErr(t("cnPickRating", "Escolha uma nota de 1 a 5."))
      return
    }
    await act(async () => {
      const r = await cinemaApi.review(mid, rating, text.trim(), spoiler)
      setEditing(false)
      loadReviews(0, spoilers)
      return r
    })
  }

  const removeReview = () =>
    act(async () => {
      const r = await cinemaApi.deleteReview(mid)
      setRating(0)
      setText("")
      setSpoiler(false)
      loadReviews(0, spoilers)
      return r
    })

  if (state === "loading") {
    return (
      <Shell>
        <Loader2 className="mt-10 h-6 w-6 animate-spin text-[#F2B705]" />
      </Shell>
    )
  }
  if (state !== "ready" || !d) {
    return (
      <Shell>
        <p className="mt-8 flex items-center gap-2 text-sm">
          <AlertCircle className="h-4 w-4 text-[#F2B705]" />
          {state === "notfound"
            ? t("cnMovieNotFound", "Filme não encontrado.")
            : state === "off"
              ? t("offDesc", "Eventos ainda não estão disponíveis.")
              : t("cnLoadFail", "Não deu para carregar o cinema agora.")}
        </p>
      </Shell>
    )
  }

  const m = d.movie
  const avg = d.counts.rating_avg != null ? Number(d.counts.rating_avg) : null
  const wikidataUrl = m.wikidata_id ? `https://www.wikidata.org/wiki/${m.wikidata_id}` : null
  const posterPage = m.poster_page_url && /^https:\/\//.test(m.poster_page_url) ? m.poster_page_url : null

  return (
    <Shell>
      <div className="mt-5 grid gap-5 md:grid-cols-[220px_1fr]">
        <div className="w-40 md:w-full">
          <div className="border-2 border-[#0B0B0D]" style={{ boxShadow: "4px 4px 0 0 #F2B705" }}>
            <MovieCover title={m.title} genres={m.genres} poster={m.poster_url} big />
          </div>
          {m.poster_url && m.poster_credit && (
            <p className="mt-1.5 text-[10px] leading-snug text-[#F5F1E8]/50">
              {t("cnPoster", "Cartaz")}:{" "}
              {posterPage ? (
                <a href={posterPage} target="_blank" rel="noopener noreferrer" className="underline">
                  {m.poster_credit}
                </a>
              ) : (
                m.poster_credit
              )}
              {m.poster_license ? ` · ${m.poster_license}` : ""}
            </p>
          )}
        </div>
        <div className="min-w-0">
          <h1 className="fl-display text-2xl font-black uppercase leading-tight md:text-3xl">{m.title}</h1>
          {m.title_original && m.title_original !== m.title && (
            <p className="mt-1 text-xs italic text-[#F5F1E8]/60">{m.title_original}</p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#F5F1E8]/75">
            <ClassindBadge value={m.classind} />
            {m.duration_min && <span>{m.duration_min} min</span>}
            {m.genres.length > 0 && <span>{m.genres.join(" · ")}</span>}
          </div>
          <p className="mt-1 text-xs font-bold text-[#F2B705]">{release(m)}</p>
          {m.directors.length > 0 && (
            <p className="mt-3 text-xs">
              <span className="font-black uppercase text-[#F5F1E8]/60">{t("cnDirection", "Direção")}: </span>
              {m.directors.join(", ")}
            </p>
          )}
          {m.cast_names.length > 0 && (
            <p className="mt-1 text-xs">
              <span className="font-black uppercase text-[#F5F1E8]/60">{t("cnCast", "Elenco")}: </span>
              {m.cast_names.join(", ")}
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#F5F1E8]/70">
            {avg != null && d.counts.rating_count > 0 && (
              <span className="inline-flex items-center gap-1 font-black text-[#F2B705]">
                <Star className="h-3.5 w-3.5 fill-[#F2B705]" /> {avg.toFixed(1)} ({d.counts.rating_count})
              </span>
            )}
            <span>{t("cnCountWatched", "{n} viram").replace("{n}", String(d.counts.watched))}</span>
            <span>{t("cnCountWant", "{n} querem ver").replace("{n}", String(d.counts.want))}</span>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Toggle
              on={!!me?.want}
              busy={busy || !!me?.watched}
              onClick={() => toggle({ want: !me?.want })}
              icon={<Eye className="h-3.5 w-3.5" />}
              label={t("cnWant", "Quero ver")}
            />
            <Toggle
              on={!!me?.watched}
              busy={busy}
              onClick={() => (me?.watched ? unwatch() : toggle({ watched: true }))}
              icon={<Check className="h-3.5 w-3.5" />}
              label={t("cnWatched", "Vi")}
            />
            <Toggle
              on={!!me?.favorite}
              busy={busy}
              onClick={() => toggle({ favorite: !me?.favorite })}
              icon={<Heart className={`h-3.5 w-3.5 ${me?.favorite ? "fill-[#0B0B0D]" : ""}`} />}
              label={t("cnFavorite", "Favorito")}
            />
          </div>
          <p className="mt-2 text-[10px] text-[#F5F1E8]/50">
            {t("cnPrivacyNote", "Marcar \"vi\" não registra onde nem quando você assistiu.")}
          </p>
          {me?.watched && (
            <label className="mt-2 flex items-center gap-2 text-[11px] text-[#F5F1E8]/75">
              <input
                type="checkbox"
                checked={!me.showcase_hidden}
                onChange={(e) => toggle({ showcase_hidden: !e.target.checked })}
                className="h-4 w-4 accent-[#F2B705]"
              />
              {t("cnShowInShowcase", "Mostrar na minha vitrine Experiências (se ela estiver ligada)")}
            </label>
          )}
          {err && <p className="mt-2 text-xs font-bold text-[#F87171]">{err}</p>}
        </div>
      </div>

      <MovieTrailer id={m.trailer_youtube_id} title={m.title} />

      {/* Avaliação */}
      {me?.watched && (
        <section className="mt-8 border-2 border-[#0B0B0D] bg-[#15120E] p-4" style={SHADOW}>
          <h2 className="text-[13px] font-black uppercase tracking-[0.14em] text-[#F2B705]">{t("cnYourReview", "Sua avaliação")}</h2>
          {me.rating && !editing ? (
            <div className="mt-2">
              <Stars value={me.rating} size="h-5 w-5" />
              {me.review && <p className="mt-2 whitespace-pre-line text-sm text-[#F5F1E8]/85">{me.review}</p>}
              {me.review_spoiler && <p className="mt-1 text-[10px] font-black uppercase text-[#F2B705]">{t("cnMarkedSpoiler", "Marcada como spoiler")}</p>}
              <div className="mt-3 flex gap-3 text-[11px] font-black uppercase">
                <button type="button" onClick={() => setEditing(true)} className="text-[#F2B705] hover:underline">
                  {t("cnEdit", "Editar")}
                </button>
                <button type="button" onClick={removeReview} className="text-[#F87171] hover:underline">
                  {t("cnRemove", "Remover")}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-2 flex flex-col gap-2">
              <Stars value={rating} onPick={setRating} />
              {d.viewer.adult ? (
                <>
                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    maxLength={2000}
                    rows={4}
                    placeholder={t("cnReviewPlaceholder", "O que achou? (opcional)")}
                    className="w-full border-2 border-[#0B0B0D] bg-[#F5F1E8] p-2 text-sm text-[#0B0B0D] outline-none"
                  />
                  <label className="flex items-center gap-2 text-[11px] font-bold">
                    <input type="checkbox" checked={spoiler} onChange={(e) => setSpoiler(e.target.checked)} className="h-4 w-4 accent-[#F2B705]" />
                    {t("cnHasSpoiler", "Tem spoiler (fica oculta até a pessoa pedir para ver)")}
                  </label>
                </>
              ) : (
                <p className="text-[11px] text-[#F5F1E8]/60">{t("cnMinorNote", "Menores de 18 dão nota; resenha escrita é só para maiores.")}</p>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={saveReview}
                className="self-start border-2 border-[#0B0B0D] bg-[#F2B705] px-3 py-1.5 text-xs font-black uppercase text-[#0B0B0D] disabled:opacity-60"
              >
                {t("cnSaveReview", "Salvar avaliação")}
              </button>
            </div>
          )}
        </section>
      )}

      {/* Sessões */}
      <section className="mt-8">
        <h2 className="text-[13px] font-black uppercase tracking-[0.14em] text-[#F2B705]">
          {d.city ? t("cnSessionsIn", "Sessões em {city}").replace("{city}", d.city.nome) : t("cnSessions", "Sessões")}
        </h2>
        {d.showtimes.length ? (
          <ul className="mt-2 border-2 border-[#0B0B0D] bg-[#15120E] px-3" style={SHADOW}>
            {d.showtimes.map((s) => (
              <ShowtimeRow key={s.id_showtime} s={s} show="venue" />
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-xs text-[#F5F1E8]/65">
            {d.city
              ? t("cnMovieNoSessions", "Nenhuma sessão cadastrada nesta cidade nos próximos 14 dias.")
              : t("cnMovieNoCity", "Escolha sua cidade na aba Cinema para ver as sessões.")}
          </p>
        )}
      </section>

      {/* Resenhas */}
      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[13px] font-black uppercase tracking-[0.14em] text-[#F2B705]">{t("cnReviews", "Resenhas")}</h2>
          <button type="button" onClick={() => setSpoilers((s) => !s)} className="text-[11px] font-bold text-[#F2B705] hover:underline">
            {spoilers ? t("cnHideSpoilers", "Esconder spoilers") : t("cnShowSpoilers", "Mostrar todos os spoilers")}
          </button>
        </div>
        {reviews.length ? (
          <ul className="mt-2 border-2 border-[#0B0B0D] bg-[#15120E] px-3" style={SHADOW}>
            {reviews.map((r, i) => (
              <ReviewItem key={`${r.username}-${i}`} r={r} onReveal={() => setSpoilers(true)} />
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-xs text-[#F5F1E8]/65">{t("cnNoReviews", "Ninguém escreveu resenha ainda.")}</p>
        )}
        {more && (
          <button type="button" onClick={() => loadReviews(page + 1, spoilers)} className="mt-2 text-[11px] font-black uppercase text-[#F2B705]">
            {t("seeMore", "Ver mais")}
          </button>
        )}
      </section>

      <p className="mt-10 text-[10px] text-[#F5F1E8]/50">
        {wikidataUrl ? (
          <a href={wikidataUrl} target="_blank" rel="noopener noreferrer" className="underline">
            {d.credits.wikidata}
          </a>
        ) : (
          d.credits.wikidata
        )}
      </p>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="fl-root fl-sharp relative min-h-[100dvh] overflow-x-clip bg-[#0b0804] pb-24 text-[#F5F1E8]">
      <div className="mx-auto w-full max-w-4xl px-3 pt-6 md:px-10">
        <PageBackLink href="/eventos?aba=cinema" />
        {children}
      </div>
    </div>
  )
}
