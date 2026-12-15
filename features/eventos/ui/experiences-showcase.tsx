"use client"

// Vitrine "Experiências" (fatia E5): os eventos que a pessoa DISSE que foi,
// mostrados no perfil. Nasce desligada; o back decide quem vê (público,
// seguidores, amigos; menor = só amigos; bloqueio e perfil oculto escondem) e
// responde 404 igual para "não existe" e "não pode ver". Só ano/mês e cidade:
// horário, sessão, sala e local nunca chegam aqui.

import { useEffect, useMemo, useState, type ReactNode } from "react"
import Link from "next/link"
import { Award, Camera, EyeOff, MapPin, Settings2, Star, Ticket } from "lucide-react"
import { useLocale, useTranslations } from "@/components/i18n/I18nProvider"
import { categoryOf } from "../eventCategories"
import { eventsApi, type PublicShowcase, type ShowcaseBadge, type ShowcaseItem, type ShowcaseMovie, type ShowcaseStats } from "../events-api"
import { EventCover } from "./event-card"
import { MovieCover } from "./movie-card"

type Tr = (key: string, fallback: string) => string

export const SHOWCASE_MANAGE_HREF = "/eventos/experiencias"

/** "mar. de 2026" no idioma da tela — sem dia, sem hora. */
export function monthYear(year: number | null, month: number | null, locale: string): string {
  if (!year) return ""
  if (!month) return String(year)
  return new Date(Date.UTC(year, month - 1, 15)).toLocaleDateString(locale, { month: "short", year: "numeric", timeZone: "UTC" })
}

function Stars({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${n}/5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={`h-3 w-3 ${i <= n ? "fill-[#F2B705] text-[#F2B705]" : "text-[#F5F1E8]/25"}`} />
      ))}
    </span>
  )
}

function StatsBar({ stats, t }: { stats: ShowcaseStats; t: Tr }) {
  const top = stats.top_category ? categoryOf(stats.top_category) : null
  const cells: [string, string][] = [
    [String(stats.total), t("scStatEvents", "experiências")],
    [String(stats.cities), t("scStatCities", "cidades")],
  ]
  if (stats.rating_avg != null) cells.push([stats.rating_avg.toFixed(1), t("scStatAvg", "nota média")])
  if (stats.reviews > 0) cells.push([String(stats.reviews), t("scStatReviews", "resenhas")])
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {cells.map(([v, l]) => (
        <div key={l} className="border-2 border-[#0B0B0D] bg-[#1D1810] px-2.5 py-1.5">
          <p className="text-lg font-black leading-none text-[#F2B705]">{v}</p>
          <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F5F1E8]/70">{l}</p>
        </div>
      ))}
      {top && (
        <div className="border-2 border-[#0B0B0D] px-2.5 py-1.5" style={{ background: top.color }}>
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#0B0B0D]/80">{t("scStatTop", "mais frequente")}</p>
          <p className="text-xs font-black uppercase text-[#0B0B0D]">{t(`cat_${top.key}`, top.label)}</p>
        </div>
      )}
    </div>
  )
}

function ItemCard({ it, t, locale, actions }: { it: ShowcaseItem; t: Tr; locale: string; actions?: ReactNode }) {
  const cat = categoryOf(it.category)
  const where = [it.municipio, it.uf].filter(Boolean).join("/")
  return (
    <article
      className={`flex flex-col border-2 border-[#0B0B0D] bg-[#15120E] ${it.hidden ? "opacity-60" : ""}`}
      style={{ boxShadow: `3px 3px 0 0 ${it.favorite ? "#F2B705" : "#0B0B0D"}` }}
    >
      <Link href={`/eventos/${it.id_event}`} className="relative block">
        <EventCover category={it.category} image={it.image_url} title={it.title} className="h-28" iconSize="h-8 w-8" />
        {it.favorite && (
          <span className="absolute left-1.5 top-1.5 flex items-center gap-1 border border-[#0B0B0D] bg-[#F2B705] px-1.5 text-[10px] font-black uppercase text-[#0B0B0D]">
            <Star className="h-3 w-3 fill-[#0B0B0D]" /> {t("scFavorite", "Destaque")}
          </span>
        )}
        {it.hidden && (
          <span className="absolute right-1.5 top-1.5 flex items-center gap-1 border border-[#0B0B0D] bg-[#0B0B0D] px-1.5 text-[10px] font-black uppercase text-[#F5F1E8]">
            <EyeOff className="h-3 w-3" /> {t("scHiddenTag", "Oculto")}
          </span>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-1 p-2.5">
        <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: cat.color }}>
          {t(`cat_${cat.key}`, cat.label)}
        </p>
        <Link href={`/eventos/${it.id_event}`} className="line-clamp-2 text-sm font-black leading-tight hover:underline">
          {it.title}
        </Link>
        <p className="flex items-center gap-1 text-[11px] text-[#F5F1E8]/70">
          <MapPin className="h-3 w-3 shrink-0" />
          <span className="truncate">{[monthYear(it.year, it.month, locale), where].filter(Boolean).join(" · ")}</span>
        </p>
        {it.rating != null && <Stars n={it.rating} />}
        {it.review && <p className="line-clamp-3 text-xs italic text-[#F5F1E8]/80">“{it.review}”</p>}
        {(it.posts_count > 0 || it.photos.length > 0) && (
          <Link href={`/eventos/${it.id_event}`} className="mt-1 flex items-center gap-1.5">
            {it.photos.map((src) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={src} src={src} alt="" loading="lazy" decoding="async" className="h-9 w-9 border border-[#0B0B0D] object-cover" />
            ))}
            {it.posts_count > 0 && (
              <span className="flex items-center gap-1 text-[11px] font-bold text-[#F2B705]">
                <Camera className="h-3 w-3" />
                {(it.posts_count === 1 ? t("scPostsOne", "1 post") : t("scPostsN", "{n} posts")).replace("{n}", String(it.posts_count))}
              </span>
            )}
          </Link>
        )}
        {actions && <div className="mt-auto flex flex-wrap gap-1.5 pt-2">{actions}</div>}
      </div>
    </article>
  )
}

const TIER_COLOR: Record<ShowcaseBadge["tier"], string> = { bronze: "#C07A3A", prata: "#C9C2B6", ouro: "#F2B705" }

/** E10: selos da vitrine (contagem do que está visível; seguem a privacidade dela). */
export function BadgesStrip({ badges }: { badges?: ShowcaseBadge[] }) {
  const t = useTranslations("Eventos") as Tr
  if (!badges || badges.length === 0) return null
  const name = (key: string) => {
    if (key.startsWith("cat:")) {
      const cat = categoryOf(key.slice(4))
      return t("badgeCategory", "Fã de {cat}").replace("{cat}", t(`cat_${cat.key}`, cat.label))
    }
    const base: Record<string, string> = { cinephile: "Cinéfilo", regular: "Assíduo", explorer: "Explorador", critic: "Crítico" }
    return t(`badge_${key}`, base[key] || key)
  }
  return (
    <div className="mt-3 flex flex-wrap gap-2" aria-label={t("badgesTitle", "Selos")}>
      {badges.map((b) => (
        <span
          key={b.key}
          title={b.next ? t("badgeNext", "{count} de {next} para o próximo nível").replace("{count}", String(b.count)).replace("{next}", String(b.next)) : t("badgeMax", "Nível máximo")}
          className="flex items-center gap-1.5 border-2 border-[#0B0B0D] bg-[#15120E] px-2 py-1 text-[11px] font-black uppercase"
          style={{ boxShadow: `2px 2px 0 0 ${TIER_COLOR[b.tier]}` }}
        >
          <Award className="h-3.5 w-3.5" style={{ color: TIER_COLOR[b.tier] }} />
          {name(b.key)}
          <span style={{ color: TIER_COLOR[b.tier] }}>· {t(`badgeTier_${b.tier}`, b.tier)}</span>
        </span>
      ))}
    </div>
  )
}

/** Lista com filtro por ano e categoria; sem filtro de ano, agrupa por ano. */
export function ExperiencesView({
  items,
  stats,
  actionsFor,
}: {
  items: ShowcaseItem[]
  stats: ShowcaseStats | null
  actionsFor?: (it: ShowcaseItem) => ReactNode
}) {
  const t = useTranslations("Eventos") as Tr
  const locale = useLocale()
  const [year, setYear] = useState<number | null>(null)
  const [cat, setCat] = useState<string | null>(null)

  const years = useMemo(() => {
    const m = new Map<number, number>()
    for (const it of items) if (it.year) m.set(it.year, (m.get(it.year) || 0) + 1)
    return [...m].sort((a, b) => b[0] - a[0])
  }, [items])
  const cats = useMemo(() => {
    const m = new Map<string, number>()
    for (const it of items) m.set(it.category, (m.get(it.category) || 0) + 1)
    return [...m].sort((a, b) => b[1] - a[1])
  }, [items])

  const shown = items.filter((it) => (year == null || it.year === year) && (cat == null || it.category === cat))
  const favs = year == null ? shown.filter((it) => it.favorite) : []
  const rest = year == null ? shown.filter((it) => !it.favorite) : shown
  const groups = (() => {
    if (year != null) return [{ key: String(year), list: rest }]
    const m = new Map<string, ShowcaseItem[]>()
    for (const it of rest) {
      const k = it.year ? String(it.year) : "—"
      m.set(k, [...(m.get(k) || []), it])
    }
    return [...m].map(([key, list]) => ({ key, list }))
  })()

  const chip = (active: boolean) =>
    `border-2 px-2 py-1 text-[11px] font-black uppercase ${
      active ? "border-[#0B0B0D] bg-[#F2B705] text-[#0B0B0D]" : "border-[#F5F1E8]/25 text-[#F5F1E8]/80"
    }`
  const grid = "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"

  return (
    <div>
      {stats && stats.total > 0 && <StatsBar stats={stats} t={t} />}
      {years.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-1.5" aria-label={t("scByYear", "Por ano")}>
          <button type="button" className={chip(year == null)} onClick={() => setYear(null)}>
            {t("scAllYears", "Todos os anos")}
          </button>
          {years.map(([y, n]) => (
            <button key={y} type="button" className={chip(year === y)} onClick={() => setYear(y)}>
              {y} · {n}
            </button>
          ))}
        </div>
      )}
      {cats.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-1.5" aria-label={t("scByCategory", "Por categoria")}>
          <button type="button" className={chip(cat == null)} onClick={() => setCat(null)}>
            {t("scAllCats", "Todas as categorias")}
          </button>
          {cats.map(([k, n]) => {
            const c = categoryOf(k)
            return (
              <button key={k} type="button" className={chip(cat === k)} onClick={() => setCat(k)}>
                {t(`cat_${c.key}`, c.label)} · {n}
              </button>
            )
          })}
        </div>
      )}
      {shown.length === 0 && <p className="mt-4 text-xs text-[#F5F1E8]/60">{t("scNoneFilter", "Nada com esse filtro.")}</p>}
      {favs.length > 0 && (
        <>
          <h3 className="mt-4 text-[11px] font-black uppercase tracking-[0.16em] text-[#F2B705]">{t("scFavorites", "Destaques")}</h3>
          <div className={`mt-2 ${grid}`}>
            {favs.map((it) => (
              <ItemCard key={it.id_event} it={it} t={t} locale={locale} actions={actionsFor?.(it)} />
            ))}
          </div>
        </>
      )}
      {groups.map((g) =>
        g.list.length === 0 ? null : (
          <div key={g.key}>
            <h3 className="mt-4 text-[11px] font-black uppercase tracking-[0.16em] text-[#F5F1E8]/70">{g.key}</h3>
            <div className={`mt-2 ${grid}`}>
              {g.list.map((it) => (
                <ItemCard key={it.id_event} it={it} t={t} locale={locale} actions={actionsFor?.(it)} />
              ))}
            </div>
          </div>
        )
      )}
    </div>
  )
}

/**
 * Filmes "vi" (Cinema, E6): ficha, ano do FILME, nota e destaque — nunca
 * quando nem onde a pessoa assistiu. `actionsFor` = botões do dono.
 */
export function MoviesStrip({ movies, actionsFor }: { movies: ShowcaseMovie[]; actionsFor?: (m: ShowcaseMovie) => ReactNode }) {
  const t = useTranslations("Eventos") as Tr
  if (!movies.length) return null
  return (
    <div className="mt-4">
      <h3 className="text-[11px] font-black uppercase tracking-[0.16em] text-[#F2B705]">
        {t("scMovies", "Filmes que viu")} · {movies.length}
      </h3>
      <div className="mt-2 grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-6">
        {movies.map((m) => (
          <div key={m.id_movie} className={`flex flex-col border-2 border-[#0B0B0D] bg-[#15120E] ${m.hidden ? "opacity-50" : ""}`}>
            <Link href={`/eventos/filme/${m.id_movie}`} className="block">
              <MovieCover title={m.title} genres={m.genres} poster={m.poster_url} />
            </Link>
            <div className="flex flex-col gap-0.5 p-1.5">
              <p className="line-clamp-2 text-[11px] font-black leading-snug">{m.title}</p>
              <p className="flex items-center gap-1 text-[10px] text-[#F5F1E8]/60">
                {m.year ?? ""}
                {m.rating ? (
                  <span className="inline-flex items-center gap-0.5 font-black text-[#F2B705]">
                    <Star className="h-3 w-3 fill-[#F2B705]" />
                    {m.rating}
                  </span>
                ) : null}
                {m.favorite && <span className="text-[#F2B705]">★</span>}
              </p>
              {actionsFor?.(m)}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Seção do perfil (quem monta confere a flag `eventos`). Sem vitrine, sem
 * permissão ou vazia para quem olha: não aparece. O dono vê sempre, com aviso
 * quando está desligada, e o atalho para organizar.
 */
export function ExperiencesProfileSection({ username }: { username: string }) {
  const t = useTranslations("Eventos") as Tr
  const [data, setData] = useState<PublicShowcase | null>(null)

  useEffect(() => {
    const ctrl = new AbortController()
    setData(null)
    eventsApi
      .showcase(username, ctrl.signal)
      .then((d) => !ctrl.signal.aborted && setData(d))
      .catch(() => !ctrl.signal.aborted && setData(null))
    return () => ctrl.abort()
  }, [username])

  if (!data) return null
  const movies = data.movies ?? []
  const empty = data.items.length === 0 && movies.length === 0
  if (!data.is_owner && empty) return null
  // O dono com a vitrine desligada e nada marcado: nem convite (não polui o perfil).
  if (data.is_owner && !data.enabled && empty) return null

  const audienceLabel =
    data.audience === "friends"
      ? t("scAudFriends", "Só amigos")
      : data.audience === "followers"
        ? t("scAudFollowers", "Seguidores")
        : t("scAudPublic", "Todo mundo")

  return (
    <section
      className="fl-sharp mb-3 border-2 border-[#0B0B0D] bg-[#0b0804] p-3 text-[#F5F1E8] shadow-[4px_4px_0_0_#0B0B0D]"
      data-eventos="profile-showcase"
    >
      <header className="flex flex-wrap items-center gap-2">
        <Ticket className="h-4 w-4 text-[#F2B705]" />
        <h2 className="text-xs font-black uppercase tracking-[0.16em]">{t("scTitle", "Experiências")}</h2>
        {data.is_owner && (
          <span className="flex items-center gap-1 text-[10px] font-bold text-[#F5F1E8]/70">
            {data.enabled ? (
              <>· {audienceLabel}</>
            ) : (
              <>
                <EyeOff className="h-3 w-3" /> {t("scOffOnlyYou", "Desligada: só você vê")}
              </>
            )}
          </span>
        )}
        {data.is_owner && (
          <Link
            href={SHOWCASE_MANAGE_HREF}
            className="ml-auto flex items-center gap-1 border-2 border-[#F2B705] px-2 py-0.5 text-[10px] font-black uppercase text-[#F2B705]"
          >
            <Settings2 className="h-3 w-3" /> {t("scManage", "Organizar")}
          </Link>
        )}
      </header>
      <p className="mt-1 text-[11px] text-[#F5F1E8]/60">
        {t("scSelfDeclared", "Eventos marcados como “fui” (autodeclarado). Mostra só mês, ano e cidade.")}
      </p>
      <BadgesStrip badges={data.badges} />
      {data.items.length > 0 && <ExperiencesView items={data.items} stats={data.stats} />}
      <MoviesStrip movies={movies} />
    </section>
  )
}
