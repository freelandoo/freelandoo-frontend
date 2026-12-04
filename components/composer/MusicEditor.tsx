"use client"

// Editor de música do composer (aba "Música"), parte de cima do AudioPicker.
//
//   • FOTO (e carrossel): a faixa inteira vira uma barra com um QUADRADO ROSA
//     por cima — arrastar muda o trecho, as alças das pontas mudam a duração
//     (5 a 30s, padrão 20s). Vai como metadado (start_ms + clip_ms) e o player
//     repete só esse trecho.
//   • VÍDEO (um vídeo só): linha do tempo do tamanho do vídeo com TRECHOS de
//     uma ou várias músicas. Arrasta, apara pelas pontas, divide no cursor,
//     exclui e baixa o som original. O servidor mistura tudo no arquivo.

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Music, Pause, Play, Scissors, Trash2, Volume2, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { useTranslations } from "@/components/i18n/I18nProvider"
import type { AudioPick, MusicClip, MusicEdit } from "@/lib/composer/types"

export const PHOTO_CLIP_DEFAULT_MS = 20_000
export const PHOTO_CLIP_MIN_MS = 5_000
export const PHOTO_CLIP_MAX_MS = 30_000
export const VIDEO_CLIP_MIN_MS = 1_000
export const VIDEO_MAX_CLIPS = 12

const PINK = "#FF4FA3"

export function fmtMs(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

const clamp = (n: number, lo: number, hi: number) => (n < lo ? lo : n > hi ? hi : n)

// Barras de "onda" só para dar leitura de música — determinísticas por faixa.
function useBars(seed: string, n: number) {
  return useMemo(() => {
    let h = 2166136261
    for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
    const out: number[] = []
    for (let i = 0; i < n; i++) {
      h = Math.imul(h ^ (h >>> 13), 1274126177)
      const r = ((h >>> 0) % 1000) / 1000
      out.push(0.25 + 0.75 * Math.abs(Math.sin(i / 3.1)) * (0.45 + 0.55 * r))
    }
    return out
  }, [seed, n])
}

type DragKind = "move" | "left" | "right"

/**
 * Arrasto genérico em ms sobre uma faixa horizontal. `onDrag(kind, deltaMs)`
 * recebe o deslocamento desde o início do arrasto.
 */
function useMsDrag(
  totalMs: number,
  onDrag: (kind: DragKind, deltaMs: number) => void,
  onEnd?: (info: { moved: boolean; atMs: number }) => void,
) {
  const trackRef = useRef<HTMLDivElement | null>(null)
  const start = (kind: DragKind) => (e: React.PointerEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const el = trackRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const width = rect.width || 1
    const x0 = e.clientX
    let moved = false
    const target = e.currentTarget as HTMLElement
    try { target.setPointerCapture(e.pointerId) } catch { /* ignore */ }
    const move = (ev: PointerEvent) => {
      // Toque parado não é arrasto: só conta depois de uns pixels.
      if (!moved && Math.abs(ev.clientX - x0) < 4) return
      moved = true
      onDrag(kind, ((ev.clientX - x0) / width) * totalMs)
    }
    const up = () => {
      target.removeEventListener("pointermove", move)
      target.removeEventListener("pointerup", up)
      target.removeEventListener("pointercancel", up)
      onEnd?.({ moved, atMs: clamp(((x0 - rect.left) / width) * totalMs, 0, totalMs) })
    }
    target.addEventListener("pointermove", move)
    target.addEventListener("pointerup", up)
    target.addEventListener("pointercancel", up)
  }
  return { trackRef, start }
}

// ─── Trecho de uma faixa (quadrado rosa) ─────────────────────────────────────

interface SegmentBarProps {
  seed: string
  trackMs: number
  fromMs: number
  durMs: number
  minMs: number
  maxMs: number
  playheadMs?: number | null
  onChange: (fromMs: number, durMs: number) => void
  onCommit?: () => void
}

/** A faixa inteira com o quadrado rosa do trecho escolhido. */
export function SegmentBar({ seed, trackMs, fromMs, durMs, minMs, maxMs, playheadMs, onChange, onCommit }: SegmentBarProps) {
  const t = useTranslations("Composer")
  const bars = useBars(seed, 64)
  const base = useRef({ fromMs, durMs })
  const hi = Math.min(maxMs, trackMs)
  const { trackRef, start } = useMsDrag(trackMs, (kind, d) => {
    const b = base.current
    if (kind === "move") {
      onChange(clamp(b.fromMs + d, 0, Math.max(0, trackMs - b.durMs)), b.durMs)
    } else if (kind === "right") {
      onChange(b.fromMs, clamp(b.durMs + d, Math.min(minMs, hi), Math.min(hi, trackMs - b.fromMs)))
    } else {
      const end = b.fromMs + b.durMs
      const from = clamp(b.fromMs + d, Math.max(0, end - hi), end - Math.min(minMs, hi))
      onChange(from, end - from)
    }
  }, () => onCommit?.())
  const grab = (kind: DragKind) => (e: React.PointerEvent) => {
    base.current = { fromMs, durMs }
    start(kind)(e)
  }
  const left = trackMs > 0 ? (fromMs / trackMs) * 100 : 0
  const width = trackMs > 0 ? (durMs / trackMs) * 100 : 100

  // Tocar na faixa fora do quadrado leva o trecho para lá (centrado).
  const jump = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const at = ((e.clientX - r.left) / (r.width || 1)) * trackMs
    onChange(clamp(at - durMs / 2, 0, Math.max(0, trackMs - durMs)), durMs)
    onCommit?.()
  }

  return (
    <div className="select-none">
      <div
        ref={trackRef}
        onPointerDown={jump}
        className="relative h-14 cursor-pointer touch-none overflow-hidden border-2 border-[#0B0B0D] bg-[#1D1810]"
        aria-label={t("audio.segmentTrack", "Faixa inteira — toque para levar o trecho")}
      >
        <div className="pointer-events-none absolute inset-0 flex items-center gap-[2px] px-1">
          {bars.map((h, i) => (
            <span key={i} className="flex-1 bg-[#F1EDE2]/30" style={{ height: `${h * 80}%` }} />
          ))}
        </div>
        <div
          onPointerDown={grab("move")}
          className="absolute inset-y-0 cursor-grab touch-none border-2 active:cursor-grabbing"
          style={{ left: `${left}%`, width: `${width}%`, borderColor: PINK, background: `${PINK}55` }}
          role="slider"
          aria-label={t("audio.segment", "Trecho da música")}
          aria-valuemin={0}
          aria-valuemax={Math.round(trackMs / 1000)}
          aria-valuenow={Math.round(fromMs / 1000)}
        >
          <span
            onPointerDown={grab("left")}
            className="absolute -left-[2px] inset-y-0 w-3 cursor-ew-resize touch-none"
            style={{ background: PINK }}
            aria-hidden
          />
          <span
            onPointerDown={grab("right")}
            className="absolute -right-[2px] inset-y-0 w-3 cursor-ew-resize touch-none"
            style={{ background: PINK }}
            aria-hidden
          />
          {playheadMs != null && playheadMs >= fromMs && playheadMs <= fromMs + durMs && (
            <span
              className="pointer-events-none absolute inset-y-0 w-[2px] bg-white"
              style={{ left: `${((playheadMs - fromMs) / Math.max(1, durMs)) * 100}%` }}
            />
          )}
        </div>
      </div>
      <div className="mt-1 flex justify-between text-[9px] font-black uppercase tracking-[0.08em] text-[#0B0B0D]/60 tabular-nums">
        <span>{fmtMs(fromMs)} – {fmtMs(fromMs + durMs)}</span>
        <span style={{ color: PINK }}>{Math.round(durMs / 1000)}s</span>
        <span>{fmtMs(trackMs)}</span>
      </div>
    </div>
  )
}

/** Toca [fromMs, fromMs+durMs) em loop e devolve o cursor (ms da faixa). */
function useSegmentPreview(src: string | null | undefined, fromMs: number, durMs: number) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState(false)
  const [pos, setPos] = useState<number | null>(null)
  const win = useRef({ fromMs, durMs })
  useEffect(() => { win.current = { fromMs, durMs } }, [fromMs, durMs])

  useEffect(() => {
    if (!playing) return
    let raf = 0
    const tick = () => {
      const a = audioRef.current
      if (a) {
        const { fromMs: f, durMs: d } = win.current
        const ms = a.currentTime * 1000
        if (ms < f - 300 || ms >= f + d) { try { a.currentTime = f / 1000 } catch { /* ignore */ } }
        setPos(a.currentTime * 1000)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing])

  useEffect(() => () => { audioRef.current?.pause() }, [])

  const restart = useCallback(() => {
    const a = audioRef.current
    if (a && playing) { try { a.currentTime = win.current.fromMs / 1000 } catch { /* ignore */ } }
  }, [playing])

  const toggle = useCallback(() => {
    const a = audioRef.current
    if (!a || !src) return
    if (playing) { a.pause(); setPlaying(false); setPos(null); return }
    if (a.src !== src) a.src = src
    try { a.currentTime = win.current.fromMs / 1000 } catch { /* ignore */ }
    a.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
  }, [playing, src])

  const stop = useCallback(() => { audioRef.current?.pause(); setPlaying(false); setPos(null) }, [])

  return { audioRef, playing, pos, toggle, restart, stop }
}

// ─── Foto: um trecho ─────────────────────────────────────────────────────────

interface PhotoMusicEditorProps {
  pick: AudioPick
  onChange: (p: AudioPick | null) => void
}

export function PhotoMusicEditor({ pick, onChange }: PhotoMusicEditorProps) {
  const t = useTranslations("Composer")
  const trackMs = Math.max(pick.durationMs || 0, 1000)
  const clipMs = clamp(pick.clipMs || PHOTO_CLIP_DEFAULT_MS, Math.min(PHOTO_CLIP_MIN_MS, trackMs), Math.min(PHOTO_CLIP_MAX_MS, trackMs))
  const fromMs = clamp(pick.startMs, 0, Math.max(0, trackMs - clipMs))
  const { audioRef, playing, pos, toggle, restart, stop } = useSegmentPreview(pick.audioUrl, fromMs, clipMs)

  const set = (from: number, dur: number) => onChange({ ...pick, startMs: Math.round(from), clipMs: Math.round(dur) })
  const setDur = (d: number) => {
    const dur = Math.min(d, trackMs)
    set(clamp(fromMs, 0, Math.max(0, trackMs - dur)), dur)
    restart()
  }

  return (
    <div className="space-y-2 border-2 border-[#0B0B0D] bg-[#F1EDE2] p-2.5">
      <audio ref={audioRef} className="hidden" preload="none" />
      <div className="flex items-center gap-2">
        <button
          type="button" onClick={toggle} disabled={!pick.audioUrl}
          className="grid h-8 w-8 shrink-0 place-items-center border-2 border-[#0B0B0D] text-white"
          style={{ background: PINK }}
          aria-label={playing ? t("audio.pausePreview", "Pausar prévia") : t("audio.playSegment", "Ouvir o trecho")}
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-black uppercase tracking-[0.04em] text-[#0B0B0D]">{pick.title}</p>
          <p className="truncate text-[10px] text-[#0B0B0D]/60">{t("audio.segmentHint", "Arraste o quadrado rosa até a parte que você quer")}</p>
        </div>
        <button
          type="button" onClick={() => { stop(); onChange(null) }}
          className="border-2 border-[#0B0B0D] bg-[#1D1810] px-2 py-1 text-[#F2B705]" aria-label={t("audio.remove", "Remover música")}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <SegmentBar
        seed={pick.trackId} trackMs={trackMs} fromMs={fromMs} durMs={clipMs}
        minMs={PHOTO_CLIP_MIN_MS} maxMs={PHOTO_CLIP_MAX_MS} playheadMs={pos}
        onChange={set} onCommit={restart}
      />
      <div className="flex items-center gap-1.5">
        <span className="text-[9px] font-black uppercase tracking-[0.1em] text-[#0B0B0D]/60">{t("audio.duration", "Duração")}</span>
        {[10_000, 15_000, 20_000, 30_000].filter((d) => d <= trackMs || d === 10_000).map((d) => (
          <button
            key={d} type="button" onClick={() => setDur(d)}
            className={cn(
              "border-2 border-[#0B0B0D] px-2 py-0.5 text-[10px] font-black tabular-nums",
              Math.round(clipMs / 1000) === d / 1000 ? "text-white" : "bg-[#F1EDE2] text-[#0B0B0D]",
            )}
            style={Math.round(clipMs / 1000) === d / 1000 ? { background: PINK } : undefined}
          >
            {d / 1000}s
          </button>
        ))}
      </div>
    </div>
  )
}

// ─── Vídeo: linha do tempo com vários trechos ────────────────────────────────

let clipSeq = 0
export function newClipId() {
  clipSeq += 1
  return `c${Date.now().toString(36)}${clipSeq}`
}

/** Novo trecho para a faixa escolhida: entra no fim do último, ou no cursor. */
export function placeClip(
  edit: MusicEdit,
  track: { trackId: string; title: string; audioUrl: string | null; trackMs: number },
  videoMs: number,
  cursorMs: number,
): MusicClip | null {
  if (edit.clips.length >= VIDEO_MAX_CLIPS) return null
  const lastEnd = edit.clips.reduce((m, c) => Math.max(m, c.atMs + c.durMs), 0)
  const at = lastEnd < videoMs - VIDEO_CLIP_MIN_MS ? lastEnd : clamp(cursorMs, 0, Math.max(0, videoMs - VIDEO_CLIP_MIN_MS))
  const trackMs = Math.max(track.trackMs, VIDEO_CLIP_MIN_MS)
  const dur = Math.max(VIDEO_CLIP_MIN_MS, Math.min(videoMs - at, trackMs))
  return { id: newClipId(), trackId: track.trackId, title: track.title, audioUrl: track.audioUrl, trackMs, fromMs: 0, durMs: dur, atMs: at }
}

interface VideoMusicEditorProps {
  edit: MusicEdit
  onEdit: (e: MusicEdit) => void
  videoMs: number
  cursorMs: number
  onCursor: (ms: number) => void
}

export function VideoMusicEditor({ edit, onEdit, videoMs, cursorMs, onCursor }: VideoMusicEditorProps) {
  const t = useTranslations("Composer")
  const [selId, setSelId] = useState<string | null>(null)
  const sel = edit.clips.find((c) => c.id === selId) || edit.clips[edit.clips.length - 1] || null
  const total = Math.max(videoMs, 1000)

  // Seleciona o trecho recém-criado.
  const lastId = edit.clips[edit.clips.length - 1]?.id
  useEffect(() => { if (lastId) setSelId(lastId) }, [lastId])

  const patch = (id: string, p: Partial<MusicClip>) => onEdit({ ...edit, clips: edit.clips.map((c) => (c.id === id ? { ...c, ...p } : c)) })

  // Prévia: toca os trechos no tempo do vídeo a partir do cursor.
  const [playing, setPlaying] = useState(false)
  const players = useRef<Map<string, HTMLAudioElement>>(new Map())
  const clock = useRef({ t0: 0, from: 0 })
  const editRef = useRef(edit)
  useEffect(() => { editRef.current = edit }, [edit])

  const stopAll = useCallback(() => {
    players.current.forEach((a) => a.pause())
    setPlaying(false)
  }, [])
  useEffect(() => {
    const map = players.current
    return () => { map.forEach((a) => { a.pause(); a.src = "" }); map.clear() }
  }, [])

  useEffect(() => {
    if (!playing) return
    let raf = 0
    const tick = () => {
      const now = clock.current.from + (performance.now() - clock.current.t0)
      if (now >= total) { onCursor(0); stopAll(); return }
      onCursor(now)
      for (const c of editRef.current.clips) {
        let a = players.current.get(c.id)
        const inside = now >= c.atMs && now < c.atMs + c.durMs
        if (!inside) { if (a && !a.paused) a.pause(); continue }
        if (!c.audioUrl) continue
        if (!a) { a = new Audio(c.audioUrl); a.preload = "auto"; players.current.set(c.id, a) }
        const want = (c.fromMs + (now - c.atMs)) / 1000
        if (a.paused) {
          try { a.currentTime = want } catch { /* ignore */ }
          a.volume = 1
          a.play().catch(() => { /* gesto */ })
        } else if (Math.abs(a.currentTime - want) > 0.35) {
          try { a.currentTime = want } catch { /* ignore */ }
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, total, onCursor, stopAll])

  const togglePlay = () => {
    if (playing) { stopAll(); return }
    clock.current = { t0: performance.now(), from: cursorMs >= total - 200 ? 0 : cursorMs }
    setPlaying(true)
  }

  const seekTo = (ms: number) => {
    onCursor(ms)
    if (playing) { players.current.forEach((a) => a.pause()); clock.current = { t0: performance.now(), from: ms } }
  }
  const seek = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    seekTo(clamp(((e.clientX - r.left) / (r.width || 1)) * total, 0, total))
  }

  // Arrasto dos blocos na linha do tempo.
  const base = useRef<MusicClip | null>(null)
  const { trackRef, start } = useMsDrag(total, (kind, d) => {
    const b = base.current
    if (!b) return
    if (kind === "move") {
      patch(b.id, { atMs: Math.round(clamp(b.atMs + d, 0, Math.max(0, total - b.durMs))) })
    } else if (kind === "right") {
      const maxDur = Math.min(total - b.atMs, b.trackMs - b.fromMs)
      patch(b.id, { durMs: Math.round(clamp(b.durMs + d, VIDEO_CLIP_MIN_MS, Math.max(VIDEO_CLIP_MIN_MS, maxDur))) })
    } else {
      // Aparar o começo: o bloco anda e a música "abre" mais adiante.
      const lo = Math.max(-b.atMs, -b.fromMs)
      const hi = b.durMs - VIDEO_CLIP_MIN_MS
      const dd = clamp(d, lo, hi)
      patch(b.id, { atMs: Math.round(b.atMs + dd), fromMs: Math.round(b.fromMs + dd), durMs: Math.round(b.durMs - dd) })
    }
  }, ({ moved, atMs }) => { if (!moved) seekTo(atMs) })
  const grab = (c: MusicClip, kind: DragKind) => (e: React.PointerEvent) => {
    setSelId(c.id)
    base.current = c
    start(kind)(e)
  }

  const split = () => {
    if (!sel || edit.clips.length >= VIDEO_MAX_CLIPS) return
    const cut = cursorMs - sel.atMs
    if (cut < VIDEO_CLIP_MIN_MS || sel.durMs - cut < VIDEO_CLIP_MIN_MS) return
    const right: MusicClip = { ...sel, id: newClipId(), atMs: sel.atMs + cut, fromMs: sel.fromMs + cut, durMs: sel.durMs - cut }
    const clips = edit.clips.flatMap((c) => (c.id === sel.id ? [{ ...c, durMs: cut }, right] : [c]))
    onEdit({ ...edit, clips })
    setSelId(right.id)
  }
  const canSplit = !!sel && cursorMs - sel.atMs >= VIDEO_CLIP_MIN_MS && sel.atMs + sel.durMs - cursorMs >= VIDEO_CLIP_MIN_MS

  const remove = () => {
    if (!sel) return
    players.current.get(sel.id)?.pause()
    onEdit({ ...edit, clips: edit.clips.filter((c) => c.id !== sel.id) })
    setSelId(null)
  }

  const ticks = useMemo(() => {
    const step = total > 60_000 ? 15_000 : total > 20_000 ? 5_000 : 2_000
    const out: number[] = []
    for (let s = 0; s <= total; s += step) out.push(s)
    return out
  }, [total])

  return (
    <div className="space-y-2 border-2 border-[#0B0B0D] bg-[#F1EDE2] p-2.5">
      <div className="flex items-center gap-2">
        <button
          type="button" onClick={togglePlay} disabled={!edit.clips.length}
          className={cn("grid h-8 w-8 shrink-0 place-items-center border-2 border-[#0B0B0D] text-white", !edit.clips.length && "opacity-40")}
          style={{ background: PINK }}
          aria-label={playing ? t("audio.pausePreview", "Pausar prévia") : t("audio.playMix", "Ouvir a trilha")}
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-black uppercase tracking-[0.04em] text-[#0B0B0D]">{t("audio.videoTrack", "Trilha do vídeo")}</p>
          <p className="truncate text-[10px] text-[#0B0B0D]/60">
            {edit.clips.length
              ? t("audio.videoHint", "Arraste os trechos, puxe as pontas e corte no cursor")
              : t("audio.videoEmpty", "Toque em Usar numa música para pôr na linha do tempo")}
          </p>
        </div>
        <span className="text-[10px] font-black tabular-nums text-[#0B0B0D]/70">{fmtMs(cursorMs)} / {fmtMs(total)}</span>
      </div>

      {/* Linha do tempo do vídeo */}
      <div className="select-none">
        <div
          ref={trackRef}
          onPointerDown={seek}
          className="relative h-14 cursor-pointer touch-none overflow-hidden border-2 border-[#0B0B0D] bg-[#1D1810]"
          aria-label={t("audio.timeline", "Linha do tempo do vídeo")}
        >
          {ticks.map((s) => (
            <span key={s} className="pointer-events-none absolute inset-y-0 w-px bg-[#F1EDE2]/10" style={{ left: `${(s / total) * 100}%` }} />
          ))}
          {edit.clips.map((c) => {
            const on = sel?.id === c.id
            return (
              <div
                key={c.id}
                onPointerDown={grab(c, "move")}
                className="absolute inset-y-1 cursor-grab touch-none overflow-hidden border-2 active:cursor-grabbing"
                style={{
                  left: `${(c.atMs / total) * 100}%`,
                  width: `${(c.durMs / total) * 100}%`,
                  borderColor: on ? PINK : "#0B0B0D",
                  background: on ? `${PINK}cc` : "#F2B705cc",
                  zIndex: on ? 2 : 1,
                }}
              >
                <span className="pointer-events-none block truncate px-3 pt-1 text-[9px] font-black uppercase text-[#0B0B0D]">{c.title}</span>
                <span onPointerDown={grab(c, "left")} className="absolute left-0 inset-y-0 w-2.5 cursor-ew-resize touch-none bg-[#0B0B0D]/40" aria-hidden />
                <span onPointerDown={grab(c, "right")} className="absolute right-0 inset-y-0 w-2.5 cursor-ew-resize touch-none bg-[#0B0B0D]/40" aria-hidden />
              </div>
            )
          })}
          <span className="pointer-events-none absolute inset-y-0 z-10 w-[2px] bg-white" style={{ left: `${(cursorMs / total) * 100}%` }} />
        </div>
      </div>

      {sel && (
        <div className="space-y-1.5 border-t-2 border-dashed border-[#0B0B0D]/25 pt-2">
          <div className="flex items-center gap-2">
            <Music className="h-3.5 w-3.5 shrink-0" style={{ color: PINK }} />
            <p className="min-w-0 flex-1 truncate text-[11px] font-black uppercase text-[#0B0B0D]">{sel.title}</p>
            <button
              type="button" onClick={split} disabled={!canSplit}
              className={cn("flex items-center gap-1 border-2 border-[#0B0B0D] bg-[#F1EDE2] px-2 py-1 text-[9px] font-black uppercase text-[#0B0B0D]", !canSplit && "opacity-40")}
            >
              <Scissors className="h-3 w-3" /> {t("audio.split", "Cortar")}
            </button>
            <button
              type="button" onClick={remove}
              className="flex items-center gap-1 border-2 border-[#0B0B0D] bg-[#1D1810] px-2 py-1 text-[9px] font-black uppercase text-[#F2B705]"
              aria-label={t("audio.removeClip", "Excluir trecho")}
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
          <p className="text-[9px] font-black uppercase tracking-[0.1em] text-[#0B0B0D]/60">{t("audio.whichPart", "Qual parte da música toca")}</p>
          <SegmentBar
            seed={sel.trackId} trackMs={sel.trackMs} fromMs={sel.fromMs} durMs={sel.durMs}
            minMs={VIDEO_CLIP_MIN_MS} maxMs={Math.max(VIDEO_CLIP_MIN_MS, total - sel.atMs)}
            onChange={(from, dur) => patch(sel.id, { fromMs: Math.round(from), durMs: Math.round(dur) })}
          />
        </div>
      )}

      <label className="flex items-center gap-2 pt-1">
        <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#0B0B0D]/70" />
        <span className="shrink-0 text-[9px] font-black uppercase tracking-[0.1em] text-[#0B0B0D]/60">{t("audio.originalSound", "Som original")}</span>
        <input
          type="range" min={0} max={100} step={5} value={Math.round(edit.original * 100)}
          onChange={(e) => onEdit({ ...edit, original: Number(e.target.value) / 100 })}
          className="w-full accent-[#FF4FA3]"
        />
        <span className="w-9 text-right text-[10px] font-black tabular-nums text-[#0B0B0D]/70">{Math.round(edit.original * 100)}%</span>
      </label>
    </div>
  )
}
