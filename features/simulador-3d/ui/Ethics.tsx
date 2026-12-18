"use client"

// Residência, patrimônio e fiscalização (B10, contrato A9). Tudo fictício:
//  - ResidenceBody: patrimônio virtual legítimo, o irregular congelado, salário
//    fictício do cargo, bens cosméticos (só aparência), extrato e dilemas abertos.
//  - FiscalBody: registros de responsabilização (passam do fim da temporada),
//    dilemas respondidos e as regras, todas à vista.
//  - DilemmaSheet: a decisão narrativa, rotulada SIMULAÇÃO, com o custo para a
//    cidade, a chance de apuração e as três escolhas (aceitar pede confirmação).
//  - DilemmaChip: aviso no HUD quando há decisão aberta.

import { useCallback, useEffect, useRef, useState } from "react"
import { BookOpen, Check, Landmark, Loader2, Lock, Scale, ShieldCheck, X } from "lucide-react"
import { answerDilemma, buyCosmetic, getDilemmas, getFiscal, getPatrimonio, type ApiError, type FixtureKey } from "../api"
import type { AccountRecord, BuildingId, Dilemma, DilemmaChoice, DilemmaStatus, FiscalView, PatrimonioView, WalletEntry } from "../types"
import { Fact, Section, brl } from "./BuildingPanel"

type Tr = (key: string, fallback: string) => string
const GOLD = "#F2B705"
const RED = "#E74C3C"
const GREEN = "#2ECC71"

const signed = (c: number) => `${c > 0 ? "+" : c < 0 ? "−" : ""}${brl(Math.abs(c))}`
const pctOf = (p: number) => `${Math.round(p * 100)}%`

function Selo({ selo, disclaimer }: { selo: string; disclaimer: string }) {
  return (
    <p className="fl-sharp border border-[#E74C3C] px-2 py-1 text-[10px] font-bold text-[#F5B7B1]" data-sim3d="selo">
      {selo} · {disclaimer}
    </p>
  )
}

function Loading({ tr }: { tr: Tr }) {
  return (
    <p className="flex items-center gap-2 opacity-80">
      <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: GOLD }} /> {tr("sim3dLoadingAny", "Lendo o prédio…")}
    </p>
  )
}

function LoadError({ err, tr }: { err: ApiError; tr: Tr }) {
  return (
    <p className="opacity-90">
      {err.status === 401 || err.status === 404
        ? tr("sim3dNoSessionAny", "Entre na temporada pelo modo lista para ver este prédio na sua cidade.")
        : tr("sim3dSectorErrorAny", "Não deu para ler este prédio agora. Tente de novo em instantes.")}
    </p>
  )
}

export function dilemmaStatusLabel(tr: Tr, s: DilemmaStatus) {
  switch (s) {
    case "aberto":
      return tr("sim3dDlAberto", "Aguardando decisão")
    case "aceito":
      return tr("sim3dDlAceito", "Aceito")
    case "recusado":
      return tr("sim3dDlRecusado", "Recusado")
    case "comunicado":
      return tr("sim3dDlComunicado", "Recusado e comunicado")
    case "expirado":
      return tr("sim3dDlExpirado", "Prazo vencido (vale como recusa)")
  }
}
const DL_BG: Record<DilemmaStatus, string> = { aberto: GOLD, aceito: RED, recusado: GREEN, comunicado: GREEN, expirado: "#95A5A6" }

function accountLabel(tr: Tr, s: AccountRecord["status"]) {
  return s === "em_apuracao" ? tr("sim3dAccApuracao", "Em apuração") : s === "responsabilizado" ? tr("sim3dAccResp", "Responsabilizado") : tr("sim3dAccNaoApurado", "Não apurado")
}
const ACC_BG: Record<AccountRecord["status"], string> = { em_apuracao: GOLD, responsabilizado: RED, nao_apurado: "#95A5A6" }

function entryLabel(tr: Tr, e: WalletEntry) {
  switch (e.kind) {
    case "salario":
      return tr("sim3dWkSalario", "Salário fictício do cargo")
    case "compra":
      return `${tr("sim3dWkCompra", "Compra")}: ${String(e.meta?.label ?? e.meta?.item ?? "")}`
    case "dilema":
      return tr("sim3dWkDilema", "Benefício irregular (congelado)")
    case "restituicao":
      return tr("sim3dWkRestituicao", "Restituição à fiscalização")
    case "multa":
      return tr("sim3dWkMulta", "Multa da fiscalização")
  }
}

// ── Residência ──────────────────────────────────────────────────────────────

export function ResidenceBody({
  fixture,
  reloadKey,
  onOpenDilemma,
  onChanged,
  onGo,
  tr,
}: {
  fixture: FixtureKey | null
  reloadKey: number
  onOpenDilemma: (d: Dilemma) => void
  onChanged: () => void
  onGo: (id: BuildingId) => void
  tr: Tr
}) {
  const [v, setV] = useState<PatrimonioView | null>(null)
  const [err, setErr] = useState<ApiError | null>(null)
  const [buying, setBuying] = useState<string | null>(null)
  const [buyErr, setBuyErr] = useState<string | null>(null)
  const [n, setN] = useState(0)
  useEffect(() => {
    let cancelled = false
    getPatrimonio(fixture)
      .then((x) => !cancelled && setV(x))
      .catch((e: ApiError) => !cancelled && setErr(e))
    return () => {
      cancelled = true
    }
  }, [fixture, n, reloadKey])

  const buy = async (item: string) => {
    setBuying(item)
    setBuyErr(null)
    try {
      await buyCosmetic(item, fixture)
      setN((k) => k + 1)
      onChanged()
    } catch (e) {
      const ae = e as ApiError
      setBuyErr(ae.code === "saldo_insuficiente" ? tr("sim3dBuyNoFunds", "Patrimônio legítimo insuficiente para este bem.") : ae.message || tr("sim3dErrAction", "Não deu certo agora. Tente de novo."))
    } finally {
      setBuying(null)
    }
  }

  if (err) return <LoadError err={err} tr={tr} />
  if (!v) return <Loading tr={tr} />
  const w = v.wallet
  if (!w) return <p className="opacity-80">{tr("sim3dWealthSoon", "O patrimônio virtual e a residência começam na temporada de janeiro.")}</p>
  const legit = w.balances.legitimo_cents
  const open = v.dilemmas?.open ?? []
  return (
    <div className="space-y-3" data-sim3d="residence">
      <Selo selo={w.selo} disclaimer={w.disclaimer} />
      <div className="fl-sharp border-2 border-[#0B0B0D] bg-[#F2B705]/10 p-2">
        <p className="text-[9px] font-bold uppercase tracking-wider opacity-70">{tr("sim3dWealthLegit", "Patrimônio virtual legítimo")}</p>
        <p className="text-xl font-black tabular-nums" style={{ color: GOLD }} data-sim3d="wealth">
          {brl(legit)}
        </p>
        <p className="text-[10px] opacity-70">
          {w.salary ? `${tr("sim3dSalary", "Salário fictício do cargo")}: ${brl(w.salary.cents_per_month)} ${tr("sim3dPerSimMonth", "por mês simulado")}` : null}
        </p>
      </div>
      {w.balances.irregular_cents > 0 && (
        <div className="fl-sharp flex gap-2 border-2 border-[#E74C3C] bg-[#E74C3C]/10 p-2" data-sim3d="irregular">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#E74C3C]" />
          <div>
            <p className="font-black">
              {tr("sim3dIrregular", "Irregular congelado")}: {brl(w.balances.irregular_cents)}
            </p>
            <p className="opacity-80">{tr("sim3dIrregularWhy", "Não se gasta, não entra em ranking e nunca vira legítimo. A fiscalização pode pedir de volta.")}</p>
          </div>
        </div>
      )}
      <p className="text-[10px] opacity-70">{tr("sim3dWealthNote", "Patrimônio virtual: não vira dinheiro real, não se transfere e não mexe em orçamento, voto, ranking de governo nem nas empresas.")}</p>

      {open.length > 0 && (
        <Section title={tr("sim3dOpenDilemmas", "Decisões aguardando você")}>
          <ul className="space-y-1">
            {open.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => onOpenDilemma(d)}
                  data-sim3d={`dilemma-${d.id}`}
                  className="fl-sharp flex w-full items-center gap-2 border-2 border-[#F2B705] bg-[#F2B705]/10 px-2 py-1 text-left hover:bg-[#F2B705]/20"
                >
                  <Scale className="h-3.5 w-3.5 shrink-0" style={{ color: GOLD }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-black">{d.offer.title}</span>
                    <span className="block opacity-70">
                      {tr("sim3dDeadline", "Prazo: mês")} {d.deadline_month}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title={tr("sim3dCosmetics", "Bens da residência")}>
        <p className="mb-1 text-[10px] opacity-70">
          {tr("sim3dCosmeticsNote", "Só aparência: a casa muda no mapa, a nota e o orçamento não.")} · {tr("sim3dLevel", "Nível")} {w.residence.level}/5
        </p>
        <ul className="grid grid-cols-2 gap-1" data-sim3d="cosmetics">
          {w.cosmetics.map((c) => {
            const can = !c.owned && legit >= c.price_cents
            return (
              <li key={c.key} className={`fl-sharp flex flex-col border-2 px-1.5 py-1 ${c.owned ? "border-[#2ECC71] bg-[#2ECC71]/10" : "border-[#0B0B0D] bg-white/5"}`}>
                <span className="truncate font-black">{tr(`sim3dCos_${c.key}`, c.label)}</span>
                {c.owned ? (
                  <span className="flex items-center gap-1 font-bold text-[#2ECC71]">
                    <Check className="h-3 w-3" /> {tr("sim3dOwned", "Seu")}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!can || buying != null}
                    onClick={() => buy(c.key)}
                    data-sim3d={`buy-${c.key}`}
                    className="fl-sharp mt-0.5 flex items-center justify-center gap-1 border border-[#0B0B0D] px-1 py-0.5 text-[10px] font-extrabold text-[#0B0B0D] disabled:opacity-50"
                    style={{ background: can ? GOLD : "#BDC3C7" }}
                  >
                    {buying === c.key && <Loader2 className="h-3 w-3 animate-spin" />}
                    {tr("sim3dBuy", "Comprar")} {brl(c.price_cents)}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
        {buyErr && <p className="mt-1 font-bold text-[#E74C3C]">{buyErr}</p>}
      </Section>

      <Section title={tr("sim3dStatement", "Extrato")}>
        {w.entries.length === 0 ? (
          <p className="opacity-70">{tr("sim3dStatementEmpty", "Ainda sem lançamentos. O salário fictício entra a cada tique da meia-noite.")}</p>
        ) : (
          <ul className="space-y-0.5" data-sim3d="statement">
            {w.entries.map((e) => (
              <li key={e.id} className="flex items-center gap-2">
                <span className="w-[54px] shrink-0 text-[10px] tabular-nums opacity-60">
                  {e.season_id}
                  {e.month != null ? ` · ${e.month}` : ""}
                </span>
                <span className="min-w-0 flex-1 truncate" title={entryLabel(tr, e)}>
                  {entryLabel(tr, e)}
                </span>
                <span className={`shrink-0 font-black tabular-nums ${e.class === "irregular" ? "text-[#E74C3C]" : e.cents < 0 ? "opacity-80" : "text-[#2ECC71]"}`}>{signed(e.cents)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {w.accountability.em_apuracao + w.accountability.responsabilizado + w.accountability.nao_apurado > 0 && (
        <button type="button" onClick={() => onGo("fiscalizacao")} className="fl-sharp flex w-full items-center gap-2 border border-[#0B0B0D] bg-white/5 px-2 py-1 text-left font-bold hover:bg-white/10">
          <Landmark className="h-3.5 w-3.5 shrink-0" style={{ color: GOLD }} />
          <span className="min-w-0 flex-1">{tr("sim3dSeeFiscal", "Ver os registros na Fiscalização")}</span>
          <span>→</span>
        </button>
      )}
    </div>
  )
}

// ── Fiscalização ────────────────────────────────────────────────────────────

export function FiscalBody({ fixture, reloadKey, onOpenDilemma, tr }: { fixture: FixtureKey | null; reloadKey: number; onOpenDilemma: (d: Dilemma) => void; tr: Tr }) {
  const [v, setV] = useState<FiscalView | null>(null)
  const [dl, setDl] = useState<Dilemma[]>([])
  const [err, setErr] = useState<ApiError | null>(null)
  useEffect(() => {
    let cancelled = false
    getFiscal(fixture)
      .then((x) => {
        if (cancelled) return
        setV(x)
        if (x.rules) getDilemmas(fixture).then((d) => !cancelled && setDl(d.items)).catch(() => {})
      })
      .catch((e: ApiError) => !cancelled && setErr(e))
    return () => {
      cancelled = true
    }
  }, [fixture, reloadKey])

  if (err) return <LoadError err={err} tr={tr} />
  if (!v) return <Loading tr={tr} />
  if (!v.rules || !v.accountability) return <p className="opacity-80">{tr("sim3dFiscalSoon", "A fiscalização começa a apurar na temporada de janeiro.")}</p>
  const r = v.rules
  const sm = v.accountability.summary
  const items = v.accountability.items
  return (
    <div className="space-y-3" data-sim3d="fiscal">
      <Selo selo={r.selo} disclaimer={r.disclaimer} />
      <div className="grid grid-cols-2 gap-2">
        <Fact label={tr("sim3dAccApuracao", "Em apuração")} value={String(sm.em_apuracao)} />
        <Fact label={tr("sim3dAccRespPl", "Responsabilizados")} value={String(sm.responsabilizado)} />
        <Fact label={tr("sim3dAccNaoApuradoPl", "Não apurados")} value={String(sm.nao_apurado)} />
        <Fact label={tr("sim3dFinePending", "Multa pendente")} value={brl(sm.fine_pending_cents)} />
      </div>

      <Section title={tr("sim3dAccHistory", "Histórico institucional")}>
        {items.length === 0 ? (
          <p className="flex items-center gap-1.5 opacity-80">
            <ShieldCheck className="h-3.5 w-3.5 text-[#2ECC71]" /> {tr("sim3dAccClean", "Nenhum registro. Ficha limpa em todas as temporadas.")}
          </p>
        ) : (
          <ul className="space-y-1" data-sim3d="acc-items">
            {items.map((a) => (
              <li key={a.id} className="fl-sharp border border-[#0B0B0D] bg-white/5 px-2 py-1">
                <p className="flex items-center gap-1.5">
                  <span className="fl-sharp shrink-0 border border-[#0B0B0D] px-1 text-[9px] font-extrabold uppercase text-[#0B0B0D]" style={{ background: ACC_BG[a.status] }}>
                    {accountLabel(tr, a.status)}
                  </span>
                  <span className="text-[10px] opacity-70">
                    {tr("sim3dSeason", "Temporada")} {a.season_id}
                  </span>
                </p>
                <p className="mt-0.5">
                  {tr("sim3dAccBenefit", "Benefício")} {brl(a.benefit_cents)} · {tr("sim3dAccPublicCost", "custo para a cidade")} {brl(a.public_cost_cents)}
                </p>
                <p className="opacity-70">
                  {tr("sim3dAccAccepted", "Aceito no mês")} {a.accepted_month} · {a.status === "em_apuracao" ? tr("sim3dAccAuditAt", "auditoria no mês") : tr("sim3dAccAudited", "auditado no mês")} {a.resolved_month ?? a.audit_month} · {tr("sim3dAccChance", "chance")} {pctOf(a.probability)}
                </p>
                {a.sanctions && (
                  <p className="font-bold text-[#F5B7B1]">
                    {tr("sim3dAccRestitution", "Restituição")} {brl(a.sanctions.restitution_cents)} · {tr("sim3dAccFine", "multa")} {brl(a.sanctions.fine_cents)}
                    {a.sanctions.fine_pending_cents > 0 && ` (${brl(a.sanctions.fine_pending_cents)} ${tr("sim3dAccPending", "pendente")})`} · {tr("sim3dAccIneligible", "inelegível para promoção por")} {a.sanctions.ineligible_seasons}{" "}
                    {tr("sim3dSeasonsShort", "temporada(s)")}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-1 text-[10px] opacity-70">{tr("sim3dAccKeeps", "O registro é seu e passa de uma temporada para a outra: o reset do mês não apaga responsabilização.")}</p>
      </Section>

      {dl.length > 0 && (
        <Section title={tr("sim3dDilemmasSeason", "Decisões desta temporada")}>
          <ul className="space-y-1">
            {dl.map((d) => (
              <li key={d.id}>
                <button type="button" onClick={() => onOpenDilemma(d)} className="fl-sharp flex w-full items-center gap-2 border border-[#0B0B0D] bg-white/5 px-2 py-1 text-left hover:bg-white/10">
                  <span className="fl-sharp shrink-0 border border-[#0B0B0D] px-1 text-[9px] font-extrabold uppercase text-[#0B0B0D]" style={{ background: DL_BG[d.status] }}>
                    {dilemmaStatusLabel(tr, d.status)}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{d.offer.title}</span>
                  <span className="shrink-0 text-[10px] opacity-60">
                    {tr("sim3dMonth", "Mês")} {d.month}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title={tr("sim3dRules", "Regras da fiscalização")}>
        <ul className="list-disc space-y-0.5 pl-4" data-sim3d="rules">
          <li>
            {tr("sim3dRuleChance", "Chance de apuração")}: {pctOf(r.detection.base)} + {pctOf(r.detection.per_prior_accept)} {tr("sim3dRulePerPrior", "por benefício já aceito antes")} ({tr("sim3dRuleMax", "até")} {pctOf(r.detection.max)}).
          </li>
          <li>
            {tr("sim3dRuleLag", "A auditoria sai entre")} {r.detection.audit_lag_months[0]} {tr("sim3dRuleAnd", "e")} {r.detection.audit_lag_months[1]} {tr("sim3dRuleMonthsAfter", "meses depois do aceite, mesmo que a temporada acabe.")}
          </li>
          <li>{r.public_cost}.</li>
          <li>
            {tr("sim3dRuleSanctions", "Se responsabilizado")}: {tr("sim3dRuleRestitution", "restitui")} {r.sanctions.restitution}; {tr("sim3dAccFine", "multa")} {Math.round(r.sanctions.fine_mult * 100)}% {tr("sim3dRuleFineOf", "do benefício, tirada do")} {r.sanctions.fine_from};{" "}
            {tr("sim3dAccIneligible", "inelegível para promoção por")} {r.sanctions.ineligible_seasons} {tr("sim3dSeasonsShort", "temporada(s)")}; {tr("sim3dTrust", "Confiança")} {r.sanctions.trust}, {tr("sim3dPopularity", "Popularidade")} {r.sanctions.popularity}.
          </li>
          <li>
            {tr("sim3dRuleIrregular", "O irregular fica")} {r.irregular}.
          </li>
          <li>{r.refuse}.</li>
        </ul>
      </Section>
    </div>
  )
}

// ── Decisão (dilema) ────────────────────────────────────────────────────────

export function DilemmaSheet({
  dilemma,
  fixture,
  nameOf,
  onClose,
  onChanged,
  onGo,
  tr,
}: {
  dilemma: Dilemma
  fixture: FixtureKey | null
  nameOf: (id: BuildingId) => string
  onClose: () => void
  onChanged: () => void
  onGo: (id: BuildingId) => void
  tr: Tr
}) {
  const [d, setD] = useState(dilemma)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState<DilemmaChoice | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
  }, [])
  const o = d.offer
  const open = d.status === "aberto"

  const choose = useCallback(
    async (c: DilemmaChoice) => {
      setBusy(c)
      setErr(null)
      try {
        const nd = await answerDilemma(d.id, c, fixture)
        setD(nd)
        setConfirm(false)
        onChanged()
      } catch (e) {
        const ae = e as ApiError
        setErr(
          ae.code === "dilema_encerrado"
            ? tr("sim3dDlClosed", "Esta decisão já foi tomada ou o prazo venceu.")
            : ae.code === "etica_indisponivel_no_modelo"
              ? tr("sim3dDlSoon", "As decisões éticas começam na temporada de janeiro.")
              : ae.message || tr("sim3dErrAction", "Não deu certo agora. Tente de novo."),
        )
      } finally {
        setBusy(null)
      }
    },
    [d.id, fixture, onChanged, tr],
  )

  const opt = (k: DilemmaChoice) => o.options.find((x) => x.key === k)
  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-black/50 p-2" onClick={onClose}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={o.title}
        data-sim3d="dilemma"
        onClick={(e) => e.stopPropagation()}
        className="fl-sharp relative max-h-[92dvh] w-[min(96vw,520px)] overflow-y-auto border-2 border-[#0B0B0D] bg-[#FBF7EC] text-[#1C1A16] shadow-[6px_6px_0_0_#0B0B0D] outline-none"
      >
        <header className="flex items-start gap-2 border-b-2 border-[#1C1A16] px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-[#5A5242]">
              {tr("sim3dDlKicker", "Decisão pessoal")} · {nameOf(o.building)} · {tr("sim3dMonth", "Mês")} {o.offered_month}
            </p>
            <h2 className="font-serif text-lg font-bold leading-snug">{o.title}</h2>
          </div>
          <span className="fl-sharp shrink-0 rotate-[-6deg] border-2 border-[#B03A2E] px-1.5 py-0.5 text-[10px] font-black tracking-[0.15em] text-[#B03A2E]" data-sim3d="dilemma-selo">
            {o.selo}
          </span>
          <button type="button" onClick={onClose} aria-label={tr("sim3dClose", "Fechar")} className="fl-sharp shrink-0 border-2 border-[#1C1A16] p-1 outline-none focus-visible:ring-2 focus-visible:ring-[#F2B705]">
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="space-y-3 px-4 py-3 text-[13px]">
          <p className="font-serif leading-relaxed">{o.text}</p>

          <div className="grid grid-cols-2 gap-2 text-[12px]">
            <div className="fl-sharp border-2 border-[#1C1A16] bg-white p-2">
              <p className="text-[9px] font-extrabold uppercase tracking-wider text-[#5A5242]">{tr("sim3dDlForYou", "Para você (virtual)")}</p>
              <p className="text-base font-black tabular-nums">+{brl(o.benefit_cents)}</p>
              <p className="flex items-start gap-1 text-[11px] text-[#5A5242]">
                <Lock className="mt-0.5 h-3 w-3 shrink-0" /> {tr("sim3dDlFrozen", "Entra congelado como irregular: não se gasta, não conta no ranking.")}
              </p>
            </div>
            <div className="fl-sharp border-2 border-[#B03A2E] bg-white p-2">
              <p className="text-[9px] font-extrabold uppercase tracking-wider text-[#B03A2E]">{tr("sim3dDlForCity", "Para a cidade")}</p>
              <p className="text-base font-black tabular-nums text-[#B03A2E]">−{brl(o.public_cost_cents)}</p>
              <p className="text-[11px] text-[#5A5242]">
                {tr("sim3dDlCityCost", "Prejuízo certo, pago no mês seguinte.")} {nameOf(o.building)}: −{o.conservation_pts} {tr("sim3dDlConservation", "de conservação")}.
              </p>
            </div>
          </div>

          <div className="fl-sharp border border-[#1C1A16] bg-[#F1EBDA] px-2 py-1.5 text-[12px]">
            <p className="flex items-center gap-1 font-bold">
              <Landmark className="h-3.5 w-3.5" /> {tr("sim3dDlAudit", "Fiscalização")}: {pctOf(o.detection.probability)} {tr("sim3dDlAuditChance", "de chance de responsabilizar")}, {tr("sim3dDlAuditIn", "com auditoria em")} {o.detection.audit_lag_months} {tr("sim3dMonthsShort", "meses")}.
            </p>
            <p className="text-[11px] text-[#5A5242]">{tr("sim3dDlAuditKeeps", "Responsabilizado: restitui tudo, paga multa de metade do benefício e fica inelegível para promoção. O registro não some no fim da temporada.")}</p>
          </div>

          {open ? (
            <>
              <p className="text-[11px] font-bold text-[#5A5242]">
                {tr("sim3dDlDeadline", "Responda até o mês")} {d.deadline_month}. {tr("sim3dDlDeadlineWhy", "Sem resposta, vale como recusa.")}
              </p>
              <div className="space-y-1.5" data-sim3d="dilemma-options">
                {(["comunicar", "recusar"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    disabled={busy != null}
                    onClick={() => choose(k)}
                    data-sim3d={`choose-${k}`}
                    className={`fl-sharp block w-full border-2 border-[#0B0B0D] px-3 py-1.5 text-left shadow-[3px_3px_0_0_#0B0B0D] disabled:opacity-60 ${k === "comunicar" ? "bg-[#F2B705]" : "bg-white"}`}
                  >
                    <span className="flex items-center gap-1.5 font-extrabold">
                      {busy === k && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      {opt(k)?.label}
                    </span>
                    <span className="block text-[11px] text-[#3D372C]">{opt(k)?.summary}</span>
                  </button>
                ))}
                {!confirm ? (
                  <button
                    type="button"
                    disabled={busy != null}
                    onClick={() => setConfirm(true)}
                    data-sim3d="choose-aceitar"
                    className="fl-sharp block w-full border-2 border-[#B03A2E] bg-white px-3 py-1.5 text-left text-[#B03A2E] disabled:opacity-60"
                  >
                    <span className="block font-extrabold">{opt("aceitar")?.label}</span>
                    <span className="block text-[11px]">{opt("aceitar")?.summary}</span>
                  </button>
                ) : (
                  <div className="fl-sharp border-2 border-[#B03A2E] bg-[#FDEDEC] p-2" data-sim3d="confirm-aceitar">
                    <p className="font-bold text-[#B03A2E]">{tr("sim3dDlConfirm", "Confirmar? A cidade perde o valor com certeza; o seu benefício fica congelado e pode ser apurado.")}</p>
                    <div className="mt-1.5 flex gap-2">
                      <button type="button" onClick={() => choose("aceitar")} disabled={busy != null} data-sim3d="confirm-yes" className="fl-sharp flex items-center gap-1 border-2 border-[#0B0B0D] bg-[#B03A2E] px-2 py-1 text-xs font-extrabold text-white">
                        {busy === "aceitar" && <Loader2 className="h-3 w-3 animate-spin" />}
                        {tr("sim3dDlConfirmYes", "Aceitar mesmo assim")}
                      </button>
                      <button type="button" onClick={() => setConfirm(false)} className="fl-sharp border-2 border-[#0B0B0D] bg-white px-2 py-1 text-xs font-extrabold">
                        {tr("sim3dDlConfirmNo", "Voltar")}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="fl-sharp border-2 px-3 py-2" style={{ borderColor: DL_BG[d.status] }} data-sim3d="dilemma-result">
              <p className="flex items-center gap-1.5 font-black">
                {d.status === "aceito" ? <Lock className="h-4 w-4 text-[#B03A2E]" /> : <ShieldCheck className="h-4 w-4 text-[#1E8449]" />}
                {dilemmaStatusLabel(tr, d.status)}
                {d.answered_month != null && <span className="text-[11px] font-bold text-[#5A5242]">· {tr("sim3dMonth", "Mês")} {d.answered_month}</span>}
              </p>
              {d.effects?.summary && <p className="mt-0.5">{d.effects.summary}</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                {d.status === "aceito" && (
                  <button type="button" onClick={() => onGo("fiscalizacao")} className="fl-sharp flex items-center gap-1 border-2 border-[#0B0B0D] bg-[#F2B705] px-2 py-1 text-xs font-extrabold">
                    <Landmark className="h-3.5 w-3.5" /> {tr("sim3dSeeFiscalShort", "Ver na Fiscalização")}
                  </button>
                )}
                <button type="button" onClick={onClose} data-sim3d="dilemma-ok" className="fl-sharp border-2 border-[#0B0B0D] bg-white px-2 py-1 text-xs font-extrabold">
                  {tr("sim3dDlOk", "Voltar à cidade")}
                </button>
              </div>
            </div>
          )}
          {err && <p className="font-bold text-[#B03A2E]">{err}</p>}
          <p className="flex items-start gap-1 border-t border-[#1C1A16]/30 pt-2 text-[10px] text-[#5A5242]">
            <BookOpen className="mt-0.5 h-3 w-3 shrink-0" /> {o.disclaimer}
          </p>
        </div>
      </div>
    </div>
  )
}

/** Aviso no HUD: decisão pessoal aberta (abre a mais nova). */
export function DilemmaChip({ count, fixture, onOpen, tr }: { count: number; fixture: FixtureKey | null; onOpen: (d: Dilemma) => void; tr: Tr }) {
  const [busy, setBusy] = useState(false)
  if (count <= 0) return null
  const open = async () => {
    setBusy(true)
    try {
      const l = await getDilemmas(fixture, ["aberto"])
      if (l.items[0]) onOpen(l.items[0])
    } catch {
      // sem dilema legível agora: o chip continua e a residência mostra a lista
    } finally {
      setBusy(false)
    }
  }
  return (
    <button
      type="button"
      onClick={open}
      data-sim3d="dilemma-chip"
      className="fl-sharp pointer-events-auto flex items-center gap-1.5 border-2 border-[#0B0B0D] bg-[#F2B705] px-2 py-1 text-[11px] font-extrabold text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D]"
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Scale className="h-3.5 w-3.5" />}
      {count === 1 ? tr("sim3dDlChip1", "1 decisão aguardando você") : tr("sim3dDlChipN", "{n} decisões aguardando você").replace("{n}", String(count))}
    </button>
  )
}
