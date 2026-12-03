"use client"

// Picker de música do composer (aba "Música"). Consome GET /api/audio-library
// (biblioteca curada por admin, mig 107). A faixa escolhida vira metadado
// (id + offset) anexado à publicação — NÃO é queimada na mídia (slice 5).
// Pele Freelandoo Tabloide.

import { useEffect, useRef, useState } from "react"
import { Loader2, Music, Pause, Play, Search, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { getToken } from "@/lib/auth"
import { getPublicBackendUrl } from "@/lib/backend-public"
import { useTranslations } from "@/components/i18n/I18nProvider"
import type { AudioPick } from "@/lib/composer/types"

interface AudioTrack {
  id_audio_track: string
  title: string
  artist: string | null
  audio_url: string | null
  cover_url: string | null
  duration_ms: number
  theme?: string | null
  genre?: string | null
  lyric_hit?: string | null
}

// Busca enquanto digita: a partir da 3ª letra; cada letra a mais refina.
const MIN_CHARS = 3
const DEBOUNCE_MS = 180

const THEME_LABEL: Record<string, string> = { natal: "Natal", "ano-novo": "Ano Novo" }
function themeLabel(theme?: string | null) {
  if (!theme) return null
  return THEME_LABEL[theme] || theme.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase())
}

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()

// Negrita, no título, o começo das palavras que casam com o que foi digitado (sem acento).
function Highlight({ text, query }: { text: string; query: string }) {
  const terms = fold(query).split(/[^a-z0-9]+/).filter((w) => w.length >= 2)
  if (!terms.length) return <>{text}</>
  const folded = Array.from(text).map((c) => fold(c)).join("")
  if (folded.length !== text.length) return <>{text}</>
  const marks = new Array(text.length).fill(false)
  for (const term of terms) {
    let i = folded.indexOf(term)
    while (i !== -1) {
      if (i === 0 || !/[a-z0-9]/.test(folded[i - 1])) for (let k = i; k < i + term.length; k++) marks[k] = true
      i = folded.indexOf(term, i + 1)
    }
  }
  const parts: { s: string; on: boolean }[] = []
  Array.from(text).forEach((c, i) => {
    const last = parts[parts.length - 1]
    if (last && last.on === marks[i]) last.s += c
    else parts.push({ s: c, on: marks[i] })
  })
  return <>{parts.map((p, i) => (p.on ? <mark key={i} className="bg-transparent text-[#F2B705]">{p.s}</mark> : <span key={i}>{p.s}</span>))}</>
}

interface AudioPickerProps {
  value: AudioPick | null
  onChange: (a: AudioPick | null) => void
}

function fmt(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000))
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, "0")}`
}

export function AudioPicker({ value, onChange }: AudioPickerProps) {
  const t = useTranslations("Composer")
  const [tracks, setTracks] = useState<AudioTrack[]>([])
  const [related, setRelated] = useState<AudioTrack[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState("")
  const [previewId, setPreviewId] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  // Guarda a faixa escolhida mesmo quando ela sai da lista por causa de outra busca.
  const [picked, setPicked] = useState<AudioTrack | null>(null)

  const typed = q.trim()
  // 1–2 letras: continua mostrando a lista de antes (não busca ainda).
  const query = typed.length >= MIN_CHARS ? typed : ""
  const tooShort = typed.length > 0 && typed.length < MIN_CHARS

  const selected =
    [...tracks, ...related].find((t) => t.id_audio_track === value?.trackId) ||
    (picked?.id_audio_track === value?.trackId ? picked : null)
  const startMs = value?.startMs ?? 0

  useEffect(() => {
    const ctrl = new AbortController()
    const timer = window.setTimeout(() => {
      setLoading(true)
      setError(null)
      const base = getPublicBackendUrl()
      const url = query ? `${base}/audio-library?q=${encodeURIComponent(query)}` : `${base}/audio-library`
      fetch(url, { headers: { Authorization: `Bearer ${getToken() || ""}` }, cache: "no-store", signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Failed to load audio library"))))
        .then((data) => {
          setTracks(Array.isArray(data?.tracks) ? data.tracks : [])
          setRelated(Array.isArray(data?.related) ? data.related : [])
          setLoading(false)
        })
        .catch((e: unknown) => {
          if ((e as { name?: string })?.name === "AbortError") return
          setError(t("audio.loadError", "Não consegui carregar a biblioteca."))
          setLoading(false)
        })
    }, query ? DEBOUNCE_MS : 0)
    return () => { window.clearTimeout(timer); ctrl.abort() }
  }, [query, t])

  // Pára o preview ao desmontar.
  useEffect(() => () => { audioRef.current?.pause() }, [])

  const togglePreview = (track: AudioTrack) => {
    const a = audioRef.current
    if (!a || !track.audio_url) return
    if (previewId === track.id_audio_track) {
      a.pause(); setPreviewId(null); return
    }
    a.src = track.audio_url
    const offset = track.id_audio_track === value?.trackId ? startMs / 1000 : 0
    try { a.currentTime = offset } catch { /* ignore */ }
    a.play().then(() => setPreviewId(track.id_audio_track)).catch(() => setPreviewId(null))
  }

  const pick = (track: AudioTrack) => {
    setPicked(track)
    onChange({ trackId: track.id_audio_track, title: track.title, artist: track.artist, startMs: 0 })
  }

  const maxStartMs = selected ? Math.max(0, selected.duration_ms - 5000) : 0

  const renderRow = (track: AudioTrack) => {
        const active = value?.trackId === track.id_audio_track
        const playing = previewId === track.id_audio_track
        return (
          <li key={track.id_audio_track}>
            <div
              className={cn(
                "flex items-center gap-2 border-2 border-[#0B0B0D] px-2 py-1.5 transition",
                active ? "bg-[#F2B705]" : "bg-[#1D1810]",
              )}
            >
              <button
                type="button" onClick={() => togglePreview(track)} disabled={!track.audio_url}
                className={cn(
                  "grid h-8 w-8 shrink-0 place-items-center border-2 border-[#0B0B0D]",
                  active ? "bg-[#0B0B0D] text-[#F2B705]" : "bg-[#F1EDE2] text-[#0B0B0D]",
                  !track.audio_url && "opacity-40",
                )}
                aria-label={playing ? t("audio.pausePreview", "Pausar prévia") : t("audio.playPreview", "Ouvir prévia")}
              >
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
              <button type="button" onClick={() => pick(track)} className="min-w-0 flex-1 text-left">
                <p className={cn("truncate text-[12px] font-black uppercase tracking-[0.03em]", active ? "text-[#0B0B0D]" : "text-[#F1EDE2]")}>
                  <Highlight text={track.title} query={query} />
                </p>
                <p className={cn("truncate text-[10px]", active ? "text-[#0B0B0D]/65" : "text-[#a89f8d]")}>
                  {[themeLabel(track.theme), track.genre, track.artist && !track.genre ? track.artist : null].filter(Boolean).join(" · ") || "—"}{track.duration_ms > 0 ? ` · ${fmt(track.duration_ms)}` : ""}
                </p>
                {track.lyric_hit && (
                  <p className={cn("truncate text-[10px] italic", active ? "text-[#0B0B0D]/70" : "text-[#F1EDE2]/70")}>
                    «<Highlight text={track.lyric_hit} query={query} />»
                  </p>
                )}
              </button>
              {!active && (
                <button
                  type="button" onClick={() => pick(track)}
                  className="shrink-0 border-2 border-[#0B0B0D] bg-[#F1EDE2] px-2 py-1 text-[9px] font-black uppercase tracking-[0.08em] text-[#0B0B0D]"
                >
                  {t("audio.use", "Usar")}
                </button>
              )}
            </div>
          </li>
        )
  }

  return (
    <div className="space-y-3">
      <audio ref={audioRef} className="hidden" onEnded={() => setPreviewId(null)} />

      {/* Faixa selecionada + offset */}
      {selected && (
        <div className="space-y-2 border-2 border-[#0B0B0D] bg-[#F1EDE2] p-2.5">
          <div className="flex items-center gap-2">
            <Music className="h-4 w-4 shrink-0 text-[#0B0B0D]" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-black uppercase tracking-[0.04em] text-[#0B0B0D]">{selected.title}</p>
              {selected.artist && <p className="truncate text-[10px] text-[#0B0B0D]/60">{selected.artist}</p>}
            </div>
            <button
              type="button" onClick={() => { audioRef.current?.pause(); setPreviewId(null); onChange(null) }}
              className="border-2 border-[#0B0B0D] bg-[#1D1810] px-2 py-1 text-[#F2B705]" aria-label={t("audio.remove", "Remover música")}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {selected.duration_ms > 0 && maxStartMs > 0 && (
            <div>
              <div className="flex justify-between text-[9px] font-black uppercase tracking-[0.1em] text-[#0B0B0D]/60">
                <span>{t("audio.start", "Início")}</span><span className="tabular-nums">{fmt(startMs)}</span>
              </div>
              <input
                type="range" min={0} max={maxStartMs} step={500} value={Math.min(startMs, maxStartMs)}
                onChange={(e) => onChange({ trackId: selected.id_audio_track, title: selected.title, artist: selected.artist, startMs: Number(e.target.value) })}
                className="mt-1 w-full accent-[#F2B705]"
              />
            </div>
          )}
        </div>
      )}

      {/* Busca enquanto digita */}
      <div className="flex items-center gap-2 border-2 border-[#0B0B0D] bg-[#F1EDE2] px-2.5 py-1.5">
        {loading && (tracks.length > 0 || related.length > 0)
          ? <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0B0B0D]/60" />
          : <Search className="h-3.5 w-3.5 text-[#0B0B0D]/60" />}
        <input
          value={q} onChange={(e) => setQ(e.target.value)}
          placeholder={t("audio.searchSmart", "Busque por tema: boleto, natal, ex, funk…")}
          className="w-full bg-transparent text-sm text-[#0B0B0D] placeholder:text-[#0B0B0D]/40 focus:outline-none"
          aria-label={t("audio.search", "Buscar música…")}
        />
        {q && (
          <button type="button" onClick={() => setQ("")} className="text-[#0B0B0D]/60" aria-label={t("audio.clearSearch", "Limpar busca")}>
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {tooShort && (
        <p className="text-[10px] text-[#a89f8d]">{t("audio.typeMore", "Digite pelo menos 3 letras para buscar.")}</p>
      )}

      {/* Lista: exatas e, embaixo, as relacionadas */}
      {loading && tracks.length === 0 && related.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-8 text-sm text-[#a89f8d]">
          <Loader2 className="h-4 w-4 animate-spin text-[#F2B705]" /> {t("loading", "Carregando…")}
        </div>
      ) : error ? (
        <div className="flex flex-col items-center gap-1 py-8 text-center">
          <p className="text-xs text-red-300">{error}</p>
        </div>
      ) : tracks.length === 0 && related.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-8 text-center">
          <Music className="h-6 w-6 text-[#a89f8d]" />
          <p className="font-[family-name:var(--font-anton)] text-base uppercase text-[#F1EDE2]">{t("audio.emptyTitle", "Sem músicas")}</p>
          <p className="max-w-[220px] text-xs text-[#a89f8d]">{query ? t("audio.emptySearch", "Nada encontrado para essa busca.") : t("audio.emptyLibrary", "A biblioteca ainda está vazia.")}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {tracks.length > 0 ? (
            <ul className="space-y-1.5">{tracks.map((track) => renderRow(track))}</ul>
          ) : (
            <p className="text-[11px] text-[#a89f8d]">{t("audio.noExact", "Nenhuma com esse nome — veja as parecidas:")}</p>
          )}
          {related.length > 0 && (
            <div className="space-y-1.5">
              {tracks.length > 0 && (
                <p className="pt-1 text-[10px] font-black uppercase tracking-[0.12em] text-[#F2B705]">{t("audio.related", "Relacionadas")}</p>
              )}
              <ul className="space-y-1.5">{related.map((track) => renderRow(track))}</ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
