"use client"

// Admin — venda de personagens do Meu Mundo por R$ (Projeto A, fatia A8 / V7 do plano do Meu Mundo).
//  • Faixa e taxa vigentes: a do jogo (regra) cortada pela rota do fluxo `mm_char_sale` (editada no painel Fiscal).
//  • Revisão (D13): anúncio com preço acima de 3× a mediana da espécie só pode ser comprado depois de aprovado.
//  • Estornos depois da garantia: o personagem fica travado com o comprador até decidir devolver ao vendedor ou
//    deixar com o comprador. Cada decisão pede confirmação e só vale uma vez.
// As contestações dentro da garantia ficam em /admin/garantias. Tela interna do admin: sem i18n (regra do projeto).

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2, RefreshCw } from "lucide-react"
import { PageBackLink } from "@/components/tabloide/PageBackLink"
import { getToken } from "@/lib/auth"
import { getCharSaleAdmin, postCharSaleChargeback, postCharSaleReview, type CharSaleAdmin, type CharSaleAdminParty, type CharSalePublicChar } from "@/features/meu-mundo/data"

const brl = (c: number | null | undefined) => (c == null ? "—" : (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }))
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—")
const who = (p: CharSaleAdminParty) => [p.nick, p.name].filter(Boolean).join(" · ") || "—"
const charLine = (c: CharSalePublicChar) => [c.petName, c.species, c.serialText].filter(Boolean).join(" · ")

export default function AdminVendaPersonagensPage() {
  const router = useRouter()
  const [data, setData] = useState<CharSaleAdmin | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    const token = getToken()
    if (!token) { router.push("/login?next=/admin/venda-personagens"); return }
    setLoading(true)
    setError(null)
    const r = await getCharSaleAdmin(token)
    setLoading(false)
    if (r.ok) { setData(r.data); return }
    if (r.status === 401) { router.push("/login?next=/admin/venda-personagens"); return }
    if (r.status === 403) { router.push("/"); return }
    setError(r.error || "Falha ao carregar.")
  }, [router])

  useEffect(() => { void load() }, [load])

  const review = async (id: string, approve: boolean) => {
    if (!window.confirm(approve ? "Aprovar o anúncio? Ele passa a poder ser comprado." : "Recusar o anúncio? Ele é cancelado e o personagem volta a ser só do vendedor.")) return
    const token = getToken()
    if (!token) return
    setBusy(id)
    const r = await postCharSaleReview(token, id, approve)
    setBusy(null)
    if (!r.ok) { setError(r.error); return }
    void load()
  }
  const decide = async (id: string, decision: "return" | "keep") => {
    if (!window.confirm(decision === "return"
      ? "Devolver o personagem ao vendedor? Fica registrado na certidão como troca do admin. Não dá para desfazer."
      : "Deixar o personagem com o comprador e destravar? Não dá para desfazer.")) return
    const token = getToken()
    if (!token) return
    setBusy(id)
    const r = await postCharSaleChargeback(token, id, decision)
    setBusy(null)
    if (!r.ok) { setError(r.error); return }
    void load()
  }

  const rt = data?.rules.route
  return (
    <main className="container mx-auto max-w-5xl space-y-6 px-4 py-8">
      <PageBackLink href="/admin" />
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black uppercase">Venda de personagens (R$)</h1>
          <p className="text-sm text-muted-foreground">Falling Tails: faixa vigente, anúncios em revisão e estornos depois da garantia.</p>
        </div>
        <button type="button" onClick={() => void load()} className="fl-sharp flex items-center gap-1.5 border-2 border-foreground px-3 py-1.5 text-xs font-bold uppercase">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Atualizar
        </button>
      </header>

      {error ? <div className="fl-sharp border-2 border-red-600 bg-red-50 p-3 text-sm text-red-800">{error}</div> : null}

      {data ? (
        <>
          <section className="fl-sharp border-2 border-foreground/30 p-4">
            <h2 className="mb-2 text-sm font-black uppercase">Faixa e taxa</h2>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm md:grid-cols-4">
              <div><dt className="text-muted-foreground">Aceita no Pix</dt><dd className="font-bold">{brl(data.rules.payMinCents)} a {brl(data.rules.payMaxCents)}</dd></div>
              <div><dt className="text-muted-foreground">Regra do jogo</dt><dd>{brl(data.rules.game.priceMinCents)} a {brl(data.rules.game.priceMaxCents)}</dd></div>
              <div><dt className="text-muted-foreground">Comissão (rota)</dt><dd>{rt ? `${rt.feePercent}%${rt.feeFixedCents ? ` + ${brl(rt.feeFixedCents)}` : ""}` : "sem rota"}</dd></div>
              <div><dt className="text-muted-foreground">Trilho · garantia</dt><dd>{rt ? `${rt.rail || "—"} · ${rt.releaseDays ?? "—"} dias` : "—"}</dd></div>
            </dl>
            {data.rules.payMinCents > data.rules.game.priceMinCents ? (
              <p className="mt-2 text-xs text-[#F2B705]">A rota tem mínimo maior que a regra do jogo: a aba de venda já não deixa anunciar abaixo de {brl(data.rules.payMinCents)}.</p>
            ) : null}
            <p className="mt-2 text-xs text-muted-foreground">
              Taxa, mínimo e máximo do fluxo <code>mm_char_sale</code> se editam em <Link href="/administracao/fiscal" className="font-bold underline">Fiscal</Link>. Contestações dentro da garantia: <Link href="/admin/garantias" className="font-bold underline">Garantias</Link>.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-black uppercase">Anúncios em revisão ({data.review.length})</h2>
            {data.review.length === 0 ? <p className="text-sm text-muted-foreground">Nada para revisar.</p> : (
              <ul className="space-y-2">
                {data.review.map((r) => (
                  <li key={r.id} className="fl-sharp flex flex-wrap items-center justify-between gap-3 border-2 border-foreground/30 p-3">
                    <div className="text-sm">
                      <div className="font-bold">{charLine(r.character)}</div>
                      <div className="text-muted-foreground">Vendedor: {who(r.seller)} · anunciado {when(r.createdAt)}</div>
                      <div>Preço <b>{brl(r.priceCents)}</b> · mediana da espécie {brl(r.medianCents)}{r.medianCents ? ` (${(r.priceCents / r.medianCents).toFixed(1)}×)` : ""}</div>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" disabled={busy === r.id} onClick={() => void review(r.id, true)} className="fl-sharp border-2 border-foreground bg-[#F2B705] px-3 py-1 text-sm font-bold text-black disabled:opacity-50">Aprovar</button>
                      <button type="button" disabled={busy === r.id} onClick={() => void review(r.id, false)} className="fl-sharp border-2 border-foreground bg-transparent px-3 py-1 text-sm font-bold disabled:opacity-50">Recusar</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-black uppercase">Estornos depois da garantia ({data.chargebacks.length})</h2>
            {data.chargebacks.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum personagem travado por estorno.</p> : (
              <ul className="space-y-2">
                {data.chargebacks.map((o) => (
                  <li key={o.id} className="fl-sharp flex flex-wrap items-center justify-between gap-3 border-2 border-destructive p-3">
                    <div className="text-sm">
                      <div className="font-bold">{charLine(o.character)} · {brl(o.priceCents)}</div>
                      <div className="text-muted-foreground">Comprador: {who(o.buyer)} · Vendedor: {who(o.seller)}</div>
                      <div className="text-muted-foreground">Pago {when(o.paidAt)} · estornado {when(o.updatedAt)} · pedido {o.id.slice(0, 8)}</div>
                      {!o.withBuyer ? <div className="text-xs font-bold text-destructive">O personagem não está mais com o comprador: só dá para deixar.</div> : null}
                    </div>
                    <div className="flex gap-2">
                      <button type="button" disabled={busy === o.id || !o.withBuyer} onClick={() => void decide(o.id, "return")} className="fl-sharp border-2 border-foreground bg-[#F2B705] px-3 py-1 text-sm font-bold text-black disabled:opacity-50">Devolver ao vendedor</button>
                      <button type="button" disabled={busy === o.id} onClick={() => void decide(o.id, "keep")} className="fl-sharp border-2 border-foreground bg-transparent px-3 py-1 text-sm font-bold disabled:opacity-50">Deixar com o comprador</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </main>
  )
}
