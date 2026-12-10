"use client"

// features/meu-mundo/ui/gacha/gacha-panel.tsx — gacha-v1 (24/11/2026): CONVOCAÇÕES, o portão da gaveta.
//
// Três banners que entregam SÓ fragmentos (Armas: de classe; Proteções: da peça, com peça-alvo opcional;
// Personagens: dos 12 jogáveis, alvo obrigatório e 50/50). Custo: Faísca de Éter (só se ganha jogando).
// Tudo que a tela mostra vem do servidor: chances publicadas, garantias, saldo, contador. O giro:
//   • a chave do pedido nasce ANTES de enviar e fica no aparelho até a resposta: caiu a rede, "Tentar de novo"
//     reenvia a MESMA chave (o servidor devolve o mesmo resultado, nunca cobra duas vezes); reabriu o painel,
//     ele recupera pela chave (GET /gacha/pull/:key) e mostra a abertura do que já foi salvo;
//   • a abertura (gacha-reveal) só começa com o recibo na mão. Sem simular vitória.

import { useCallback, useEffect, useMemo, useState } from "react"
import { Gem, History, Library, Loader2, Shield, Sparkles, Sword, Ticket, Users } from "lucide-react"
import { getToken } from "@/lib/auth"
import {
  getGacha,
  getGachaHistory,
  getGachaPull,
  getGear,
  postGachaPull,
  type GachaBanner,
  type GachaBannerRules,
  type GachaPullResult,
  type GachaRules,
  type GachaState,
  type GearBag,
  type GearItem,
} from "../../data"
import { speciesBody } from "../../characters/rules"
import { speciesName } from "../../characters/names"
import type { BodyId } from "../../types"
import { PORTRAIT } from "../portraits"
import { gearThumb, nameOf } from "../gear/gear-card"
import { parseRuneRevealId, runeName, runeRevealId, runeSetName, runeKeyName } from "../gear/rune-names"
import { AetherModal } from "../kit/aether-modal"
import { AE, RANK, type Rank } from "../kit/aether-tokens"
import { RankSeal } from "../kit/rank-seal"
import { teko } from "../status/evo-skin"
import GachaReveal, { TIER_RANK, type RevealItemInfo } from "./gacha-reveal"
import { CharacterShowcase, ShowcaseStrip } from "./character-showcase"
import { CollectionView } from "./collection-view"
import { CHARACTER_ARTS, SET_ARTS, WEAPON_ARTS, characterArt, pieceSetArt, type GachaArt } from "./gacha-art"

type Tr = (key: string, fallback: string) => string
type Tab = GachaBanner | "history" | "collection"

const PENDING_KEY = "freelandoo:mm-gacha-pending"
type Pending = { key: string; banner: GachaBanner; times: number; target: string | null }
const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`)
const readPending = (): Pending | null => {
  try {
    const raw = localStorage.getItem(PENDING_KEY)
    return raw ? (JSON.parse(raw) as Pending) : null
  } catch {
    return null
  }
}
const writePending = (p: Pending | null) => {
  try {
    if (p) localStorage.setItem(PENDING_KEY, JSON.stringify(p))
    else localStorage.removeItem(PENDING_KEY)
  } catch {
    /* modo privado: o giro segue, só não se recupera depois de recarregar */
  }
}

const BANNER_ICON = { weapons: Sword, protections: Shield, characters: Users, runes: Gem } as const
const BANNER_TITLE: Record<GachaBanner, [string, string]> = {
  weapons: ["gaWeaponsTitle", "Convocação das Armas"],
  protections: ["gaProtectionsTitle", "Convocação das Proteções"],
  characters: ["gaCharactersTitle", "Convocação dos Personagens"],
  runes: ["gaRunesTitle", "Convocação das Runas"],
}
const BANNER_TEXT: Record<GachaBanner, [string, string]> = {
  weapons: ["gaWeaponsText", "Fragmentos de classe (E a Divina). Junte os da classe e monte na Forja a arma que quiser daquela classe."],
  protections: ["gaProtectionsText", "Fragmentos das peças de proteção. Marque uma peça-alvo: quando sair a classe dela, o fragmento é dela."],
  characters: ["gaCharactersText2", "Fragmentos dos personagens jogáveis. No Topo: 50% do seu alvo; se errar, o próximo Topo é garantido nele."],
  runes: ["gaRunesText", "Uma runa inteira por giro, do grau I ao V, de um dos sete conjuntos dos Domínios. Marque um conjunto: o grau V sai nele. Runa não se negocia."],
}

/** Runas v2: cada runa sorteada ganha um id próprio para a abertura (o `item` do servidor é só "rune"). */
const withRuneIds = (p: GachaPullResult): GachaPullResult =>
  p.banner === "runes" ? { ...p, results: p.results.map((r) => (r.item === "rune" ? { ...r, item: runeRevealId(r) } : r)) } : p

export default function GachaPanel({ t, onClose, onOpenForge }: { t: Tr; onClose: () => void; onOpenForge?: () => void }) {
  const [tab, setTab] = useState<Tab>("weapons")
  const [rules, setRules] = useState<GachaRules | null>(null)
  const [states, setStates] = useState<Record<GachaBanner, GachaState> | null>(null)
  const [spark, setSpark] = useState(0)
  // 03/12/2026: Tickets de Faísca (comprados com o Doutor); o giro gasta a Faísca primeiro
  const [tickets, setTickets] = useState(0)
  const [items, setItems] = useState<Map<string, GearItem>>(new Map())
  const [bag, setBag] = useState<GearBag | null>(null)
  const [targets, setTargets] = useState<Record<GachaBanner, string | null>>({ weapons: null, protections: null, characters: null, runes: null })
  const [confirm, setConfirm] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [retry, setRetry] = useState<Pending | null>(null)
  const [reveal, setReveal] = useState<GachaPullResult | null>(null)
  const [failed, setFailed] = useState<string | null>(null)

  const refreshGear = useCallback(async (token: string) => {
    const g = await getGear(token)
    if (g.ok) {
      setItems(new Map(g.data.gear.items.map((i) => [i.id, i])))
      setBag(g.data.bag)
    }
  }, [])

  const load = useCallback(async () => {
    const token = getToken()
    if (!token) return
    const r = await getGacha(token)
    if (!r.ok) return setFailed(r.error)
    setRules(r.data.rules)
    setSpark(r.data.spark)
    setTickets(r.data.tickets ?? 0)
    const map = Object.fromEntries(r.data.states.map((s) => [s.banner, s])) as Record<GachaBanner, GachaState>
    setStates(map)
    setTargets((cur) => ({
      weapons: null,
      protections: cur.protections ?? map.protections?.target ?? null,
      characters: cur.characters ?? map.characters?.target ?? r.data.rules.banners.find((b) => b.id === "characters")?.targets?.[0]?.id ?? null,
      runes: cur.runes ?? map.runes?.target ?? null,
    }))
    await refreshGear(token)
  }, [refreshGear])

  // abre: carrega e recupera um giro que ficou sem resposta (recarregou / caiu a rede)
  useEffect(() => {
    let alive = true
    void (async () => {
      await load()
      const p = readPending()
      const token = getToken()
      if (!p || !token || !alive) return
      const r = await getGachaPull(token, p.key)
      if (!alive) return
      if (r.ok) {
        writePending(null)
        setReveal(withRuneIds(r.data.receipt.result))
        await load()
      } else if (r.status === 404) {
        // o servidor não recebeu: nada foi cobrado; deixa reenviar com a MESMA chave
        setRetry(p)
        setTab(p.banner)
      }
    })()
    return () => {
      alive = false
    }
  }, [load])

  const send = useCallback(
    async (p: Pending) => {
      const token = getToken()
      if (!token || busy) return
      setBusy(true)
      setMsg(null)
      writePending(p)
      const r = await postGachaPull(token, p.banner, p.times, p.key, p.target, rules?.version)
      setBusy(false)
      setConfirm(null)
      if (r.ok) {
        writePending(null)
        setRetry(null)
        if (r.data.state) setStates((s) => (s ? { ...s, [p.banner]: r.data.state! } : s))
        if (typeof r.data.spark === "number") setSpark(r.data.spark)
        if (typeof r.data.tickets === "number") setTickets(r.data.tickets)
        if (r.data.bag) setBag(r.data.bag)
        setReveal(withRuneIds(r.data.receipt.result))
        return
      }
      if (r.status === 0 || r.status >= 500) {
        // sem resposta: pode ter sido salvo. A mesma chave recupera ou repete sem cobrar de novo.
        setRetry(p)
        setMsg(t("gaNetwork", "A resposta não chegou. Toque em “Tentar de novo”: o mesmo pedido nunca é cobrado duas vezes."))
        return
      }
      writePending(null)
      setRetry(null)
      setMsg(r.error)
      if (r.status === 410) void load()
    },
    [busy, rules?.version, t, load],
  )

  const charByFrag = useMemo(
    () => new Map((rules?.banners.find((b) => b.id === "characters")?.targets ?? []).map((c) => [c.frag, c.id])),
    [rules],
  )

  const info = useCallback(
    (id: string): RevealItemInfo => {
      // Runas v2: a runa sorteada (id sintético rune:<conjunto>:<chave>:<grau>)
      const rune = parseRuneRevealId(id)
      if (rune) return { name: runeName(rune, t), thumb: null, have: 0, need: null }
      const it = items.get(id)
      // fragmento de personagem: o retrato e o nome curto (o ícone genérico do fragmento não diz quem é)
      const who = charByFrag.get(id)
      const body = who ? (speciesBody(who, "m", "young") as BodyId | null) : null
      const icon = it ? gearThumb(it) : null
      return {
        name: who ? speciesName(who, t) : it ? nameOf(it, t) : id,
        thumb: who ? (body && PORTRAIT[body]) || icon : icon,
        have: bag?.owned?.[id]?.qty ?? 0,
        need: it?.fragment?.need ?? null,
      }
    },
    [items, bag, t, charByFrag],
  )

  const banner = tab !== "history" && tab !== "collection" ? rules?.banners.find((b) => b.id === tab) ?? null : null
  const st = tab !== "history" && tab !== "collection" ? states?.[tab] ?? null : null

  // 03/12/2026: arte do banner = topo do painel E fundo da janela. Sem alvo, a vitrine roda a cada 5 s.
  const [spin, setSpin] = useState(0)
  useEffect(() => {
    const iv = window.setInterval(() => setSpin((n) => n + 1), 5000)
    return () => window.clearInterval(iv)
  }, [])
  const art: GachaArt | null = useMemo(() => {
    const pick = (list: GachaArt[]) => (list.length ? list[spin % list.length] : null)
    if (tab === "weapons") return pick(WEAPON_ARTS)
    if (tab === "protections") return pieceSetArt(targets.protections) ?? pick(SET_ARTS)
    if (tab === "characters") return characterArt(targets.characters) ?? pick(CHARACTER_ARTS)
    return null
  }, [tab, spin, targets.protections, targets.characters])

  return (
    <>
      <AetherModal title={t("gaTitle", "Convocações")} eyebrow={t("gaEyebrow", "Fragmentos de éter")} onClose={onClose} width={720} z={88} backdrop={art}>
        <div className="flex flex-wrap gap-1.5" role="tablist">
          {(["weapons", "protections", "characters", "runes", "collection", "history"] as Tab[]).map((id) => {
            const Icon = id === "history" ? History : id === "collection" ? Library : BANNER_ICON[id]
            const on = tab === id
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => {
                  setTab(id)
                  setConfirm(null)
                  setMsg(null)
                }}
                className={`${teko.className} flex items-center gap-1.5 px-3 py-1.5 text-[17px] uppercase tracking-[0.06em]`}
                style={{ background: on ? AE.brassPlate : AE.steel, color: on ? AE.gold : AE.goldSoft, boxShadow: `inset 0 0 0 1px ${on ? AE.gold : AE.brassLine}` }}
              >
                <Icon className="h-4 w-4" />
                {id === "history" ? t("gaHistory", "Histórico") : id === "collection" ? t("gaCollectionTab", "Coleção") : id === "weapons" ? t("gaWeaponsTab", "Armas") : id === "protections" ? t("gaProtectionsTab", "Proteções") : id === "runes" ? t("gaRunesTab", "Runas") : t("gaCharactersTab", "Personagens")}
              </button>
            )
          })}
          <span className="ml-auto flex items-center gap-1 text-[13px]" style={{ color: AE.goldSoft }} aria-live="polite">
            <Sparkles className="h-4 w-4" style={{ color: AE.gold }} />
            {t("gaSpark", "{n} Faísca(s) de Éter").replace("{n}", String(spark))}
            <Ticket className="ml-2 h-4 w-4" style={{ color: AE.gold }} />
            {t("gaTickets", "{n} Ticket(s)").replace("{n}", String(tickets))}
          </span>
        </div>

        {failed && <p className="mt-4 text-center text-[14px]" style={{ color: "#FF6B78" }}>{failed}</p>}
        {!rules && !failed && <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin" style={{ color: AE.goldSoft }} />}

        {tab === "history" && <HistoryView t={t} info={info} />}
        {tab === "collection" && <CollectionView t={t} />}

        {banner && st && (
          <BannerView
            t={t}
            rules={rules!}
            banner={banner}
            art={art}
            st={st}
            spark={spark}
            tickets={tickets}
            target={targets[banner.id]}
            setTarget={(v) => setTargets((x) => ({ ...x, [banner.id]: v }))}
            info={info}
            items={items}
            confirm={confirm}
            setConfirm={setConfirm}
            busy={busy}
            onPull={(times) => send({ key: newKey(), banner: banner.id, times, target: targets[banner.id] })}
          />
        )}

        {msg && (
          <p className="mt-3 p-2 text-[13px]" style={{ background: AE.steel, color: AE.goldSoft, boxShadow: `inset 0 0 0 1px ${AE.brassLine}` }} role="status">
            {msg}
          </p>
        )}
        {retry && (
          <button type="button" disabled={busy} onClick={() => send(retry)} className={`${teko.className} mt-2 px-3 py-1.5 text-[17px] uppercase`} style={{ background: AE.brassPlate, color: AE.gold, boxShadow: "3px 3px 0 #000" }}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : t("gaRetry", "Tentar de novo")}
          </button>
        )}
      </AetherModal>

      {reveal && (
        <GachaReveal
          t={t}
          pull={reveal}
          info={info}
          onClose={() => {
            setReveal(null)
            const token = getToken()
            if (token) void refreshGear(token)
          }}
          onUse={onOpenForge}
        />
      )}
    </>
  )
}

function BannerView({
  t,
  rules,
  banner,
  art,
  st,
  spark,
  tickets,
  target,
  setTarget,
  info,
  items,
  confirm,
  setConfirm,
  busy,
  onPull,
}: {
  t: Tr
  rules: GachaRules
  banner: GachaBannerRules
  art: GachaArt | null
  st: GachaState
  spark: number
  tickets: number
  target: string | null
  setTarget: (v: string | null) => void
  info: (id: string) => RevealItemInfo
  items: Map<string, GearItem>
  confirm: number | null
  setConfirm: (n: number | null) => void
  busy: boolean
  onPull: (times: number) => void
}) {
  const [showRates, setShowRates] = useState(false)
  const needTarget = banner.target === "required" && !target
  const cost = (n: number) => n * rules.costPerPull
  // 03/12: a Faísca é gasta primeiro; o Ticket completa (o servidor decide igual: rules/gacha.js payPlan)
  const plan = (n: number) => {
    const fromSpark = Math.min(spark, cost(n))
    return { spark: fromSpark, ticket: cost(n) - fromSpark }
  }
  const afford = (n: number) => spark + tickets >= cost(n)
  const tierName = (tier: string) => t(`gaTier_${tier}`, tier === "common" ? "Comum" : tier === "rare" ? "Raro" : tier === "epic" ? "Épico" : "Topo")
  const protTargets = useMemo(() => {
    const list = banner.targets ?? []
    return [...list].sort((a, b) => Object.keys(RANK).indexOf(a.rank || "E") - Object.keys(RANK).indexOf(b.rank || "E"))
  }, [banner.targets])

  return (
    <div className="mt-3">
      {/* key art do banner (16:9): o lado esquerdo da arte é escuro e limpo para o título */}
      <div className="relative w-full overflow-hidden" style={{ aspectRatio: "16 / 9", background: AE.well, boxShadow: `inset 0 0 0 1px ${art?.rank ? RANK[art.rank].color : AE.brassLine}` }}>
        {art && (
          // eslint-disable-next-line @next/next/no-img-element -- arte local do jogo, troca com o alvo
          <img
            key={art.src}
            src={art.small}
            srcSet={`${art.small} 1024w, ${art.src} 1672w`}
            sizes="(max-width: 760px) 100vw, 680px"
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            style={{ animation: "mm-ga-in 480ms cubic-bezier(0.22,1,0.36,1)" }}
          />
        )}
        {/* Runas v2: sem key art ainda — a gema do grau V sobre o brilho dos sete conjuntos (troca quando a arte chegar) */}
        {!art && banner.id === "runes" && (
          <div aria-hidden className="absolute inset-0" style={{ background: `radial-gradient(circle at 72% 50%, ${RANK.legendary.color}55 0%, ${RANK.SS.color}22 28%, transparent 58%)` }}>
            <Gem className="absolute right-[14%] top-1/2 h-[46%] w-auto -translate-y-1/2" strokeWidth={1.1} style={{ color: RANK.legendary.color, filter: `drop-shadow(0 0 18px ${RANK.legendary.color})` }} />
          </div>
        )}
        <div aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(90deg, rgba(6,8,12,0.88) 0%, rgba(6,8,12,0.55) 38%, rgba(6,8,12,0) 62%)" }} />
        <div className="absolute inset-y-0 left-0 flex w-[56%] flex-col justify-end p-3 max-[520px]:w-[70%] max-[520px]:p-2">
          {art?.rank && (
            <div className="mb-1">
              <RankSeal rank={art.rank} t={t} size="sm" />
            </div>
          )}
          <h3 className={`${teko.className} text-[30px] uppercase leading-none tracking-[0.06em] max-[520px]:text-[22px]`} style={{ color: AE.gold, textShadow: "2px 2px 0 #000" }}>
            {t(BANNER_TITLE[banner.id][0], BANNER_TITLE[banner.id][1])}
          </h3>
          <p className="mt-1 text-[13px] leading-snug max-[520px]:hidden" style={{ color: "#E2E6EC", textShadow: "1px 1px 0 #000" }}>{t(BANNER_TEXT[banner.id][0], BANNER_TEXT[banner.id][1])}</p>
        </div>
        <style>{`@keyframes mm-ga-in{from{opacity:0;transform:scale(1.04)}to{opacity:1;transform:none}}@media (prefers-reduced-motion: reduce){[style*="mm-ga-in"]{animation:none!important}}`}</style>
      </div>
      <p className="mt-2 hidden text-[13px] leading-snug max-[520px]:block" style={{ color: "#C9CED6" }}>{t(BANNER_TEXT[banner.id][0], BANNER_TEXT[banner.id][1])}</p>

      {/* garantias */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Pity label={t("gaPityRare", "Raro ou melhor garantido")} left={st.toRare} total={rules.pity.rare} color={RANK.A.color} t={t} />
        <Pity label={t("gaPityTop", "Topo garantido")} left={st.toTop} total={rules.pity.top} color={RANK.legendary.color} t={t} />
      </div>
      {banner.id === "characters" && (
        <p className="mt-1.5 text-[12px]" style={{ color: st.guaranteed ? RANK.legendary.color : "#9AA3AE" }}>
          {st.guaranteed ? t("gaGuaranteedOn", "O próximo Topo é garantido no seu alvo.") : t("gaGuaranteedOff", "Próximo Topo: 50% no seu alvo.")}
        </p>
      )}

      {/* alvo — 03/12/2026: a faixa de rostos e a FICHA de quem pode sair (vida, ataque…, consumo de energia) */}
      {banner.id === "characters" && (
        <div className="mt-3">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em]" style={{ color: "#9AA3AE" }}>{t("gaTargetChar", "Seu alvo")}</span>
          <div className="mt-1">
            <ShowcaseStrip t={t} targets={banner.targets ?? []} current={target} onPick={(id) => setTarget(id)} have={(frag) => info(frag)} />
          </div>
          {(() => {
            const sel = (banner.targets ?? []).find((c) => c.id === target)
            return sel ? (
              <div className="mt-2">
                <CharacterShowcase t={t} rules={rules} target={sel} have={info(sel.frag)} />
              </div>
            ) : null
          })()}
        </div>
      )}
      {banner.id === "protections" && (
        <label className="mt-3 block">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em]" style={{ color: "#9AA3AE" }}>{t("gaTargetPiece", "Peça-alvo (opcional)")}</span>
          <select value={target ?? ""} onChange={(e) => setTarget(e.target.value || null)} className="mt-1 w-full px-2 py-2 text-[13px]" style={{ background: AE.well, color: AE.goldSoft, boxShadow: `inset 0 0 0 1px ${AE.brassLine}` }}>
            <option value="">{t("gaNoTarget", "Sem alvo (sorteio entre as peças da classe)")}</option>
            {protTargets.map((p) => {
              const it = items.get(p.id)
              return (
                <option key={p.id} value={p.id}>
                  {RANK[(p.rank as Rank) || "E"].label} · {it ? nameOf(it, t) : p.id} · {info(p.frag).have}/{info(p.frag).need ?? "?"}
                </option>
              )
            })}
          </select>
        </label>
      )}

      {banner.id === "runes" && (
        <label className="mt-3 block">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em]" style={{ color: "#9AA3AE" }}>{t("gaTargetSet", "Conjunto-alvo (opcional)")}</span>
          <select value={target ?? ""} onChange={(e) => setTarget(e.target.value || null)} className="mt-1 w-full px-2 py-2 text-[13px]" style={{ background: AE.well, color: AE.goldSoft, boxShadow: `inset 0 0 0 1px ${AE.brassLine}` }}>
            <option value="">{t("gaNoTargetSet", "Sem alvo (conjunto ao acaso)")}</option>
            {(banner.targets ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {runeSetName(s.id, t)} · {(s.keys ?? []).map((k) => runeKeyName(k, t)).join(" + ")}
              </option>
            ))}
          </select>
        </label>
      )}

      {/* chances publicadas */}
      <button type="button" onClick={() => setShowRates((v) => !v)} className="mt-3 text-[12px] underline" style={{ color: AE.goldSoft }} aria-expanded={showRates}>
        {showRates ? t("gaRatesHide", "Esconder as chances") : t("gaRatesShow", "Ver as chances e as regras")}
      </button>
      {showRates && (
        <div className="mt-2 p-2 text-[12px]" style={{ background: AE.well, color: "#C9CED6", boxShadow: `inset 0 0 0 1px ${AE.brassLine}` }}>
          <table className="w-full">
            <thead>
              <tr style={{ color: "#9AA3AE" }}>
                <th className="text-left font-normal">{banner.id === "characters" ? t("gaColTier", "Faixa") : banner.id === "runes" ? t("gaColGrade", "Grau") : t("gaColClass", "Classe")}</th>
                <th className="text-right font-normal">{t("gaColBase", "Chance base")}</th>
                <th className="text-right font-normal">{banner.id === "runes" ? t("gaColRunes", "Runas") : t("gaColQty", "Fragmentos")}</th>
              </tr>
            </thead>
            <tbody>
              {banner.rates.map((r, i) => (
                <tr key={i}>
                  <td>{r.rank ? <RankSeal rank={r.rank as Rank} t={t} size="sm" /> : <span style={{ color: RANK[TIER_RANK[r.tier]].color }}>{tierName(r.tier)}</span>}</td>
                  <td className="text-right">{r.base.toLocaleString(undefined, { maximumFractionDigits: 2 })}%</td>
                  <td className="text-right">×{r.qty ?? 1}{r.grade ? ` · ${t("gaGradeN", "grau {g}").replace("{g}", ["I", "II", "III", "IV", "V"][r.grade - 1])}` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="mt-2 list-disc space-y-0.5 pl-4">
            <li>{t("gaRuleRare", "A cada {n} giros sem Raro ou melhor, o {n}º é Raro ou melhor.").replaceAll("{n}", String(rules.pity.rare))}</li>
            <li>{t("gaRuleTop", "O {n}º giro sem Topo é Topo. Com essa garantia, o Topo sai em {p}% dos giros em média.").replace("{n}", String(rules.pity.top)).replace("{p}", banner.topConsolidated.toLocaleString(undefined, { maximumFractionDigits: 2 }))}</li>
            <li>{t("gaRuleSeparate", "Cada Convocação tem o seu contador, que não zera quando o catálogo muda.")}</li>
            <li>{banner.id === "runes" ? t("gaRuleRune", "Cada giro entrega uma runa inteira. Ela vai para a sua coleção de runas e não se negocia.") : t("gaRuleOnlyFrag", "Todo prêmio é fragmento. Cada prêmio vale 1/10 da peça daquela classe.")}</li>
            <li>{t("gaRuleSpark2", "Faísca de Éter só se ganha jogando (Domínios e Loja de troca). O Ticket de Faísca o Doutor vende por Gold no Laboratório; cada um vale 1 giro. A Faísca é gasta primeiro.")}</li>
          </ul>
        </div>
      )}

      {/* giro com custo explícito e confirmação */}
      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        {needTarget && <span className="text-[12px]" style={{ color: "#FF6B78" }}>{t("gaNeedTarget", "Escolha o alvo primeiro.")}</span>}
        {!afford(1) && <span className="text-[12px]" style={{ color: AE.muted }}>{t("gaNoSpark", "Sem Faísca nem Ticket: o Doutor vende Tickets no Laboratório de Criogenia.")}</span>}
        {confirm == null ? (
          rules.times.map((n) => (
            <button
              key={n}
              type="button"
              disabled={busy || needTarget || !afford(n)}
              onClick={() => setConfirm(n)}
              className={`${teko.className} px-4 py-2 text-[19px] uppercase disabled:opacity-40`}
              style={{ background: n === 1 ? AE.brassPlate : AE.goldPlate, color: n === 1 ? AE.gold : "#1a1200", boxShadow: "3px 3px 0 #000" }}
            >
              {t("gaPullN", "Convocar {n}×").replace("{n}", String(n))} · {cost(n)} <Sparkles className="inline h-4 w-4" />
            </button>
          ))
        ) : (
          <div className="flex flex-wrap items-center gap-2 p-2" style={{ background: AE.steel, boxShadow: `inset 0 0 0 1px ${AE.gold}` }}>
            <span className="text-[13px]" style={{ color: AE.goldSoft }}>
              {plan(confirm).ticket === 0
                ? t("gaConfirm", "Gastar {c} Faísca(s) de Éter ({a} → {b})?").replace("{c}", String(cost(confirm))).replace("{a}", String(spark)).replace("{b}", String(spark - cost(confirm)))
                : t("gaConfirmMix", "Gastar {s} Faísca(s) e {k} Ticket(s) ({a} → {b} Tickets)?")
                    .replace("{s}", String(plan(confirm).spark))
                    .replace("{k}", String(plan(confirm).ticket))
                    .replace("{a}", String(tickets))
                    .replace("{b}", String(tickets - plan(confirm).ticket))}
            </span>
            <button type="button" onClick={() => setConfirm(null)} className={`${teko.className} px-3 py-1 text-[17px] uppercase`} style={{ background: AE.iron, color: AE.goldSoft, boxShadow: `inset 0 0 0 1px ${AE.brassLine}` }}>
              {t("gaCancel", "Cancelar")}
            </button>
            <button type="button" disabled={busy} onClick={() => onPull(confirm)} className={`${teko.className} flex items-center gap-1 px-3 py-1 text-[17px] uppercase`} style={{ background: AE.goldPlate, color: "#1a1200", boxShadow: "3px 3px 0 #000" }}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("gaConfirmGo", "Convocar")}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function Pity({ label, left, total, color, t }: { label: string; left: number; total: number; color: string; t: Tr }) {
  const done = total - left
  return (
    <div className="p-2" style={{ background: AE.steel, boxShadow: `inset 0 0 0 1px ${AE.brassLine}` }}>
      <div className="flex justify-between text-[12px]" style={{ color: "#C9CED6" }}>
        <span>{label}</span>
        <span style={{ color }}>{t("gaPityLeft", "em até {n} giro(s)").replace("{n}", String(left))}</span>
      </div>
      <div className="mt-1 h-1.5 w-full" style={{ background: AE.well }}>
        <div className="h-full" style={{ width: `${Math.max(0, Math.min(100, (done / total) * 100))}%`, background: color }} />
      </div>
    </div>
  )
}

function HistoryView({ t, info }: { t: Tr; info: (id: string) => RevealItemInfo }) {
  const [list, setList] = useState<(GachaPullResult & { key: string; at: string })[]>([])
  const [next, setNext] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const more = useCallback(async (before: string | null) => {
    const token = getToken()
    if (!token) return
    setLoading(true)
    const r = await getGachaHistory(token, before)
    setLoading(false)
    if (!r.ok) return
    setList((cur) => (before ? [...cur, ...r.data.items] : r.data.items))
    setNext(r.data.next)
  }, [])
  useEffect(() => {
    void more(null)
  }, [more])
  return (
    <div className="mt-3">
      {!loading && !list.length && <p className="text-[13px]" style={{ color: "#9AA3AE" }}>{t("gaHistoryEmpty", "Nenhuma Convocação ainda.")}</p>}
      <ul className="space-y-1.5">
        {list.map((h) => (
          <li key={h.key} className="p-2 text-[12px]" style={{ background: AE.steel, boxShadow: `inset 0 0 0 1px ${AE.brassLine}` }}>
            <div className="flex justify-between" style={{ color: "#9AA3AE" }}>
              <span>{t(BANNER_TITLE[h.banner][0], BANNER_TITLE[h.banner][1])} · {h.times}×</span>
              <span>{new Date(h.at).toLocaleString()}</span>
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {h.results.map((r, i) => (
                <span key={i} className="px-1" style={{ color: RANK[(r.rank as Rank) || TIER_RANK[r.tier]].color, boxShadow: "inset 0 0 0 1px currentColor" }}>
                  {r.item === "rune" ? runeName(r, t) : `${info(r.item).name} ×${r.qty}`}
                </span>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {loading && <Loader2 className="mx-auto my-4 h-5 w-5 animate-spin" style={{ color: AE.goldSoft }} />}
      {next && !loading && (
        <button type="button" onClick={() => more(next)} className="mt-2 text-[12px] underline" style={{ color: AE.goldSoft }}>
          {t("gaHistoryMore", "Ver mais")}
        </button>
      )}
    </div>
  )
}
