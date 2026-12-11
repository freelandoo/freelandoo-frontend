"use client"

// Painel fiscal MENSAL (Projeto B, fatia B7 — master §10). Admin, pt-only.
// Lê GET /admin/fiscal/mensal?month=AAAA-MM[&company=] e baixa o ZIP do
// fechamento (resumo + livro linha a linha + notas). Só leitura: nada aqui grava.

import { useCallback, useEffect, useMemo, useState } from "react"
import { AlertTriangle, Download, Loader2 } from "lucide-react"
import { getToken } from "@/lib/auth"
import { TabloidField, TabloidSelect, TABLOID_ACTION_CLASSES } from "@/components/tabloide"
import FiscalHabitualityPanel, { type Habituality } from "./FiscalHabitualityPanel"

type StreamRow = {
  revenueStream: string
  label: string | null
  anexo: string | null
  anexoApplied: string | null
  lc116Item: string | null
  needsAccountant: boolean
  sales: number
  saleBaseCents: number
  returnsBaseCents: number
  netBaseCents: number
  taxProvisionCents: number
}
type Rollup = { key: string; netBaseCents: number; taxProvisionCents: number }
type Company = { idCompany: string; name: string; cnpj: string | null; regime: string }
type Obligation = { idObligation: string; name: string; status: string; dueDate: string; paidAt: string | null; amountCents: number | null; paidAmountCents: number | null }
type Report = {
  month: string
  revenue: {
    totals: { saleGrossCents: number; saleBaseCents: number; returnsBaseCents: number; netBaseCents: number; taxProvisionCents: number; sales: number; cbsCents?: number; ibsCents?: number }
    byStream: StreamRow[]
    byAnexo: Rollup[]
    byLc116: Rollup[]
  }
  tax: {
    available: boolean
    reason?: "choose_company" | "no_company" | "accounting_missing"
    company?: Company
    companies: Company[]
    obligations?: Obligation[]
    provisionCents?: number
    paidCents?: number | null
    diffCents?: number | null
    status?: "paid" | "pending" | "not_launched"
  }
  thirdParty: {
    splitTotalCents: number
    allTotalCents: number
    byRail: { rail: string; label: string; split: boolean; totalCents: number; releasedFromEscrowCents: number; lines: number }[]
  }
  fees: {
    totalCents: number
    measured: number
    unmeasured: number
    byRail: { rail: string; label: string; payer: string | null; measured: number; unmeasured: number; totalCents: number }[]
  }
  returns: { lines: number; baseCents: number; taxCents: number; byKind: { kind: string; lines: number; baseCents: number; taxCents: number }[] }
  simples: {
    rbt12Cents: number
    payroll12Cents: number
    fatorR: number | null
    fatorRThreshold: number
    anexoByFatorR: string
    payrollGap12Cents: number
    payrollGapMonthlyCents: number
    monthRevenueCents: number
    monthRevenueSource: "declared" | "ledger"
    ceiling: { limitCents: number; yearToDateCents: number; rolling12Cents: number; pct: number; remainingCents: number; alert: boolean; alertAt: number }
  }
  nfse: { counts: Record<string, number>; missingDoc: number; pendingBaseCents: number; total: number }
  // B8: comissões de afiliado pagas no mês (despesa). Ausente em resposta antiga.
  affiliates?: {
    available: boolean
    pixWithNfseCents?: number
    pixWithNfseBatches?: number
    pixLegacyCents?: number
    pixLegacyBatches?: number
    goldCommissionCents?: number
    goldAmount?: number
    goldBatches?: number
  }
  // B9: Reforma 2027 (CBS/IBS, zerados enquanto a empresa recolhe pelo DAS) e habitualidade do vendedor PF.
  reform?: { regime: string | null; inDas: boolean; cbsCents: number; ibsCents: number; nonZeroLines: number; warning: string | null }
  habituality?: Habituality
}

const PANEL = "mt-4 border-2 border-[#0B0B0D] bg-[#15120E] p-4 shadow-[6px_6px_0_0_#F2B705]"
const BOX = "border-2 border-[#0B0B0D] bg-[#0b0804] p-3"
const brl = (c: number | null | undefined) =>
  c == null ? "—" : (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
const pct = (x: number | null | undefined, d = 2) => (x == null ? "—" : `${(x * 100).toFixed(d).replace(".", ",")}%`)
const ymLabel = (ym: string) => `${ym.slice(4)}/${ym.slice(0, 4)}`
const dateLabel = (iso: string | null) => (iso ? iso.split("-").reverse().join("/") : "—")
const KIND: Record<string, string> = { REFUND: "Estornos", CHARGEBACK: "Contestações", ADS_REFUND: "Reembolsos de anúncio" }
const NFSE: Record<string, string> = { PENDING: "Pendentes", EXPORTED: "Exportadas", ISSUED: "Emitidas", ERROR: "Com erro", CANCELED: "Canceladas" }
const REGIME: Record<string, string> = { SIMPLES_NACIONAL: "Simples Nacional", LUCRO_PRESUMIDO: "Lucro Presumido", LUCRO_REAL: "Lucro Real" }
const PAYER: Record<string, string> = { platform: "paga por nós", seller: "paga pelo vendedor" }
const COMPANY_KEY = "fl_fiscal_company"

async function authedFetch(url: string) {
  const token = getToken()
  return fetch(url, { cache: "no-store", headers: { Authorization: token ? `Bearer ${token}` : "" } })
}
async function errorOf(res: Response) {
  const d = (await res.json().catch(() => ({}))) as { message?: string; error?: string }
  return new Error(d.message || d.error || `HTTP ${res.status}`)
}

function monthsBack(n: number) {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }))
  let y = now.getFullYear()
  let m = now.getMonth() + 1
  const out: string[] = []
  for (let k = 0; k <= n; k++) {
    out.push(`${y}${String(m).padStart(2, "0")}`)
    m -= 1
    if (m === 0) { m = 12; y -= 1 }
  }
  return out
}

function Stat({ label, value, hint, warn }: { label: string; value: string; hint?: string; warn?: boolean }) {
  return (
    <div className={`${BOX} ${warn ? "bg-[#3B2A10]" : ""}`}>
      <div className="text-[11px] text-[#9A938A]">{label}</div>
      <div className="mt-0.5 text-lg font-bold">{value}</div>
      {hint && <div className="text-[11px] text-[#9A938A]">{hint}</div>}
    </div>
  )
}

export default function FiscalMonthlyTab({ say }: { say: (ok: boolean, msg: string) => void }) {
  // Padrão: o mês anterior (é o que o contador fecha); o atual também aparece.
  const months = useMemo(() => monthsBack(24), [])
  const [ym, setYm] = useState(months[1])
  const [company, setCompany] = useState<string>(() =>
    typeof window === "undefined" ? "" : window.localStorage.getItem(COMPANY_KEY) || "")
  const [data, setData] = useState<Report | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)

  const qs = `month=${ym}${company ? `&company=${encodeURIComponent(company)}` : ""}`

  const load = useCallback(() => {
    setLoading(true)
    authedFetch(`/api/admin/fiscal/mensal?${qs}`)
      .then(async (res) => {
        if (res.status === 404 && company) {
          // Empresa apagada no painel de contabilidade: volta para a escolha automática.
          window.localStorage.removeItem(COMPANY_KEY)
          setCompany("")
          return
        }
        if (!res.ok) throw await errorOf(res)
        setData((await res.json()) as Report)
      })
      .catch((err) => { setData(null); say(false, err instanceof Error ? err.message : "Erro ao carregar") })
      .finally(() => setLoading(false))
  }, [qs]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load])

  function chooseCompany(id: string) {
    if (id) window.localStorage.setItem(COMPANY_KEY, id)
    else window.localStorage.removeItem(COMPANY_KEY)
    setCompany(id)
  }

  async function downloadZip() {
    setBusy(true)
    try {
      const res = await authedFetch(`/api/admin/fiscal/mensal/export?${qs}`)
      if (!res.ok) throw await errorOf(res)
      const blob = await res.blob()
      const cd = res.headers.get("content-disposition") || ""
      const name = /filename="([^"]+)"/.exec(cd)?.[1] || `fiscal-${ym}.zip`
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = name
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      say(false, err instanceof Error ? err.message : "Erro ao baixar")
    } finally {
      setBusy(false)
    }
  }

  const R = data?.revenue.totals
  const T = data?.tax
  const S = data?.simples

  return (
    <section className={PANEL}>
      <h2 className="fl-display text-lg">Fechamento do mês</h2>
      <p className="mt-1 text-[11px] text-[#9A938A]">
        Tudo sai do livro fiscal: receita separada como no PGDAS-D, imposto reservado contra o DAS pago (lançado no painel
        de contabilidade), dinheiro de terceiros que só passou pelo split, tarifas, devoluções, Fator R e teto do Simples.
        O ZIP leva o resumo, o livro linha a linha (com CBS e IBS) e as notas, em CSV e XLSX, com CPF/CNPJ: só para o contador.
      </p>

      <div className="mt-3 grid grid-cols-1 items-end gap-3 sm:grid-cols-[160px_1fr_auto]">
        <TabloidField label="Mês">
          <TabloidSelect value={ym} onChange={(e) => setYm(e.target.value)}>
            {months.map((m) => <option key={m} value={m}>{ymLabel(m)}</option>)}
          </TabloidSelect>
        </TabloidField>
        <TabloidField label="Empresa do DAS (painel de contabilidade)">
          <TabloidSelect value={company || T?.company?.idCompany || ""} onChange={(e) => chooseCompany(e.target.value)}>
            <option value="">Automática (a única do Simples)</option>
            {(T?.companies ?? []).map((c) => (
              <option key={c.idCompany} value={c.idCompany}>{c.name} · {c.regime}</option>
            ))}
          </TabloidSelect>
        </TabloidField>
        <button type="button" className={TABLOID_ACTION_CLASSES} disabled={busy || !data} onClick={downloadZip}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Baixar ZIP
        </button>
      </div>

      {loading && !data ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-[#9A938A]"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</p>
      ) : data && R && T && S ? (
        <>
          {S.ceiling.alert && (
            <p className="mt-4 flex items-start gap-2 border-2 border-[#0B0B0D] bg-[#3B1D1D] px-3 py-2 text-sm">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              A receita já usa {pct(S.ceiling.pct, 1)} do teto do Simples ({brl(S.ceiling.limitCents)}). Falta
              {" "}{brl(S.ceiling.remainingCents)}. Falar com o contador antes de passar do teto.
            </p>
          )}

          <h3 className="mt-5 text-sm font-bold">Receita</h3>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Vendas (bruto)" value={brl(R.saleGrossCents)} hint={`${R.sales} venda(s)`} />
            <Stat label="Receita nossa nas vendas" value={brl(R.saleBaseCents)} />
            <Stat label="Devoluções" value={brl(R.returnsBaseCents)} />
            <Stat label="Receita líquida" value={brl(R.netBaseCents)} />
          </div>
          {data.revenue.byStream.length === 0 ? (
            <p className="mt-3 text-sm text-[#9A938A]">Nenhuma linha no livro em {ymLabel(ym)}.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="text-[#9A938A]">
                  <tr>
                    <th className="py-1 pr-2">Categoria</th>
                    <th className="py-1 pr-2">Anexo</th>
                    <th className="py-1 pr-2">LC 116</th>
                    <th className="py-1 pr-2 text-right">Vendas</th>
                    <th className="py-1 pr-2 text-right">Devoluções</th>
                    <th className="py-1 pr-2 text-right">Líquido</th>
                    <th className="py-1 text-right">Imposto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2A241C]">
                  {data.revenue.byStream.map((s) => (
                    <tr key={`${s.revenueStream}-${s.anexoApplied}`}>
                      <td className="py-1.5 pr-2">
                        {s.label || s.revenueStream}
                        {s.needsAccountant && <div className="text-[10px] text-[#F2B705]">provisório: confirmar com o contador</div>}
                      </td>
                      <td className="py-1.5 pr-2">{s.anexoApplied || s.anexo || "—"}</td>
                      <td className="py-1.5 pr-2">{s.lc116Item || "—"}</td>
                      <td className="py-1.5 pr-2 text-right whitespace-nowrap">{brl(s.saleBaseCents)}</td>
                      <td className="py-1.5 pr-2 text-right whitespace-nowrap">{s.returnsBaseCents ? brl(s.returnsBaseCents) : "—"}</td>
                      <td className="py-1.5 pr-2 text-right whitespace-nowrap font-bold">{brl(s.netBaseCents)}</td>
                      <td className="py-1.5 text-right whitespace-nowrap">{brl(s.taxProvisionCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                {data.revenue.byAnexo.map((a) => (
                  <span key={`a-${a.key}`} className="border-2 border-[#0B0B0D] bg-[#0b0804] px-2 py-1">Anexo {a.key}: <strong>{brl(a.netBaseCents)}</strong></span>
                ))}
                {data.revenue.byLc116.map((a) => (
                  <span key={`l-${a.key}`} className="border-2 border-[#0B0B0D] bg-[#0b0804] px-2 py-1">LC 116 {a.key}: <strong>{brl(a.netBaseCents)}</strong></span>
                ))}
              </div>
            </div>
          )}

          <h3 className="mt-5 text-sm font-bold">Imposto reservado × DAS pago</h3>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Stat label="Reservado no livro" value={brl(R.taxProvisionCents)} />
            {T.available ? (
              <>
                <Stat
                  label={`DAS pago · ${T.company?.name ?? ""}`}
                  value={T.paidCents == null ? "não lançado" : brl(T.paidCents)}
                  hint={T.status === "pending" ? "guia lançada, ainda não paga" : T.status === "not_launched" ? "lance o DAS no painel de contabilidade" : undefined}
                  warn={T.paidCents == null}
                />
                <Stat
                  label="Diferença (pago − reservado)"
                  value={T.diffCents == null ? "—" : brl(T.diffCents)}
                  hint={T.diffCents == null ? undefined : T.diffCents > 0 ? "pagou mais do que reservou" : T.diffCents < 0 ? "reservou mais do que pagou" : "bateu"}
                  warn={!!T.diffCents && Math.abs(T.diffCents) > Math.max(100, R.taxProvisionCents * 0.05)}
                />
              </>
            ) : (
              <div className={`${BOX} bg-[#3B2A10] text-sm sm:col-span-2`}>
                {T.reason === "choose_company"
                  ? "Há mais de uma empresa do Simples no painel de contabilidade: escolha a empresa acima."
                  : T.reason === "no_company"
                    ? "Nenhuma empresa no painel de contabilidade. Cadastre a empresa e lance o DAS lá."
                    : "Painel de contabilidade indisponível."}
              </div>
            )}
          </div>

          {data.reform && (
            <>
              <h3 className="mt-5 text-sm font-bold">Reforma 2027 (CBS e IBS)</h3>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <Stat
                  label="Regime do mês"
                  value={data.reform.regime ? REGIME[data.reform.regime] ?? data.reform.regime : "sem perfil"}
                  hint={data.reform.inDas ? "recolhe pelo DAS: CBS e IBS ficam zerados" : "destacar CBS e IBS conforme o contador"}
                />
                <Stat label="CBS" value={brl(data.reform.cbsCents)} warn={!!data.reform.warning} />
                <Stat label="IBS" value={brl(data.reform.ibsCents)} warn={!!data.reform.warning} />
              </div>
              {data.reform.warning && (
                <p className="mt-1 text-[11px] text-[#F2B705]">
                  {data.reform.nonZeroLines} linha(s) do livro com CBS/IBS dentro do Simples: conferir com o contador.
                </p>
              )}
            </>
          )}

          <h3 className="mt-5 text-sm font-bold">Terceiros, tarifas e devoluções</h3>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className={BOX}>
              <div className="text-[11px] text-[#9A938A]">Terceiros pelo split (não é receita nossa)</div>
              <div className="mt-0.5 text-lg font-bold">{brl(data.thirdParty.splitTotalCents)}</div>
              {data.thirdParty.byRail.map((r) => (
                <div key={r.rail} className="text-[11px] text-[#9A938A]">
                  {r.label}: {brl(r.totalCents)}{r.split ? "" : " (fora do split)"}
                </div>
              ))}
            </div>
            <div className={BOX}>
              <div className="text-[11px] text-[#9A938A]">Tarifas de gateway</div>
              <div className="mt-0.5 text-lg font-bold">{brl(data.fees.totalCents)}</div>
              <div className="text-[11px] text-[#9A938A]">{data.fees.measured} apurada(s) · {data.fees.unmeasured} sem valor do gateway</div>
              {data.fees.byRail.filter((f) => f.measured > 0).map((f) => (
                <div key={`${f.rail}-${f.payer}`} className="text-[11px] text-[#9A938A]">
                  {f.label}{f.payer ? ` (${PAYER[f.payer] ?? f.payer})` : ""}: {brl(f.totalCents)}
                </div>
              ))}
            </div>
            <div className={BOX}>
              <div className="text-[11px] text-[#9A938A]">Devoluções do mês</div>
              <div className="mt-0.5 text-lg font-bold">{brl(data.returns.baseCents)}</div>
              <div className="text-[11px] text-[#9A938A]">imposto devolvido {brl(data.returns.taxCents)}</div>
              {data.returns.byKind.map((k) => (
                <div key={k.kind} className="text-[11px] text-[#9A938A]">{KIND[k.kind] ?? k.kind}: {k.lines} · {brl(k.baseCents)}</div>
              ))}
            </div>
          </div>

          <h3 className="mt-5 text-sm font-bold">Simples Nacional</h3>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="RBT12 (12 meses anteriores)" value={brl(S.rbt12Cents)} />
            <Stat
              label="Fator R"
              value={pct(S.fatorR)}
              hint={`28% ou mais = anexo III; hoje: anexo ${S.anexoByFatorR}`}
              warn={S.fatorR == null || S.fatorR < S.fatorRThreshold}
            />
            <Stat
              label="Folha que falta para 28%"
              value={S.payrollGap12Cents ? brl(S.payrollGap12Cents) : "já chegou"}
              hint={S.payrollGap12Cents ? `em 12 meses · ≈ ${brl(S.payrollGapMonthlyCents)} por mês` : `folha 12 meses ${brl(S.payroll12Cents)}`}
            />
            <Stat
              label="Uso do teto do Simples"
              value={pct(S.ceiling.pct, 1)}
              hint={`ano ${brl(S.ceiling.yearToDateCents)} · 12 meses ${brl(S.ceiling.rolling12Cents)}`}
              warn={S.ceiling.alert}
            />
          </div>
          <p className="mt-2 text-[11px] text-[#9A938A]">
            Receita do mês {brl(S.monthRevenueCents)} ({S.monthRevenueSource === "declared" ? "declarada na Folha do mês" : "do livro"}).
            A folha entra pela aba Folha do mês.
          </p>

          <h3 className="mt-5 text-sm font-bold">Notas fiscais</h3>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            {Object.entries(NFSE).map(([k, label]) => (
              <span key={k} className="border-2 border-[#0B0B0D] bg-[#0b0804] px-2 py-1">{label}: <strong>{data.nfse.counts[k] ?? 0}</strong></span>
            ))}
            {data.nfse.missingDoc > 0 && (
              <span className="border-2 border-[#0B0B0D] bg-[#3B2A10] px-2 py-1">Sem documento: <strong>{data.nfse.missingDoc}</strong></span>
            )}
          </div>
          {data.affiliates?.available && (
            <>
              <h3 className="mt-5 text-sm font-bold">Comissões de afiliado pagas (despesa)</h3>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                <span className="border-2 border-[#0B0B0D] bg-[#0b0804] px-2 py-1">
                  R$ com NFS-e do afiliado: <strong>{brl(data.affiliates.pixWithNfseCents ?? 0)}</strong> ({data.affiliates.pixWithNfseBatches ?? 0} lote(s))
                </span>
                <span className={`border-2 border-[#0B0B0D] px-2 py-1 ${(data.affiliates.pixLegacyBatches ?? 0) > 0 ? "bg-[#3B2A10]" : "bg-[#0b0804]"}`}>
                  R$ fora da regra fiscal: <strong>{brl(data.affiliates.pixLegacyCents ?? 0)}</strong> ({data.affiliates.pixLegacyBatches ?? 0} lote(s))
                </span>
                <span className="border-2 border-[#0B0B0D] bg-[#0b0804] px-2 py-1">
                  Gold: <strong>{data.affiliates.goldAmount ?? 0}</strong> ({brl(data.affiliates.goldCommissionCents ?? 0)}, {data.affiliates.goldBatches ?? 0} lote(s))
                </span>
              </div>
              {(data.affiliates.pixLegacyBatches ?? 0) > 0 && (
                <p className="mt-1 text-[11px] text-[#9A938A]">
                  Pagamento em R$ sem a regra fiscal: se foi a pessoa física, conferir com o contador (RPA com INSS e IRRF).
                </p>
              )}
            </>
          )}
          {data.habituality && <FiscalHabitualityPanel ym={ym} data={data.habituality} reload={load} say={say} />}
          {T.available && (T.obligations?.length ?? 0) > 0 && (
            <p className="mt-3 text-[11px] text-[#9A938A]">
              Guias do mês: {T.obligations!.map((o) => `${o.name} vence ${dateLabel(o.dueDate)} (${o.status === "paid" ? `paga ${dateLabel(o.paidAt)}` : "a pagar"})`).join(" · ")}
            </p>
          )}
        </>
      ) : null}
    </section>
  )
}
