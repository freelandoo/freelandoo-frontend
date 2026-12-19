"use client"

// features/meu-mundo/ui/lab/lab-panel.tsx — B12: LABORATÓRIO DE CRIOGENIA (pedido do Alex, 08/11; refeito em 02/12/2026).
//
// Duas telas do mesmo painel, abertas pelos pontos do interior:
//   • "talk"      — a criogenista (Dra. Nívea) conversa e leva ao FREEZER, à MISTURA, a USAR
//                   FRAGMENTOS (os três no palco da criogenia, ui/lab/cryo-stage.tsx) e à loja;
//   • "fragments" — a LOJA DE FRAGMENTOS dos jogáveis (especial 200, deus 250 despertam; teto de 10
//                   por personagem por dia). Juntou tudo → "Usar fragmentos".
//   • "market"    — Runas v2 F7 (09/12/2026): o MERCADO de personagens congelados (ui/lab/market-view.tsx).
// 02/12/2026 (Alex): embrião, genética, acelerador e a Cápsula saíram do jogo.
// Só apresentação: preço, quantidades e teto vêm do servidor (MeuMundoCharacterService.buyFragments,
// regra em characters/rules.ts FRAGMENT_SHOP/FRAGMENT_NEED).

import { useCallback, useEffect, useRef, useState } from "react"
import { FlaskConical, Gem, Loader2, MessagesSquare, Snowflake, Sparkles, Store, X } from "lucide-react"
import { useLocale } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { getCharacters, postCharacterFragments } from "../../data"
import type { BodyId, CharactersResult, FragmentOffer } from "../../types"
import { speciesBody } from "../../characters/rules"
import { speciesName } from "../../characters/names"
import { PORTRAIT } from "../portraits"
import { EvoButton, EvoToast } from "../hud/hud-kit"
import { Chamfer, EVO, archivo, teko } from "../status/evo-skin"
import { MM } from "../hud/tokens"
import MarketView from "./market-view"

type Tr = (key: string, fallback: string) => string
export type LabMode = "talk" | "fragments" | "market"
/** As telas do palco da criogenia (ui/lab/cryo-stage.tsx). */
export type CryoMode = "cryo" | "mix" | "summon"

/** O gelo do laboratório (mesmo ciano das cápsulas do prédio e do interior). */
export const ICE = { glow: "#73E0FF", deep: "#0B1E2C", panel: "#0F2636", frost: "#D6EEF6", line: "rgba(115,224,255,.45)" }

/** Falas da criogenista (uma por visita, sorteada ao abrir). */
const LINES: [string, string][] = [
  ["labLine1", "Bem-vindo ao Laboratório de Criogenia. Aqui ninguém envelhece: quem entra no freezer para no tempo."],
  ["labLine2", "Seus personagens descansam congelados. Não sentem fome, não perdem força — só esperam você voltar."],
  ["labLine3", "Todo mundo chega aqui com 15 anos. Eu não guardo bebê em cápsula — dá trabalho demais."],
  ["labLine5", "Cuidado com a geada no chão. O último estagiário ainda está na cápsula três."],
  ["labLine9", "Junte os fragmentos de alguém e eu acordo ele aqui mesmo. Duzentos de um especial, duzentos e cinquenta de um deus."],
  ["labLine10", "Misturar é ciência, não sorte: o primeiro passa a personalidade e um pedaço da força dele. O que eu mostro é o que nasce."],
  ["labLine8", "Toda mistura vira certidão de nascimento: de quem veio cada atributo, quem era mais forte e se a personalidade mudou."],
  ["labLine11", "Para misturar ou despertar alguém, primeiro quem anda com você entra no freezer. E daqui ninguém sai sozinho."],
]

export interface LabPanelProps {
  t: Tr
  mode: LabMode
  /** "cryo"/"mix"/"summon" abrem o palco da criogenia (ui/lab/cryo-stage.tsx). */
  onMode: (m: LabMode | CryoMode) => void
  onClose: () => void
}

const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)

/** Retrato da versão jovem da espécie (a que desperta). */
export const portraitOfSpecies = (species: string, sex: "m" | "f" = "m") => {
  const body = speciesBody(species, sex, "young") as BodyId | null
  return (body && PORTRAIT[body]) || PORTRAIT.sergio
}

export default function LabPanel({ t, mode, onMode, onClose }: LabPanelProps) {
  const locale = useLocale()
  const [data, setData] = useState<CharactersResult | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [line] = useState(() => LINES[Math.floor(Math.random() * LINES.length)])
  // loja de fragmentos: uma chave por (espécie, quantidade) até a compra dar certo
  const fragKey = useRef<{ id: string; key: string } | null>(null)

  const say = useCallback((msg: string) => {
    setNotice(msg)
    window.setTimeout(() => setNotice(null), 2800)
  }, [])

  useEffect(() => {
    if (mode !== "fragments") return
    const token = getToken()
    if (!token) return
    let alive = true
    void getCharacters(token).then((r) => {
      if (!alive) return
      if (r.ok) setData(r.data)
      else setFailed(r.error)
    })
    return () => {
      alive = false
    }
  }, [mode])

  const money = (n: number) => (n === 0 ? t("labFree", "Grátis") : t("labPrice", "{n} Esmeralda").replace("{n}", n.toLocaleString(locale)))
  const lab = data?.characters.lab ?? null
  const coins = data?.wallet?.coins ?? null

  /** Loja: compra `qty` fragmentos do personagem. */
  const buyFragments = async (o: FragmentOffer, qty: number) => {
    const token = getToken()
    if (!token || busy) return
    const id = `${o.species}:${qty}`
    if (!fragKey.current || fragKey.current.id !== id) fragKey.current = { id, key: newKey() }
    setBusy(true)
    const r = await postCharacterFragments(token, o.species, qty, fragKey.current.key)
    setBusy(false)
    if (!r.ok) return say(r.error)
    fragKey.current = null
    setData(r.data)
    say(t("labFragBought", "+{n} fragmentos de {s}.").replace("{n}", String(qty)).replace("{s}", speciesName(o.species, t)))
  }

  const title = mode === "fragments" ? t("labFragTitle", "Loja de fragmentos") : mode === "market" ? t("mktTitle", "Mercado de personagens") : t("labTitle", "Laboratório de Criogenia")

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/60 p-3" onClick={onClose}>
      <div
        data-tour="lab-panel"
        className={`${archivo.className} relative max-h-[92dvh] w-full max-w-[720px] overflow-y-auto p-4`}
        style={{ background: `linear-gradient(180deg, ${ICE.panel}, ${ICE.deep})`, border: `1px solid ${ICE.line}`, borderRadius: MM.radius.card, boxShadow: `0 0 28px rgba(115,224,255,.18)` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className={`${teko.className} flex items-center gap-2 text-[30px] uppercase tracking-[0.08em]`} style={{ color: ICE.frost }}>
            <Snowflake className="h-6 w-6" style={{ color: ICE.glow }} />
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label={t("chClose", "Fechar")} className="p-2" style={{ color: EVO.branco }}>
            <X className="h-5 w-5" />
          </button>
        </div>

        {mode === "talk" && (
          <div className="mt-3">
            <div className={`${teko.className} text-[20px] uppercase tracking-[0.12em]`} style={{ color: ICE.glow }}>
              {t("labNpcName", "Dra. Nívea, a criogenista")}
            </div>
            <p className="mt-2 text-[15px] leading-relaxed" style={{ color: EVO.branco }}>
              “{t(line[0], line[1])}”
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <EvoButton size="sm" data-tour="lab-cryo" icon={<Snowflake className="h-4 w-4" />} onClick={() => onMode("cryo")}>
                {t("pvFreezer", "Freezer")}
              </EvoButton>
              <EvoButton size="sm" variant="ghost" data-tour="lab-mix" icon={<FlaskConical className="h-4 w-4" />} onClick={() => onMode("mix")}>
                {t("pvMix", "Misturar personagens")}
              </EvoButton>
              <EvoButton size="sm" variant="ghost" data-tour="lab-summon" icon={<Sparkles className="h-4 w-4" />} onClick={() => onMode("summon")}>
                {t("pvSummon", "Usar fragmentos")}
              </EvoButton>
              <EvoButton size="sm" variant="ghost" data-tour="lab-fragments" icon={<Gem className="h-4 w-4" />} onClick={() => onMode("fragments")}>
                {t("pvFragments", "Loja de fragmentos")}
              </EvoButton>
              <EvoButton size="sm" variant="ghost" data-tour="lab-market" icon={<Store className="h-4 w-4" />} onClick={() => onMode("market")}>
                {t("mktTitle", "Mercado de personagens")}
              </EvoButton>
            </div>
          </div>
        )}

        {mode === "fragments" && (
          <>
            {!data && !failed && <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin" style={{ color: EVO.mudo }} />}
            {failed && <p className="my-6 text-center text-[14px]" style={{ color: EVO.perigo }}>{failed}</p>}
            {data && (
              <div className="mt-2 text-[13px]" style={{ color: EVO.mudo }}>
                {coins != null && t("labBalance", "Seu saldo: {n} Esmeralda").replace("{n}", coins.toLocaleString(locale))}
              </div>
            )}
          </>
        )}

        {mode === "fragments" && lab && (
          <>
            <p className="mt-2 text-[13px]" style={{ color: EVO.mudo }}>
              {t("labFragIntro2", "Junte 200 fragmentos de um especial ou 250 de um deus e use em \"Usar fragmentos\": ele desperta com 15 anos e sai andando com você. Até {n} por personagem por dia.").replace("{n}", String(lab.fragDaily ?? 10))}
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(lab.fragments ?? []).map((o) => {
                const ready = o.have >= o.need
                const pct = Math.min(100, Math.round((o.have / o.need) * 100))
                return (
                  <Chamfer key={o.species} cut={12}>
                    <div className="flex gap-3 p-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={portraitOfSpecies(o.species)} alt="" className="h-24 w-16 shrink-0 object-cover" style={{ borderRadius: MM.radius.card, filter: ready ? undefined : "saturate(.45) hue-rotate(160deg) brightness(1.1)" }} />
                      <div className="min-w-0 flex-1">
                        <div className={`${teko.className} text-[20px] uppercase leading-none tracking-[0.06em]`} style={{ color: ICE.frost }}>
                          {speciesName(o.species, t)}
                        </div>
                        <div className="mt-0.5 text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: o.kind === "god" ? MM.gold : ICE.glow }}>
                          {o.kind === "god" ? t("labFragGod", "Deus") : t("labFragSpecial", "Especial")}
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden" style={{ background: "rgba(255,255,255,.12)", borderRadius: 999 }} aria-hidden>
                          <div className="h-full" style={{ width: `${pct}%`, background: ready ? MM.gold : ICE.glow, borderRadius: 999 }} />
                        </div>
                        <div className="mt-1 text-[12px]" style={{ color: EVO.mudo }}>
                          {t("labFragHave", "{have}/{need} fragmentos").replace("{have}", String(Math.min(o.have, 9999))).replace("{need}", String(o.need))}
                          {" · "}
                          {t("labFragEach", "{p} cada").replace("{p}", money(o.price))}
                        </div>
                        <div className="text-[11.5px]" style={{ color: o.left > 0 ? EVO.mudo : EVO.perigo }}>
                          {t("labFragLeft", "Hoje: mais {n}").replace("{n}", String(o.left))}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {ready ? (
                            <EvoButton size="sm" variant="gold" data-tour="lab-frag-summon" icon={<Sparkles className="h-4 w-4" />} onClick={() => onMode("summon")}>
                              {t("pvSummon", "Usar fragmentos")}
                            </EvoButton>
                          ) : (
                            (lab.fragBatch ?? [1, 10]).map((q) => (
                              <EvoButton key={q} size="sm" variant={q === 1 ? "ghost" : undefined} icon={q === 1 ? undefined : <Gem className="h-4 w-4" />} disabled={busy || o.left < q || (coins != null && coins < o.price * q)} onClick={() => void buyFragments(o, q)}>
                                {t("labFragBuy", "+{n} · {p}").replace("{n}", String(q)).replace("{p}", money(o.price * q))}
                              </EvoButton>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </Chamfer>
                )
              })}
            </div>
          </>
        )}

        {mode === "market" && <MarketView t={t} />}

        {mode !== "talk" && (
          <div className="mt-4">
            <EvoButton size="sm" variant="ghost" icon={<MessagesSquare className="h-4 w-4" />} onClick={() => onMode("talk")}>
              {t("labBack", "Falar com a criogenista")}
            </EvoButton>
          </div>
        )}

        {notice && (
          <div className="pointer-events-none fixed inset-x-0 top-6 flex justify-center">
            <EvoToast>{notice}</EvoToast>
          </div>
        )}
      </div>
    </div>
  )
}
