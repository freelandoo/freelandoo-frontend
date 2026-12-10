"use client"

// features/meu-mundo/ui/lab/market-view.tsx — Runas v2 F7 (09/12/2026): MERCADO DE PERSONAGENS CONGELADOS (virtual).
//
// Dentro do Laboratório de Criogenia (a parte "char_market" do prédio). Três abas:
//   • Vitrine — anúncios abertos (filtro por espécie, ordem por preço ou novidade); toque abre a FICHA: o personagem
//     em 3D (congelado), a certidão pública, os donos (só apelidos) e as vendas; comprar pede confirmação.
//   • Vender — os seus personagens com o motivo de quem não pode (ativo, morto, último, já anunciado);
//     preço dentro da faixa do servidor e o que você recebe depois da taxa.
//   • Meus anúncios — abertos (cancelar), vendidos e comprados.
// Moeda: MARCOS DO MERCADO (só jogando; não se compra com Gold nem vira Gold). Só apresentação: preço, taxa,
// travas e saldo vêm do servidor (MeuMundoMarketService, regra em rules/market.js do back).

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ArrowLeft, Loader2, ShoppingBag, Snowflake, Store, Tag, X } from "lucide-react"
import { useLocale } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import {
  getMarket, getMarketListing, getMarketMine, postMarketBuy, postMarketCancel, postMarketList,
  type MarketDetail, type MarketListing, type MarketMineCharacter, type MarketRules,
} from "../../data"
import type { BodyId } from "../../types"
import { speciesBody } from "../../characters/rules"
import { speciesName } from "../../characters/names"
import { PORTRAIT } from "../portraits"
import { CharacterStage } from "../../engine/character-stage"
import { CertificateDoc } from "../status/certificate-doc"
import { EvoButton, EvoToast } from "../hud/hud-kit"
import { Chamfer, EVO, teko } from "../status/evo-skin"
import { MM } from "../hud/tokens"
import { CharRankTagOf } from "../kit/rank-seal"

type Tr = (key: string, fallback: string) => string
type Tab = "shop" | "sell" | "mine"

/** O gelo do laboratório (o mesmo de lab-panel.tsx). */
const ICE = { glow: "#73E0FF", deep: "#0B1E2C", panel: "#0F2636", frost: "#D6EEF6", line: "rgba(115,224,255,.45)" }
const FRAME = { feetX: 0.5, feetY: 0.92, figure: 0.8, still: true, face: Math.PI - 0.25 }

const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)
const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
const portraitOf = (species: string, sex: string | null) => {
  const body = speciesBody(species, sex || "m", "young") as BodyId | null
  return (body && PORTRAIT[body]) || PORTRAIT.sergio
}

/** Uma chave por intenção (mesmo pedido = mesma chave até dar certo: o recibo do servidor não repete). */
function useIntentKey() {
  const ref = useRef<{ id: string; key: string } | null>(null)
  return {
    of: (id: string) => {
      if (!ref.current || ref.current.id !== id) ref.current = { id, key: newKey() }
      return ref.current.key
    },
    done: () => {
      ref.current = null
    },
  }
}

export default function MarketView({ t }: { t: Tr }) {
  const locale = useLocale()
  const [tab, setTab] = useState<Tab>("shop")
  const [rules, setRules] = useState<MarketRules | null>(null)
  const [marks, setMarks] = useState<number | null>(null)
  const [listings, setListings] = useState<MarketListing[] | null>(null)
  const [mine, setMine] = useState<{ characters: MarketMineCharacter[]; listings: MarketListing[] } | null>(null)
  const [species, setSpecies] = useState("")
  const [sort, setSort] = useState<"price" | "new">("price")
  const [open, setOpen] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const intent = useIntentKey()

  const say = useCallback((msg: string) => {
    setNotice(msg)
    window.setTimeout(() => setNotice(null), 2800)
  }, [])
  const n = (v: number) => v.toLocaleString(locale)
  const priceText = (v: number) => t("mktPrice", "{n} Marcos").replace("{n}", n(v))

  const loadShop = useCallback(async () => {
    const token = getToken()
    if (!token) return
    const r = await getMarket(token, { species: species || undefined, sort })
    if (!r.ok) return setFailed(r.error)
    setFailed(null)
    setRules(r.data.rules)
    setMarks(r.data.marks)
    setListings(r.data.listings)
  }, [species, sort])

  const loadMine = useCallback(async () => {
    const token = getToken()
    if (!token) return
    const r = await getMarketMine(token)
    if (!r.ok) return setFailed(r.error)
    setFailed(null)
    setRules(r.data.rules)
    setMarks(r.data.marks)
    setMine({ characters: r.data.characters, listings: r.data.listings })
  }, [])

  useEffect(() => {
    if (tab === "shop") void loadShop()
    else void loadMine()
  }, [tab, loadShop, loadMine])

  // as espécies do filtro: as que aparecem na vitrine sem filtro (a lista fica enquanto o filtro muda)
  const [seen, setSeen] = useState<string[]>([])
  useEffect(() => {
    if (!species && listings) setSeen([...new Set(listings.map((l) => l.species))].sort())
  }, [listings, species])

  const sell = async (c: MarketMineCharacter, price: number) => {
    const token = getToken()
    if (!token || busy) return
    setBusy(true)
    const r = await postMarketList(token, c.id, price, intent.of(`list:${c.id}:${price}`))
    setBusy(false)
    if (!r.ok) return say(r.error)
    intent.done()
    say(t("mktListed", "{s} está na vitrine por {p}.").replace("{s}", c.petName || speciesName(c.species, t)).replace("{p}", priceText(price)))
    void loadMine()
  }

  const cancel = async (l: MarketListing) => {
    const token = getToken()
    if (!token || busy) return
    setBusy(true)
    const r = await postMarketCancel(token, l.id, intent.of(`cancel:${l.id}`))
    setBusy(false)
    if (!r.ok) return say(r.error)
    intent.done()
    say(t("mktCanceled", "Anúncio cancelado: o personagem voltou para o seu freezer."))
    void loadMine()
  }

  const tabs: [Tab, string, typeof Store][] = [
    ["shop", t("mktTabShop", "Vitrine"), Store],
    ["sell", t("mktTabSell", "Vender"), Tag],
    ["mine", t("mktTabMine", "Meus anúncios"), ShoppingBag],
  ]

  return (
    <div className="mt-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[13px]" style={{ color: EVO.mudo }}>
          {marks != null && (
            <>
              {t("mktBalance", "Seu saldo:")} <b style={{ color: MM.gold }}>{priceText(marks)}</b>
            </>
          )}
        </div>
        <div className="flex gap-1" role="tablist">
          {tabs.map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-bold uppercase tracking-[0.1em]"
              style={{ color: tab === id ? ICE.deep : ICE.frost, background: tab === id ? ICE.glow : "rgba(0,0,0,.3)", border: `1px solid ${ICE.line}` }}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-2 text-[12px]" style={{ color: EVO.mudo }}>
        {t("mktCurrencyNote", "Os Marcos do Mercado não se compram com Gold e não viram Gold: só jogando (vitórias conferidas, até {n} por dia). Quem vende paga {f}% de taxa.")
          .replace("{n}", String(rules?.earn.DAILY_CAP ?? 40))
          .replace("{f}", String(rules?.feePct ?? 10))}
      </p>

      {failed && <p className="my-6 text-center text-[14px]" style={{ color: EVO.perigo }}>{failed}</p>}

      {tab === "shop" && (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            <select
              value={species}
              onChange={(e) => setSpecies(e.target.value)}
              aria-label={t("mktFilterSpecies", "Espécie")}
              className="px-2 py-1.5 text-[13px]"
              style={{ background: ICE.deep, color: ICE.frost, border: `1px solid ${ICE.line}` }}
            >
              <option value="">{t("mktAllSpecies", "Todas as espécies")}</option>
              {seen.map((s) => (
                <option key={s} value={s}>{speciesName(s, t)}</option>
              ))}
            </select>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as "price" | "new")}
              aria-label={t("mktSort", "Ordem")}
              className="px-2 py-1.5 text-[13px]"
              style={{ background: ICE.deep, color: ICE.frost, border: `1px solid ${ICE.line}` }}
            >
              <option value="price">{t("mktSortPrice", "Menor preço")}</option>
              <option value="new">{t("mktSortNew", "Mais novos")}</option>
            </select>
          </div>
          {!listings && !failed && <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin" style={{ color: EVO.mudo }} />}
          {listings && listings.length === 0 && (
            <p className="my-8 text-center text-[14px]" style={{ color: EVO.mudo }}>{t("mktEmpty", "Ninguém está vendendo agora. Volte mais tarde.")}</p>
          )}
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(listings ?? []).map((l) => (
              <button key={l.id} type="button" onClick={() => setOpen(l.id)} className="text-left">
                <Chamfer cut={12}>
                  <div className="flex gap-3 p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={portraitOf(l.species, l.sex)} alt="" className="h-24 w-16 shrink-0 object-cover" style={{ filter: "saturate(.45) hue-rotate(160deg) brightness(1.1)" }} />
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className={`${teko.className} truncate text-[20px] uppercase leading-none tracking-[0.06em]`} style={{ color: ICE.frost }}>
                          {speciesName(l.species, t)}
                        </span>
                        <CharRankTagOf rank={l.rank} t={t} size="sm" />
                      </div>
                      <div className="mt-1 text-[11.5px]" style={{ color: EVO.mudo }}>
                        {[l.sex === "f" ? t("chFemale", "fêmea") : t("chMale", "macho"), l.serialText, l.lineage && l.lineage > 1 ? t("mktLineage", "{n}ª geração").replace("{n}", String(l.lineage)) : null].filter(Boolean).join(" · ")}
                      </div>
                      <div className="text-[11.5px]" style={{ color: EVO.mudo }}>
                        {l.mine ? t("mktYours", "Seu anúncio") : t("mktSeller", "Vende: {s}").replace("{s}", l.seller || "—")}
                      </div>
                      <div className={`${teko.className} mt-1 text-[24px] leading-none`} style={{ color: MM.gold }}>{priceText(l.price)}</div>
                    </div>
                  </div>
                </Chamfer>
              </button>
            ))}
          </div>
        </>
      )}

      {tab === "sell" && (
        <>
          {!mine && !failed && <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin" style={{ color: EVO.mudo }} />}
          <div className="mt-3 grid grid-cols-1 gap-2">
            {(mine?.characters ?? []).map((c) => (
              <SellRow key={c.id} t={t} c={c} rules={rules} busy={busy} priceText={priceText} onSell={(p) => void sell(c, p)} />
            ))}
          </div>
        </>
      )}

      {tab === "mine" && (
        <>
          {!mine && !failed && <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin" style={{ color: EVO.mudo }} />}
          {mine && mine.listings.length === 0 && (
            <p className="my-8 text-center text-[14px]" style={{ color: EVO.mudo }}>{t("mktMineEmpty", "Você ainda não anunciou nem comprou ninguém.")}</p>
          )}
          <div className="mt-3 grid grid-cols-1 gap-2">
            {(mine?.listings ?? []).map((l) => (
              <Chamfer key={l.id} cut={10}>
                <div className="flex items-center gap-3 p-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={portraitOf(l.species, l.sex)} alt="" className="h-14 w-10 shrink-0 object-cover" />
                  <div className="min-w-0 flex-1 text-[12.5px]" style={{ color: EVO.branco }}>
                    <div className={`${teko.className} text-[18px] uppercase leading-none`} style={{ color: ICE.frost }}>
                      {speciesName(l.species, t)} <span className="text-[13px]" style={{ color: EVO.mudo }}>{l.serialText}</span> <CharRankTagOf rank={l.rank} t={t} size="sm" />
                    </div>
                    <div style={{ color: EVO.mudo }}>
                      {l.role === "buyer"
                        ? t("mktBought", "Comprado por {p}").replace("{p}", priceText(l.price))
                        : l.status === "open"
                          ? t("mktOpenFor", "Na vitrine por {p}").replace("{p}", priceText(l.price))
                          : l.status === "sold"
                            ? t("mktSoldFor", "Vendido por {p} · você recebeu {r}").replace("{p}", priceText(l.price)).replace("{r}", priceText(l.price - (l.fee ?? 0)))
                            : t("mktCanceledRow", "Cancelado")}
                    </div>
                  </div>
                  {l.status !== "canceled" && (
                    <EvoButton size="sm" variant="ghost" onClick={() => setOpen(l.id)}>{t("mktSee", "Ver")}</EvoButton>
                  )}
                  {l.role === "seller" && l.status === "open" && (
                    <EvoButton size="sm" variant="ghost" icon={<X className="h-4 w-4" />} disabled={busy} onClick={() => void cancel(l)}>
                      {t("mktCancel", "Cancelar")}
                    </EvoButton>
                  )}
                </div>
              </Chamfer>
            ))}
          </div>
        </>
      )}

      {open && (
        <ListingDetail
          t={t}
          id={open}
          priceText={priceText}
          onClose={() => setOpen(null)}
          onBought={(msg) => {
            setOpen(null)
            say(msg)
            if (tab === "shop") void loadShop()
            else void loadMine()
          }}
          onError={say}
        />
      )}

      {notice && (
        <div className="pointer-events-none fixed inset-x-0 top-6 z-[120] flex justify-center">
          <EvoToast>{notice}</EvoToast>
        </div>
      )}
    </div>
  )
}

/** Uma linha da aba Vender: o motivo de quem não pode, ou o preço e o que você recebe. */
function SellRow({ t, c, rules, busy, priceText, onSell }: { t: Tr; c: MarketMineCharacter; rules: MarketRules | null; busy: boolean; priceText: (n: number) => string; onSell: (price: number) => void }) {
  const [price, setPrice] = useState(c.minPrice)
  const max = rules?.priceMax ?? 20000
  const fee = rules ? Math.max(1, Math.floor((price * rules.feePct) / 100)) : 0
  const valid = Number.isInteger(price) && price >= c.minPrice && price <= max
  const why: Record<NonNullable<MarketMineCharacter["block"]>, string> = {
    notCapsule: c.status === "alive" ? t("mktWhyActive", "Está andando com você: só se vende quem está no freezer.") : t("mktWhyNotCapsule", "Só se vende quem está no freezer."),
    final: t("mktWhyFinal", "Já morreu: a Nívea guardou só para a mistura."),
    listed: t("mktWhyListed", "Já está na vitrine."),
    last: t("mktWhyLast", "É o seu último personagem: você não pode ficar sem ninguém."),
    openMax: t("mktWhyOpenMax", "Você já tem o máximo de anúncios abertos."),
  }
  return (
    <Chamfer cut={10}>
      <div className="flex flex-wrap items-center gap-3 p-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={portraitOf(c.species, c.sex)} alt="" className="h-16 w-11 shrink-0 object-cover" style={{ filter: c.status === "capsule" ? "saturate(.45) hue-rotate(160deg) brightness(1.1)" : undefined }} />
        <div className="min-w-[140px] flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className={`${teko.className} truncate text-[19px] uppercase leading-none`} style={{ color: ICE.frost }}>
              {c.petName || speciesName(c.species, t)}
            </span>
            <CharRankTagOf rank={c.rank} t={t} size="sm" />
          </div>
          <div className="text-[11.5px]" style={{ color: EVO.mudo }}>
            {[speciesName(c.species, t), c.serialText, c.stage === "adult" ? t("chAdult", "Adulto") : t("chYoung", "Jovem")].join(" · ")}
          </div>
          {c.block && <div className="mt-0.5 text-[12px]" style={{ color: c.block === "listed" ? ICE.glow : EVO.mudo }}>{why[c.block]}</div>}
        </div>
        {!c.block && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-[12px]" style={{ color: EVO.mudo }}>
              {t("mktPriceLabel", "Preço")}
              <input
                type="number"
                inputMode="numeric"
                min={c.minPrice}
                max={max}
                step={1}
                value={Number.isFinite(price) ? price : ""}
                onChange={(e) => setPrice(Math.round(Number(e.target.value)))}
                className="w-24 px-2 py-1 text-[14px]"
                style={{ background: ICE.deep, color: ICE.frost, border: `1px solid ${valid ? ICE.line : EVO.perigo}` }}
              />
            </label>
            <div className="text-[11.5px]" style={{ color: EVO.mudo }}>
              {valid
                ? t("mktYouGet", "Você recebe {r} (taxa {f})").replace("{r}", priceText(price - fee)).replace("{f}", String(fee))
                : t("mktRange", "De {a} a {b}").replace("{a}", priceText(c.minPrice)).replace("{b}", priceText(max))}
            </div>
            <EvoButton size="sm" icon={<Tag className="h-4 w-4" />} disabled={busy || !valid} onClick={() => onSell(price)}>
              {t("mktListBtn", "Anunciar")}
            </EvoButton>
          </div>
        )}
      </div>
    </Chamfer>
  )
}

/** A FICHA do anúncio: o personagem em 3D (congelado), comprar, a certidão pública e o histórico de donos. */
function ListingDetail({ t, id, priceText, onClose, onBought, onError }: { t: Tr; id: string; priceText: (n: number) => string; onClose: () => void; onBought: (msg: string) => void; onError: (msg: string) => void }) {
  const locale = useLocale()
  const [d, setD] = useState<MarketDetail | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const intent = useIntentKey()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const token = getToken()
    if (!token) return
    let alive = true
    void getMarketListing(token, id).then((r) => {
      if (!alive) return
      if (r.ok) setD(r.data)
      else setFailed(r.error)
    })
    return () => {
      alive = false
    }
  }, [id])

  const body = useMemo(() => (d ? (speciesBody(d.listing.species, d.listing.sex || "m", d.certificate?.stage || "young") as BodyId | null) : null), [d])
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !body) return
    const stage = new CharacterStage(canvas, reducedMotion(), FRAME)
    void stage.show({ body, holo: true, color: ICE.glow, accent: "#FFFFFF", look: "" }).catch(() => {})
    return () => stage.dispose()
  }, [body])

  const buy = async () => {
    const token = getToken()
    if (!token || !d || busy) return
    setBusy(true)
    const r = await postMarketBuy(token, d.listing.id, d.listing.version, intent.of(`buy:${d.listing.id}`))
    setBusy(false)
    if (!r.ok) {
      setConfirm(false)
      return onError(r.error)
    }
    intent.done()
    onBought(t("mktBoughtToast", "{s} agora é seu: já está no seu freezer.").replace("{s}", speciesName(d.listing.species, t)))
  }

  const date = (v: string | null) => (v ? new Date(v).toLocaleDateString(locale) : "")
  const l = d?.listing
  const short = l && d ? d.marks < l.price : false
  const reason = (r: string) => (r === "market" ? t("mktOwnerMarket", "comprou no Mercado") : t("mktOwnerOrigin", "primeiro dono"))

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-3" onClick={onClose}>
      <div
        className="relative max-h-[94dvh] w-full max-w-[860px] overflow-y-auto"
        style={{ background: `linear-gradient(180deg, ${ICE.panel}, ${ICE.deep})`, border: `1px solid ${ICE.line}`, borderRadius: MM.radius.card }}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" onClick={onClose} aria-label={t("mktBack", "Voltar à vitrine")} className="absolute left-2 top-2 z-10 flex items-center gap-1 p-2 text-[12px] font-bold uppercase" style={{ color: EVO.branco }}>
          <ArrowLeft className="h-4 w-4" />
          {t("mktBack", "Voltar à vitrine")}
        </button>
        {!d && !failed && <Loader2 className="mx-auto my-16 h-6 w-6 animate-spin" style={{ color: EVO.mudo }} />}
        {failed && <p className="my-16 text-center text-[14px]" style={{ color: EVO.perigo }}>{failed}</p>}
        {d && l && (
          <>
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] max-[640px]:grid-cols-1">
              <div className="relative h-[380px] overflow-hidden max-[640px]:h-[280px]" style={{ background: "radial-gradient(ellipse 60% 45% at 50% 78%, rgba(115,224,255,.22) 0%, rgba(0,0,0,0) 70%)" }}>
                <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" aria-label={speciesName(l.species, t)} />
                <div className="pointer-events-none absolute bottom-2 left-2 flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: ICE.glow }}>
                  <Snowflake className="h-3.5 w-3.5" />
                  {t("mktFrozen", "Congelado")}
                </div>
              </div>
              <div className="p-4 pt-12 max-[640px]:pt-3">
                <div className={`${teko.className} text-[40px] uppercase leading-none`} style={{ color: ICE.frost }}>
                  {d.certificate?.name || speciesName(l.species, t)}
                </div>
                <div className="mt-1 text-[12.5px]" style={{ color: EVO.mudo }}>
                  {[speciesName(l.species, t), l.sex === "f" ? t("chFemale", "fêmea") : t("chMale", "macho"), l.serialText, d.certificate?.stage === "adult" ? t("chAdult", "Adulto") : t("chYoung", "Jovem")].filter(Boolean).join(" · ")}
                </div>
                <div className="mt-1 text-[12.5px]" style={{ color: EVO.mudo }}>
                  {l.mine ? t("mktYours", "Seu anúncio") : t("mktSeller", "Vende: {s}").replace("{s}", l.seller || "—")}
                </div>
                <div className={`${teko.className} mt-3 text-[34px] leading-none`} style={{ color: MM.gold }}>{priceText(l.price)}</div>
                <div className="text-[12px]" style={{ color: short ? EVO.perigo : EVO.mudo }}>
                  {t("mktBalance", "Seu saldo:")} {priceText(d.marks)}
                </div>
                {l.status === "open" && !l.mine && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {!confirm ? (
                      <EvoButton icon={<ShoppingBag className="h-4 w-4" />} disabled={short} onClick={() => setConfirm(true)}>
                        {t("mktBuy", "Comprar por {p}").replace("{p}", priceText(l.price))}
                      </EvoButton>
                    ) : (
                      <>
                        <EvoButton loading={busy} disabled={busy} onClick={() => void buy()}>{t("mktConfirm", "Confirmar compra")}</EvoButton>
                        <EvoButton variant="ghost" disabled={busy} onClick={() => setConfirm(false)}>{t("mktNo", "Agora não")}</EvoButton>
                      </>
                    )}
                  </div>
                )}
                {short && l.status === "open" && !l.mine && <p className="mt-2 text-[12px]" style={{ color: EVO.mudo }}>{t("mktShort", "Faltam Marcos: vença lutas e Domínios para ganhar mais.")}</p>}
                <p className="mt-3 text-[11.5px]" style={{ color: EVO.mudo }}>
                  {t("mktKeepNote", "Ele chega congelado no seu freezer, com a mesma certidão, idade e atributos. Equipamentos e runas ficam com quem vendeu.")}
                </p>
                <div className="mt-4 text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: ICE.glow }}>{t("mktOwners", "Donos")}</div>
                <ul className="mt-1 text-[12.5px]" style={{ color: EVO.branco }}>
                  {d.owners.map((o, i) => (
                    <li key={i}>
                      {o.nickname || "—"} <span style={{ color: EVO.mudo }}>· {reason(o.reason)} · {date(o.since)}{o.until ? ` → ${date(o.until)}` : ""}</span>
                    </li>
                  ))}
                </ul>
                {d.sales.length > 0 && (
                  <>
                    <div className="mt-3 text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: ICE.glow }}>{t("mktSales", "Vendas")}</div>
                    <ul className="mt-1 text-[12.5px]" style={{ color: EVO.branco }}>
                      {d.sales.map((s, i) => (
                        <li key={i}>{priceText(s.price)} <span style={{ color: EVO.mudo }}>· {date(s.at)}</span></li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </div>
            <div className="p-3 pt-0">
              <CertificateDoc code={l.certCode} t={t} compact />
            </div>
          </>
        )}
      </div>
    </div>
  )
}
