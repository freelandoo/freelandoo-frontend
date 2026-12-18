"use client"

// /eventos/filmes — quero ver / vi / favoritos (Cinema, fatia E6). Só a
// própria pessoa vê esta página; "vi" nunca leva onde nem quando.

import { useEffect, useState } from "react"
import { Star } from "lucide-react"
import { PageBackLink } from "@/components/tabloide"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { EventsApiError, cinemaApi, type MovieCardData } from "@/features/eventos/events-api"
import { MovieCard } from "@/features/eventos/ui/movie-card"

type Kind = "want" | "watched" | "favorite"
type Item = MovieCardData & { rating: number | null; favorite: boolean }

const KINDS: { key: Kind; label: [string, string] }[] = [
  { key: "want", label: ["cnWant", "Quero ver"] },
  { key: "watched", label: ["cnWatched", "Vi"] },
  { key: "favorite", label: ["cnFavorites", "Favoritos"] },
]

const NEXT = "/eventos/filmes"

export function MeusFilmesPage() {
  const t = useTranslations("Eventos")
  const [kind, setKind] = useState<Kind>("want")
  const [items, setItems] = useState<Item[]>([])
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [state, setState] = useState<"loading" | "ready" | "error" | "off">("loading")

  useEffect(() => {
    if (!getToken()) {
      window.location.href = `/login?next=${encodeURIComponent(NEXT)}`
      return
    }
    const ctrl = new AbortController()
    setState("loading")
    cinemaApi
      .mine(kind, 0, ctrl.signal)
      .then((r) => {
        setItems(r.items)
        setHasMore(r.hasMore)
        setPage(0)
        setState("ready")
      })
      .catch((e) => {
        if (ctrl.signal.aborted) return
        if (e instanceof EventsApiError && e.status === 401) {
          window.location.href = `/login?next=${encodeURIComponent(NEXT)}`
          return
        }
        setState(e instanceof EventsApiError && e.status === 403 ? "off" : "error")
      })
    return () => ctrl.abort()
  }, [kind])

  const more = async () => {
    try {
      const r = await cinemaApi.mine(kind, page + 1)
      setItems((prev) => [...prev, ...r.items])
      setHasMore(r.hasMore)
      setPage(page + 1)
    } catch {
      /* o botão fica para tentar de novo */
    }
  }

  return (
    <div className="fl-root fl-sharp relative min-h-[100dvh] overflow-x-clip bg-[#0b0804] pb-24 text-[#F5F1E8]">
      <div className="mx-auto w-full max-w-5xl px-3 pt-6 md:px-10">
        <PageBackLink href="/eventos?aba=cinema" />
        <h1 className="fl-display mt-4 text-3xl font-black uppercase tracking-tight">{t("cnMyMovies", "Meus filmes")}</h1>
        <p className="mt-1 text-xs text-[#F5F1E8]/60">{t("cnMyMoviesNote", "Só você vê esta lista. Nenhum filme registra onde ou quando você assistiu.")}</p>
        <nav className="mt-5 grid grid-cols-3 border-2 border-[#0B0B0D]" style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}>
          {KINDS.map((k) => (
            <button
              key={k.key}
              type="button"
              aria-pressed={kind === k.key}
              onClick={() => setKind(k.key)}
              className={`px-2 py-2.5 text-[11px] font-black uppercase tracking-[0.1em] ${
                kind === k.key ? "bg-[#F2B705] text-[#0B0B0D]" : "bg-[#15120E] text-[#F5F1E8]/80"
              }`}
            >
              {t(k.label[0], k.label[1])}
            </button>
          ))}
        </nav>
        <div className="mt-6">
          {state === "loading" ? (
            <p className="text-xs text-[#F5F1E8]/60">{t("loading", "Carregando…")}</p>
          ) : state === "off" ? (
            <p className="text-sm">{t("offDesc", "Eventos ainda não estão disponíveis.")}</p>
          ) : state === "error" ? (
            <p className="text-sm">{t("cnLoadFail", "Não deu para carregar o cinema agora.")}</p>
          ) : items.length === 0 ? (
            <p className="text-sm text-[#F5F1E8]/70">{t("cnMineEmpty", "Nada aqui ainda. Abra um filme na aba Cinema e marque.")}</p>
          ) : (
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
              {items.map((m) => (
                <MovieCard
                  key={m.id_movie}
                  m={m}
                  extra={
                    m.rating ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black text-[#F2B705]">
                        <Star className="h-3 w-3 fill-[#F2B705]" /> {m.rating}
                      </span>
                    ) : undefined
                  }
                />
              ))}
            </div>
          )}
          {hasMore && (
            <button type="button" onClick={more} className="mt-4 text-[11px] font-black uppercase text-[#F2B705]">
              {t("seeMore", "Ver mais")}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
