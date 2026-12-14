"use client"

// /eventos — casca da plataforma Eventos (E2: descoberta; E3: Meus eventos). O pai canônico
// é Minha cidade, onde a mesma agenda mora na aba Eventos.

import Link from "next/link"
import { Bookmark } from "lucide-react"
import { PageBackLink } from "@/components/tabloide"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { EventsBrowser } from "@/features/eventos/ui/events-browser"

export function EventosPage() {
  const t = useTranslations("Eventos")
  return (
    <div className="fl-root fl-sharp relative min-h-[100dvh] overflow-x-clip bg-[#0b0804] pb-24 text-[#F5F1E8]">
      <div className="mx-auto w-full max-w-5xl px-3 pt-6 md:px-10">
        <div className="flex items-center justify-between gap-3">
          <PageBackLink href="/minha-cidade" />
          <Link
            href="/eventos/meus"
            className="inline-flex items-center gap-1.5 border-2 border-[#F2B705] px-3 py-1.5 text-[11px] font-black uppercase text-[#F2B705] hover:bg-[#F2B705]/10"
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden />
            {t("mineTitle", "Meus eventos")}
          </Link>
        </div>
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
