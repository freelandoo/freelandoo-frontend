"use client"

// features/meu-mundo/ui/lab/ticket-shop.tsx — 03/12/2026: a VITRINE DO DOUTOR (Laboratório de Criogenia).
//
// D0 (10/12/2026, Alex): SEM SORTEIO PAGO. O Doutor vendia o Ticket de Faísca por Gold; isso saiu (o servidor
// responde 410 em POST /gacha/tickets). A Faísca de Éter só vem jogando. Aqui ficam só os BANNERS DA FONTE — o que
// pode sair, com a ficha dos personagens — e o saldo de Faíscas; a convocação é na Fonte do Éter do bairro.

import { useCallback, useEffect, useState, type ReactNode } from "react"
import { Gem, Loader2, Shield, Sparkles, Sword, Users } from "lucide-react"
import { getToken } from "@/lib/auth"
import { getGacha, getGear, type GachaBanner, type GachaRules, type GearBag } from "../../data"
import { PORTRAIT } from "../portraits"
import { itemArt } from "../../engine/item-art"
import { AetherModal } from "../kit/aether-modal"
import { AE, RANK, type Rank } from "../kit/aether-tokens"
import { RankSeal } from "../kit/rank-seal"
import { teko } from "../status/evo-skin"
import { CharacterShowcase, ShowcaseStrip, adultBodyOf } from "../gacha/character-showcase"

type Tr = (key: string, fallback: string) => string

const BANNER_ICON = { weapons: Sword, protections: Shield, characters: Users, runes: Gem } as const
const BANNER_NAME: Record<GachaBanner, [string, string]> = {
  characters: ["gaCharactersTab", "Personagens"],
  weapons: ["gaWeaponsTab", "Armas"],
  runes: ["gaRunesTab", "Runas"],
  protections: ["gaProtectionsTab", "Proteções"],
}
/** A arte de capa de cada banner (o que o Topo entrega). */
const BANNER_ART: Record<Exclude<GachaBanner, "characters">, string | null> = {
  weapons: itemArt("frag_classe_divine"),
  protections: itemArt("frag_classe_legendary"),
  runes: null,
}

export default function FonteBanners({ t, onClose }: { t: Tr; onClose: () => void }) {
  const [rules, setRules] = useState<GachaRules | null>(null)
  const [spark, setSpark] = useState(0)
  const [bag, setBag] = useState<GearBag | null>(null)
  const [needs, setNeeds] = useState<Map<string, number | null>>(new Map())
  const [failed, setFailed] = useState<string | null>(null)
  const [banner, setBanner] = useState<GachaBanner>("characters")
  const [who, setWho] = useState<string | null>(null)

  const load = useCallback(async () => {
    const token = getToken()
    if (!token) return
    const [g, gear] = await Promise.all([getGacha(token), getGear(token)])
    if (!g.ok) return setFailed(g.error)
    setRules(g.data.rules)
    setSpark(g.data.spark)
    if (gear.ok) {
      setBag(gear.data.bag)
      setNeeds(new Map(gear.data.gear.items.map((i) => [i.id, i.fragment?.need ?? null])))
    }
    setWho((cur) => cur ?? g.data.rules.banners.find((b) => b.id === "characters")?.targets?.[0]?.id ?? null)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const charBanner = rules?.banners.find((b) => b.id === "characters")
  const sel = charBanner?.targets?.find((c) => c.id === who) ?? null
  const fragOf = (frag: string) => ({ have: bag?.owned?.[frag]?.qty ?? 0, need: needs.get(frag) ?? null })
  const fmt = (n: number) => n.toLocaleString()

  return (
    <>
      <AetherModal title={t("tsTitleD0", "Doutor · Banners da Fonte")} eyebrow={t("tsEyebrow", "Laboratório de Criogenia")} onClose={onClose} width={760} z={84}>
        {/* o Doutor e o saldo de Faíscas (a Faísca não se compra: só jogando) */}
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={PORTRAIT.npc_criogenista} alt="" className="h-16 w-16 shrink-0 object-cover" style={{ boxShadow: `inset 0 0 0 1px ${AE.brassLine}, ${AE.hardSm}` }} />
          <p className="text-[13px] italic leading-snug" style={{ color: "#C9CED6" }}>
            {t("tsLineD0", "“A Faísca não se compra: vem dos Domínios, dos minijogos e da Loja de troca. Aqui eu só mostro o que a Fonte pode dar — quem convoca é a água.”")}
          </p>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-1.5 sm:max-w-[240px]">
          <Balance label={t("tsSparks", "Faíscas")} value={fmt(spark)} icon={<Sparkles className="h-4 w-4" />} />
        </div>

        {failed && <p className="mt-4 text-center text-[14px]" style={{ color: "#FF6B78" }}>{failed}</p>}
        {!rules && !failed && <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin" style={{ color: AE.goldSoft }} />}

        {/* os banners: o que pode sair (a convocação é na Fonte) */}
        {rules && (
          <div className="mt-4">
            <div className="flex items-end justify-between gap-2">
              <h3 className={`${teko.className} text-[24px] uppercase leading-none tracking-[0.06em]`} style={{ color: AE.gold }}>{t("tsBanners", "Banners da Fonte")}</h3>
              <span className="text-[11px]" style={{ color: AE.dim }}>{t("tsBannersHint", "O que pode sair · convoque na Fonte do Éter")}</span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5" role="tablist">
              {(["characters", "weapons", "protections"] as GachaBanner[]).map((id) => {
                const Icon = BANNER_ICON[id]
                const on = banner === id
                const art = id === "characters" ? (sel ? PORTRAIT[adultBodyOf(sel.id)] : null) : BANNER_ART[id]
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => setBanner(id)}
                    className="relative h-20 overflow-hidden text-left"
                    style={{ background: AE.well, boxShadow: `inset 0 0 0 ${on ? 2 : 1}px ${on ? AE.gold : AE.brassLine}` }}
                  >
                    {art && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={art} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" style={{ opacity: on ? 0.85 : 0.45, objectPosition: "50% 25%" }} />
                    )}
                    <span className="absolute inset-0" style={{ background: "linear-gradient(90deg, rgba(6,7,10,.9), rgba(6,7,10,.1))" }} aria-hidden />
                    <span className={`${teko.className} absolute bottom-1 left-1.5 right-1 flex items-center gap-1 truncate text-[14px] uppercase sm:left-2 sm:text-[18px]`} style={{ color: on ? AE.gold : AE.goldSoft }}>
                      <Icon className="hidden h-4 w-4 shrink-0 sm:block" /> {t(BANNER_NAME[id][0], BANNER_NAME[id][1])}
                    </span>
                  </button>
                )
              })}
            </div>

            {banner === "characters" && charBanner && (
              <div className="mt-2">
                <ShowcaseStrip t={t} targets={charBanner.targets ?? []} current={who} onPick={setWho} have={fragOf} />
                {sel && (
                  <div className="mt-2">
                    <CharacterShowcase t={t} rules={rules} target={sel} have={fragOf(sel.frag)} />
                  </div>
                )}
              </div>
            )}
            {banner !== "characters" && (
              <div className="mt-2 p-2 text-[12px]" style={{ background: AE.well, boxShadow: `inset 0 0 0 1px ${AE.brassLine}` }}>
                <p style={{ color: "#C9CED6" }}>
                  {banner === "weapons"
                    ? t("gaWeaponsText", "Fragmentos de classe (E a Divina). Junte os da classe e monte na Forja a arma que quiser daquela classe.")
                    : t("gaProtectionsText", "Fragmentos das peças de proteção. Marque uma peça-alvo: quando sair a classe dela, o fragmento é dela.")}
                </p>
                <div className="mt-2 grid grid-cols-5 gap-1">
                  {(rules.banners.find((b) => b.id === banner)?.rates ?? []).map((r) => (
                    <div key={r.rank} className="flex flex-col items-center p-1" style={{ background: AE.steel, boxShadow: `inset 0 0 0 1px ${RANK[(r.rank as Rank) || "E"].color}55` }}>
                      {r.rank && <RankSeal rank={r.rank as Rank} t={t} size="sm" />}
                      <span className="mt-0.5 tabular-nums" style={{ color: AE.text }}>{r.base.toLocaleString(undefined, { maximumFractionDigits: 2 })}%</span>
                      <span className="text-[10px]" style={{ color: AE.dim }}>×{r.qty}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </AetherModal>
    </>
  )
}

function Balance({ label, value, icon }: { label: string; value: string; icon?: ReactNode }) {
  return (
    <div className="flex items-center gap-1.5 p-1.5" style={{ background: AE.steel, boxShadow: `inset 0 0 0 1px ${AE.brassLine}` }}>
      <span className="flex h-7 w-7 shrink-0 items-center justify-center" style={{ background: AE.well, color: AE.gold }} aria-hidden>
        {icon ?? <span className="h-2.5 w-2.5 rotate-45" style={{ background: AE.gold }} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] uppercase tracking-[0.1em]" style={{ color: AE.dim }}>{label}</span>
        <span className={`${teko.className} block text-[20px] leading-none tabular-nums`} style={{ color: AE.text }}>{value}</span>
      </span>
    </div>
  )
}
