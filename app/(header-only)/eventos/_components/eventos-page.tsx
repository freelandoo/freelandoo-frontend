"use client"

// /eventos — casca da plataforma Eventos (E2: só a descoberta). O pai canônico
// é Minha cidade, onde a mesma agenda mora na aba Eventos.

import { PageBackLink } from "@/components/tabloide"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { EventsBrowser } from "@/features/eventos/ui/events-browser"

export function EventosPage() {
  const t = useTranslations("Eventos")
  return (
    <div className="fl-root fl-sharp relative min-h-[100dvh] overflow-x-clip bg-[#0b0804] pb-24 text-[#F5F1E8]">
      <div className="mx-auto w-full max-w-5xl px-3 pt-6 md:px-10">
        <PageBackLink href="/minha-cidade" />
        <p className="mt-4 text-[11px] font-black uppercase tracking-[0.18em] text-[#F2B705]">
          {t("kicker", "Agenda da cidade")}
        </p>
        <h1 className="fl-display mt-1 text-3xl font-black uppercase tracking-tight">{t("title", "Eventos")}</h1>
        <p className="mt-2 max-w-2xl text-sm text-[#F5F1E8]/70">
          {t("subtitle", "Shows, teatro, feiras, cinema, festivais e eventos gratuitos perto de você.")}
        </p>
        <div className="mt-6">
          <EventsBrowser />
        </div>
      </div>
    </div>
  )
}
