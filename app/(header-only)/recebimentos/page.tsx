"use client"

// /recebimentos — a CONTA DE RECEBIMENTO de quem vende.
//
// O dinheiro de uma venda intermediada é do vendedor: cai numa conta de
// recebimento em nome dele, numa instituição de pagamento parceira, e fica EM
// GARANTIA por 8 dias (prazo de contestação do comprador). Esta página abre a
// conta (dados do titular + envio de documentos) e mostra os saldos
// "Em garantia (libera dd/mm)" × "Liberado".
//
// ⚠️ O texto nunca nomeia o gateway (regra de casa): só "instituição de
// pagamento parceira", e só aqui no cadastro.
//
// Sem polling: a situação da análise é relida quando a pessoa abre a página ou
// toca em "Já enviei" (o aviso do gateway atualiza o banco nesse meio-tempo).

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react"
import Link from "next/link"
import { AlertCircle, CheckCircle2, Clock, ExternalLink, Loader2, RefreshCw, ShieldCheck } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getPublicBackendUrl } from "@/lib/backend-public"
import { PageBackLink } from "@/components/tabloide/PageBackLink"
import {
  ErrorState, LoadingState, PageShell, TabloidPageIntro,
  TABLOID_ACTION_CLASSES, TABLOID_PAPER_CARD_CLASSES,
} from "@/components/tabloide/kit"
import { cn } from "@/lib/utils"

type Kyc = { commercialInfo: string | null; bankAccountInfo: string | null; documentation: string | null; general: string | null }
type Hold = { flowType: string; amountCents: number; status: "HELD" | "DISPUTED"; releaseAt: string }
type View = {
  available: boolean
  canReceive: boolean
  account: null | { status: string; docType: "CPF" | "CNPJ"; docMasked: string | null; escrowEnabled: boolean; kyc: Kyc }
  prefill: null | {
    name: string; email: string; mobilePhone: string; cpfMasked: string | null
    hasCpf: boolean; hasBirthDate: boolean; isAdult: boolean
  }
  documents: { type: string | null; title: string | null; status: string | null; onboardingUrl: string | null }[]
  balances: { heldCents: number; disputedCents: number; releasedCents: number; nextReleaseAt: string | null; holds: Hold[] }
}

const COMPANY_TYPES = ["MEI", "LIMITED", "INDIVIDUAL", "ASSOCIATION"] as const

const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
const ddmm = (iso: string) => {
  const d = new Date(iso)
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`
}
const onlyDigits = (s: string) => s.replace(/\D+/g, "")
/** "3.000,50" / "3000" → centavos (inteiro) ou null. */
function parseMoney(s: string): number | null {
  const clean = s.replace(/[^\d,]/g, "")
  if (!clean) return null
  const [int, dec = ""] = clean.split(",")
  const cents = Number(int || "0") * 100 + Number((dec + "00").slice(0, 2))
  return Number.isFinite(cents) && cents > 0 ? cents : null
}

const token = () => (typeof window !== "undefined" ? localStorage.getItem("token") : null)

async function api(path: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: any }> {
  const t = token()
  const res = await fetch(`${getPublicBackendUrl()}/recebimentos${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}), ...(init?.headers || {}) },
    cache: "no-store",
  })
  const data = await res.json().catch(() => null)
  return { ok: res.ok, status: res.status, data }
}

export default function RecebimentosPage() {
  const t = useTranslations("Recebimentos")
  const [view, setView] = useState<View | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    setError(null)
    try {
      const r = await api("/me")
      if (r.status === 401) {
        window.location.href = "/login?next=/recebimentos"
        return
      }
      if (!r.ok) throw new Error(r.data?.error || "")
      setView(r.data as View)
    } catch (e) {
      setError((e as Error).message || t("loadError", "Não foi possível carregar seus recebimentos."))
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const refresh = async () => {
    setRefreshing(true)
    try {
      const r = await api("/me/refresh", { method: "POST" })
      if (r.ok) setView(r.data as View)
    } finally {
      setRefreshing(false)
    }
  }

  const back = <PageBackLink href="/wallet/carteira" />

  if (error) {
    return (
      <PageShell rail className="tabloid-account-page">
        <div className="relative z-10 mx-auto max-w-4xl px-4 py-10">
          {back}
          <div className="mt-8">
            <ErrorState title={t("unavailableTitle", "Recebimentos indisponíveis")} description={error} />
          </div>
        </div>
      </PageShell>
    )
  }
  if (!view) {
    return (
      <PageShell rail className="tabloid-account-page">
        <div className="relative z-10 px-4 py-16">
          <LoadingState label={t("loading", "Carregando seus recebimentos...")} />
        </div>
      </PageShell>
    )
  }

  return (
    <PageShell rail className="tabloid-account-page">
      <main className="relative z-10 mx-auto flex max-w-4xl flex-col gap-8 px-4 py-10">
        <TabloidPageIntro
          back={back}
          eyebrow={t("eyebrow", "Financeiro")}
          title={t("title", "RECEBIMENTOS.")}
          subtitle={t(
            "subtitle",
            "O dinheiro das suas vendas cai numa conta de recebimento em seu nome e fica em garantia por 8 dias, o prazo para o comprador contestar. Depois, é liberado para você."
          )}
        />

        {!view.available ? (
          <Notice icon={<Clock className="h-5 w-5" />}>
            {t("comingSoon", "Os recebimentos ainda não estão disponíveis. Em breve você poderá receber suas vendas por aqui.")}
          </Notice>
        ) : view.account ? (
          <AccountPanel view={view} onRefresh={refresh} refreshing={refreshing} />
        ) : view.prefill ? (
          <OnboardingForm prefill={view.prefill} onDone={setView} />
        ) : null}

        {view.account && <Balances b={view.balances} />}
        {view.account && <SalesDisputes />}
      </main>
    </PageShell>
  )
}

// ─────────────────────────────── Peças ──────────────────────────────────────

function Notice({ icon, children, tone = "neutral" }: { icon: ReactNode; children: ReactNode; tone?: "neutral" | "warn" | "ok" }) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 border-2 p-4 text-sm font-bold leading-relaxed",
        tone === "warn" && "border-[#F2B705] bg-[#F2B705]/10 text-[#F1EDE2]",
        tone === "ok" && "border-[#2FB67C] bg-[#2FB67C]/10 text-[#F1EDE2]",
        tone === "neutral" && "border-[#F1EDE2]/20 bg-[#1D1810] text-[#C9C2B6]"
      )}
    >
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div>{children}</div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const t = useTranslations("Recebimentos")
  const map: Record<string, [string, string]> = {
    APPROVED: [t("statusApproved", "Aprovada"), "bg-[#2FB67C] text-[#0B0B0D]"],
    AWAITING_DOCS: [t("statusAwaitingDocs", "Envie seus documentos"), "bg-[#F2B705] text-[#0B0B0D]"],
    PENDING: [t("statusPending", "Em análise"), "bg-[#F1EDE2] text-[#0B0B0D]"],
    REJECTED: [t("statusRejected", "Recusada"), "bg-[#D6453D] text-[#F1EDE2]"],
    BLOCKED: [t("statusBlocked", "Bloqueada"), "bg-[#D6453D] text-[#F1EDE2]"],
  }
  const [label, cls] = map[status] || map.PENDING
  return <span className={cn("inline-block border-2 border-[#0B0B0D] px-2.5 py-1 text-[11px] font-black uppercase tracking-[0.12em]", cls)}>{label}</span>
}

function AccountPanel({ view, onRefresh, refreshing }: { view: View; onRefresh: () => void; refreshing: boolean }) {
  const t = useTranslations("Recebimentos")
  const acc = view.account!
  const pendingDocs = view.documents.filter((d) => d.status !== "APPROVED")

  return (
    <section className={cn(TABLOID_PAPER_CARD_CLASSES, "flex flex-col gap-5 border-2 p-5 sm:p-6")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#0B0B0D]/60">{t("accountLabel", "Sua conta de recebimento")}</p>
          <p className="mt-1 text-lg font-black">
            {acc.docType} {acc.docMasked}
          </p>
        </div>
        <StatusBadge status={acc.status} />
      </div>

      {view.canReceive ? (
        <p className="flex items-center gap-2 text-sm font-bold text-[#1E7A52]">
          <CheckCircle2 className="h-5 w-5" /> {t("readyToReceive", "Tudo certo: você já pode receber suas vendas.")}
        </p>
      ) : acc.status === "APPROVED" ? (
        <p className="text-sm font-bold text-[#0B0B0D]/75">
          {t("finishingSetup", "Conta aprovada. Estamos terminando de ligar a garantia; volte em alguns minutos.")}
        </p>
      ) : acc.status === "REJECTED" || acc.status === "BLOCKED" ? (
        <p className="text-sm font-bold text-[#0B0B0D]/75">
          {t("rejectedHelp", "A conta não foi aprovada. Fale com o suporte para entender o motivo.")}
        </p>
      ) : (
        <>
          <p className="text-sm font-bold leading-relaxed text-[#0B0B0D]/75">
            {acc.status === "AWAITING_DOCS"
              ? t("docsHelp", "Para receber, envie os documentos pedidos abaixo (documento com foto e selfie). A análise costuma levar até 2 dias úteis.")
              : t("pendingHelp", "Seus documentos estão em análise. Avisamos aqui assim que a conta for aprovada.")}
          </p>
          {pendingDocs.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {pendingDocs.map((d, i) => (
                <li key={`${d.type}-${i}`} className="flex flex-wrap items-center justify-between gap-2 border-2 border-[#0B0B0D] bg-white/50 px-3 py-2.5">
                  <span className="text-sm font-black">{d.title || d.type}</span>
                  {d.onboardingUrl ? (
                    <a href={d.onboardingUrl} target="_blank" rel="noopener noreferrer" className={cn(TABLOID_ACTION_CLASSES, "px-3 py-1.5")}>
                      {t("sendDoc", "Enviar")} <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <span className="text-xs font-bold text-[#0B0B0D]/60">
                      {d.status === "AWAITING_APPROVAL" || d.status === "PENDING"
                        ? t("docInReview", "Em análise")
                        : t("docLinkSoon", "Link de envio em instantes")}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : acc.status === "AWAITING_DOCS" ? (
            <p className="text-xs font-bold text-[#0B0B0D]/60">{t("docsPreparing", "Estamos preparando a lista de documentos. Atualize em instantes.")}</p>
          ) : null}
          <div>
            <button type="button" onClick={onRefresh} disabled={refreshing} className={cn(TABLOID_ACTION_CLASSES, "bg-[#F1EDE2]")}>
              {refreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              {t("alreadySent", "Já enviei, atualizar")}
            </button>
          </div>
        </>
      )}
    </section>
  )
}

function Balances({ b }: { b: View["balances"] }) {
  const t = useTranslations("Recebimentos")
  return (
    <section className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <BalanceCard
          label={t("held", "Em garantia")}
          value={brl(b.heldCents)}
          hint={b.nextReleaseAt ? t("nextRelease", "Próxima liberação em {date}").replace("{date}", ddmm(b.nextReleaseAt)) : t("nothingHeld", "Nada em garantia")}
        />
        <BalanceCard label={t("disputed", "Em contestação")} value={brl(b.disputedCents)} hint={t("disputedHint", "Aguardando decisão")} />
        <BalanceCard label={t("released", "Liberado")} value={brl(b.releasedCents)} hint={t("releasedHint", "Já disponível na sua conta de recebimento")} />
      </div>
      {b.holds.length > 0 && (
        <ul className="flex flex-col divide-y-2 divide-[#F1EDE2]/10 border-2 border-[#F1EDE2]/14 bg-[#1D1810]">
          {b.holds.map((h, i) => (
            <li key={i} className="flex items-center justify-between gap-3 px-4 py-3 text-sm font-bold text-[#F1EDE2]">
              <span>{brl(h.amountCents)}</span>
              <span className={cn("text-xs", h.status === "DISPUTED" ? "text-[#F2B705]" : "text-[#C9C2B6]")}>
                {h.status === "DISPUTED"
                  ? t("holdDisputed", "Em contestação")
                  : t("holdReleases", "Em garantia (libera {date})").replace("{date}", ddmm(h.releaseAt))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function BalanceCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className={cn(TABLOID_PAPER_CARD_CLASSES, "border-2 p-4")}>
      <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#0B0B0D]/60">{label}</p>
      <p className="fl-display mt-1 text-3xl leading-none">{value}</p>
      <p className="mt-2 text-xs font-bold text-[#0B0B0D]/60">{hint}</p>
    </div>
  )
}

// ───────────────────────────── Contestações ─────────────────────────────────

type Sale = {
  id_hold: number
  amount_cents: number
  status: "HELD" | "DISPUTED" | "RELEASED" | "REFUNDED"
  release_at: string
  dispute_opened_at: string | null
  dispute_reason: string | null
  seller_response_due_at: string | null
  seller_response: string | null
  decision: "RELEASE" | "REFUND" | null
  can_respond: boolean
}

const ddmmhh = (iso: string) => {
  const d = new Date(iso)
  return `${ddmm(iso)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}

/** Vendas em contestação: o vendedor lê o motivo e responde uma vez, em até 48 h. Quem decide é a equipe. */
function SalesDisputes() {
  const t = useTranslations("Recebimentos")
  const [sales, setSales] = useState<Sale[] | null>(null)

  const load = useCallback(async () => {
    const r = await api("/vendas")
    if (r.ok) setSales((r.data?.items || []) as Sale[])
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const open = (sales || []).filter((s) => s.status === "DISPUTED")
  if (!open.length) return null

  return (
    <section className="flex flex-col gap-3">
      <h2 className="fl-display text-2xl text-[#F1EDE2]">{t("disputesTitle", "Contestações")}</h2>
      <p className="text-sm font-bold text-[#C9C2B6]">
        {t(
          "disputesHelp",
          "O comprador contestou estas vendas. O valor fica parado até a equipe decidir. Conte o seu lado uma vez, em até 48 horas."
        )}
      </p>
      {open.map((s) => (
        <DisputeCard key={s.id_hold} sale={s} onChange={load} />
      ))}
    </section>
  )
}

function DisputeCard({ sale, onChange }: { sale: Sale; onChange: () => void }) {
  const t = useTranslations("Recebimentos")
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    setBusy(true)
    setErr(null)
    try {
      const r = await api(`/vendas/${sale.id_hold}/responder`, { method: "POST", body: JSON.stringify({ text }) })
      if (!r.ok) throw new Error(r.data?.error || t("respondError", "Não foi possível enviar a resposta."))
      onChange()
    } catch (e2) {
      setErr((e2 as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-3 border-2 border-[#F2B705] bg-[#1D1810] p-4 text-sm text-[#F1EDE2]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="fl-display text-xl">{brl(sale.amount_cents)}</span>
        {sale.dispute_opened_at && (
          <span className="text-xs font-bold text-[#C9C2B6]">
            {t("disputeOpenedOn", "Contestada em {date}").replace("{date}", ddmmhh(sale.dispute_opened_at))}
          </span>
        )}
      </div>
      <div>
        <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#F2B705]">{t("buyerReason", "Motivo do comprador")}</p>
        <p className="mt-1 font-bold leading-relaxed">{sale.dispute_reason}</p>
      </div>
      {sale.seller_response ? (
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#C9C2B6]">{t("yourAnswer", "Sua resposta")}</p>
          <p className="mt-1 font-bold leading-relaxed">{sale.seller_response}</p>
          <p className="mt-2 text-xs font-bold text-[#C9C2B6]">{t("awaitingTeam", "Aguardando a decisão da equipe.")}</p>
        </div>
      ) : sale.can_respond ? (
        <form onSubmit={send} className="flex flex-col gap-2">
          <label className="text-[11px] font-black uppercase tracking-[0.14em] text-[#C9C2B6]" htmlFor={`resp-${sale.id_hold}`}>
            {sale.seller_response_due_at
              ? t("answerUntil", "Sua resposta (até {date})").replace("{date}", ddmmhh(sale.seller_response_due_at))
              : t("yourAnswer", "Sua resposta")}
          </label>
          <textarea
            id={`resp-${sale.id_hold}`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            rows={3}
            className="w-full border-2 border-[#F1EDE2]/30 bg-[#0B0B0D] p-3 text-sm font-bold text-[#F1EDE2] outline-none focus:border-[#F2B705]"
            placeholder={t("answerPlaceholder", "Ex.: enviei no dia 10, código de rastreio AB123...")}
          />
          {err && <p className="text-xs font-bold text-[#D6453D]">{err}</p>}
          <button type="submit" disabled={busy || !text.trim()} className={cn(TABLOID_ACTION_CLASSES, "self-start disabled:opacity-50")}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : t("sendAnswer", "Enviar resposta")}
          </button>
        </form>
      ) : (
        <p className="text-xs font-bold text-[#C9C2B6]">{t("awaitingTeam", "Aguardando a decisão da equipe.")}</p>
      )}
    </div>
  )
}

// ──────────────────────────────── Cadastro ──────────────────────────────────

function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={cn("flex flex-col gap-1.5", wide && "sm:col-span-2")}>
      <span className="text-[11px] font-black uppercase tracking-[0.12em] text-[#0B0B0D]/70">{label}</span>
      {children}
    </label>
  )
}
const inputCls =
  "w-full border-2 border-[#0B0B0D] bg-white px-3 py-2 text-sm font-bold text-[#0B0B0D] outline-none focus:shadow-[3px_3px_0_0_#F2B705]"

function OnboardingForm({ prefill, onDone }: { prefill: NonNullable<View["prefill"]>; onDone: (v: View) => void }) {
  const t = useTranslations("Recebimentos")
  const [docType, setDocType] = useState<"CPF" | "CNPJ">("CPF")
  const [f, setF] = useState({
    cnpj: "", companyType: "MEI", name: prefill.name, email: prefill.email, mobilePhone: prefill.mobilePhone,
    postalCode: "", address: "", addressNumber: "", complement: "", province: "", income: "",
  })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }))

  const blockers: ReactNode[] = []
  if (!prefill.hasBirthDate || !prefill.isAdult) {
    blockers.push(
      !prefill.hasBirthDate
        ? t("needBirthDate", "Cadastre sua data de nascimento na conta para continuar.")
        : t("needAdult", "Os recebimentos são só para maiores de 18 anos.")
    )
  }
  if (!prefill.hasCpf) blockers.push(t("needCpf", "Cadastre seu CPF na conta para continuar."))

  const errorText = (code: string | null, fallback: string) => {
    const m: Record<string, string> = {
      cpf_required: t("needCpf", "Cadastre seu CPF na conta para continuar."),
      birth_date_required: t("needBirthDate", "Cadastre sua data de nascimento na conta para continuar."),
      underage: t("needAdult", "Os recebimentos são só para maiores de 18 anos."),
      doc_in_use: t("docInUse", "Este documento já tem uma conta de recebimento."),
      not_available: t("comingSoon", "Os recebimentos ainda não estão disponíveis. Em breve você poderá receber suas vendas por aqui."),
      invalid_cnpj: t("errCnpj", "CNPJ inválido."),
      invalid_name: t("errName", "Confira o nome."),
      invalid_email: t("errEmail", "Confira o e-mail."),
      invalid_mobile_phone: t("errPhone", "Celular com DDD e 9 dígitos."),
      invalid_postal_code: t("errCep", "CEP com 8 dígitos."),
      invalid_address: t("errAddress", "Confira o endereço."),
      invalid_address_number: t("errNumber", "Confira o número."),
      invalid_province: t("errProvince", "Confira o bairro."),
      invalid_income: t("errIncome", "Informe a renda ou faturamento mensal."),
    }
    return (code && m[code]) || fallback || t("errGeneric", "Não foi possível abrir a conta. Confira os dados e tente de novo.")
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErr(null)
    const incomeValueCents = parseMoney(f.income)
    if (!incomeValueCents) return setErr(errorText("invalid_income", ""))
    setBusy(true)
    try {
      const r = await api("/me", {
        method: "POST",
        body: JSON.stringify({
          docType,
          cnpj: docType === "CNPJ" ? onlyDigits(f.cnpj) : undefined,
          companyType: docType === "CNPJ" ? f.companyType : undefined,
          name: f.name.trim(),
          email: f.email.trim(),
          mobilePhone: onlyDigits(f.mobilePhone),
          postalCode: onlyDigits(f.postalCode),
          address: f.address.trim(),
          addressNumber: f.addressNumber.trim(),
          complement: f.complement.trim() || undefined,
          province: f.province.trim(),
          incomeValueCents,
        }),
      })
      if (!r.ok) return setErr(errorText(r.data?.code || null, r.data?.error || ""))
      onDone(r.data as View)
    } catch {
      setErr(t("errNetwork", "Sem conexão. Tente de novo."))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={cn(TABLOID_PAPER_CARD_CLASSES, "flex flex-col gap-5 border-2 p-5 sm:p-6")}>
      <div className="flex items-start gap-3">
        <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-[#1E7A52]" />
        <div>
          <h2 className="fl-display text-2xl leading-none">{t("openTitle", "Abrir minha conta de recebimento")}</h2>
          <p className="mt-2 text-sm font-bold leading-relaxed text-[#0B0B0D]/75">
            {t(
              "openIntro",
              "Conta de recebimento segura, em seu nome, numa instituição de pagamento parceira. A Freelandoo não fica com o seu dinheiro: ele vai direto para essa conta. Depois do cadastro, você envia um documento com foto e uma selfie."
            )}
          </p>
        </div>
      </div>

      {blockers.length > 0 ? (
        <Notice icon={<AlertCircle className="h-5 w-5" />} tone="warn">
          <ul className="flex flex-col gap-1">
            {blockers.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
          <Link href="/account" className="mt-3 inline-block underline">
            {t("goToAccount", "Ir para minha conta")}
          </Link>
        </Notice>
      ) : (
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <div className="flex gap-2 sm:col-span-2" role="radiogroup" aria-label={t("docTypeLabel", "Receber como")}>
            {(["CPF", "CNPJ"] as const).map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={docType === d}
                onClick={() => setDocType(d)}
                className={cn(
                  "border-2 border-[#0B0B0D] px-4 py-2 text-[11px] font-black uppercase tracking-[0.12em]",
                  docType === d ? "bg-[#F2B705] shadow-[3px_3px_0_0_#0B0B0D]" : "bg-white"
                )}
              >
                {d === "CPF" ? t("asPerson", "Pessoa física (CPF {cpf})").replace("{cpf}", prefill.cpfMasked || "") : t("asCompany", "Empresa (CNPJ)")}
              </button>
            ))}
          </div>

          {docType === "CNPJ" && (
            <>
              <Field label={t("cnpj", "CNPJ")}>
                <input className={inputCls} inputMode="numeric" value={f.cnpj} onChange={set("cnpj")} required />
              </Field>
              <Field label={t("companyType", "Tipo de empresa")}>
                <select className={inputCls} value={f.companyType} onChange={set("companyType")}>
                  {COMPANY_TYPES.map((c) => (
                    <option key={c} value={c}>
                      {t(`company_${c}`, { MEI: "MEI", LIMITED: "Limitada (LTDA)", INDIVIDUAL: "Individual", ASSOCIATION: "Associação" }[c])}
                    </option>
                  ))}
                </select>
              </Field>
            </>
          )}

          <Field label={docType === "CNPJ" ? t("companyName", "Razão social") : t("fullName", "Nome completo")} wide>
            <input className={inputCls} value={f.name} onChange={set("name")} required autoComplete="name" />
          </Field>
          <Field label={t("email", "E-mail")}>
            <input className={inputCls} type="email" value={f.email} onChange={set("email")} required autoComplete="email" />
          </Field>
          <Field label={t("phone", "Celular com DDD")}>
            <input className={inputCls} inputMode="tel" value={f.mobilePhone} onChange={set("mobilePhone")} required autoComplete="tel" />
          </Field>
          <Field label={t("cep", "CEP")}>
            <input className={inputCls} inputMode="numeric" value={f.postalCode} onChange={set("postalCode")} required autoComplete="postal-code" />
          </Field>
          <Field label={t("province", "Bairro")}>
            <input className={inputCls} value={f.province} onChange={set("province")} required />
          </Field>
          <Field label={t("address", "Endereço (rua)")} wide>
            <input className={inputCls} value={f.address} onChange={set("address")} required autoComplete="address-line1" />
          </Field>
          <Field label={t("number", "Número")}>
            <input className={inputCls} value={f.addressNumber} onChange={set("addressNumber")} required />
          </Field>
          <Field label={t("complement", "Complemento (opcional)")}>
            <input className={inputCls} value={f.complement} onChange={set("complement")} autoComplete="address-line2" />
          </Field>
          <Field label={docType === "CNPJ" ? t("revenue", "Faturamento mensal aproximado (R$)") : t("income", "Renda mensal aproximada (R$)")} wide>
            <input className={inputCls} inputMode="decimal" placeholder="3.000,00" value={f.income} onChange={set("income")} required />
          </Field>

          {err && (
            <p className="flex items-start gap-2 text-sm font-bold text-[#B3261E] sm:col-span-2" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {err}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <button type="submit" disabled={busy} className={TABLOID_ACTION_CLASSES}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("submit", "Abrir conta de recebimento")}
            </button>
            <span className="text-xs font-bold text-[#0B0B0D]/60">{t("dataUse", "Usamos estes dados só para abrir a sua conta de recebimento.")}</span>
          </div>
        </form>
      )}
    </section>
  )
}
