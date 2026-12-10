"use client"

// features/meu-mundo/ui/gacha/collection-view.tsx — Runas v2 F6 (09/12/2026): COLEÇÃO nas Convocações.
// Cada jogável: fragmentos que a pessoa tem × o que pede ("Íris 143/250, faltam 107"), quantos já tem, e a
// ROTA DE OBTENÇÃO. Tudo vem do servidor (GET /gacha/collection, gerado das tabelas de saque, do banner e da
// loja): a tela só escreve as linhas, não sabe de onde cai nada.

import { useEffect, useState } from "react"
import { Check, Loader2 } from "lucide-react"
import { getToken } from "@/lib/auth"
import { getGachaCollection, type CollectionEntry, type CollectionRoute } from "../../data"
import { speciesBody } from "../../characters/rules"
import { speciesName } from "../../characters/names"
import { domainName } from "../../dominio/names"
import type { BodyId } from "../../types"
import { PORTRAIT } from "../portraits"
import { AE } from "../kit/aether-tokens"
import { teko } from "../status/evo-skin"

type Tr = (key: string, fallback: string) => string

const pct = (p: number) => `${Math.round(p * 1000) / 10}%`.replace(".", ",")

function routeLine(r: CollectionRoute, t: Tr): string {
  if (r.kind === "loot") {
    const where = r.domain
      ? t("gaColWhere", "{d}, setor {s}").replace("{d}", domainName(t, r.domain)).replace("{s}", String(r.sector ?? ""))
      : r.table
    const qty = r.qty[0] === r.qty[1] ? String(r.qty[0]) : `${r.qty[0]}–${r.qty[1]}`
    if (r.mode === "first") return t("gaColFirst", "{w}: +{q} na primeira vitória").replace("{w}", where).replace("{q}", qty)
    if (r.mode === "chance") return t("gaColChance", "{w}: {p} de chance de {q} por vitória").replace("{w}", where).replace("{p}", pct(r.p ?? 0)).replace("{q}", qty)
    return t("gaColSure", "{w}: {q} por vitória").replace("{w}", where).replace("{q}", qty)
  }
  if (r.kind === "gacha") {
    return t("gaColGacha", "Convocação Personagens: como alvo, {q} no Topo (garantido em até {n} giros, 50/50); fora do alvo, {p} por giro")
      .replace("{q}", String(r.top.qty))
      .replace("{n}", String(r.top.pity))
      .replace("{p}", pct(r.chancePerPull))
  }
  return t("gaColShop", "Loja da Dra. Nívea: {c} moedas cada, até {d} por dia").replace("{c}", r.price.toLocaleString()).replace("{d}", String(r.daily))
}

export function CollectionView({ t }: { t: Tr }) {
  const [list, setList] = useState<CollectionEntry[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const token = getToken()
    if (!token) return
    let live = true
    void getGachaCollection(token).then((r) => {
      if (!live) return
      if (r.ok) setList(r.data.items)
      else setFailed(true)
    })
    return () => {
      live = false
    }
  }, [])
  if (failed) return <p className="mt-4 text-center text-[13px]" style={{ color: "#FF6B78" }}>{t("gaColFailed", "Não deu para carregar a coleção.")}</p>
  if (!list) return <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin" style={{ color: AE.goldSoft }} />
  return (
    <div className="mt-3">
      <p className="mb-2 text-[12px]" style={{ color: "#9AA3AE" }}>
        {t("gaColIntro", "Junte os fragmentos e desperte o personagem no Laboratório da Dra. Nívea. A rota de cada um vem do próprio jogo.")}
      </p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {list.map((c) => {
          const body = speciesBody(c.species, "m", "young") as BodyId | null
          const img = body ? PORTRAIT[body] : null
          const ratio = Math.min(1, c.have / c.need)
          return (
            <li key={c.species} className="p-2" style={{ background: AE.steel, boxShadow: `inset 0 0 0 1px ${c.ready ? AE.gold : AE.brassLine}` }}>
              <div className="flex items-center gap-2">
                <div className="h-12 w-12 shrink-0 overflow-hidden" style={{ background: "#0B0F14", boxShadow: `inset 0 0 0 1px ${AE.brassLine}` }}>
                  {img && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className={`${teko.className} truncate text-[19px] uppercase leading-none`} style={{ color: AE.gold }}>
                      {speciesName(c.species, t) || c.name}
                    </span>
                    <span className="shrink-0 text-[11px] uppercase tracking-[0.08em]" style={{ color: AE.goldSoft }}>
                      {c.kind === "god" ? t("gaColGod", "Deus") : t("gaColSpecial", "Especial")}
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full" style={{ background: "#0B0F14", boxShadow: `inset 0 0 0 1px ${AE.brassLine}` }} role="progressbar" aria-valuemin={0} aria-valuemax={c.need} aria-valuenow={c.have}>
                    <div className="h-full" style={{ width: `${ratio * 100}%`, background: c.ready ? AE.gold : AE.goldSoft }} />
                  </div>
                  <div className="mt-1 flex justify-between text-[12px]" style={{ color: "#C9D1DA" }}>
                    <span>{`${c.have}/${c.need}`}</span>
                    <span style={{ color: c.ready ? AE.gold : "#9AA3AE" }}>
                      {c.ready ? (
                        <span className="inline-flex items-center gap-1">
                          <Check className="h-3.5 w-3.5" />
                          {t("gaColReady", "pronto para despertar")}
                        </span>
                      ) : (
                        t("gaColLeft", "faltam {n}").replace("{n}", String(c.left))
                      )}
                    </span>
                  </div>
                </div>
              </div>
              {c.owned > 0 && (
                <p className="mt-1 text-[11px]" style={{ color: AE.goldSoft }}>
                  {t("gaColOwned", "Você já tem {n}").replace("{n}", String(c.owned))}
                </p>
              )}
              <ul className="mt-1.5 space-y-0.5 text-[11px] leading-snug" style={{ color: "#9AA3AE" }}>
                {c.routes.map((r, i) => (
                  <li key={i}>· {routeLine(r, t)}</li>
                ))}
              </ul>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
