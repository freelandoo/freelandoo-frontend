"use client"

// A cidade 3D do Simulador de Governo (fatia B1): cena, HUD, lista de locais e
// botão "modo lista". O Babylon entra por `import()` aqui dentro, só nesta rota.

import { useCallback, useEffect, useRef, useState } from "react"
import { List, Loader2, MapPin, Maximize2 } from "lucide-react"
import { PageBackLink } from "@/components/tabloide"
import { useTranslations } from "@/components/i18n/I18nProvider"
import type { BuildingId, MeCity } from "./types"
import { FIXTURES, fixtureFromUrl, fixturesAllowed, getMeCity, type FixtureKey } from "./api"
import { SCENE_REGISTRY } from "./scene/registry"
import type { CityHandle, CityStats } from "./scene/city"

type Tr = (key: string, fallback: string) => string

const PANEL = "fl-sharp border-2 border-[#0B0B0D] bg-[#111A26]/95 text-[#F5F1E8] shadow-[4px_4px_0_0_#0B0B0D]"
const GOLD = "#F2B705"

export const BUILDING_PT: Record<string, string> = {
  prefeitura: "Prefeitura",
  hospital: "Hospital",
  escola: "Escola",
  legislativo: "Câmara Municipal",
  praca: "Praça",
  bairros: "Bairros",
}

function brl(cents: number) {
  const v = cents / 100
  const abs = Math.abs(v)
  if (abs >= 1e9) return `R$ ${(v / 1e9).toFixed(1).replace(".", ",")} bi`
  if (abs >= 1e6) return `R$ ${(v / 1e6).toFixed(1).replace(".", ",")} mi`
  if (abs >= 1e3) return `R$ ${(v / 1e3).toFixed(0)} mil`
  return `R$ ${v.toFixed(0)}`
}
const pct = (x: number) => `${Math.round(x * 100)}%`

function webglOk() {
  try {
    const c = document.createElement("canvas")
    return !!(c.getContext("webgl2") || c.getContext("webgl"))
  } catch {
    return false
  }
}

export function Sim3dView({ onListMode }: { onListMode: () => void }) {
  const tr = useTranslations("Politica") as Tr
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const cityRef = useRef<CityHandle | null>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [data, setData] = useState<MeCity | null>(null)
  const [fixture, setFixture] = useState<FixtureKey | null>(() => fixtureFromUrl())
  const [selected, setSelected] = useState<BuildingId | null>(null)
  const [stats, setStats] = useState<CityStats | null>(null)
  const [showStats, setShowStats] = useState(false)
  const [placesOpen, setPlacesOpen] = useState(false)

  // dados: fixture (só fora de produção) ou a API
  useEffect(() => {
    setShowStats(new URLSearchParams(window.location.search).has("stats"))
  }, [])
  useEffect(() => {
    let cancelled = false
    getMeCity(fixture).then((d) => !cancelled && setData(d))
    return () => {
      cancelled = true
    }
  }, [fixture])

  // cena: monta uma vez; a troca de cidade NÃO toca a geometria
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (!webglOk()) {
      setFailed(true)
      return
    }
    let disposed = false
    const lite = new URLSearchParams(window.location.search).has("leve") || (navigator.hardwareConcurrency ?? 8) <= 4
    import("./scene/city")
      .then(({ createCity }) => createCity(canvas, { lite }))
      .then((city) => {
        if (disposed) {
          city.dispose()
          return
        }
        cityRef.current = city
        city.onPick((id) => {
          setSelected(id)
          city.focus(id)
        })
        setReady(true)
      })
      .catch(() => !disposed && setFailed(true))
    return () => {
      disposed = true
      cityRef.current?.dispose()
      cityRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!showStats || !ready) return
    const t = window.setInterval(() => cityRef.current && setStats(cityRef.current.stats()), 1000)
    return () => window.clearInterval(t)
  }, [showStats, ready])

  const go = useCallback((id: BuildingId | null) => {
    setSelected(id)
    cityRef.current?.focus(id)
  }, [])

  // Esc volta ao panorama
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") go(null)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [go])

  const hud = data?.hud ?? null
  const alertsOf = (id: BuildingId) => data?.buildings.find((b) => b.id === id)?.alerts.length ?? 0
  const name = data?.session?.municipio ? `${data.session.municipio.nome} · ${data.session.municipio.uf}` : null

  return (
    <div className="fl-root relative h-[100dvh] w-full overflow-hidden bg-[#B8D4ED]">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full touch-none outline-none"
        aria-label={tr("sim3dCanvasAria", "Cidade 3D do Simulador de Governo")}
        tabIndex={0}
      />

      {!ready && !failed && (
        <div className="absolute inset-0 grid place-items-center">
          <div className={`${PANEL} flex items-center gap-2 px-4 py-3 text-sm font-bold`}>
            <Loader2 className="h-4 w-4 animate-spin" style={{ color: GOLD }} />
            {tr("sim3dLoading", "Montando a cidade…")}
          </div>
        </div>
      )}
      {failed && (
        <div className="absolute inset-0 grid place-items-center p-4">
          <div className={`${PANEL} max-w-sm space-y-3 p-4 text-sm`}>
            <p>{tr("sim3dNoWebgl", "Seu aparelho não conseguiu abrir a cidade em 3D. O jogo inteiro funciona no modo lista.")}</p>
            <button type="button" onClick={onListMode} className="fl-sharp border-2 border-[#0B0B0D] px-3 py-1.5 font-extrabold text-[#0B0B0D]" style={{ background: GOLD }}>
              {tr("sim3dListMode", "Modo lista")}
            </button>
          </div>
        </div>
      )}

      {/* topo: voltar, título, HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start gap-2 p-2 md:p-3 md:pl-16">
        <div className="fl-sharp pointer-events-auto border-2 border-[#0B0B0D] bg-[#F5F1E8] px-2 py-1 text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D]">
          <PageBackLink href="/politica" />
        </div>
        <div className={`${PANEL} pointer-events-auto px-3 py-2`}>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em]" style={{ color: GOLD }}>
            {tr("sim3dTitle", "Simulador de Governo")}
          </p>
          <p className="text-sm font-black leading-tight">{name ?? tr("sim3dSubtitle", "Da Prefeitura à Presidência")}</p>
        </div>
        <div className={`${PANEL} pointer-events-auto grid grid-cols-3 gap-x-3 gap-y-0.5 px-3 py-2 text-[11px] sm:grid-cols-5`}>
          <HudCell label={tr("sim3dMonth", "Mês")} value={hud ? `${hud.month}/${hud.monthsTotal}` : "—"} />
          <HudCell label={tr("sim3dTreasury", "Caixa")} value={hud ? brl(hud.treasury_cents) : "—"} />
          <HudCell label={tr("sim3dPopularity", "Popularidade")} value={hud ? pct(hud.popularity) : "—"} />
          <HudCell label={tr("sim3dTrust", "Confiança")} value={hud ? pct(hud.trust) : "—"} />
          <HudCell label={tr("sim3dRank", "Ranking")} value={hud?.rank ? `#${hud.rank}` : "—"} />
        </div>
        {hud?.pending_results && (
          <div className="fl-sharp pointer-events-auto border-2 border-[#0B0B0D] px-2 py-1 text-[11px] font-extrabold text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D]" style={{ background: GOLD }}>
            {tr("sim3dPending", "Resultados pendentes")}
          </div>
        )}
      </div>

      {/* lista de locais (teclado e leitor de tela) */}
      <nav aria-label={tr("sim3dPlaces", "Locais")} className={`${PANEL} absolute bottom-20 left-2 w-48 p-2 md:bottom-3 md:left-16 md:w-52`}>
        <button
          type="button"
          onClick={() => setPlacesOpen((v) => !v)}
          aria-expanded={placesOpen}
          className="flex w-full items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.18em] md:pointer-events-none md:mb-1"
          style={{ color: GOLD }}
        >
          <MapPin className="h-3 w-3" /> {tr("sim3dPlaces", "Locais")}
        </button>
        <ul className={`${placesOpen ? "mt-1 block" : "hidden"} space-y-0.5 md:block`}>
          {SCENE_REGISTRY.map((e) => {
            const n = alertsOf(e.buildingId)
            const on = selected === e.buildingId
            return (
              <li key={e.buildingId}>
                <button
                  type="button"
                  onClick={() => go(e.buildingId)}
                  aria-pressed={on}
                  className={`fl-sharp flex w-full items-center justify-between px-2 py-1 text-left text-xs font-bold outline-none focus-visible:ring-2 focus-visible:ring-[#F2B705] ${on ? "text-[#0B0B0D]" : "hover:bg-white/10"}`}
                  style={on ? { background: GOLD } : undefined}
                >
                  <span>{tr(`sim3dB_${e.buildingId}`, BUILDING_PT[e.buildingId] ?? e.buildingId)}</span>
                  {n > 0 && (
                    <span className="fl-sharp border border-[#0B0B0D] bg-[#C0392B] px-1 text-[10px] font-black text-white" aria-label={tr("sim3dAlerts", "Alertas")}>
                      {n}
                    </span>
                  )}
                </button>
              </li>
            )
          })}
          <li>
            <button
              type="button"
              onClick={() => go(null)}
              className="fl-sharp mt-1 flex w-full items-center gap-1 px-2 py-1 text-left text-xs font-bold outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#F2B705]"
            >
              <Maximize2 className="h-3 w-3" /> {tr("sim3dPanorama", "Panorama")}
            </button>
          </li>
        </ul>
      </nav>

      {/* canto direito: modo lista, selo de protótipo, fixture (dev) e medição */}
      <div className="absolute bottom-20 right-2 flex flex-col items-end gap-2 md:bottom-3 md:right-3">
        {showStats && stats && (
          <div className={`${PANEL} px-2 py-1 font-mono text-[10px]`}>
            {stats.fps} fps · {stats.drawCalls} draw · {stats.meshes} malhas · {(stats.triangles / 1000).toFixed(1)}k tri
            {stats.heapMB != null && ` · ${stats.heapMB} MB`}
          </div>
        )}
        {fixturesAllowed && (
          <div className={`${PANEL} flex items-center gap-1 px-2 py-1 text-[10px] font-bold`}>
            <span className="opacity-70">fixture</span>
            {FIXTURES.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFixture(f)}
                className={`fl-sharp border border-[#0B0B0D] px-1.5 ${fixture === f ? "text-[#0B0B0D]" : ""}`}
                style={fixture === f ? { background: GOLD } : undefined}
              >
                {f}
              </button>
            ))}
          </div>
        )}
        <span className="fl-sharp hidden border border-[#0B0B0D] bg-white/80 px-1.5 sm:inline py-0.5 text-[10px] font-bold text-[#0B0B0D]">
          {tr("sim3dPrototype", "Protótipo: prédios em código, arte final em produção")}
        </span>
        <button
          type="button"
          onClick={onListMode}
          className="fl-sharp flex items-center gap-1.5 border-2 border-[#0B0B0D] px-3 py-1.5 text-sm font-extrabold text-[#0B0B0D] shadow-[4px_4px_0_0_#0B0B0D]"
          style={{ background: GOLD }}
        >
          <List className="h-4 w-4" /> {tr("sim3dListMode", "Modo lista")}
        </button>
      </div>
    </div>
  )
}

function HudCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[9px] font-bold uppercase tracking-wider opacity-70">{label}</p>
      <p className="truncate font-black tabular-nums">{value}</p>
    </div>
  )
}
