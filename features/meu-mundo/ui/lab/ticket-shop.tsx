"use client"

// features/meu-mundo/ui/lab/ticket-shop.tsx — 03/12/2026: a VITRINE DO DOUTOR (Laboratório de Criogenia).
//
// Pedido do Alex: "faísca de éter na loja para comprar, o doutor do lado da Nívea vende, bem caro, 10 tiros bem
// caros… a loja também terá banners, mas para comprar, e na fonte para atirar". Aqui se COMPRA o Ticket de Faísca
// (Gold); o giro é na Fonte do Éter do bairro. Os banners mostram o que pode sair (a mesma ficha da Fonte).
// O servidor decide tudo (POST /gacha/tickets): a chave nasce antes de enviar e fica no aparelho até a resposta —
// caiu a rede, "Tentar de novo" reenvia a MESMA chave (nunca cobra duas vezes).

import { useCallback, useEffect, useState, type ReactNode } from "react"
import { Gem, Loader2, Plus, Shield, Sparkles, Sword, Ticket, Users } from "lucide-react"
import { getToken } from "@/lib/auth"
import { getGacha, getGear, getWallets, postGachaTickets, type GachaBanner, type GachaRules, type GachaShopPack, type GearBag } from "../../data"
import { PORTRAIT } from "../portraits"
import { itemArt } from "../../engine/item-art"
import { AetherModal } from "../kit/aether-modal"
import { AE, RANK, type Rank } from "../kit/aether-tokens"
import { RankSeal } from "../kit/rank-seal"
import { teko } from "../status/evo-skin"
import PolensSheet from "../polens/polens-sheet"
import { CharacterShowcase, ShowcaseStrip, adultBodyOf } from "../gacha/character-showcase"

type Tr = (key: string, fallback: string) => string

const PENDING_KEY = "freelandoo:mm-ticket-pending"
type Pending = { key: string; pack: string }
const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`)
const readPending = (): Pending | null => {
  try {
    const raw = localStorage.getItem(PENDING_KEY)
    return raw ? (JSON.parse(raw) as Pending) : null
  } catch {
    return null
  }
}
const writePending = (p: Pending | null) => {
  try {
    if (p) localStorage.setItem(PENDING_KEY, JSON.stringify(p))
    else localStorage.removeItem(PENDING_KEY)
  } catch {
    /* modo privado: a compra segue, só não se recupera depois de recarregar */
  }
}

const BANNER_ICON = { weapons: Sword, protections: Shield, characters: Users, runes: Gem } as const
const BANNER_NAME: Record<GachaBanner, [string, string]> = {
  characters: ["gaCharactersTab", "Personagens"],
  weapons: ["gaWeaponsTab", "Armas"],
  runes: ["gaRunesTab", "Runas"],
  protections: ["gaProtectionsTab", "Proteções"],
}
/** A arte de capa de cada banner (o que o Topo entrega). */
const BANNER_ART: Record<Exclude<GachaBanner, "characters">, string | null> = {
  weapons: itemArt("frag_classe_divine"),
  protections: itemArt("frag_classe_legendary"),
  runes: null,
}

export default function TicketShop({ t, onClose }: { t: Tr; onClose: () => void }) {
  const [rules, setRules] = useState<GachaRules | null>(null)
  const [tickets, setTickets] = useState(0)
  const [spark, setSpark] = useState(0)
  const [gold, setGold] = useState<number | null>(null)
  const [bag, setBag] = useState<GearBag | null>(null)
  const [needs, setNeeds] = useState<Map<string, number | null>>(new Map())
  const [failed, setFailed] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<GachaShopPack | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [retry, setRetry] = useState<Pending | null>(null)
  const [done, setDone] = useState<number | null>(null)
  const [buyGold, setBuyGold] = useState(false)
  const [banner, setBanner] = useState<GachaBanner>("characters")
  const [who, setWho] = useState<string | null>(null)

  const load = useCallback(async () => {
    const token = getToken()
    if (!token) return
    const [g, w, gear] = await Promise.all([getGacha(token), getWallets(token), getGear(token)])
    if (!g.ok) return setFailed(g.error)
    setRules(g.data.rules)
    setTickets(g.data.tickets ?? 0)
    setSpark(g.data.spark)
    setGold(w.ok ? w.data.wallet.polens : null)
    if (gear.ok) {
      setBag(gear.data.bag)
      setNeeds(new Map(gear.data.gear.items.map((i) => [i.id, i.fragment?.need ?? null])))
    }
    setWho((cur) => cur ?? g.data.rules.banners.find((b) => b.id === "characters")?.targets?.[0]?.id ?? null)
  }, [])

  useEffect(() => {
    void load()
    // uma compra que ficou sem resposta: deixa reenviar com a MESMA chave (o recibo devolve, não cobra de novo)
    const p = readPending()
    if (p) setRetry(p)
  }, [load])

  const send = useCallback(
    async (p: Pending) => {
      const token = getToken()
      if (!token || busy) return
      setBusy(true)
      setMsg(null)
      writePending(p)
      const r = await postGachaTickets(token, p.pack, p.key)
      setBusy(false)
      setConfirm(null)
      if (r.ok) {
        writePending(null)
        setRetry(null)
        setTickets(r.data.tickets)
        setSpark(r.data.spark)
        if (r.data.gold != null) setGold(r.data.gold)
        setDone(r.data.receipt.result.tickets)
        return
      }
      if (r.status === 0 || r.status >= 500) {
        setRetry(p)
        setMsg(t("tsNetwork", "A resposta não chegou. Toque em “Tentar de novo”: a mesma compra nunca é cobrada duas vezes."))
        return
      }
      writePending(null)
      setRetry(null)
      setMsg(r.error)
    },
    [busy, t],
  )

  const shop = rules?.shop ?? []
  const ticketArt = itemArt(rules?.ticket ?? "ticket_faisca")
  const charBanner = rules?.banners.find((b) => b.id === "characters")
  const sel = charBanner?.targets?.find((c) => c.id === who) ?? null
  const fragOf = (frag: string) => ({ have: bag?.owned?.[frag]?.qty ?? 0, need: needs.get(frag) ?? null })
  const fmt = (n: number) => n.toLocaleString()

  return (
    <>
      <AetherModal title={t("tsTitle", "Doutor · Tickets de Faísca")} eyebrow={t("tsEyebrow", "Laboratório de Criogenia")} onClose={onClose} width={760} z={84}>
        {/* o Doutor e os saldos */}
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={PORTRAIT.npc_criogenista} alt="" className="h-16 w-16 shrink-0 object-cover" style={{ boxShadow: `inset 0 0 0 1px ${AE.brassLine}, ${AE.hardSm}` }} />
          <p className="text-[13px] italic leading-snug" style={{ color: "#C9CED6" }}>
            {t("tsLine", "“Cada Ticket vale um giro na Fonte do Éter do seu bairro. Aqui eu só vendo — quem convoca é a água.”")}
          </p>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          <Balance label={t("tsGold", "Gold")} value={gold == null ? "—" : fmt(gold)} onAdd={() => setBuyGold(true)} t={t} />
          <Balance label={t("tsTickets", "Tickets")} value={fmt(tickets)} icon={<Ticket className="h-4 w-4" />} t={t} />
          <Balance label={t("tsSparks", "Faíscas")} value={fmt(spark)} icon={<Sparkles className="h-4 w-4" />} t={t} />
        </div>

        {failed && <p className="mt-4 text-center text-[14px]" style={{ color: "#FF6B78" }}>{failed}</p>}
        {!rules && !failed && <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin" style={{ color: AE.goldSoft }} />}

        {/* os pacotes */}
        {rules && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {shop.map((p) => {
              const big = p.tickets >= 10
              const short = gold != null && gold < p.gold
              return (
                <div key={p.id} className="relative flex flex-col overflow-hidden p-2" style={{ background: big ? "linear-gradient(160deg,#2b2208,#14171C 60%)" : AE.steel, boxShadow: `inset 0 0 0 ${big ? 2 : 1}px ${big ? AE.gold : AE.brassLine}, ${AE.hard}` }}>
                  <div className="relative mx-auto aspect-[2/3] w-[46%] min-w-[72px]">
                    {ticketArt && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={ticketArt} alt="" className="absolute inset-0 h-full w-full object-cover" style={big ? { transform: "rotate(-6deg) translateX(-8%)", boxShadow: "6px 6px 0 #000" } : { boxShadow: AE.hardSm }} />
                    )}
                    {big && ticketArt && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={ticketArt} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ transform: "rotate(7deg) translateX(10%)", boxShadow: "6px 6px 0 #000" }} />
                    )}
                  </div>
                  <div className={`${teko.className} mt-2 text-center text-[24px] uppercase leading-none`} style={{ color: AE.gold }}>
                    {t("tsPackN", "{n}× Ticket").replace("{n}", String(p.tickets))}
                  </div>
                  <div className="text-center text-[11px]" style={{ color: AE.muted }}>
                    {t("tsPerPull", "{n} giro(s) na Fonte").replace("{n}", String(p.tickets))}
                  </div>
                  <button
                    type="button"
                    disabled={busy || !!retry}
                    onClick={() => (short ? setBuyGold(true) : setConfirm(p))}
                    className={`${teko.className} mt-2 flex items-center justify-center gap-1 px-3 py-1.5 text-[20px] uppercase disabled:opacity-40`}
                    style={{ background: short ? AE.brassPlate : AE.goldPlate, color: short ? AE.goldSoft : AE.ink, boxShadow: "3px 3px 0 #000" }}
                  >
                    <span aria-hidden className="h-2.5 w-2.5 rotate-45" style={{ background: short ? AE.goldSoft : AE.ink }} />
                    {t("tsPrice", "{g} Gold").replace("{g}", fmt(p.gold))}
                  </button>
                  {short && <span className="mt-1 text-center text-[10px]" style={{ color: AE.coral }}>{t("tsShort", "Falta Gold — toque para comprar")}</span>}
                </div>
              )
            })}
          </div>
        )}

        {confirm && (
          <div className="mt-2 flex flex-wrap items-center gap-2 p-2" style={{ background: AE.steel, boxShadow: `inset 0 0 0 1px ${AE.gold}` }}>
            <span className="text-[13px]" style={{ color: AE.goldSoft }}>
              {t("tsConfirm", "Pagar {g} Gold por {n} Ticket(s) de Faísca?").replace("{g}", fmt(confirm.gold)).replace("{n}", String(confirm.tickets))}
            </span>
            <button type="button" onClick={() => setConfirm(null)} className={`${teko.className} px-3 py-1 text-[17px] uppercase`} style={{ background: AE.iron, color: AE.goldSoft, boxShadow: `inset 0 0 0 1px ${AE.brassLine}` }}>
              {t("gaCancel", "Cancelar")}
            </button>
            <button type="button" disabled={busy} onClick={() => send({ key: newKey(), pack: confirm.id })} className={`${teko.className} flex items-center gap-1 px-3 py-1 text-[17px] uppercase`} style={{ background: AE.goldPlate, color: AE.ink, boxShadow: "3px 3px 0 #000" }}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("tsBuy", "Comprar")}
            </button>
          </div>
        )}
        {done != null && (
          <p className="mt-2 p-2 text-[13px]" style={{ background: "#14261b", color: AE.good, boxShadow: `inset 0 0 0 1px ${AE.good}55` }} role="status">
            {t("tsDone", "+{n} Ticket(s) de Faísca na mochila. Vá à Fonte do Éter, na pracinha do seu bairro, para convocar.").replace("{n}", String(done))}
          </p>
        )}
        {msg && (
          <p className="mt-2 p-2 text-[13px]" style={{ background: AE.steel, color: AE.goldSoft, boxShadow: `inset 0 0 0 1px ${AE.brassLine}` }} role="status">
            {msg}
          </p>
        )}
        {retry && (
          <button type="button" disabled={busy} onClick={() => send(retry)} className={`${teko.className} mt-2 px-3 py-1.5 text-[17px] uppercase`} style={{ background: AE.brassPlate, color: AE.gold, boxShadow: "3px 3px 0 #000" }}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : t("gaRetry", "Tentar de novo")}
          </button>
        )}

        {/* os banners: o que pode sair (a convocação é na Fonte) */}
        {rules && (
          <div className="mt-4">
            <div className="flex items-end justify-between gap-2">
              <h3 className={`${teko.className} text-[24px] uppercase leading-none tracking-[0.06em]`} style={{ color: AE.gold }}>{t("tsBanners", "Banners da Fonte")}</h3>
              <span className="text-[11px]" style={{ color: AE.dim }}>{t("tsBannersHint", "O que pode sair · convoque na Fonte do Éter")}</span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5" role="tablist">
              {(["characters", "weapons", "protections"] as GachaBanner[]).map((id) => {
                const Icon = BANNER_ICON[id]
                const on = banner === id
                const art = id === "characters" ? (sel ? PORTRAIT[adultBodyOf(sel.id)] : null) : BANNER_ART[id]
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => setBanner(id)}
                    className="relative h-20 overflow-hidden text-left"
                    style={{ background: AE.well, boxShadow: `inset 0 0 0 ${on ? 2 : 1}px ${on ? AE.gold : AE.brassLine}` }}
                  >
                    {art && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={art} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" style={{ opacity: on ? 0.85 : 0.45, objectPosition: "50% 25%" }} />
                    )}
                    <span className="absolute inset-0" style={{ background: "linear-gradient(90deg, rgba(6,7,10,.9), rgba(6,7,10,.1))" }} aria-hidden />
                    <span className={`${teko.className} absolute bottom-1 left-1.5 right-1 flex items-center gap-1 truncate text-[14px] uppercase sm:left-2 sm:text-[18px]`} style={{ color: on ? AE.gold : AE.goldSoft }}>
                      <Icon className="hidden h-4 w-4 shrink-0 sm:block" /> {t(BANNER_NAME[id][0], BANNER_NAME[id][1])}
                    </span>
                  </button>
                )
              })}
            </div>

            {banner === "characters" && charBanner && (
              <div className="mt-2">
                <ShowcaseStrip t={t} targets={charBanner.targets ?? []} current={who} onPick={setWho} have={fragOf} />
                {sel && (
                  <div className="mt-2">
                    <CharacterShowcase t={t} rules={rules} target={sel} have={fragOf(sel.frag)} />
                  </div>
                )}
              </div>
            )}
            {banner !== "characters" && (
              <div className="mt-2 p-2 text-[12px]" style={{ background: AE.well, boxShadow: `inset 0 0 0 1px ${AE.brassLine}` }}>
                <p style={{ color: "#C9CED6" }}>
                  {banner === "weapons"
                    ? t("gaWeaponsText", "Fragmentos de classe (E a Divina). Junte os da classe e monte na Forja a arma que quiser daquela classe.")
                    : t("gaProtectionsText", "Fragmentos das peças de proteção. Marque uma peça-alvo: quando sair a classe dela, o fragmento é dela.")}
                </p>
                <div className="mt-2 grid grid-cols-5 gap-1">
                  {(rules.banners.find((b) => b.id === banner)?.rates ?? []).map((r) => (
                    <div key={r.rank} className="flex flex-col items-center p-1" style={{ background: AE.steel, boxShadow: `inset 0 0 0 1px ${RANK[(r.rank as Rank) || "E"].color}55` }}>
                      {r.rank && <RankSeal rank={r.rank as Rank} t={t} size="sm" />}
                      <span className="mt-0.5 tabular-nums" style={{ color: AE.text }}>{r.base.toLocaleString(undefined, { maximumFractionDigits: 2 })}%</span>
                      <span className="text-[10px]" style={{ color: AE.dim }}>×{r.qty}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </AetherModal>
      {buyGold && (
        <PolensSheet
          onClose={() => {
            setBuyGold(false)
            void load()
          }}
        />
      )}
    </>
  )
}

function Balance({ label, value, icon, onAdd, t }: { label: string; value: string; icon?: ReactNode; onAdd?: () => void; t: Tr }) {
  return (
    <div className="flex items-center gap-1.5 p-1.5" style={{ background: AE.steel, boxShadow: `inset 0 0 0 1px ${AE.brassLine}` }}>
      <span className="flex h-7 w-7 shrink-0 items-center justify-center" style={{ background: AE.well, color: AE.gold }} aria-hidden>
        {icon ?? <span className="h-2.5 w-2.5 rotate-45" style={{ background: AE.gold }} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] uppercase tracking-[0.1em]" style={{ color: AE.dim }}>{label}</span>
        <span className={`${teko.className} block text-[20px] leading-none tabular-nums`} style={{ color: AE.text }}>{value}</span>
      </span>
      {onAdd && (
        <button type="button" onClick={onAdd} aria-label={t("tsAddGold", "Comprar Gold")} className="flex h-7 w-7 items-center justify-center" style={{ background: AE.goldPlate, color: AE.ink, boxShadow: AE.hardSm }}>
          <Plus className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}
