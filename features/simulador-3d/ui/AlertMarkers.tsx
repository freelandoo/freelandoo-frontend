"use client"

// Alertas ancorados no mundo: cada prédio com alerta ganha um marcador que
// acompanha a âncora (SceneRegistry.alertAnchor) a cada quadro.
// - Prioridade: o marcador mostra o alerta mais grave do prédio; quando dois se
//   sobrepõem na tela, fica o mais grave (empate: o mais perto da câmera).
// - Oclusão: prédio na frente da âncora = marcador apagado, sem texto.
// - Fora da tela = some. A posição vai direto no estilo (sem render do React).

import { useEffect, useMemo, useRef } from "react"
import type { CityHandle } from "../scene/city"
import type { BuildingId, CityBuilding, Severity } from "../types"

type Tr = (key: string, fallback: string) => string

const RANK: Record<Severity, number> = { critico: 3, aviso: 2, info: 1 }
export const SEV_BG: Record<Severity, string> = { critico: "#C0392B", aviso: "#F2B705", info: "#2E6FB7" }
export const SEV_FG: Record<Severity, string> = { critico: "#FFFFFF", aviso: "#0B0B0D", info: "#FFFFFF" }
/** Distância mínima entre marcadores (px) antes de um esconder o outro. */
const GAP = 46

type Marker = { id: BuildingId; severity: Severity; title: string; count: number }

export function AlertMarkers({
  city,
  buildings,
  selected,
  onSelect,
  tr,
}: {
  city: CityHandle | null
  buildings: CityBuilding[]
  selected: BuildingId | null
  onSelect: (id: BuildingId) => void
  tr: Tr
}) {
  const markers = useMemo<Marker[]>(
    () =>
      buildings
        .filter((b) => b.alerts.length > 0)
        .map((b) => {
          const top = [...b.alerts].sort((x, y) => RANK[y.severity] - RANK[x.severity])[0]
          return { id: b.id, severity: top.severity, title: top.title, count: b.alerts.length }
        }),
    [buildings],
  )
  const refs = useRef(new Map<BuildingId, HTMLButtonElement>())
  const selRef = useRef(selected)
  useEffect(() => {
    selRef.current = selected
  }, [selected])

  useEffect(() => {
    if (!city || markers.length === 0) return
    const sev = new Map(markers.map((m) => [m.id, RANK[m.severity]]))
    let raf = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const list = city
        .anchors()
        .filter((a) => sev.has(a.id))
        // o escolhido primeiro, depois o mais grave, depois o mais perto
        .sort((a, b) => Number(b.id === selRef.current) - Number(a.id === selRef.current) || sev.get(b.id)! - sev.get(a.id)! || a.depth - b.depth)
      const placed: { x: number; y: number }[] = []
      for (const a of list) {
        const el = refs.current.get(a.id)
        if (!el) continue
        const clash = placed.some((p) => Math.abs(p.x - a.x) < GAP && Math.abs(p.y - a.y) < GAP)
        if (!a.onScreen || clash) {
          el.style.visibility = "hidden"
          continue
        }
        placed.push(a)
        el.style.visibility = "visible"
        el.style.transform = `translate3d(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px, 0) translate(-50%, -100%)`
        el.dataset.occluded = a.occluded && a.id !== selRef.current ? "1" : "0"
      }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [city, markers])

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden={markers.length === 0}>
      {markers.map((m) => (
        <button
          key={m.id}
          ref={(el) => {
            if (el) refs.current.set(m.id, el)
            else refs.current.delete(m.id)
          }}
          type="button"
          onClick={() => onSelect(m.id)}
          tabIndex={-1}
          aria-label={`${tr("sim3dAlert", "Alerta")}: ${m.title}`}
          data-sim3d-marker={m.id}
          className="group fl-sharp pointer-events-auto absolute left-0 top-0 flex items-center gap-1 border-2 border-[#0B0B0D] px-1.5 py-0.5 text-[11px] font-black shadow-[3px_3px_0_0_#0B0B0D] transition-opacity data-[occluded='1']:opacity-35"
          style={{ visibility: "hidden", background: SEV_BG[m.severity], color: SEV_FG[m.severity] }}
        >
          <span aria-hidden>!</span>
          <span className="max-w-[9rem] truncate group-data-[occluded='1']:hidden">{m.title}</span>
          {m.count > 1 && <span className="opacity-80 group-data-[occluded='1']:hidden">+{m.count - 1}</span>}
          {/* perninha que aponta para o prédio */}
          <span aria-hidden className="absolute left-1/2 top-full h-2 w-0.5 -translate-x-1/2 bg-[#0B0B0D]" />
        </button>
      ))}
    </div>
  )
}
