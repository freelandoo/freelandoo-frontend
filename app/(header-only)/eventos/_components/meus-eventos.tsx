"use client"

// /eventos/meus — salvos / vou / tenho interesse / fui (fatia E3). Tudo é
// autodeclarado e só a própria pessoa vê esta página.

import { useEffect, useState } from "react"
import Link from "next/link"
import { PageBackLink } from "@/components/tabloide"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { EventsApiError, eventsApi, type EventCardData, type MineKind } from "@/features/eventos/events-api"
import { EventCard } from "@/features/eventos/ui/event-card"

const KINDS: { key: MineKind; label: [string, string] }[] = [
  { key: "saved", label: ["mineSaved", "Salvos"] },
  { key: "going", label: ["mineGoing", "Vou"] },
  { key: "interest", label: ["mineInterest", "Tenho interesse"] },
  { key: "attended", label: ["mineAttended", "Fui"] },
]

export function MeusEventosPage() {
  const t = useTranslations("Eventos")
  const [kind, setKind] = useState<MineKind>("saved")
  const [items, setItems] = useState<EventCardData[]>([])
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [state, setState] = useState<"loading" | "ready" | "error" | "off">("loading")

  useEffect(() => {
    if (!getToken()) {
      window.location.href = `/login?next=${encodeURIComponent("/eventos/meus")}`
      return
    }
    const ctrl = new AbortController()
    setState("loading")
    eventsApi
      .mine(kind, 0, ctrl.signal)
      .then((r) => {
        setItems(r.events)
        setHasMore(r.hasMore)
        setPage(0)
        setState("ready")
      })
      .catch((e) => {
        if (ctrl.signal.aborted) return
        if (e instanceof EventsApiError && e.status === 401) {
          window.location.href = `/login?next=${encodeURIComponent("/eventos/meus")}`
          return
        }
        setState(e instanceof EventsApiError && e.status === 403 ? "off" : "error")
      })
    return () => ctrl.abort()
  }, [kind])

  const more = async () => {
    try {
      const r = await eventsApi.mine(kind, page + 1)
      setItems((prev) => [...prev, ...r.events])
      setHasMore(r.hasMore)
      setPage(page + 1)
    } catch {
      /* o botão continua para tentar de novo */
    }
  }

  return (
    <div className="fl-root fl-sharp relative min-h-[100dvh] overflow-x-clip bg-[#0b0804] pb-24 text-[#F5F1E8]">
      <div className="mx-auto w-full max-w-5xl px-3 pt-6 md:px-10">
        <PageBackLink href="/eventos" />
        <p className="mt-4 text-[11px] font-black uppercase tracking-[0.18em] text-[#F2B705]">{t("kicker", "Agenda da cidade")}</p>
        <h1 className="fl-display mt-1 text-3xl font-black uppercase tracking-tight">{t("mineTitle", "Meus eventos")}</h1>
        <p className="mt-2 max-w-2xl text-sm text-[#F5F1E8]/70">
          {t("mineSubtitle", "O que você salvou, disse que vai ou disse que foi. Só você vê esta lista.")}
        </p>
        <Link
          href="/eventos/experiencias"
          className="mt-3 inline-block border-2 border-[#0B0B0D] bg-[#F2B705] px-3 py-1.5 text-xs font-black uppercase text-[#0B0B0D]"
        >
          {t("scMineLink", "Vitrine Experiências do perfil")}
        </Link>
        <Link
          href="/eventos/cadastros"
          className="ml-2 mt-3 inline-block border-2 border-[#F2B705] px-3 py-1.5 text-xs font-black uppercase text-[#F2B705]"
        >
          {t("subMineTitle", "Meus cadastros")}
        </Link>
        <Link
          href="/eventos/preferencias"
          className="ml-2 mt-3 inline-block border-2 border-[#F2B705] px-3 py-1.5 text-xs font-black uppercase text-[#F2B705]"
        >
          {t("prefLink", "Sugestões e avisos")}
        </Link>

        <div className="mt-5 flex flex-wrap gap-2" role="tablist">
          {KINDS.map((k) => (
            <button
              key={k.key}
              type="button"
              role="tab"
              aria-selected={kind === k.key}
              onClick={() => setKind(k.key)}
              className={`border-2 px-3 py-1.5 text-xs font-black uppercase ${
                kind === k.key ? "border-[#0B0B0D] bg-[#F2B705] text-[#0B0B0D]" : "border-[#F2B705] text-[#F2B705]"
              }`}
            >
              {t(k.label[0], k.label[1])}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {state === "loading" && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-64 animate-pulse border-2 border-[#F5F1E8]/10 bg-[#1D1810]" />
              ))}
            </div>
          )}
          {(state === "error" || state === "off") && (
            <p className="text-sm text-[#F5F1E8]/70">
              {state === "off"
                ? t("offTitle", "A agenda de eventos ainda não abriu.")
                : t("errorTitle", "Não deu para carregar a agenda agora.")}
            </p>
          )}
          {state === "ready" && items.length === 0 && (
            <div className="border-2 border-[#0B0B0D] bg-[#15120E] p-5" style={{ boxShadow: "4px 4px 0 0 #F2B705" }}>
              <p className="text-sm font-black uppercase">{t("mineEmpty", "Nada aqui ainda.")}</p>
              <p className="mt-1 text-xs text-[#F5F1E8]/70">
                {t("mineEmptyDesc", "Abra um evento da agenda e toque em Salvar, Vou ou Eu fui.")}
              </p>
              <Link
                href="/eventos"
                className="mt-3 inline-block border-2 border-[#F2B705] px-3 py-1.5 text-xs font-black uppercase text-[#F2B705]"
              >
                {t("seeAgenda", "Ver a agenda")}
              </Link>
            </div>
          )}
          {state === "ready" && items.length > 0 && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((ev) => (
                  <EventCard key={ev.id_event} ev={ev} />
                ))}
              </div>
              {hasMore && (
                <button
                  type="button"
                  onClick={more}
                  className="mt-5 border-2 border-[#F2B705] px-4 py-2 text-xs font-black uppercase text-[#F2B705]"
                >
                  {t("seeMore", "Ver mais")}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
