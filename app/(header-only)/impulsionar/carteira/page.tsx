"use client"

// /impulsionar/carteira — carteira de anúncios em R$ (Projeto B, B5). Saldo,
// recarga por Pix (mínimo vem da API), quanto cada campanha da carteira já
// gastou, pausar / retomar / começar / cancelar e devolver o saldo não gasto.
// O impulso pago campanha a campanha (checkout) continua em /impulsionar.

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { Loader2, Pause, Play, Plus, Rocket, Undo2, Wallet, X } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { adsApi, type AdCampaign, type WalletCampaign, type WalletCampaignState, type WalletRefundResult, type WalletSummary } from "@/lib/ads-api"
import { AdsShell, CountUp, DeliveryBar, useMoney, useTierLabel } from "@/components/ads/ads-ui"

type Action = "activate" | "pause" | "resume" | "cancel"

const TOPUP_PRESETS = [1000, 2500, 5000, 10000]

const STATE_CLASS: Record<WalletCampaignState, string> = {
  DRAFT: "fa-sticker fa-sticker-dark",
  ACTIVE: "fa-sticker fa-sticker-y",
  PAUSED: "fa-sticker",
  COMPLETED: "fa-sticker fa-sticker-dark",
  CANCELED: "fa-sticker fa-sticker-dark",
}

export default function AdsWalletPage() {
  const t = useTranslations("AdsWallet")
  const { brl, num } = useMoney()
  const tierLabel = useTierLabel()
  const [data, setData] = useState<WalletSummary | null>(null)
  const [posts, setPosts] = useState<Record<string, AdCampaign["post"]>>({})
  const [logged, setLogged] = useState(true)
  const [loadErr, setLoadErr] = useState(false)
  const [amount, setAmount] = useState("10")
  const [topping, setTopping] = useState(false)
  const [refunding, setRefunding] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [banner, setBanner] = useState<"paid" | "canceled" | null>(null)

  const load = useCallback(async () => {
    try {
      const [w, list] = await Promise.all([
        adsApi<WalletSummary>("/carteira"),
        adsApi<{ campaigns: AdCampaign[] }>("").catch(() => ({ campaigns: [] as AdCampaign[] })),
      ])
      setData(w)
      setPosts(Object.fromEntries(list.campaigns.map((c) => [c.id_campaign, c.post])))
      setLoadErr(false)
    } catch {
      setLoadErr(true)
    }
  }, [])

  useEffect(() => {
    if (!getToken()) {
      setLogged(false)
      return
    }
    const q = new URLSearchParams(window.location.search)
    if (q.get("recarga")) setBanner("paid")
    else if (q.get("cancelado")) setBanner("canceled")
    void load()
  }, [load])

  const minCents = data?.min_topup_cents ?? 1000
  const maxCents = data?.max_topup_cents ?? 5000000
  const amountCents = Math.round(Number(amount.replace(/\./g, "").replace(",", ".")) * 100)
  const amountOk = Number.isSafeInteger(amountCents) && amountCents >= minCents && amountCents <= maxCents

  const topup = async () => {
    if (!amountOk || topping) return
    setTopping(true)
    try {
      const r = await adsApi<{ checkout_url: string }>("/carteira/recarga", { method: "POST", body: { amount_cents: amountCents } })
      window.location.href = r.checkout_url
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("genericError", "Não deu certo"))
      setTopping(false)
    }
  }

  const refund = async () => {
    if (!data || refunding || data.refundable_cents <= 0) return
    const msg = t("refundConfirm", "Devolver {valor} para a conta que pagou o Pix? Campanhas no ar param se o saldo zerar.").replace(
      "{valor}",
      brl(data.refundable_cents)
    )
    if (!window.confirm(msg)) return
    setRefunding(true)
    try {
      const r = await adsApi<WalletRefundResult>("/carteira/reembolso", { method: "POST", body: { amount_cents: data.refundable_cents } })
      if (r.refunded_cents > 0) toast.success(t("refundDone", "Devolução pedida: {valor}. Cai na conta do Pix em até alguns dias.").replace("{valor}", brl(r.refunded_cents)))
      if (r.failed_cents > 0) toast.error(t("refundFailed", "Parte não foi devolvida agora ({valor}) e voltou para o saldo.").replace("{valor}", brl(r.failed_cents)))
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("genericError", "Não deu certo"))
    } finally {
      setRefunding(false)
    }
  }

  const act = async (c: WalletCampaign, action: Action) => {
    if (busyId) return
    if (action === "cancel" && !window.confirm(t("cancelConfirm", "Cancelar a campanha? O saldo que ela não gastou continua na carteira."))) return
    setBusyId(c.id_campaign)
    try {
      await adsApi(`/${c.id_campaign}/${action}`, { method: "POST" })
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("genericError", "Não deu certo"))
    } finally {
      setBusyId(null)
    }
  }

  const stateLabel: Record<WalletCampaignState, string> = {
    DRAFT: t("stDraft", "Rascunho"),
    ACTIVE: t("stActive", "No ar"),
    PAUSED: t("stPaused", "Pausada"),
    COMPLETED: t("stCompleted", "Concluída"),
    CANCELED: t("stCanceled", "Cancelada"),
  }
  const txLabel: Record<string, string> = {
    TOPUP: t("txTopup", "Recarga Pix"),
    SPEND: t("txSpend", "Gasto em anúncio"),
    REFUND: t("txRefund", "Devolução"),
    REFUND_REVERT: t("txRefundRevert", "Devolução desfeita"),
    PROVIDER_REFUND: t("txProviderRefund", "Estorno do pagamento"),
  }
  const pendingTopups = data?.topups.filter((x) => x.status === "PENDING") || []

  return (
    <AdsShell back="/impulsionar">
      <section className="relative">
        <p className="fa-script text-2xl" style={{ color: "var(--fa-y)" }}>
          {t("heroScript", "saldo para anunciar")}
        </p>
        <h1 className="fa-display mt-1 text-6xl sm:text-8xl">{t("title", "Carteira")}</h1>
        <p className="mt-4 max-w-xl text-base" style={{ color: "var(--fa-muted)" }}>
          {t("lead", "Recarregue por Pix e as campanhas da carteira gastam só o que entregam. Pause quando quiser e peça de volta o que não foi gasto.")}
        </p>
      </section>

      {banner && (
        <div className="fa-card fa-card-y mt-6 flex items-start gap-3 p-4">
          <p className="flex-1 text-sm font-bold">
            {banner === "paid"
              ? t("bannerPaid", "Pix gerado. O saldo entra assim que o pagamento for confirmado.")
              : t("bannerCanceled", "Recarga cancelada. Nada foi cobrado.")}
          </p>
          <button type="button" aria-label={t("close", "Fechar")} onClick={() => setBanner(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {!logged ? (
        <p className="mt-10 font-bold" style={{ color: "var(--fa-y)" }}>
          {t("needLogin", "Entre na sua conta para ver a carteira de anúncios.")}
        </p>
      ) : loadErr && !data ? (
        <p className="mt-10 font-bold" style={{ color: "var(--fa-down)" }}>
          {t("loadError", "Não foi possível carregar a carteira.")}
        </p>
      ) : !data ? (
        <Loader2 className="mt-10 h-6 w-6 animate-spin" style={{ color: "var(--fa-muted)" }} />
      ) : (
        <>
          {/* placar */}
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <motion.div className="fa-card p-4" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
              <div className="fa-label flex items-center gap-2">
                <Wallet className="h-3.5 w-3.5" />
                {t("balance", "Saldo")}
              </div>
              <div className="fa-display mt-2 text-3xl sm:text-5xl" style={{ color: "var(--fa-y)" }}>
                <CountUp value={data.balance_cents} format={brl} />
              </div>
            </motion.div>
            <motion.div className="fa-card p-4" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
              <div className="fa-label">{t("spent", "Já gasto em anúncios")}</div>
              <div className="fa-display mt-2 text-3xl sm:text-5xl">
                <CountUp value={data.spent_cents} format={brl} />
              </div>
            </motion.div>
            <motion.div className="fa-card col-span-2 p-4 sm:col-span-1" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
              <div className="fa-label">{t("refundable", "Pode voltar para você")}</div>
              <div className="fa-display mt-2 text-3xl sm:text-5xl">
                <CountUp value={data.refundable_cents} format={brl} />
              </div>
              <button type="button" onClick={refund} disabled={refunding || data.refundable_cents <= 0} className="fa-btn fa-btn-ghost mt-4 w-full">
                {refunding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Undo2 className="h-4 w-4" />}
                {t("refundBtn", "Pedir reembolso")}
              </button>
            </motion.div>
          </div>
          {data.balance_cents > data.refundable_cents && (
            <p className="mt-2 text-xs" style={{ color: "var(--fa-faint)" }}>
              {t("refundWindow", "Só volta o que entrou por Pix nos últimos 170 dias; o resto fica para anunciar.")}
            </p>
          )}

          {/* recarga */}
          <section className="fa-card fa-cut mt-8 p-5">
            <h2 className="fa-label">{t("topupTitle", "Recarregar por Pix")}</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {TOPUP_PRESETS.filter((v) => v >= minCents && v <= maxCents).map((v) => (
                <button
                  key={v}
                  type="button"
                  className="fa-option px-4 py-2 text-sm font-black"
                  data-on={amountCents === v}
                  onClick={() => setAmount(String(v / 100))}
                >
                  {brl(v)}
                </button>
              ))}
            </div>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="flex-1">
                <span className="fa-label">{t("amountLabel", "Valor (R$)")}</span>
                <input
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))}
                  className="fa-mono mt-1 w-full border-2 bg-transparent px-3 py-3 text-lg font-black outline-none focus:border-[var(--fa-y)]"
                  style={{ borderColor: "var(--fa-line-strong)" }}
                  aria-label={t("amountLabel", "Valor (R$)")}
                />
              </label>
              <button type="button" onClick={topup} disabled={!amountOk || topping} className="fa-btn sm:w-64">
                {topping ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                {t("topupBtn", "Gerar Pix")}
              </button>
            </div>
            <p className="mt-2 text-xs" style={{ color: amountOk || !amount ? "var(--fa-faint)" : "var(--fa-down)" }}>
              {t("topupMin", "Mínimo de {valor}.").replace("{valor}", brl(minCents))}
            </p>
            {pendingTopups.length > 0 && (
              <p className="mt-2 text-xs" style={{ color: "var(--fa-muted)" }}>
                {t("pendingTopups", "Esperando pagamento: {n} recarga(s).").replace("{n}", String(pendingTopups.length))}
              </p>
            )}
          </section>

          {/* campanhas da carteira */}
          <div className="mt-12 flex items-center gap-3">
            <h2 className="fa-label">{t("campaigns", "Campanhas da carteira")}</h2>
            <Link href="/impulsionar/novo" className="fa-btn fa-btn-ghost ml-auto shrink-0 whitespace-nowrap px-3 py-2">
              <Plus className="h-4 w-4" />
              {t("newCampaign", "Nova campanha")}
            </Link>
          </div>
          {data.campaigns.length === 0 ? (
            <div className="fa-card fa-cut mt-3 p-8 text-center">
              <p className="fa-display text-3xl">{t("emptyTitle", "Nenhuma campanha na carteira")}</p>
              <p className="mt-2 text-sm" style={{ color: "var(--fa-muted)" }}>
                {t("emptyText", "Ao criar uma campanha, escolha usar o saldo da carteira no último passo.")}
              </p>
            </div>
          ) : (
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {data.campaigns.map((c) => {
                const post = posts[c.id_campaign]
                const busy = busyId === c.id_campaign
                return (
                  <li key={c.id_campaign} className="fa-card flex flex-col gap-3 p-3">
                    <div className="flex gap-3">
                      <Link href={`/impulsionar/${c.id_campaign}`} className="fa-hover relative h-24 w-20 shrink-0 overflow-hidden" style={{ background: "var(--fa-surface-3)" }}>
                        {post?.thumb && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={post.thumb} alt="" className="fa-photo h-full w-full object-cover" loading="lazy" />
                        )}
                        <span className="fa-photo-tint" />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={STATE_CLASS[c.state] || "fa-sticker"}>
                            {c.state === "ACTIVE" && <span className="fa-live-dot" style={{ background: "var(--fa-bg)" }} aria-hidden />}
                            {stateLabel[c.state] || c.state}
                          </span>
                          <span className="fa-label">{tierLabel(c.tier)}</span>
                        </div>
                        <div className="mt-2 truncate text-sm font-black">{post?.title || t("untitledPost", "Post sem título")}</div>
                        <div className="fa-mono mt-1 text-xs" style={{ color: "var(--fa-muted)" }}>
                          {t("spentOf", "Gastou {gasto} de {orcamento}")
                            .replace("{gasto}", brl(c.spent_cents))
                            .replace("{orcamento}", brl(c.budget_cents))}
                        </div>
                        <div className="fa-mono text-xs" style={{ color: "var(--fa-faint)" }}>
                          {num(c.impressions)} / {num(c.goal_impressions)} {t("views", "visualizações")}
                        </div>
                        <div className="mt-2">
                          <DeliveryBar value={c.spent_cents} goal={c.budget_cents} />
                        </div>
                      </div>
                    </div>
                    {c.state === "PAUSED" && c.paused_reason === "no_balance" && (
                      <p className="text-xs font-bold" style={{ color: "var(--fa-y)" }}>
                        {t("pausedNoBalance", "Pausada porque o saldo acabou. Recarregue para retomar.")}
                      </p>
                    )}
                    {(c.state === "DRAFT" || c.state === "ACTIVE" || c.state === "PAUSED") && (
                      <div className="flex flex-wrap gap-2">
                        {c.state === "DRAFT" && (
                          <button type="button" disabled={busy || data.balance_cents <= 0} onClick={() => act(c, "activate")} className="fa-btn px-3 py-2">
                            <Rocket className="h-4 w-4" />
                            {t("activate", "Pôr no ar")}
                          </button>
                        )}
                        {c.state === "ACTIVE" && (
                          <button type="button" disabled={busy} onClick={() => act(c, "pause")} className="fa-btn fa-btn-ghost px-3 py-2">
                            <Pause className="h-4 w-4" />
                            {t("pause", "Pausar")}
                          </button>
                        )}
                        {c.state === "PAUSED" && (
                          <button type="button" disabled={busy || data.balance_cents <= 0} onClick={() => act(c, "resume")} className="fa-btn px-3 py-2">
                            <Play className="h-4 w-4" />
                            {t("resume", "Retomar")}
                          </button>
                        )}
                        <button type="button" disabled={busy} onClick={() => act(c, "cancel")} className="fa-btn fa-btn-ghost px-3 py-2">
                          <X className="h-4 w-4" />
                          {t("cancel", "Cancelar")}
                        </button>
                        {busy && <Loader2 className="h-4 w-4 animate-spin self-center" />}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}

          {/* extrato */}
          {data.transactions.length > 0 && (
            <>
              <h2 className="fa-label mt-12">{t("statement", "Extrato")}</h2>
              <ul className="fa-card mt-3 divide-y" style={{ borderColor: "var(--fa-line)" }}>
                {data.transactions.slice(0, 20).map((x) => (
                  <li key={String(x.id_tx)} className="flex items-center gap-3 px-4 py-3 text-sm" style={{ borderColor: "var(--fa-line)" }}>
                    <div className="min-w-0 flex-1">
                      <div className="font-bold">{txLabel[x.kind] || x.kind}</div>
                      <div className="fa-mono text-xs" style={{ color: "var(--fa-faint)" }}>
                        {new Date(x.created_at).toLocaleString()}
                      </div>
                    </div>
                    <span className="fa-mono font-black" style={{ color: x.amount_cents >= 0 ? "var(--fa-up)" : "var(--fa-white)" }}>
                      {x.amount_cents >= 0 ? "+" : "−"}
                      {brl(Math.abs(x.amount_cents))}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </AdsShell>
  )
}
