"use client"

// Admin — garantia de 8 dias (trilho de custódia, A5). Fila mínima: contestações para decidir e garantias que
// não andaram (o gateway falhou ou a garantia ainda não existe lá). Decidir = liberar ao vendedor ou devolver ao
// comprador; a ordem sai na hora e, se o gateway falhar, a varredura repete sozinha.
// Tela interna do admin: sem i18n (regra do projeto).

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { AlertTriangle, Loader2, RefreshCw, ShieldAlert } from "lucide-react"
import { PageBackLink } from "@/components/tabloide/PageBackLink"
import { getPublicBackendUrl } from "@/lib/backend-public"
import { cn } from "@/lib/utils"

type Item = {
  id_hold: number
  flow_type: string
  source_id: string
  amount_cents: number
  platform_fee_cents: number
  status: "HELD" | "DISPUTED" | "RELEASED" | "REFUNDED"
  release_at: string
  created_at: string
  dispute_opened_at: string | null
  dispute_reason: string | null
  seller_response_due_at: string | null
  seller_response: string | null
  seller_responded_at: string | null
  decision: "RELEASE" | "REFUND" | null
  decided_at: string | null
  decision_note: string | null
  buyer_name: string | null
  seller_name: string | null
  asaas_payment_id: string
  attempts: number
  last_error: string | null
  seller_response_late: boolean
  alert_d1: boolean
  alert_expiry: boolean
  can_decide: boolean
}

const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—")

async function api(path: string, init?: RequestInit) {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null
  const res = await fetch(`${getPublicBackendUrl()}/admin/garantias${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    cache: "no-store",
  })
  const data = await res.json().catch(() => null)
  return { ok: res.ok, status: res.status, data }
}

export default function AdminGarantiasPage() {
  const router = useRouter()
  const [items, setItems] = useState<Item[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const r = await api("")
      if (r.status === 401) { router.push("/login?next=/admin/garantias"); return }
      if (r.status === 403) { router.push("/"); return }
      if (!r.ok) throw new Error(r.data?.error || "Falha ao carregar a fila.")
      setItems((r.data?.items || []) as Item[])
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => { void load() }, [load])

  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8">
        <PageBackLink href="/admin" />
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ShieldAlert className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-2xl font-semibold">Garantias e contestações</h1>
              <p className="text-sm text-muted-foreground">
                Dinheiro de terceiros em garantia na conta de recebimento do vendedor. Contestação aberta segura a
                liberação do dia 8 até a decisão.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="fl-sharp inline-flex items-center gap-2 border-2 border-foreground px-3 py-2 text-xs font-bold uppercase"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} /> Atualizar
          </button>
        </div>

        {error && <p className="border-2 border-destructive p-3 text-sm font-bold text-destructive">{error}</p>}
        {!items && !error && <Loader2 className="h-6 w-6 animate-spin text-primary" />}
        {items && items.length === 0 && (
          <p className="border-2 border-foreground/20 p-4 text-sm text-muted-foreground">Nada na fila.</p>
        )}
        {items?.map((it) => <QueueItem key={it.id_hold} it={it} onDone={load} />)}
      </main>
    </div>
  )
}

function QueueItem({ it, onDone }: { it: Item; onDone: () => void }) {
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState<null | "RELEASE" | "REFUND">(null)
  const [msg, setMsg] = useState<string | null>(null)

  const decide = async (decision: "RELEASE" | "REFUND") => {
    const what = decision === "RELEASE" ? "LIBERAR ao vendedor" : "DEVOLVER ao comprador (estorno)"
    if (!window.confirm(`${what} ${brl(it.amount_cents)}? Não dá para desfazer.`)) return
    setBusy(decision)
    setMsg(null)
    try {
      const r = await api(`/${it.id_hold}/decidir`, { method: "POST", body: JSON.stringify({ decision, note }) })
      if (!r.ok) throw new Error(r.data?.error || "Falha ao decidir.")
      setMsg(r.data?.executed ? "Feito." : `Decisão gravada; o gateway falhou (${r.data?.error}). A varredura tenta de novo em 30 min.`)
      onDone()
    } catch (e) {
      setMsg((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const tag = it.status === "DISPUTED" ? (it.decision ? `Decidida: ${it.decision === "RELEASE" ? "liberar" : "estornar"} (pendente no gateway)` : "Contestação aberta") : "Garantia vencida sem liberar"

  return (
    <section className={cn("fl-sharp flex flex-col gap-3 border-2 p-4 text-sm", it.alert_expiry ? "border-destructive" : it.alert_d1 ? "border-[#F2B705]" : "border-foreground/30")}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xl font-bold">{brl(it.amount_cents)}</span>
        <span className="text-xs font-bold uppercase">{tag}</span>
      </div>
      {(it.alert_expiry || it.alert_d1) && (
        <p className="flex items-center gap-2 text-xs font-bold text-destructive">
          <AlertTriangle className="h-4 w-4" />
          {it.alert_expiry
            ? "CRÍTICO: perto do vencimento da garantia no gateway (lá ela libera sozinha). Decida já."
            : "Passou do D-1 sem decisão."}
        </p>
      )}
      <dl className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
        <div><dt className="inline text-muted-foreground">Fluxo: </dt><dd className="inline">{it.flow_type} #{it.source_id}</dd></div>
        <div><dt className="inline text-muted-foreground">Cobrança: </dt><dd className="inline font-mono">{it.asaas_payment_id}</dd></div>
        <div><dt className="inline text-muted-foreground">Comprador: </dt><dd className="inline">{it.buyer_name || "—"}</dd></div>
        <div><dt className="inline text-muted-foreground">Vendedor: </dt><dd className="inline">{it.seller_name || "—"}</dd></div>
        <div><dt className="inline text-muted-foreground">Pago em: </dt><dd className="inline">{when(it.created_at)}</dd></div>
        <div><dt className="inline text-muted-foreground">Liberação (dia 8): </dt><dd className="inline">{when(it.release_at)}</dd></div>
        <div><dt className="inline text-muted-foreground">Comissão: </dt><dd className="inline">{brl(it.platform_fee_cents)}</dd></div>
        {it.attempts > 0 && <div><dt className="inline text-muted-foreground">Tentativas: </dt><dd className="inline">{it.attempts}</dd></div>}
      </dl>
      {it.last_error && <p className="border-l-4 border-destructive pl-2 text-xs font-mono">{it.last_error}</p>}
      {it.dispute_reason && (
        <div>
          <p className="text-xs font-bold uppercase text-muted-foreground">Comprador ({when(it.dispute_opened_at)})</p>
          <p>{it.dispute_reason}</p>
        </div>
      )}
      {it.status === "DISPUTED" && (
        <div>
          <p className="text-xs font-bold uppercase text-muted-foreground">
            Vendedor {it.seller_responded_at ? `(${when(it.seller_responded_at)})` : `(prazo ${when(it.seller_response_due_at)})`}
            {it.seller_response_late && " — fora do prazo"}
          </p>
          <p>{it.seller_response || <span className="text-muted-foreground">Sem resposta.</span>}</p>
        </div>
      )}
      {it.can_decide && (
        <div className="flex flex-col gap-2">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            placeholder="Nota da decisão (opcional, fica no registro)"
            className="fl-sharp border-2 border-foreground/30 bg-transparent p-2 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!!busy} onClick={() => void decide("RELEASE")} className="fl-sharp border-2 border-foreground bg-[#2FB67C] px-3 py-2 text-xs font-bold uppercase text-black disabled:opacity-50">
              {busy === "RELEASE" ? "Liberando..." : "Liberar ao vendedor"}
            </button>
            <button type="button" disabled={!!busy} onClick={() => void decide("REFUND")} className="fl-sharp border-2 border-foreground bg-[#D6453D] px-3 py-2 text-xs font-bold uppercase text-white disabled:opacity-50">
              {busy === "REFUND" ? "Estornando..." : "Devolver ao comprador"}
            </button>
          </div>
        </div>
      )}
      {msg && <p className="text-xs font-bold">{msg}</p>}
    </section>
  )
}
