"use client"

// /politica — A PLATAFORMA POLÍTICA da Freelandoo (mig 474).
//
// ⚠️ PLATAFORMA, NÃO COMUNIDADE (moldes do Games): linha única, ninguém entra,
// ninguém é dono. Todo usuário logado lê e publica. O feed é o `feed-posts`
// da máquina de comunidade (curtida, comentário, denúncia, XP já existem).
//
// ⚠️ TEMA E CIDADE SÃO DO BACKEND: o post ganha `topic` (o que o autor
// escolheu) e `cod_municipio` (a residência declarada de quem publicou, no
// momento da publicação). "Minha cidade" filtra por esse carimbo — nunca pela
// cidade de agora do autor, senão mudar de cidade levaria os posts junto.
//
// ⚠️ AS ABAS (Feed / Serviços / Produtos) vêm de `?aba=`, lido do `window`
// num efeito (regra 8: `useSearchParams` obrigaria Suspense).

import { useCallback, useEffect, useMemo, useState } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { AlertCircle, Loader2, MapPinned } from "lucide-react"
import { useMeProfile } from "@/hooks/use-me-profile"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getStoredUser, getToken } from "@/lib/auth"
import type { FeedFilters, FeedPost } from "@/lib/types/portfolio-feed"
import { PublishMenuButton, type PublishItem } from "@/components/composer/publish-menu-button"
import { PoliticaShell } from "./_components/politica-shell"
import { PoliticaHeadcard } from "./_components/politica-headcard"
import { CHIP, GOLD, STEEL, StateBox } from "./_components/politica-ui"
import { politicsApi, type Topic } from "./_components/politica-api"

const PortfolioPostCard = dynamic(
  () => import("@/components/feed/portfolio-post-card").then((m) => m.PortfolioPostCard),
  { ssr: false }
)
const CommentsPanel = dynamic(
  () => import("@/components/comments/comments-panel").then((m) => m.CommentsPanel),
  { ssr: false }
)
const MediaComposer = dynamic(
  () => import("@/components/composer/MediaComposer").then((m) => m.MediaComposer),
  { ssr: false }
)
const RecadoComposer = dynamic(
  () => import("@/components/composer/RecadoComposer").then((m) => m.RecadoComposer),
  { ssr: false }
)
const CommunityListings = dynamic(
  () =>
    import("@/app/(header-only)/comunidades/[id]/_components/community-listings").then((m) => m.CommunityListings),
  { ssr: false }
)

const FEED_FILTERS: FeedFilters = {
  id_machine: null,
  id_category: null,
  estado: null,
  municipio: null,
  level_min: null,
}

type Tab = "feed" | "servicos" | "produtos"
const TABS: Tab[] = ["feed", "servicos", "produtos"]

type Platform = { id_profile: string; display_name: string | null }

export default function PoliticaPage() {
  const tr = useTranslations("Politica")
  const { perfil } = useMeProfile()

  const [tab, setTab] = useState<Tab>("feed")
  useEffect(() => {
    const a = new URLSearchParams(window.location.search).get("aba")
    if (a && (TABS as string[]).includes(a)) setTab(a as Tab)
  }, [])
  const pickTab = useCallback((next: Tab) => {
    setTab(next)
    const url = new URL(window.location.href)
    if (next === "feed") url.searchParams.delete("aba")
    else url.searchParams.set("aba", next)
    window.history.replaceState(null, "", url.toString())
  }, [])

  const [platform, setPlatform] = useState<Platform | null>(null)
  const [loadingPlatform, setLoadingPlatform] = useState(true)
  const [error, setError] = useState("")
  const [topics, setTopics] = useState<Topic[]>([])

  const [posts, setPosts] = useState<FeedPost[]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [loadingPosts, setLoadingPosts] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [topic, setTopic] = useState<string | null>(null)
  const [scope, setScope] = useState<"all" | "my_city">("all")
  const [needsMunicipio, setNeedsMunicipio] = useState(false)

  const [composerOpen, setComposerOpen] = useState(false)
  const [composerKind, setComposerKind] = useState<"post" | "bee" | "story">("post")
  const [recadoOpen, setRecadoOpen] = useState(false)
  const [openCommentsFor, setOpenCommentsFor] = useState<string | null>(null)

  const openPostComments = useCallback((pid: string) => setOpenCommentsFor(pid), [])
  const handleLikeChange = useCallback((pid: string, liked: boolean, likes_count: number | null) => {
    setPosts((prev) =>
      prev.map((p) => (p.post_id === pid ? { ...p, viewer_has_liked: liked, likes_count: likes_count ?? p.likes_count } : p))
    )
  }, [])

  useEffect(() => {
    if (!getToken()) {
      setLoadingPlatform(false)
      setError(tr("needLogin", "Entre na sua conta para abrir a Política."))
      return
    }
    let cancelled = false
    politicsApi
      .platform()
      .then((d) => !cancelled && setPlatform(d.community))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : String(e)))
      .finally(() => !cancelled && setLoadingPlatform(false))
    politicsApi
      .topics()
      .then((d) => !cancelled && setTopics(d.topics || []))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [tr])

  const fetchPosts = useCallback(
    async (reset: boolean, next?: string | null) => {
      if (!platform?.id_profile) return
      if (reset) setLoadingPosts(true)
      else setLoadingMore(true)
      try {
        const sp = new URLSearchParams({ limit: "10" })
        if (!reset && next) sp.set("cursor", next)
        if (topic) sp.set("topic", topic)
        if (scope === "my_city") sp.set("scope", "my_city")
        const token = getToken()
        const r = await fetch(`/api/communities/${platform.id_profile}/feed-posts?${sp.toString()}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          cache: "no-store",
        })
        const d = await r.json().catch(() => ({}))
        const items: FeedPost[] = Array.isArray(d.items) ? d.items : []
        setPosts((prev) => (reset ? items : [...prev, ...items]))
        setCursor(d.next_cursor || null)
        setHasMore(!!d.has_more)
        setNeedsMunicipio(!!d.needs_municipio)
      } finally {
        if (reset) setLoadingPosts(false)
        else setLoadingMore(false)
      }
    },
    [platform?.id_profile, topic, scope]
  )

  useEffect(() => {
    if (tab === "feed") void fetchPosts(true)
  }, [fetchPosts, tab])

  const publishItems: PublishItem[] = [
    { kind: "post", label: tr("postLabel", "Post") },
    { kind: "bee", label: tr("curtoLabel", "Curto") },
    { kind: "story", label: tr("beeLabel", "Bee") },
    { kind: "recado", label: tr("recadoLabel", "Recado") },
  ]
  const onPick = (kind: string) => {
    if (kind === "recado") {
      setRecadoOpen(true)
      return
    }
    setComposerKind(kind as "post" | "bee" | "story")
    setComposerOpen(true)
  }

  const topicOptions = useMemo(() => topics.map((x) => ({ key: x.key, label: tr(`topic_${x.key}`, x.label) })), [topics, tr])

  const stored = getStoredUser()
  const currentUserId = stored?.id_user ?? null
  const isAdmin = !!stored?.is_admin || !!stored?.roles?.some((r) => r.desc_role === "Administrator")

  const tabLabel = (k: Tab) =>
    k === "feed" ? tr("tabFeed", "Feed") : k === "servicos" ? tr("tabServicos", "Serviços") : tr("tabProdutos", "Produtos")

  return (
    <PoliticaShell>
      <PoliticaHeadcard
        perfil={perfil}
        title={tr("platformTitle", "Política")}
        backHref="/account"
        action={
          tab === "feed" ? (
            <PublishMenuButton accent={STEEL} label={tr("composeCta", "Publicar")} items={publishItems} onPick={onPick} />
          ) : null
        }
      />

      <section className="mx-auto mt-8 w-full max-w-5xl px-3 md:px-10">
        <div role="tablist" aria-label={tr("tabsAria", "Seções da Política")} className="mb-4 flex flex-wrap gap-2">
          {TABS.map((k) => {
            const on = tab === k
            return (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => pickTab(k)}
                className={CHIP}
                style={on ? { background: GOLD, color: "#0B0B0D" } : { background: "#111A26", color: "#F5F1E8" }}
              >
                {tabLabel(k)}
              </button>
            )
          })}
        </div>

        {error ? (
          <StateBox
            icon={<AlertCircle className="h-6 w-6" />}
            title={tr("loadFailedTitle", "Não deu pra carregar.")}
            desc={error}
            accent={STEEL}
            action={
              !getToken() ? (
                <Link
                  href="/login?next=/politica"
                  className="inline-flex border-2 border-[#0B0B0D] px-4 py-2 text-xs font-extrabold uppercase tracking-[0.12em]"
                  style={{ background: GOLD, color: "#0B0B0D" }}
                >
                  {tr("loginCta", "Entrar")}
                </Link>
              ) : undefined
            }
          />
        ) : tab !== "feed" ? (
          platform ? (
            <CommunityListings
              communityId={platform.id_profile}
              kind={tab === "servicos" ? "service" : "product"}
              accent={STEEL}
              canPublish={!!currentUserId}
              isAdmin={isAdmin}
              currentUserId={currentUserId}
              canBuy={false}
            />
          ) : (
            <div className="h-40 animate-pulse border-2 border-[#F5F1E8]/10 bg-[#111A26]" />
          )
        ) : (
          <>
            <div role="group" aria-label={tr("scopeAria", "Recorte do feed")} className="mb-2 flex flex-wrap gap-2">
              {(["all", "my_city"] as const).map((sc) => {
                const on = scope === sc
                return (
                  <button
                    key={sc}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setScope(sc)}
                    className={CHIP}
                    style={on ? { background: STEEL, color: "#F5F1E8" } : { background: "#111A26", color: "#F5F1E8" }}
                  >
                    {sc === "all" ? tr("scopeAll", "Brasil") : tr("scopeMyCity", "Minha cidade")}
                  </button>
                )
              })}
            </div>
            {topics.length > 0 && (
              <div
                role="group"
                aria-label={tr("topicAria", "Filtrar por tema")}
                className="mb-4 flex gap-2 overflow-x-auto pb-1"
              >
                <button
                  type="button"
                  aria-pressed={topic === null}
                  onClick={() => setTopic(null)}
                  className={`${CHIP} shrink-0`}
                  style={topic === null ? { background: GOLD, color: "#0B0B0D" } : { background: "#111A26", color: "#F5F1E8" }}
                >
                  {tr("topicAll", "Todos os temas")}
                </button>
                {topicOptions.map((o) => {
                  const on = topic === o.key
                  return (
                    <button
                      key={o.key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setTopic(on ? null : o.key)}
                      className={`${CHIP} shrink-0`}
                      style={on ? { background: GOLD, color: "#0B0B0D" } : { background: "#111A26", color: "#F5F1E8" }}
                    >
                      {o.label}
                    </button>
                  )
                })}
              </div>
            )}

            {loadingPlatform || loadingPosts ? (
              <div className="flex flex-col gap-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-40 animate-pulse border-2 border-[#F5F1E8]/10 bg-[#111A26]" />
                ))}
              </div>
            ) : posts.length === 0 && scope === "my_city" && needsMunicipio ? (
              <StateBox
                icon={<MapPinned className="h-6 w-6" />}
                title={tr("needsCityTitle", "Você ainda não disse onde mora.")}
                desc={tr("needsCityDesc", "Escolha o seu município para ver o que a sua cidade está discutindo.")}
                accent={STEEL}
                action={
                  <Link
                    href="/politica/cidade"
                    className="inline-flex border-2 border-[#0B0B0D] px-4 py-2 text-xs font-extrabold uppercase tracking-[0.12em]"
                    style={{ background: GOLD, color: "#0B0B0D" }}
                  >
                    {tr("needsCityCta", "Escolher meu município")}
                  </Link>
                }
              />
            ) : posts.length === 0 ? (
              <PublishMenuButton
                variant="block"
                text={tr("publishCta", "Publicar na Política")}
                accent={STEEL}
                label={tr("composeCta", "Publicar")}
                items={publishItems}
                onPick={onPick}
              />
            ) : (
              <div className="space-y-3">
                <PublishMenuButton
                  variant="bar"
                  text={tr("publishCta", "Publicar na Política")}
                  accent={STEEL}
                  label={tr("composeCta", "Publicar")}
                  items={publishItems}
                  onPick={onPick}
                />
                <div className="overflow-hidden border-2 border-[#0B0B0D] bg-[#0A1018]">
                  {posts.map((post) => (
                    <PortfolioPostCard
                      key={post.post_id}
                      post={post}
                      filters={FEED_FILTERS}
                      commentsCount={post.comments_count ?? 0}
                      hideCommunityLink
                      onOpenComments={openPostComments}
                      onLikeChange={handleLikeChange}
                    />
                  ))}
                </div>
                {hasMore && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={() => fetchPosts(false, cursor)}
                      className="inline-flex items-center gap-2 border-2 border-[#F5F1E8]/25 px-5 py-2.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#F5F1E8] transition hover:border-[#F5F1E8] disabled:opacity-60"
                    >
                      {loadingMore ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                      {tr("loadMore", "Carregar mais")}
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </section>

      <CommentsPanel
        postId={openCommentsFor}
        open={!!openCommentsFor}
        onClose={() => setOpenCommentsFor(null)}
        loginNextPath="/politica"
        onCountChange={(pid, delta) =>
          setPosts((prev) =>
            prev.map((p) =>
              p.post_id === pid ? { ...p, comments_count: Math.max(0, (p.comments_count ?? 0) + delta) } : p
            )
          )
        }
      />

      {composerOpen && platform && (
        <MediaComposer
          open
          mode={composerKind}
          communityId={platform.id_profile}
          communityName={platform.display_name || tr("platformTitle", "Política")}
          topicOptions={topicOptions}
          defaultTopic={topic ?? undefined}
          onClose={() => setComposerOpen(false)}
          onPosted={() => {
            setComposerOpen(false)
            void fetchPosts(true)
          }}
        />
      )}

      {recadoOpen && platform && (
        <RecadoComposer
          open
          communityId={platform.id_profile}
          topic={topic ?? undefined}
          onClose={() => setRecadoOpen(false)}
          onPosted={() => {
            setRecadoOpen(false)
            void fetchPosts(true)
          }}
        />
      )}
    </PoliticaShell>
  )
}
