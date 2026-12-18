"use client"

// O card de um evento na agenda. Lista longa = `<img loading="lazy">` (regra
// do front); sem imagem da fonte, capa gerada pela cor e ícone da categoria —
// nunca imagem inventada.

import { useState } from "react"
import Link from "next/link"
import { CalendarDays, MapPin } from "lucide-react"
import { useLocale, useTranslations } from "@/components/i18n/I18nProvider"
import { categoryOf } from "../eventCategories"
import { formatPrice, formatWhen, type EventCardData } from "../events-api"

export function EventCover({
  category,
  image,
  title,
  className = "",
  iconSize = "h-10 w-10",
}: {
  category: string
  image: string | null
  title: string
  className?: string
  iconSize?: string
}) {
  const cat = categoryOf(category)
  const Icon = cat.icon
  // Imagem da fonte fora do ar ou bloqueada: cai na capa gerada.
  const [broken, setBroken] = useState(false)
  if (image && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={image}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className={`block w-full bg-[#1D1810] object-cover ${className}`}
      />
    )
  }
  return (
    <div
      aria-hidden
      title={title}
      className={`relative flex w-full items-center justify-center overflow-hidden ${className}`}
      style={{ background: `linear-gradient(135deg, ${cat.color} 0%, #15120E 140%)` }}
    >
      <Icon className={`${iconSize} text-[#0B0B0D]/70`} strokeWidth={1.6} />
    </div>
  )
}

/** Texto do preço: grátis, "a partir de", o texto livre da fonte, ou nada. */
export function usePriceLabel() {
  const t = useTranslations("Eventos")
  const locale = useLocale()
  return (e: Pick<EventCardData, "is_free" | "price_min_cents" | "price_text">): string | null => {
    if (e.is_free) return t("free", "Grátis")
    if (e.price_min_cents && e.price_min_cents > 0)
      return t("priceFrom", "A partir de {p}").replace("{p}", formatPrice(e.price_min_cents, locale))
    return e.price_text ? e.price_text.slice(0, 40) : null
  }
}

export function EventCard({ ev }: { ev: EventCardData }) {
  const t = useTranslations("Eventos")
  const locale = useLocale()
  const priceLabel = usePriceLabel()
  const cat = categoryOf(ev.category)
  const when = formatWhen(ev.next_at || ev.starts_at, locale)
  const more = (ev.n_occ ?? 1) - 1
  const price = priceLabel(ev)
  const cancelled = ev.status === "cancelled"

  return (
    <Link
      href={`/eventos/${ev.id_event}`}
      className="group flex flex-col border-2 border-[#0B0B0D] bg-[#15120E] text-[#F5F1E8] transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F2B705]"
      style={{ boxShadow: "4px 4px 0 0 #0B0B0D" }}
    >
      <div className="relative">
        <EventCover category={ev.category} image={ev.image_url} title={ev.title} className="aspect-[16/9]" />
        <span
          className="absolute left-0 top-0 px-2 py-1 text-[10px] font-black uppercase tracking-[0.1em] text-[#0B0B0D]"
          style={{ background: cat.color }}
        >
          {t(`cat_${cat.key}`, cat.label)}
        </span>
        {ev.sponsored && (
          <span className="absolute right-0 top-0 bg-[#0B0B0D] px-2 py-1 text-[10px] font-black uppercase tracking-[0.1em] text-[#F2B705]">
            {ev.sponsor_label || t("sponsored", "Patrocinado")}
          </span>
        )}
        {cancelled && (
          <span className="absolute bottom-0 left-0 bg-[#B91C1C] px-2 py-1 text-[10px] font-black uppercase tracking-[0.1em] text-[#F5F1E8]">
            {t("cancelled", "Cancelado")}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <p className="line-clamp-2 text-sm font-black leading-snug group-hover:text-[#F2B705]">{ev.title}</p>
        {when && (
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#F2B705]">
            <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="truncate">
              {when}
              {more > 0 && (
                <span className="text-[#F5F1E8]/60"> · {t("moreDates", "+{n} datas").replace("{n}", String(more))}</span>
              )}
            </span>
          </p>
        )}
        <p className="flex items-center gap-1.5 text-[11px] text-[#F5F1E8]/70">
          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
          <span className="truncate">
            {[ev.venue_name, ev.municipio && `${ev.municipio}${ev.uf ? ` · ${ev.uf}` : ""}`].filter(Boolean).join(" — ")}
          </span>
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
          {price && (
            <span
              className={`border border-[#0B0B0D] px-1.5 py-0.5 text-[10px] font-black uppercase ${
                ev.is_free ? "bg-[#22C55E] text-[#0B0B0D]" : "bg-[#1D1810] text-[#F5F1E8]/80"
              }`}
            >
              {price}
            </span>
          )}
          {ev.other_city && ev.distance_km != null && (
            <span className="text-[10px] font-bold text-[#F5F1E8]/60">
              {t("kmAway", "a {km} km").replace("{km}", String(Math.round(ev.distance_km)))}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
