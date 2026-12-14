// Eventos — ESPELHO de `src/utils/eventCategories.js` no backend (mig 763).
// Categoria nova, período novo ou raio novo entra nos DOIS lugares: a chave
// fica gravada em `tb_event.category` e nunca é renomeada.

import {
  Baby,
  Briefcase,
  Cpu,
  Drama,
  Film,
  Gamepad2,
  GraduationCap,
  Laugh,
  Map,
  Music,
  Palette,
  Sparkles,
  Store,
  Sword,
  Ticket,
  Trophy,
  Users,
  Utensils,
  type LucideIcon,
} from "lucide-react"

export type EventCategoryKey =
  | "music"
  | "festival"
  | "cinema"
  | "theater"
  | "comedy"
  | "geek"
  | "games"
  | "food"
  | "fair"
  | "tech"
  | "business"
  | "education"
  | "art"
  | "sports"
  | "family"
  | "community"
  | "tourism"
  | "free"

export type EventCategory = {
  key: EventCategoryKey
  /** Chave i18n no namespace `Eventos` (`cat_<key>`). */
  label: string
  icon: LucideIcon
  color: string
  /** "free" não é categoria gravada: é o atalho do filtro de preço. */
  virtual?: boolean
}

export const EVENT_CATEGORIES: EventCategory[] = [
  { key: "music", label: "Shows e música", icon: Music, color: "#E8505B" },
  { key: "festival", label: "Festivais", icon: Sparkles, color: "#F2B705" },
  { key: "cinema", label: "Cinema", icon: Film, color: "#7C5CFF" },
  { key: "theater", label: "Teatro", icon: Drama, color: "#C2410C" },
  { key: "comedy", label: "Comédia e stand-up", icon: Laugh, color: "#FF8A00" },
  { key: "geek", label: "Cultura geek e anime", icon: Sword, color: "#14B8A6" },
  { key: "games", label: "Games e e-sports", icon: Gamepad2, color: "#22C55E" },
  { key: "food", label: "Gastronomia", icon: Utensils, color: "#D97706" },
  { key: "fair", label: "Feiras e exposições", icon: Store, color: "#0EA5E9" },
  { key: "tech", label: "Tecnologia", icon: Cpu, color: "#2563EB" },
  { key: "business", label: "Negócios e empreendedorismo", icon: Briefcase, color: "#475569" },
  { key: "education", label: "Educação", icon: GraduationCap, color: "#0891B2" },
  { key: "art", label: "Arte e cultura", icon: Palette, color: "#DB2777" },
  { key: "sports", label: "Esportes", icon: Trophy, color: "#16A34A" },
  { key: "family", label: "Eventos familiares", icon: Baby, color: "#F472B6" },
  { key: "community", label: "Eventos comunitários", icon: Users, color: "#65A30D" },
  { key: "tourism", label: "Turismo", icon: Map, color: "#0D9488" },
  { key: "free", label: "Eventos gratuitos", icon: Ticket, color: "#F2B705", virtual: true },
]

const BY_KEY = new globalThis.Map(EVENT_CATEGORIES.map((c) => [c.key, c] as const))

/** Categoria desconhecida (chave nova no back antes do front) cai em "comunitários". */
export function categoryOf(key: string | null | undefined): EventCategory {
  return BY_KEY.get(key as EventCategoryKey) ?? BY_KEY.get("community")!
}

export type EventPeriod = "today" | "tomorrow" | "weekend" | "week" | "month" | "next_month" | "custom" | "upcoming"

/** Ordem dos chips. "upcoming" = próximos 31 dias (o padrão do back). */
export const EVENT_PERIODS: { key: EventPeriod; label: string }[] = [
  { key: "upcoming", label: "Próximos dias" },
  { key: "today", label: "Hoje" },
  { key: "tomorrow", label: "Amanhã" },
  { key: "weekend", label: "Fim de semana" },
  { key: "week", label: "Esta semana" },
  { key: "month", label: "Este mês" },
  { key: "next_month", label: "Próximo mês" },
  { key: "custom", label: "Escolher datas" },
]

export function isPeriod(v: string | null | undefined): v is EventPeriod {
  return EVENT_PERIODS.some((p) => p.key === v)
}

export const EVENT_RADII = [0, 25, 50, 100] as const
export type EventRadius = (typeof EVENT_RADII)[number]
