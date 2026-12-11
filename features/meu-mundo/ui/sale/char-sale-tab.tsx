"use client"

// Venda de personagens por R$ (10/12/2026, V0) — aba "Meus personagens à venda" da plataforma games.
// Mostra os personagens do FREEZER (cápsula) com o que impede vender cada um. Só admin vê (o Meu Mundo é
// fechado) e o servidor responde 503 enquanto a flag MM_CHAR_SALE_ENABLED estiver desligada.
// V2: o dono anuncia com preço em R$, muda o preço e cancela. A compra pelo Mercado Pago é outra fatia (V4+).

import { useCallback, useEffect, useState } from "react"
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

const portraitOf = (species: string, sex: string | null) => {
  const body = speciesBody(species, sex || "m", "young") as BodyId | null
  return (body && PORTRAIT[body]) || PORTRAIT.sergio
}

type Tr = (key: string, fallback?: string) => string

const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)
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

export function CharSaleTab({ accent }: { accent: string }) {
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
  const centsOf = (id: string) => {
    const c = reaisToCents(draft[id] ?? "")
    return c != null && c >= rules.priceMinCents && c <= rules.priceMaxCents ? c : null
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

  return (
    <section className="space-y-4">
      <header className="space-y-1">
        <h2 className="text-lg font-semibold text-white">{t("csaleTitle", "Meus personagens à venda")}</h2>
        <p className="text-sm text-white/60">
          {t("csaleIntro", "Os personagens congelados no seu freezer. Marque quais quer vender e o preço em reais.")}{" "}
          <span className="text-white/45">
            {t("csaleRange", "De {min} a {max}; a plataforma fica com {fee}%.")
              .replace("{min}", brl(data.rules.priceMinCents))
              .replace("{max}", brl(data.rules.priceMaxCents))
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
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.characters.map((c) => {
            const charBlock = c.block && !SELLER_BLOCKS.includes(c.block) ? c.block : null
            return (
              <li key={c.id} className="fl-sharp flex gap-3 border border-white/10 bg-white/[0.03] p-3" style={{ boxShadow: "3px 3px 0 rgba(0,0,0,0.6)" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={portraitOf(c.species, c.sex)} alt="" loading="lazy" className="h-16 w-16 rounded-full object-cover" />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-white">
                    <span className="truncate">{c.petName || speciesName(c.species, t)}</span>
                    <span className="text-xs font-normal text-white/50">{c.serialText}</span>
                    <CharRankTagOf rank={c.rank} t={t} size="sm" />
                  </div>
                  <div className="text-xs text-white/50">{speciesName(c.species, t)}</div>
                  {c.listing && c.listing.currency === "brl" ? (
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
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
