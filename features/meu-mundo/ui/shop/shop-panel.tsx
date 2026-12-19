"use client"

// features/meu-mundo/ui/shop/shop-panel.tsx — B5 (2026-11-08): a LOJA ÚNICA.
//
// Uma loja só, com abas: Equipamento, Monstros, Personagens e Comidas e itens. Todas
// desenham com o mesmo card (shop-card.tsx) e a mesma rolagem em arco do mercado
// (kit/aether-carousel → kit/shelf-arc). Preço em Esmeraldas, como hoje (A7); preço em
// R$ é o B4. Nenhuma regra nova: a compra de equipamento é a do Armeiro
// (POST /gear/buy, de qualquer lugar) e a de comida é a do supermercado (POST /life/buy,
// o servidor só aceita com a pessoa no supermercado do centro — fora dele a aba mostra).
//
// Monstros = o INVENTÁRIO do jogador (GET /monsters, mig 365): cada monstro da Arena e
// da rua com vitórias, derrotas e o maior nível vencido. Personagens = as espécies (B3)
// com quantas a pessoa tem e como se consegue; personagem não se compra (fusão, prêmio
// do topo ou o mercado do B4).

import { useCallback, useEffect, useMemo, useState } from "react"
import { Loader2 } from "lucide-react"
import { getToken } from "@/lib/auth"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getCharacters, getLife, getMonsters, postLifeBuy, type GearItem, type MonsterTrophy, type Receipt, type TrophyKind } from "../../data"
import type { BodyId, CharactersResult, Diet, LifeFull, LifeItem } from "../../types"
import { AetherButton, AetherModal } from "../kit/aether-modal"
import { AetherCarousel, AetherTabs, type CarouselItem } from "../kit/aether-carousel"
import { AE, rankOf } from "../kit/aether-tokens"
import type { ItemCategory } from "../kit/item-image"
import { type GearTr } from "../gear/gear-card"
import { useWorkshop } from "../gear/use-workshop"
import { effectText } from "../fridge/shelf"
import { effectsOf, thumbOf } from "../fridge/fridge-logic"
import { itemName } from "../status/status-pages"
import { canEatItem, dietOfLife } from "../../classes"
import { PORTRAIT, WOLF_PORTRAIT } from "../portraits"
import { SPECIES, YOUNG_SPECIES, type SpeciesDef } from "../../characters/rules"
import { speciesName } from "../../characters/names"
import { ShopCard, type ShopLine } from "./shop-card"
import { ExchangePanel } from "./exchange-panel"
import { buySound, useGearShelf, type GearShelf } from "./gear-shelf"
import { lockOf } from "../../buildings"
import { bldTx, useBuildings } from "../buildings/use-buildings"

export type ShopTab = "gear" | "monsters" | "characters" | "food" | "exchange"
export type { GearShelf } from "./gear-shelf"
type FoodGroup = "healthy" | "junk" | "supplement" | "medicine" | "stimulant" | "anabolic"

const MOB_PORTRAIT: Record<TrophyKind, string> = {
  cavaleiro: PORTRAIT.cavaleiro,
  stone: PORTRAIT.golem,
  wolf: WOLF_PORTRAIT,
  ciborgue: PORTRAIT.ciborgue,
  garras: PORTRAIT.garras,
  brute: PORTRAIT.brutamontes,
}

/** A espécie é o corpo, menos as classes (o retrato da classe sai do corpo jovem). 25/11: deus e
 * especial com corpo jovem nascem jovens — a loja mostra o jovem, nunca o adulto. */
function speciesBody(sp: SpeciesDef): BodyId {
  if (YOUNG_SPECIES.includes(sp.id)) return `${sp.id}_jovem` as BodyId
  return (sp.id === "raposa" ? "raposa" : sp.id === "vampiro" ? "vampiro" : sp.id) as BodyId
}

/** Os nomes da Arena (mesmas chaves de laminas-view; sem importar a cena da luta). */
function mobName(k: TrophyKind, t: GearTr) {
  return {
    cavaleiro: t("laminasMobKnight", "Cavaleiro Dourado"),
    stone: t("laminasMobStoneGolem", "Golem de Pedra"),
    wolf: t("laminasMobWolf", "Lobos de Ferrugem"),
    ciborgue: t("laminasMobGolem", "Ciborgue"),
    garras: t("laminasMobHarpy", "Dama das Garras"),
    brute: t("laminasMobBrute", "Brutamontes"),
  }[k]
}

function foodGroup(it: LifeItem): FoodGroup {
  if (it.kind === "food" || it.kind === "drink") return it.nutri >= 4 ? "healthy" : "junk"
  return it.kind
}
function foodCategory(it: LifeItem): ItemCategory {
  return it.kind === "drink" ? "drink" : it.kind === "food" ? "food" : it.kind === "stimulant" ? "energy" : "health"
}

export default function ShopPanel({
  onClose,
  initialTab = "gear",
  initialShelf = "armory",
  atMarket = false,
  onReceipt,
  onChanged,
  onOpenWorkshop,
  only,
  counter,
}: {
  onClose: () => void
  /** Balcão de uma prateleira só (Arsenal: Davi = cajados, Dora = espadas): sem abas, só essa prateleira. */
  only?: GearShelf
  /** Apresentação 04: Forja e Refinar moram dentro da Loja (abrem a bancada). */
  onOpenWorkshop?: (tab: "forge" | "refine") => void
  initialTab?: ShopTab
  initialShelf?: GearShelf
  /** Aberta pelo caixa do supermercado: a aba de comidas compra. */
  atMarket?: boolean
  /** 03/12: o caixa do Empório que abriu (um por dieta: Raposa, Vampiro, deuses) — mostra a comida dele. */
  counter?: Diet
  onReceipt?: (receipt: Receipt) => void
  /** Comprou comida (a geladeira/carteira mudou). */
  onChanged?: () => void
}) {
  const t = useTranslations("MeuMundo") as GearTr
  const [tab, setTab] = useState<ShopTab>(only ? "gear" : initialTab)
  const [shelf, setShelf] = useState<GearShelf>(only ?? initialShelf)
  const [food, setFood] = useState<FoodGroup>("healthy")
  const [confirm, setConfirm] = useState<string | null>(null)
  const { catalog, bag, busy, message, setMessage, error, load: loadGear, act } = useWorkshop(t, onReceipt)
  const [monsters, setMonsters] = useState<MonsterTrophy[] | null>(null)
  const [chars, setChars] = useState<CharactersResult | null>(null)
  const [life, setLife] = useState<LifeFull | null>(null)
  const [foodBusy, setFoodBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const loadTab = useCallback(async (which: ShopTab) => {
    const token = getToken()
    if (!token) return
    setFailed(false)
    if (which === "monsters") {
      const r = await getMonsters(token)
      if (r.ok) setMonsters(r.data.monsters)
      else setFailed(true)
    } else if (which === "characters") {
      const r = await getCharacters(token)
      if (r.ok) setChars(r.data)
      else setFailed(true)
    } else if (which === "food") {
      const r = await getLife(token)
      if (r.ok) setLife(r.data)
      else setFailed(true)
    }
  }, [])
  useEffect(() => {
    if (tab !== "gear" && tab !== "exchange") void loadTab(tab)
  }, [tab, loadTab])
  // a carteira do cabeçalho: a da vida (Esmeraldas)
  useEffect(() => {
    void loadTab("food")
  }, [loadTab])

  // G1 (18/12): o Armeiro (aba de equipamento) abre com o Arsenal, nível 6 do treinador
  const [bld] = useBuildings()
  const armoryLock = only ? null : lockOf("arsenal", bld)
  useEffect(() => {
    if (armoryLock !== null && tab === "gear") setTab("food")
  }, [armoryLock, tab])
  const changeTab = (next: ShopTab | "forge" | "refine") => {
    if (next === "forge" || next === "refine") return onOpenWorkshop?.(next)
    setTab(next)
    setConfirm(null)
    setMessage(null)
  }

  const buyFood = async (it: LifeItem) => {
    const token = getToken()
    if (!token || foodBusy) return
    setFoodBusy(true)
    const r = buySound(await postLifeBuy(token, it.id))
    setMessage(r.ok ? t("mkStored", "Guardado na geladeira") : r.error || t("stActionFail", "Não deu certo agora"))
    setConfirm(null)
    await loadTab("food")
    if (r.ok) onChanged?.()
    setFoodBusy(false)
  }

  const gearItems = useGearShelf({ catalog, bag, shelf, busy: !!busy, act, t, on: tab === "gear" })
  const items: CarouselItem[] = useMemo(() => {
    if (tab === "gear") return gearItems
    if (tab === "monsters") {
      if (!monsters) return []
      return monsters.map((m) => {
        const name = mobName(m.kind, t)
        const won = m.wins > 0
        const lines: ShopLine[] = [
          { text: m.wins === 1 ? t("shopMobWin1", "1 vitória") : t("shopMobWins", "{n} vitórias").replace("{n}", String(m.wins)), tone: won ? "good" : "muted" },
          { text: m.losses === 1 ? t("shopMobLoss1", "1 derrota") : t("shopMobLosses", "{n} derrotas").replace("{n}", String(m.losses)), tone: m.losses ? "bad" : "muted" },
        ]
        if (won) lines.push({ text: t("shopMobBest", "Maior nível vencido: {n}").replace("{n}", String(m.bestLevel)), tone: "gold" })
        return {
          key: m.kind,
          label: name,
          thumb: MOB_PORTRAIT[m.kind],
          render: () => (
            <ShopCard
              img={MOB_PORTRAIT[m.kind]}
              category="character"
              rarity={m.kind === "brute" ? "legendary" : m.kind === "ciborgue" || m.kind === "garras" ? "epic" : "rare"}
              portrait
              dim={!won}
              title={name}
              tag={m.kind === "stone" ? t("shopMobStreet", "Rua") : t("shopMobArena", "Arena")}
              badge={won ? `×${m.wins}` : undefined}
              lines={lines}
              note={
                won
                  ? m.firstWinAt
                    ? t("shopMobFirst", "Primeira vitória em {d}").replace("{d}", new Date(m.firstWinAt).toLocaleDateString())
                    : undefined
                  : m.kind === "stone"
                    ? t("shopMobHowStone", "Ainda não derrotado. Aparece na rua, de noite (18h às 6h), e na Arena das Lâminas.")
                    : t("shopMobHowArena", "Ainda não derrotado. Enfrente na Arena das Lâminas.")
              }
            />
          ),
        }
      })
    }
    if (tab === "characters") {
      if (!chars) return []
      const have = new Map<string, number>()
      for (const c of chars.characters.list) if (c.species && (c.status === "alive" || c.status === "capsule")) have.set(c.species, (have.get(c.species) ?? 0) + 1)
      // 04/12: os monstros v3 são só de teste do admin (cápsula), fora da vitrine
      return SPECIES.filter((sp) => sp.kind !== "monster")
        .sort((a, b) => Number(!!have.get(b.id)) - Number(!!have.get(a.id)))
        .map((sp) => {
          const n = have.get(sp.id) ?? 0
          const name = speciesName(sp.id, t)
          const kind = sp.kind === "clan" ? t("shopSpClan", "Classe") : sp.kind === "god" ? t("shopSpGod", "Deus") : t("shopSpSpecial", "Especial")
          return {
            key: sp.id,
            label: name,
            thumb: PORTRAIT[speciesBody(sp)],
            render: () => (
              <ShopCard
                img={PORTRAIT[speciesBody(sp)]}
                category="character"
                rarity={sp.kind === "god" ? "legendary" : sp.kind === "special" ? "epic" : "rare"}
                portrait
                dim={!n}
                title={name}
                tag={kind}
                badge={n ? `×${n}` : undefined}
                subtitle={n ? t("shopSpOwned", "Você tem {n}").replace("{n}", String(n)) : t("shopSpNone", "Você ainda não tem")}
                lines={[{ text: t("shopSpHeight", "Adulto com {m} m").replace("{m}", sp.adult.toLocaleString(undefined, { maximumFractionDigits: 2 })), tone: "muted" }]}
                note={sp.kind === "clan" ? t("shopSpHowClan", "Nasce com a sua classe.") : t("shopSpHow", "Não se compra: vem da fusão de dois adultos, de prêmio do topo ou do mercado entre jogadores (em breve).")}
              />
            ),
          }
        })
    }
    if (!life) return []
    const fridge = life.fridge ?? {}
    // VS5: o Empório mostra só o que o seu personagem come (e o que é de todos); o servidor confere.
    // 03/12: aberto por um caixa, mostra a comida daquele caixa (e a de todos); o que não é da sua dieta não compra.
    const diet = dietOfLife(life)
    return life.catalog.items
      // G2: a comida fraca (Carne seca / Sangue velho) só cai — nenhuma loja vende
      .filter((it) => it.shop !== false && foodGroup(it) === food && (counter ? !it.diet || it.diet === counter : canEatItem(it, diet)))
      .map((it) => {
        const poor = life.wallet.coins < it.price
        const notMine = !canEatItem(it, diet)
        const n = fridge[it.id] ?? 0
        return {
          key: it.id,
          label: itemName(it, t),
          thumb: thumbOf(it.id),
          render: () => (
            <ShopCard
              img={thumbOf(it.id)}
              art
              category={foodCategory(it)}
              rank={it.rank}
              t={t}
              title={itemName(it, t)}
              badge={t("gearPrice", "{p} moedas").replace("{p}", String(it.price))}
              subtitle={n ? t("shopInFridge", "Na geladeira: {n}").replace("{n}", String(n)) : undefined}
              lines={effectsOf(it).map((e) => ({ text: effectText(e, t) ?? "", tone: e.tone === "good" ? ("good" as const) : e.tone === "bad" ? ("bad" as const) : ("gold" as const) }))}
              note={atMarket ? undefined : t("mkHintGoMarket", "Para comprar, vá ao supermercado do centro e passe no caixa. Tudo vai para a geladeira da sua casa.")}
            >
              {atMarket &&
                (confirm === it.id ? (
                  <>
                    <AetherButton tour="shop-confirm" disabled={poor} busy={foodBusy} onClick={() => void buyFood(it)}>
                      {t("gearConfirm", "Confirmar")}
                    </AetherButton>
                    <AetherButton tone="secondary" disabled={foodBusy} onClick={() => setConfirm(null)}>
                      {t("gearCancel", "Voltar")}
                    </AetherButton>
                  </>
                ) : (
                  <AetherButton tour="shop-buy" disabled={foodBusy || poor || notMine || life.character.status !== "alive"} onClick={() => setConfirm(it.id)}>
                    {notMine
                      ? t("mkNotYourDiet", "Não é da dieta do seu personagem")
                      : poor
                        ? t("mkNoCoins", "Moedas insuficientes")
                        : t("mkBuyPrice", "Comprar · {n} moedas").replace("{n}", String(it.price))}
                  </AetherButton>
                ))}
            </ShopCard>
          ),
        }
      })
    // buyFood muda a cada render, mas só lê estado já listado aqui
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, gearItems, confirm, monsters, chars, life, food, atMarket, foodBusy, counter, t])

  const tabs = [
    { id: "gear" as const, label: t("shopTabGear", "Equipamento") },
    { id: "monsters" as const, label: t("shopTabMonsters", "Monstros") },
    { id: "characters" as const, label: t("shopTabCharacters", "Personagens") },
    { id: "food" as const, label: t("shopTabFood", "Comidas e itens") },
    // E17: loja de troca (fichas dos minijogos e do Hall)
    { id: "exchange" as const, label: t("shopTabExchange", "Troca") },
    ...(onOpenWorkshop
      ? [
          { id: "forge" as const, label: t("gearTabForge", "Forja") },
          { id: "refine" as const, label: t("refineTab", "Refinar") },
        ]
      : []),
  ]
  const loading = tab === "gear" || tab === "exchange" ? !catalog || !bag : tab === "monsters" ? !monsters : tab === "characters" ? !chars : !life
  const coins = life?.wallet.coins ?? bag?.coins
  const empty =
    tab === "monsters" ? t("shopMobEmpty", "Nenhum monstro por aqui.") : tab === "gear" ? t("gearNothing", "Nada por aqui ainda.") : t("gearNothing", "Nada por aqui ainda.")

  const shelfTabs: { id: GearShelf; label: string }[] = [
    { id: "armory", label: t("gearTabArmory", "Armeiro") },
    { id: "weapons", label: t("shopSwords", "Espadas") },
    { id: "staffs", label: t("shopStaffs", "Cajados") },
    { id: "hammers", label: t("shopHammers", "Hammers") },
    { id: "bows", label: t("shopBows", "Arcos") },
    { id: "guns", label: t("shopGuns", "Guns") },
    { id: "shields", label: t("shopShields", "Escudos") },
  ]
  const onlyLabel = only ? shelfTabs.find((x) => x.id === only)?.label : undefined
  // 03/12: o nome do caixa do Empório
  const counterLabel = counter
    ? { carne: t("mkCounter_carne", "Caixa da Raposa"), sangue: t("mkCounter_sangue", "Caixa do Vampiro"), deus: t("mkCounter_deus", "Caixa dos Deuses") }[counter]
    : undefined
  return (
    <AetherModal
      title={onlyLabel ?? counterLabel ?? t("shopTitle", "Loja")}
      eyebrow={coins != null ? t("stCoins", "{n} moedas").replace("{n}", String(coins)) : undefined}
      onClose={onClose}
      width={720}
    >
      {!only && <AetherTabs label={t("shopTitle", "Loja")} tabs={tabs} value={tab} onChange={changeTab} tour="shop-tab" />}
      {tab === "gear" && !only && (
        <AetherTabs<GearShelf>
          label={t("weaponsShopTitle", "Loja de Armas")}
          tour="shop-shelf"
          value={shelf}
          onChange={(s) => {
            setShelf(s)
            setConfirm(null)
          }}
          tabs={shelfTabs}
        />
      )}
      {tab === "food" && (
        <AetherTabs<FoodGroup>
          label={t("shopTabFood", "Comidas e itens")}
          tour="shop-food"
          value={food}
          onChange={(g) => {
            setFood(g)
            setConfirm(null)
          }}
          tabs={[
            { id: "healthy", label: t("mkHealthy", "Comida saudável") },
            { id: "junk", label: t("mkJunk", "Lanches e porcarias") },
            { id: "supplement", label: t("mkSupplements", "Suplementos") },
            { id: "medicine", label: t("mkMedicine", "Remédios") },
            { id: "stimulant", label: t("mkStimulants", "Estimulantes") },
            { id: "anabolic", label: t("mkAnabolic", "Anabolizantes") },
          ]}
        />
      )}
      {tab === "monsters" && (
        <p className="mb-1 text-[12px]" style={{ color: AE.muted }}>
          {t("shopMobHint", "Os monstros que você já enfrentou na Arena e na rua. Os que viram personagem estão na aba Personagens.")}
        </p>
      )}
      {loading ? (
        <div className="grid min-h-48 place-items-center" style={{ color: AE.muted }}>
          {(tab === "gear" || tab === "exchange" ? error : failed) ? (
            <AetherButton onClick={() => void (tab === "gear" || tab === "exchange" ? loadGear() : loadTab(tab))}>{t("forgeReload", "Tentar abrir novamente")}</AetherButton>
          ) : (
            <Loader2 className="h-6 w-6 animate-spin" aria-label={t("gearLoading", "Carregando…")} />
          )}
        </div>
      ) : tab === "gear" && armoryLock !== null ? (
        <p role="status" className="py-10 text-center text-[13px]" style={{ color: AE.muted }}>
          {bldTx(t, "bldArmoryLocked").replace("{n}", String(armoryLock))}
        </p>
      ) : tab === "exchange" && catalog && bag ? (
        <div data-tour="exchange-panel">
          <ExchangePanel catalog={catalog} bag={bag} t={t} act={act} busy={!!busy} />
        </div>
      ) : (
        <div data-tour="shop-list">
        <AetherCarousel key={tab + "-" + shelf + "-" + food} title={onlyLabel ?? tabs.find((x) => x.id === tab)?.label} items={items} cardWidth={tab === "gear" || tab === "food" ? 250 : 340} cardHeight={tab === "gear" || tab === "food" ? 375 : 500} empty={empty} />
        </div>
      )}
      {message && (
        <p role="status" className="mt-3 text-center text-[13px]" style={{ color: AE.goldSoft }}>
          {message}
        </p>
      )}
    </AetherModal>
  )
}
