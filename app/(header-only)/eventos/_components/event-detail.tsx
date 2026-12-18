"use client"

// /eventos/[id] — a página de um evento (fatia E2): o que a fonte publicou,
// com a atribuição dela e o aviso de conferir com o organizador. O social
// (tenho interesse, vou, fui, salvar, nota, quem foi) é o `EventSocial` (E3).
//
// ⚠️ Texto e links vêm de fonte externa: a descrição é mostrada como TEXTO
// (tags removidas, nunca `dangerouslySetInnerHTML`) e só link http(s) vira
// botão.

import { useEffect, useState } from "react"
import Link from "next/link"
import { AlertCircle, CalendarDays, ExternalLink, Layers, MapPin, MessagesSquare, Ticket } from "lucide-react"
import { PageBackLink } from "@/components/tabloide"
import { useLocale, useTranslations } from "@/components/i18n/I18nProvider"
import { categoryOf } from "@/features/eventos/eventCategories"
import { EventsApiError, eventsApi, formatWhen, type EventDetail } from "@/features/eventos/events-api"
import { EventCard, EventCover, usePriceLabel } from "@/features/eventos/ui/event-card"
import { EventSocial } from "@/features/eventos/ui/event-social"
import { EventsFeed } from "@/features/eventos/ui/events-feed"
import { EventReportBar } from "@/features/eventos/ui/event-report"

function safeUrl(u: string | null | undefined): string | null {
  if (!u) return null
  try {
    const url = new URL(u)
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null
  } catch {
    return null
  }
}

function plainText(html: string | null | undefined): string {
  if (!html) return ""
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

const OCC_SHOW = 8

export function EventDetailView({ id }: { id: string }) {
  const t = useTranslations("Eventos")
  const locale = useLocale()
  const priceLabel = usePriceLabel()
  const [d, setD] = useState<EventDetail | null>(null)
  const [state, setState] = useState<"loading" | "ready" | "notfound" | "off" | "error">("loading")
  const [allOcc, setAllOcc] = useState(false)
  const [tries, setTries] = useState(0)

  useEffect(() => {
    const ctrl = new AbortController()
    setState("loading")
    eventsApi
      .get(id, ctrl.signal)
      .then((r) => {
        setD(r)
        setState("ready")
      })
      .catch((e) => {
        if (ctrl.signal.aborted) return
        const st = e instanceof EventsApiError ? e.status : 0
        // Flag desligada = 403 (`requireFeature`); evento inexistente = 404.
        if (st === 403) setState("off")
        else if (st === 404 || st === 400) setState("notfound")
        else setState("error")
      })
    return () => ctrl.abort()
  }, [id, tries])

  const shell = (body: React.ReactNode) => (
    <div className="fl-root fl-sharp relative min-h-[100dvh] overflow-x-clip bg-[#0b0804] pb-24 text-[#F5F1E8]">
      <div className="mx-auto w-full max-w-4xl px-3 pt-6 md:px-10">
        <PageBackLink href="/eventos" />
        <div className="mt-5">{body}</div>
      </div>
    </div>
  )

  if (state === "loading") {
    return shell(
      <div className="flex flex-col gap-4" aria-busy="true">
        <div className="aspect-[16/7] animate-pulse border-2 border-[#F5F1E8]/10 bg-[#1D1810]" />
        <div className="h-8 w-2/3 animate-pulse bg-[#1D1810]" />
        <div className="h-24 animate-pulse bg-[#1D1810]" />
      </div>
    )
  }
  if (state !== "ready" || !d) {
    const msg =
      state === "notfound"
        ? [t("notFoundTitle", "Evento não encontrado."), t("notFoundDesc", "Ele pode ter saído da agenda da fonte.")]
        : state === "off"
          ? [t("offTitle", "A agenda de eventos ainda não abriu."), t("offDesc", "Estamos preparando a agenda da sua cidade. Volte em breve.")]
          : [t("errorTitle", "Não deu para carregar a agenda agora."), t("errorDesc", "Confira a conexão e tente de novo.")]
    return shell(
      <div className="border-2 border-[#0B0B0D] bg-[#15120E] p-5" style={{ boxShadow: "4px 4px 0 0 #F2B705" }}>
        <p className="flex items-center gap-2 text-sm font-black uppercase">
          <AlertCircle className="h-4 w-4 text-[#F2B705]" aria-hidden />
          {msg[0]}
        </p>
        <p className="mt-2 text-xs text-[#F5F1E8]/70">{msg[1]}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {state === "error" && (
            <button
              type="button"
              onClick={() => setTries((n) => n + 1)}
              className="border-2 border-[#0B0B0D] bg-[#F2B705] px-3 py-1.5 text-xs font-black uppercase text-[#0b0804]"
            >
              {t("retry", "Tentar de novo")}
            </button>
          )}
          <Link
            href="/eventos"
            className="border-2 border-[#F2B705] px-3 py-1.5 text-xs font-black uppercase text-[#F2B705]"
          >
            {t("seeAgenda", "Ver a agenda")}
          </Link>
        </div>
      </div>
    )
  }

  const ev = d.event
  const cat = categoryOf(ev.category)
  const price = priceLabel(ev)
  const desc = plainText(ev.description) || ev.short_description || ""
  const ticket = safeUrl(ev.ticket_url)
  const site = safeUrl(ev.site_url)
  const source = safeUrl(ev.external_url)
  const occ = d.occurrences
  const occShown = allOcc ? occ : occ.slice(0, OCC_SHOW)
  // O endereço da fonte às vezes já traz bairro e cidade: não repete.
  // Locais gravados antes da limpeza no adaptador podem trazer "undefined".
  const addr = (ev.venue_address || "")
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p && !/^(undefined|null)$/i.test(p))
    .join(", ")
  const inAddr = (s: string | null | undefined) => !!s && addr.toLowerCase().includes(s.toLowerCase())
  const place = [
    addr,
    !inAddr(ev.venue_bairro) && ev.venue_bairro,
    !inAddr(ev.municipio) && ev.municipio && `${ev.municipio} · ${ev.uf ?? ""}`,
  ]
    .filter(Boolean)
    .join(" — ")
  // A atribuição gravada já pode vir com "Fonte:" na frente.
  const attribution = ev.source_attribution?.replace(/^\s*(fonte|source|fuente)\s*:\s*/i, "").replace(/\.\s*$/, "") || null
  const mapHref =
    ev.venue_lat != null && ev.venue_lon != null
      ? `https://www.openstreetmap.org/?mlat=${ev.venue_lat}&mlon=${ev.venue_lon}#map=17/${ev.venue_lat}/${ev.venue_lon}`
      : place
        ? `https://www.openstreetmap.org/search?query=${encodeURIComponent([ev.venue_name, place].filter(Boolean).join(", "))}`
        : null

  return shell(
    <article className="flex flex-col gap-6">
      <div className="relative border-2 border-[#0B0B0D]" style={{ boxShadow: "5px 5px 0 0 #0B0B0D" }}>
        <EventCover category={ev.category} image={ev.image_url} title={ev.title} className="aspect-[16/7]" iconSize="h-16 w-16" />
        <span
          className="absolute left-0 top-0 px-2.5 py-1 text-[11px] font-black uppercase tracking-[0.1em] text-[#0B0B0D]"
          style={{ background: cat.color }}
        >
          {t(`cat_${cat.key}`, cat.label)}
        </span>
        {ev.sponsored && (
          <span className="absolute right-0 top-0 bg-[#0B0B0D] px-2.5 py-1 text-[11px] font-black uppercase text-[#F2B705]">
            {ev.sponsor_label || t("sponsored", "Patrocinado")}
          </span>
        )}
      </div>

      <header>
        {(ev.series_name || ev.edition_label) &&
          (ev.series_slug ? (
            <Link
              href={`/eventos/serie/${encodeURIComponent(ev.series_slug)}`}
              className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.14em] text-[#F2B705] hover:underline"
            >
              <Layers className="h-3.5 w-3.5" aria-hidden />
              {[ev.series_name, ev.edition_label].filter(Boolean).join(" · ")}
              <span className="text-[#F5F1E8]/60">· {t("seriesAll", "todas as edições")}</span>
            </Link>
          ) : (
            <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#F2B705]">
              {[ev.series_name, ev.edition_label].filter(Boolean).join(" · ")}
            </p>
          ))}
        <h1 className="fl-display mt-1 text-2xl font-black uppercase leading-tight md:text-3xl">{ev.title}</h1>
        <div className="mt-2 flex flex-wrap gap-2">
          {ev.status === "cancelled" && <Badge tone="red">{t("cancelled", "Cancelado")}</Badge>}
          {ev.status === "postponed" && <Badge tone="gold">{t("postponed", "Adiado")}</Badge>}
          {ev.ended && <Badge tone="gray">{t("ended", "Já aconteceu")}</Badge>}
          {price && <Badge tone={ev.is_free ? "green" : "gray"}>{price}</Badge>}
          {ev.age_rating && <Badge tone="gray">{t("ageRating", "Classificação: {a}").replace("{a}", ev.age_rating)}</Badge>}
        </div>
      </header>

      <EventSocial key={ev.id_event} detail={d} />

      {(ticket || site || source) && (
        <div className="flex flex-wrap gap-2">
          {ticket && (
            <a
              href={ticket}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-center gap-2 border-2 border-[#0B0B0D] bg-[#F2B705] px-4 py-2 text-xs font-black uppercase text-[#0B0B0D]"
              style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}
            >
              <Ticket className="h-4 w-4" aria-hidden />
              {t("tickets", "Ingressos")}
            </a>
          )}
          {site && (
            <a
              href={site}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-center gap-2 border-2 border-[#F2B705] px-4 py-2 text-xs font-black uppercase text-[#F2B705]"
            >
              <ExternalLink className="h-4 w-4" aria-hidden />
              {t("officialSite", "Site do evento")}
            </a>
          )}
          {source && (
            <a
              href={source}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-center gap-2 border-2 border-[#F5F1E8]/30 px-4 py-2 text-xs font-black uppercase text-[#F5F1E8]/80"
            >
              <ExternalLink className="h-4 w-4" aria-hidden />
              {t("seeOnSource", "Ver na fonte")}
            </a>
          )}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Block icon={<CalendarDays className="h-4 w-4 text-[#F2B705]" aria-hidden />} title={t("whenTitle", "Quando")}>
          {occ.length > 0 ? (
            <ul className="flex flex-col gap-1 text-xs">
              {occShown.map((o) => (
                <li key={o.starts_at} className="font-bold">
                  {formatWhen(o.starts_at, locale, true)}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs font-bold">{formatWhen(ev.starts_at, locale, true) || t("noDate", "Data a confirmar")}</p>
          )}
          {occ.length > OCC_SHOW && (
            <button
              type="button"
              onClick={() => setAllOcc((v) => !v)}
              className="mt-2 text-[11px] font-bold text-[#F2B705] hover:underline"
            >
              {allOcc ? t("fewerDates", "Ver menos datas") : t("allDates", "Ver todas as {n} datas").replace("{n}", String(occ.length))}
            </button>
          )}
          <p className="mt-2 text-[10px] text-[#F5F1E8]/50">{t("tzNote", "Horário de Brasília.")}</p>
        </Block>
        <Block icon={<MapPin className="h-4 w-4 text-[#F2B705]" aria-hidden />} title={t("whereTitle", "Onde")}>
          {ev.venue_name && <p className="text-xs font-black">{ev.venue_name}</p>}
          {place && <p className="mt-1 text-xs text-[#F5F1E8]/75">{place}</p>}
          {!ev.venue_name && !place && <p className="text-xs">{t("noPlace", "Local a confirmar")}</p>}
          {mapHref && (
            <a
              href={mapHref}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block text-[11px] font-bold text-[#F2B705] hover:underline"
            >
              {t("openMap", "Abrir no mapa")}
            </a>
          )}
        </Block>
      </div>

      {desc && (
        <section>
          <h2 className="text-[11px] font-black uppercase tracking-[0.14em] text-[#F5F1E8]/60">{t("aboutTitle", "Sobre")}</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#F5F1E8]/85">{desc}</p>
        </section>
      )}

      {ev.organizer_name && (
        <p className="text-xs text-[#F5F1E8]/70">
          {t("organizer", "Organização: {o}").replace("{o}", ev.organizer_name)}
        </p>
      )}

      <p className="border-l-4 border-[#F2B705] pl-3 text-[11px] leading-relaxed text-[#F5F1E8]/60">
        {attribution
          ? t("sourceAttribution", "Fonte: {s}.").replace("{s}", attribution)
          : t("sourceUser", "Evento cadastrado na Freelandoo.")}{" "}
        {t("checkNote", "Datas, preços e local podem mudar: confira com o organizador antes de ir.")}
      </p>
      <EventReportBar ev={ev} logged={d.viewer.logged} />

      {/* O ESPAÇO DO EVENTO (E4): o feed da plataforma recortado por este
          evento. Continua aberto depois do fim — é onde ficam as fotos. */}
      <section>
        <h2 className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.14em] text-[#F5F1E8]/60">
          <MessagesSquare className="h-4 w-4 text-[#F2B705]" aria-hidden />
          {t("spaceTitle", "Espaço do evento")}
          {(d.counts.posts ?? 0) > 0 && <span className="text-[#F2B705]">· {d.counts.posts}</span>}
        </h2>
        <div className="mt-3">
          <EventsFeed
            key={ev.id_event}
            platformId={d.platform_id ?? null}
            eventId={ev.id_event}
            eventTitle={ev.title}
            loginNext={`/eventos/${ev.id_event}`}
          />
        </div>
      </section>

      {d.similar.length > 0 && (
        <section>
          <h2 className="text-[11px] font-black uppercase tracking-[0.14em] text-[#F5F1E8]/60">
            {t("similarTitle", "Mais eventos parecidos")}
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {d.similar.slice(0, 6).map((s) => (
              <EventCard key={s.id_event} ev={s} />
            ))}
          </div>
        </section>
      )}
    </article>
  )
}

function Badge({ tone, children }: { tone: "red" | "gold" | "gray" | "green"; children: React.ReactNode }) {
  const cls = {
    red: "bg-[#B91C1C] text-[#F5F1E8]",
    gold: "bg-[#F2B705] text-[#0B0B0D]",
    gray: "bg-[#1D1810] text-[#F5F1E8]/85",
    green: "bg-[#22C55E] text-[#0B0B0D]",
  }[tone]
  return <span className={`border border-[#0B0B0D] px-2 py-0.5 text-[10px] font-black uppercase ${cls}`}>{children}</span>
}

function Block({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="border-2 border-[#0B0B0D] bg-[#15120E] p-4" style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}>
      <p className="mb-2 flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.14em]">
        {icon}
        {title}
      </p>
      {children}
    </div>
  )
}
