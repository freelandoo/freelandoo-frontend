"use client"

// Feed da plataforma Eventos (E4, mig 765) — UM componente para os dois lugares:
//
//   • o ESPAÇO DO EVENTO (`eventId`): o feed da plataforma recortado pelo
//     evento do post. Não existe comunidade por evento; o espaço continua de pé
//     depois que o evento acaba (é onde ficam as fotos de quem foi).
//   • o FEED de /eventos: tudo, ou só "Minhas categorias" (as favoritas da
//     pessoa, escolhidas como o esporte do Esportes).
//
// O post publicado aqui leva `event_id` (espaço) ou `event_category` (feed) no
// vínculo com a comunidade — quem decide a categoria do post com evento é o
// backend (a do evento).

import { useCallback, useEffect, useState } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { CalendarDays, Loader2, SlidersHorizontal } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import type { FeedFilters, FeedPost } from "@/lib/types/portfolio-feed"
import { PublishMenuButton, type PublishItem } from "@/components/composer/publish-menu-button"
import { EVENT_CATEGORIES } from "@/features/eventos/eventCategories"
import { eventsApi } from "@/features/eventos/events-api"
import { CategoryPicker } from "@/features/eventos/ui/category-picker"

const PortfolioPostCard = dynamic(
  () => import("@/components/feed/portfolio-post-card").then((m) => m.PortfolioPostCard),
  { ssr: false }
)
const CommentsPanel = dynamic(() => import("@/components/comments/comments-panel").then((m) => m.CommentsPanel), {
  ssr: false,
})
const MediaComposer = dynamic(() => import("@/components/composer/MediaComposer").then((m) => m.MediaComposer), {
  ssr: false,
})
const RecadoComposer = dynamic(() => import("@/components/composer/RecadoComposer").then((m) => m.RecadoComposer), {
  ssr: false,
})

const FEED_FILTERS: FeedFilters = { id_machine: null, id_category: null, estado: null, municipio: null, level_min: null }
const GOLD = "#F2B705"

type EventFeedPost = FeedPost & { event_ref?: { id_event: number; title: string } | null; event_category?: string | null }
type Scope = "all" | "my_categories"

export function EventsFeed({
  platformId: platformIdProp = null,
  eventId = null,
  eventTitle = null,
  loginNext,
}: {
  /** A plataforma Eventos (a página do evento já recebe; o feed de /eventos busca). */
  platformId?: string | null
  /** Espaço do evento: recorta o feed por este evento. */
  eventId?: number | null
  eventTitle?: string | null
  loginNext: string
}) {
  const t = useTranslations("Eventos")
  const logged = !!getToken()
  const isSpace = !!eventId

  const [platformId, setPlatformId] = useState<string | null>(platformIdProp)
  const [platformError, setPlatformError] = useState(false)
  useEffect(() => {
    if (platformIdProp) {
      setPlatformId(platformIdProp)
      return
    }
    if (!logged) return
    const ac = new AbortController()
    eventsApi
      .platform(ac.signal)
      .then((d) => setPlatformId(d.community?.id_profile || null))
      .catch((e) => {
        if (e?.name !== "AbortError") setPlatformError(true)
      })
    return () => ac.abort()
  }, [platformIdProp, logged])

  // Minhas categorias (só no feed da plataforma).
  const [scope, setScope] = useState<Scope>("all")
  const [favs, setFavs] = useState<string[] | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  useEffect(() => {
    if (isSpace || !logged) return
    const ac = new AbortController()
    eventsApi
      .myCategories(ac.signal)
      .then((d) => setFavs(d.categories))
      .catch(() => {})
    return () => ac.abort()
  }, [isSpace, logged])

  const [posts, setPosts] = useState<EventFeedPost[]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [needsCategories, setNeedsCategories] = useState(false)

  const fetchPosts = useCallback(
    async (reset: boolean, next?: string | null) => {
      if (!platformId) return
      if (reset) setLoading(true)
      else setLoadingMore(true)
      try {
        const sp = new URLSearchParams({ limit: "10" })
        if (!reset && next) sp.set("cursor", next)
        if (eventId) sp.set("event_id", String(eventId))
        else if (scope === "my_categories") sp.set("scope", "my_categories")
        const token = getToken()
        const r = await fetch(`/api/communities/${platformId}/feed-posts?${sp.toString()}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          cache: "no-store",
        })
        const d = await r.json().catch(() => ({}))
        const items: EventFeedPost[] = Array.isArray(d.items) ? d.items : []
        setPosts((prev) => (reset ? items : [...prev, ...items]))
        setCursor(d.next_cursor || null)
        setHasMore(!!d.has_more)
        setNeedsCategories(!!d.needs_categories)
      } finally {
        if (reset) setLoading(false)
        else setLoadingMore(false)
      }
    },
    [platformId, eventId, scope]
  )
  useEffect(() => {
    void fetchPosts(true)
  }, [fetchPosts])

  const [openCommentsFor, setOpenCommentsFor] = useState<string | null>(null)
  const openPostComments = useCallback((pid: string) => setOpenCommentsFor(pid), [])
  const handleLikeChange = useCallback((pid: string, liked: boolean, likes_count: number | null) => {
    setPosts((prev) =>
      prev.map((p) => (p.post_id === pid ? { ...p, viewer_has_liked: liked, likes_count: likes_count ?? p.likes_count } : p))
    )
  }, [])

  const [composerOpen, setComposerOpen] = useState(false)
  const [composerKind, setComposerKind] = useState<"post" | "bee" | "story">("post")
  const [recadoOpen, setRecadoOpen] = useState(false)
  const publishItems: PublishItem[] = [
    { kind: "post", label: t("feedPost", "Post") },
    { kind: "bee", label: t("feedCurto", "Curto") },
    { kind: "recado", label: t("feedRecado", "Recado") },
  ]
  const onPick = (kind: string) => {
    if (kind === "recado") return setRecadoOpen(true)
    setComposerKind(kind as "post" | "bee")
    setComposerOpen(true)
  }
  const publishText = isSpace ? t("spacePublish", "Postar fotos e comentários deste evento") : t("feedPublish", "Publicar em Eventos")
  const publishMenu = (variant?: "block" | "bar") =>
    logged ? (
      <PublishMenuButton
        variant={variant}
        text={variant ? publishText : undefined}
        accent={GOLD}
        label={t("feedCompose", "Publicar")}
        items={publishItems}
        onPick={onPick}
      />
    ) : (
      <Link
        href={`/login?next=${encodeURIComponent(loginNext)}`}
        className="inline-flex border-2 border-[#0B0B0D] bg-[#F2B705] px-4 py-2 text-xs font-black uppercase text-[#0B0B0D]"
        style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}
      >
        {t("feedLoginToPost", "Entre para publicar")}
      </Link>
    )

  const categoryOptions = EVENT_CATEGORIES.filter((c) => !c.virtual).map((c) => ({ key: c.key, label: t(`cat_${c.key}`, c.label) }))

  if (!platformId) {
    if (!logged && !isSpace) {
      return (
        <div className="border-2 border-[#0B0B0D] bg-[#15120E] p-5 text-sm" style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}>
          <p className="font-black">{t("feedLoginTitle", "Entre para ver o feed de Eventos.")}</p>
          <div className="mt-3">{publishMenu()}</div>
        </div>
      )
    }
    if (platformError) return <p className="text-xs text-[#F5F1E8]/60">{t("feedError", "Não deu para carregar o feed.")}</p>
    return <div className="h-32 animate-pulse border-2 border-[#F5F1E8]/10 bg-[#15120E]" />
  }

  return (
    <div className="flex flex-col gap-3">
      {!isSpace && logged && (
        <div className="flex flex-wrap items-center gap-2">
          {(["all", "my_categories"] as Scope[]).map((k) => {
            const on = scope === k
            return (
              <button
                key={k}
                type="button"
                aria-pressed={on}
                onClick={() => setScope(k)}
                className={`border-2 border-[#0B0B0D] px-3 py-1.5 text-[11px] font-black uppercase ${
                  on ? "bg-[#F2B705] text-[#0B0B0D]" : "bg-[#15120E] text-[#F5F1E8]/80 hover:text-[#F5F1E8]"
                }`}
              >
                {k === "all" ? t("feedAll", "Tudo") : t("feedMine", "Minhas categorias")}
              </button>
            )
          })}
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="inline-flex items-center gap-1.5 border-2 border-[#F2B705] px-3 py-1.5 text-[11px] font-black uppercase text-[#F2B705] hover:bg-[#F2B705]/10"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
            {favs && favs.length
              ? t("feedEditCats", "Categorias ({n})").replace("{n}", String(favs.length))
              : t("feedPickCats", "Escolher categorias")}
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-36 animate-pulse border-2 border-[#F5F1E8]/10 bg-[#15120E]" />
          ))}
        </div>
      ) : needsCategories ? (
        <div className="border-2 border-[#0B0B0D] bg-[#15120E] p-5" style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}>
          <p className="text-sm font-black">{t("feedNeedsCats", "Escolha as categorias de que você gosta.")}</p>
          <p className="mt-1 text-xs text-[#F5F1E8]/70">
            {t("feedNeedsCatsDesc", "O feed passa a mostrar só posts de shows, teatro, cinema… do que você escolher.")}
          </p>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="mt-3 border-2 border-[#0B0B0D] bg-[#F2B705] px-4 py-2 text-xs font-black uppercase text-[#0B0B0D]"
            style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}
          >
            {t("feedPickCats", "Escolher categorias")}
          </button>
        </div>
      ) : posts.length === 0 ? (
        <div className="border-2 border-dashed border-[#F5F1E8]/20 p-5 text-sm">
          <p className="font-black">
            {isSpace
              ? t("spaceEmpty", "Ninguém postou sobre este evento ainda.")
              : t("feedEmpty", "Nada por aqui ainda.")}
          </p>
          <p className="mt-1 text-xs text-[#F5F1E8]/70">
            {isSpace
              ? t("spaceEmptyDesc", "Vai ou foi? Poste fotos, vídeos e comentários: o espaço fica aberto mesmo depois do evento.")
              : t("feedEmptyDesc", "Conte de um show, uma peça ou uma feira que você curtiu.")}
          </p>
          <div className="mt-3">{publishMenu()}</div>
        </div>
      ) : (
        <>
          <div>{publishMenu("bar")}</div>
          <div className="overflow-hidden border-2 border-[#0B0B0D] bg-[#0A0806]">
            {posts.map((post) => (
              <div key={post.post_id}>
                {!isSpace && post.event_ref && (
                  <Link
                    href={`/eventos/${post.event_ref.id_event}`}
                    className="flex items-center gap-1.5 border-b border-[#F5F1E8]/10 bg-[#15120E] px-3 py-1.5 text-[11px] font-black uppercase text-[#F2B705] hover:underline"
                  >
                    <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    <span className="truncate">{post.event_ref.title}</span>
                  </Link>
                )}
                <PortfolioPostCard
                  post={post}
                  filters={FEED_FILTERS}
                  commentsCount={post.comments_count ?? 0}
                  hideCommunityLink
                  onOpenComments={openPostComments}
                  onLikeChange={handleLikeChange}
                />
              </div>
            ))}
          </div>
          {hasMore && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => fetchPosts(false, cursor)}
                className="inline-flex items-center gap-2 border-2 border-[#F5F1E8]/25 px-5 py-2.5 text-[11px] font-black uppercase text-[#F5F1E8] hover:border-[#F5F1E8] disabled:opacity-60"
              >
                {loadingMore ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {t("feedLoadMore", "Ver mais")}
              </button>
            </div>
          )}
        </>
      )}

      <CommentsPanel
        postId={openCommentsFor}
        open={!!openCommentsFor}
        onClose={() => setOpenCommentsFor(null)}
        loginNextPath={loginNext}
        onCountChange={(pid, delta) =>
          setPosts((prev) =>
            prev.map((p) => (p.post_id === pid ? { ...p, comments_count: Math.max(0, (p.comments_count ?? 0) + delta) } : p))
          )
        }
      />

      {composerOpen && (
        <MediaComposer
          open
          mode={composerKind}
          communityId={platformId}
          communityName={isSpace && eventTitle ? eventTitle : t("title", "Eventos")}
          feedExtra={isSpace ? { event_id: eventId as number } : null}
          sportOptions={isSpace ? null : categoryOptions}
          defaultSport={isSpace ? null : favs?.[0] ?? null}
          sportField="event_category"
          sportTexts={{ label: t("composerCatLabel", "Categoria do post"), none: t("composerCatNone", "Sem categoria (só em Tudo)") }}
          onClose={() => setComposerOpen(false)}
          onPosted={() => {
            setComposerOpen(false)
            void fetchPosts(true)
          }}
        />
      )}
      {recadoOpen && (
        <RecadoComposer
          open
          communityId={platformId}
          feedExtra={isSpace ? { event_id: eventId as number } : null}
          onClose={() => setRecadoOpen(false)}
          onPosted={() => {
            setRecadoOpen(false)
            void fetchPosts(true)
          }}
        />
      )}
      {pickerOpen && (
        <CategoryPicker
          initial={favs ?? []}
          onClose={() => setPickerOpen(false)}
          onSaved={(cats) => {
            setFavs(cats)
            setPickerOpen(false)
            if (cats.length) setScope("my_categories")
            else if (scope === "my_categories") void fetchPosts(true)
          }}
        />
      )}
    </div>
  )
}
