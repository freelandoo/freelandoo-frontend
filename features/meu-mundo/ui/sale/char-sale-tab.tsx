"use client"

// Venda de personagens por R$ (10/12/2026, V0) — aba "Meus personagens à venda" da plataforma games.
// Mostra os personagens do FREEZER (cápsula) com o que impede vender cada um. Só admin vê (o Meu Mundo é
// fechado) e o servidor responde 503 enquanto a flag MM_CHAR_SALE_ENABLED estiver desligada.
// V2: o dono anuncia com preço em R$, muda o preço e cancela. A compra pelo Mercado Pago é outra fatia (V4+).
// 11/12 (Alex: "igual a vitrine RA da Casa Views"): VITRINE de cards com o personagem em 3D girando e respirando
// (SlotShowcase, um motor só); tocar abre o PEDESTAL no Coliseu com anunciar/preço, e dali a RA na câmera.

import { useCallback, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import dynamic from "next/dynamic"
import { Loader2, Snowflake } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { getCharSaleMine, postCharSaleCancel, postCharSaleList, postCharSalePrice, type CharSaleBlock, type CharSaleCharacter, type CharSaleMine } from "../../data"
import type { BodyId } from "../../types"
import { speciesBody } from "../../characters/rules"
import { speciesName } from "../../characters/names"
import { PORTRAIT } from "../portraits"
import { CharRankTagOf } from "../kit/rank-seal"
import type { SlotShowcase } from "../../engine/slot-showcase"
import { CharAr, CharPedestal } from "./char-pedestal"

export const bodyOf = (c: { species: string; sex: string | null; stage: string }) =>
  (speciesBody(c.species, c.sex || "m", c.stage) as BodyId | null) ?? (speciesBody(c.species, c.sex || "m", "young") as BodyId | null)
export const portraitOf = (c: { species: string; sex: string | null; stage: string }) => {
  const body = bodyOf(c)
  return (body && PORTRAIT[body]) || PORTRAIT.sergio
}
export const pad2 = (n: number) => String(n).padStart(2, "0")

type Tr = (key: string, fallback?: string) => string

export const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)
/** "12,50" | "12.5" | "1.234,56" → centavos (null = inválido). */
export function reaisToCents(raw: string): number | null {
  const v = raw.trim().replace(/^R\$\s*/i, "")
  if (!v) return null
  const norm = v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v
  if (!/^\d+(\.\d{1,2})?$/.test(norm)) return null
  return Math.round(Number(norm) * 100)
}

/** O motivo da recusa, em texto. */
export function charSaleBlockText(code: CharSaleBlock, t: Tr): string {
  switch (code) {
    case "notCapsule": return t("csaleBlockNotCapsule", "Só personagem congelado no freezer pode ser vendido")
    case "final": return t("csaleBlockFinal", "Ele já morreu: fica só para a mistura")
    case "adminTest": return t("csaleBlockAdminTest", "Personagem de teste do admin não pode ser vendido")
    case "listed": return t("csaleBlockListed", "Já está anunciado")
    case "last": return t("csaleBlockLast", "Você não pode vender o seu último personagem")
    case "birth": return t("csaleBlockBirth", "Cadastre a sua data de nascimento no perfil")
    case "minor": return t("csaleBlockMinor", "Só maiores de 18 anos podem vender")
    case "cpf": return t("csaleBlockCpf", "Cadastre o seu CPF no perfil")
    case "verified": return t("csaleBlockVerified", "Só quem tem o selo verificado pode vender")
    case "openMax": return t("csaleBlockOpenMax", "Você já tem o máximo de anúncios abertos")
    case "warranty": return t("csaleBlockWarranty", "Comprado há pouco: fica travado até a garantia de 8 dias acabar")
    case "lockedDispute": return t("csaleBlockLockedDispute", "Travado por uma contestação de pagamento; a equipe vai decidir")
    default: return t("csaleBlockNotFound", "Personagem não encontrado")
  }
}

const SELLER_BLOCKS: CharSaleBlock[] = ["birth", "minor", "cpf", "verified"]

function CharSaleMineView({ accent }: { accent: string }) {
  const t = useTranslations("MeuMundo")
  const [data, setData] = useState<CharSaleMine | null>(null)
  const [state, setState] = useState<"loading" | "ready" | "off" | "error">("loading")
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const token = getToken()
    if (!token) { setState("error"); setError(null); return }
    const r = await getCharSaleMine(token)
    if (r.ok) { setData(r.data); setState("ready"); return }
    if (r.status === 503) { setState("off"); return }
    setError(r.error)
    setState("error")
  }, [])

  useEffect(() => { void load() }, [load])

  // vitrine: os personagens girando nos cards (um motor para todos)
  const [viewing, setViewing] = useState<string | null>(null)
  const [ar, setAr] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  useSlotShowcase(data?.characters.length ? data : null, !!viewing || !!ar)

  const [busy, setBusy] = useState<string | null>(null)
  const [draft, setDraft] = useState<Record<string, string>>({})
  const act = useCallback(async (id: string, run: (token: string) => ReturnType<typeof postCharSaleCancel>, done: string) => {
    const token = getToken()
    if (!token) return
    setBusy(id)
    const r = await run(token)
    setBusy(null)
    if (!r.ok) { toast.error(r.error); return }
    toast.success(done)
    setDraft((d) => { const n = { ...d }; delete n[id]; return n })
    void load()
  }, [load])

  if (state === "loading") {
    return (
      <div className="flex items-center gap-2 py-10 text-sm text-white/60">
        <Loader2 className="h-4 w-4 animate-spin" /> {t("csaleLoading", "Abrindo o freezer…")}
      </div>
    )
  }
  if (state === "off") {
    return <div className="fl-sharp border border-white/10 bg-white/[0.03] p-5 text-sm text-white/70">{t("csaleOff", "A venda de personagens está desligada por enquanto.")}</div>
  }
  if (state === "error" || !data) {
    return <div className="fl-sharp border border-red-500/30 bg-red-500/[0.06] p-5 text-sm text-red-200">{error || t("csaleError", "Não foi possível abrir os seus personagens.")}</div>
  }

  const sellerBlock = data.seller.block && SELLER_BLOCKS.includes(data.seller.block) ? data.seller.block : null
  const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
  const rules = data.rules
  // A8: a faixa que o Pix aceita (a rota pode ter mínimo maior que o do jogo); fora dela não dá para anunciar
  const minC = Math.max(rules.priceMinCents, rules.payMinCents ?? 0)
  const maxC = Math.min(rules.priceMaxCents, rules.payMaxCents ?? rules.priceMaxCents)
  const centsOf = (id: string) => {
    const c = reaisToCents(draft[id] ?? "")
    return c != null && c >= minC && c <= maxC ? c : null
  }
  const priceBox = (c: CharSaleCharacter, label: string, onGo: (cents: number) => void) => {
    const cents = centsOf(c.id)
    return (
      <div className="mt-2 flex items-center gap-2">
        <input
          inputMode="decimal"
          placeholder={t("csalePricePh", "Preço em R$")}
          aria-label={t("csalePricePh", "Preço em R$")}
          value={draft[c.id] ?? ""}
          onChange={(e) => setDraft((d) => ({ ...d, [c.id]: e.target.value }))}
          className="fl-sharp w-28 border border-white/15 bg-black/30 px-2 py-1 text-sm text-white outline-none focus:border-white/40"
        />
        <button
          type="button"
          disabled={cents == null || busy === c.id}
          onClick={() => cents != null && onGo(cents)}
          className="fl-sharp border px-3 py-1 text-xs font-bold text-black disabled:opacity-40"
          style={{ background: accent, borderColor: "#0B0B0D", boxShadow: "2px 2px 0 #0B0B0D" }}
        >
          {busy === c.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : label}
        </button>
      </div>
    )
  }

  const actionsOf = (c: CharSaleCharacter) => {
    const charBlock = c.block && !SELLER_BLOCKS.includes(c.block) ? c.block : null
    return (
      c.listing && c.listing.currency === "brl" ? (
        <>
          <div className="text-xs font-semibold" style={{ color: accent }}>
            {t("csaleListedFor", "À venda por {p}").replace("{p}", brl(c.listing.priceCents ?? 0))}
          </div>
          {priceBox(c, t("csaleChangePrice", "Mudar preço"), (cents) =>
            void act(c.id, (tk) => postCharSalePrice(tk, c.listing!.id, cents, newKey()), t("csalePriceDone", "Preço atualizado")))}
          <button
            type="button"
            disabled={busy === c.id}
            onClick={() => void act(c.id, (tk) => postCharSaleCancel(tk, c.listing!.id, newKey()), t("csaleCancelDone", "Anúncio cancelado"))}
            className="mt-1 text-xs font-semibold text-white/60 underline disabled:opacity-40"
          >
            {t("csaleCancel", "Cancelar anúncio")}
          </button>
        </>
      ) : c.listing ? (
        <div className="text-xs font-semibold" style={{ color: accent }}>{t("csaleListedMarks", "Anunciado no Mercado do jogo (Marcos)")}</div>
      ) : charBlock ? (
        <div className="text-xs text-white/55">{charSaleBlockText(charBlock, t)}</div>
      ) : c.block ? (
        <div className="text-xs text-white/55">{t("csaleCanSellLater", "Pode ser vendido quando o seu cadastro estiver completo")}</div>
      ) : (
        <>
          <div className="text-xs font-semibold text-emerald-300">{t("csaleCanSell", "Pode ser vendido")}</div>
          {priceBox(c, t("csaleList", "Anunciar"), (cents) =>
            void act(c.id, (tk) => postCharSaleList(tk, c.id, cents, newKey()), t("csaleListDone", "Anunciado")))}
        </>
      )
    )
  }
  const cur = viewing ? data.characters.find((c) => c.id === viewing) ?? null : null
  const curBody = cur ? bodyOf(cur) : null
  const arChar = ar ? data.characters.find((c) => c.id === ar) ?? null : null
  const arBody = arChar ? bodyOf(arChar) : null

  return (
    <section className="space-y-4">
      <header className="space-y-1">
        <h2 className="text-lg font-semibold text-white">{t("csaleTitle", "Meus personagens à venda")}</h2>
        <p className="text-sm text-white/60">
          {t("csaleIntro", "Os personagens congelados no seu freezer. Marque quais quer vender e o preço em reais.")}{" "}
          <span className="text-white/45">
            {t("csaleRange", "De {min} a {max}; a plataforma fica com {fee}%.")
              .replace("{min}", brl(minC))
              .replace("{max}", brl(maxC))
              .replace("{fee}", String(data.rules.platformFeePct))}
          </span>
        </p>
      </header>

      {sellerBlock ? (
        <div className="fl-sharp border p-3 text-sm" style={{ borderColor: accent, background: "rgba(242,183,5,0.06)", color: "#F8E7A8" }}>
          {charSaleBlockText(sellerBlock, t)}
        </div>
      ) : null}

      {data.characters.length === 0 ? (
        <div className="fl-sharp flex items-center gap-2 border border-white/10 bg-white/[0.03] p-5 text-sm text-white/60">
          <Snowflake className="h-4 w-4" /> {t("csaleEmpty", "Nenhum personagem no freezer.")}
        </div>
      ) : (
        <ol className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
          {data.characters.map((c, i) => {
            const body = bodyOf(c)
            const charBlock = c.block && !SELLER_BLOCKS.includes(c.block) ? c.block : null
            const brlListed = c.listing && c.listing.currency === "brl"
            const status = brlListed
              ? { text: t("csaleListedFor", "À venda por {p}").replace("{p}", brl(c.listing!.priceCents ?? 0)), color: accent }
              : c.listing
                ? { text: t("csaleListedMarks", "Anunciado no Mercado do jogo (Marcos)"), color: accent }
                : charBlock
                  ? { text: charSaleBlockText(charBlock, t), color: "rgba(255,255,255,0.5)" }
                  : c.block
                    ? { text: t("csaleCanSellLater", "Pode ser vendido quando o seu cadastro estiver completo"), color: "rgba(255,255,255,0.5)" }
                    : { text: t("csaleCanSell", "Pode ser vendido"), color: "#6EE7B7" }
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setViewing(c.id)}
                  aria-label={t("cshelfOpen", "Ver {name} no pedestal").replace("{name}", c.petName || speciesName(c.species, t))}
                  className="mm-slot group/slot fl-sharp relative block w-full border text-left transition-transform hover:-translate-y-0.5"
                  style={{ borderColor: "rgba(167,139,250,0.35)", background: "#0E0B1A", boxShadow: "4px 4px 0 rgba(0,0,0,0.7)" }}
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-[radial-gradient(ellipse_at_50%_78%,rgba(124,58,237,0.32),transparent_66%)]">
                    <span aria-hidden className="absolute left-2 top-1.5 z-[1] bg-[#0E0B1A] px-1 text-2xl font-black leading-none text-white/90 md:text-3xl">{pad2(i + 1)}</span>
                    <span aria-hidden className="absolute bottom-[26%] left-1/2 h-3 w-1/2 -translate-x-1/2 rounded-[50%] bg-black/50 blur-[3px]" />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={portraitOf(c)} alt="" loading="lazy" className="absolute left-1/2 top-[38%] h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full object-cover transition-opacity duration-500 group-[.is-3d]/slot:opacity-0" />
                    {body ? <canvas data-mm-body={body} aria-hidden className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-500 group-[.is-3d]/slot:opacity-100" /> : null}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0E0B1A] via-[#0E0B1A]/90 to-transparent px-2.5 pb-2.5 pt-8">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-bold text-white">{c.petName || speciesName(c.species, t)}</span>
                        <CharRankTagOf rank={c.rank} t={t} size="sm" />
                      </div>
                      <div className="text-[10px] uppercase tracking-[0.12em] text-white/45">{c.serialText}</div>
                      <div className="mt-1 line-clamp-2 text-[11px] font-semibold leading-snug" style={{ color: status.color }}>{status.text}</div>
                    </div>
                  </div>
                </button>
              </li>
            )
          })}
        </ol>
      )}
      {mounted && cur && curBody
        ? createPortal(
            <CharPedestal
              body={curBody}
              accent="#7C3AED"
              t={t}
              onClose={() => setViewing(null)}
              onAr={() => setAr(cur.id)}
              title={
                <>
                  <span className="truncate">{cur.petName || speciesName(cur.species, t)}</span>
                  <span className="text-xs font-normal text-white/50">{cur.serialText}</span>
                  <CharRankTagOf rank={cur.rank} t={t} size="sm" />
                </>
              }
              sub={speciesName(cur.species, t)}
            >
              <div className="space-y-1">{actionsOf(cur)}</div>
            </CharPedestal>,
            document.body,
          )
        : null}
      {mounted && arChar && arBody
        ? createPortal(<CharAr body={arBody} name={arChar.petName || speciesName(arChar.species, t)} t={t} onClose={() => setAr(null)} />, document.body)
        : null}
    </section>
  )
}

/** A vitrine dos cards: um motor Babylon fora da tela desenha os personagens de todos os `canvas[data-mm-body]`
 *  dentro de `.mm-slot` (refaz quando `dep` muda; `dep` nulo = nada a desenhar). */
export function useSlotShowcase(dep: unknown, paused: boolean) {
  const showcaseRef = useRef<SlotShowcase | null>(null)
  useEffect(() => {
    if (!dep) return
    let cancelled = false
    ;(async () => {
      try {
        const { SlotShowcase } = await import("../../engine/slot-showcase")
        if (cancelled) return
        const reduced = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        showcaseRef.current ??= new SlotShowcase(reduced)
        const sc = showcaseRef.current
        sc.clear()
        document.querySelectorAll<HTMLCanvasElement>("canvas[data-mm-body]").forEach((cnv) => {
          const slot = cnv.closest(".mm-slot")
          const body = cnv.dataset.mmBody as BodyId | undefined
          if (!slot || !body) return
          sc.add(cnv, body, () => slot.classList.add("is-3d"))
        })
      } catch {
        /* sem WebGL: fica o retrato do card */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [dep])
  useEffect(() => () => {
    showcaseRef.current?.dispose()
    showcaseRef.current = null
  }, [])
  useEffect(() => {
    showcaseRef.current?.setPaused(paused)
  }, [paused])
}

const CharSaleShopView = dynamic(() => import("./char-sale-shop").then((m) => m.CharSaleShopView), { ssr: false })
const CharSaleOrdersView = dynamic(() => import("./char-sale-shop").then((m) => m.CharSaleOrdersView), { ssr: false })

/** A8 (11/12/2026): a aba da plataforma games com três partes — comprar, vender os meus e o histórico privado. */
export function CharSaleTab({ accent }: { accent: string }) {
  const t = useTranslations("MeuMundo")
  const [part, setPart] = useState<"shop" | "mine" | "orders">("shop")
  const parts: { id: typeof part; label: string }[] = [
    { id: "shop", label: t("cshopTabShop", "Comprar") },
    { id: "mine", label: t("cshopTabMine", "Vender os meus") },
    { id: "orders", label: t("cshopTabOrders", "Compras e vendas") },
  ]
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label={t("cshopTabs", "Personagens à venda")} className="flex flex-wrap gap-2">
        {parts.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={part === p.id}
            onClick={() => setPart(p.id)}
            className="fl-sharp border px-3 py-1.5 text-xs font-bold uppercase tracking-[0.08em]"
            style={part === p.id
              ? { background: accent, color: "#0B0B0D", borderColor: "#0B0B0D", boxShadow: "2px 2px 0 #0B0B0D" }
              : { background: "#15120E", color: "#F5F1E8", borderColor: "rgba(255,255,255,0.15)" }}
          >
            {p.label}
          </button>
        ))}
      </div>
      {part === "shop" ? <CharSaleShopView accent={accent} /> : part === "mine" ? <CharSaleMineView accent={accent} /> : <CharSaleOrdersView accent={accent} />}
    </div>
  )
}
