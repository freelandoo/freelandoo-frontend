"use client"

// A página da SÉRIE (E4, plano Q3): a identidade do evento recorrente e as
// edições — as próximas primeiro, depois as que já aconteceram (com quantos
// disseram que foram e a nota média, que é o que diz se vale a próxima).

import { useEffect, useState } from "react"
import { AlertCircle, Layers, Star } from "lucide-react"
import { PageBackLink } from "@/components/tabloide"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { categoryOf } from "@/features/eventos/eventCategories"
import { EventsApiError, eventsApi, type EventSeries } from "@/features/eventos/events-api"
import { EventCard } from "@/features/eventos/ui/event-card"

export function SeriesView({ slug }: { slug: string }) {
  const t = useTranslations("Eventos")
  const [d, setD] = useState<EventSeries | null>(null)
  const [state, setState] = useState<"loading" | "ready" | "notfound" | "off" | "error">("loading")

  useEffect(() => {
    const ctrl = new AbortController()
    setState("loading")
    eventsApi
      .series(decodeURIComponent(slug), ctrl.signal)
      .then((r) => {
        setD(r)
        setState("ready")
      })
      .catch((e) => {
        if (ctrl.signal.aborted) return
        const st = e instanceof EventsApiError ? e.status : 0
        if (st === 403) setState("off")
        else if (st === 404 || st === 400) setState("notfound")
        else setState("error")
      })
    return () => ctrl.abort()
  }, [slug])

  const upcoming = d?.editions.filter((e) => !e.ended) ?? []
  const past = d?.editions.filter((e) => e.ended) ?? []
  const cat = categoryOf(d?.series.category)

  return (
    <div className="fl-root fl-sharp relative min-h-[100dvh] overflow-x-clip bg-[#0b0804] pb-24 text-[#F5F1E8]">
      <div className="mx-auto w-full max-w-5xl px-3 pt-6 md:px-10">
        <PageBackLink href="/eventos" />
        <div className="mt-5">
          {state === "loading" ? (
            <div className="h-48 animate-pulse border-2 border-[#F5F1E8]/10 bg-[#15120E]" />
          ) : state !== "ready" || !d ? (
            <div className="flex items-start gap-3 border-2 border-[#0B0B0D] bg-[#15120E] p-5" style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}>
              <AlertCircle className="h-5 w-5 shrink-0 text-[#F2B705]" aria-hidden />
              <p className="text-sm font-black">
                {state === "notfound"
                  ? t("seriesNotFound", "Série não encontrada.")
                  : state === "off"
                    ? t("offTitle", "Eventos ainda não está disponível.")
                    : t("loadError", "Não deu para carregar. Tente de novo.")}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-8">
              <header>
                <p className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.18em]" style={{ color: cat.color }}>
                  <Layers className="h-3.5 w-3.5" aria-hidden />
                  {t("seriesKicker", "Série de eventos")} · {t(`cat_${cat.key}`, cat.label)}
                </p>
                <h1 className="fl-display mt-1 text-3xl font-black uppercase tracking-tight">{d.series.name}</h1>
                {d.series.description && (
                  <p className="mt-2 max-w-2xl whitespace-pre-line text-sm text-[#F5F1E8]/75">{d.series.description}</p>
                )}
                <p className="mt-2 text-xs text-[#F5F1E8]/60">
                  {t("seriesCount", "{n} edições").replace("{n}", String(d.editions.length))}
                </p>
              </header>

              <section>
                <h2 className="text-[11px] font-black uppercase tracking-[0.14em] text-[#F5F1E8]/60">
                  {t("seriesUpcoming", "Próximas edições")}
                </h2>
                {upcoming.length ? (
                  <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {upcoming.map((e) => (
                      <EventCard key={e.id_event} ev={e} />
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-[#F5F1E8]/60">{t("seriesNoUpcoming", "Nenhuma edição marcada por enquanto.")}</p>
                )}
              </section>

              {past.length > 0 && (
                <section>
                  <h2 className="text-[11px] font-black uppercase tracking-[0.14em] text-[#F5F1E8]/60">
                    {t("seriesPast", "Edições anteriores")}
                  </h2>
                  <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {past.map((e) => (
                      <div key={e.id_event} className="flex flex-col gap-1">
                        <EventCard ev={e} />
                        <p className="flex items-center gap-2 text-[11px] text-[#F5F1E8]/70">
                          {e.attended_count > 0 &&
                            t("seriesAttended", "{n} disseram que foram").replace("{n}", String(e.attended_count))}
                          {e.rating_avg != null && (
                            <span className="inline-flex items-center gap-1 font-black text-[#F2B705]">
                              <Star className="h-3 w-3" aria-hidden />
                              {Number(e.rating_avg).toFixed(1)}
                            </span>
                          )}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
