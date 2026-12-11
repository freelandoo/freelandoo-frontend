"use client"

// Venda de personagens por R$ — o lado do comprador (Projeto A, fatia A8; V6 do plano do Meu Mundo).
//  • CharSaleShopView: vitrine dos anúncios de outras pessoas (cards com o personagem em 3D, como a aba do vendedor).
//    Tocar abre o pedestal no Coliseu com o preço, o apelido de quem vende, a certidão e "Comprar": a reserva é de
//    30 min e o Pix sai na hora (QR + copia e cola). A tela pergunta o pedido de tempos em tempos até o pagamento
//    cair (o webhook entrega o personagem) ou o prazo vencer.
//  • CharSaleOrdersView: minhas compras e vendas (privado): estado, garantia de 8 dias, comissão e líquido de quem
//    vende, e "contestar" para quem comprou (a contestação é a mesma de /recebimentos).
// Texto ao usuário não nomeia o gateway (D20).

import Link from "next/link"
import { useCallback, useEffect, useMemo, useState } from "react"
import { createPortal } from "react-dom"
import { Copy, Loader2, ShieldCheck, ShoppingBag } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { getPublicBackendUrl } from "@/lib/backend-public"
import {
  getCharSaleOpen,
  getCharSaleOrder,
  getCharSaleOrders,
  postCharSaleBuy,
  type CharSaleMyOrder,
  type CharSaleOffer,
  type CharSaleOrderLite,
  type CharSaleOrderStatus,
  type CharSalePublicChar,
  type CharSaleShop,
} from "../../data"
import { speciesName } from "../../characters/names"
import { CharRankTagOf } from "../kit/rank-seal"
import { CharAr, CharPedestal } from "./char-pedestal"
import { bodyOf, pad2, portraitOf, useSlotShowcase } from "./char-sale-tab"

type Tr = (key: string, fallback?: string) => string

const POLL_MS = 4000
const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) : "—")
const charLike = (c: CharSalePublicChar) => ({ species: c.species || "", sex: c.sex, stage: "young" })
const nameOf = (c: CharSalePublicChar, t: Tr) => c.petName || (c.species ? speciesName(c.species, t) : t("cshopUnknown", "Personagem"))

/** O erro do servidor, em texto (o servidor manda o código; o texto em pt vem junto como reserva). */
function buyErrorText(code: string | undefined, fallback: string, t: Tr): string {
  switch (code) {
    case "reserved": return t("cshopErrReserved", "Outra pessoa está pagando este personagem agora. Tente de novo em alguns minutos.")
    case "closed":
    case "gone": return t("cshopErrGone", "Esse personagem já foi vendido ou o anúncio saiu.")
    case "full": return t("cshopErrFull", "A sua cápsula está cheia.")
    case "price": return t("cshopErrPrice", "O preço deste anúncio está fora da faixa aceita para pagamento.")
    case "buyerAccount": return t("cshopErrBuyerAccount", "Para comprar, ative a sua conta de recebimentos (maior de 18 anos, com documentos aprovados).")
    case "sellerAccount": return t("cshopErrSellerAccount", "O vendedor ainda não pode receber por este anúncio.")
    case "rail": return t("cshopErrRail", "O pagamento por Pix não está disponível agora.")
    case "charge": return t("cshopErrCharge", "Não foi possível gerar o Pix. Tente de novo.")
    case "review": return t("cshopErrReview", "Este anúncio está em revisão pela equipe. Tente de novo mais tarde.")
    case "sameOwner": return t("cshopErrSameOwner", "Comprador e vendedor não podem ser a mesma pessoa.")
    case "sellerDaily": return t("cshopErrSellerDaily", "Este vendedor chegou ao limite de vendas de hoje. Tente amanhã.")
    case "buyerDaily": return t("cshopErrBuyerDaily", "Você chegou ao limite de compras de hoje. Tente amanhã.")
    case "own": return t("cshopErrOwn", "Você não pode comprar o seu próprio personagem.")
    default: return fallback
  }
}

function statusText(o: { status: CharSaleOrderStatus; role?: "buyer" | "seller" }, t: Tr): { text: string; color: string } {
  switch (o.status) {
    case "pending": return { text: t("cshopStPending", "Aguardando o Pix"), color: "#F8E7A8" }
    case "paid": return { text: o.role === "seller" ? t("cshopStSold", "Vendido") : t("cshopStPaid", "Pago: o personagem é seu"), color: "#6EE7B7" }
    case "expired": return { text: t("cshopStExpired", "Prazo do Pix vencido"), color: "rgba(255,255,255,0.5)" }
    case "canceled": return { text: t("cshopStCanceled", "Cancelado"), color: "rgba(255,255,255,0.5)" }
    case "refunded_late": return { text: t("cshopStRefundedLate", "Pago fora do prazo: devolvido"), color: "#FCA5A5" }
    case "refunded": return { text: t("cshopStRefunded", "Estornado: o personagem voltou a quem vendeu"), color: "#FCA5A5" }
    case "chargeback": return { text: t("cshopStChargeback", "Estornado depois da garantia: a equipe vai decidir"), color: "#FCA5A5" }
    case "chargeback_returned": return { text: t("cshopStChargebackReturned", "Decidido: o personagem voltou a quem vendeu"), color: "rgba(255,255,255,0.6)" }
    case "chargeback_kept": return { text: t("cshopStChargebackKept", "Decidido: o personagem ficou com quem comprou"), color: "rgba(255,255,255,0.6)" }
    default: return { text: o.status, color: "rgba(255,255,255,0.6)" }
  }
}

/** QR do Pix + copia e cola + quanto falta para vencer. */
export function PixBox({ payload, expiresAt, accent }: { payload: string; expiresAt: string | null; accent: string }) {
  const t = useTranslations("MeuMundo")
  const [qr, setQr] = useState<string | null>(null)
  const [left, setLeft] = useState<number | null>(null)
  useEffect(() => {
    let off = false
    import("qrcode")
      .then((Q) => Q.toDataURL(payload, { margin: 1, width: 220, errorCorrectionLevel: "M" }))
      .then((url) => { if (!off) setQr(url) })
      .catch(() => { if (!off) setQr(null) })
    return () => { off = true }
  }, [payload])
  useEffect(() => {
    if (!expiresAt) return
    const tick = () => setLeft(Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)))
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [expiresAt])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(payload)
      toast.success(t("cshopPixCopied", "Código Pix copiado"))
    } catch {
      toast.error(t("cshopPixCopyFail", "Não deu para copiar; selecione o código e copie"))
    }
  }
  return (
    <div className="space-y-2">
      <div className="flex justify-center bg-white p-2">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt={t("cshopPixQrAlt", "QR do Pix")} width={180} height={180} className="h-[180px] w-[180px]" />
        ) : (
          <div className="flex h-[180px] w-[180px] items-center justify-center text-black/50"><Loader2 className="h-5 w-5 animate-spin" /></div>
        )}
      </div>
      <div className="flex items-stretch gap-2">
        <input readOnly value={payload} aria-label={t("cshopPixCode", "Pix copia e cola")} onFocus={(e) => e.currentTarget.select()} className="fl-sharp min-w-0 flex-1 border border-white/15 bg-black/30 px-2 py-1 font-mono text-[11px] text-white/80" />
        <button type="button" onClick={() => void copy()} className="fl-sharp flex items-center gap-1 border px-2 text-xs font-bold text-black" style={{ background: accent, borderColor: "#0B0B0D", boxShadow: "2px 2px 0 #0B0B0D" }}>
          <Copy className="h-3.5 w-3.5" /> {t("cshopPixCopy", "Copiar")}
        </button>
      </div>
      {left != null ? (
        <div className="text-[11px] text-white/55">
          {left > 0
            ? t("cshopPixLeft", "Pague em até {m} min. O personagem fica reservado para você.").replace("{m}", `${Math.floor(left / 60)}:${pad2(left % 60)}`)
            : t("cshopPixLate", "O prazo venceu. Se você já pagou, o valor volta sozinho.")}
        </div>
      ) : null}
    </div>
  )
}

/** Comprar: reserva + Pix, e pergunta o pedido até cair o pagamento. */
function BuyPanel({ offer, shop, accent, onDone }: { offer: CharSaleOffer; shop: CharSaleShop; accent: string; onDone: () => void }) {
  const t = useTranslations("MeuMundo")
  const [order, setOrder] = useState<CharSaleOrderLite | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  // reserva minha ainda viva: retoma o Pix
  useEffect(() => {
    if (!offer.myOrder) return
    const token = getToken()
    if (!token) return
    void getCharSaleOrder(token, offer.myOrder).then((r) => { if (r.ok) setOrder(r.data.order) })
  }, [offer.myOrder])

  useEffect(() => {
    if (!order || order.status !== "pending") return
    const id = window.setInterval(async () => {
      const token = getToken()
      if (!token) return
      const r = await getCharSaleOrder(token, order.id)
      if (r.ok && r.data.order.status !== order.status) setOrder(r.data.order)
    }, POLL_MS)
    return () => window.clearInterval(id)
  }, [order])

  useEffect(() => {
    if (order?.status === "paid") toast.success(t("cshopPaidToast", "Pagamento confirmado: o personagem já está no seu freezer"))
  }, [order?.status, t])

  const buy = async () => {
    const token = getToken()
    if (!token) return
    setBusy(true)
    setErr(null)
    const r = await postCharSaleBuy(token, offer.id)
    setBusy(false)
    if (!r.ok) { setErr(buyErrorText(r.code, r.error, t)); return }
    setOrder(r.data.order)
  }

  if (order && order.status === "pending" && order.pix) {
    return (
      <div className="space-y-2">
        <div className="text-sm font-semibold text-white">{t("cshopPixTitle", "Pague {p} por Pix").replace("{p}", brl(order.priceCents))}</div>
        <PixBox payload={order.pix.payload} expiresAt={order.expiresAt} accent={accent} />
        <div className="flex items-center gap-1.5 text-[11px] text-white/55"><Loader2 className="h-3 w-3 animate-spin" /> {t("cshopWaiting", "Esperando o pagamento…")}</div>
      </div>
    )
  }
  if (order && order.status === "paid") {
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-sm font-semibold text-emerald-300"><ShieldCheck className="h-4 w-4" /> {t("cshopPaid", "É seu! Está no seu freezer.")}</div>
        <p className="text-[11px] text-white/55">{t("cshopWarrantyNote", "Durante 8 dias ele fica em garantia: não pode ser descongelado, misturado nem revendido. Se algo der errado, conteste em Compras e vendas.")}</p>
        <button type="button" onClick={onDone} className="text-xs font-semibold underline" style={{ color: accent }}>{t("cshopBackToShop", "Voltar à vitrine")}</button>
      </div>
    )
  }
  if (order && order.status !== "pending") {
    return <div className="text-sm text-white/70">{statusText({ status: order.status, role: "buyer" }, t).text}</div>
  }

  return (
    <div className="space-y-2">
      <div className="text-lg font-black" style={{ color: accent }}>{brl(offer.priceCents)}</div>
      <div className="text-xs text-white/55">
        {t("cshopSoldBy", "Vendido por {nick}").replace("{nick}", offer.seller || t("cshopAnon", "um jogador"))}
        {offer.character.certCode ? (
          <>
            {" · "}
            <Link href={`/meu-mundo/certificado/${offer.character.certCode}`} target="_blank" className="underline">{t("cshopCert", "Ver certidão")}</Link>
          </>
        ) : null}
      </div>
      {!shop.buyer.ready ? (
        <div className="fl-sharp border p-2 text-xs" style={{ borderColor: accent, color: "#F8E7A8", background: "rgba(242,183,5,0.06)" }}>
          {t("cshopNeedAccount", "Para comprar, ative a sua conta de recebimentos (maior de 18 anos, com documentos aprovados).")}{" "}
          <Link href="/recebimentos" className="font-bold underline">{t("cshopNeedAccountGo", "Ativar")}</Link>
        </div>
      ) : !offer.payable ? (
        <div className="text-xs text-white/55">{t("cshopNotPayable", "Este anúncio está fora da faixa de preço aceita para pagamento agora.")}</div>
      ) : offer.reserved ? (
        <div className="text-xs text-white/55">{t("cshopReserved", "Outra pessoa está pagando este personagem agora. Tente de novo em alguns minutos.")}</div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => void buy()}
          className="fl-sharp flex items-center gap-2 border px-4 py-2 text-sm font-black uppercase tracking-[0.06em] text-black disabled:opacity-50"
          style={{ background: accent, borderColor: "#0B0B0D", boxShadow: "3px 3px 0 #0B0B0D" }}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingBag className="h-4 w-4" />}
          {t("cshopBuy", "Comprar por {p}").replace("{p}", brl(offer.priceCents))}
        </button>
      )}
      {err ? <div className="text-xs text-red-300">{err}</div> : null}
      <p className="text-[11px] leading-snug text-white/45">{t("cshopHowItWorks", "O personagem fica reservado por 30 minutos enquanto você paga. O dinheiro fica em garantia por 8 dias antes de ir para quem vendeu.")}</p>
    </div>
  )
}

/** Card da vitrine (retrato; o personagem em 3D aparece por cima quando o motor carrega). */
function OfferCard({ c, i, top, line, lineColor, onOpen, t }: { c: CharSalePublicChar; i: number; top: string; line: string; lineColor: string; onOpen: () => void; t: Tr }) {
  const body = c.species ? bodyOf(charLike(c)) : null
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={t("cshelfOpen", "Ver {name} no pedestal").replace("{name}", nameOf(c, t))}
      className="mm-slot group/slot fl-sharp relative block w-full border text-left transition-transform hover:-translate-y-0.5"
      style={{ borderColor: "rgba(167,139,250,0.35)", background: "#0E0B1A", boxShadow: "4px 4px 0 rgba(0,0,0,0.7)" }}
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[radial-gradient(ellipse_at_50%_78%,rgba(124,58,237,0.32),transparent_66%)]">
        <span aria-hidden className="absolute left-2 top-1.5 z-[1] bg-[#0E0B1A] px-1 text-2xl font-black leading-none text-white/90 md:text-3xl">{pad2(i + 1)}</span>
        <span className="absolute right-2 top-2 z-[1] bg-[#F2B705] px-1.5 py-0.5 text-xs font-black text-black">{top}</span>
        <span aria-hidden className="absolute bottom-[26%] left-1/2 h-3 w-1/2 -translate-x-1/2 rounded-[50%] bg-black/50 blur-[3px]" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={portraitOf(charLike(c))} alt="" loading="lazy" className="absolute left-1/2 top-[38%] h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full object-cover transition-opacity duration-500 group-[.is-3d]/slot:opacity-0" />
        {body ? <canvas data-mm-body={body} aria-hidden className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-500 group-[.is-3d]/slot:opacity-100" /> : null}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0E0B1A] via-[#0E0B1A]/90 to-transparent px-2.5 pb-2.5 pt-8">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-bold text-white">{nameOf(c, t)}</span>
            <CharRankTagOf rank={c.rank} t={t} size="sm" />
          </div>
          <div className="text-[10px] uppercase tracking-[0.12em] text-white/45">{c.serialText}</div>
          <div className="mt-1 line-clamp-2 text-[11px] font-semibold leading-snug" style={{ color: lineColor }}>{line}</div>
        </div>
      </div>
    </button>
  )
}

function useLoad<T>(fetcher: (token: string) => Promise<{ ok: true; data: T } | { ok: false; status: number; error: string; code?: string }>) {
  const [data, setData] = useState<T | null>(null)
  const [state, setState] = useState<"loading" | "ready" | "off" | "error">("loading")
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(async () => {
    const token = getToken()
    if (!token) { setState("error"); return }
    const r = await fetcher(token)
    if (r.ok) { setData(r.data); setState("ready"); return }
    if (r.status === 503) { setState("off"); return }
    setError(r.error)
    setState("error")
  }, [fetcher])
  useEffect(() => { void load() }, [load])
  return { data, state, error, load }
}

function Frame({ state, error, t, children }: { state: string; error: string | null; t: Tr; children: React.ReactNode }) {
  if (state === "loading") return <div className="flex items-center gap-2 py-10 text-sm text-white/60"><Loader2 className="h-4 w-4 animate-spin" /> {t("cshopLoading", "Carregando…")}</div>
  if (state === "off") return <div className="fl-sharp border border-white/10 bg-white/[0.03] p-5 text-sm text-white/70">{t("csaleOff", "A venda de personagens está desligada por enquanto.")}</div>
  if (state === "error") return <div className="fl-sharp border border-red-500/30 bg-red-500/[0.06] p-5 text-sm text-red-200">{error || t("cshopError", "Não foi possível carregar.")}</div>
  return <>{children}</>
}

export function CharSaleShopView({ accent }: { accent: string }) {
  const t = useTranslations("MeuMundo")
  const { data, state, error, load } = useLoad(getCharSaleOpen)
  const [viewing, setViewing] = useState<string | null>(null)
  const [ar, setAr] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  useSlotShowcase(data?.listings.length ? data : null, !!viewing || !!ar)

  const cur = viewing && data ? data.listings.find((l) => l.id === viewing) ?? null : null
  const curBody = cur?.character.species ? bodyOf(charLike(cur.character)) : null
  const arOffer = ar && data ? data.listings.find((l) => l.id === ar) ?? null : null
  const arBody = arOffer?.character.species ? bodyOf(charLike(arOffer.character)) : null

  return (
    <Frame state={state} error={error} t={t}>
      {data ? (
        <section className="space-y-4">
          <header className="space-y-1">
            <h2 className="text-lg font-semibold text-white">{t("cshopTitle", "Personagens à venda")}</h2>
            <p className="text-sm text-white/60">{t("cshopIntro", "Personagens que outros jogadores congelaram para vender. Pague por Pix; o dinheiro fica em garantia por 8 dias.")}</p>
          </header>
          {data.listings.length === 0 ? (
            <div className="fl-sharp border border-white/10 bg-white/[0.03] p-5 text-sm text-white/60">{t("cshopEmpty", "Nenhum personagem à venda agora.")}</div>
          ) : (
            <ol className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
              {data.listings.map((l, i) => (
                <li key={l.id}>
                  <OfferCard
                    c={l.character}
                    i={i}
                    t={t}
                    top={brl(l.priceCents)}
                    line={l.myOrder ? t("cshopMine", "Reservado para você: falta pagar") : l.reserved ? t("cshopReservedShort", "Alguém está pagando agora") : t("cshopSoldBy", "Vendido por {nick}").replace("{nick}", l.seller || t("cshopAnon", "um jogador"))}
                    lineColor={l.myOrder ? "#F8E7A8" : l.reserved ? "rgba(255,255,255,0.5)" : "#C4B5FD"}
                    onOpen={() => setViewing(l.id)}
                  />
                </li>
              ))}
            </ol>
          )}
        </section>
      ) : null}
      {mounted && data && cur && curBody
        ? createPortal(
            <CharPedestal
              body={curBody}
              accent="#7C3AED"
              t={t}
              onClose={() => { setViewing(null); void load() }}
              onAr={() => setAr(cur.id)}
              title={
                <>
                  <span className="truncate">{nameOf(cur.character, t)}</span>
                  <span className="text-xs font-normal text-white/50">{cur.character.serialText}</span>
                  <CharRankTagOf rank={cur.character.rank} t={t} size="sm" />
                </>
              }
              sub={cur.character.species ? speciesName(cur.character.species, t) : ""}
            >
              <BuyPanel offer={cur} shop={data} accent={accent} onDone={() => { setViewing(null); void load() }} />
            </CharPedestal>,
            document.body,
          )
        : null}
      {mounted && arOffer && arBody
        ? createPortal(<CharAr body={arBody} name={nameOf(arOffer.character, t)} t={t} onClose={() => setAr(null)} />, document.body)
        : null}
    </Frame>
  )
}

/** Contestar uma compra em garantia (a mesma rota de /recebimentos). */
async function openDispute(idHold: number, reason: string): Promise<{ ok: boolean; error?: string }> {
  const token = getToken()
  if (!token) return { ok: false }
  try {
    const res = await fetch(`${getPublicBackendUrl()}/recebimentos/compras/${idHold}/contestar`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ reason }),
      cache: "no-store",
    })
    const data = await res.json().catch(() => null)
    return res.ok ? { ok: true } : { ok: false, error: data?.error || data?.message }
  } catch {
    return { ok: false }
  }
}

function OrderRow({ o, accent, onChange }: { o: CharSaleMyOrder; accent: string; onChange: () => void }) {
  const t = useTranslations("MeuMundo")
  const [pix, setPix] = useState(false)
  const [contest, setContest] = useState(false)
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const st = statusText(o, t)
  const send = async () => {
    if (!o.hold) return
    setBusy(true)
    const r = await openDispute(o.hold.id, reason.trim())
    setBusy(false)
    if (!r.ok) { toast.error(r.error || t("cshopDisputeFail", "Não foi possível abrir a contestação")); return }
    toast.success(t("cshopDisputeDone", "Contestação aberta: o dinheiro fica parado até a equipe decidir"))
    setContest(false)
    onChange()
  }
  return (
    <li className="fl-sharp border border-white/10 bg-white/[0.03] p-3">
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={portraitOf(charLike(o.character))} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em]" style={{ color: o.role === "buyer" ? "#93C5FD" : accent }}>
              {o.role === "buyer" ? t("cshopRoleBuy", "Compra") : t("cshopRoleSell", "Venda")}
            </span>
            <span className="truncate text-sm font-bold text-white">{nameOf(o.character, t)}</span>
            <span className="text-[10px] uppercase tracking-[0.12em] text-white/40">{o.character.serialText}</span>
          </div>
          <div className="text-xs text-white/55">
            {(o.role === "buyer" ? t("cshopFrom", "de {nick}") : t("cshopTo", "para {nick}")).replace("{nick}", o.counterpart || t("cshopAnon", "um jogador"))}
            {" · "}{day(o.paidAt || o.createdAt)}
          </div>
          <div className="mt-1 text-xs font-semibold" style={{ color: st.color }}>{st.text}</div>
          {o.hold && (o.status === "paid") ? (
            <div className="mt-0.5 text-[11px] text-white/55">
              {o.hold.status === "HELD"
                ? t("cshopHoldHeld", "Em garantia até {d}").replace("{d}", day(o.hold.releaseAt))
                : o.hold.status === "DISPUTED"
                  ? t("cshopHoldDisputed", "Contestada: a equipe vai decidir")
                  : o.hold.status === "RELEASED"
                    ? t("cshopHoldReleased", "Garantia encerrada")
                    : t("cshopHoldRefunded", "Devolvido a quem comprou")}
            </div>
          ) : null}
        </div>
        <div className="shrink-0 text-right">
          <div className="text-sm font-black text-white">{brl(o.priceCents)}</div>
          {o.role === "seller" && o.netCents != null ? (
            <div className="text-[11px] text-white/55">
              {t("cshopNet", "você recebe {n}").replace("{n}", brl(o.netCents))}
              {o.feeCents ? <div>{t("cshopFee", "comissão {f}").replace("{f}", brl(o.feeCents))}</div> : null}
            </div>
          ) : null}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-xs">
        {o.pix ? <button type="button" onClick={() => setPix((v) => !v)} className="font-semibold underline" style={{ color: accent }}>{pix ? t("cshopHidePix", "Esconder o Pix") : t("cshopShowPix", "Ver o Pix")}</button> : null}
        {o.hold?.canDispute && !contest ? <button type="button" onClick={() => setContest(true)} className="font-semibold text-white/70 underline">{t("cshopDispute", "Contestar")}</button> : null}
        {o.character.certCode ? <Link href={`/meu-mundo/certificado/${o.character.certCode}`} target="_blank" className="font-semibold text-white/60 underline">{t("cshopCert", "Ver certidão")}</Link> : null}
      </div>
      {pix && o.pix ? <div className="mt-2 max-w-xs"><PixBox payload={o.pix.payload} expiresAt={o.expiresAt} accent={accent} /></div> : null}
      {contest ? (
        <div className="mt-2 space-y-2">
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder={t("cshopDisputePh", "Conte o que aconteceu")}
            aria-label={t("cshopDisputePh", "Conte o que aconteceu")}
            className="fl-sharp w-full border border-white/15 bg-black/30 p-2 text-sm text-white outline-none focus:border-white/40"
          />
          <div className="flex gap-2">
            <button type="button" disabled={busy || reason.trim().length < 10} onClick={() => void send()} className="fl-sharp border px-3 py-1 text-xs font-bold text-black disabled:opacity-40" style={{ background: accent, borderColor: "#0B0B0D", boxShadow: "2px 2px 0 #0B0B0D" }}>
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : t("cshopDisputeSend", "Enviar contestação")}
            </button>
            <button type="button" onClick={() => setContest(false)} className="text-xs text-white/60 underline">{t("cshopCancel", "Cancelar")}</button>
          </div>
        </div>
      ) : null}
    </li>
  )
}

export function CharSaleOrdersView({ accent }: { accent: string }) {
  const t = useTranslations("MeuMundo")
  const { data, state, error, load } = useLoad(getCharSaleOrders)
  const pending = useMemo(() => !!data?.orders.some((o) => o.status === "pending"), [data])
  // Pix em aberto: confere de tempos em tempos (o pagamento cai pelo webhook)
  useEffect(() => {
    if (!pending) return
    const id = window.setInterval(() => void load(), POLL_MS * 2)
    return () => window.clearInterval(id)
  }, [pending, load])
  return (
    <Frame state={state} error={error} t={t}>
      {data ? (
        <section className="space-y-3">
          <header className="space-y-1">
            <h2 className="text-lg font-semibold text-white">{t("cshopOrdersTitle", "Compras e vendas")}</h2>
            <p className="text-sm text-white/60">{t("cshopOrdersIntro", "Só você vê esta lista. O valor de cada venda fica em garantia por 8 dias antes de ser liberado.")}</p>
          </header>
          {data.orders.length === 0 ? (
            <div className="fl-sharp border border-white/10 bg-white/[0.03] p-5 text-sm text-white/60">{t("cshopOrdersEmpty", "Nenhuma compra ou venda ainda.")}</div>
          ) : (
            <ul className="space-y-2">{data.orders.map((o) => <OrderRow key={o.id} o={o} accent={accent} onChange={() => void load()} />)}</ul>
          )}
          <div className="text-xs text-white/50">
            {t("cshopPayoutsHint", "O dinheiro das suas vendas aparece em")}{" "}
            <Link href="/recebimentos" className="font-semibold underline">{t("cshopPayoutsLink", "Recebimentos")}</Link>
          </div>
        </section>
      ) : null}
    </Frame>
  )
}
