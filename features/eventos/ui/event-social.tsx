"use client"

// Social do evento (fatia E3): tenho interesse / vou / fui / salvar /
// compartilhar / convidar, nota e resenha depois do fim, e a lista de quem
// DISSE que foi.
//
// ⚠️ Tudo é AUTODECLARADO: nunca escrever "presença confirmada". A lista de
// quem foi só existe depois do fim, só para adulto que olha e só com quem
// ligou "aparecer na lista" — quem decide é o back; aqui só mostra.

import { useCallback, useEffect, useState } from "react"
import { Bookmark, Check, CheckCheck, Heart, Share2, Star, UserPlus, Users } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import {
  EventsApiError,
  eventsApi,
  type EventCounts,
  type EventDetail,
  type EventMe,
  type EventPerson,
  type EventReview,
} from "@/features/eventos/events-api"

const EMPTY_ME: EventMe = {
  interest: false,
  going: false,
  attended: false,
  saved: false,
  rating: null,
  review: null,
  show_in_attendees: false,
}

const REVIEW_MAX = 500

function goLogin(id: string | number) {
  window.location.href = `/login?next=${encodeURIComponent(`/eventos/${id}`)}`
}

export function EventSocial({ detail }: { detail: EventDetail }) {
  const t = useTranslations("Eventos")
  const ev = detail.event
  const id = ev.id_event
  const logged = !!detail.viewer?.logged
  const adult = !!detail.viewer?.adult
  const cancelled = ev.status === "cancelled"
  const [me, setMe] = useState<EventMe>(detail.me ?? EMPTY_ME)
  const [counts, setCounts] = useState<EventCounts>(detail.counts)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const errText = useCallback(
    (e: unknown) => {
      const code = e instanceof EventsApiError ? e.code : undefined
      const map: Record<string, string> = {
        event_ended: t("errEnded", "Esse evento já aconteceu."),
        event_cancelled: t("errCancelled", "Esse evento foi cancelado."),
        not_started: t("errNotStarted", "Dá para dizer que foi depois que o evento começar."),
        not_ended: t("errNotEnded", "Nota e resenha abrem depois que o evento acabar."),
        adults_only: t("errAdults", "Isso é só para maiores de 18."),
        not_attended: t("errNotAttended", "Marque que você foi antes de aparecer na lista."),
        too_long: t("errTooLong", "Resenha muito longa (limite {n}).").replace("{n}", String(REVIEW_MAX)),
        moderated: t("errModerated", "Resenha não aceita. Revise o texto."),
      }
      return (code && map[code]) || t("errSave", "Não deu para salvar agora. Tente de novo.")
    },
    [t]
  )

  const patch = async (p: Partial<EventMe>) => {
    if (!logged) return goLogin(id)
    if (busy) return
    setBusy(true)
    setMsg(null)
    try {
      const r = await eventsApi.interaction(id, p)
      setMe(r.me)
      setCounts(r.counts)
    } catch (e) {
      if (e instanceof EventsApiError && e.status === 401) return goLogin(id)
      setMsg(errText(e))
    } finally {
      setBusy(false)
    }
  }

  const url = typeof window !== "undefined" ? `${window.location.origin}/eventos/${id}` : `/eventos/${id}`

  const share = async (invite: boolean) => {
    setMsg(null)
    const text = invite
      ? t("inviteText", "Bora comigo? {title}").replace("{title}", ev.title)
      : ev.title
    try {
      if (navigator.share) {
        await navigator.share({ title: ev.title, text, url })
        return
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return
    }
    if (invite) {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, "_blank", "noopener,noreferrer")
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      setMsg(t("linkCopied", "Link copiado."))
    } catch {
      setMsg(url)
    }
  }

  const rating = counts.rating_avg != null ? Number(counts.rating_avg) : null
  const countBits = [
    counts.interested > 0 && t("cInterested", "{n} com interesse").replace("{n}", String(counts.interested)),
    counts.going > 0 && t("cGoing", "{n} disseram que vão").replace("{n}", String(counts.going)),
    counts.attended > 0 && t("cAttended", "{n} disseram que foram").replace("{n}", String(counts.attended)),
    rating != null &&
      counts.rating_count > 0 &&
      t("cRating", "nota {r} ({n})")
        .replace("{r}", rating.toFixed(1).replace(".", ","))
        .replace("{n}", String(counts.rating_count)),
  ].filter(Boolean) as string[]

  return (
    <section
      className="border-2 border-[#0B0B0D] bg-[#15120E] p-4"
      style={{ boxShadow: "3px 3px 0 0 #F2B705" }}
      aria-label={t("socialTitle", "Você e este evento")}
    >
      <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#F2B705]">
        {t("socialTitle", "Você e este evento")}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {!ev.ended && !cancelled && (
          <>
            <Toggle on={me.interest} disabled={busy} onClick={() => patch({ interest: !me.interest })} icon={<Heart className="h-4 w-4" aria-hidden />}>
              {t("btnInterest", "Tenho interesse")}
            </Toggle>
            <Toggle on={me.going} disabled={busy} onClick={() => patch({ going: !me.going })} icon={<Check className="h-4 w-4" aria-hidden />}>
              {t("btnGoing", "Vou")}
            </Toggle>
          </>
        )}
        {ev.started && !cancelled && (
          <Toggle on={me.attended} disabled={busy} onClick={() => patch({ attended: !me.attended })} icon={<CheckCheck className="h-4 w-4" aria-hidden />}>
            {t("btnAttended", "Eu fui")}
          </Toggle>
        )}
        <Toggle on={me.saved} disabled={busy} onClick={() => patch({ saved: !me.saved })} icon={<Bookmark className="h-4 w-4" aria-hidden />}>
          {me.saved ? t("btnSaved", "Salvo") : t("btnSave", "Salvar")}
        </Toggle>
        <Plain onClick={() => share(false)} icon={<Share2 className="h-4 w-4" aria-hidden />}>
          {t("btnShare", "Compartilhar")}
        </Plain>
        {!ev.ended && !cancelled && (
          <Plain onClick={() => share(true)} icon={<UserPlus className="h-4 w-4" aria-hidden />}>
            {t("btnInvite", "Convidar")}
          </Plain>
        )}
      </div>

      {msg && <p className="mt-2 text-xs font-bold text-[#F2B705]" role="status">{msg}</p>}

      {countBits.length > 0 && (
        <p className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-[#F5F1E8]/75">
          <Users className="h-3.5 w-3.5" aria-hidden />
          {countBits.join(" · ")}
        </p>
      )}
      <p className="mt-2 text-[10px] leading-relaxed text-[#F5F1E8]/50">
        {t("selfDeclared", "Cada marcação é o que a própria pessoa diz: ninguém confere presença.")}
      </p>

      {logged && adult && me.attended && ev.ended && (
        <label className="mt-3 flex cursor-pointer items-start gap-2 text-xs">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 accent-[#F2B705]"
            checked={me.show_in_attendees}
            disabled={busy}
            onChange={(e) => patch({ show_in_attendees: e.target.checked })}
          />
          <span>
            {t("showInList", "Aparecer na lista de quem disse que foi")}
            <span className="block text-[10px] text-[#F5F1E8]/55">
              {t("showInListHint", "Só maiores de 18 veem a lista, e só depois do evento. Quem você bloqueou não vê você.")}
            </span>
          </span>
        </label>
      )}

      {ev.ended && !cancelled && (
        <ReviewBox
          id={id}
          me={me}
          logged={logged}
          adult={adult}
          onSaved={(r) => {
            setMe(r.me)
            setCounts(r.counts)
          }}
          errText={errText}
        />
      )}

      {ev.ended && logged && adult && counts.attended > 0 && <Attendees id={id} />}
      {ev.ended && <Reviews id={id} reload={`${me.rating}|${me.review}`} />}
    </section>
  )
}

function Toggle({
  on,
  disabled,
  onClick,
  icon,
  children,
}: {
  on: boolean
  disabled?: boolean
  onClick: () => void
  icon: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 border-2 px-3 py-1.5 text-xs font-black uppercase disabled:opacity-60 ${
        on ? "border-[#0B0B0D] bg-[#F2B705] text-[#0B0B0D]" : "border-[#F2B705] text-[#F2B705] hover:bg-[#F2B705]/10"
      }`}
      style={on ? { boxShadow: "2px 2px 0 0 #0B0B0D" } : undefined}
    >
      {icon}
      {children}
    </button>
  )
}

function Plain({ onClick, icon, children }: { onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 border-2 border-[#F5F1E8]/30 px-3 py-1.5 text-xs font-black uppercase text-[#F5F1E8]/85 hover:border-[#F5F1E8]/60"
    >
      {icon}
      {children}
    </button>
  )
}

function ReviewBox({
  id,
  me,
  logged,
  adult,
  onSaved,
  errText,
}: {
  id: number
  me: EventMe
  logged: boolean
  adult: boolean
  onSaved: (r: { me: EventMe; counts: EventCounts }) => void
  errText: (e: unknown) => string
}) {
  const t = useTranslations("Eventos")
  const [stars, setStars] = useState<number>(me.rating ?? 0)
  const [text, setText] = useState(me.review ?? "")
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    setStars(me.rating ?? 0)
    setText(me.review ?? "")
  }, [me.rating, me.review])

  const save = async () => {
    if (!logged) return goLogin(id)
    if (!stars) return setMsg(t("pickStars", "Escolha de 1 a 5 estrelas."))
    setBusy(true)
    setMsg(null)
    try {
      onSaved(await eventsApi.review(id, stars, adult ? text : ""))
      setMsg(t("reviewSaved", "Nota salva."))
    } catch (e) {
      setMsg(errText(e))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    setMsg(null)
    try {
      onSaved(await eventsApi.deleteReview(id))
    } catch (e) {
      setMsg(errText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-4 border-t-2 border-[#F5F1E8]/10 pt-3">
      <p className="text-[11px] font-black uppercase tracking-[0.14em]">{t("rateTitle", "Sua nota")}</p>
      <p className="mt-1 text-[10px] text-[#F5F1E8]/55">{t("rateHint", "Dar nota marca que você foi.")}</p>
      <div className="mt-2 flex gap-1" role="radiogroup" aria-label={t("rateTitle", "Sua nota")}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={stars === n}
            aria-label={t("starsN", "{n} estrelas").replace("{n}", String(n))}
            onClick={() => setStars(n)}
            className="p-0.5"
          >
            <Star className={`h-6 w-6 ${n <= stars ? "fill-[#F2B705] text-[#F2B705]" : "text-[#F5F1E8]/30"}`} aria-hidden />
          </button>
        ))}
      </div>
      {adult && (
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, REVIEW_MAX))}
          rows={3}
          maxLength={REVIEW_MAX}
          placeholder={t("reviewPh", "Conte como foi (opcional)")}
          className="mt-2 w-full border-2 border-[#F5F1E8]/20 bg-[#0b0804] p-2 text-sm text-[#F5F1E8] placeholder:text-[#F5F1E8]/35 focus:border-[#F2B705] focus:outline-none"
        />
      )}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={save}
          className="border-2 border-[#0B0B0D] bg-[#F2B705] px-3 py-1.5 text-xs font-black uppercase text-[#0B0B0D] disabled:opacity-60"
        >
          {t("reviewSend", "Salvar nota")}
        </button>
        {me.rating != null && (
          <button type="button" disabled={busy} onClick={remove} className="text-[11px] font-bold text-[#F5F1E8]/60 hover:underline">
            {t("reviewDelete", "Apagar nota")}
          </button>
        )}
        {adult && <span className="text-[10px] text-[#F5F1E8]/40">{text.length}/{REVIEW_MAX}</span>}
      </div>
      {msg && <p className="mt-2 text-xs font-bold text-[#F2B705]" role="status">{msg}</p>}
    </div>
  )
}

function Person({ p, children }: { p: EventPerson; children?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      {p.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.avatar_url} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
      ) : (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2A2317] text-xs font-black uppercase">
          {(p.display_name || p.username || "?").slice(0, 1)}
        </span>
      )}
      <div className="min-w-0">
        <p className="truncate text-xs font-black">{p.display_name}</p>
        <p className="truncate text-[10px] text-[#F5F1E8]/50">@{p.username}</p>
        {children}
      </div>
    </div>
  )
}

function Attendees({ id }: { id: number }) {
  const t = useTranslations("Eventos")
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<EventPerson[]>([])
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [state, setState] = useState<"idle" | "loading" | "error">("idle")

  const load = async (p: number) => {
    setState("loading")
    try {
      const r = await eventsApi.attendees(id, p)
      setItems((prev) => (p === 0 ? r.items : [...prev, ...r.items]))
      setHasMore(r.hasMore)
      setPage(p)
      setState("idle")
    } catch {
      setState("error")
    }
  }

  return (
    <div className="mt-4 border-t-2 border-[#F5F1E8]/10 pt-3">
      {!open ? (
        <button
          type="button"
          onClick={() => {
            setOpen(true)
            void load(0)
          }}
          className="text-[11px] font-black uppercase text-[#F2B705] hover:underline"
        >
          {t("seeAttendees", "Ver quem disse que foi")}
        </button>
      ) : (
        <>
          <p className="text-[11px] font-black uppercase tracking-[0.14em]">{t("attendeesTitle", "Disseram que foram")}</p>
          <p className="mt-1 text-[10px] text-[#F5F1E8]/50">
            {t("attendeesHint", "Só aparece quem é maior de 18 e escolheu aparecer.")}
          </p>
          {state === "error" && <p className="mt-2 text-xs text-[#F2B705]">{t("errorTitle", "Não deu para carregar a agenda agora.")}</p>}
          {items.length === 0 && state === "idle" && (
            <p className="mt-2 text-xs text-[#F5F1E8]/60">{t("attendeesEmpty", "Ninguém escolheu aparecer na lista ainda.")}</p>
          )}
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {items.map((p) => (
              <Person key={p.username} p={p} />
            ))}
          </div>
          {hasMore && (
            <button
              type="button"
              disabled={state === "loading"}
              onClick={() => load(page + 1)}
              className="mt-2 text-[11px] font-bold text-[#F2B705] hover:underline"
            >
              {t("seeMore", "Ver mais")}
            </button>
          )}
        </>
      )}
    </div>
  )
}

function Reviews({ id, reload }: { id: number; reload: string }) {
  const t = useTranslations("Eventos")
  const [items, setItems] = useState<EventReview[]>([])
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)

  useEffect(() => {
    let alive = true
    eventsApi
      .reviews(id, 0)
      .then((r) => {
        if (!alive) return
        setItems(r.items)
        setHasMore(r.hasMore)
        setPage(0)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [id, reload])

  const more = async () => {
    try {
      const r = await eventsApi.reviews(id, page + 1)
      setItems((prev) => [...prev, ...r.items])
      setHasMore(r.hasMore)
      setPage(page + 1)
    } catch {
      /* tenta de novo no próximo toque */
    }
  }

  if (!items.length) return null
  return (
    <div className="mt-4 border-t-2 border-[#F5F1E8]/10 pt-3">
      <p className="text-[11px] font-black uppercase tracking-[0.14em]">{t("reviewsTitle", "O que disseram")}</p>
      <ul className="mt-2 flex flex-col gap-3">
        {items.map((r) => (
          <li key={r.username}>
            <Person p={r}>
              <p className="mt-0.5 flex gap-0.5" aria-label={t("starsN", "{n} estrelas").replace("{n}", String(r.rating))}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star key={n} className={`h-3 w-3 ${n <= r.rating ? "fill-[#F2B705] text-[#F2B705]" : "text-[#F5F1E8]/25"}`} aria-hidden />
                ))}
              </p>
              <p className="mt-1 whitespace-pre-line text-xs text-[#F5F1E8]/85">{r.review}</p>
            </Person>
          </li>
        ))}
      </ul>
      {hasMore && (
        <button type="button" onClick={more} className="mt-2 text-[11px] font-bold text-[#F2B705] hover:underline">
          {t("seeMore", "Ver mais")}
        </button>
      )}
    </div>
  )
}
