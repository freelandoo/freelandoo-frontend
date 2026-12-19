"use client"

// features/meu-mundo/ui/bag/bag-panel.tsx — a MOCHILA ÚNICA (apresentação 04, Anexo A §7.2).
//
// Antes eram duas telas: Itens (comida, vestuário, veículos, casa — GET /inventory) e
// Equipamento (armas, proteções, materiais — GET /gear). Agora uma tela só:
//   barra de cima (voltar · casa · "Mochila" · Esmeraldas + Gold com "+")
//   fita de categorias em cima (Armas · Proteção · Materiais · Fragmentos · Comida e tônicos · Roupas e casa)
//   Fragmentos (03/12/2026, pedido do Alex) se dividem em Armas · Proteções · Personagens; os de preparo
//   (que viram consumível) seguem em Materiais.
//   grade de 5 colunas de casas quadradas; casa vazia aparece apagada (a grade não muda de forma);
//   a raridade é a cor da FAIXA de baixo da casa; quantidade embaixo à direita; "E" = equipado
//   tocar seleciona e abre o detalhe: folha que sobe de baixo no celular, coluna à direita no PC,
//   com o botão principal embaixo (Equipar/Tirar, Usar…) e "onde conseguir".
// Forja e refino moram na Loja; aqui só o atalho de um refino pendente.
// As regras são as mesmas de antes (equipGear/applyGearItem/recycleGear; comer é na despensa).

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import { Loader2, PackageOpen, RefreshCw } from "lucide-react"
import { getToken } from "@/lib/auth"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { applyGearItem, equipGear, getInventory, getWallets, recycleGear, type GearItem, type GearSlot, type Receipt } from "../../data"
import type { InventoryResult } from "../../types"
import { TopBar } from "../kit/top-bar"
import { AE, RANK, chamfer, rankOf, type Rank } from "../kit/aether-tokens"
import { AetherButton } from "../kit/aether-modal"
import { ItemImage, type ItemCategory } from "../kit/item-image"
import { TX } from "../kit/type-scale"
import { GearItemCard, gearLock, gearThumb, nameOf, type GearTr } from "../gear/gear-card"
import { gearSlotName } from "../gear/item-facts"
import { ItemDetailModal } from "../kit/item-detail"
import { useWorkshop } from "../gear/use-workshop"
import { SlotDetail, SlotThumb } from "../items/items-panel"
import { buildSlots, slotName, type Slot } from "../items/item-catalog"
import { uiSound } from "../../engine/audio"
import { effectsOf } from "../fridge/fridge-logic"
import { effectText } from "../fridge/shelf"

type Tab = "weapons" | "armor" | "materials" | "fragments" | "food" | "things"
const TABS: [Tab, string, string][] = [
  ["weapons", "bagTabWeapons", "Armas"],
  ["armor", "bagTabArmor", "Proteção"],
  ["materials", "bagTabMaterials", "Materiais"],
  ["fragments", "bagTabFragments", "Fragmentos"],
  ["food", "bagTabFood", "Comida e tônicos"],
  ["things", "bagTabThings", "Roupas e casa"],
]
type FragKind = "weapons" | "armor" | "characters"
const FRAG_KINDS: [FragKind, string, string][] = [
  ["weapons", "bagFragWeapons", "Armas"],
  ["armor", "bagFragArmor", "Proteções"],
  ["characters", "bagFragCharacters", "Personagens"],
]
/** Casas por linha e o mínimo de casas na grade (as vazias completam). */
const COLS = 5
const MIN_CELLS = 20

interface Cell {
  key: string
  name: string
  qty: number | null
  /** Classe de raridade (E…Divina): a faixa embaixo da casa. */
  rarity: Rank | null
  equipped: boolean
  fresh: boolean
  gear?: GearItem
  slot?: Slot
  /** Fragmento: para qual divisão da aba ele vai. */
  frag?: FragKind
}

const tabOfGear = (g: GearItem): Tab => (g.category === "weapon" ? "weapons" : g.slot ? "armor" : "materials")
/** Divisão do fragmento: personagem (desperta no Laboratório), arma (de classe ou de uma arma) ou proteção (peça vestível); null = fica em Materiais. */
function fragKindOf(g: GearItem, byId: Map<string, GearItem>): FragKind | null {
  const f = g.category === "fragment" ? g.fragment : undefined
  if (!f) return null
  if (f.character) return "characters"
  if (f.of) {
    const target = byId.get(f.of)
    if (!target) return null
    if (target.category === "weapon") return "weapons"
    return target.slot ? "armor" : null
  }
  return f.rank ? "weapons" : null
}
/** E6: o slot vem do catálogo (um só por peça). */
const slotsFor = (item: GearItem): GearSlot[] => (item.slot ? [item.slot] : [])

export default function BagPanel({
  slotFilter = null,
  onClose,
  onOpenShop,
  onOpenPolens,
  onChanged,
  onReceipt,
}: {
  /** E6: aberta a partir de um slot do Equipado — só as peças desse slot (tira-se no chip). */
  slotFilter?: GearSlot | null
  onClose: () => void
  /** "+" das Esmeraldas: a Loja. */
  onOpenShop: () => void
  /** "+" do Gold. */
  onOpenPolens?: () => void
  /** weapon-v1: o refino pendente saiu (prop mantida por compatibilidade; não é usada). */
  onOpenRefine?: () => void
  onChanged?: () => void
  onReceipt?: (r: Receipt) => void
}) {
  const t = useTranslations("MeuMundo") as GearTr
  const { catalog, bag, busy, message, error, load, act } = useWorkshop(t, onReceipt)
  const [inv, setInv] = useState<InventoryResult | null>(null)
  const [invError, setInvError] = useState(false)
  const [gold, setGold] = useState<number | null>(null)
  const [tab, setTab] = useState<Tab>(slotFilter && slotFilter !== "weapon" ? "armor" : "weapons")
  const [onlySlot, setOnlySlot] = useState<GearSlot | null>(slotFilter)
  const [fragKind, setFragKind] = useState<FragKind>("weapons")
  const [pick, setPick] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<string | null>(null)

  const loadInv = useCallback(async () => {
    const token = getToken()
    if (!token) return
    setInvError(false)
    const r = await getInventory(token)
    if (r.ok) setInv(r.data)
    else setInvError(true)
    const w = await getWallets(token)
    if (w.ok) setGold(w.data.wallet.polens)
  }, [])
  useEffect(() => {
    void loadInv()
  }, [loadInv])
  // ESC fecha (o detalhe aberto fecha primeiro)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      if (pick) setPick(null)
      else onClose()
    }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  }, [pick, onClose])

  const slots = useMemo(() => (inv ? buildSlots(inv.inventory, inv.items, inv.fridge ?? {}) : []), [inv])
  const cells = useMemo(() => {
    const out: Record<Tab, Cell[]> = { weapons: [], armor: [], materials: [], fragments: [], food: [], things: [] }
    if (catalog && bag) {
      const equipped = new Set(Object.values(bag.equipped))
      const byId = new Map(catalog.items.map((g) => [g.id, g]))
      for (const g of catalog.items) {
        const own = bag.owned[g.id]
        if (!own) continue
        if (onlySlot && g.slot !== onlySlot) continue
        const frag = fragKindOf(g, byId)
        const cell: Cell = { key: "g:" + g.id, name: nameOf(g, t), qty: g.stack ? own.qty : null, rarity: rankOf(g), equipped: equipped.has(g.id), fresh: false, gear: g }
        if (frag) out.fragments.push({ ...cell, frag })
        else out[tabOfGear(g)].push(cell)
      }
    }
    for (const s of slots) {
      const tb: Tab = s.group === "food" || s.group === "health" ? "food" : "things"
      out[tb].push({ key: "s:" + s.key, name: slotName(s, t), qty: s.qty, rarity: s.item?.rank ?? null, equipped: false, fresh: s.fresh, slot: s })
    }
    return out
  }, [catalog, bag, slots, t, onlySlot])

  const fragCount = useMemo(() => {
    const n: Record<FragKind, number> = { weapons: 0, armor: 0, characters: 0 }
    for (const c of cells.fragments) if (c.frag) n[c.frag]++
    return n
  }, [cells])
  const list = tab === "fragments" ? cells.fragments.filter((c) => c.frag === fragKind) : cells[tab]
  const filled = Math.max(MIN_CELLS, Math.ceil(list.length / COLS) * COLS)
  const selected = list.find((c) => c.key === pick) ?? null
  const loading = (tab === "food" || tab === "things" ? !inv && !invError : !catalog || !bag) && !error
  const failed = tab === "food" || tab === "things" ? invError : error && !catalog

  const changeTab = (next: Tab) => {
    setTab(next)
    setPick(null)
    setConfirm(null)
  }

  return (
    <div className="fixed inset-0 z-[78] flex items-stretch justify-center sm:items-center sm:p-6" style={{ background: "rgba(6,8,12,.55)" }} role="dialog" aria-modal aria-labelledby="mm-bag-title" data-mm-panel="">
      <div
        className="relative flex h-full w-full flex-col overflow-hidden sm:h-[min(86vh,760px)] sm:max-w-[960px]"
        style={{ background: AE.iron, boxShadow: `inset 0 0 0 1px ${AE.brassLine}, ${AE.hard}` }}
      >
        <TopBar
          title={t("bagTitle", "Mochila")}
          onBack={onClose}
          onHome={onClose}
          coins={[
            { id: "coins", value: bag?.coins ?? inv?.wallet.coins ?? null, onAdd: onOpenShop },
            { id: "polens", value: gold, onAdd: onOpenPolens },
          ]}
        />
        <span id="mm-bag-title" className="sr-only">
          {t("bagTitle", "Mochila")}
        </span>
        {/* fita de categorias (o "trilho" da referência, deitado em cima no celular em pé) */}
        <div className="flex shrink-0 gap-1 overflow-x-auto px-3 pt-3" role="tablist" aria-label={t("itGroups", "Categorias")}>
          {TABS.map(([id, key, fb]) => {
            const on = tab === id
            const n = cells[id].length
            return (
              <button
                key={id}
                data-tour={`bag-tab-${id}`}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => changeTab(id)}
                className={`${TX.body} flex min-h-11 shrink-0 items-center gap-1.5 px-3 font-bold uppercase tracking-[0.04em] transition-transform duration-100 active:scale-[0.97]`}
                style={{ background: on ? AE.goldPlate : AE.steel, color: on ? AE.ink : AE.muted, clipPath: chamfer(AE.cut.chip) }}
              >
                {t(key, fb)}
                {n > 0 && <span className={`${TX.label} tabular-nums`} style={{ opacity: on ? 0.75 : 0.6 }}>{n}</span>}
              </button>
            )
          })}
        </div>

        <div className="grid min-h-0 flex-1">
          {/* a grade */}
          <div className="min-h-0 overflow-y-auto px-3 pb-4 pt-3">
            {failed ? (
              <div className="flex flex-col items-center gap-3 py-12 text-center" style={{ color: AE.muted }} role="alert">
                {t("itLoadFail", "Não carregou seus itens.")}
                <AetherButton onClick={() => (tab === "food" || tab === "things" ? void loadInv() : void load())}>
                  <RefreshCw className="mr-1 inline h-4 w-4" />
                  {t("ibRetry", "Tentar de novo")}
                </AetherButton>
              </div>
            ) : loading ? (
              <div className="grid place-items-center py-16" style={{ color: AE.muted }}>
                <Loader2 className="h-6 w-6 animate-spin" aria-label={t("gearLoading", "Carregando…")} />
              </div>
            ) : (
              <>
                {onlySlot && (tab === "weapons" || tab === "armor") && (
                  <button type="button" onClick={() => setOnlySlot(null)} className={`${TX.label} mb-3 inline-flex min-h-9 items-center gap-2 px-3 uppercase`} style={{ background: AE.well, color: AE.goldSoft, clipPath: chamfer(AE.cut.chip) }}>
                    {t("bagOnlySlot", "Só: {slot}").replace("{slot}", gearSlotName(onlySlot, t))} <span aria-hidden>✕</span>
                    <span className="sr-only">{t("bagClearSlot", "Mostrar todos")}</span>
                  </button>
                )}
                {tab === "fragments" && (
                  <div className="mb-3 flex flex-wrap gap-1" role="group" aria-label={t("bagTabFragments", "Fragmentos")}>
                    {FRAG_KINDS.map(([id, key, fb]) => {
                      const on = fragKind === id
                      return (
                        <button
                          key={id}
                          type="button"
                          data-tour={`bag-frag-${id}`}
                          aria-pressed={on}
                          onClick={() => {
                            setFragKind(id)
                            setPick(null)
                            setConfirm(null)
                          }}
                          className={`${TX.label} inline-flex min-h-9 items-center gap-1.5 px-3 font-bold uppercase transition-transform duration-100 active:scale-[0.97]`}
                          style={{ background: on ? AE.well : "transparent", color: on ? AE.goldSoft : AE.muted, boxShadow: on ? `inset 0 0 0 1px ${AE.gold}` : `inset 0 0 0 1px ${AE.brassLine}`, clipPath: chamfer(AE.cut.chip) }}
                        >
                          {t(key, fb)}
                          {fragCount[id] > 0 && <span className="tabular-nums" style={{ opacity: 0.7 }}>{fragCount[id]}</span>}
                        </button>
                      )
                    })}
                  </div>
                )}
                {list.length === 0 && (
                  <p className={`${TX.body} mb-3 flex items-center gap-2`} style={{ color: AE.muted }}>
                    <PackageOpen className="h-5 w-5 shrink-0" style={{ color: AE.goldSoft }} />
                    {tab === "food" ? t("bagEmptyFood", "Nada aqui. O Empório vende comida e tônicos.") : tab === "things" ? t("bagEmptyThings", "Nada aqui ainda.") : tab === "fragments" ? t("bagEmptyFragments", "Nenhum fragmento aqui. Lute, convoque e explore os Domínios para juntar.") : t("gearBagEmpty", "Mochila vazia. Lute e jogue para ganhar materiais.")}
                  </p>
                )}
                <ul className="grid gap-2" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }} aria-label={t("bagTitle", "Mochila")}>
                  {Array.from({ length: filled }, (_, i) => {
                    const c = list[i]
                    if (!c)
                      return (
                        <li key={"v" + i} className={`${TX.label} grid aspect-[2/3] place-items-center uppercase`} style={{ background: AE.well, color: AE.dim, opacity: 0.55, clipPath: chamfer(AE.cut.chip) }} aria-hidden>
                          {t("bagEmptyCell", "vazio")}
                        </li>
                      )
                    return (
                      <li key={c.key} data-tour={i === 0 ? "bag-cell-first" : undefined}>
                        <CellButton
                          cell={c}
                          active={pick === c.key}
                          onClick={() => {
                            uiSound("bagPick")
                            setPick(pick === c.key ? null : c.key)
                          }}
                        />
                      </li>
                    )
                  })}
                </ul>
              </>
            )}
          </div>

          {/* 24/11/2026: o detalhe abre num modal lado a lado (arte | dados) ao tocar na casa */}
          {selected && (
            <Detail
              cell={selected}
              t={t}
              busy={!!busy}
              confirm={confirm}
              setConfirm={setConfirm}
              onClose={() => setPick(null)}
              equip={(item, slot) => {
                const target = slot || slotsFor(item).find((s) => !bag?.equipped[s]) || slotsFor(item)[0]
                uiSound(slot ? "unequip" : "equip")
                void act("equip-" + item.id, (tk) => equipGear(tk, target, slot ? null : item.id, slot ? null : bag?.owned[item.id]?.instance), t("gearEquippedOk", "Equipamento atualizado.")).then(() => onChanged?.())
              }}
              use={(item) => void (uiSound("useItem"), act("use-" + item.id, (tk, key) => applyGearItem(tk, item.id, key), t("forgeUsed", "Uso registrado.")))}
              recycle={(item) => {
                void act("recycle-" + item.id, (tk, key) => recycleGear(tk, item.id, 1, key))
                setConfirm(null)
              }}
              bag={bag}
            />
          )}
        </div>
        {message && (
          <p role="status" className={`${TX.body} shrink-0 px-3 pb-3 text-center`} style={{ color: AE.goldSoft }}>
            {message}
          </p>
        )}
      </div>
    </div>
  )
}

/** Uma casa da grade: arte, quantidade, "E" de equipado, "novo" e a faixa da raridade embaixo. */
function CellButton({ cell, active, onClick }: { cell: Cell; active: boolean; onClick: () => void }) {
  const t = useTranslations("MeuMundo")
  const rc = cell.rarity ? RANK[cell.rarity].color : AE.brassLine
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={cell.name}
      title={cell.name}
      className="relative block aspect-[2/3] w-full overflow-hidden transition-transform duration-100 active:scale-[0.95]"
      style={{ background: AE.well, clipPath: chamfer(AE.cut.chip), boxShadow: active ? `inset 0 0 0 2px ${AE.gold}` : `inset 0 0 0 1px ${AE.brassLine}` }}
    >
      {/* 17/11: casa 2:3 — a arte da arma ocupa a casa inteira; o resto fica num quadrado no meio */}
      {(cell.gear && gearThumb(cell.gear)) || (cell.slot?.item && cell.slot.thumb) ? (
        <span className="absolute inset-0">
          {cell.gear ? <GearThumb item={cell.gear} /> : <ItemImage src={cell.slot!.thumb} category={cell.slot!.item!.kind === "drink" ? "drink" : "food"} rarity={cell.slot!.item!.rank} alt="" fill fit="cover" />}
        </span>
      ) : (
        <span className="absolute inset-0 grid place-items-center p-1">
          <span className="grid aspect-square w-full place-items-center">{cell.gear ? <GearThumb item={cell.gear} /> : cell.slot ? <SlotThumb slot={cell.slot} /> : null}</span>
        </span>
      )}
      {/* faixa da classe de raridade */}
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-1" style={{ background: rc }} />
      {cell.qty != null && cell.qty > 1 && (
        <span className={`${TX.label} absolute bottom-1.5 right-1 font-bold tabular-nums`} style={{ color: AE.text, textShadow: "0 1px 0 #000, 0 0 3px #000" }}>
          {cell.qty}
        </span>
      )}
      {cell.equipped && (
        <span className={`${TX.label} absolute left-1 top-1 px-1 font-black leading-[14px]`} style={{ background: AE.gold, color: AE.ink }} title={t("bagEquipped", "Equipado")}>
          E
        </span>
      )}
      {cell.fresh && (
        <span className={`${TX.label} absolute right-1 top-1 px-1 font-bold uppercase leading-[14px]`} style={{ background: AE.coral, color: AE.ink }}>
          {t("bagNew", "novo")}
        </span>
      )}
    </button>
  )
}

function GearThumb({ item }: { item: GearItem }) {
  const src = gearThumb(item)
  if (src) return <ItemImage src={src} category={(item.category === "shield" ? "armor" : item.category) as ItemCategory} rarity={item.rarity} alt="" fill fit="cover" />
  return <ItemImage category={(item.category === "shield" ? "armor" : item.category) as ItemCategory} rarity={item.rarity} alt="" ratio={1} />
}

function Detail({
  cell,
  t,
  busy,
  confirm,
  setConfirm,
  onClose,
  equip,
  use,
  recycle,
  bag,
}: {
  cell: Cell
  t: GearTr
  busy: boolean
  confirm: string | null
  setConfirm: (v: string | null) => void
  onClose: () => void
  equip: (item: GearItem, slot: GearSlot | undefined) => void
  use: (item: GearItem) => void
  recycle: (item: GearItem) => void
  bag: ReturnType<typeof useWorkshop>["bag"]
}) {
  // 24/11/2026: comida e tônico também abrem no detalhe lado a lado (arte | efeitos), nada por cima da arte
  if (cell.slot?.item) {
    const it = cell.slot.item
    const fx = effectsOf(it)
    return (
      <ItemDetailModal art={{ src: cell.slot.thumb, category: it.kind === "drink" ? "drink" : "food", rank: it.rank }} name={cell.name} t={t} onClose={onClose}>
        {cell.qty != null && <p className={TX.body} style={{ color: AE.goldSoft }}>{t("itInFridge", "{n} na sua geladeira").replace("{n}", String(cell.qty))}</p>}
        <ul className="grid gap-1 text-[13px] font-semibold">
          {fx.map((e) => <li key={e.key} style={{ color: e.tone === "good" ? AE.good : e.tone === "bad" ? AE.bad : AE.goldSoft }}>{effectText(e, t)}</li>)}
        </ul>
        <p className={TX.label} style={{ color: AE.muted }}>{t("itEatHint", "Para comer ou tomar, abra a geladeira dentro de casa.")}</p>
      </ItemDetailModal>
    )
  }
  if (cell.slot)
    return (
      <ItemDetailModal art={{ src: cell.slot.thumb, category: "material" }} name={cell.name} t={t} onClose={onClose}>
        <SlotDetail slot={cell.slot} t={t} />
      </ItemDetailModal>
    )
  const item = cell.gear!
  const own = bag?.owned[item.id]
  const slot = bag ? (Object.entries(bag.equipped).find(([, id]) => id === item.id)?.[0] as GearSlot | undefined) : undefined
  const lock = gearLock(item, bag ?? null, t)
  const actions: ReactNode[] = []
  if (own && slotsFor(item).length)
    actions.push(
      <AetherButton key="eq" disabled={!!lock || busy} onClick={() => equip(item, slot)}>
        {slot ? t("gearUnequip", "Tirar") : t("gearEquip", "Equipar")}
      </AetherButton>,
    )
  if (own && item.use && item.use !== "equip")
    actions.push(
      <AetherButton key="use" disabled={busy} onClick={() => use(item)}>
        {item.use === "learn_recipe" ? t("forgeLearn", "Aprender projeto") : item.use === "inspect_quest" ? t("forgeRead", "Examinar registro") : item.use === "unlock_emote" ? t("forgeUnlockEmote", "Desbloquear gesto") : t("forgeApplyCosmetic", "Aplicar visual")}
      </AetherButton>,
    )
  if (own && item.category === "material" && item.sell > 0)
    actions.push(
      confirm === "recycle-" + item.id ? (
        <div key="rc" className="grid gap-2">
          <p className={TX.label} style={{ color: AE.bad }}>
            {t("forgeRecycleConfirm", "Consumir 1 unidade por {n} moedas?").replace("{n}", String(item.sell))}
          </p>
          <AetherButton busy={busy} onClick={() => recycle(item)}>{t("gearConfirm", "Confirmar")}</AetherButton>
          <AetherButton tone="secondary" onClick={() => setConfirm(null)}>{t("gearCancel", "Voltar")}</AetherButton>
        </div>
      ) : (
        <AetherButton key="rc" tone="secondary" disabled={busy} onClick={() => setConfirm("recycle-" + item.id)}>
          {t("gearRecycleOne", "Reciclar 1")}
        </AetherButton>
      ),
    )
  return (
    <GearItemCard
      item={item}
      t={t}
      bag={bag}
      detailOnly
      onClose={onClose}
      subtitle={own ? t("forgeOwnedCount", "Na mochila: {n}").replace("{n}", String(own.qty)) + (own.level ? " · +" + own.level : "") : undefined}
    >
      {lock && <p className={TX.label} style={{ color: AE.bad }}>{lock}</p>}
      {actions.length > 0 && <div className="grid gap-2">{actions}</div>}
    </GearItemCard>
  )
}
