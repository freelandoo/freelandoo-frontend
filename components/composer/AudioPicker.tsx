"use client"

// Picker de música do composer (aba "Música"). Consome GET /audio-library
// (biblioteca curada por admin, mig 107), com busca enquanto digita e filtro
// por gênero, e GET /audio-library/top (aba "Mais tocadas": top 10 por
// escolhas + visualizações, mig 482). Em cima fica o editor (MusicEditor.tsx):
//   • foto: faixa + trecho (quadrado rosa) → metadado start_ms/clip_ms;
//   • vídeo: linha do tempo com vários trechos → misturada no servidor.
// Pele Freelandoo Tabloide.

import { useEffect, useRef, useState } from "react"
import { ChevronDown, Flame, Loader2, Music, Pause, Play, Search, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { getToken } from "@/lib/auth"
import { getPublicBackendUrl } from "@/lib/backend-public"
import { useTranslations } from "@/components/i18n/I18nProvider"
import type { AudioPick, MusicEdit } from "@/lib/composer/types"
import { PHOTO_CLIP_DEFAULT_MS, PhotoMusicEditor, VideoMusicEditor, VIDEO_MAX_CLIPS, placeClip } from "./MusicEditor"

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
  /** Só na aba "Mais tocadas". */
  uses?: number
  views?: number
}

type PickerTab = "all" | "top"
const compact = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 })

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
  /** Vídeo único: edição em linha do tempo (vários trechos, cortes). */
  video?: { ms: number; edit: MusicEdit; onEdit: (e: MusicEdit) => void } | null
}

function fmt(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000))
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, "0")}`
}

export function AudioPicker({ value, onChange, video = null }: AudioPickerProps) {
  const t = useTranslations("Composer")
  const [tracks, setTracks] = useState<AudioTrack[]>([])
  const [related, setRelated] = useState<AudioTrack[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState("")
  const [genre, setGenre] = useState("")
  const [genres, setGenres] = useState<string[]>([])
  const [cursorMs, setCursorMs] = useState(0)
  const [previewId, setPreviewId] = useState<string | null>(null)
  const [tab, setTab] = useState<PickerTab>("all")
  const [top, setTop] = useState<AudioTrack[] | null>(null)
  const [topError, setTopError] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const typed = q.trim()
  // 1–2 letras: continua mostrando a lista de antes (não busca ainda).
  const query = typed.length >= MIN_CHARS ? typed : ""
  const tooShort = typed.length > 0 && typed.length < MIN_CHARS

  const startMs = value?.startMs ?? 0
  const usedIds = new Set(video ? video.edit.clips.map((c) => c.trackId) : value ? [value.trackId] : [])

  useEffect(() => {
    const ctrl = new AbortController()
    const timer = window.setTimeout(() => {
      setLoading(true)
      setError(null)
      const base = getPublicBackendUrl()
      const params = new URLSearchParams()
      if (query) params.set("q", query)
      if (genre) params.set("genre", genre)
      const qs = params.toString()
      const url = `${base}/audio-library${qs ? `?${qs}` : ""}`
      fetch(url, { headers: { Authorization: `Bearer ${getToken() || ""}` }, cache: "no-store", signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Failed to load audio library"))))
        .then((data) => {
          setTracks(Array.isArray(data?.tracks) ? data.tracks : [])
          setRelated(Array.isArray(data?.related) ? data.related : [])
          if (Array.isArray(data?.genres) && data.genres.length) setGenres(data.genres)
          setLoading(false)
        })
        .catch((e: unknown) => {
          if ((e as { name?: string })?.name === "AbortError") return
          setError(t("audio.loadError", "Não consegui carregar a biblioteca."))
          setLoading(false)
        })
    }, query ? DEBOUNCE_MS : 0)
    return () => { window.clearTimeout(timer); ctrl.abort() }
  }, [query, genre, t])

  // "Mais tocadas": busca uma vez, na 1ª vez que a aba abre.
  useEffect(() => {
    if (tab !== "top" || top !== null) return
    const ctrl = new AbortController()
    fetch(`${getPublicBackendUrl()}/audio-library/top`, {
      headers: { Authorization: `Bearer ${getToken() || ""}` }, cache: "no-store", signal: ctrl.signal,
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Failed to load top tracks"))))
      .then((data) => { setTop(Array.isArray(data?.tracks) ? data.tracks : []); setTopError(null) })
      .catch((e: unknown) => {
        if ((e as { name?: string })?.name === "AbortError") return
        setTopError(t("audio.loadError", "Não consegui carregar a biblioteca."))
      })
    return () => ctrl.abort()
  }, [tab, top, t])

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
    audioRef.current?.pause()
    setPreviewId(null)
    if (video) {
      const clip = placeClip(
        video.edit,
        { trackId: track.id_audio_track, title: track.title, audioUrl: track.audio_url, trackMs: track.duration_ms },
        video.ms,
        cursorMs,
      )
      if (clip) video.onEdit({ ...video.edit, clips: [...video.edit.clips, clip] })
      return
    }
    const trackMs = track.duration_ms || 0
    onChange({
      trackId: track.id_audio_track, title: track.title, artist: track.artist,
      // Começa no meio da 1ª metade — costuma cair perto do refrão.
      startMs: trackMs > 60_000 ? Math.round(trackMs * 0.25 / 1000) * 1000 : 0,
      clipMs: trackMs > 0 ? Math.min(PHOTO_CLIP_DEFAULT_MS, trackMs) : PHOTO_CLIP_DEFAULT_MS,
      durationMs: trackMs, audioUrl: track.audio_url,
    })
  }
  const full = !!video && video.edit.clips.length >= VIDEO_MAX_CLIPS

  const renderRow = (track: AudioTrack, rank?: number) => {
        const active = usedIds.has(track.id_audio_track)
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
              {rank !== undefined && (
                <span
                  className={cn(
                    "w-6 shrink-0 text-center font-[family-name:var(--font-anton)] text-lg leading-none",
                    active ? "text-[#0B0B0D]" : rank <= 3 ? "text-[#FF4FA3]" : "text-[#F2B705]",
                  )}
                >
                  {rank}
                </span>
              )}
              <button type="button" onClick={() => pick(track)} className="min-w-0 flex-1 text-left">
                <p className={cn("truncate text-[12px] font-black uppercase tracking-[0.03em]", active ? "text-[#0B0B0D]" : "text-[#F1EDE2]")}>
                  <Highlight text={track.title} query={query} />
                </p>
                <p className={cn("truncate text-[10px]", active ? "text-[#0B0B0D]/65" : "text-[#a89f8d]")}>
                  {[themeLabel(track.theme), track.genre, track.artist && !track.genre ? track.artist : null].filter(Boolean).join(" · ") || "—"}{track.duration_ms > 0 ? ` · ${fmt(track.duration_ms)}` : ""}
                </p>
                {track.uses !== undefined && (
                  <p className={cn("truncate text-[10px] font-bold", active ? "text-[#0B0B0D]/75" : "text-[#FF4FA3]")}>
                    {t("audio.topStats", "{uses} posts · {views} visualizações")
                      .replace("{uses}", compact.format(track.uses))
                      .replace("{views}", compact.format(track.views || 0))}
                  </p>
                )}
                {track.lyric_hit && (
                  <p className={cn("truncate text-[10px] italic", active ? "text-[#0B0B0D]/70" : "text-[#F1EDE2]/70")}>
                    «<Highlight text={track.lyric_hit} query={query} />»
                  </p>
                )}
              </button>
              {(!active || video) && !full && (
                <button
                  type="button" onClick={() => pick(track)}
                  className="shrink-0 border-2 border-[#0B0B0D] bg-[#F1EDE2] px-2 py-1 text-[9px] font-black uppercase tracking-[0.08em] text-[#0B0B0D]"
                >
                  {video && active ? t("audio.useAgain", "+ Trecho") : t("audio.use", "Usar")}
                </button>
              )}
            </div>
          </li>
        )
  }

  return (
    <div className="space-y-3">
      <audio ref={audioRef} className="hidden" onEnded={() => setPreviewId(null)} />

      {/* Editor: trecho da foto (quadrado rosa) ou linha do tempo do vídeo */}
      {video ? (
        <VideoMusicEditor edit={video.edit} onEdit={video.onEdit} videoMs={video.ms} cursorMs={cursorMs} onCursor={setCursorMs} />
      ) : value ? (
        <PhotoMusicEditor key={value.trackId} pick={value} onChange={onChange} />
      ) : null}

      {/* Busca enquanto digita */}
      <div className="relative">
        <select
          value={genre} onChange={(e) => { setGenre(e.target.value); setTab("all") }}
          className="w-full appearance-none border-2 border-[#0B0B0D] bg-[#F2B705] px-2.5 py-1.5 pr-8 text-[11px] font-black uppercase tracking-[0.06em] text-[#0B0B0D] focus:outline-none"
          aria-label={t("audio.genre", "Gênero")}
        >
          <option value="">{t("audio.allGenres", "Todos os gêneros")}</option>
          {genres.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B0B0D]" />
      </div>
      <div className="flex items-center gap-2 border-2 border-[#0B0B0D] bg-[#F1EDE2] px-2.5 py-1.5">
        {loading && (tracks.length > 0 || related.length > 0)
          ? <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0B0B0D]/60" />
          : <Search className="h-3.5 w-3.5 text-[#0B0B0D]/60" />}
        <input
          value={q} onChange={(e) => { setQ(e.target.value); setTab("all") }}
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

      {/* Abas da lista: biblioteca (busca/gênero) ou as mais tocadas */}
      <div className="grid grid-cols-2 border-2 border-[#0B0B0D]" role="tablist">
        {([
          ["all", t("audio.tabAll", "Biblioteca"), Music],
          ["top", t("audio.tabTop", "Mais tocadas"), Flame],
        ] as const).map(([id, label, Icon]) => (
          <button
            key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={cn(
              "flex items-center justify-center gap-1.5 px-2 py-1.5 text-[10px] font-black uppercase tracking-[0.1em]",
              tab === id ? "bg-[#F2B705] text-[#0B0B0D]" : "bg-[#1D1810] text-[#a89f8d]",
            )}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === "top" ? (
        top === null && !topError ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-[#a89f8d]">
            <Loader2 className="h-4 w-4 animate-spin text-[#F2B705]" /> {t("loading", "Carregando…")}
          </div>
        ) : topError ? (
          <p className="py-8 text-center text-xs text-red-300">{topError}</p>
        ) : !top || top.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <Flame className="h-6 w-6 text-[#a89f8d]" />
            <p className="max-w-[240px] text-xs text-[#a89f8d]">{t("audio.topEmpty", "Ainda ninguém postou com música. Seja o primeiro!")}</p>
          </div>
        ) : (
          <div className="space-y-1.5">
            <p className="text-[10px] text-[#a89f8d]">{t("audio.topHint", "Top 10: as mais escolhidas nos posts e as que mais ganham visualizações.")}</p>
            <ul className="space-y-1.5">{top.map((track, i) => renderRow(track, i + 1))}</ul>
          </div>
        )
      ) : loading && tracks.length === 0 && related.length === 0 ? (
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
