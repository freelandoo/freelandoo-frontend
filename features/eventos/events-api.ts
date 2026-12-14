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
  }
  occurrences: { starts_at: string; ends_at: string | null }[]
  counts: { interested: number; going: number; attended: number; rating_avg: string | number | null; rating_count: number }
  similar: EventCardData[]
}

/** Erro com o status HTTP: 403/404 da flag desligada ≠ falha de rede. */
export class EventsApiError extends Error {
  constructor(public status: number, message: string) {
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
