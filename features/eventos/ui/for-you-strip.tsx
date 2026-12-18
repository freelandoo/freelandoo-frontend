"use client"

// E8 — faixa "Para você" no topo da agenda. A ordem vem do back
// (determinística: categorias, histórico, data, distância, amigos em
// contagem); aqui só mostramos o porquê de cada sugestão em selos curtos.
// Sem login ou com a personalização desligada vira "Em alta na cidade".

import { useEffect, useState } from "react"
import Link from "next/link"
import { CalendarDays, MapPin, SlidersHorizontal, Sparkles } from "lucide-react"
import { useLocale, useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { categoryOf } from "../eventCategories"
import { eventsApi, formatWhen, type Recommended } from "../events-api"
import { EventCover } from "./event-card"

type Tr = (key: string, fallback: string) => string

function reasonLabel(r: string, t: Tr): string | null {
  if (r.startsWith("friends:")) {
    const n = Number(r.slice(8))
    return n >= 2 ? t("recFriends", "{n} amigos vão").replace("{n}", String(n)) : null
  }
  switch (r) {
    case "category": return t("recCategory", "Das suas categorias")
    case "history": return t("recHistory", "Parecido com o que você marcou")
    case "soon": return t("recSoon", "Em breve")
    case "week": return t("recWeek", "Esta semana")
    case "nearby": return t("recNearby", "Pertinho")
    case "popular": return t("recPopular", "Muita gente com interesse")
    default: return null
  }
}

export function ForYouStrip({ city }: { city: number | null }) {
  const t = useTranslations("Eventos") as Tr
  const locale = useLocale()
  const [data, setData] = useState<Recommended | null>(null)

  useEffect(() => {
    const ac = new AbortController()
    setData(null)
    eventsApi
      .recommended(city, ac.signal)
      .then(setData)
      .catch(() => {
        /* a faixa é um extra: sem ela a agenda continua igual */
      })
    return () => ac.abort()
  }, [city])

  if (!data || data.needs_city || data.events.length === 0) return null
  const personal = data.mode === "personal"
  const logged = !!getToken()

  return (
    <section aria-label={personal ? t("recTitle", "Para você") : t("recTitlePopular", "Em alta na cidade")}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-[0.12em] text-[#F2B705]">
          <Sparkles className="h-4 w-4" aria-hidden />
          {personal ? t("recTitle", "Para você") : t("recTitlePopular", "Em alta na cidade")}
        </h2>
        {logged && (
          <Link
            href="/eventos/preferencias"
            className="inline-flex items-center gap-1 text-[11px] font-black uppercase text-[#F5F1E8]/70 hover:text-[#F2B705]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
            {t("recAdjust", "Ajustar")}
          </Link>
        )}
      </div>
      <ul className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
        {data.events.map((ev) => {
          const cat = categoryOf(ev.category)
          const when = formatWhen(ev.next_at, locale)
          const reasons = ev.reasons.map((r) => reasonLabel(r, t)).filter(Boolean).slice(0, 2) as string[]
          return (
            <li key={ev.id_event} className="w-56 shrink-0 snap-start">
              <Link
                href={`/eventos/${ev.id_event}`}
                className="group flex h-full flex-col border-2 border-[#0B0B0D] bg-[#15120E] text-[#F5F1E8] transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F2B705]"
                style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}
              >
                <div className="relative">
                  <EventCover category={ev.category} image={ev.image_url} title={ev.title} className="aspect-[16/9]" />
                  <span
                    className="absolute left-0 top-0 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.1em] text-[#0B0B0D]"
                    style={{ background: cat.color }}
                  >
                    {t(`cat_${cat.key}`, cat.label)}
                  </span>
                  {ev.sponsored && (
                    <span className="absolute right-0 top-0 bg-[#0B0B0D] px-2 py-0.5 text-[9px] font-black uppercase text-[#F2B705]">
                      {ev.sponsor_label || t("sponsored", "Patrocinado")}
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-1 p-2.5">
                  <p className="line-clamp-2 text-xs font-black leading-snug group-hover:text-[#F2B705]">{ev.title}</p>
                  {when && (
                    <p className="flex items-center gap-1 text-[10px] font-bold text-[#F2B705]">
                      <CalendarDays className="h-3 w-3 shrink-0" aria-hidden />
                      <span className="truncate">{when}</span>
                    </p>
                  )}
                  <p className="flex items-center gap-1 text-[10px] text-[#F5F1E8]/60">
                    <MapPin className="h-3 w-3 shrink-0" aria-hidden />
                    <span className="truncate">{ev.other_city && ev.municipio ? ev.municipio : ev.venue_name || ev.municipio}</span>
                  </p>
                  {reasons.length > 0 && (
                    <div className="mt-auto flex flex-wrap gap-1 pt-1">
                      {reasons.map((r) => (
                        <span key={r} className="border border-[#F2B705]/40 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#F2B705]/90">
                          {r}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
