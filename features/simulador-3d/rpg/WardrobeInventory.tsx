"use client"
// RPG B7: guarda-roupa, aba da ficha do prefeito (ref. 03 + prompt §13).
// Loja cosmética: filtro por slot e por estilo, cartão por peça (miniatura,
// nome, estilo, preço, posse), prévia no personagem ao escolher (sem comprar),
// comprar só com o patrimônio pessoal legítimo, vestir/tirar e aparência grátis.
// Sem sorteio, sem caixa, sem pressão de compra; roupa não dá vantagem no jogo.
// O estado (catálogo, equipados, aparência) mora no MayorSheet, que também
// monta o visual do personagem (`lookOf`).
import { useEffect, useMemo, useState } from "react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import type { Appearance, AppearanceKey, WardrobeItem, WardrobeSlot, WardrobeStyle, WardrobeView } from "../types"
import { DEFAULT_LOOK, type AvatarSpec, type CharacterLook } from "./character3d"
import { GameButton } from "./controls"
import { GameIcon, type IconName } from "./GameIcon"
import { brlShort } from "./hud"
import { feedback } from "./feedback"
import { RPG } from "./tokens"
import s from "./rpg.module.css"

export const STYLES: { key: WardrobeStyle; label: string; color: string }[] = [
  { key: "casual", label: "Casual", color: "#5FC7B4" },
  { key: "social", label: "Social", color: "#7FB2F0" },
  { key: "esportivo", label: "Esportivo", color: "#F08A4B" },
  { key: "executivo", label: "Executivo", color: "#FFD77A" },
]
const STYLE_COLOR = Object.fromEntries(STYLES.map((x) => [x.key, x.color])) as Record<WardrobeStyle, string>

/** Slots que não ficam vazios (o back confere de novo). */
export const REQUIRED: WardrobeSlot[] = ["cabeca", "tronco", "calca", "tenis"]
/** A partir daqui a peça ganha moldura de luxo (acabamento diferenciado, §13). */
const LUXURY_CENTS = 1_000_000

export const brlFull = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })

const optColor = (v: WardrobeView, k: AppearanceKey, key: string | undefined) => v.appearance_options[k]?.find((o) => o.key === key)?.color ?? null

/** Manequim (reserva quando o GLB não carrega): corte, cor e corte da peça pelo nome dela. */
const HAIR_STYLE: Record<string, string> = { curto: "curto", grisalho: "curto", barba: "curto", raspado: "raspado", calvo: "raspado", blackpower: "ondulado", cacheado: "ondulado", rabo: "longo", coque: "longo", franja: "topete" }
const SHIRT: Record<string, [color: string, style: string, blazer: string | null]> = {
  social: ["#e9e5dc", "social", null],
  camiseta: ["#8a8f98", "camiseta", null],
  regata: ["#d8d4cc", "camiseta", null],
  polo: ["#3f7a5a", "polo", null],
  time: ["#e8c02a", "camiseta", null],
  moletom: ["#5b6470", "camiseta", null],
  jaqueta: ["#2a2d33", "camiseta", "#3a4a5e"],
  terno: ["#e9e5dc", "social", "#2b3754"],
}
const PANTS: Record<string, string> = { jeans: "#2f4560", bermuda: "#6b7d5a", jogger: "#2a2d33", chino: "#bfa982", social: "#26314a", terno: "#2b3754" }
const SHOES: Record<string, string> = { casual: "#efefea", skate: "#2a2d33", canoalto: "#d8d4cc", corrida: "#d2552e", social: "#1a1a1c", mocassim: "#5b3520" }

function equippedItem(v: WardrobeView, equipped: WardrobeView["equipped"], slot: WardrobeSlot) {
  const k = equipped[slot]
  return k ? v.items.find((i) => i.key === k) ?? null : null
}

/** Visual do manequim a partir dos equipados + aparência (com a prévia por cima). */
export function lookOf(v: WardrobeView, equipped: WardrobeView["equipped"], ap: Appearance): CharacterLook {
  const at = (slot: WardrobeSlot) => equippedItem(v, equipped, slot)
  const cab = at("cabeca")?.variant ?? "curto"
  const [shirt, shirtStyle, blazer] = SHIRT[at("tronco")?.variant ?? "social"] ?? SHIRT.social
  const acc = at("acessorio")
  return {
    skin: optColor(v, "skin", ap.skin) ?? DEFAULT_LOOK.skin,
    hair: optColor(v, "hair_color", ap.hair_color) ?? DEFAULT_LOOK.hair,
    hairStyle: HAIR_STYLE[cab] ?? DEFAULT_LOOK.hairStyle,
    beard: cab === "barba" ? "cheia" : "nenhuma",
    face: "padrao",
    shirt,
    shirtStyle,
    blazer,
    pants: PANTS[at("calca")?.variant ?? ""] ?? DEFAULT_LOOK.pants,
    shoes: SHOES[at("tenis")?.variant ?? ""] ?? DEFAULT_LOOK.shoes,
    watch: acc?.variant === "relogio" ? acc.color ?? RPG.gold : null,
    accessory: acc && acc.variant !== "relogio" ? { kind: acc.variant ?? "oculos", color: acc.color ?? RPG.gold } : null,
  }
}

/** Personagem modular (A9): esqueleto + GLB de cada slot vestido. null = sem GLB publicado (manequim). */
export function avatarOf(v: WardrobeView, equipped: WardrobeView["equipped"], ap: Appearance): AvatarSpec | null {
  if (!v.skeleton?.glb_url) return null
  const parts: Record<string, string> = {}
  for (const slot of REQUIRED) {
    const url = equippedItem(v, equipped, slot)?.glb_url
    if (url) parts[slot] = url
  }
  if (!Object.keys(parts).length) return null
  const acc = equippedItem(v, equipped, "acessorio")
  return {
    skeleton: v.skeleton.glb_url,
    parts,
    skin: optColor(v, "skin", ap.skin) ?? DEFAULT_LOOK.skin,
    hair: optColor(v, "hair_color", ap.hair_color) ?? DEFAULT_LOOK.hair,
    accessory: acc ? { kind: acc.variant ?? "relogio", color: acc.color ?? RPG.gold } : null,
  }
}

/** Ícone da peça sem miniatura: acessório pelo desenho (óculos × relógio), o resto pelo slot. */
export const iconOf = (i: WardrobeItem, fallback: IconName): IconName => (i.slot === "acessorio" ? (/oculos/.test(i.variant ?? "") ? "oculos" : "relogio") : fallback)

/** Slot da ficha: os do guarda-roupa + "rosto" (aparência grátis: pele e cabelo). */
export type SheetSlot = WardrobeSlot | "rosto"

type Slot = { key: SheetSlot; icon: IconName; label: string }

export function WardrobeInventory({
  view,
  error,
  slots,
  slot,
  onSlot,
  previewKey,
  onPreview,
  onBuy,
  onEquip,
  onAppearance,
}: {
  view: WardrobeView | null
  error: boolean
  slots: Slot[]
  slot: SheetSlot | null
  onSlot: (k: SheetSlot | null) => void
  /** Peça em prova no personagem (null = o que está vestido). */
  previewKey: string | null
  onPreview: (item: WardrobeItem | null) => void
  onBuy: (item: WardrobeItem) => Promise<string | null>
  onEquip: (slot: WardrobeSlot, key: string | null) => Promise<string | null>
  onAppearance: (patch: Partial<Appearance>) => void
}) {
  const t = useTranslations("Politica")
  const [style, setStyle] = useState<WardrobeStyle | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const selected = view?.items.find((i) => i.key === previewKey) ?? null
  useEffect(() => {
    setConfirm(false)
    setMsg(null)
  }, [previewKey])

  const items = useMemo(() => {
    const list = (view?.items ?? []).filter((i) => (!slot || i.slot === slot) && (!style || i.style === style))
    // mesma ordem do slot; dentro dele, as suas primeiro e depois por preço
    const order = new Map(slots.map((x, n) => [x.key, n]))
    return list.sort((a, b) => (order.get(a.slot) ?? 0) - (order.get(b.slot) ?? 0) || Number(b.owned) - Number(a.owned) || a.price_cents - b.price_cents)
  }, [view, slot, style, slots])

  if (error)
    return (
      <div className="mt-4 rounded-xl border border-[#D9AA48]/40 bg-[#081521]/80 p-4" data-rpg-wardrobe="soon">
        <p className="text-[15px] leading-snug text-[#E9E2D0]">{t("sim3dMayor_wardrobeSoon", "O guarda-roupa abre em breve: peças para cada slot, compradas só com o patrimônio pessoal. Roupa não dá vantagem no jogo.")}</p>
      </div>
    )
  if (!view)
    return (
      <div className="mt-6 grid place-items-center" data-rpg-wardrobe="loading">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#D9AA48]/30 border-t-[#FFD77A]" />
      </div>
    )

  const itemName = (i: WardrobeItem) => t(i.label_key ?? `sim3dWrItem_${i.key}`, i.label)
  const slotName = (k: SheetSlot) => t(`sim3dMayor_slot_${k}`, slots.find((x) => x.key === k)?.label ?? k)
  const equippedKey = selected ? view.equipped[selected.slot] ?? null : null
  const balance = view.balance_cents
  const short = selected && !selected.owned && balance != null ? selected.price_cents - balance : 0

  const act = async (fn: () => Promise<string | null>) => {
    setBusy(true)
    setMsg(null)
    const e = await fn()
    setBusy(false)
    setConfirm(false)
    if (e) setMsg(e)
  }

  return (
    <div className="mt-3 flex min-h-0 flex-col gap-2.5" data-rpg-wardrobe="1">
      {/* filtro por slot */}
      <div className="flex gap-1.5 overflow-x-auto pb-0.5" role="group" aria-label={t("sim3dWr_filterSlot", "Filtrar por slot")}>
        <button type="button" className={s.wrFilter} data-active={!slot ? "1" : undefined} onClick={() => onSlot(null)} data-rpg-wslot="todos">
          <GameIcon name="cabide" size={22} />
          <span>{t("sim3dWr_all", "Todos")}</span>
        </button>
        {slots.map((k) => (
          <button key={k.key} type="button" className={s.wrFilter} data-active={slot === k.key ? "1" : undefined} onClick={() => onSlot(k.key)} data-rpg-wslot={k.key} title={slotName(k.key)}>
            <GameIcon name={k.icon} size={22} />
            <span>{slotName(k.key)}</span>
          </button>
        ))}
      </div>

      {slot === "rosto" ? (
        <AppearanceEditor view={view} onChange={onAppearance} />
      ) : (
        <>
          {/* filtro por estilo + saldo */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[{ key: null as WardrobeStyle | null, label: t("sim3dWr_allStyles", "Todos os estilos"), color: RPG.ivory }, ...STYLES.map((x) => ({ ...x, label: t(`sim3dWr_style_${x.key}`, x.label) }))].map((x) => (
              <button
                key={x.key ?? "all"}
                type="button"
                className={s.wrPill}
                data-active={style === x.key ? "1" : undefined}
                style={{ ["--pill" as string]: x.color }}
                onClick={() => {
                  feedback("select")
                  setStyle(x.key)
                }}
                data-rpg-wstyle={x.key ?? "todos"}
              >
                {x.label}
              </button>
            ))}
            <span className="ml-auto flex items-center gap-1.5 text-[14px] text-[#E9E2D0]" data-rpg-wbalance={balance ?? ""} title={t("sim3dWr_balanceHint", "Patrimônio pessoal legítimo. O tesouro da cidade não paga roupa.")}>
              <GameIcon name="maleta" size={20} />
              <span className={`${s.serif} text-[18px] font-bold text-[#F5EFDF]`}>{brlShort(balance)}</span>
            </span>
          </div>

          {/* peças */}
          <div className="grid max-h-[min(42vh,392px)] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 xl:grid-cols-4" data-rpg-wgrid={items.length}>
            {items.map((i) => {
              const worn = view.equipped[i.slot] === i.key
              const tint = i.slot === "cabeca" ? optColor(view, "hair_color", view.appearance.hair_color) : i.color
              return (
                <button
                  key={i.key}
                  type="button"
                  className={s.wrCard}
                  data-selected={previewKey === i.key ? "1" : undefined}
                  data-tier={i.price_cents >= LUXURY_CENTS ? "luxo" : undefined}
                  data-rpg-witem={i.key}
                  data-owned={i.owned ? "1" : "0"}
                  data-worn={worn ? "1" : "0"}
                  aria-pressed={previewKey === i.key}
                  title={itemName(i)}
                  onClick={() => {
                    feedback("select")
                    onPreview(previewKey === i.key ? null : i)
                  }}
                >
                  <span className="relative grid aspect-[4/3] w-full place-items-center rounded-lg" style={{ background: "radial-gradient(ellipse at 50% 45%, #8FA6C2 0%, #4D6585 38%, #15283E 78%)" }}>
                    {i.thumb_url ? (
                      // miniatura do catálogo (CDN do back); next/image não conhece o domínio
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={i.thumb_url} alt="" className="h-full w-full object-contain p-1" />
                    ) : (
                      <span style={{ color: tint ?? RPG.ivory, filter: "drop-shadow(0 0 1px rgba(255,255,255,.75)) drop-shadow(0 3px 4px rgba(0,0,0,.55))" }}>
                        <GameIcon name={iconOf(i, slots.find((x) => x.key === i.slot)?.icon ?? "cabide")} size={46} tone="current" />
                      </span>
                    )}
                    {i.price_cents >= LUXURY_CENTS && (
                      <span className="absolute left-1.5 top-1.5" title={t("sim3dWr_luxury", "Acabamento de luxo")}>
                        <GameIcon name="estrela" size={16} />
                      </span>
                    )}
                    {worn && (
                      <span className="absolute right-1.5 top-1.5 rounded-full px-1.5 text-[11px] font-bold text-[#1b1203]" style={{ background: "linear-gradient(180deg,#FFE7A0,#C18A2E)" }}>
                        {t("sim3dWr_wearing", "Vestindo")}
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block w-full truncate text-left text-[14px] font-semibold leading-tight text-[#F5EFDF]">{itemName(i)}</span>
                  <span className="flex w-full items-center justify-between gap-1 text-[12px]">
                    <span className="truncate font-semibold" style={{ color: STYLE_COLOR[i.style] }}>
                      {t(`sim3dWr_style_${i.style}`, STYLES.find((x) => x.key === i.style)?.label ?? i.style)}
                    </span>
                    {i.owned ? (
                      <span className="flex items-center gap-0.5 font-semibold" style={{ color: RPG.green }}>
                        <GameIcon name="check" size={12} tone="current" />
                        {t("sim3dWr_owned", "Sua")}
                      </span>
                    ) : (
                      <span className={`${s.num} font-bold text-[#FFD77A]`}>{brlFull(i.price_cents)}</span>
                    )}
                  </span>
                </button>
              )
            })}
            {!items.length && <p className="col-span-full py-6 text-center text-[14px] text-[#A9B4C2]">{t("sim3dWr_empty", "Nenhuma peça com esse filtro.")}</p>}
          </div>

          {/* ação da peça em prova */}
          <div className={`${s.chip} flex min-h-[64px] flex-wrap items-center gap-2 px-3 py-2`} data-rpg-waction={selected?.key ?? ""}>
            {selected ? (
              <>
                <div className="min-w-0 flex-1">
                  <div className={`${s.serif} truncate text-[19px] font-semibold leading-tight text-[#FFD77A]`}>{itemName(selected)}</div>
                  <div className="truncate text-[12.5px] text-[#A9B4C2]">
                    {slotName(selected.slot)} · {t("sim3dWr_previewing", "em prova no personagem")}
                    {msg && <span className="ml-1 font-semibold" style={{ color: RPG.red }} data-rpg-wmsg>· {msg}</span>}
                    {!msg && short > 0 && (
                      <span className="ml-1 font-semibold" style={{ color: RPG.amber }} data-rpg-wshort>
                        · {t("sim3dWr_short", "faltam")} {brlFull(short)}
                      </span>
                    )}
                  </div>
                </div>
                {!selected.owned ? (
                  confirm ? (
                    <GameButton size="sm" icon="check" state={busy ? "loading" : "idle"} onClick={() => act(() => onBuy(selected))} data-rpg-wconfirm>
                      {t("sim3dWr_confirm", "Confirmar")} {brlFull(selected.price_cents)}
                    </GameButton>
                  ) : (
                    <GameButton size="sm" icon="moedas" sound="select" state={balance == null || short > 0 ? "disabled" : "idle"} onClick={() => setConfirm(true)} data-rpg-wbuy title={balance == null ? t("sim3dWr_noWallet", "Esta temporada não tem patrimônio pessoal.") : undefined}>
                      {t("sim3dWr_buy", "Comprar")} {brlFull(selected.price_cents)}
                    </GameButton>
                  )
                ) : equippedKey === selected.key ? (
                  (view.required_slots ?? REQUIRED).includes(selected.slot) ? (
                    <GameButton size="sm" variant="secondary" icon="check" state="disabled" data-rpg-wworn>
                      {t("sim3dWr_wearing", "Vestindo")}
                    </GameButton>
                  ) : (
                    <GameButton size="sm" variant="secondary" sound="select" state={busy ? "loading" : "idle"} onClick={() => act(() => onEquip(selected.slot, null))} data-rpg-wremove>
                      {t("sim3dWr_remove", "Tirar")}
                    </GameButton>
                  )
                ) : (
                  <GameButton size="sm" icon="cabide" state={busy ? "loading" : "idle"} onClick={() => act(() => onEquip(selected.slot, selected.key))} data-rpg-wequip>
                    {t("sim3dWr_equip", "Vestir")}
                  </GameButton>
                )}
                <GameButton size="sm" variant="ghost" sound="close" onClick={() => onPreview(null)} data-rpg-wundo>
                  {t("sim3dWr_undo", "Desfazer prova")}
                </GameButton>
              </>
            ) : (
              <p className="text-[13.5px] leading-snug text-[#E9E2D0]/90">{t("sim3dWr_hint", "Escolha uma peça para provar no personagem. Compra só com o patrimônio pessoal, sem sorteio; roupa não dá vantagem no jogo.")}</p>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function AppearanceEditor({ view, onChange }: { view: WardrobeView; onChange: (patch: Partial<Appearance>) => void }) {
  const t = useTranslations("Politica")
  // rosto, barba e corte vêm da peça da cabeça (slot Cabeça)
  const rows: { k: AppearanceKey; label: string }[] = (
    [
      { k: "skin", label: "Tom de pele" },
      { k: "hair_color", label: "Cor do cabelo" },
    ] as const
  ).filter((r) => view.appearance_options[r.k]?.length)
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[#D9AA48]/40 bg-[#081521]/80 p-4" data-rpg-wappearance>
      {rows.map(({ k, label }) => (
        <div key={k}>
          <div className={`${s.serif} mb-1.5 text-[17px] font-semibold text-[#FFD77A]`}>{t(`sim3dWr_ap_${k}`, label)}</div>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t(`sim3dWr_ap_${k}`, label)}>
            {view.appearance_options[k].map((o) => {
              const on = view.appearance[k] === o.key
              const name = t(`sim3dWr_apOpt_${o.key}`, o.label)
              return o.color ? (
                <button
                  key={o.key}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={name}
                  title={name}
                  className="h-9 w-9 rounded-full transition-transform hover:scale-110"
                  style={{ background: o.color, boxShadow: on ? "0 0 0 2px #081521, 0 0 0 4px #FFD77A, 0 0 12px rgba(255,215,122,.6)" : "0 0 0 1.5px rgba(217,170,72,.5)" }}
                  onClick={() => {
                    feedback("select")
                    onChange({ [k]: o.key })
                  }}
                  data-rpg-wap={`${k}:${o.key}`}
                />
              ) : (
                <button
                  key={o.key}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  className={s.wrPill}
                  data-active={on ? "1" : undefined}
                  style={{ ["--pill" as string]: RPG.goldLight }}
                  onClick={() => {
                    feedback("select")
                    onChange({ [k]: o.key })
                  }}
                  data-rpg-wap={`${k}:${o.key}`}
                >
                  {name}
                </button>
              )
            })}
          </div>
        </div>
      ))}
      <p className="text-[13px] leading-snug text-[#A9B4C2]">{t("sim3dWr_apFree", "Aparência é grátis e muda na hora. Nada disso mexe nos atributos.")}</p>
    </div>
  )
}
