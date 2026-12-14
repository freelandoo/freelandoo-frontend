// Eventos (E7) — cadastro manual, denúncia, sugestão de correção e a fila do
// admin. Mesmo caminho do resto: direto no Railway, token do login.

import { getPublicBackendUrl } from "@/lib/backend-public"
import { getToken } from "@/lib/auth"
import { EventsApiError } from "./events-api"

export type Moderation = "approved" | "pending" | "rejected"
export type EventStatus = "scheduled" | "cancelled" | "postponed"
export const AGE_RATINGS = ["L", "10", "12", "14", "16", "18"] as const
export const REPORT_REASONS = [
  "wrong_info", "not_exists", "duplicate", "spam", "fraud", "inappropriate", "hate", "personal_data", "other",
] as const
export type ReportReason = (typeof REPORT_REASONS)[number]

export type OccurrenceInput = { starts_at: string; ends_at?: string | null }
export type EventInput = {
  title: string
  category: string
  subcategory?: string | null
  description: string
  occurrences: OccurrenceInput[]
  city: number
  id_venue?: number | null
  venue_name?: string
  venue_address?: string
  venue_bairro?: string
  venue_cep?: string
  is_free: boolean | null
  price_text?: string
  price_min?: string
  ticket_url?: string
  site_url?: string
  image_url?: string | null
  age_rating?: string | null
  organizer_name?: string
  edition_label?: string
  id_series?: number | null
  series_name?: string
  status?: EventStatus
  confirm_not_duplicate?: boolean
}

export type DuplicateCandidate = {
  id_event: number
  title: string
  origin: string
  venue_name: string | null
  next_at: string | null
}
export type SubmitResult =
  | { needs_confirm: true; code: "possible_duplicate"; candidates: DuplicateCandidate[] }
  | { id_event: number; moderation: Moderation; pending: boolean; needs_confirm?: undefined }

export type Submission = {
  id_event: number
  title: string
  category: string
  image_url: string | null
  starts_at: string | null
  ends_at: string | null
  status: EventStatus
  moderation: Moderation
  moderation_note: string | null
  created_at: string
  municipio: string | null
  uf: string | null
  venue_name: string | null
  ended: boolean
}

export type EditableEvent = {
  id_event: number
  title: string
  description: string | null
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
  edition_label: string | null
  id_series: number | null
  series_name: string | null
  pending_series_name: string | null
  cod_municipio: number
  municipio: string
  uf: string
  status: EventStatus
  moderation: Moderation
  moderation_note: string | null
  id_venue: number | null
  venue_name: string | null
  venue_address: string | null
  venue_bairro: string | null
  venue_cep: string | null
}
export type EditPayload = {
  event: EditableEvent
  occurrences: { starts_at: string; ends_at: string | null }[]
  can_edit: boolean
  can_delete: boolean
}

export type Venue = { id_venue: number; name: string; address: string | null; bairro: string | null; kind: string }
export type SeriesHit = { id_series: number; slug: string; name: string; category: string }

function auth(): string {
  const token = getToken()
  if (!token) throw new EventsApiError(401, "login")
  return token
}

async function req<T>(path: string, method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" = "GET", body?: unknown): Promise<T> {
  const token = auth()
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

export const submitApi = {
  create: (body: EventInput) => req<SubmitResult>("/submissions", "POST", body),
  update: (id: number, body: EventInput) => req<SubmitResult>(`/submissions/${id}`, "PUT", body),
  get: (id: number) => req<EditPayload>(`/submissions/${id}`),
  mine: () => req<{ items: Submission[] }>("/submissions/mine"),
  setStatus: (id: number, status: EventStatus) => req<{ status: EventStatus }>(`/submissions/${id}/status`, "PATCH", { status }),
  remove: (id: number) => req<{ ok: true }>(`/submissions/${id}`, "DELETE"),
  venues: (city: number, q: string) =>
    req<{ venues: Venue[] }>(`/venues?city=${city}&q=${encodeURIComponent(q)}`),
  series: (q: string) => req<{ series: SeriesHit[] }>(`/series-search?q=${encodeURIComponent(q)}`),
  report: (id: number, reason_category: ReportReason, reason: string) =>
    req<{ ok: true; already: boolean }>(`/${id}/report`, "POST", { reason_category, reason }),
  suggest: (id: number, body: { title?: string; description?: string; category?: string; image_url?: string; note?: string }) =>
    req<{ ok: true }>(`/${id}/suggest`, "POST", body),
  async uploadCover(file: File): Promise<string> {
    const token = auth()
    const fd = new FormData()
    fd.append("cover", file)
    const r = await fetch(`${getPublicBackendUrl()}/events/uploads/cover`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: fd,
    })
    const d = await r.json().catch(() => null)
    if (!r.ok || !d?.url) throw new EventsApiError(r.status, d?.error || "upload", d?.code)
    return d.url as string
  },
}

// ─── Admin (tela interna, sem i18n) ─────────────────────────────────────────
export type AdminPendingEvent = EditableEvent & {
  created_by_username: string | null
  possible_duplicate_of: number | null
  possible_duplicate_title: string | null
  reports: number
  submitted_at: string | null
  occurrences: { starts_at: string; ends_at: string | null }[]
}
export type AdminSuggestion = {
  id_suggestion: number
  id_event: number
  fields: { title?: string; description?: string; category?: string; image_url?: string }
  note: string | null
  created_at: string
  username: string | null
  title: string
  description: string | null
  category: string
  image_url: string | null
  origin: string
}
export type AdminReport = {
  id_event: number
  title: string
  origin: string
  moderation: Moderation
  n: number
  last_at: string
  reasons: string[]
  texts: string[] | null
}
export type AdminCinemaPending = {
  showtimes: {
    id_showtime: number
    starts_at: string
    format: string
    audio: string
    room: string | null
    title: string
    venue_name: string
    municipio: string | null
    uf: string | null
    created_by_username: string | null
  }[]
  cinemas: {
    id_venue: number
    name: string
    address: string | null
    bairro: string | null
    website: string | null
    municipio: string | null
    uf: string | null
    created_by_username: string | null
  }[]
}
export type AdminQueue = {
  events: AdminPendingEvent[]
  suggestions: AdminSuggestion[]
  reports: AdminReport[]
  cinema: AdminCinemaPending
}

export const moderationApi = {
  queue: () => req<AdminQueue>("/admin/moderation"),
  event: (id: number, decision: "approved" | "rejected", note?: string, duplicate_of?: number | null) =>
    req<{ ok: true }>("/admin/moderation/event", "POST", { id, decision, note, duplicate_of }),
  suggestion: (id: number, decision: "approved" | "rejected") =>
    req<{ ok: true }>("/admin/moderation/suggestion", "POST", { id, decision }),
  reports: (id_event: number, decision: "dismissed" | "actioned") =>
    req<{ ok: true }>("/admin/moderation/report", "POST", { id_event, decision }),
  cinema: (kind: "showtime" | "cinema", id: number, decision: "approved" | "rejected") =>
    req<{ ok: true }>("/admin/cinema/moderate", "POST", { kind, id, decision }),
}
