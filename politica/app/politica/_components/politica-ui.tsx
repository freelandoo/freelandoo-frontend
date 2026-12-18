"use client"

// O VOCABULÁRIO VISUAL DA PLATAFORMA POLÍTICA — fonte ÚNICA das cores, da
// formatação de números e da bolinha de status (mesma razão do `games-ui.ts`).
//
// ⚠️ SEM COR DE PARTIDO: a plataforma é azul-aço (cor de nenhum partido) e o
// destaque é o amarelo da casa. As cores de STATUS (verde/amarelo/vermelho/
// cinza) são do semáforo dos dados, não de lado político.
//
// ⚠️ A COR NUNCA FALA SOZINHA (daltonismo): toda bolinha leva um símbolo
// (✓ ! ✕ ?) e um texto ("Atende", "Atenção", "Abaixo", "Sem dados").

import { Check, CircleHelp, TriangleAlert, X } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"

export const STEEL = "#1E3A5F"
export const STEEL_GLOW = "#7FA7D9"
export const GOLD = "#F2B705"
export const INK = "#0B0B0D"
export const CREAM = "#F5F1E8"
export const PANEL = "#111A26"
export const PANEL_2 = "#0D1520"
/** O pill do Status da Cidade (pedido: verde, pequeno, sempre verde). */
export const STATUS_GREEN = "#15803D"

export type StatusColor = "green" | "yellow" | "red" | "gray"

export const STATUS_HEX: Record<StatusColor, string> = {
  green: "#22C55E",
  yellow: "#EAB308",
  red: "#EF4444",
  gray: "#6B7280",
}

export function StatusDot({
  color,
  size = "md",
  withLabel = false,
}: {
  color: StatusColor | null | undefined
  size?: "sm" | "md" | "lg"
  withLabel?: boolean
}) {
  const t = useTranslations("Politica")
  const c: StatusColor = color ?? "gray"
  const label = {
    green: t("statusGreen", "Atende"),
    yellow: t("statusYellow", "Atenção"),
    red: t("statusRed", "Abaixo"),
    gray: t("statusGray", "Sem dados"),
  }[c]
  const Icon = { green: Check, yellow: TriangleAlert, red: X, gray: CircleHelp }[c]
  const box = size === "lg" ? "h-9 w-9" : size === "sm" ? "h-4 w-4" : "h-6 w-6"
  const icon = size === "lg" ? "h-5 w-5" : size === "sm" ? "h-2.5 w-2.5" : "h-3.5 w-3.5"
  return (
    <span className="inline-flex items-center gap-1.5" title={label}>
      <span
        className={`inline-grid shrink-0 place-items-center rounded-full border-2 border-[#0B0B0D] ${box}`}
        style={{ background: STATUS_HEX[c], color: c === "yellow" ? INK : "#fff" }}
        role="img"
        aria-label={label}
      >
        <Icon className={icon} strokeWidth={3} aria-hidden />
      </span>
      {withLabel && <span className="text-[11px] font-extrabold uppercase tracking-[0.12em]">{label}</span>}
    </span>
  )
}

const nf = (locale: string, opts: Intl.NumberFormatOptions) => new Intl.NumberFormat(locale, opts)

/** R$ compacto: "R$ 1,2 bi", "R$ 85 mi". */
export function brlCompact(v: number | null | undefined, locale = "pt-BR"): string {
  if (v == null || !Number.isFinite(v)) return "—"
  const abs = Math.abs(v)
  const sign = v < 0 ? "-" : ""
  if (abs >= 1e9) return `${sign}R$ ${nf(locale, { maximumFractionDigits: 1 }).format(abs / 1e9)} bi`
  if (abs >= 1e6) return `${sign}R$ ${nf(locale, { maximumFractionDigits: 1 }).format(abs / 1e6)} mi`
  if (abs >= 1e3) return `${sign}R$ ${nf(locale, { maximumFractionDigits: 1 }).format(abs / 1e3)} mil`
  return nf(locale, { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v)
}

/** Formata pela unidade do catálogo do backend. */
export function fmtValue(v: number | null | undefined, unit: string, locale = "pt-BR"): string {
  if (v == null || !Number.isFinite(v)) return "—"
  switch (unit) {
    case "brl":
      return brlCompact(v, locale)
    case "brl_pc":
      return nf(locale, { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v)
    case "pct":
      return `${nf(locale, { maximumFractionDigits: 1 }).format(v)}%`
    case "people":
    case "count":
      return nf(locale, { maximumFractionDigits: 0 }).format(v)
    default:
      return nf(locale, { maximumFractionDigits: 2 }).format(v)
  }
}

export function fmtPct(v: number | null | undefined, locale = "pt-BR"): string {
  if (v == null || !Number.isFinite(v)) return "—"
  return `${nf(locale, { maximumFractionDigits: 2 }).format(v)}%`
}

export const CHIP =
  "border-2 border-[#0B0B0D] px-3 py-1.5 text-xs font-extrabold uppercase tracking-[0.12em] transition"

export const CARD = "border-2 border-[#0B0B0D] bg-[#111A26] text-[#F5F1E8] shadow-[4px_4px_0_0_#0B0B0D]"

export const UFS = [
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB",
  "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
] as const

export { StateBox } from "@/app/(header-only)/wallet/_components/wallet-ui"
export { initialsOf } from "@/lib/initials"
