"use client"

// Trailer oficial do filme (YouTube). O ID vem do Wikidata e o back só grava
// se o YouTube deixa incorporar. Fachada: só a miniatura até a pessoa tocar
// em "assistir" — o player (youtube-nocookie) não carrega nada antes disso.

import { useState } from "react"
import { Play } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"

const YT_ID = /^[A-Za-z0-9_-]{11}$/

export function MovieTrailer({ id, title }: { id: string | null | undefined; title: string }) {
  const t = useTranslations("Eventos")
  const [playing, setPlaying] = useState(false)
  if (!id || !YT_ID.test(id)) return null
  return (
    <section className="mt-6">
      <h2 className="text-[11px] font-black uppercase tracking-[0.14em] text-[#F5F1E8]/60">
        {t("cnTrailer", "Trailer oficial")}
      </h2>
      <div
        className="relative mt-2 aspect-video w-full max-w-3xl overflow-hidden border-2 border-[#0B0B0D] bg-black"
        style={{ boxShadow: "4px 4px 0 0 #F2B705" }}
      >
        {playing ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
            title={t("cnTrailerOf", "Trailer de {t}").replace("{t}", title)}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="group absolute inset-0 h-full w-full"
            aria-label={t("cnTrailerPlay", "Assistir ao trailer de {t}").replace("{t}", title)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" className="h-full w-full object-cover opacity-80" />
            <span className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 border-2 border-[#0B0B0D] bg-[#F2B705] px-4 py-2 text-xs font-black uppercase text-[#0B0B0D] group-hover:bg-[#F5F1E8]">
              <Play className="h-4 w-4" aria-hidden /> {t("cnTrailerWatch", "Assistir")}
            </span>
          </button>
        )}
      </div>
      <p className="mt-1.5 text-[10px] text-[#F5F1E8]/50">{t("cnTrailerSource", "Vídeo do YouTube, indicado pelo Wikidata.")}</p>
    </section>
  )
}
