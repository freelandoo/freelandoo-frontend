"use client"

// /politica — BRASIL DE TODOS, a comunidade nacional da Freelandoo (migs 474/787; nasceu Política).
//
// ⚠️ PLATAFORMA, NÃO COMUNIDADE (moldes do Games): linha única, ninguém entra,
// ninguém é dono. Todo usuário logado lê e publica. O feed é o `feed-posts`
// da máquina de comunidade (curtida, comentário, denúncia, XP já existem).
//
// ⚠️ AS ABAS SÃO AS DO ESPORTES (pedido do Alex, 2026-12-01): FEED (todo
// mundo), MINHA CIDADE, SERVIÇOS e PRODUTOS. Sem filtro de tema — o feed é o
// feed normal. A aba vale na URL (`?aba=cidade|servicos|produtos`), lida do
// `window` num efeito (regra 8).
//
// ⚠️ "MINHA CIDADE" É A DO PERFIL: Estado + Município do Editar perfil. O
// backend carimba cada post com a cidade do perfil do autor NA HORA de
// publicar e filtra pela cidade do perfil de quem olha (`scope=my_city`).
// Trocar a cidade é no Editar perfil — não existe escolha aqui dentro.

import { useCallback, useEffect, useState } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { motion } from "framer-motion"
import { AlertCircle, Loader2, MapPinned } from "lucide-react"
import { useMeProfile } from "@/hooks/use-me-profile"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getStoredUser, getToken } from "@/lib/auth"
import type { FeedFilters, FeedPost } from "@/lib/types/portfolio-feed"
import { PublishMenuButton, type PublishItem } from "@/components/composer/publish-menu-button"
import { SPRING } from "@/components/motion/motion"
import { PoliticaShell } from "./_components/politica-shell"
import { PoliticaHeadcard } from "./_components/politica-headcard"
import { NoCityBox } from "./_components/no-city-box"
import { GOLD, STEEL, StateBox } from "./_components/politica-ui"
import { EDIT_PROFILE_HREF, politicsApi, type ResidenceState } from "./_components/politica-api"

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

type Tab = "feed" | "cidade" | "servicos" | "produtos"
const TABS: Tab[] = ["feed", "cidade", "servicos", "produtos"]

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
  const [city, setCity] = useState<ResidenceState | null>(null)

  const [posts, setPosts] = useState<FeedPost[]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [loadingPosts, setLoadingPosts] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [needsMunicipio, setNeedsMunicipio] = useState(false)

  const [composerOpen, setComposerOpen] = useState(false)
  const [composerKind, setComposerKind] = useState<"post" | "bee" | "story">("post")
  const [recadoOpen, setRecadoOpen] = useState(false)
  const [openCommentsFor, setOpenCommentsFor] = useState<string | null>(null)

  // Estáveis por exigência do `memo` do `PortfolioPostCard`.
  const openPostComments = useCallback((pid: string) => setOpenCommentsFor(pid), [])
  const handleLikeChange = useCallback((pid: string, liked: boolean, likes_count: number | null) => {
    setPosts((prev) =>
      prev.map((p) => (p.post_id === pid ? { ...p, viewer_has_liked: liked, likes_count: likes_count ?? p.likes_count } : p))
    )
  }, [])

  useEffect(() => {
    if (!getToken()) {
      setLoadingPlatform(false)
      setError(tr("needLogin", "Entre na sua conta para abrir o Brasil de Todos."))
      return
    }
    let cancelled = false
    politicsApi
      .platform()
      .then((d) => !cancelled && setPlatform(d.community))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : String(e)))
      .finally(() => !cancelled && setLoadingPlatform(false))
    // A cidade do perfil — o nome que aparece na aba "Minha cidade".
    politicsApi
      .myResidence()
      .then((d) => !cancelled && setCity(d))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [tr])

  const feedTab = tab === "feed" || tab === "cidade"

  const fetchPosts = useCallback(
    async (reset: boolean, next?: string | null) => {
      if (!platform?.id_profile) return
      if (reset) setLoadingPosts(true)
      else setLoadingMore(true)
      try {
        const sp = new URLSearchParams({ limit: "10" })
        if (!reset && next) sp.set("cursor", next)
        if (tab === "cidade") sp.set("scope", "my_city")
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
    [platform?.id_profile, tab]
  )

  useEffect(() => {
    if (tab === "feed" || tab === "cidade") void fetchPosts(true)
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

  const stored = getStoredUser()
  const currentUserId = stored?.id_user ?? null
  const isAdmin = !!stored?.is_admin || !!stored?.roles?.some((r) => r.desc_role === "Administrator")

  const res = city?.residence ?? null
  const tabLabel = (k: Tab) =>
    k === "feed"
      ? tr("tabFeed", "Feed")
      : k === "cidade"
        ? tr("tabMyCity", "Minha cidade")
        : k === "servicos"
          ? tr("tabServicos", "Serviços")
          : tr("tabProdutos", "Produtos")

  const publishText = tr("publishCta", "Publicar no Brasil de Todos")
  const publishMenu = (variant?: "block" | "bar") => (
    <PublishMenuButton
      variant={variant}
      text={variant ? publishText : undefined}
      accent={STEEL}
      label={tr("composeCta", "Publicar")}
      items={publishItems}
      onPick={onPick}
    />
  )

  return (
    <PoliticaShell>
      <PoliticaHeadcard
        perfil={perfil}
        title={tr("platformTitle", "Brasil de Todos")}
        backHref="/account"
        action={feedTab ? publishMenu() : null}
      />

      {/* As abas — a mesma grade do Esportes: colunas iguais que quebram em
          linhas, sem rolagem horizontal; o marcador é UM bloco que desliza. */}
      <nav className="mx-auto mt-6 w-full max-w-5xl px-3 md:px-10" aria-label={tr("tabsAria", "Seções do Brasil de Todos")}>
        <div
          className="grid grid-cols-[repeat(auto-fit,minmax(104px,1fr))] border-2 border-[#0B0B0D]"
          style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}
        >
          {TABS.map((k) => {
            const on = tab === k
            return (
              <motion.button
                key={k}
                type="button"
                onClick={() => pickTab(k)}
                aria-pressed={on}
                whileTap={{ y: 2 }}
                className={`relative min-w-0 px-3 py-2.5 text-[11px] font-black uppercase tracking-[0.12em] transition-colors ${
                  on ? "text-[#0B0B0D]" : "bg-[#111A26] text-[#F5F1E8]/80 hover:text-[#F5F1E8]"
                }`}
              >
                {on && <motion.span layoutId="pol-root-tab" className="absolute inset-0" style={{ background: GOLD }} transition={SPRING.pill} />}
                <span className="relative block truncate">{tabLabel(k)}</span>
              </motion.button>
            )
          })}
        </div>
      </nav>

      <section className="mx-auto mt-6 w-full max-w-5xl px-0 md:px-10">
        {error ? (
          <div className="px-3 md:px-0">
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
          </div>
        ) : !feedTab ? (
          <div className="px-3 md:px-0">
            {platform ? (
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
            )}
          </div>
        ) : (
          <>
            {tab === "cidade" && res && (
              <div
                className="mx-3 mb-4 flex flex-wrap items-center gap-3 border-2 border-[#0B0B0D] px-4 py-3 md:mx-0"
                style={{ background: STEEL, boxShadow: "3px 3px 0 0 #0B0B0D" }}
              >
                <MapPinned className="h-5 w-5 shrink-0" style={{ color: GOLD }} />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#C9D2DD]">
                    {tr("myCityKicker", "Sua cidade")}
                  </p>
                  <p className="truncate text-base font-extrabold">
                    {res.nome} · {res.uf}
                  </p>
                </div>
                <Link
                  href="/politica/cidade"
                  className="border-2 border-[#0B0B0D] px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.14em]"
                  style={{ background: GOLD, color: "#0B0B0D", boxShadow: "3px 3px 0 0 #0B0B0D" }}
                >
                  {tr("pillCidade", "Minha Cidade")}
                </Link>
                <Link
                  href={EDIT_PROFILE_HREF}
                  className="border-2 border-[#0B0B0D] bg-[#0B0B0D] px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#F5F1E8]"
                >
                  {tr("changeInProfile", "Trocar no perfil")}
                </Link>
              </div>
            )}

            {loadingPlatform || loadingPosts ? (
              <div className="flex flex-col gap-3 px-3 md:px-0">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-40 animate-pulse border-2 border-[#F5F1E8]/10 bg-[#111A26]" />
                ))}
              </div>
            ) : tab === "cidade" && (needsMunicipio || !res) ? (
              <div className="px-3 md:px-0">
                <NoCityBox state={city} />
              </div>
            ) : posts.length === 0 ? (
              <div className="px-3 md:px-0">{publishMenu("block")}</div>
            ) : (
              <div className="space-y-3">
                <div className="px-3 md:px-0">{publishMenu("bar")}</div>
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
          communityName={platform.display_name || tr("platformTitle", "Brasil de Todos")}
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
