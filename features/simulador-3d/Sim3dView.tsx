"use client"

// A cidade 3D do Simulador de Governo (fatia B1): cena, HUD, lista de locais e
// botão "modo lista". O Babylon entra por `import()` aqui dentro, só nesta rota.

import { useCallback, useEffect, useRef, useState } from "react"
import { Footprints, GraduationCap, List, Loader2, MapPin, Maximize2, Trophy, Volume2, VolumeX } from "lucide-react"
import { PageBackLink } from "@/components/tabloide"
import { useTranslations } from "@/components/i18n/I18nProvider"
import type { BuildingId, Dilemma, LastTick, MeCity, NewsEdition, Proposal, WorldEvent } from "./types"
import { FIXTURES, fixtureFromUrl, fixturesAllowed, setLabMode, getDilemmas, getWorldEvents, getMeCity, getMyResult, getWallet, prevSeason, type FixtureKey } from "./api"
import { SCENE_REGISTRY } from "./scene/registry"
import type { CityHandle, CityStats } from "./scene/city"
import { AlertMarkers } from "./ui/AlertMarkers"
import { BuildingPanel, SECTOR_OF, brl } from "./ui/BuildingPanel"
import { RankingPanel } from "./ui/RankingPanel"
import { ProposalModal } from "./ui/ProposalModal"
import { DaySummary, PendingBadge, Timeline, markTickSeen, tickSeen } from "./ui/DayAfter"
import { ProjectChips } from "./ui/MarketPanel"
import { NewspaperModal } from "./ui/Newspaper"
import { DilemmaChip, DilemmaSheet } from "./ui/Ethics"
import { CareerChip, CareerPanel } from "./ui/Career"
import { RegionChip, RegionPanel, casaName, officeLine } from "./ui/RegionPanel"
import { Tutorial } from "./ui/Tutorial"
import { cue, setMuted, setReducedMotion, useSim3dPrefs } from "./ui/prefs"
import { useFeatureStrict } from "@/components/feature-flags/FeatureFlagsProvider"
import { RpgRoot, GameButton } from "./rpg"
import { GameHUD, GameNavigation, GameNavigationMobile, ObjectivesCard } from "./rpg/hud"
import { WorldBubbles } from "./rpg/WorldBubbles"
import { SectorDrawer } from "./rpg/SectorDrawer"
import { ProgressionFx } from "./rpg/Progression"
import { LegislativeDocument } from "./rpg/LegislativeDocument"
import { MayorSheet } from "./rpg/MayorSheet"
import { roleLabel } from "./ui/CareerCard"

type Tr = (key: string, fallback: string) => string

const PANEL = "fl-sharp border-2 border-[#0B0B0D] bg-[#111A26]/95 text-[#F5F1E8] shadow-[4px_4px_0_0_#0B0B0D]"
const GOLD = "#F2B705"

/** B4: prédios que abrem o painel lateral RPG (setores de gestão). Os outros seguem no painel completo até a B9. */
const RPG_DRAWER = new Set<BuildingId>(["prefeitura", "hospital", "escola", "bairros", "polo_industrial", "centro_comercial", "transporte", "seguranca", "saneamento", "rural"])

export const BUILDING_PT: Record<string, string> = {
  prefeitura: "Prefeitura",
  hospital: "Hospital",
  escola: "Escola",
  legislativo: "Câmara Municipal",
  praca: "Praça",
  bairros: "Bairros",
  polo_industrial: "Polo Industrial",
  centro_comercial: "Centro Comercial",
  imprensa: "Imprensa",
  fiscalizacao: "Fiscalização",
  transporte: "Transporte",
  seguranca: "Segurança",
  saneamento: "Saneamento",
  rural: "Zona Rural",
  residencia: "Residência",
}

/** Popularidade e confiança vêm de 0 a 100 (A8). */
const pct = (x: number | null | undefined) => (x == null ? "—" : `${Math.round(x)}%`)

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
  const [city, setCity] = useState<CityHandle | null>(null)
  // ranking: null = fechado; string = temporada aberta ("" = a atual)
  const [rankSeason, setRankSeason] = useState<string | null>(null)
  const [seasonEnd, setSeasonEnd] = useState<string | null>(null)
  // Legislativo (B5): folha aberta, proposta em foco na Câmara, recarga da pauta
  const [doc, setDoc] = useState<{ p: Proposal; fresh: boolean } | null>(null)
  const [legFocus, setLegFocus] = useState<string | null>(null)
  const [legReload, setLegReload] = useState(0)
  const [cityReload, setCityReload] = useState(0)
  // Dia seguinte (B6): cartão do último tique e linha do tempo
  const [day, setDay] = useState<LastTick | null>(null)
  const [timelineOpen, setTimelineOpen] = useState(false)
  // B8: painel do polo/comércio aberto direto na aba de empresas
  const [panelTab, setPanelTab] = useState<"setor" | "empresas">("setor")
  // B9: jornal aberto (edition null = buscar a mais nova)
  const [news, setNews] = useState<{ edition: NewsEdition | null } | null>(null)
  // B10: folha do dilema aberta; bens da residência (aparecem na casa em 3D)
  const [dilemma, setDilemma] = useState<Dilemma | null>(null)
  const [owned, setOwned] = useState<string[]>([])
  // B11: painel da carreira
  const [careerOpen, setCareerOpen] = useState(false)
  const [mayorOpen, setMayorOpen] = useState(false)
  // B12: panorama regional (cargo, ente, 27 UFs, competências)
  const [regionOpen, setRegionOpen] = useState(false)
  // B13: tutorial em laboratório (cidade de exemplo em memória) e preferências
  const [lab, setLab] = useState(false)
  const [tutStep, setTutStep] = useState(0)
  const [tutOffer, setTutOffer] = useState(false)
  const prefs = useSim3dPrefs()
  // RPG (trilha B): flag `politics_sim_rpg` por cima da `politics_sim_3d`; em dev, `?rpg=1|0` força
  const rpgFlag = useFeatureStrict("politics_sim_rpg")
  const [rpgDev] = useState<boolean | null>(() => {
    if (!fixturesAllowed || typeof window === "undefined") return null
    const v = new URLSearchParams(window.location.search).get("rpg")
    return v === "1" ? true : v === "0" ? false : null
  })
  const rpg = rpgDev ?? rpgFlag
  const [objectivesOpen, setObjectivesOpen] = useState(true)
  // B4: painel lateral RPG; "painel completo" volta ao painel com todas as tabelas
  const [fullPanel, setFullPanel] = useState(false)
  useEffect(() => setFullPanel(false), [selected])
  // B3: acontecimentos do mundo (balões); só no modo RPG
  const [world, setWorld] = useState<WorldEvent[]>([])
  useEffect(() => {
    if (!rpg || !data) return
    let cancelled = false
    getWorldEvents(fixture, data).then((w) => !cancelled && setWorld(w.events ?? []))
    return () => {
      cancelled = true
    }
  }, [rpg, data, fixture])
  useEffect(() => {
    city?.setSelectStyle(rpg ? "blue" : "gold")
  }, [city, rpg])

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
  }, [fixture, cityReload])

  // fim de temporada: a anterior fechou e o jogador ainda não viu o resultado
  const seasonId = data?.session?.season_id ?? null
  useEffect(() => {
    if (!seasonId) return
    const prev = prevSeason(seasonId)
    const key = `sim3d_season_end_seen_${prev}`
    try {
      if (window.localStorage.getItem(key)) return
    } catch {
      return
    }
    let cancelled = false
    getMyResult(prev, fixture)
      .then((r) => !cancelled && r?.final && setSeasonEnd(prev))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [seasonId, fixture])

  // bens da residência: a carteira é do usuário; só lê quando a sessão tem patrimônio
  const hasWealth = data?.hud?.wealth_cents != null
  const residenceLevel = data?.buildings.find((b) => b.id === "residencia")?.level ?? null
  useEffect(() => {
    if (!hasWealth) {
      setOwned([])
      return
    }
    let cancelled = false
    getWallet(fixture)
      .then((w) => !cancelled && setOwned(w.cosmetics.filter((c) => c.owned).map((c) => c.key)))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [hasWealth, residenceLevel, fixture, cityReload])
  useEffect(() => {
    city?.setCosmetics(owned)
  }, [city, owned])

  // cartão do dia seguinte: o último tique que este aparelho ainda não mostrou
  const sessionId = data?.session?.id ?? null
  const lastTick = data?.last_tick ?? null
  useEffect(() => {
    if (lab) return
    if (sessionId && lastTick && !tickSeen(sessionId, lastTick.date)) setDay(lastTick)
  }, [sessionId, lastTick, lab])
  // RPG B8: o resumo do dia fechou → XP, novo nível, setores e atributos em fila
  const [fxTick, setFxTick] = useState<LastTick | null>(null)
  const closeDay = useCallback(() => {
    if (sessionId && day) markTickSeen(sessionId, day)
    if (rpg && day && !lab) setFxTick(day)
    setDay(null)
  }, [sessionId, day, rpg, lab])
  const endFx = useCallback(() => setFxTick(null), [])

  const openRanking = useCallback((season: string) => setRankSeason(season), [])
  const closeRanking = useCallback(() => setRankSeason(null), [])
  const dismissSeasonEnd = useCallback(() => {
    if (seasonEnd) {
      try {
        window.localStorage.setItem(`sim3d_season_end_seen_${seasonEnd}`, "1")
      } catch {}
    }
    setSeasonEnd(null)
  }, [seasonEnd])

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
        city.onPick((id, projectId) => {
          setPanelTab(projectId ? "empresas" : "setor")
          setSelected(id)
          city.select(id)
          if (projectId) city.focusProject(projectId)
          else city.focus(id)
        })
        setCity(city)
        setReady(true)
      })
      .catch(() => !disposed && setFailed(true))
    return () => {
      disposed = true
      cityRef.current?.dispose()
      cityRef.current = null
      setCity(null)
    }
  }, [])

  // nível visual de cada prédio (B7); dev: `?lv=1..5` força todos
  useEffect(() => {
    if (!city) return
    const force = fixturesAllowed ? Number(new URLSearchParams(window.location.search).get("lv")) || 0 : 0
    const lv: Partial<Record<BuildingId, number | null>> = {}
    for (const b of data?.buildings ?? []) lv[b.id] = b.level
    if (force) for (const e of SCENE_REGISTRY) lv[e.buildingId] = force
    city.setLevels(lv)
    city.setProjects(data?.market_projects ?? [])
    // B9: trânsito pelo nível médio dos prédios, gente na rua pela popularidade; dev `?vida=0..1`
    const levels = (data?.buildings ?? []).map((b) => b.level).filter((l): l is NonNullable<typeof l> => l != null)
    const traffic = levels.length ? levels.reduce((s, l) => s + l, 0) / levels.length / 5 : null
    const crowd = data?.hud?.popularity != null ? data.hud.popularity / 100 : null
    const vida = fixturesAllowed ? new URLSearchParams(window.location.search).get("vida") : null
    if (vida != null && vida !== "") city.setLife(Number(vida), Number(vida))
    else city.setLife(traffic, crowd)
  }, [city, data])

  useEffect(() => {
    if (!showStats || !ready) return
    const t = window.setInterval(() => cityRef.current && setStats(cityRef.current.stats()), 1000)
    return () => window.clearInterval(t)
  }, [showStats, ready])

  const go = useCallback((id: BuildingId | null) => {
    if (id) cue("select")
    setPanelTab("setor")
    setSelected(id)
    cityRef.current?.select(id)
    cityRef.current?.focus(id)
  }, [])

  // B13: laboratório liga a cidade de exemplo (também em produção) e desliga ao sair
  const startTutorial = useCallback(() => {
    setLabMode(true)
    setLab(true)
    setTutStep(0)
    setTutOffer(false)
    setDay(null)
    setFixture("pequena")
    setCityReload((n) => n + 1)
    go(null)
  }, [go])
  const exitTutorial = useCallback(() => {
    setLabMode(false)
    setLab(false)
    setDay(null)
    setDoc(null)
    try {
      window.localStorage.setItem("sim3d_tutorial_done", "1")
    } catch {}
    setFixture(fixtureFromUrl())
    setCityReload((n) => n + 1)
    go(null)
  }, [go])
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search)
    if (sp.get("tutorial") === "1") {
      startTutorial()
      return
    }
    try {
      if (!window.localStorage.getItem("sim3d_tutorial_done")) setTutOffer(true)
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => () => setLabMode(false), [])
  useEffect(() => {
    if (day) cue("day")
  }, [day])

  // Esc fecha a folha, depois o ranking; sem nada aberto, volta ao panorama
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      if (doc) setDoc(null)
      else if (dilemma) setDilemma(null)
      else if (news) setNews(null)
      else if (day) closeDay()
      else if (timelineOpen) setTimelineOpen(false)
      else if (rankSeason != null) setRankSeason(null)
      else if (careerOpen) setCareerOpen(false)
      else if (regionOpen) setRegionOpen(false)
      else go(null)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [go, rankSeason, doc, day, closeDay, timelineOpen, news, dilemma, careerOpen, regionOpen])

  // escrita no back anda a sessão até hoje: relê HUD e prédios
  const onLegChanged = useCallback(() => {
    setLegReload((n) => n + 1)
    setCityReload((n) => n + 1)
  }, [])
  const leg = {
    onDraft: (p: Proposal) => {
      setDoc({ p, fresh: true })
      onLegChanged()
    },
    onOpenDoc: (p: Proposal) => setDoc({ p, fresh: false }),
    onChanged: onLegChanged,
    focusId: legFocus,
    reloadKey: legReload,
    onOpenNews: (e: NewsEdition) => setNews({ edition: e }),
    onOpenDilemma: (d: Dilemma) => setDilemma(d),
    onGo: (id: BuildingId) => go(id),
  }
  const openDilemmaById = useCallback(
    (id: string) => {
      getDilemmas(fixture)
        .then((l) => {
          const d = l.items.find((x) => x.id === id)
          if (d) setDilemma(d)
          else go("residencia")
        })
        .catch(() => go("residencia"))
    },
    [fixture, go],
  )
  // protocolado: a câmera vai à Câmara e a pauta abre na proposta
  const onProtocolled = useCallback(
    (p: Proposal) => {
      setDoc(null)
      setLegFocus(p.id)
      go("legislativo")
    },
    [go],
  )

  const hud = data?.hud ?? null
  const alertsOf = (id: BuildingId) => data?.buildings.find((b) => b.id === id)?.alerts.length ?? 0
  // A11: a Câmara vira Assembleia / Câmara Legislativa do DF / Congresso conforme o cargo
  const casa = data?.session?.role && data.session.role !== "prefeito" ? casaName(data.session.office?.casa) : null
  const nameOf = (id: BuildingId) => (id === "legislativo" && casa ? casa : tr(`sim3dB_${id}`, BUILDING_PT[id] ?? id))
  const name = officeLine(data?.session)

  const Root = rpg ? RpgRoot : "div"
  // objetivos: o acontecimento mais grave primeiro (a lista já vem ordenada)
  const urgent = world.filter((e) => e.severity === "grave" || e.severity === "atencao")
  const worst = urgent[0]?.building ?? null
  const alertTotal = urgent.length
  return (
    <Root className="fl-root relative h-[100dvh] w-full overflow-hidden bg-[#B8D4ED]">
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

      {rpg && (
        <>
          <GameHUD
            hud={hud}
            session={data?.session ?? null}
            placeName={(data?.session?.role && data.session.role !== "prefeito" ? officeLine(data.session) : null) ?? hud?.place?.nome ?? data?.session?.municipio?.nome ?? tr("sim3dTitle", "Simulador de Governo")}
            roleName={hud?.role_label ?? roleLabel(tr, hud?.role ?? data?.session?.role)}
            tr={tr}
            onLevel={() => setMayorOpen(true)}
            onPlace={() => data?.session && setRegionOpen(true)}
            onTreasury={() => go("prefeitura")}
            onWealth={() => go("residencia")}
            onRanking={() => openRanking("")}
            onMonth={() => setTimelineOpen(true)}
          />
          <div className="pointer-events-none absolute right-3 top-[86px] z-20 flex flex-col items-end gap-2 [&>*]:pointer-events-auto">
            <PendingBadge hud={hud} fixture={fixture} onPublished={() => setCityReload((n) => n + 1)} tr={tr} />
            <DilemmaChip count={hud?.open_dilemmas ?? 0} fixture={fixture} onOpen={setDilemma} tr={tr} />
          </div>
          {objectivesOpen && !lab && ready && (
            <ObjectivesCard player={hud?.player ?? null} count={alertTotal} onGo={() => worst && go(worst)} onClose={() => setObjectivesOpen(false)} tr={tr} />
          )}
        </>
      )}
      {/* topo: voltar, título, HUD */}
      <div className={`pointer-events-none absolute inset-x-0 top-0 flex-wrap items-start gap-2 p-2 md:p-3 md:pl-16 ${rpg ? "hidden" : "flex"}`}>
        <div className="fl-sharp pointer-events-auto border-2 border-[#0B0B0D] bg-[#F5F1E8] px-2 py-1 text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D]">
          <PageBackLink href="/politica" />
        </div>
        <div className={`${PANEL} pointer-events-auto px-3 py-2`}>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em]" style={{ color: GOLD }}>
            {tr("sim3dTitle", "Simulador de Governo")}
          </p>
          <p className="text-sm font-black leading-tight">{name ?? tr("sim3dSubtitle", "Da Prefeitura à Presidência")}</p>
        </div>
        {hud && <CareerChip hud={hud} onOpen={() => setCareerOpen(true)} tr={tr} />}
        {data?.session && <RegionChip session={data.session} onOpen={() => setRegionOpen(true)} tr={tr} />}
        <div className={`${PANEL} pointer-events-auto grid grid-cols-3 gap-x-3 gap-y-0.5 px-3 py-2 text-[11px] sm:grid-cols-6`}>
          <button
            type="button"
            onClick={() => setTimelineOpen(true)}
            className="fl-sharp -m-0.5 min-w-0 p-0.5 text-left outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#F2B705]"
            aria-label={tr("sim3dTimelineOpen", "Abrir a linha do tempo")}
            data-sim3d="hud-month"
          >
            <HudCell label={tr("sim3dMonth", "Mês")} value={hud ? `${hud.month}/${hud.monthsTotal}` : "—"} />
          </button>
          <HudCell
            label={tr("sim3dTreasury", "Caixa")}
            value={hud ? brl(hud.treasury_cents) : "—"}
            hint={
              hud && hud.treasury_cents == null
                ? tr("sim3dTreasuryLater", "O caixa do mandato aparece a partir da temporada de janeiro")
                : tr("sim3dTreasuryHint", "Caixa: dinheiro em conta do mandato (receitas menos despesas). PIB é o tamanho da economia da cidade e não é caixa da prefeitura.")
            }
          />
          <HudCell
            label={tr("sim3dPopularity", "Popularidade")}
            value={pct(hud?.popularity)}
            hint={tr("sim3dPopularityHint", "Popularidade: aprovação simulada da gestão (0 a 100). Fictícia, não é pesquisa real.")}
          />
          <HudCell
            label={tr("sim3dTrust", "Confiança")}
            value={pct(hud?.trust)}
            hint={tr("sim3dTrustHint", "Confiança: quanto a população simulada acredita nas promessas e nas contas (0 a 100).")}
          />
          <button
            type="button"
            onClick={() => openRanking("")}
            className="fl-sharp -m-0.5 min-w-0 p-0.5 text-left outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#F2B705]"
            aria-label={tr("sim3dRankOpen", "Abrir o ranking")}
            data-sim3d="hud-rank"
          >
            <HudCell label={tr("sim3dRank", "Ranking")} value={hud?.rank ? `#${hud.rank}` : "—"} />
          </button>
          <button
            type="button"
            onClick={() => go("residencia")}
            className="fl-sharp -m-0.5 min-w-0 p-0.5 text-left outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#F2B705]"
            aria-label={tr("sim3dWealthOpen", "Abrir a residência e o patrimônio")}
            data-sim3d="hud-wealth"
          >
            <HudCell
              label={tr("sim3dWealth", "Patrimônio")}
              value={hud?.wealth_cents != null ? brl(hud.wealth_cents) : "—"}
              hint={tr("sim3dWealthHint", "Patrimônio virtual legítimo: fictício, sem conversão para dinheiro real e fora da nota de governo")}
            />
          </button>
        </div>
        <PendingBadge hud={hud} fixture={fixture} onPublished={() => setCityReload((n) => n + 1)} tr={tr} />
        <DilemmaChip count={hud?.open_dilemmas ?? 0} fixture={fixture} onOpen={setDilemma} tr={tr} />
      </div>

      {rpg && ready && <WorldBubbles city={city} events={world} selected={selected} onSelect={go} tr={tr} />}
      {!rpg && ready && data && <AlertMarkers city={city} buildings={data.buildings} selected={selected} onSelect={go} tr={tr} />}
      {ready && (data?.market_projects?.length ?? 0) > 0 && (
        <ProjectChips
          city={city}
          projects={data!.market_projects!}
          onSelect={(p) => {
            setPanelTab("empresas")
            setSelected(p.building)
            cityRef.current?.select(p.building)
            cityRef.current?.focusProject(p.id)
          }}
          tr={tr}
        />
      )}

      {selected && rpg && !fullPanel && panelTab === "setor" && RPG_DRAWER.has(selected) && (
        <SectorDrawer
          key={selected}
          id={selected}
          name={nameOf(selected)}
          building={data?.buildings.find((b) => b.id === selected)}
          fixture={fixture}
          city={city}
          onClose={() => go(null)}
          onFull={() => setFullPanel(true)}
          onDraft={leg.onDraft}
          tr={tr}
        />
      )}
      {selected && !(rpg && !fullPanel && panelTab === "setor" && RPG_DRAWER.has(selected)) && (
        <BuildingPanel
          key={`${selected}-${panelTab}`}
          initialTab={panelTab}
          id={selected}
          name={nameOf(selected)}
          building={data?.buildings.find((b) => b.id === selected)}
          fixture={fixture}
          onClose={() => go(null)}
          leg={leg}
          rpg={rpg}
          city={city}
          tr={tr}
        />
      )}

      {day && !doc && (
        <DaySummary
          key={day.date}
          tick={day}
          nameOf={nameOf}
          onGo={(id) => {
            closeDay()
            go(id)
          }}
          onOpenProposal={(id) => {
            closeDay()
            setLegFocus(id)
            setLegReload((n) => n + 1)
            go("legislativo")
          }}
          onOpenNews={() => {
            closeDay()
            setNews({ edition: null })
          }}
          onOpenDilemma={(id) => {
            closeDay()
            openDilemmaById(id)
          }}
          onClose={closeDay}
          tr={tr}
        />
      )}
      {news && !doc && (
        <NewspaperModal
          edition={news.edition}
          fixture={fixture}
          onClose={() => setNews(null)}
          onGo={(id) => {
            setNews(null)
            go(id)
          }}
          tr={tr}
        />
      )}
      {dilemma && !doc && (
        <DilemmaSheet
          key={dilemma.id}
          dilemma={dilemma}
          fixture={fixture}
          nameOf={nameOf}
          onClose={() => setDilemma(null)}
          onChanged={onLegChanged}
          onGo={(id) => {
            setDilemma(null)
            go(id)
          }}
          tr={tr}
        />
      )}
      {timelineOpen && !day && (
        <Timeline
          hud={hud}
          sessionId={sessionId}
          current={lastTick}
          onOpenDay={(t) => {
            setTimelineOpen(false)
            setDay(t)
          }}
          onClose={() => setTimelineOpen(false)}
          tr={tr}
        />
      )}

      {doc && rpg && (
        <LegislativeDocument
          key={doc.p.id}
          proposal={doc.p}
          fresh={doc.fresh}
          fixture={fixture}
          city={city}
          onClose={() => setDoc(null)}
          onChanged={onLegChanged}
          onProtocolled={onProtocolled}
          onRevise={(sec) => {
            setDoc(null)
            const b = (Object.keys(SECTOR_OF) as BuildingId[]).find((k) => SECTOR_OF[k] === sec)
            if (b) go(b)
          }}
          tr={tr}
        />
      )}
      {doc && !rpg && (
        <ProposalModal
          key={doc.p.id}
          proposal={doc.p}
          fresh={doc.fresh}
          fixture={fixture}
          onClose={() => setDoc(null)}
          onChanged={onLegChanged}
          onProtocolled={onProtocolled}
          tr={tr}
        />
      )}

      {seasonEnd && rankSeason == null && (
        <div className={`${PANEL} absolute left-1/2 top-24 z-20 w-[min(92vw,360px)] -translate-x-1/2 p-3 text-sm`} role="status" data-sim3d="season-end">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em]" style={{ color: GOLD }}>
            {tr("sim3dSeasonClosed", "Temporada encerrada")} · {seasonEnd}
          </p>
          <p className="mt-1 font-bold">{tr("sim3dSeasonEndText", "O mandato da temporada passada fechou. Veja a nota final, as posições e o selo de auditoria.")}</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => {
                const s = seasonEnd
                dismissSeasonEnd()
                openRanking(s)
              }}
              className="fl-sharp flex items-center gap-1 border-2 border-[#0B0B0D] px-3 py-1 text-xs font-extrabold text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D]"
              style={{ background: GOLD }}
            >
              <Trophy className="h-3.5 w-3.5" /> {tr("sim3dSeasonEndSee", "Ver resultado")}
            </button>
            <button type="button" onClick={dismissSeasonEnd} className="fl-sharp border border-[#0B0B0D] px-3 py-1 text-xs font-bold hover:bg-white/10">
              {tr("sim3dLater", "Depois")}
            </button>
          </div>
        </div>
      )}

      {rankSeason != null && (
        <RankingPanel
          key={`${rankSeason}-${fixture ?? "api"}`}
          session={data?.session ?? null}
          pending={!!hud?.pending_results}
          fixture={fixture}
          initialSeason={rankSeason || null}
          onClose={closeRanking}
          tr={tr}
        />
      )}

      {regionOpen && <RegionPanel key={fixture ?? "api"} fixture={fixture} session={data?.session ?? null} onClose={() => setRegionOpen(false)} tr={tr} />}

      {lab && (
        <Tutorial
          step={tutStep}
          setStep={setTutStep}
          selected={selected}
          docOpen={!!doc}
          onGo={go}
          onOpenDay={() => data?.last_tick && setDay(data.last_tick)}
          onExit={exitTutorial}
          tr={tr}
        />
      )}
      {!lab && tutOffer && ready && (
        <div className={`${PANEL} absolute bottom-32 z-20 w-[min(92vw,300px)] p-3 text-xs ${rpg ? "right-3 md:bottom-24" : "left-2 md:bottom-auto md:left-16 md:top-36"}`} data-sim3d="tutorial-offer">
          <p className="flex items-center gap-1 text-sm font-black">
            <GraduationCap className="h-4 w-4" style={{ color: GOLD }} /> {tr("sim3dTutOfferTitle", "Primeira vez aqui?")}
          </p>
          <p className="mt-1 opacity-90">{tr("sim3dTutOfferBody", "Faça o tutorial em laboratório: uma cidade de exemplo, sem gravar nada nem contar para o ranking.")}</p>
          <div className="mt-2 flex gap-1.5">
            <button type="button" onClick={startTutorial} className="fl-sharp border-2 border-[#0B0B0D] px-2.5 py-1 font-extrabold text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D]" style={{ background: GOLD }}>
              {tr("sim3dTutOfferGo", "Fazer o tutorial")}
            </button>
            <button
              type="button"
              onClick={() => {
                setTutOffer(false)
                try {
                  window.localStorage.setItem("sim3d_tutorial_done", "1")
                } catch {}
              }}
              className="fl-sharp border border-[#0B0B0D] px-2 py-1 font-bold hover:bg-white/10"
            >
              {tr("sim3dLater", "Depois")}
            </button>
          </div>
        </div>
      )}

      {rpg && mayorOpen && (
        <MayorSheet
          key={fixture ?? "api"}
          hud={hud}
          fixture={fixture}
          city={cityRef.current}
          onClose={() => setMayorOpen(false)}
          onOpenCareer={() => {
            setMayorOpen(false)
            setCareerOpen(true)
          }}
          onWealth={() => {
            setMayorOpen(false)
            go("residencia")
          }}
          onWealthChanged={() => setCityReload((n) => n + 1)}
        />
      )}
      {rpg && fxTick && !day && (
        <ProgressionFx
          key={fxTick.date}
          tick={fxTick}
          hud={hud}
          fixture={fixture}
          city={city}
          nameOf={nameOf}
          canFly={!selected && !doc && !mayorOpen && !careerOpen}
          onDone={endFx}
        />
      )}
      {careerOpen && <CareerPanel key={fixture ?? "api"} fixture={fixture} onClose={() => setCareerOpen(false)} tr={tr} />}

      {rpg && (
        <>
          <GameNavigation places={SCENE_REGISTRY.map((e) => e.buildingId)} selected={selected} nameOf={nameOf} alertsOf={alertsOf} onGo={go} tr={tr} />
          <GameNavigationMobile places={SCENE_REGISTRY.map((e) => e.buildingId)} selected={selected} nameOf={nameOf} alertsOf={alertsOf} onGo={go} tr={tr} />
        </>
      )}
      {/* lista de locais (teclado e leitor de tela) */}
      <nav aria-label={tr("sim3dPlaces", "Locais")} className={`${PANEL} absolute bottom-20 left-2 w-48 p-2 md:bottom-3 md:left-16 md:w-52 ${rpg ? "hidden" : ""}`}>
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
                  <span>{nameOf(e.buildingId)}</span>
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

      {rpg && (
        <div className={`pointer-events-none absolute bottom-[140px] right-3 z-20 flex-col items-end gap-2 md:bottom-3 [&>*]:pointer-events-auto ${selected ? "hidden" : "flex"}`} data-rpg-corner>
          {showStats && stats && (
            <div className="rounded bg-black/60 px-2 py-1 font-mono text-[10px]">
              {stats.fps} fps · {stats.drawCalls} draw · {stats.meshes} malhas · {(stats.triangles / 1000).toFixed(1)}k tri
              {stats.heapMB != null && ` · ${stats.heapMB} MB`}
            </div>
          )}
          {fixturesAllowed && (
            <div className="flex items-center gap-1 rounded bg-black/60 px-2 py-1 text-[10px] font-bold">
              <span className="opacity-70">fixture</span>
              {FIXTURES.map((f) => (
                <button key={f} type="button" onClick={() => setFixture(f)} className={`rounded px-1.5 ${fixture === f ? "bg-[#D9AA48] text-[#0B0B0D]" : ""}`}>
                  {f}
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <GameButton size="sm" variant="ghost" sound={null} onClick={() => setMuted(!prefs.mute)} aria-pressed={prefs.mute} aria-label={prefs.mute ? tr("sim3dSoundOn", "Ligar o som") : tr("sim3dSoundOff", "Silenciar")} data-sim3d="mute" icon={prefs.mute ? "mudo" : "som"} />
            <GameButton size="sm" variant="ghost" sound={null} onClick={() => setReducedMotion(!prefs.reduce)} aria-pressed={prefs.reduce} aria-label={tr("sim3dReduceMotion", "Movimento reduzido")} data-sim3d="motion" icon="engrenagem">
              {prefs.reduce ? tr("sim3dRpgMotionLow", "Movimento reduzido") : ""}
            </GameButton>
            <GameButton size="sm" variant="ghost" onClick={onListMode} icon="documento">
              {tr("sim3dListMode", "Modo lista")}
            </GameButton>
          </div>
          <div className="flex gap-3">
            {!lab && (
              <GameButton variant="secondary" icon="interrogacao" onClick={startTutorial} data-sim3d="start-tutorial">
                {tr("sim3dTutorial", "Tutorial")}
              </GameButton>
            )}
            <GameButton variant="secondary" icon="panorama" onClick={() => go(null)} data-sim3d="rpg-panorama">
              {tr("sim3dRpgPanorama", "Modo Panorama")}
            </GameButton>
          </div>
        </div>
      )}
      {/* canto direito: modo lista, selo de protótipo, fixture (dev) e medição */}
      <div className={`pointer-events-none absolute bottom-20 right-2 ${rpg ? "!hidden" : ""} flex-col items-end gap-2 md:bottom-3 [&>*]:pointer-events-auto ${selected ? "hidden md:flex md:right-[400px]" : "flex md:right-3"}`}>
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
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setMuted(!prefs.mute)}
            aria-pressed={prefs.mute}
            aria-label={prefs.mute ? tr("sim3dSoundOn", "Ligar o som") : tr("sim3dSoundOff", "Silenciar")}
            title={prefs.mute ? tr("sim3dSoundOn", "Ligar o som") : tr("sim3dSoundOff", "Silenciar")}
            data-sim3d="mute"
            className="fl-sharp border-2 border-[#0B0B0D] bg-[#F5F1E8] p-1.5 text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D]"
          >
            {prefs.mute ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setReducedMotion(!prefs.reduce)}
            aria-pressed={prefs.reduce}
            aria-label={tr("sim3dReduceMotion", "Movimento reduzido")}
            title={prefs.reduce ? tr("sim3dReduceMotionOn", "Movimento reduzido: ligado") : tr("sim3dReduceMotionOff", "Movimento reduzido: desligado")}
            data-sim3d="motion"
            className={`fl-sharp border-2 border-[#0B0B0D] p-1.5 text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D] ${prefs.reduce ? "" : "bg-[#F5F1E8]"}`}
            style={prefs.reduce ? { background: GOLD } : undefined}
          >
            <Footprints className="h-4 w-4" />
          </button>
          {!lab && (
            <button
              type="button"
              onClick={startTutorial}
              data-sim3d="start-tutorial"
              className="fl-sharp flex items-center gap-1 border-2 border-[#0B0B0D] bg-[#F5F1E8] px-2 py-1.5 text-xs font-extrabold text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D]"
            >
              <GraduationCap className="h-4 w-4" /> {tr("sim3dTutorial", "Tutorial")}
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => openRanking("")}
          className="fl-sharp flex items-center gap-1.5 border-2 border-[#0B0B0D] bg-[#F5F1E8] px-3 py-1.5 text-sm font-extrabold text-[#0B0B0D] shadow-[4px_4px_0_0_#0B0B0D]"
          data-sim3d="open-ranking"
        >
          <Trophy className="h-4 w-4" /> {tr("sim3dRank", "Ranking")}
        </button>
        <button
          type="button"
          onClick={onListMode}
          className="fl-sharp flex items-center gap-1.5 border-2 border-[#0B0B0D] px-3 py-1.5 text-sm font-extrabold text-[#0B0B0D] shadow-[4px_4px_0_0_#0B0B0D]"
          style={{ background: GOLD }}
        >
          <List className="h-4 w-4" /> {tr("sim3dListMode", "Modo lista")}
        </button>
      </div>
    </Root>
  )
}

function HudCell({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0" title={hint}>
      <p className="truncate text-[9px] font-bold uppercase tracking-wider opacity-70">{label}</p>
      <p className="truncate font-black tabular-nums">{value}</p>
    </div>
  )
}
