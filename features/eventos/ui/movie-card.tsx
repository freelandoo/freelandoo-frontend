"use client"

// Cartaz e card de filme (Cinema, fatia E6). Cartaz só vem quando a imagem é
// de licença livre (Commons, conferida no back) e leva o crédito; sem ele a
// capa é GERADA: título sobre a cor do gênero.

import { useState } from "react"
import Link from "next/link"
import { Clapperboard } from "lucide-react"
import { useLocale, useTranslations } from "@/components/i18n/I18nProvider"
import type { MovieCardData } from "../events-api"

const PALETTE = ["#C2410C", "#7E22CE", "#0E7490", "#B91C1C", "#15803D", "#1D4ED8", "#A16207", "#BE185D"]

function colorOf(seed: string): string {
  let h = 0
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  return PALETTE[h % PALETTE.length]
}

export function MovieCover({
  title,
  genres,
  poster,
  className = "",
  big = false,
}: {
  title: string
  genres: string[]
  poster: string | null
  className?: string
  big?: boolean
}) {
  const [broken, setBroken] = useState(false)
  if (poster && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={poster}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className={`block aspect-[2/3] w-full bg-[#1D1810] object-cover ${className}`}
      />
    )
  }
  const color = colorOf(genres[0] || title)
  return (
    <div
      aria-hidden
      className={`relative flex aspect-[2/3] w-full flex-col justify-between overflow-hidden p-2.5 ${className}`}
      style={{ background: `linear-gradient(160deg, ${color} 0%, #15120E 115%)` }}
    >
      <Clapperboard className={`${big ? "h-8 w-8" : "h-5 w-5"} text-[#0B0B0D]/60`} strokeWidth={1.8} />
      <p
        className={`fl-display line-clamp-4 font-black uppercase leading-tight text-[#F5F1E8] ${big ? "text-2xl" : "text-[13px]"}`}
        style={{ textShadow: "2px 2px 0 #0B0B0D" }}
      >
        {title}
      </p>
    </div>
  )
}

/** "Estreia no Brasil: 12 de nov." ou "Lançamento: …" (sem dado do Brasil). */
export function useReleaseLabel() {
  const t = useTranslations("Eventos")
  const locale = useLocale()
  return (m: Pick<MovieCardData, "release_br" | "release_date">) => {
    const d = m.release_br || m.release_date
    if (!d) return ""
    const txt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
      new Date(`${d.slice(0, 10)}T00:00:00Z`)
    )
    return m.release_br ? `${t("cnReleaseBr", "Estreia no Brasil")}: ${txt}` : `${t("cnRelease", "Lançamento")}: ${txt}`
  }
}

export function ClassindBadge({ value }: { value: string | null }) {
  const t = useTranslations("Eventos")
  if (!value) return null
  const colors: Record<string, string> = {
    L: "#16A34A", "10": "#0EA5E9", "12": "#EAB308", "14": "#F97316", "16": "#DC2626", "18": "#0B0B0D",
  }
  return (
    <span
      title={t("cnClassind", "Classificação indicativa")}
      className="inline-flex h-5 min-w-5 items-center justify-center border border-[#F5F1E8]/40 px-1 text-[10px] font-black text-white"
      style={{ background: colors[value] || "#555" }}
    >
      {value}
    </span>
  )
}

export function MovieCard({ m, extra }: { m: MovieCardData; extra?: React.ReactNode }) {
  const release = useReleaseLabel()
  return (
    <Link
      href={`/eventos/filme/${m.id_movie}`}
      className="group flex flex-col border-2 border-[#0B0B0D] bg-[#15120E] hover:bg-[#1D1810] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F2B705]"
      style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}
    >
      <MovieCover title={m.title} genres={m.genres} poster={m.poster_url} />
      <div className="flex flex-1 flex-col gap-1 p-2">
        <p className="line-clamp-2 text-xs font-black leading-snug text-[#F5F1E8] group-hover:text-[#F2B705]">{m.title}</p>
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[#F5F1E8]/60">
          <ClassindBadge value={m.classind} />
          {m.genres.slice(0, 2).join(" · ")}
        </div>
        {extra ?? <p className="text-[10px] text-[#F5F1E8]/50">{release(m)}</p>}
      </div>
    </Link>
  )
}
