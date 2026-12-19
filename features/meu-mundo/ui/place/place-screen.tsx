"use client"

// features/meu-mundo/ui/place/place-screen.tsx — um prédio do centro por
// dentro COM as ações (mm3d-37). A cena e o andar são do PlaceView; aqui
// mora o que cada ponto faz, sempre pedido à vida no servidor:
//  - treinar (academia) e estudar (universidade, biblioteca, escola): escolhe
//    as horas, a vida confere que a pessoa está no prédio e marca; sair do
//    aparelho ou do prédio para (fechar o jogo, não — a vida segue sozinha).
//  - pedir no balcão (pizzaria, hamburgueria): o cardápio do lugar; come na hora.
//  - pagar no caixa (supermercado): abre o Mercado do STATUS, comprando.
//  - rezar no banco da igreja (1–3 h): ajoelha em frente ao banco; o estresse
//    cai rápido e o humor sobe (vida).
//  - conversar com o vendedor (supermercado): casas e cores do carro.

import { useCallback, useEffect, useRef, useState } from "react"
import { BookOpen, Dumbbell, Sparkles } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { getLife, postLifeActivity, postLifeOrder } from "../../data"
import { POSE_OF_ANIM, type PlacePose } from "../../engine/avatars"
import type { PlaceState } from "../../engine/place-game"
import type { BodyId, Diet, InteriorDef, LifeItem, PlaceUse } from "../../types"
import { effectsOf, thumbOf } from "../fridge/fridge-logic"
import { ShopCard } from "../shop/shop-card"
import { AetherCarousel } from "../kit/aether-carousel"
import { AetherButton } from "../kit/aether-modal"
import { canEatItem, dietOfLife } from "../../classes"
import { effectText } from "../fridge/shelf"
import { queueLesson } from "../guide/lessons"
import { itemName } from "../status/status-pages"
import { EvoButton, EvoDialog, EvoToast } from "../hud/hud-kit"
import { PlaceView } from "../place-view"
import { SellerDialog } from "./seller-dialog"
import GearPanel, { type GearTab } from "../gear/gear-panel"
import { CareModal } from "../gear/care-bench"
import ShopPanel from "../shop/shop-panel"
import LabPanel, { type CryoMode, type LabMode } from "../lab/lab-panel"
import CryoStage from "../lab/cryo-stage"
import FonteBanners from "../lab/ticket-shop"
import { StationPicker, bestTier, stationOfAnim, stationParam, type StationChoice } from "./station-picker"
import type { LifeStationDef } from "../../types"

/** Hora de aula (moedas do jogo) — espelho de PLACE_RULES em meuMundoLife.js. */
const CLASS_FEE_H: Record<string, number> = { universidade: 8 }
/** Rendimento do estudo no lugar — espelho de PLACE_RULES em meuMundoLife.js. */
const STUDY_MUL: Record<string, number> = { universidade: 1.5 }
const HOURS = [1, 2, 4, 8] as const
const PRAY_HOURS = [1, 2, 3] as const

type Tr = (key: string, fallback: string) => string

export interface PlaceScreenProps {
  placeId: string
  placeName: string
  interior: InteriorDef
  body: BodyId
  look?: string
  onExit: () => void
  /** O caixa do supermercado (mm3d-37c): o Mercado do STATUS, comprando. 03/12: `counter` = a dieta do caixa. */
  onOpenMarket?: (counter?: Diet) => void
}

/** O que está em andamento aqui dentro (null = nada). */
interface Doing {
  kind: "training" | "studying" | "praying"
  hours: number
}

function doingText(kind: Doing["kind"], hours: number, t: Tr) {
  const k = kind === "training" ? t("pvTrainingFor", "Treinando por {h} h") : kind === "praying" ? t("pvPrayingFor", "Rezando por {h} h") : t("pvStudyingFor", "Estudando por {h} h")
  return k.replace("{h}", String(hours))
}

/** B10: os aparelhos/cursos que valem neste prédio, para treinar ou estudar. */
function stationIds(use: PlaceUse, place: string, defs: Record<string, LifeStationDef>): string[] {
  const kind = use === "train" ? "training" : "studying"
  return Object.entries(defs)
    .filter(([, d]) => d.kind === kind && d.places.includes(place))
    .map(([id]) => id)
}

export function PlaceScreen({ placeId, placeName, interior, body, look = "", onExit, onOpenMarket }: PlaceScreenProps) {
  const t = useTranslations("MeuMundo") as Tr
  const [ask, setAsk] = useState<{ use: PlaceUse; state: PlaceState } | null>(null)
  const [doing, setDoing] = useState<Doing | null>(null)
  const [pose, setPose] = useState<PlacePose | null>(null)
  const [poseAt, setPoseAt] = useState<{ x: number; z: number; facing: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<{ text: string; tone: "ouro" | "magenta" } | null>(null)
  const doingRef = useRef<Doing | null>(null)
  // Cardápio do balcão (mm3d-37c): itens do lugar e as moedas (null = buscando).
  const [menu, setMenu] = useState<{ items: LifeItem[]; coins: number; hidden: number; diet: Diet | null } | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [sellerOpen, setSellerOpen] = useState(false)
  const [gearTab, setGearTab] = useState<GearTab | null>(null)
  // 24/11/2026 (Alex): no Arsenal cada vendedor vende UMA coisa, sem abas — Davi (balcão "weapons") só cajados,
  // Dora, a vampira (balcão "armory"), só espadas. As proteções ficam com o Forjador.
  const [shelf, setShelf] = useState<"staffs" | "weapons" | null>(null)
  // F5 (runas v2): manutenção das peças vestidas no Arsenal
  const [care, setCare] = useState(false)
  // B12: Laboratório de Criogenia (conversa e loja; freezer, mistura e "Usar fragmentos" no palco)
  const [lab, setLab] = useState<LabMode | CryoMode | null>(null)
  // 03/12/2026: a vitrine do Doutor; D0 (10/12): só os Banners da Fonte, sem compra (a Faísca vem só jogando)
  const [ticketShop, setTicketShop] = useState(false)
  // B10: aparelho/curso e nível escolhidos no diálogo (null = servidor antigo, treino de sempre)
  const [stations, setStations] = useState<{ defs: Record<string, LifeStationDef>; attrs: Record<string, number> } | null>(null)
  const [station, setStation] = useState<StationChoice | null>(null)

  useEffect(() => {
    doingRef.current = doing
  }, [doing])

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(null), 3600)
    return () => window.clearTimeout(id)
  }, [toast])

  /** Para a atividade (saiu do aparelho ou do prédio). */
  const stop = useCallback(() => {
    if (!doingRef.current) return
    doingRef.current = null
    setDoing(null)
    setPose(null)
    setPoseAt(null)
    const token = getToken()
    if (token) void postLifeActivity(token, "idle")
  }, [])

  const start = async (hours: number) => {
    if (!ask) return
    const kind = ask.use === "train" ? "training" : ask.use === "pray" ? "praying" : "studying"
    const token = getToken()
    if (!token) return
    setBusy(true)
    const r = await postLifeActivity(token, kind, hours, placeId, kind === "praying" ? undefined : stationParam(station))
    setBusy(false)
    setAsk(null)
    if (!r.ok) {
      setToast({ text: r.error || t("pvFail", "Não deu certo agora. Tente de novo."), tone: "magenta" })
      return
    }
    const d = { kind, hours } as Doing
    doingRef.current = d
    setDoing(d)
    // Treino: o movimento do aparelho; estudo: sentado (a pose da cadeira);
    // reza: ajoelhado no vão em frente ao banco, olhando para o altar.
    const anim = ask.state.kind === "spot" ? ask.state.spot.anim : null
    if (kind === "praying" && ask.state.kind === "seat") {
      setPoseAt({ x: ask.state.seat.stand.x, z: ask.state.seat.stand.z, facing: ask.state.seat.facing })
      setPose("Pray")
    } else setPose(kind === "training" && anim ? (POSE_OF_ANIM[anim] ?? null) : null)
    setToast({ text: doingText(kind, hours, t), tone: "ouro" })
  }

  const openMenu = async () => {
    setMenuOpen(true)
    const token = getToken()
    if (!token) return
    const r = await getLife(token)
    if (!r.ok) {
      setMenuOpen(false)
      setToast({ text: r.error || t("pvFail", "Não deu certo agora. Tente de novo."), tone: "magenta" })
      return
    }
    const ids = r.data.catalog.menus?.[placeId] ?? []
    const all = ids.map((id) => r.data.catalog.items.find((it) => it.id === id)).filter((it): it is LifeItem => !!it)
    // VS5: Banco de Sangue serve o Vampiro, Açougue a Raposa; o resto só vê o que é de todos
    // 03/12: a dieta do personagem ativo (deus, monstro e humano também)
    const diet = dietOfLife(r.data)
    const items = all.filter((it) => canEatItem(it, diet))
    setMenu({ items, coins: r.data.wallet.coins, hidden: all.length - items.length, diet })
  }

  const order = async (it: LifeItem) => {
    const token = getToken()
    if (!token) return
    setBusy(true)
    const r = await postLifeOrder(token, placeId, it.id)
    setBusy(false)
    if (!r.ok) {
      setToast({ text: r.error || t("pvFail", "Não deu certo agora. Tente de novo."), tone: "magenta" })
      return
    }
    setMenu((m) => (m ? { ...m, coins: r.data.wallet.coins } : m))
    setMenuOpen(false)
    setToast({ text: t("pvAte", "Comeu: {item}").replace("{item}", itemName(it, t)), tone: "ouro" })
  }

  const onUse = (use: PlaceUse, state: PlaceState) => {
    if (use === "forge" || use === "refine") {
      stop()
      setGearTab(use)
      // 02/12 (guia): a lição da forja (montar e refinar), por cima do painel
      queueLesson("place_forja", { here: true, force: true })
      return
    }
    // B5: os balcões do Arsenal abrem a Loja única (aba Equipamento)
    if (use === "armory" || use === "weapons") {
      stop()
      setShelf(use === "weapons" ? "staffs" : "weapons")
      return
    }
    if (use === "train" || use === "study" || use === "pray") {
      if (doingRef.current) return
      setAsk({ use, state })
      setStation(null)
      // B10: o aparelho sugerido pelo ponto (esteira, saco ou pesos) e o maior nível liberado
      if (use !== "pray") {
        const token = getToken()
        if (token)
          void getLife(token).then((r) => {
            const defs = r.ok ? r.data.catalog.stations : undefined
            if (!r.ok || !defs) return
            const a = r.data.character.attributes as unknown as Record<string, number>
            const attrs = { strength: a.strength, speed: a.speed, intelligence: a.intelligence }
            setStations({ defs, attrs })
            const ids = stationIds(use, placeId, defs)
            const want = use === "train" ? stationOfAnim(state.kind === "spot" ? state.spot.anim : null) : ids[0]
            const id = ids.includes(want) ? want : ids[0]
            if (id) setStation({ id, tier: bestTier(defs[id], placeId, attrs) })
          })
      }
      return
    }
    if (use === "order") return void openMenu()
    if (use === "market" && onOpenMarket) return onOpenMarket(state.kind === "spot" ? state.spot.diet : undefined)
    if (use === "seller") return setSellerOpen(true)
    if (use === "cryo") return setLab("cryo")
    if (use === "lab") return setLab("talk")
    if (use === "summon" || use === "mix") return setLab(use)
    if (use === "tickets") return setTicketShop(true)
    setToast({ text: t("pvSoon", "Em breve"), tone: "ouro" })
  }

  const onState = (s: PlaceState) => {
    // Levantou / saiu do aparelho: a atividade para.
    if (s.kind === "free") stop()
  }

  const leave = () => {
    stop()
    onExit()
  }

  const fee = CLASS_FEE_H[placeId] ?? 0
  const training = ask?.use === "train"
  const praying = ask?.use === "pray"

  return (
    <>
      <PlaceView
        interior={interior}
        placeId={placeId}
        body={body}
        look={look}
        mode="visit"
        placeName={placeName}
        onExit={leave}
        onUse={onUse}
        onState={onState}
        pose={pose}
        poseAt={poseAt}
        blocked={!!ask || menuOpen || sellerOpen || !!gearTab || !!shelf || !!lab || ticketShop || care}
        hideUse={!!doing}
        extra={
          doing ? (
            <EvoToast icon={doing.kind === "training" ? <Dumbbell className="h-4 w-4" /> : doing.kind === "praying" ? <Sparkles className="h-4 w-4" /> : <BookOpen className="h-4 w-4" />}>
              {doingText(doing.kind, doing.hours, t)}
            </EvoToast>
          ) : placeId === "arsenal" ? (
            <AetherButton tone="secondary" onClick={() => { stop(); setCare(true) }}>{t("careTitle", "Manutenção")}</AetherButton>
          ) : null
        }
      />
      {gearTab && <GearPanel initialTab={gearTab} onClose={() => setGearTab(null)} />}
      {shelf && <ShopPanel only={shelf} onClose={() => setShelf(null)} />}
      {care && <CareModal onClose={() => setCare(false)} />}
      {(lab === "cryo" || lab === "mix" || lab === "summon") && <CryoStage t={t} initial={lab} onClose={() => setLab(null)} />}
      {(lab === "talk" || lab === "fragments" || lab === "market") && <LabPanel t={t} mode={lab} onMode={setLab} onClose={() => setLab(null)} />}
      {ticketShop && <FonteBanners t={t} onClose={() => setTicketShop(false)} />}
      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-6 z-[75] -translate-x-1/2">
          <EvoToast tone={toast.tone}>{toast.text}</EvoToast>
        </div>
      )}
      {sellerOpen && (
        <div className="fixed inset-0 z-[76]">
          <SellerDialog placeName={placeName} onClose={() => setSellerOpen(false)} onToast={(text, tone) => setToast({ text, tone })} />
        </div>
      )}
      {menuOpen && (
        <div className="fixed inset-0 z-[76]">
          <EvoDialog
            labelId="mm-place-menu"
            eyebrow={placeName}
            title={t("pvMenuTitle", "Cardápio")}
            onClose={() => setMenuOpen(false)}
          >
            {!menu ? (
              <p>{t("pvMenuLoading", "Abrindo o cardápio…")}</p>
            ) : (
              <div className="flex flex-col gap-2">
                <p className="text-[13px] opacity-80">{t("pvMenuCoins", "Suas moedas: {n}. Ele come aqui mesmo — vale a refeição.").replace("{n}", String(Math.floor(menu.coins)))}</p>
                {menu.hidden > 0 && (
                  <p className="text-[12px] opacity-80">
                    {menu.diet === "deus"
                      ? t("pvDietNote_deus", "Aqui os deuses só tomam a água da fonte. O banquete do Céu fica no caixa dos Deuses, no Empório.")
                      : menu.diet === "carne"
                        ? t("pvDietNote_raposa", "Aqui é o Banco de Sangue: Raposa só toma a água da fonte. A carne fica no Açougue.")
                        : t("pvDietNote_vampiro", "Aqui é o Açougue: Vampiro só toma a água da fonte. O sangue fica no Banco de Sangue.")}
                  </p>
                )}
                {/* 24/11/2026: cardápio em cartas só com a arte + nome (como a Loja); tocar abre o detalhe com preço e efeitos */}
                <AetherCarousel
                  cardWidth={250}
                  cardHeight={375}
                  items={menu.items.map((it) => {
                    const poor = menu.coins < it.price
                    return {
                      key: it.id,
                      label: itemName(it, t),
                      render: () => (
                        <ShopCard
                          img={thumbOf(it.id)}
                          art
                          category={it.kind === "drink" ? "drink" : "food"}
                          rank={it.rank}
                          t={t}
                          title={itemName(it, t)}
                          badge={t("gearPrice", "{p} moedas").replace("{p}", String(it.price))}
                          lines={effectsOf(it).map((e) => ({ text: effectText(e, t) ?? "", tone: e.tone === "good" ? ("good" as const) : e.tone === "bad" ? ("bad" as const) : ("gold" as const) }))}
                        >
                          <AetherButton disabled={poor || busy} busy={busy} onClick={() => !poor && void order(it)}>
                            {poor ? t("mkNoCoins", "Moedas insuficientes") : t("pvOrderPrice", "Pedir · {n}").replace("{n}", String(it.price))}
                          </AetherButton>
                        </ShopCard>
                      ),
                    }
                  })}
                />
              </div>
            )}
          </EvoDialog>
        </div>
      )}
      {ask && (
        <div className="fixed inset-0 z-[76]">
          <EvoDialog
            labelId="mm-place-hours"
            eyebrow={placeName}
            title={training ? t("pvTrainTitle", "Treinar quanto tempo?") : praying ? t("pvPrayTitle", "Rezar quanto tempo?") : t("pvStudyTitle", "Estudar quanto tempo?")}
            onClose={() => setAsk(null)}
            footer={(praying ? PRAY_HOURS : HOURS).map((h) => (
              <EvoButton key={h} variant="gold" loading={busy} onClick={() => void start(h)}>
                {`${h} h${fee ? ` · ${fee * h}` : ""}`}
              </EvoButton>
            ))}
          >
            <p>
              {training
                ? t("pvTrainText", "Força e velocidade sobem nas primeiras 4 h do dia. Ele continua mesmo com o jogo fechado; sair do aparelho para.")
                : praying
                  ? t("pvPrayText", "Rezando, o estresse cai rápido e o humor sobe. Levantar para.")
                  : t("pvStudyText", "A inteligência sobe nas primeiras 5 h do dia. Ele continua mesmo com o jogo fechado; levantar para.")}
            </p>
            {!praying && stations && station && (
              <StationPicker stations={stations.defs} ids={stationIds(ask.use, placeId, stations.defs)} place={placeId} attrs={stations.attrs} value={station} onChange={setStation} t={t} />
            )}
            {!training && !praying && (STUDY_MUL[placeId] ?? 1) > 1 && (
              <p className="mt-2">
                {t("pvUniText", "Na universidade rende 1,5× — a hora de aula custa {c} moedas.").replace("{c}", String(fee))}
              </p>
            )}
          </EvoDialog>
        </div>
      )}
    </>
  )
}
