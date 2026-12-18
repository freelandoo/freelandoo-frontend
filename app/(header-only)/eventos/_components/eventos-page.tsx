"use client"

// /eventos — casca da plataforma Eventos (E2: descoberta; E3: Meus eventos; E4: Feed; E6: Cinema).
// O pai canônico é Minha cidade, onde a mesma agenda mora na aba Eventos.
// A aba vale na URL (`?aba=feed|cinema`), lida do `window` num efeito; a agenda é o
// padrão e é dona do resto da query (`?cidade=…`), que a aba Feed não toca.

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Bookmark, Plus } from "lucide-react"
import { PageBackLink } from "@/components/tabloide"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { EventsBrowser } from "@/features/eventos/ui/events-browser"
import { EventsFeed } from "@/features/eventos/ui/events-feed"
import { CinemaBrowser } from "@/features/eventos/ui/cinema-browser"

type Tab = "agenda" | "cinema" | "feed"
const TABS: Tab[] = ["agenda", "cinema", "feed"]

export function EventosPage() {
  const t = useTranslations("Eventos")
  const [tab, setTab] = useState<Tab>("agenda")
  useEffect(() => {
    const aba = new URLSearchParams(window.location.search).get("aba")
    if (aba === "feed" || aba === "cinema") setTab(aba)
  }, [])
  const pickTab = useCallback((next: Tab) => {
    setTab(next)
    const url = new URL(window.location.href)
    if (next !== "agenda") {
      // A agenda é dona do resto da query (`?cidade=…`): as outras abas não a levam.
      url.search = ""
      url.searchParams.set("aba", next)
    } else url.searchParams.delete("aba")
    window.history.replaceState(null, "", url.toString())
  }, [])

  return (
    <div className="fl-root fl-sharp relative min-h-[100dvh] overflow-x-clip bg-[#0b0804] pb-24 text-[#F5F1E8]">
      <div className="mx-auto w-full max-w-5xl px-3 pt-6 md:px-10">
        <div className="flex items-center justify-between gap-3">
          <PageBackLink href="/minha-cidade" />
          <div className="flex flex-wrap justify-end gap-2">
          <Link
            href="/eventos/novo"
            className="inline-flex items-center gap-1.5 border-2 border-[#0B0B0D] bg-[#F2B705] px-3 py-1.5 text-[11px] font-black uppercase text-[#0B0B0D]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            {t("subNewShort", "Cadastrar")}
          </Link>
          <Link
            href="/eventos/meus"
            className="inline-flex items-center gap-1.5 border-2 border-[#F2B705] px-3 py-1.5 text-[11px] font-black uppercase text-[#F2B705] hover:bg-[#F2B705]/10"
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden />
            {t("mineTitle", "Meus eventos")}
          </Link>
          </div>
        </div>
        <p className="mt-4 text-[11px] font-black uppercase tracking-[0.18em] text-[#F2B705]">
          {t("kicker", "Agenda da cidade")}
        </p>
        <h1 className="fl-display mt-1 text-3xl font-black uppercase tracking-tight">{t("title", "Eventos")}</h1>
        <p className="mt-2 max-w-2xl text-sm text-[#F5F1E8]/70">
          {t("subtitle", "Shows, teatro, feiras, cinema, festivais e eventos gratuitos perto de você.")}
        </p>

        <nav
          className="mt-5 grid grid-cols-3 border-2 border-[#0B0B0D]"
          style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}
          aria-label={t("tabsAria", "Seções de Eventos")}
        >
          {TABS.map((k) => {
            const on = tab === k
            return (
              <button
                key={k}
                type="button"
                aria-pressed={on}
                onClick={() => pickTab(k)}
                className={`px-3 py-2.5 text-[11px] font-black uppercase tracking-[0.12em] ${
                  on ? "bg-[#F2B705] text-[#0B0B0D]" : "bg-[#15120E] text-[#F5F1E8]/80 hover:text-[#F5F1E8]"
                }`}
              >
                {k === "agenda" ? t("tabAgenda", "Agenda") : k === "cinema" ? t("tabCinema", "Cinema") : t("tabFeed", "Feed")}
              </button>
            )
          })}
        </nav>

        <div className="mt-6">
          {tab === "agenda" ? (
            <EventsBrowser />
          ) : tab === "cinema" ? (
            <CinemaBrowser />
          ) : (
            <EventsFeed loginNext="/eventos?aba=feed" />
          )}
        </div>
      </div>
    </div>
  )
}
