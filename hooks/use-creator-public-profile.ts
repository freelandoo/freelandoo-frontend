"use client"

import { useCallback, useEffect, useState } from "react"
import type { FreelancerProfile, PortfolioItem } from "@/lib/types/freelancer-profile"
import { fetchWithLog } from "@/lib/fetch-with-log"
import { getStoredUser } from "@/lib/auth"

export type ClanMemberSummary = {
  id_member_profile: string
  id_user: string
  role: "owner" | "member"
  display_name: string
  avatar_url: string | null
  username: string
}

type Options = { kind?: "profile" | "clan" }

/** Perfil público (creator ou clan) + portfólio; detecta se o visitante é o dono (`/api/users/me`). */
/** Página do portfólio (o back pagina por cursor desde a G-17; sem parâmetro ele corta em 200). */
export const PORTFOLIO_PAGE_SIZE = 24

type PortfolioPage = { items: PortfolioItem[]; nextCursor: string | null }

function parsePortfolioPage(data: unknown): PortfolioPage {
  if (Array.isArray(data)) return { items: data as PortfolioItem[], nextCursor: null }
  const d = (data ?? {}) as { items?: PortfolioItem[]; portfolio?: PortfolioItem[]; next_cursor?: string | null }
  return { items: d.items ?? d.portfolio ?? [], nextCursor: d.next_cursor || null }
}

export function useCreatorPublicProfile(profileId: string, options: Options = {}) {
  const kind = options.kind ?? "profile"
  const [profile, setProfile] = useState<FreelancerProfile | null>(null)
  const [portfolioItems, setPortfolioItems] = useState<PortfolioItem[]>([])
  const [members, setMembers] = useState<ClanMemberSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isOwnProfile, setIsOwnProfile] = useState(false)
  const [portfolioNextCursor, setPortfolioNextCursor] = useState<string | null>(null)
  const [portfolioLoadingMore, setPortfolioLoadingMore] = useState(false)

  const fetchPortfolioPage = useCallback(
    async (cursor: string | null): Promise<PortfolioPage | null> => {
      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null
      const qs = new URLSearchParams({ limit: String(PORTFOLIO_PAGE_SIZE) })
      if (cursor) qs.set("cursor", cursor)
      const res = await fetchWithLog(
        "useCreatorPublicProfile:portfolio",
        `/api/profile/${profileId}/portfolio?${qs.toString()}`,
        token ? { headers: { Authorization: `Bearer ${token}` } } : undefined
      )
      if (!res.ok) return null
      return parsePortfolioPage(await res.json())
    },
    [profileId]
  )

  /** Recarrega do começo (depois de publicar/apagar um item). */
  const reloadPortfolio = useCallback(async () => {
    try {
      const page = await fetchPortfolioPage(null)
      if (!page) return
      setPortfolioItems(page.items)
      setPortfolioNextCursor(page.nextCursor)
    } catch {
      // silencioso
    }
  }, [fetchPortfolioPage])

  /** Próxima página, emendada no fim (sem repetir item que já está na tela). */
  const loadMorePortfolio = useCallback(async () => {
    if (!portfolioNextCursor || portfolioLoadingMore) return
    setPortfolioLoadingMore(true)
    try {
      const page = await fetchPortfolioPage(portfolioNextCursor)
      if (!page) return
      setPortfolioItems((prev) => {
        const seen = new Set(prev.map((i) => i.id_portfolio_item))
        return [...prev, ...page.items.filter((i) => !seen.has(i.id_portfolio_item))]
      })
      setPortfolioNextCursor(page.nextCursor)
    } catch {
      // silencioso
    } finally {
      setPortfolioLoadingMore(false)
    }
  }, [fetchPortfolioPage, portfolioNextCursor, portfolioLoadingMore])

  useEffect(() => {
    const storedToken = localStorage.getItem("token")

    if (!profileId) {
      setLoading(false)
      return
    }

    const mapClanToProfile = (clan: Record<string, unknown> & {
      members?: ClanMemberSummary[]
    }): FreelancerProfile => {
      const ownerMember = (clan.members ?? []).find((m) => m.role === "owner")
      const now = new Date().toISOString()
      return {
        id_profile: String(clan.id_profile ?? profileId),
        id_user: ownerMember?.id_user ?? "",
        username: (clan.username as string | null | undefined) ?? null,
        id_category: 0,
        desc_category: "Clan",
        profession_slug: null,
        machine_slug: (clan.machine_slug as string | null | undefined) ?? null,
        machine_name: (clan.machine_name as string | null | undefined) ?? null,
        display_name: (clan.display_name as string) ?? "",
        bio: ((clan.bio as string | null | undefined) ?? "") || "",
        avatar_url: (clan.avatar_url as string | null | undefined) ?? null,
        user_avatar: null,
        is_active: true,
        is_visible: true,
        is_paid: true,
        is_published: true,
        deleted_at: null,
        created_at: now,
        updated_at: now,
        estado: ((clan.estado as string | null | undefined) ?? "") || "",
        municipio: ((clan.municipio as string | null | undefined) ?? "") || "",
        subcategories: [],
        statuses: [],
        social_media: [],
      }
    }

    const fetchProfile = async () => {
      setLoading(true)
      setError(null)

      try {
        const url =
          kind === "clan"
            ? `/api/public/clans/${profileId}`
            : `/api/profile/${profileId}`
        const response = await fetchWithLog(`useCreatorPublicProfile:${kind}`, url)

        if (!response.ok) throw new Error(kind === "clan" ? "Clan não encontrado" : "Perfil não encontrado")

        const data = await response.json()
        let p: FreelancerProfile
        if (kind === "clan") {
          const clanData = data.clan ?? data
          p = mapClanToProfile(clanData)
          setMembers(clanData.members ?? [])
        } else {
          p = data.profile ?? data
        }
        setProfile(p)

        if (storedToken && p.id_user) {
          // Dono? O id_user do logado já está no localStorage (preenchido pelo
          // use-auth). Comparar local evita um /api/users/me por perfil aberto.
          const me = getStoredUser()
          if (me?.id_user) setIsOwnProfile(me.id_user === p.id_user)
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro ao carregar perfil")
      } finally {
        setLoading(false)
      }
    }

    fetchProfile()
    setPortfolioNextCursor(null)
    reloadPortfolio()
  }, [profileId, kind, reloadPortfolio])

  return {
    profile,
    setProfile,
    portfolioItems,
    setPortfolioItems,
    portfolioNextCursor,
    portfolioLoadingMore,
    loadMorePortfolio,
    reloadPortfolio,
    members,
    loading,
    error,
    isOwnProfile,
  }
}
