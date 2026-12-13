"use client"
// RPG B6: ficha do prefeito (ref. 03). Modal com placa "PERFIL DO PREFEITO",
// personagem 3D à esquerda entre os 8 slots de equipamento, e à direita as abas
// Atributos / Guarda-roupa / Conquistas. Atributos = GET /me/attributes (A5);
// guarda-roupa = GET /me/wardrobe (A8; B7: prévia e troca na hora no personagem);
// XP e nível = hud (A1); patrimônio = hud.wealth_cents. Enquanto a ficha está
// aberta a cidade fica pausada (um contexto WebGL desenhando por vez).
import { useEffect, useMemo, useState, type KeyboardEvent as ReactKeyboardEvent } from "react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { buyWardrobeItem, equipWardrobe, getAttributes, getCareer, getWardrobe, putAppearance, type ApiError, type FixtureKey } from "../api"
import type { CityHandle } from "../scene/city"
import type { Appearance, AttributeKey, AttributesView, CareerAchievement, CityHud, MandateAttribute, WardrobeItem, WardrobeSlot, WardrobeView } from "../types"
import { GameModal } from "./frame"
import { AttributeBar, GameButton, LevelEmblem, XPBar } from "./controls"
import { GameIcon, type IconName } from "./GameIcon"
import { CharacterPreview3D } from "./CharacterPreview3D"
import type { CharacterStats } from "./character3d"
import { brlShort } from "./hud"
import { WardrobeInventory, avatarOf, iconOf, lookOf, type SheetSlot } from "./WardrobeInventory"
import { levelBar } from "../ui/CareerCard"
import { feedback } from "./feedback"
import { RPG } from "./tokens"
import s from "./rpg.module.css"

export type SlotKey = SheetSlot
type Tab = "atributos" | "guarda_roupa" | "conquistas"
const TABS: Tab[] = ["atributos", "guarda_roupa", "conquistas"]

/** Slots do personagem modular (A9): 3 à esquerda do personagem, 3 à direita. */
export const SLOTS: { key: SlotKey; icon: IconName; label: string }[] = [
  { key: "cabeca", icon: "cabelo", label: "Cabeça" },
  { key: "rosto", icon: "rosto", label: "Rosto" },
  { key: "tronco", icon: "camisa", label: "Tronco" },
  { key: "calca", icon: "calca", label: "Calça" },
  { key: "tenis", icon: "sapato", label: "Calçado" },
  { key: "acessorio", icon: "relogio", label: "Acessórios" },
]
const LEFT = 3

/** Sem o guarda-roupa (rota fora do ar): o que o manequim veste. null = slot vazio. */
const MANNEQUIN_ITEM: Record<SlotKey, string | null> = {
  cabeca: "Cabelo curto",
  rosto: "Padrão",
  tronco: "Camisa social",
  calca: "Jeans",
  tenis: "Tênis casual",
  acessorio: null,
}

const ATTR: Record<AttributeKey, { icon: IconName; label: string }> = {
  popularidade: { icon: "pessoas", label: "Popularidade" },
  confianca: { icon: "escudo", label: "Confiança" },
  gestao_financeira: { icon: "grafico", label: "Gestão financeira" },
  gestao_pessoas: { icon: "usuario", label: "Gestão de pessoas" },
  eficiencia: { icon: "engrenagem", label: "Eficiência" },
  negociacao: { icon: "aperto", label: "Negociação" },
  governabilidade: { icon: "martelo", label: "Governabilidade" },
}
const ATTR_ORDER = Object.keys(ATTR) as AttributeKey[]

const round1 = (n: number) => Math.round(n * 10) / 10

/** Sem a rota (404/erro): popularidade e confiança do hud, os outros cinzas. */
function fromHud(hud: CityHud | null): AttributesView {
  const v: Partial<Record<AttributeKey, number | null>> = { popularidade: hud?.popularity ?? null, confianca: hud?.trust ?? null }
  return {
    attributes: ATTR_ORDER.map((key) => ({ key, label_key: `sim3dAttr_${key}`, value: v[key] ?? null, bar: v[key] != null ? (v[key] as number) / 100 : null, delta_recent: null })),
    ledger: [],
  }
}

export function MayorSheet({
  hud,
  fixture,
  city,
  onClose,
  onOpenCareer,
  onWealth,
  onWealthChanged,
  onStats,
}: {
  hud: CityHud | null
  fixture: FixtureKey | null
  city: CityHandle | null
  onClose: () => void
  onOpenCareer: () => void
  onWealth: () => void
  /** Compra no guarda-roupa: o HUD relê o patrimônio. */
  onWealthChanged?: () => void
  onStats?: (s: CharacterStats) => void
}) {
  const t = useTranslations("Politica")
  const [tab, setTab] = useState<Tab>("atributos")
  // abas no padrão WAI-ARIA: setas trocam e focam, Home/End vão às pontas
  const onTabKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const i = TABS.indexOf(tab)
    const to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : null
    if (to == null) return
    e.preventDefault()
    const k = TABS[(to + TABS.length) % TABS.length]
    feedback("select")
    setTrying(null)
    setTab(k)
    e.currentTarget.querySelector<HTMLButtonElement>(`#rpg-mayor-tab-${k}`)?.focus()
  }
  const [slot, setSlot] = useState<SlotKey | null>(null)
  const [attrs, setAttrs] = useState<AttributesView | null>(null)
  const [backdrop, setBackdrop] = useState<string | null>(null)
    const [wr, setWr] = useState<WardrobeView | null>(null)
  const [wrErr, setWrErr] = useState(false)
  const [trying, setTrying] = useState<WardrobeItem | null>(null)

  useEffect(() => {
    let alive = true
    getWardrobe(fixture)
      .then((v) => alive && setWr(v))
      .catch(() => alive && setWrErr(true))
    return () => {
      alive = false
    }
  }, [fixture])

  // visual do personagem: o que está vestido + a peça em prova (só na aba do guarda-roupa)
  const eq = useMemo(() => (wr ? (trying && tab === "guarda_roupa" ? { ...wr.equipped, [trying.slot]: trying.key } : wr.equipped) : null), [wr, trying, tab])
  const look = useMemo(() => (wr && eq ? lookOf(wr, eq, wr.appearance) : undefined), [wr, eq])
  // personagem modular: só depois de ler o guarda-roupa (antes disso, o manequim não nasce à toa)
  const avatar = useMemo(() => (wr && eq ? avatarOf(wr, eq, wr.appearance) : wrErr ? null : undefined), [wr, eq, wrErr])

  const errText = (e: unknown) => {
    const ae = e as ApiError
    return ae.code === "saldo_insuficiente" ? t("sim3dWr_noFunds", "Patrimônio pessoal insuficiente.") : ae.message || t("sim3dErrAction", "Não deu certo agora. Tente de novo.")
  }
  const equip = async (slot: WardrobeSlot, key: string | null): Promise<string | null> => {
    try {
      const r = await equipWardrobe(slot, key, fixture)
      setWr((v) => (v ? { ...v, equipped: r.equipped } : v))
      setTrying(null)
      feedback("equip")
      return null
    } catch (e) {
      feedback("error")
      return errText(e)
    }
  }
  const buy = async (item: WardrobeItem): Promise<string | null> => {
    try {
      const r = await buyWardrobeItem(item.key, fixture)
      setWr((v) => (v ? { ...v, balance_cents: r.balance_cents, items: v.items.map((i) => (i.key === item.key ? { ...i, owned: true } : i)) } : v))
      feedback("coin")
      onWealthChanged?.()
    } catch (e) {
      feedback("error")
      return errText(e)
    }
    // comprou = já veste (é o que a pessoa estava provando)
    return equip(item.slot, item.key)
  }
  const appearance = (patch: Partial<Appearance>) => {
    if (!wr) return
    const prev = wr.appearance
    setWr({ ...wr, appearance: { ...prev, ...patch } })
    putAppearance(patch, fixture).catch(() => setWr((v) => (v ? { ...v, appearance: prev } : v)))
  }

  useEffect(() => {
    let alive = true
    getAttributes(fixture, hud).then((a) => alive && setAttrs(a ?? fromHud(hud)))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fixture])

  // fundo = a prefeitura vista da rua; depois a cidade para de desenhar
  useEffect(() => {
    if (!city) return
    let alive = true
    city
      .snapshotOf("prefeitura", 960, 820, true)
      .then((img) => alive && setBackdrop(img))
      .finally(() => alive && city.setPaused(true))
    return () => {
      alive = false
      city.setPaused(false)
    }
  }, [city])

  const role = hud?.role ?? "prefeito"
  // XP como no HUD: sem os campos da A1 (fixture antiga), a régua da carreira
  const xp = hud?.xp ?? 0
  const lb = hud ? levelBar(hud.xp, hud.level) : null
  const xpStart = hud?.xp_level_start ?? lb?.start ?? 0
  const xpNext = hud?.xp_next_level === undefined ? lb?.next ?? null : hud.xp_next_level
  const roleTitle = t(`sim3dMayor_role_${role}`, role === "governador" ? "Governador" : role === "presidente" ? "Presidente" : "Prefeito")
  const who = hud?.player?.display_name || hud?.player?.username || ""
  const sheetTitle = t(`sim3dMayor_sheet_${role}`, role === "governador" ? "Perfil do governador" : role === "presidente" ? "Perfil do presidente" : "Perfil do prefeito")

  const openSlot = (k: SlotKey) => {
    feedback("select")
    setSlot(k)
    setTrying(null)
    setTab("guarda_roupa")
  }

  const slotBtn = (k: (typeof SLOTS)[number]) => {
    const worn = wr && k.key !== "rosto" ? wr.items.find((i) => i.key === wr.equipped[k.key as WardrobeSlot]) ?? null : null
    const item = wr ? (k.key === "rosto" ? t("sim3dWr_ap_title", "Aparência") : worn ? t(worn.label_key ?? `sim3dWrItem_${worn.key}`, worn.label) : null) : MANNEQUIN_ITEM[k.key] ? t(`sim3dMayor_item_${k.key}`, MANNEQUIN_ITEM[k.key] as string) : null
    const swatch = k.key === "rosto" ? wr?.appearance_options.skin.find((o) => o.key === wr.appearance.skin)?.color : k.key === "cabeca" ? wr?.appearance_options.hair_color.find((o) => o.key === wr.appearance.hair_color)?.color : worn?.color
    return (
      <button
        key={k.key}
        type="button"
        className={`${s.slot} h-[96px] w-[96px] lg:h-[104px] lg:w-[104px]`}
        data-empty={item ? undefined : "1"}
        data-active={tab === "guarda_roupa" && slot === k.key ? "1" : undefined}
        data-rpg-slot={k.key}
        data-worn={worn?.key ?? ""}
        onClick={() => openSlot(k.key)}
        title={item ?? t("sim3dMayor_slotEmpty", "Vazio")}
      >
        {worn?.thumb_url ? (
          // miniatura da peça vestida (servida com o GLB); next/image não ajuda aqui
          // eslint-disable-next-line @next/next/no-img-element
          <img src={worn.thumb_url} alt="" className="h-[52px] w-[52px] object-contain" data-rpg-slotthumb />
        ) : (
          <GameIcon name={worn ? iconOf(worn, k.icon) : k.icon} size={42} />
        )}
        <span className="max-w-full truncate px-1 text-[14px] font-semibold text-[#F5EFDF]">{t(`sim3dMayor_slot_${k.key}`, k.label)}</span>
        <span className={s.slotPen} aria-hidden>
          <GameIcon name="lapis" size={13} />
        </span>
        {swatch && <span className="absolute bottom-1.5 left-1.5 h-3 w-3 rounded-full" style={{ background: swatch, boxShadow: "0 0 0 1.5px #081521, 0 0 0 2.5px rgba(255,215,122,.7)" }} aria-hidden />}
      </button>
    )
  }

  return (
    <GameModal
      onClose={onClose}
      title={sheetTitle}
      label={sheetTitle}
      width={1240}
      crest={<GameIcon name="usuario" size={30} />}
      className="rpg-mayor"
    >
      <div className="grid gap-4 p-4 pt-2 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] md:p-6 md:pt-3" data-rpg-mayor>
        {/* esquerda: personagem entre os slots */}
        <div className="relative min-h-[420px] md:h-[min(66vh,640px)]">
          <CharacterPreview3D avatar={avatar} backdrop={backdrop} look={look} onStats={onStats} className="absolute inset-0" />
          <div className="pointer-events-none absolute inset-y-0 left-2 flex flex-col justify-center gap-3">
            <div className="pointer-events-auto flex flex-col gap-3">{SLOTS.slice(0, LEFT).map(slotBtn)}</div>
          </div>
          <div className="pointer-events-none absolute inset-y-0 right-2 flex flex-col justify-center gap-3">
            <div className="pointer-events-auto flex flex-col gap-3">{SLOTS.slice(LEFT).map(slotBtn)}</div>
          </div>
        </div>

        {/* direita: abas */}
        <div className="flex min-w-0 flex-col">
          <div className={`${s.tabs} grid grid-cols-3 gap-2`} role="tablist" aria-label={sheetTitle} onKeyDown={onTabKey}>
            {(
              [
                ["atributos", "usuario", t("sim3dMayor_tab_atributos", "Atributos")],
                ["guarda_roupa", "cabide", t("sim3dMayor_tab_guarda_roupa", "Guarda-roupa")],
                ["conquistas", "trofeu", t("sim3dMayor_tab_conquistas", "Conquistas")],
              ] as [Tab, IconName, string][]
            ).map(([k, icon, label]) => (
              <button
                key={k}
                type="button"
                role="tab"
                id={`rpg-mayor-tab-${k}`}
                aria-selected={tab === k}
                aria-controls="rpg-mayor-panel"
                tabIndex={tab === k ? 0 : -1}
                className={s.tab}
                data-active={tab === k ? "1" : undefined}
                data-rpg-tab={k}
                onClick={() => {
                  feedback("select")
                  setTrying(null)
                  setTab(k)
                }}
              >
                <GameIcon name={icon} size={21} />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>

          <div role="tabpanel" id="rpg-mayor-panel" aria-labelledby={`rpg-mayor-tab-${tab}`} className="flex min-w-0 flex-col">
          {tab === "atributos" && (
            <div className="mt-4 flex flex-col gap-4">
              <div className="flex items-center gap-4">
                <LevelEmblem level={hud?.level ?? 1} variant="crest" size={0.95} label={t("sim3dRpgLevel", "Nível")} />
                <div className="min-w-0 flex-1">
                  <h2 className={`${s.serif} truncate text-[34px] font-bold leading-tight text-[#F5EFDF] lg:text-[40px]`} data-rpg-mayor-name>
                    {roleTitle} {who}
                  </h2>
                  {hud?.place?.label && <div className="truncate text-[15px] text-[#A9B4C2]">{hud.place.label}</div>}
                  <div className="mt-1 flex items-center gap-3">
                    <span className={`${s.serif} rounded-full px-4 py-0.5 text-[22px] font-semibold`} style={{ color: RPG.goldLight, border: "1.5px solid #B8862E", background: "linear-gradient(180deg,#14283d,#0a1626)" }} data-rpg-level={hud?.level ?? 1}>
                      {t("sim3dRpgLevel", "Nível")} {hud?.level ?? 1}
                    </span>
                  </div>
                  <XPBar className="mt-2" value={xp - xpStart} max={xpNext != null ? xpNext - xpStart : 1} height={24} text={xpNext != null ? `${xp.toLocaleString("pt-BR")} / ${xpNext.toLocaleString("pt-BR")} XP` : `${xp.toLocaleString("pt-BR")} XP · ${t("sim3dRpgMaxLevel", "Nível máximo")}`} />
                </div>
              </div>

              <AttributesPanel view={attrs} />

              <button
                type="button"
                onClick={onWealth}
                className={`${s.chip} relative flex items-center gap-4 overflow-hidden px-5 py-3 text-left`}
                style={{ borderWidth: 2 }}
                data-rpg-wealth
              >
                <GameIcon name="maleta" size={52} />
                <span className="flex flex-col">
                  <span className={`${s.serif} text-[20px] text-[#E9E2D0]`}>{t("sim3dRpgWealth", "Patrimônio Pessoal")}</span>
                  <span className={`${s.serif} text-[36px] font-bold leading-none text-[#F5EFDF]`}>{brlShort(hud?.wealth_cents)}</span>
                </span>
                <Skyline />
              </button>
            </div>
          )}

          {tab === "guarda_roupa" && (
            <WardrobeInventory
              view={wr}
              error={wrErr}
              slots={SLOTS}
              slot={slot}
              onSlot={(k) => {
                feedback("select")
                setSlot(k)
                setTrying(null)
              }}
              previewKey={trying?.key ?? null}
              onPreview={setTrying}
              onBuy={buy}
              onEquip={equip}
              onAppearance={appearance}
            />
          )}
          {tab === "conquistas" && <Achievements fixture={fixture} onOpenCareer={onOpenCareer} />}
          </div>
        </div>
      </div>
    </GameModal>
  )
}

function AttributesPanel({ view }: { view: AttributesView | null }) {
  const t = useTranslations("Politica")
  const [narrow, setNarrow] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)")
    const on = () => setNarrow(mq.matches)
    on()
    mq.addEventListener("change", on)
    return () => mq.removeEventListener("change", on)
  }, [])
  const byKey = new Map<AttributeKey, MandateAttribute>((view?.attributes ?? []).map((a) => [a.key, a]))
  // motivo mais recente de cada atributo (tooltip)
  const why = new Map<AttributeKey, string>()
  for (const l of view?.ledger ?? []) if (!why.has(l.key)) why.set(l.key, `${l.delta > 0 ? "+" : "−"}${Math.abs(round1(l.delta)).toLocaleString("pt-BR")} · ${t(l.reason_key, l.text_fallback)}`)
  return (
    <div className="overflow-hidden rounded-xl border border-[#D9AA48]/40 bg-[#081521]/80" data-rpg-attrs={view ? "1" : "0"}>
      {ATTR_ORDER.map((k, i) => {
        const a = byKey.get(k)
        const d = a?.delta_recent ? round1(a.delta_recent) : 0
        return (
          <div key={k} className={`px-4 py-2 ${i ? "border-t border-[#D9AA48]/15" : ""}`} title={why.get(k)} data-rpg-attr-row={k} data-value={a?.value ?? ""}>
            <div className={a?.value == null ? "opacity-50" : undefined}>
              <AttributeBar icon={ATTR[k].icon} label={t(`sim3dAttr_${k}`, ATTR[k].label)} value={a?.value ?? null} delta={d ?? 0} height={13} labelWidth={narrow ? 118 : 190} labelSize={narrow ? 15 : 17} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

function Skyline() {
  return (
    <svg className="pointer-events-none absolute bottom-0 right-0 h-full w-[46%] opacity-60" viewBox="0 0 200 80" preserveAspectRatio="xMaxYMax meet" aria-hidden>
      <path d="M0 78c40-6 70-22 110-26s70 4 90-6v34H0z" fill="none" stroke="url(#rpg-gold)" strokeWidth="1.4" />
      <g fill="url(#rpg-gold)" opacity=".55">
        <path d="M120 50V30h8v20zM132 52V18h10v34zM146 50V26h7v24zM157 48V10h12v38zM173 47V22h8v25zM185 46V30h7v16z" />
      </g>
    </svg>
  )
}

function Achievements({ fixture, onOpenCareer }: { fixture: FixtureKey | null; onOpenCareer: () => void }) {
  const t = useTranslations("Politica")
  const [items, setItems] = useState<CareerAchievement[] | null>(null)
  const [err, setErr] = useState(false)
  useEffect(() => {
    let alive = true
    getCareer(fixture)
      .then((c) => alive && setItems(c.achievements ?? []))
      .catch(() => alive && setErr(true))
    return () => {
      alive = false
    }
  }, [fixture])
  const sorted = (items ?? []).slice().sort((a, b) => Number(b.earned) - Number(a.earned))
  return (
    <div className="mt-4 flex min-h-0 flex-col gap-3" data-rpg-achievements={items ? items.length : ""}>
      {!items && !err && <div className="h-10 w-10 animate-spin self-center rounded-full border-2 border-[#D9AA48]/30 border-t-[#FFD77A]" />}
      {err && <p className="text-[15px] text-[#E9E2D0]">{t("sim3dMayor_achErr", "Não deu para carregar as conquistas agora.")}</p>}
      {items && (
        <div className="grid max-h-[min(48vh,460px)] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
          {sorted.map((a) => (
            <div key={a.code} className={`${s.chip} flex items-start gap-3 px-3 py-2.5 ${a.earned ? "" : "opacity-50"}`} data-rpg-ach={a.code} data-earned={a.earned ? "1" : "0"}>
              <GameIcon name={a.kind === "trofeu" ? "trofeu" : "estrela"} size={30} tone={a.earned ? "gold" : "current"} />
              <div className="min-w-0">
                <div className="text-[15px] font-semibold leading-tight text-[#F5EFDF]">
                  {a.label}
                  {a.times > 1 && <span className="ml-1 text-[12px] text-[#A9B4C2]">×{a.times}</span>}
                </div>
                <div className="text-[13px] leading-snug text-[#A9B4C2]">{a.description}</div>
                <div className="mt-0.5 text-[12px] font-semibold" style={{ color: RPG.xp }}>
                  +{a.xp} XP
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <GameButton variant="secondary" icon="trofeu" onClick={onOpenCareer} data-rpg-career>
        {t("sim3dMayor_fullCareer", "Carreira completa")}
      </GameButton>
    </div>
  )
}
