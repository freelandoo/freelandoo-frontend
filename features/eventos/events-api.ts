// Eventos — chamadas DIRETO no Railway (`getPublicBackendUrl`), como a
// Política: o limitador `events` do back conta por IP de quem navega, e cada
// batida no proxy da Vercel seria invocação cobrada. O front NUNCA fala com a
// fonte externa (Mapa da Cultura etc.): tudo sai do banco.

import { getPublicBackendUrl } from "@/lib/backend-public"
import { getToken } from "@/lib/auth"
import type { EventPeriod } from "./eventCategories"

export type EventCity = { cod_municipio: number; nome: string; uf: string }
export type ActiveCity = EventCity & { n: number }

export type EventCardData = {
  id_event: number
  id_series: number | null
  edition_label: string | null
  title: string
  short_description: string | null
  category: string
  subcategory: string | null
  age_rating: string | null
  price_text: string | null
  is_free: boolean | null
  price_min_cents: number | null
  ticket_url: string | null
  site_url: string | null
  image_url: string | null
  organizer_name: string | null
  cod_municipio: number | null
  starts_at: string | null
  ends_at: string | null
  status: string | null
  origin: string | null
  external_url: string | null
  sponsored: boolean
  sponsor_label: string | null
  municipio: string | null
  uf: string | null
  id_venue: number | null
  venue_name: string | null
  venue_kind: string | null
  next_at?: string | null
  n_occ?: number
  distance_km?: number | null
  other_city?: boolean
}

export type EventList = {
  needs_city?: boolean
  city?: EventCity
  period?: EventPeriod
  range?: { from: string; to: string }
  radius?: number
  cities_count?: number
  by_category?: Record<string, number> | null
  events: EventCardData[]
  page?: number
  hasMore: boolean
}

export type EventDetail = {
  event: EventCardData & {
    description: string | null
    venue_address: string | null
    venue_bairro: string | null
    venue_cep: string | null
    venue_lat: number | null
    venue_lon: number | null
    source_label: string | null
    source_attribution: string | null
    source_provider: string | null
    series_name: string | null
    series_slug: string | null
    updated_at: string | null
    ended: boolean
    /** E3: a primeira data já chegou (libera "Eu fui"). */
    started: boolean
  }
  occurrences: { starts_at: string; ends_at: string | null }[]
  counts: {
    interested: number
    going: number
    attended: number
    rating_avg: string | number | null
    rating_count: number
    /** E4: posts no espaço do evento. */
    posts?: number
  }
  similar: EventCardData[]
  /** E4: a plataforma Eventos (o feed dela recortado por este evento é o espaço do evento). */
  platform_id?: string | null
  /** E3: o estado de quem olha (null sem login) e o que ele pode ver. */
  me: EventMe | null
  viewer: { logged: boolean; adult: boolean }
}

/** Participação AUTODECLARADA (nunca "presença confirmada"). */
export type EventMe = {
  interest: boolean
  going: boolean
  attended: boolean
  saved: boolean
  rating: number | null
  review: string | null
  show_in_attendees: boolean
}

export type EventCounts = EventDetail["counts"]
export type EventPerson = { username: string; display_name: string; avatar_url: string | null }
export type EventReview = EventPerson & { rating: number; review: string; updated_at: string }
export type MineKind = "saved" | "going" | "interest" | "attended"
export type SocialResult = { me: EventMe; counts: EventCounts }

/** Erro com o status HTTP: 403/404 da flag desligada ≠ falha de rede. */
export class EventsApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message)
  }
}

async function call<T>(path: string, signal?: AbortSignal): Promise<T> {
  const token = getToken()
  const r = await fetch(`${getPublicBackendUrl()}/events${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    cache: "no-store",
    signal,
  })
  const d = await r.json().catch(() => null)
  if (!r.ok) throw new EventsApiError(r.status, d?.error || "load")
  return d as T
}

export type ListQuery = {
  city?: number | null
  period: EventPeriod
  from?: string
  to?: string
  category?: string | null
  free?: boolean | null
  radius?: number
  q?: string
  page?: number
}

/** Escrita (E3): precisa de login; o erro traz o `code` do back. */
async function write<T>(path: string, method: "POST" | "PUT" | "PATCH" | "DELETE", body?: unknown): Promise<T> {
  const token = getToken()
  if (!token) throw new EventsApiError(401, "login")
  const r = await fetch(`${getPublicBackendUrl()}/events${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  })
  const d = await r.json().catch(() => null)
  if (!r.ok) throw new EventsApiError(r.status, d?.error || "save", d?.code)
  return d as T
}

/** E4: categorias favoritas (`null` = nunca escolheu). */
export type MyCategories = { categories: string[] | null; options: { key: string; label: string }[] }
export type EventSeries = {
  series: { id_series: number; slug: string; name: string; category: string; description: string | null; image_url: string | null }
  editions: (EventCardData & { ended: boolean; attended_count: number; rating_avg: string | number | null })[]
}

/** E5: vitrine "Experiências" do perfil — só ano/mês e cidade, nunca horário, sala ou local. */
export type ShowcaseAudience = "public" | "followers" | "friends"
export type ShowcaseItem = {
  id_event: number
  title: string
  category: string
  image_url: string | null
  municipio: string | null
  uf: string | null
  year: number | null
  month: number | null
  rating: number | null
  review: string | null
  favorite: boolean
  posts_count: number
  photos: string[]
  hidden?: boolean
  removed?: boolean
}
export type ShowcaseStats = {
  total: number
  cities: number
  rated: number
  rating_avg: number | null
  reviews: number
  favorites: number
  top_category: string | null
  by_category: { key: string; n: number }[]
  by_year: { year: number; n: number }[]
}
/** E10: selo por contagem do que está visível na vitrine (nunca por compra). */
export type ShowcaseBadge = {
  key: string // cinephile | regular | explorer | critic | cat:<categoria>
  level: number
  tier: "bronze" | "prata" | "ouro"
  count: number
  next: number | null
}
export type ShowcaseSettings = { enabled: boolean; audience: ShowcaseAudience; show_stats: boolean }
export type PublicShowcase = {
  owner: EventPerson
  is_owner: boolean
  enabled: boolean
  audience: ShowcaseAudience
  items: ShowcaseItem[]
  /** E6: filmes "vi" (sem data nem lugar). */
  movies?: ShowcaseMovie[]
  stats: ShowcaseStats | null
  badges?: ShowcaseBadge[]
}
export type MyShowcase = {
  settings: ShowcaseSettings
  minor: boolean
  items: ShowcaseItem[]
  removed: ShowcaseItem[]
  stats: ShowcaseStats
  movies?: ShowcaseMovie[]
  badges?: ShowcaseBadge[]
}

/**
 * E8: sugestão determinística. `reasons` = por que entrou: "category"
 * (das suas categorias), "history" (parecido com o que você marcou), "soon",
 * "week", "nearby", "popular" e "friends:N" (N ≥ 2, nunca nomes).
 */
export type RecommendedEvent = Pick<
  EventCardData,
  "id_event" | "title" | "category" | "image_url" | "is_free" | "price_text" | "cod_municipio" | "sponsored" | "sponsor_label" | "municipio" | "uf" | "venue_name"
> & { next_at: string; distance_km: number | null; other_city: boolean; reasons: string[] }

export type Recommended = {
  needs_city?: boolean
  city?: EventCity
  mode?: "personal" | "popular"
  personalize?: boolean
  events: RecommendedEvent[]
}

/** E8: preferências de sugestão e avisos (sem linha no banco = este padrão). */
export type NotifyPrefs = {
  personalize: boolean
  notify_changes: boolean
  notify_reminders: boolean
  notify_friends_going: boolean
  notify_recommended: boolean
  daily_cap: number
}

export const eventsApi = {
  list(query: ListQuery, signal?: AbortSignal) {
    const sp = new URLSearchParams()
    if (query.city) sp.set("city", String(query.city))
    sp.set("period", query.period)
    if (query.period === "custom" && query.from && query.to) {
      sp.set("from", query.from)
      sp.set("to", query.to)
    }
    if (query.category) sp.set("category", query.category)
    if (query.free != null) sp.set("free", query.free ? "1" : "0")
    if (query.radius) sp.set("radius", String(query.radius))
    if (query.q) sp.set("q", query.q)
    if (query.page) sp.set("page", String(query.page))
    return call<EventList>(`?${sp.toString()}`, signal)
  },
  get: (id: string | number, signal?: AbortSignal) => call<EventDetail>(`/${encodeURIComponent(String(id))}`, signal),
  cities: (q: string, signal?: AbortSignal) =>
    call<{ items: EventCity[] }>(`/cities?q=${encodeURIComponent(q)}`, signal),
  activeCities: (signal?: AbortSignal) => call<{ items: ActiveCity[] }>(`/active-cities`, signal),
  // ─── Social (E3) ───
  interaction: (id: string | number, patch: Partial<Pick<EventMe, "interest" | "going" | "attended" | "saved" | "show_in_attendees">>) =>
    write<SocialResult>(`/${encodeURIComponent(String(id))}/interaction`, "POST", patch),
  review: (id: string | number, rating: number, review: string) =>
    write<SocialResult>(`/${encodeURIComponent(String(id))}/review`, "PUT", { rating, review }),
  deleteReview: (id: string | number) => write<SocialResult>(`/${encodeURIComponent(String(id))}/review`, "DELETE"),
  attendees: (id: string | number, page = 0) =>
    call<{ items: EventPerson[]; hasMore: boolean }>(`/${encodeURIComponent(String(id))}/attendees?page=${page}`),
  reviews: (id: string | number, page = 0) =>
    call<{ items: EventReview[]; hasMore: boolean }>(`/${encodeURIComponent(String(id))}/reviews?page=${page}`),
  // ─── Recomendações + avisos (E8) ───
  recommended: (city: number | null, signal?: AbortSignal) =>
    call<Recommended>(`/recommended${city ? `?city=${city}` : ""}`, signal),
  notifyPrefs: (signal?: AbortSignal) => call<{ prefs: NotifyPrefs }>(`/notify-prefs`, signal),
  setNotifyPrefs: (patch: Partial<NotifyPrefs>) => write<{ prefs: NotifyPrefs }>(`/notify-prefs`, "PUT", patch),
  // ─── Plataforma (E4) ───
  platform: (signal?: AbortSignal) => call<{ community: { id_profile: string; display_name: string | null } }>(`/platform`, signal),
  myCategories: (signal?: AbortSignal) => call<MyCategories>(`/my-categories`, signal),
  setMyCategories: (categories: string[]) => write<MyCategories>(`/my-categories`, "PUT", { categories }),
  series: (key: string, signal?: AbortSignal) => call<EventSeries>(`/series/${encodeURIComponent(key)}`, signal),
  mine: (kind: MineKind, page = 0, signal?: AbortSignal) =>
    call<{ kind: MineKind; events: (EventCardData & { rating: number | null })[]; hasMore: boolean }>(
      `/mine?kind=${kind}&page=${page}`,
      signal
    ),
  // ─── Vitrine "Experiências" (E5) ───
  showcase: (username: string, signal?: AbortSignal) =>
    call<PublicShowcase>(`/showcase/u/${encodeURIComponent(username)}`, signal),
  myShowcase: (signal?: AbortSignal) => call<MyShowcase>(`/showcase/me`, signal),
  setShowcase: (patch: Partial<ShowcaseSettings>) =>
    write<{ settings: ShowcaseSettings }>(`/showcase/settings`, "PUT", patch),
  setShowcaseItem: (id: number, patch: { hidden?: boolean; favorite?: boolean; removed?: boolean }) =>
    write<{ item: { id_event: number; hidden: boolean; favorite: boolean; removed: boolean } }>(
      `/showcase/items/${id}`,
      "PATCH",
      patch
    ),
}

// ─── Cinema (E6) ─────────────────────────────────────────────────────────────
// Filmes do Wikidata (CC0), cinemas do OpenStreetMap (ODbL), sessões só
// cadastradas à mão. "Vi" nunca guarda onde nem quando.

export type MovieCardData = {
  id_movie: number
  title: string
  genres: string[]
  duration_min: number | null
  classind: string | null
  release_br: string | null
  release_date: string | null
  poster_url: string | null
  poster_license: string | null
  poster_credit: string | null
  n_sessions?: number
  n_cinemas?: number
  next_at?: string | null
}

export type Movie = MovieCardData & {
  wikidata_id: string | null
  imdb_id: string | null
  title_original: string | null
  directors: string[]
  cast_names: string[]
  poster_page_url: string | null
  trailer_youtube_id?: string | null
  origin: "wikidata" | "manual"
}

export type Cinema = {
  id_venue: number
  name: string
  address: string | null
  bairro: string | null
  lat: number | null
  lon: number | null
  website: string | null
  moderation: "approved" | "pending"
  from_osm: boolean
  n_sessions: number
}

export type Showtime = {
  id_showtime: number
  id_movie: number
  id_venue: number
  starts_at: string
  format: string
  audio: string
  room: string | null
  price_text: string | null
  ticket_url: string | null
  moderation: "approved" | "pending"
  mine: boolean | null
  title: string
  venue_name: string
  venue_address: string | null
  municipio: string | null
  uf: string | null
}

export type CinemaCredits = { osm: string; wikidata: string }

export type CinemaOverview = {
  needs_city?: boolean
  city?: EventCity
  cinemas?: Cinema[]
  cinemas_status?: { syncing: boolean; synced_at: string | null; ok: boolean | null }
  now_showing?: MovieCardData[]
  releases: { recent: MovieCardData[]; upcoming: MovieCardData[] }
  credits: CinemaCredits
}

export type MovieMe = {
  want: boolean
  watched: boolean
  favorite: boolean
  rating: number | null
  review: string | null
  review_spoiler: boolean
  showcase_hidden: boolean
}
export type MovieCounts = {
  want: number
  watched: number
  favorite: number
  rating_count: number
  rating_avg: string | number | null
  reviews: number
}
export type MovieDetail = {
  movie: Movie
  counts: MovieCounts
  me: MovieMe | null
  viewer: { logged: boolean; adult: boolean }
  city: EventCity | null
  showtimes: Showtime[]
  credits: CinemaCredits
}
export type MovieReview = EventPerson & { rating: number; spoiler: boolean; review: string | null }
export type MovieSocialResult = { me: MovieMe; counts: MovieCounts }
export type ShowcaseMovie = {
  id_movie: number
  title: string
  genres: string[]
  poster_url: string | null
  poster_credit: string | null
  year: number | null
  rating: number | null
  favorite: boolean
  hidden?: boolean
}
export const SHOWTIME_FORMATS = ["2d", "3d", "imax", "4dx", "vip", "other"] as const
export const SHOWTIME_AUDIOS = ["dublado", "legendado", "nacional", "original"] as const
export type NewShowtime = {
  id_movie: number
  id_venue: number
  starts_at: string
  format: (typeof SHOWTIME_FORMATS)[number]
  audio: (typeof SHOWTIME_AUDIOS)[number]
  room?: string
  price_text?: string
  ticket_url?: string
}

export const cinemaApi = {
  overview: (city: number | null, signal?: AbortSignal) =>
    call<CinemaOverview>(`/cinema${city ? `?city=${city}` : ""}`, signal),
  sessions: (q: { venue?: number; movie?: number; city?: number | null }, signal?: AbortSignal) => {
    const sp = new URLSearchParams()
    if (q.venue) sp.set("venue", String(q.venue))
    if (q.movie) sp.set("movie", String(q.movie))
    if (q.city) sp.set("city", String(q.city))
    return call<{ items: Showtime[] }>(`/cinema/sessions?${sp.toString()}`, signal)
  },
  movie: (id: string | number, city: number | null, signal?: AbortSignal) =>
    call<MovieDetail>(`/movies/${encodeURIComponent(String(id))}${city ? `?city=${city}` : ""}`, signal),
  reviews: (id: string | number, page = 0, spoilers = false) =>
    call<{ items: MovieReview[]; hasMore: boolean }>(
      `/movies/${encodeURIComponent(String(id))}/reviews?page=${page}${spoilers ? "&spoilers=1" : ""}`
    ),
  search: (q: string, remote = false, signal?: AbortSignal) =>
    call<{ items: MovieCardData[]; remote: boolean; remote_error?: boolean }>(
      `/movies/search?q=${encodeURIComponent(q)}${remote ? "&remote=1" : ""}`,
      signal
    ),
  mine: (kind: "want" | "watched" | "favorite", page = 0, signal?: AbortSignal) =>
    call<{ items: (MovieCardData & { rating: number | null; favorite: boolean })[]; hasMore: boolean }>(
      `/movies/mine?kind=${kind}&page=${page}`,
      signal
    ),
  interaction: (id: number, patch: Partial<Pick<MovieMe, "want" | "watched" | "favorite" | "showcase_hidden">>) =>
    write<MovieSocialResult>(`/movies/${id}/interaction`, "POST", patch),
  review: (id: number, rating: number, review: string, spoiler: boolean) =>
    write<MovieSocialResult>(`/movies/${id}/review`, "PUT", { rating, review, spoiler }),
  deleteReview: (id: number) => write<MovieSocialResult>(`/movies/${id}/review`, "DELETE"),
  addShowtime: (body: NewShowtime) =>
    write<{ showtime: { id_showtime: number; moderation: string }; pending: boolean }>(`/cinema/showtimes`, "POST", body),
  deleteShowtime: (id: number) => write<{ ok: true }>(`/cinema/showtimes/${id}`, "DELETE"),
  addCinema: (body: { city: number; name: string; address?: string; bairro?: string; website?: string }) =>
    write<{ cinema: { id_venue: number; name: string; moderation: string }; pending: boolean }>(`/cinema/venues`, "POST", body),
}

/** A cidade escolhida por quem não tem (ou não quer usar) a do perfil. */
const LS_CITY = "fl_events_city"

export function readSavedCity(): EventCity | null {
  try {
    const raw = localStorage.getItem(LS_CITY)
    const c = raw ? JSON.parse(raw) : null
    return c && Number.isInteger(c.cod_municipio) && c.nome && c.uf ? c : null
  } catch {
    return null
  }
}

export function saveCity(c: EventCity | null) {
  try {
    if (c) localStorage.setItem(LS_CITY, JSON.stringify({ cod_municipio: c.cod_municipio, nome: c.nome, uf: c.uf }))
    else localStorage.removeItem(LS_CITY)
  } catch {
    /* storage bloqueado — a escolha vale só nesta visita */
  }
}

/** Onde se troca a cidade do perfil (mesma régua da Política). */
export const EDIT_PROFILE_HREF = "/account?edit=1"

const TZ = "America/Sao_Paulo"

/** "sáb., 20 de dez. · 19:00" no fuso de Brasília (a agenda é local). */
export function formatWhen(iso: string | null | undefined, locale: string, withYear = false): string {
  if (!iso) return ""
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  const day = new Intl.DateTimeFormat(locale, {
    timeZone: TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(d)
  const time = new Intl.DateTimeFormat(locale, { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(d)
  // Meia-noite em ponto quase sempre é "dia inteiro" na fonte: não inventa hora.
  return time === "00:00" ? day : `${day} · ${time}`
}

export function formatPrice(cents: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "BRL", maximumFractionDigits: cents % 100 ? 2 : 0 }).format(
    cents / 100
  )
}
