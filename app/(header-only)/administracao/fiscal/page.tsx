"use client"

// Painel FISCAL — configuração (Projeto B, fatia B3; migs 740/741). Admin, pt-only.
//
// Quatro abas, uma por tabela do motor tributário:
//   • Categorias (tb_tax_stream): item LC 116, CNAE, anexo e código da NFS-e de
//     cada categoria de receita. "Confirmado pelo contador" tira a marca de provisório.
//   • Perfil tributário (tb_tax_profile): só ABRE perfil novo com vigência; o
//     vigente fecha na véspera. Nunca retroativo — o livro já gravou a alíquota
//     das vendas passadas.
//   • Folha do mês (tb_tax_month): folha e receita declarada → Fator R e RBT12.
//   • Rotas (tb_payment_route): taxa, mínimo, máximo e trilho de cada fluxo.
//     Trocar o trilho muda por onde o dinheiro passa: pede confirmação.
//   • Notas (tb_fin_nfse_queue, B6): fila do mês por tomador, baixar CSV/XLSX
//     para o contador emitir à mão e marcar o mês como exportado. B11: emissão
//     automática pelo Emissor Nacional (NfseEmissionPanel), atrás de chave desligada.
//   • Mês (B7): fechamento fiscal do mês (FiscalMonthlyTab) e o ZIP para o contador.

import { useCallback, useEffect, useMemo, useState } from "react"
import { Landmark, Loader2, Route, CalendarDays, FileText, Receipt, Download, BarChart3 } from "lucide-react"
import FiscalMonthlyTab from "./FiscalMonthlyTab"
import NfseEmissionPanel from "./NfseEmissionPanel"
import { getToken } from "@/lib/auth"
import {
  PageBackLink,
  TabloidTabs,
  TabloidField,
  TabloidInput,
  TabloidSelect,
  TABLOID_ACTION_CLASSES,
  TABLOID_OUTLINE_ACTION_CLASSES,
} from "@/components/tabloide"

type Stream = {
  revenue_stream: string
  label: string
  lc116_item: string | null
  cnae: string | null
  simples_anexo: string | null
  nfse_service_code: string | null
  nfse_municipal_code: string | null
  nfse_nbs_code: string | null
  needs_accountant: boolean
  note: string | null
  flows: string[]
}
type Profile = {
  id_tax_profile: number
  regime: string
  valid_from: string
  valid_to: string | null
  rate_source: string
  rate_override: string | null
  note: string | null
  created_at: string
}
type Month = { ym: string; payroll_cents: number; revenue_cents_declared: number | null; updated_at: string }
type RouteRow = {
  flow_type: string
  rail: string
  revenue_stream: string
  platform_fee_percent: number
  platform_fee_fixed_cents: number
  min_amount_cents: number
  max_amount_cents: number | null
  own_revenue: boolean
  updated_at: string
}
type Preview = {
  date: string
  rate?: number
  anexoApplied?: string | null
  fatorR?: number | null
  source?: string
  rbt12Cents?: number
  payroll12Cents?: number
  fatorRThreshold?: number
  error?: string
}
type Overview = { streams: Stream[]; profiles: Profile[]; months: Month[]; routes: RouteRow[]; preview: Preview }

class ApiError extends Error {
  constructor(public status: number, public data: Record<string, unknown>) {
    super(String(data?.message || data?.error || `HTTP ${status}`))
  }
}

async function api<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = getToken()
  const res = await fetch(url, {
    ...init,
    cache: "no-store",
    headers: { "Content-Type": "application/json", Authorization: token ? `Bearer ${token}` : "", ...(init.headers || {}) },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, data as Record<string, unknown>)
  return data as T
}

const RAILS: Record<string, string> = {
  mp: "Mercado Pago (receita nossa)",
  mp_split: "Mercado Pago Split 1:1",
  asaas_escrow: "Asaas com garantia (8 dias)",
  legacy_mp_holdback: "Mercado Pago + repasse antigo",
}
const ANEXOS = ["", "I", "II", "III", "IV", "V", "III_V"]

const brl = (cents: number | null | undefined) =>
  cents == null ? "—" : (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
const pct = (x: number | null | undefined, d = 2) => (x == null ? "—" : `${(x * 100).toFixed(d).replace(".", ",")}%`)
const centsToInput = (c: number | null | undefined) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","))
function inputToCents(v: string): number | null {
  const s = v.trim()
  if (!s) return null
  const n = parseFloat(s.replace(/\./g, "").replace(",", "."))
  if (!Number.isFinite(n) || n < 0) throw new Error(`Valor inválido: ${v}`)
  return Math.round(n * 100)
}
const ymLabel = (ym: string) => `${ym.slice(4)}/${ym.slice(0, 4)}`
const brDateLabel = (iso: string | null) => (iso ? iso.split("-").reverse().join("/") : "em aberto")

function lastYms(n: number): string[] {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }))
  let y = now.getFullYear()
  let m = now.getMonth() + 1
  const out: string[] = []
  for (let k = 0; k < n; k++) {
    m -= 1
    if (m === 0) { m = 12; y -= 1 }
    out.push(`${y}${String(m).padStart(2, "0")}`)
  }
  return out
}

export default function AdminFiscalPage() {
  const [data, setData] = useState<Overview | null>(null)
  const [tab, setTab] = useState("streams")
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null)

  const load = useCallback(() => {
    api<Overview>("/api/admin/fiscal")
      .then(setData)
      .catch((err) => setFeedback({ ok: false, msg: err instanceof Error ? err.message : "Erro ao carregar" }))
  }, [])
  useEffect(load, [load])

  const say = (ok: boolean, msg: string) => setFeedback({ ok, msg })

  return (
    <div className="fl-sharp min-h-screen bg-[#0b0804] text-[#F5F1E8]">
      <div className="mx-auto max-w-5xl px-4 py-8">
        <PageBackLink href="/admin" className="mb-5" />
        <h1 className="fl-display flex items-center gap-3 text-3xl">
          <Landmark className="h-7 w-7" /> Fiscal — configuração
        </h1>
        <p className="mt-2 text-sm text-[#9A938A]">
          Enquadramento de cada categoria de receita, perfil tributário com vigência, folha do mês (Fator R) e por qual
          trilho cada fluxo de pagamento passa. Tudo aqui vale para as próximas vendas; o livro nunca é reescrito.
        </p>

        {data?.preview && <PreviewBox p={data.preview} />}

        {feedback && (
          <p className={`mt-4 border-2 border-[#0B0B0D] px-3 py-2 text-sm ${feedback.ok ? "bg-[#1D3B26]" : "bg-[#3B1D1D]"}`}>
            {feedback.msg}
          </p>
        )}

        <div className="mt-6">
          <TabloidTabs
            value={tab}
            onChange={setTab}
            items={[
              { key: "streams", label: "Categorias", icon: <FileText className="h-4 w-4" /> },
              { key: "profiles", label: "Perfil tributário", shortLabel: "Perfil", icon: <Landmark className="h-4 w-4" /> },
              { key: "months", label: "Folha do mês", shortLabel: "Folha", icon: <CalendarDays className="h-4 w-4" /> },
              { key: "routes", label: "Rotas de pagamento", shortLabel: "Rotas", icon: <Route className="h-4 w-4" /> },
              { key: "nfse", label: "Notas", icon: <Receipt className="h-4 w-4" /> },
              { key: "monthly", label: "Fechamento do mês", shortLabel: "Mês", icon: <BarChart3 className="h-4 w-4" /> },
            ]}
          />
        </div>

        {tab === "nfse" ? (
          <NfseTab say={say} />
        ) : tab === "monthly" ? (
          <FiscalMonthlyTab say={say} />
        ) : !data ? (
          <p className="mt-6 flex items-center gap-2 text-sm text-[#9A938A]">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
          </p>
        ) : tab === "streams" ? (
          <StreamsTab streams={data.streams} onSaved={load} say={say} />
        ) : tab === "profiles" ? (
          <ProfilesTab profiles={data.profiles} onSaved={load} say={say} />
        ) : tab === "months" ? (
          <MonthsTab months={data.months} onSaved={load} say={say} />
        ) : (
          <RoutesTab routes={data.routes} onSaved={load} say={say} />
        )}
      </div>
    </div>
  )
}

type TabProps = { onSaved: () => void; say: (ok: boolean, msg: string) => void }
const PANEL = "mt-4 border-2 border-[#0B0B0D] bg-[#15120E] p-4 shadow-[6px_6px_0_0_#F2B705]"
const errMsg = (err: unknown) => (err instanceof Error ? err.message : "Erro ao salvar")

function PreviewBox({ p }: { p: Preview }) {
  if (p.error) {
    return <p className="mt-4 border-2 border-[#0B0B0D] bg-[#3B1D1D] px-3 py-2 text-sm">Prévia da alíquota: {p.error}</p>
  }
  const gap = p.fatorR != null && p.fatorRThreshold != null ? p.fatorRThreshold - p.fatorR : null
  return (
    <div className="mt-4 grid grid-cols-2 gap-2 border-2 border-[#0B0B0D] bg-[#15120E] p-3 text-sm sm:grid-cols-4">
      <div><div className="text-[11px] text-[#9A938A]">Fator R hoje</div><div className="text-lg">{pct(p.fatorR ?? null, 1)}</div>
        {gap != null && gap > 0 && <div className="text-[11px] text-[#F2B705]">faltam {pct(gap, 1)} para 28%</div>}</div>
      <div><div className="text-[11px] text-[#9A938A]">Licença digital cai no</div><div className="text-lg">Anexo {p.anexoApplied ?? "—"}</div></div>
      <div><div className="text-[11px] text-[#9A938A]">Alíquota efetiva</div><div className="text-lg">{pct(p.rate ?? null)}</div>
        <div className="text-[11px] text-[#9A938A]">{p.source === "MANUAL" ? "travada no perfil" : "pelo RBT12"}</div></div>
      <div><div className="text-[11px] text-[#9A938A]">RBT12 · folha 12m</div><div className="text-sm">{brl(p.rbt12Cents)} · {brl(p.payroll12Cents)}</div></div>
    </div>
  )
}

// ── Categorias ─────────────────────────────────────────────────────────────
function StreamsTab({ streams, onSaved, say }: TabProps & { streams: Stream[] }) {
  return (
    <div>
      {streams.map((s) => <StreamRow key={s.revenue_stream} s={s} onSaved={onSaved} say={say} />)}
    </div>
  )
}

function StreamRow({ s, onSaved, say }: TabProps & { s: Stream }) {
  const [lc, setLc] = useState(s.lc116_item ?? "")
  const [cnae, setCnae] = useState(s.cnae ?? "")
  const [anexo, setAnexo] = useState(s.simples_anexo ?? "")
  const [code, setCode] = useState(s.nfse_service_code ?? "")
  const [munCode, setMunCode] = useState(s.nfse_municipal_code ?? "")
  const [nbs, setNbs] = useState(s.nfse_nbs_code ?? "")
  const [confirmed, setConfirmed] = useState(!s.needs_accountant)
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    try {
      await api(`/api/admin/fiscal/streams/${encodeURIComponent(s.revenue_stream)}`, {
        method: "PUT",
        body: JSON.stringify({ lc116_item: lc, cnae, simples_anexo: anexo || null, nfse_service_code: code, nfse_municipal_code: munCode, nfse_nbs_code: nbs, needs_accountant: !confirmed }),
      })
      say(true, `Categoria ${s.label} salva.`)
      onSaved()
    } catch (err) {
      say(false, errMsg(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className={PANEL}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="fl-display text-lg">{s.label}</h2>
        <span className={`border-2 border-[#0B0B0D] px-2 py-0.5 text-[11px] ${s.needs_accountant ? "bg-[#3B2E10] text-[#F2B705]" : "bg-[#1D3B26]"}`}>
          {s.needs_accountant ? "provisório — falta o contador" : "confirmado pelo contador"}
        </span>
      </div>
      <p className="mt-1 text-[11px] text-[#9A938A]">{s.revenue_stream} · fluxos: {s.flows.join(", ") || "nenhum"}</p>
      {s.note && <p className="mt-1 text-[11px] text-[#9A938A]">{s.note}</p>}
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <TabloidField label="Item LC 116"><TabloidInput value={lc} onChange={(e) => setLc(e.target.value)} placeholder="17.25" /></TabloidField>
        <TabloidField label="CNAE"><TabloidInput value={cnae} onChange={(e) => setCnae(e.target.value)} placeholder="6319-4/00" /></TabloidField>
        <TabloidField label="Anexo do Simples" hint="III_V = pelo Fator R">
          <TabloidSelect value={anexo} onChange={(e) => setAnexo(e.target.value)}>
            {ANEXOS.map((a) => <option key={a} value={a}>{a || "— (conta como V)"}</option>)}
          </TabloidSelect>
        </TabloidField>
        <TabloidField label="Cód. tributação nacional" hint="6 dígitos (ex.: 01.05.01)"><TabloidInput value={code} onChange={(e) => setCode(e.target.value)} placeholder="01.05.01" /></TabloidField>
        <TabloidField label="Cód. tributação municipal" hint="3 dígitos, se o município pedir"><TabloidInput value={munCode} onChange={(e) => setMunCode(e.target.value)} /></TabloidField>
        <TabloidField label="NBS" hint="9 dígitos, opcional"><TabloidInput value={nbs} onChange={(e) => setNbs(e.target.value)} /></TabloidField>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          Confirmado pelo contador
        </label>
        <button type="button" className={TABLOID_ACTION_CLASSES} disabled={saving} onClick={save}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Salvar categoria
        </button>
      </div>
    </section>
  )
}

// ── Perfil tributário ─────────────────────────────────────────────────────
function ProfilesTab({ profiles, onSaved, say }: TabProps & { profiles: Profile[] }) {
  const [regime, setRegime] = useState("SIMPLES_NACIONAL")
  const [validFrom, setValidFrom] = useState("")
  const [manual, setManual] = useState(false)
  const [rate, setRate] = useState("")
  const [note, setNote] = useState("")
  const [saving, setSaving] = useState(false)
  const open = profiles.find((p) => p.valid_to == null)

  async function save() {
    setSaving(true)
    try {
      if (!validFrom) throw new Error("Escolha a data de início")
      let rateOverride: number | null = null
      if (manual || regime !== "SIMPLES_NACIONAL") {
        const n = parseFloat(rate.replace(",", "."))
        if (!Number.isFinite(n) || n < 0 || n >= 100) throw new Error("Alíquota manual em %, de 0 a 99,99")
        rateOverride = n / 100
      }
      const ok = window.confirm(
        `Abrir perfil ${regime.replace("_", " ")} a partir de ${brDateLabel(validFrom)}?` +
          (open ? `\nO perfil atual (desde ${brDateLabel(open.valid_from)}) termina na véspera.` : "") +
          "\nPerfil aberto não se edita: para corrigir, abra outro depois."
      )
      if (!ok) return
      await api("/api/admin/fiscal/profiles", {
        method: "POST",
        body: JSON.stringify({
          regime,
          valid_from: validFrom,
          rate_source: rateOverride != null ? "MANUAL" : "SIMPLES_EFFECTIVE",
          rate_override: rateOverride,
          note,
        }),
      })
      say(true, `Perfil aberto a partir de ${brDateLabel(validFrom)}.`)
      setValidFrom(""); setRate(""); setNote("")
      onSaved()
    } catch (err) {
      say(false, errMsg(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <section className={PANEL}>
        <h2 className="fl-display text-lg">Abrir perfil novo</h2>
        <p className="mt-1 text-[11px] text-[#9A938A]">
          Troca de regime ou alíquota travada pelo contador. Começa hoje ou depois; o perfil em aberto termina na véspera.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <TabloidField label="Regime">
            <TabloidSelect value={regime} onChange={(e) => setRegime(e.target.value)}>
              <option value="SIMPLES_NACIONAL">Simples Nacional</option>
              <option value="LUCRO_PRESUMIDO">Lucro Presumido</option>
              <option value="LUCRO_REAL">Lucro Real</option>
            </TabloidSelect>
          </TabloidField>
          <TabloidField label="Vale a partir de">
            <TabloidInput type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} />
          </TabloidField>
          <TabloidField label="Alíquota manual (%)" hint={regime === "SIMPLES_NACIONAL" ? "Só se marcar travar" : "Obrigatória fora do Simples"}>
            <TabloidInput value={rate} onChange={(e) => setRate(e.target.value)} placeholder="7,12" disabled={regime === "SIMPLES_NACIONAL" && !manual} />
          </TabloidField>
        </div>
        {regime === "SIMPLES_NACIONAL" && (
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={manual} onChange={(e) => setManual(e.target.checked)} />
            Travar alíquota manual (senão usa a efetiva do Simples pelo RBT12 e Fator R)
          </label>
        )}
        <div className="mt-3">
          <TabloidField label="Observação"><TabloidInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="ex.: contador mandou travar" /></TabloidField>
        </div>
        <button type="button" className={`${TABLOID_ACTION_CLASSES} mt-4`} disabled={saving} onClick={save}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Abrir perfil
        </button>
      </section>

      <section className={PANEL}>
        <h2 className="fl-display text-lg">Perfis (o mais novo primeiro)</h2>
        <ul className="mt-2 divide-y divide-[#2A241C] text-sm">
          {profiles.map((p) => (
            <li key={p.id_tax_profile} className="py-2">
              <div>
                <strong>{p.regime.replace("_", " ")}</strong> · {brDateLabel(p.valid_from)} → {brDateLabel(p.valid_to)} ·{" "}
                {p.rate_source === "MANUAL" ? `manual ${pct(Number(p.rate_override))}` : "efetiva do Simples"}
              </div>
              {p.note && <div className="text-[11px] text-[#9A938A]">{p.note}</div>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

// ── Folha do mês ──────────────────────────────────────────────────────────
function MonthsTab({ months, onSaved, say }: TabProps & { months: Month[] }) {
  const byYm = useMemo(() => new Map(months.map((m) => [m.ym, m])), [months])
  const yms = useMemo(() => {
    const set = new Set([...lastYms(13), ...months.map((m) => m.ym)])
    return [...set].sort().reverse()
  }, [months])
  return (
    <section className={PANEL}>
      <h2 className="fl-display text-lg">Folha e receita declarada</h2>
      <p className="mt-1 text-[11px] text-[#9A938A]">
        Folha = pró-labore + salários + encargos do mês. Receita declarada vazia = o motor soma o livro daquele mês. O
        Fator R usa os 12 meses anteriores ao da venda.
      </p>
      <div className="mt-3 divide-y divide-[#2A241C]">
        {yms.map((ym) => <MonthRow key={ym} ym={ym} m={byYm.get(ym)} onSaved={onSaved} say={say} />)}
      </div>
    </section>
  )
}

function MonthRow({ ym, m, onSaved, say }: TabProps & { ym: string; m?: Month }) {
  const [payroll, setPayroll] = useState(centsToInput(m?.payroll_cents ?? null))
  const [declared, setDeclared] = useState(centsToInput(m?.revenue_cents_declared ?? null))
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    try {
      const p = inputToCents(payroll) ?? 0
      const d = inputToCents(declared)
      await api(`/api/admin/fiscal/months/${ym}`, {
        method: "PUT",
        body: JSON.stringify({ payroll_cents: p, revenue_cents_declared: d }),
      })
      say(true, `Folha de ${ymLabel(ym)} salva.`)
      onSaved()
    } catch (err) {
      say(false, errMsg(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid grid-cols-2 items-end gap-3 py-3 sm:grid-cols-[90px_1fr_1fr_auto]">
      <div className="col-span-2 text-sm sm:col-span-1">
        <strong>{ymLabel(ym)}</strong>
        {!m && <div className="text-[11px] text-[#F2B705]">sem lançamento</div>}
      </div>
      <TabloidField label="Folha (R$)"><TabloidInput value={payroll} onChange={(e) => setPayroll(e.target.value)} placeholder="0,00" /></TabloidField>
      <TabloidField label="Receita declarada (R$)"><TabloidInput value={declared} onChange={(e) => setDeclared(e.target.value)} placeholder="usa o livro" /></TabloidField>
      <button type="button" className={`${TABLOID_OUTLINE_ACTION_CLASSES} col-span-2 sm:col-span-1`} disabled={saving} onClick={save}>
        {saving && <Loader2 className="h-4 w-4 animate-spin" />} Salvar
      </button>
    </div>
  )
}

// ── Notas (fila de NFS-e, B6) ──────────────────────────────────────────────
type NfseItem = {
  idNfse: number
  idLedger: number
  status: string
  error: string | null
  takerDoc: string | null
  takerName: string | null
  takerDocSource: string | null
  occurredAt: string
  flowType: string | null
  streamLabel: string | null
  lc116Item: string | null
  baseCents: number
  reversedCents: number
  nfseNumber: string | null
  accessKey: string | null
  emissionEnv: string | null
  emissionState: string | null
  emissionAttempts: number
  nextAttemptAt: string | null
  cancelStatus: string | null
  cancelError: string | null
}
type NfseMonth = {
  month: string
  counts: Record<string, number>
  missingDoc: number
  pendingBaseCents: number
  items: NfseItem[]
}
const NFSE_STATUS: Record<string, string> = {
  PENDING: "Pendente",
  EXPORTED: "Exportada",
  ISSUED: "Emitida",
  CANCELED: "Cancelada",
  ERROR: "Erro",
}
const DOC_SOURCE: Record<string, string> = { payment: "do pagamento", profile: "do cadastro", seller: "do vendedor" }
const fmtDoc = (d: string | null) =>
  !d ? "—"
  : d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")
  : d.length === 14 ? d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5")
  : d
const fmtWhen = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })

function NfseTab({ say }: { say: (ok: boolean, msg: string) => void }) {
  // Padrão: o mês anterior (é o que o contador fecha); o atual também aparece.
  const months = useMemo(() => {
    const now = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }))
    const cur = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`
    return [cur, ...lastYms(12)]
  }, [])
  const [ym, setYm] = useState(months[1])
  const [data, setData] = useState<NfseMonth | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    api<NfseMonth>(`/api/admin/fiscal/nfse?month=${ym}`)
      .then(setData)
      .catch((err) => { setData(null); say(false, errMsg(err)) })
      .finally(() => setLoading(false))
  }, [ym]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load])

  async function download(format: "csv" | "xlsx") {
    setBusy(format)
    try {
      const token = getToken()
      const res = await fetch(`/api/admin/fiscal/nfse/export?month=${ym}&format=${format}`, {
        cache: "no-store",
        headers: { Authorization: token ? `Bearer ${token}` : "" },
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        throw new ApiError(res.status, d as Record<string, unknown>)
      }
      const blob = await res.blob()
      const cd = res.headers.get("content-disposition") || ""
      const name = /filename="([^"]+)"/.exec(cd)?.[1] || `nfse-${ym}.${format}`
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = name
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      say(false, errMsg(err))
    } finally {
      setBusy(null)
    }
  }

  async function retry(it: NfseItem) {
    setBusy(`retry-${it.idNfse}`)
    try {
      await api(`/api/admin/fiscal/nfse/${it.idNfse}/reenviar`, { method: "POST" })
      say(true, "Nota devolvida à fila; sai na próxima varredura.")
      load()
    } catch (err) {
      say(false, errMsg(err))
    } finally {
      setBusy(null)
    }
  }

  async function markExported() {
    const n = data?.counts.PENDING ?? 0
    if (!window.confirm(`Marcar as ${n} nota(s) pendentes de ${ymLabel(ym)} como exportadas para o contador?`)) return
    setBusy("mark")
    try {
      const out = await api<{ exported: number }>(`/api/admin/fiscal/nfse/${ym}/exportadas`, { method: "POST" })
      say(true, `${out.exported} nota(s) de ${ymLabel(ym)} marcadas como exportadas.`)
      load()
    } catch (err) {
      say(false, errMsg(err))
    } finally {
      setBusy(null)
    }
  }

  const pending = data?.counts.PENDING ?? 0
  return (
    <section className={PANEL}>
      <h2 className="fl-display text-lg">Fila de NFS-e</h2>
      <p className="mt-1 text-[11px] text-[#9A938A]">
        Toda venda com imposto entra aqui sozinha. Baixe o mês em CSV ou XLSX para o contador emitir as notas e depois
        marque o mês como exportado. Baixar não muda nada; estorno total cancela a nota pendente.
      </p>

      <div className="mt-3 grid grid-cols-2 items-end gap-3 sm:grid-cols-[160px_auto_auto_auto]">
        <TabloidField label="Mês">
          <TabloidSelect value={ym} onChange={(e) => setYm(e.target.value)}>
            {months.map((m) => <option key={m} value={m}>{ymLabel(m)}</option>)}
          </TabloidSelect>
        </TabloidField>
        <button type="button" className={TABLOID_OUTLINE_ACTION_CLASSES} disabled={!!busy || !data?.items.length} onClick={() => download("csv")}>
          {busy === "csv" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} CSV
        </button>
        <button type="button" className={TABLOID_OUTLINE_ACTION_CLASSES} disabled={!!busy || !data?.items.length} onClick={() => download("xlsx")}>
          {busy === "xlsx" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} XLSX
        </button>
        <button type="button" className={`${TABLOID_ACTION_CLASSES} col-span-2 sm:col-span-1`} disabled={!!busy || pending === 0} onClick={markExported}>
          {busy === "mark" && <Loader2 className="h-4 w-4 animate-spin" />} Marcar exportadas
        </button>
      </div>

      <NfseEmissionPanel say={say} onChanged={load} />

      {loading && !data ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-[#9A938A]"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</p>
      ) : data ? (
        <>
          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            {Object.entries(NFSE_STATUS).map(([k, label]) => (
              <span key={k} className="border-2 border-[#0B0B0D] bg-[#0b0804] px-2 py-1">
                {label}: <strong>{data.counts[k] ?? 0}</strong>
              </span>
            ))}
            <span className="border-2 border-[#0B0B0D] bg-[#0b0804] px-2 py-1">
              Base pendente: <strong>{brl(data.pendingBaseCents)}</strong>
            </span>
          </div>
          {data.missingDoc > 0 && (
            <p className="mt-3 border-2 border-[#0B0B0D] bg-[#3B2A10] px-3 py-2 text-sm">
              {data.missingDoc} nota(s) sem CPF/CNPJ do tomador. O contador precisa do documento para emitir: confira o
              cadastro do comprador antes de exportar.
            </p>
          )}
          {data.items.length === 0 ? (
            <p className="mt-4 text-sm text-[#9A938A]">Nenhuma venda tributável em {ymLabel(ym)}.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead className="text-[#9A938A]">
                  <tr>
                    <th className="py-1 pr-2">Data</th>
                    <th className="py-1 pr-2">Tomador</th>
                    <th className="py-1 pr-2">Documento</th>
                    <th className="py-1 pr-2">Categoria</th>
                    <th className="py-1 pr-2 text-right">Base</th>
                    <th className="py-1 pr-2 text-right">Estornado</th>
                    <th className="py-1">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2A241C]">
                  {data.items.map((it) => (
                    <tr key={it.idNfse}>
                      <td className="py-1.5 pr-2 whitespace-nowrap">{fmtWhen(it.occurredAt)}</td>
                      <td className="py-1.5 pr-2">{it.takerName || "—"}</td>
                      <td className="py-1.5 pr-2 whitespace-nowrap">
                        {it.takerDoc ? fmtDoc(it.takerDoc) : <span className="text-[#F2B705]">sem documento</span>}
                        {it.takerDocSource && <div className="text-[10px] text-[#9A938A]">{DOC_SOURCE[it.takerDocSource] ?? it.takerDocSource}</div>}
                      </td>
                      <td className="py-1.5 pr-2">
                        {it.streamLabel || it.flowType || "—"}
                        {it.lc116Item && <div className="text-[10px] text-[#9A938A]">LC 116 {it.lc116Item}</div>}
                      </td>
                      <td className="py-1.5 pr-2 text-right whitespace-nowrap">{brl(it.baseCents)}</td>
                      <td className="py-1.5 pr-2 text-right whitespace-nowrap">{it.reversedCents ? brl(it.reversedCents) : "—"}</td>
                      <td className="py-1.5 whitespace-nowrap">
                        {NFSE_STATUS[it.status] ?? it.status}
                        {it.nfseNumber && <span> nº {it.nfseNumber}</span>}
                        {it.accessKey && <div className="text-[10px] text-[#9A938A]" title={it.accessKey}>chave …{it.accessKey.slice(-10)}</div>}
                        {it.status === "PENDING" && it.emissionState === "RETRY" && (
                          <div className="text-[10px] text-[#9A938A]">tentativa {it.emissionAttempts}{it.nextAttemptAt ? `, de novo às ${fmtWhen(it.nextAttemptAt)}` : ""}</div>
                        )}
                        {it.cancelStatus === "PENDING" && <div className="text-[10px] text-[#F2B705]">cancelamento na fila</div>}
                        {it.cancelStatus === "ERROR" && <div className="max-w-[260px] whitespace-normal text-[10px] text-[#F2B705]">cancelamento recusado: {it.cancelError}</div>}
                        {it.error && <div className="max-w-[260px] whitespace-normal text-[10px] text-[#F2B705]">{it.error}</div>}
                        {(it.status === "ERROR" || it.cancelStatus === "ERROR") && (
                          <button type="button" className="mt-1 border-2 border-[#0B0B0D] bg-[#F2B705] px-2 py-0.5 text-[10px] font-bold text-[#0B0B0D] disabled:opacity-50" disabled={!!busy} onClick={() => retry(it)}>
                            {busy === `retry-${it.idNfse}` ? "…" : "Reenviar"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : null}
    </section>
  )
}

// ── Rotas ─────────────────────────────────────────────────────────────────
function RoutesTab({ routes, onSaved, say }: TabProps & { routes: RouteRow[] }) {
  return (
    <section className={PANEL}>
      <h2 className="fl-display text-lg">Rotas por fluxo</h2>
      <p className="mt-1 text-[11px] text-[#9A938A]">
        Taxa em % sobre o valor; nos trilhos &quot;Mercado Pago + repasse antigo&quot; e &quot;Mercado Pago&quot; ela é só
        referência (o fluxo lê a própria configuração até migrar). Receita própria só passa pelo Mercado Pago. Trocar o
        trilho vale para pedidos novos e pede confirmação.
      </p>
      <div className="mt-3 divide-y divide-[#2A241C]">
        {routes.map((r) => <RouteEditor key={r.flow_type} r={r} onSaved={onSaved} say={say} />)}
      </div>
    </section>
  )
}

function RouteEditor({ r, onSaved, say }: TabProps & { r: RouteRow }) {
  const [fee, setFee] = useState(String(r.platform_fee_percent).replace(".", ","))
  const [fixed, setFixed] = useState(centsToInput(r.platform_fee_fixed_cents))
  const [min, setMin] = useState(centsToInput(r.min_amount_cents))
  const [max, setMax] = useState(centsToInput(r.max_amount_cents))
  const [rail, setRail] = useState(r.rail)
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    try {
      const feeN = parseFloat(fee.replace(",", "."))
      if (!Number.isFinite(feeN) || feeN < 0 || feeN >= 100) throw new Error("Taxa em %, de 0 a 99,99")
      const body: Record<string, unknown> = {
        platform_fee_percent: feeN,
        platform_fee_fixed_cents: inputToCents(fixed) ?? 0,
        min_amount_cents: inputToCents(min) ?? 0,
        max_amount_cents: inputToCents(max),
      }
      if (rail !== r.rail) {
        const ok = window.confirm(
          `Trocar o trilho de ${r.flow_type}?\n\nDe: ${RAILS[r.rail] ?? r.rail}\nPara: ${RAILS[rail] ?? rail}\n\n` +
            "Isso muda por onde o dinheiro dos PEDIDOS NOVOS passa. Pedidos em andamento terminam no trilho antigo."
        )
        if (!ok) { setRail(r.rail); return }
        body.rail = rail
        body.confirm_rail_change = r.flow_type
      }
      await api(`/api/admin/fiscal/routes/${encodeURIComponent(r.flow_type)}`, { method: "PUT", body: JSON.stringify(body) })
      say(true, `Rota ${r.flow_type} salva.`)
      onSaved()
    } catch (err) {
      say(false, errMsg(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="py-3">
      <div className="flex flex-wrap items-baseline gap-2 text-sm">
        <strong>{r.flow_type}</strong>
        <span className="text-[11px] text-[#9A938A]">{r.revenue_stream}{r.own_revenue ? " · receita própria" : ""}</span>
      </div>
      <div className="mt-2 grid grid-cols-2 items-end gap-3 sm:grid-cols-[1.6fr_repeat(4,1fr)_auto]">
        <TabloidField label="Trilho">
          <TabloidSelect value={rail} onChange={(e) => setRail(e.target.value)} disabled={r.own_revenue}>
            {Object.entries(RAILS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </TabloidSelect>
        </TabloidField>
        <TabloidField label="Taxa (%)"><TabloidInput value={fee} onChange={(e) => setFee(e.target.value)} /></TabloidField>
        <TabloidField label="Fixo (R$)"><TabloidInput value={fixed} onChange={(e) => setFixed(e.target.value)} /></TabloidField>
        <TabloidField label="Mínimo (R$)"><TabloidInput value={min} onChange={(e) => setMin(e.target.value)} /></TabloidField>
        <TabloidField label="Máximo (R$)"><TabloidInput value={max} onChange={(e) => setMax(e.target.value)} placeholder="sem teto" /></TabloidField>
        <button type="button" className={`${TABLOID_OUTLINE_ACTION_CLASSES} col-span-2 sm:col-span-1`} disabled={saving} onClick={save}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Salvar
        </button>
      </div>
    </div>
  )
}
