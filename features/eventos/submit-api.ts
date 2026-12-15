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

// ─── Painel admin (E9, tela interna sem i18n) ───────────────────────────────
export type AdminSource = {
  id_source: number
  provider: string
  source_key: string
  label: string
  base_url: string | null
  is_enabled: boolean
  interval_min: number
  window_days: number
  on_demand: boolean
  config: { needs?: string; per_organizer?: boolean; on_demand?: boolean } | null
  next_run_at: string
  last_run_at: string | null
  last_ok_at: string | null
  fail_count: number
  last_error: string | null
  runs_7d: number | null
  fails_7d: number | null
  upserted_7d: number | null
  running: boolean
  n_events: number | null
  n_upcoming: number | null
}
export type AdminRun = {
  id_run: number
  id_source: number
  label: string
  source_key: string
  started_at: string
  finished_at: string | null
  ok: boolean | null
  requests: number
  fetched: number
  upserted: number
  skipped: number
  error: string | null
  seconds: number | null
}
export type AdminOverview = {
  sources: AdminSource[]
  errors: AdminRun[]
  by_uf: { uf: string; n: number; cities: number }[]
  notify: { day: string; kind: string; n: number }[]
  log: { id_log: number; action: string; target: string | null; detail: Record<string, unknown>; created_at: string; username: string | null }[]
}
export type AdminCoverage = {
  cities: { cod_municipio: number; nome: string; uf: string; n: number; n_manual: number; n_off: number; sources: string[] | null; cinemas: number }[]
  by_uf: { uf: string; n: number; cities: number }[]
  uncovered: { cod_municipio: number; nome: string; uf: string; users: number }[]
}
export type AdminDupMember = {
  id_event: number
  title: string
  origin: string
  venue_name: string | null
  source_label: string | null
  external_url: string | null
  status: EventStatus
  next_at: string | null
  n_occ: number
}
export type AdminDuplicates = {
  groups: { key: string; title: string; municipio: string; uf: string; same_venue: boolean; main: number; members: AdminDupMember[] }[]
  merged: { id_event: number; title: string; duplicate_of: number; main_title: string; municipio: string | null; uf: string | null; source_label: string | null; updated_at: string }[]
  possible: { id_event: number; title: string; moderation: Moderation; possible_duplicate_of: number; possible_title: string; municipio: string | null; uf: string | null; created_by_username: string | null }[]
}
export type AdminStatusRow = {
  id_event: number
  title: string
  status: EventStatus
  status_by_admin: boolean
  origin: string
  sponsored?: boolean
  sponsor_label?: string | null
  affiliate_url?: string | null
  moderation?: Moderation
  duplicate_of?: number | null
  municipio: string | null
  uf: string | null
  source_label: string | null
  next_at: string | null
}
export type AdminCinemas = {
  cities: { cod_municipio: number; nome: string; uf: string; last_run_at: string | null; next_run_at: string; ok: boolean | null; found: number; last_error: string | null; cinemas: number }[]
  totals: { cinemas: number; cinemas_pending: number; movies: number; showtimes: number; showtimes_pending: number }
}

export const eventsAdminApi = {
  overview: () => req<AdminOverview>("/admin/overview"),
  updateSource: (id: number, body: { is_enabled?: boolean; interval_min?: number; window_days?: number }) =>
    req<{ source: AdminSource }>(`/admin/sources/${id}`, "PATCH", body),
  runSource: (id: number) => req<{ started: boolean; running?: boolean }>(`/admin/sources/${id}/run`, "POST"),
  runs: (source?: number, errors = false) =>
    req<{ runs: AdminRun[] }>(`/admin/runs?limit=60${source ? `&source=${source}` : ""}${errors ? "&errors=1" : ""}`),
  coverage: (uf?: string, q?: string) =>
    req<AdminCoverage>(`/admin/coverage?uf=${encodeURIComponent(uf || "")}&q=${encodeURIComponent(q || "")}`),
  duplicates: (city?: number) => req<AdminDuplicates>(`/admin/duplicates${city ? `?city=${city}` : ""}`),
  merge: (main: number, ids: number[]) => req<{ merged: number }>("/admin/duplicates/merge", "POST", { main, ids }),
  mergeAll: (sameVenueOnly = true) =>
    req<{ groups: number; merged: number }>("/admin/duplicates/merge-all", "POST", { same_venue_only: sameVenueOnly }),
  unmerge: (id: number) => req<{ ok: true }>("/admin/duplicates/unmerge", "POST", { id }),
  possible: (id: number, decision: "duplicate" | "not_duplicate") =>
    req<{ ok: true }>("/admin/duplicates/possible", "POST", { id, decision }),
  statusList: (q?: string) => req<{ off: AdminStatusRow[]; found: AdminStatusRow[] }>(`/admin/status?q=${encodeURIComponent(q || "")}`),
  setStatus: (id: number, status: EventStatus) =>
    req<{ ok: true; notified?: number; unchanged?: boolean }>(`/admin/events/${id}/status`, "POST", { status }),
  setSponsor: (id: number, body: { sponsored: boolean; sponsor_label?: string | null; affiliate_url?: string | null }) =>
    req<{ ok: true }>(`/admin/events/${id}/sponsor`, "PUT", body),
  cinemas: () => req<AdminCinemas>("/admin/cinemas"),
  resyncCinemas: (city: number) => req<{ started: true }>("/admin/cinemas/resync", "POST", { city }),
  runNotify: () => req<{ users?: number; sent?: number; skipped?: string }>("/admin/notify/run", "POST"),
}
