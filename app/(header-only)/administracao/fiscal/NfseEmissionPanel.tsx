"use client"

// Emissão automática de NFS-e pelo Emissor Nacional (Projeto B, fatia B11; mig 747). Admin, pt-only.
// Mostra a chave (nasce desligada), o ambiente, o que falta (prestador, certificado A1, códigos de serviço),
// o formulário do prestador, a nota de teste em homologação e o botão de varrer agora.
// A exportação manual para o contador (B6) continua logo abaixo, na mesma aba.

import { useCallback, useEffect, useState } from "react"
import { Loader2, Power, RefreshCw, Save, FlaskConical } from "lucide-react"
import { getToken } from "@/lib/auth"
import { TabloidField, TabloidInput, TabloidSelect, TABLOID_ACTION_CLASSES, TABLOID_OUTLINE_ACTION_CLASSES } from "@/components/tabloide"

type Item = { code: string; label: string }
type Issuer = {
  cnpj: string | null
  cnpj_source: "issuer" | "accounting" | null
  im: string | null
  legal_name: string | null
  municipio_ibge: string | null
  op_simp_nac: string
  reg_ap_trib_sn: string | null
  reg_esp_trib: string
  iss_aliquota_pct: number | null
  tot_trib_sn_pct: number | null
  serie_homologacao: string
  serie_producao: string
  needs_accountant: boolean
}
export type EmissionStatus = {
  on: boolean
  sweeperActive: boolean
  ready: boolean
  blocking: Item[]
  warnings: Item[]
  ambiente: "homologacao" | "producao"
  baseUrl: string
  signAlg: string
  issuer: Issuer
  certificate: { configured: boolean; ok: boolean; cnpj: string | null; notAfter: string | null; subject: string | null; error: string | null }
  counts: { pending_ready: number; retrying: number; errors: number; issued_api: number; cancel_pending: number; cancel_errors: number }
}
type TestResult = {
  ok: boolean
  dpsId: string
  accessKey?: string
  number?: string
  error?: string
  canceled?: boolean
  cancelError?: string
}

const BOX = "border-2 border-[#0B0B0D] bg-[#0b0804] p-3"
const OP_SIMP: Record<string, string> = { "1": "Não optante", "2": "MEI", "3": "ME/EPP (Simples)" }
const REG_AP: Record<string, string> = {
  "1": "Tributos federais e ISS pelo Simples",
  "2": "Federais pelo Simples, ISS por fora",
  "3": "Federais e ISS por fora do Simples",
}
const REG_ESP: Record<string, string> = {
  "0": "Nenhum",
  "1": "Ato cooperado",
  "2": "Estimativa",
  "3": "Microempresa municipal",
  "4": "Notário ou registrador",
  "5": "Profissional autônomo",
  "6": "Sociedade de profissionais",
  "9": "Outros",
}

async function call<T>(url: string, method: "GET" | "PUT" | "POST" = "GET", body?: unknown): Promise<T> {
  const token = getToken()
  const res = await fetch(url, {
    method,
    cache: "no-store",
    headers: { "content-type": "application/json", Authorization: token ? `Bearer ${token}` : "" },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const d = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (!res.ok) {
    const list = Array.isArray(d.blocking) ? ` Falta: ${(d.blocking as Item[]).map((b) => b.label).join("; ")}.` : ""
    throw new Error(String(d.message || d.error || `HTTP ${res.status}`) + list)
  }
  return d as T
}

const fmtCnpj = (d: string | null) => (d && d.length === 14 ? d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5") : d || "—")
const pctInput = (n: number | null) => (n == null ? "" : String(n).replace(".", ","))

export default function NfseEmissionPanel({ say, onChanged }: { say: (ok: boolean, msg: string) => void; onChanged: () => void }) {
  const [st, setSt] = useState<EmissionStatus | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [form, setForm] = useState<Record<string, string | boolean>>({})
  const [testDoc, setTestDoc] = useState("")
  const [testName, setTestName] = useState("")
  const [testCancel, setTestCancel] = useState(true)
  const [testOut, setTestOut] = useState<TestResult | null>(null)

  const fill = useCallback((s: EmissionStatus) => {
    setSt(s)
    const i = s.issuer
    setForm({
      cnpj: i.cnpj_source === "issuer" ? i.cnpj || "" : "",
      im: i.im || "",
      legal_name: i.legal_name || "",
      municipio_ibge: i.municipio_ibge || "",
      op_simp_nac: i.op_simp_nac || "3",
      reg_ap_trib_sn: i.reg_ap_trib_sn || "1",
      reg_esp_trib: i.reg_esp_trib || "0",
      iss_aliquota_pct: pctInput(i.iss_aliquota_pct),
      tot_trib_sn_pct: pctInput(i.tot_trib_sn_pct),
      serie_homologacao: i.serie_homologacao,
      serie_producao: i.serie_producao,
      confirmed: !i.needs_accountant,
    })
  }, [])

  const load = useCallback(() => {
    call<EmissionStatus>("/api/admin/fiscal/nfse/emissao").then(fill).catch((err) => say(false, err.message))
  }, [fill]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load])

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key)
    try {
      await fn()
    } catch (err) {
      say(false, (err as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const saveIssuer = () =>
    run("issuer", async () => {
      const f = form
      const s = await call<EmissionStatus>("/api/admin/fiscal/nfse/emissao/prestador", "PUT", {
        cnpj: f.cnpj || null,
        im: f.im || null,
        legal_name: f.legal_name || null,
        municipio_ibge: f.municipio_ibge || null,
        op_simp_nac: f.op_simp_nac,
        reg_ap_trib_sn: f.op_simp_nac === "3" ? f.reg_ap_trib_sn : null,
        reg_esp_trib: f.reg_esp_trib,
        iss_aliquota_pct: f.iss_aliquota_pct || null,
        tot_trib_sn_pct: f.tot_trib_sn_pct || null,
        serie_homologacao: f.serie_homologacao,
        serie_producao: f.serie_producao,
        needs_accountant: !f.confirmed,
      })
      fill(s)
      say(true, "Dados do prestador salvos.")
    })

  const toggle = () =>
    run("switch", async () => {
      if (!st) return
      const on = !st.on
      const msg = on
        ? `Ligar a emissão automática? Em produção, as notas pendentes com documento passam a ser emitidas na prefeitura de verdade a cada 5 minutos (ambiente atual: ${st.ambiente}).`
        : "Desligar a emissão automática? As notas voltam a depender só da exportação para o contador."
      if (!window.confirm(msg)) return
      fill(await call<EmissionStatus>("/api/admin/fiscal/nfse/emissao/chave", "PUT", { on }))
      say(true, on ? "Emissão automática LIGADA." : "Emissão automática desligada.")
      onChanged()
    })

  const sweepNow = () =>
    run("sweep", async () => {
      const r = await call<{ skipped?: string; issued?: number; rejected?: number; retry?: number; canceled?: number }>(
        "/api/admin/fiscal/nfse/emissao/varrer",
        "POST"
      )
      if (r.skipped) {
        const why: Record<string, string> = { off: "a chave está desligada", homologacao: "em homologação a varredura não roda (use a nota de teste)", not_ready: "faltam dados", locked: "outra varredura está rodando" }
        say(false, `Nada feito: ${why[r.skipped] ?? r.skipped}.`)
      } else {
        say(true, `Varredura: ${r.issued ?? 0} emitida(s), ${r.rejected ?? 0} com erro, ${r.retry ?? 0} para tentar de novo, ${r.canceled ?? 0} cancelada(s).`)
      }
      load()
      onChanged()
    })

  const emitTest = () =>
    run("test", async () => {
      setTestOut(null)
      const r = await call<TestResult>("/api/admin/fiscal/nfse/emissao/teste", "POST", {
        takerDoc: testDoc || null,
        takerName: testName || null,
        cancel: testCancel,
      })
      setTestOut(r)
      say(r.ok, r.ok ? `Nota de teste nº ${r.number ?? "?"} emitida em homologação.` : `A Sefin recusou a nota de teste: ${r.error}`)
    })

  if (!st) {
    return (
      <section className={`${BOX} mt-3`}>
        <p className="flex items-center gap-2 text-sm text-[#9A938A]"><Loader2 className="h-4 w-4 animate-spin" /> Carregando emissão automática…</p>
      </section>
    )
  }

  const set = (k: string) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const c = st.counts
  return (
    <section className={`${BOX} mt-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="fl-display text-base">Emissão automática (Emissor Nacional)</h3>
        <div className="flex flex-wrap gap-2 text-[11px]">
          <span className={`border-2 border-[#0B0B0D] px-2 py-0.5 ${st.on ? "bg-[#1D3B26]" : "bg-[#3B2E10] text-[#F2B705]"}`}>
            chave {st.on ? "LIGADA" : "desligada"}
          </span>
          <span className={`border-2 border-[#0B0B0D] px-2 py-0.5 ${st.ambiente === "producao" ? "bg-[#3B1D1D]" : "bg-[#15120E]"}`}>
            {st.ambiente === "producao" ? "PRODUÇÃO" : "homologação"}
          </span>
          <span className="border-2 border-[#0B0B0D] bg-[#15120E] px-2 py-0.5">
            {st.sweeperActive ? "varredura ativa (5 min)" : "varredura parada"}
          </span>
        </div>
      </div>
      <p className="mt-1 text-[11px] text-[#9A938A]">
        Com a chave ligada, em produção, as notas pendentes com CPF/CNPJ do tomador saem sozinhas pela API da Sefin
        Nacional; a recusa fica como Erro com a mensagem (corrija e reenvie) e o estorno total cancela a nota emitida.
        Notas já exportadas para o contador não são emitidas aqui.
      </p>

      {st.blocking.length > 0 && (
        <div className="mt-3 border-2 border-[#0B0B0D] bg-[#3B1D1D] px-3 py-2 text-sm">
          <strong>Falta para emitir:</strong>
          <ul className="mt-1 list-disc pl-5">{st.blocking.map((b) => <li key={b.code}>{b.label}</li>)}</ul>
        </div>
      )}
      {st.warnings.length > 0 && (
        <div className="mt-2 border-2 border-[#0B0B0D] bg-[#3B2A10] px-3 py-2 text-sm">
          <ul className="list-disc pl-5">{st.warnings.map((w) => <li key={w.code + w.label}>{w.label}</li>)}</ul>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <span className="border-2 border-[#0B0B0D] bg-[#15120E] px-2 py-1">Prontas para emitir: <strong>{c.pending_ready}</strong></span>
        <span className="border-2 border-[#0B0B0D] bg-[#15120E] px-2 py-1">Tentando de novo: <strong>{c.retrying}</strong></span>
        <span className="border-2 border-[#0B0B0D] bg-[#15120E] px-2 py-1">Com erro: <strong>{c.errors}</strong></span>
        <span className="border-2 border-[#0B0B0D] bg-[#15120E] px-2 py-1">Emitidas pela API: <strong>{c.issued_api}</strong></span>
        <span className="border-2 border-[#0B0B0D] bg-[#15120E] px-2 py-1">Cancelamento pendente/erro: <strong>{c.cancel_pending}/{c.cancel_errors}</strong></span>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={st.on ? TABLOID_OUTLINE_ACTION_CLASSES : TABLOID_ACTION_CLASSES} disabled={!!busy || (!st.on && !st.ready)} onClick={toggle}>
          {busy === "switch" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Power className="h-4 w-4" />} {st.on ? "Desligar emissão" : "Ligar emissão"}
        </button>
        <button type="button" className={TABLOID_OUTLINE_ACTION_CLASSES} disabled={!!busy || !st.on} onClick={sweepNow}>
          {busy === "sweep" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Varrer agora
        </button>
      </div>

      <h4 className="fl-display mt-4 text-sm">Certificado A1</h4>
      <p className="mt-1 text-xs">
        {st.certificate.configured
          ? st.certificate.ok
            ? <>Lido: CNPJ {fmtCnpj(st.certificate.cnpj)}, válido até {st.certificate.notAfter ? new Date(st.certificate.notAfter).toLocaleDateString("pt-BR") : "—"}.</>
            : <span className="text-[#F2B705]">Com problema: {st.certificate.error}</span>
          : <span className="text-[#F2B705]">Não configurado. Vai nas variáveis do servidor (NFSE_CERT_PFX_BASE64 e NFSE_CERT_PASSWORD), nunca aqui.</span>}
      </p>
      <p className="mt-1 text-[11px] text-[#9A938A]">Assinatura {st.signAlg.toUpperCase()} · {st.baseUrl}</p>

      <h4 className="fl-display mt-4 text-sm">Prestador (Freelandoo)</h4>
      <p className="mt-1 text-[11px] text-[#9A938A]">
        Município, inscrição municipal, regime e alíquotas vêm do contador.
        {st.issuer.cnpj_source === "accounting" && <> CNPJ vazio aqui: usando o da empresa do painel de contabilidade ({fmtCnpj(st.issuer.cnpj)}).</>}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <TabloidField label="CNPJ"><TabloidInput value={String(form.cnpj ?? "")} onChange={set("cnpj")} placeholder={st.issuer.cnpj_source === "accounting" ? fmtCnpj(st.issuer.cnpj) : "00.000.000/0001-00"} /></TabloidField>
        <TabloidField label="Inscrição municipal"><TabloidInput value={String(form.im ?? "")} onChange={set("im")} /></TabloidField>
        <TabloidField label="Município (IBGE, 7 díg.)"><TabloidInput value={String(form.municipio_ibge ?? "")} onChange={set("municipio_ibge")} placeholder="3550308" /></TabloidField>
        <TabloidField label="Razão social"><TabloidInput value={String(form.legal_name ?? "")} onChange={set("legal_name")} /></TabloidField>
        <TabloidField label="Situação no Simples">
          <TabloidSelect value={String(form.op_simp_nac ?? "3")} onChange={set("op_simp_nac")}>
            {Object.entries(OP_SIMP).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </TabloidSelect>
        </TabloidField>
        <TabloidField label="Apuração (ME/EPP)">
          <TabloidSelect value={String(form.reg_ap_trib_sn ?? "1")} onChange={set("reg_ap_trib_sn")} disabled={form.op_simp_nac !== "3"}>
            {Object.entries(REG_AP).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </TabloidSelect>
        </TabloidField>
        <TabloidField label="Regime especial">
          <TabloidSelect value={String(form.reg_esp_trib ?? "0")} onChange={set("reg_esp_trib")}>
            {Object.entries(REG_ESP).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </TabloidSelect>
        </TabloidField>
        <TabloidField label="Alíquota ISS % (pAliq)" hint="vazio = não informa">
          <TabloidInput value={String(form.iss_aliquota_pct ?? "")} onChange={set("iss_aliquota_pct")} placeholder="2,00" />
        </TabloidField>
        <TabloidField label="Alíquota Simples % na nota" hint="vazio = não informa">
          <TabloidInput value={String(form.tot_trib_sn_pct ?? "")} onChange={set("tot_trib_sn_pct")} placeholder="6,00" />
        </TabloidField>
        <TabloidField label="Série homologação"><TabloidInput value={String(form.serie_homologacao ?? "")} onChange={set("serie_homologacao")} /></TabloidField>
        <TabloidField label="Série produção"><TabloidInput value={String(form.serie_producao ?? "")} onChange={set("serie_producao")} /></TabloidField>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.confirmed === true} onChange={(e) => setForm((f) => ({ ...f, confirmed: e.target.checked }))} />
          Confirmado pelo contador
        </label>
        <button type="button" className={TABLOID_ACTION_CLASSES} disabled={!!busy} onClick={saveIssuer}>
          {busy === "issuer" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Salvar prestador
        </button>
      </div>

      <h4 className="fl-display mt-4 text-sm">Nota de teste (homologação)</h4>
      <p className="mt-1 text-[11px] text-[#9A938A]">
        Emite UMA nota de R$ 1,00 na produção restrita da Sefin, sem valor fiscal e sem mexer na fila. Só com
        NFSE_AMBIENTE=homologacao. O código de serviço é o da primeira categoria configurada.
      </p>
      <div className="mt-2 grid grid-cols-2 items-end gap-3 sm:grid-cols-[1fr_1fr_auto_auto]">
        <TabloidField label="CPF/CNPJ do tomador"><TabloidInput value={testDoc} onChange={(e) => setTestDoc(e.target.value)} /></TabloidField>
        <TabloidField label="Nome do tomador"><TabloidInput value={testName} onChange={(e) => setTestName(e.target.value)} /></TabloidField>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={testCancel} onChange={(e) => setTestCancel(e.target.checked)} /> Cancelar em seguida
        </label>
        <button type="button" className={TABLOID_OUTLINE_ACTION_CLASSES} disabled={!!busy || st.ambiente !== "homologacao" || !st.ready || !testDoc} onClick={emitTest}>
          {busy === "test" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FlaskConical className="h-4 w-4" />} Emitir nota de teste
        </button>
      </div>
      {testOut && (
        <div className={`mt-2 border-2 border-[#0B0B0D] px-3 py-2 text-xs ${testOut.ok ? "bg-[#1D3B26]" : "bg-[#3B1D1D]"}`}>
          {testOut.ok ? (
            <>
              Emitida nº <strong>{testOut.number ?? "?"}</strong> · chave <span className="break-all">{testOut.accessKey}</span>
              {testOut.canceled !== undefined && <div>{testOut.canceled ? "Cancelada em seguida." : `Cancelamento recusado: ${testOut.cancelError}`}</div>}
            </>
          ) : (
            <>Recusada: {testOut.error}</>
          )}
          <div className="text-[10px] text-[#9A938A]">DPS {testOut.dpsId}</div>
        </div>
      )}
    </section>
  )
}
