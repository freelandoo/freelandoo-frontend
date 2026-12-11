"use client"

// Habitualidade do vendedor pessoa física (Projeto B, fatia B9 — master §11). Admin, pt-only.
// Mostra quem vendeu como CPF acima do limite do mês (lido do livro fiscal), deixa mudar os
// limites e ligar o aviso ao vendedor, e varre o mês na hora. CPF sempre mascarado aqui.

import { useEffect, useState } from "react"
import { Loader2, RefreshCw, Save } from "lucide-react"
import { getToken } from "@/lib/auth"
import { TabloidField, TabloidInput, TABLOID_ACTION_CLASSES } from "@/components/tabloide"

export type Habituality = {
  settings: { maxSalesMonth: number; maxAmountCents: number; notifySeller: boolean; needsAccountant: boolean }
  personSellers: number
  near: number
  flagged: {
    sellerDocMasked: string | null
    sellerUserId: string | null
    sellerName: string | null
    sales: number
    grossCents: number
    reasons: ("sales" | "amount")[]
    notifiedAt: string | null
  }[]
}

const BOX = "border-2 border-[#0B0B0D] bg-[#0b0804] p-3"
const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
const REASON: Record<string, string> = { sales: "vendas", amount: "valor" }

async function send(url: string, method: "PUT" | "POST", body?: unknown) {
  const token = getToken()
  const res = await fetch(url, {
    method,
    cache: "no-store",
    headers: { "content-type": "application/json", Authorization: token ? `Bearer ${token}` : "" },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const d = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (!res.ok) throw new Error(String(d.message || d.error || `HTTP ${res.status}`))
  return d
}

export default function FiscalHabitualityPanel({
  ym,
  data,
  reload,
  say,
}: {
  ym: string
  data: Habituality
  reload: () => void
  say: (ok: boolean, msg: string) => void
}) {
  const S = data.settings
  const [maxSales, setMaxSales] = useState(String(S.maxSalesMonth))
  const [maxReais, setMaxReais] = useState((S.maxAmountCents / 100).toFixed(2).replace(".", ","))
  const [busy, setBusy] = useState<"" | "save" | "notify" | "scan">("")
  useEffect(() => {
    setMaxSales(String(S.maxSalesMonth))
    setMaxReais((S.maxAmountCents / 100).toFixed(2).replace(".", ","))
  }, [S.maxSalesMonth, S.maxAmountCents])

  const month = `${ym.slice(0, 4)}-${ym.slice(4)}`

  async function save() {
    const sales = Number(maxSales)
    const cents = Math.round(Number(maxReais.replace(/\./g, "").replace(",", ".")) * 100)
    if (!Number.isInteger(sales) || sales < 1) return say(false, "Vendas por mês: número inteiro a partir de 1")
    if (!Number.isFinite(cents) || cents < 100) return say(false, "Valor por mês: a partir de R$ 1,00")
    setBusy("save")
    try {
      await send("/api/admin/fiscal/habitualidade", "PUT", { maxSalesMonth: sales, maxAmountCents: cents })
      say(true, "Limites gravados")
      reload()
    } catch (err) {
      say(false, err instanceof Error ? err.message : "Erro ao gravar")
    } finally {
      setBusy("")
    }
  }

  async function toggleNotify() {
    const next = !S.notifySeller
    if (next && !window.confirm("Ligar o aviso? Quem passar do limite recebe uma notificação dizendo que pode precisar formalizar (MEI). Os limites ainda são provisórios até o contador confirmar.")) return
    setBusy("notify")
    try {
      await send("/api/admin/fiscal/habitualidade", "PUT", { notifySeller: next })
      say(true, next ? "Aviso ao vendedor ligado" : "Aviso ao vendedor desligado")
      reload()
    } catch (err) {
      say(false, err instanceof Error ? err.message : "Erro ao gravar")
    } finally {
      setBusy("")
    }
  }

  async function scan() {
    setBusy("scan")
    try {
      const r = (await send(`/api/admin/fiscal/habitualidade/varrer?month=${month}`, "POST")) as { saved?: number; notified?: number }
      say(true, `Varredura: ${r.saved ?? 0} alerta(s) gravado(s), ${r.notified ?? 0} aviso(s) enviado(s)`)
      reload()
    } catch (err) {
      say(false, err instanceof Error ? err.message : "Erro ao varrer")
    } finally {
      setBusy("")
    }
  }

  return (
    <>
      <h3 className="mt-5 text-sm font-bold">Habitualidade de vendedor pessoa física</h3>
      <p className="mt-1 text-[11px] text-[#9A938A]">
        Quem vende por R$ como pessoa física e passa de {S.maxSalesMonth} vendas ou {brl(S.maxAmountCents)} no mês pode estar
        vendendo com habitualidade e precisar formalizar (MEI). A plataforma responde junto se não avisar (LC 214, art. 22).
        {S.needsAccountant && <span className="text-[#F2B705]"> Limites provisórios: confirmar com o contador.</span>}
      </p>
      <div className="mt-2 flex flex-wrap gap-2 text-xs">
        <span className="border-2 border-[#0B0B0D] bg-[#0b0804] px-2 py-1">Vendedores PF no mês: <strong>{data.personSellers}</strong></span>
        <span className={`border-2 border-[#0B0B0D] px-2 py-1 ${data.flagged.length ? "bg-[#3B1D1D]" : "bg-[#0b0804]"}`}>
          Acima do limite: <strong>{data.flagged.length}</strong>
        </span>
        <span className={`border-2 border-[#0B0B0D] px-2 py-1 ${data.near ? "bg-[#3B2A10]" : "bg-[#0b0804]"}`}>
          Perto (80%): <strong>{data.near}</strong>
        </span>
        <span className="border-2 border-[#0B0B0D] bg-[#0b0804] px-2 py-1">
          Aviso ao vendedor: <strong>{S.notifySeller ? "ligado" : "desligado"}</strong>
        </span>
      </div>

      {data.flagged.length > 0 && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead className="text-[#9A938A]">
              <tr>
                <th className="py-1 pr-2">Vendedor</th>
                <th className="py-1 pr-2">CPF</th>
                <th className="py-1 pr-2 text-right">Vendas</th>
                <th className="py-1 pr-2 text-right">Valor</th>
                <th className="py-1 pr-2">Passou de</th>
                <th className="py-1">Avisado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A241C]">
              {data.flagged.map((f) => (
                <tr key={f.sellerDocMasked ?? f.sellerUserId ?? f.grossCents}>
                  <td className="py-1.5 pr-2">{f.sellerName || (f.sellerUserId ? "—" : "sem conta de recebimento")}</td>
                  <td className="py-1.5 pr-2 font-mono">{f.sellerDocMasked || "—"}</td>
                  <td className="py-1.5 pr-2 text-right">{f.sales}</td>
                  <td className="py-1.5 pr-2 text-right whitespace-nowrap font-bold">{brl(f.grossCents)}</td>
                  <td className="py-1.5 pr-2">{f.reasons.map((r) => REASON[r] ?? r).join(" e ")}</td>
                  <td className="py-1.5">{f.notifiedAt ? new Date(f.notifiedAt).toLocaleDateString("pt-BR") : "não"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className={`${BOX} mt-3 grid grid-cols-1 items-end gap-3 sm:grid-cols-[140px_160px_auto_auto_auto]`}>
        <TabloidField label="Vendas por mês (acima de)">
          <TabloidInput inputMode="numeric" value={maxSales} onChange={(e) => setMaxSales(e.target.value)} />
        </TabloidField>
        <TabloidField label="Valor por mês (acima de, R$)">
          <TabloidInput inputMode="decimal" value={maxReais} onChange={(e) => setMaxReais(e.target.value)} />
        </TabloidField>
        <button type="button" className={TABLOID_ACTION_CLASSES} disabled={!!busy} onClick={save}>
          {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Gravar limites
        </button>
        <button type="button" className={TABLOID_ACTION_CLASSES} disabled={!!busy} onClick={toggleNotify}>
          {busy === "notify" && <Loader2 className="h-4 w-4 animate-spin" />} {S.notifySeller ? "Desligar aviso" : "Ligar aviso"}
        </button>
        <button type="button" className={TABLOID_ACTION_CLASSES} disabled={!!busy} onClick={scan}>
          {busy === "scan" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Varrer o mês
        </button>
      </div>
      <p className="mt-1 text-[11px] text-[#9A938A]">
        A varredura roda sozinha de hora em hora no mês corrente; o aviso sai uma vez por mês para cada vendedor.
      </p>
    </>
  )
}
