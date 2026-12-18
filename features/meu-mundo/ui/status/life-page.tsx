// features/meu-mundo/ui/status/life-page.tsx — a aba VIDA do STATUS (status premium, 10/12/2026).
// S5: expectativa original × atual × modificador, vida restante em faixa (nunca o dia), idade e etapa,
// desenvolvimento, saúde e males, os 7 frutos ancestrais (fruit-art.tsx) e o gráfico da longevidade
// (expectativa × idade natural; perda e fruto marcados). Tudo vem de `character.longevity` — o servidor
// decide (meuMundoLife.js LONGEVITY), a tela só desenha. Servidor antigo: fica só a idade (AgePlate).

import { useState, type ReactNode } from "react"
import type { FruitDomain, LifeFull, LifeLongevity } from "../../types"
import { EVO, archivo, teko } from "./evo-skin"
import { MM } from "../hud/tokens"
import type { PageProps } from "./status-pages"
import { FRUIT_COLOR, FRUIT_DOMAINS, FRUIT_NAME, FruitArt, type FruitState } from "./fruit-art"
import { ailmentWords } from "./life-voice"
import { clanOfBody } from "../../classes"
import { eatFruit } from "../../data"
import { CharRankTag, charRankLabel } from "../kit/rank-seal"
import { RANK, type Rank } from "../kit/aether-tokens"

type Tr = (key: string, fallback: string) => string

function Plate({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="p-3" style={{ background: MM.card, border: `1px solid ${MM.border}` }}>
      <h3 className={`${teko.className} mb-1.5 text-[18px] font-semibold uppercase leading-none tracking-[0.08em]`} style={{ color: EVO.douradoClaro }}>
        {title}
      </h3>
      {children}
    </section>
  )
}

/**
 * IDADE PELA EXPERIÊNCIA (03/12/2026, regra do Alex): jovem → adulto → velho pelo que ele vive e luta
 * (dias + vitórias ÷ 20). Velho = perto da morte (pede a criogenia); chegou lá com ≥ 20 vitórias por
 * dia = SELO DE QUALIDADE, que vale mais na mistura. Servidor antigo não manda `age`: nada aparece.
 */
export function AgePlate({ life, t }: { life: LifeFull; t: Tr }) {
  const a = life.character.age
  if (!a) return null
  const stage = a.stage === "old" ? t("agOld", "Velho") : a.stage === "adult" ? t("agAdult", "Adulto") : t("agYoung", "Jovem")
  const next = a.stage === "young" ? a.adultAt : a.oldAt
  const pct = Math.max(0, Math.min(100, Math.round((100 * a.days) / Math.max(1, next))))
  return (
    <Plate title={t("agTitle", "Idade pela experiência")}>
      <div className={`${archivo.className} text-[14px] leading-snug`} style={{ color: EVO.branco }}>
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold uppercase">{stage}</span>
          {a.quality && (
            <span className="px-2 py-0.5 text-[12px] font-bold uppercase" style={{ background: EVO.douradoClaro, color: "#000" }}>
              {t("agSeal", "Selo de qualidade")}
            </span>
          )}
        </div>
        {a.stage !== "old" && (
          <>
            <div className="mt-1.5 h-1.5 w-full bg-white/10">
              <div className="h-full" style={{ width: `${pct}%`, background: EVO.douradoClaro }} />
            </div>
            <p className="mt-1.5" style={{ color: EVO.mudo }}>
              {(a.stage === "young" ? t("agToAdult", "{d} de {n} dias para virar adulto") : t("agToOld", "{d} de {n} dias para ficar velho"))
                .replace("{d}", String(Math.floor(a.days)))
                .replace("{n}", String(next))}
            </p>
            <p className="mt-1" style={{ color: EVO.mudo }}>
              {t("agRule", "Cada dia conta 1 e cada {w} vitórias contam mais 1. Chegar a velho com {w} vitórias por dia dá o selo de qualidade.").replace(/{w}/g, String(a.dayWins))}
            </p>
          </>
        )}
        {a.stage === "old" && (
          <p className="mt-1 font-semibold" style={{ color: EVO.perigo }}>
            {t("agNearDeath", "Pode morrer a qualquer momento: leve para a criogenia.")}
          </p>
        )}
        <p className="mt-1" style={{ color: EVO.mudo }}>
          {t("agMix", "Na mistura ele vale {p}% dos status.").replace("{p}", a.stage === "old" ? (a.quality ? "15" : "5") : "2,5")}
        </p>
      </div>
    </Plate>
  )
}

// ── números ─────────────────────────────────────────────────────────────────
// CLASSE (10/12/2026): o vigor de nascença sai da classe do personagem (a cor é a da escala dos itens)
const rankOfLon = (lon: LifeLongevity): Rank => (lon.rank && lon.rank in RANK ? (lon.rank as Rank) : "E")
const pct = (v: number, digits = 0) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 100).toFixed(digits).replace(".", ",")}%`
const days = (v: number) => String(Math.max(0, Math.round(v)))
/** Dia do jogo (Brasília, UTC−3 fixo) de um instante. */
const gameDay = (ms: number) => new Date(ms - 3 * 3600 * 1000).toISOString().slice(0, 10)

function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: string }) {
  return (
    <div className="min-w-0 p-2" style={{ background: "rgba(255,255,255,.03)", border: `1px solid ${MM.border}` }}>
      <div className={`${archivo.className} text-[12px] font-semibold uppercase leading-tight tracking-[0.04em]`} style={{ color: EVO.mudo, hyphens: "auto", overflowWrap: "anywhere" }}>
        {label}
      </div>
      <div className={`${teko.className} mt-0.5 text-[28px] font-semibold leading-none`} style={{ color: tone || EVO.branco }}>
        {value}
      </div>
      {sub && (
        <div className={`${archivo.className} mt-1 text-[12px] leading-snug`} style={{ color: EVO.mudo }}>
          {sub}
        </div>
      )}
    </div>
  )
}

/** Expectativa original × atual, modificador, vida restante, idade, desenvolvimento e a conta por extenso. */
function ExpectancyPlate({ lon, life, t }: { lon: LifeLongevity; life: LifeFull; t: Tr }) {
  const dead = life.character.status === "dead"
  const tone = lon.modifier > 0.0005 ? EVO.bom : lon.modifier < -0.0005 ? EVO.perigo : EVO.branco
  const stage = life.character.age?.stage
  const stageText = stage === "old" ? t("agOld", "Velho") : stage === "adult" ? t("agAdult", "Adulto") : t("agYoung", "Jovem")
  return (
    <Plate title={t("lvTitle", "Expectativa de vida")}>
      <div className={`${archivo.className} text-[14px] leading-snug`} style={{ color: EVO.branco }}>
        <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
          <div className="flex items-baseline gap-1.5">
            <span className={`${teko.className} text-[64px] font-semibold leading-[0.8]`} style={{ color: EVO.douradoClaro }}>
              {days(lon.expected)}
            </span>
            <span className={`${teko.className} text-[22px] uppercase`} style={{ color: EVO.mudo }}>
              {t("lvDays", "dias")}
            </span>
          </div>
          <div className="pb-1">
            <div style={{ color: EVO.mudo }}>
              {t("lvOriginal", "Original: {n} dias").replace("{n}", days(lon.original))}
            </div>
            <div className="font-semibold" style={{ color: tone }}>
              {t("lvModifier", "Modificador {p}").replace("{p}", pct(lon.modifier))}
            </div>
          </div>
          <span
            className="mb-1 ml-auto inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.06em]"
            style={{ color: RANK[rankOfLon(lon)].color }}
            title={t("lvRankHint", "Classe de nascença: sorteada ao nascer, só sobe na mistura. Dá a faixa do vigor.")}
          >
            <CharRankTag rank={rankOfLon(lon)} t={t} size="sm" />
            {t("lvRankVigor", "Vigor {p}").replace("{p}", pct(lon.vigor, 1))}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <Stat
            label={t("lvRemaining", "Vida restante")}
            value={dead ? "—" : `${lon.remaining[0]}–${lon.remaining[1]}`}
            sub={dead ? t("lvDead", "Fim da vida") : t("lvRemainingSub", "cerca de {a} a {b} dias").replace("{a}", String(lon.remaining[0])).replace("{b}", String(lon.remaining[1]))}
          />
          <Stat label={t("lvAge", "Idade")} value={days(lon.age)} sub={`${stageText} · ${t("lvOldAt", "velho aos {n}").replace("{n}", days(lon.oldAt))}`} />
          <Stat
            label={t("lvDev", "Desenvolvimento")}
            value={`${Math.round(lon.dev * 100)}%`}
            tone={lon.dev >= 0.9 ? EVO.bom : lon.dev >= 0.75 ? EVO.branco : EVO.ambar}
            sub={t("lvDevSub", "saúde e comida em dia")}
          />
        </div>

        <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-[13px]">
          <dt style={{ color: EVO.mudo }}>{t("lvBase", "Base da espécie")}</dt>
          <dd className="text-right font-semibold">{t("lvNDays", "{n} dias").replace("{n}", String(lon.base))}</dd>
          <dt style={{ color: EVO.mudo }}>{t("lkRank", "Classe")}</dt>
          <dd className="text-right font-semibold" style={{ color: RANK[rankOfLon(lon)].color }}>
            {charRankLabel(rankOfLon(lon), t)} · {pct(lon.vigor, 1)}
          </dd>
          <dt style={{ color: EVO.mudo }}>{t("lvFruitsRow", "Frutos ancestrais")}</dt>
          <dd className="text-right font-semibold" style={{ color: lon.fruitsPct > 0 ? EVO.bom : EVO.mudo }}>
            {lon.fruitsPct > 0 ? `+${String(lon.fruitsPct).replace(".", ",")}%` : "0%"}
          </dd>
          <dt style={{ color: EVO.mudo }}>{t("lvLossRow", "Perda por maus-tratos")}</dt>
          <dd className="text-right font-semibold" style={{ color: lon.lossDays >= 0.5 ? EVO.perigo : EVO.mudo }}>
            {lon.lossDays >= 0.05 ? `−${t("lvNDays", "{n} dias").replace("{n}", lon.lossDays.toFixed(1).replace(".", ","))}` : "—"}
          </dd>
        </dl>
        <p className="mt-2 text-[13px]" style={{ color: EVO.mudo }}>
          {t("lvRule", "Cada dia do jogo é um dia real. Fome, sono, estresse e doença tiram dias para sempre; só os frutos ancestrais aumentam a expectativa de novo.")}
        </p>
      </div>
    </Plate>
  )
}

/** Saúde de agora: saúde e vitalidade (teto) e os males com nome do mundo. */
function HealthPlate({ life, t }: { life: LifeFull; t: Tr }) {
  const c = life.character
  const clan = clanOfBody(life.avatar)
  const bar = (label: string, v: number, color: string) => (
    <div>
      <div className={`${archivo.className} flex justify-between text-[13px]`} style={{ color: EVO.mudo }}>
        <span>{label}</span>
        <span className="font-semibold" style={{ color: EVO.branco }}>{Math.round(v)}%</span>
      </div>
      <div className="mt-1 h-1.5 w-full bg-white/10">
        <div className="h-full" style={{ width: `${Math.max(0, Math.min(100, v))}%`, background: color }} />
      </div>
    </div>
  )
  return (
    <Plate title={t("lvHealth", "Saúde")}>
      <div className="flex flex-col gap-2">
        {bar(t("lvHealthNow", "Saúde"), c.vitals.health, c.vitals.health >= 60 ? EVO.bom : c.vitals.health >= 30 ? EVO.ambar : EVO.perigo)}
        {bar(t("lvVitality", "Vitalidade (teto da saúde)"), c.vitals.vitality, EVO.azul)}
        {(c.ailments || []).map((a) => {
          const [label, text] = ailmentWords(a.id, clan, t)
          return (
            <div key={a.id} className={`${archivo.className} text-[13px] leading-snug`}>
              <span className="font-semibold uppercase" style={{ color: a.level >= 2 ? EVO.perigo : EVO.ambar }}>
                {label}
              </span>
              <span style={{ color: EVO.mudo }}> — {text}</span>
            </div>
          )
        })}
        {!(c.ailments || []).length && (
          <p className={`${archivo.className} text-[13px]`} style={{ color: EVO.mudo }}>
            {t("lvNoAilments", "Nenhum mal no corpo agora.")}
          </p>
        )}
      </div>
    </Plate>
  )
}

/** Os 7 frutos ancestrais: consumido, disponível (na mochila) ou apagado. Comer = servidor (eat_fruit). */
function FruitsPlate({ lon, life, t, act, loadout, compact }: { lon: LifeLongevity } & Pick<PageProps, "life" | "t" | "act" | "loadout" | "compact">) {
  const [eating, setEating] = useState<FruitDomain | null>(null)
  const bag = loadout?.gear?.bag
  const qtyOf = (d: FruitDomain) => {
    const id = `fruto_${d}`
    return bag?.stacks?.[id] ?? bag?.owned?.[id]?.qty ?? 0
  }
  const alive = life.character.status !== "dead"
  const eat = async (d: FruitDomain) => {
    if (!act.gearOp || eating) return
    setEating(d)
    await act.gearOp((tk, key) => eatFruit(tk, key, `fruto_${d}`), t("lvAte", "Fruto comido: a expectativa de vida aumentou para sempre"))
    setEating(null)
  }
  return (
    <Plate title={t("lvFruits", "Frutos ancestrais")}>
      <p className={`${archivo.className} mb-2 text-[13px] leading-snug`} style={{ color: EVO.mudo }}>
        {t("lvFruitsHint", "Um por Domínio, uma vez por personagem. O guardião do setor 10 entrega o primeiro.")}
      </p>
      <div className={`grid gap-2 ${compact ? "grid-cols-4" : "grid-cols-4 xl:grid-cols-7"}`}>
        {FRUIT_DOMAINS.map((d) => {
          const at = lon.fruits[d]
          const have = qtyOf(d)
          const state: FruitState = at ? "eaten" : have > 0 && alive ? "ready" : "locked"
          const name = t(`gear_fruto_${d}`, FRUIT_NAME[d])
          const bonus = `+${String(lon.fruitPct[d]).replace(".", ",")}%`
          return (
            <div
              key={d}
              className="flex min-w-0 flex-col items-center gap-1 p-1.5 text-center"
              style={{ background: "rgba(255,255,255,.03)", border: `1px solid ${state === "ready" ? EVO.dourado : MM.border}` }}
              title={`${name} — ${t(`domName_${d}`, d)}`}
            >
              <FruitArt domain={d} state={state} size={compact ? 52 : 64} />
              <span className={`${teko.className} text-[18px] font-semibold leading-none`} style={{ color: state === "locked" ? EVO.mudoEscuro : FRUIT_COLOR[d] }}>
                {bonus}
              </span>
              <span className={`${archivo.className} line-clamp-2 text-[11px] leading-tight`} style={{ color: state === "locked" ? EVO.mudoEscuro : EVO.branco }}>
                {name}
              </span>
              {state === "ready" && (
                <button
                  type="button"
                  disabled={!!eating || act.busy}
                  onClick={() => void eat(d)}
                  className={`${archivo.className} mt-0.5 min-h-[32px] w-full px-1 text-[12px] font-bold uppercase disabled:opacity-50`}
                  style={{ background: EVO.douradoClaro, color: "#000" }}
                >
                  {eating === d ? "…" : t("lvEat", "Comer")}
                </button>
              )}
              {state === "eaten" && (
                <span className={`${archivo.className} text-[11px] font-semibold uppercase`} style={{ color: EVO.bom }}>
                  {t("lvEaten", "Comido")}
                </span>
              )}
            </div>
          )
        })}
      </div>
    </Plate>
  )
}

/**
 * Gráfico da longevidade: expectativa atual por dia (dourado), a original (pontilhada), a idade natural
 * (azul — a passagem dos dias, nunca pintada como perda) e a faixa de velho (E − 5 até E). Marcas: fruto
 * ▲ verde, perda ▼ vermelha. Números fora do SVG (legenda) para ler no celular.
 */
function LongevityChart({ lon, t, now }: { lon: LifeLongevity; t: Tr; now: number }) {
  const today = now ? gameDay(now) : ""
  const rows = [...lon.history.filter((h) => h[0] !== today), [today, lon.expected, lon.age, lon.lossDays] as [string, number, number, number]]
  const W = 600
  const H = 200
  const PAD = { l: 8, r: 8, t: 10, b: 18 }
  const top = Math.max(lon.original, ...rows.map((r) => Math.max(r[1], r[2]))) * 1.1 || 1
  const x = (i: number) => PAD.l + (rows.length === 1 ? (W - PAD.l - PAD.r) : (i * (W - PAD.l - PAD.r)) / (rows.length - 1))
  const y = (v: number) => PAD.t + (1 - Math.max(0, v) / top) * (H - PAD.t - PAD.b)
  const line = (k: 1 | 2) => rows.map((r, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(r[k]).toFixed(1)}`).join(" ")
  const band = rows.map((r, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(r[1]).toFixed(1)}`).join(" ") +
    rows.map((r, i) => ` L${x(rows.length - 1 - i).toFixed(1)} ${y(rows[rows.length - 1 - i][1] - 5).toFixed(1)}`).join("") + "Z"
  const fruitAt = new Map<string, FruitDomain>()
  for (const d of FRUIT_DOMAINS) if (lon.fruits[d]) fruitAt.set(gameDay(lon.fruits[d] as number), d)
  const losses = rows.map((r, i) => (i > 0 && Math.floor(r[3]) > Math.floor(rows[i - 1][3]) ? i : -1)).filter((i) => i >= 0)
  const single = rows.length === 1
  const legend: [string, string, string, boolean?][] = [
    [EVO.douradoClaro, t("lvLegendExp", "Expectativa atual"), days(lon.expected)],
    [EVO.mudo, t("lvLegendOrig", "Original"), days(lon.original), true],
    [EVO.azul, t("lvLegendAge", "Idade"), days(lon.age)],
  ]
  return (
    <Plate title={t("lvChart", "Histórico da longevidade")}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={t("lvChart", "Histórico da longevidade")}>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={PAD.l} x2={W - PAD.r} y1={PAD.t + f * (H - PAD.t - PAD.b)} y2={PAD.t + f * (H - PAD.t - PAD.b)} stroke="rgba(255,255,255,.06)" />
        ))}
        {!single && <path d={band} fill={EVO.perigo} opacity={0.12} />}
        <line x1={PAD.l} x2={W - PAD.r} y1={y(lon.original)} y2={y(lon.original)} stroke={EVO.mudo} strokeDasharray="5 5" strokeWidth={1.5} />
        {!single && <path d={line(2)} fill="none" stroke={EVO.azul} strokeWidth={2} strokeLinejoin="round" />}
        {!single && <path d={line(1)} fill="none" stroke={EVO.douradoClaro} strokeWidth={2.5} strokeLinejoin="round" />}
        <circle cx={x(rows.length - 1)} cy={y(lon.expected)} r={4} fill={EVO.douradoClaro} />
        <circle cx={x(rows.length - 1)} cy={y(lon.age)} r={3.5} fill={EVO.azul} />
        {rows.map((r, i) =>
          fruitAt.has(r[0]) ? (
            <path key={`f${i}`} d={`M${x(i)} ${y(r[1]) - 14}l6 10h-12Z`} fill={EVO.bom} />
          ) : null,
        )}
        {losses.map((i) => (
          <path key={`l${i}`} d={`M${x(i)} ${y(rows[i][1]) + 14}l6 -10h-12Z`} fill={EVO.perigo} />
        ))}
        <text x={PAD.l} y={H - 4} fontSize={12} fill={EVO.mudo}>{rows[0][0].slice(5).split("-").reverse().join("/")}</text>
        <text x={W - PAD.r} y={H - 4} fontSize={12} fill={EVO.mudo} textAnchor="end">{t("lvToday", "hoje")}</text>
      </svg>
      <div className={`${archivo.className} mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px]`} style={{ color: EVO.mudo }}>
        {legend.map(([c, label, v, dash]) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0 w-4" style={{ borderTop: `2px ${dash ? "dashed" : "solid"} ${c}` }} />
            {label} <b style={{ color: EVO.branco }}>{v}</b>
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5"><span style={{ color: EVO.bom }}>▲</span>{t("lvLegendFruit", "fruto")}</span>
        <span className="inline-flex items-center gap-1.5"><span style={{ color: EVO.perigo }}>▼</span>{t("lvLegendLoss", "perda")}</span>
        <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2.5 w-3" style={{ background: EVO.perigo, opacity: 0.35 }} />{t("lvLegendOld", "idade de velho")}</span>
      </div>
      {single && (
        <p className={`${archivo.className} mt-1 text-[12px]`} style={{ color: EVO.mudo }}>
          {t("lvChartSoon", "O histórico começa a desenhar quando o primeiro dia fechar.")}
        </p>
      )}
    </Plate>
  )
}

export function LifePage({ life, t, compact, act, loadout }: PageProps) {
  const lon = life.character.longevity
  const now = Date.parse(life.now) || 0
  if (!lon) {
    return (
      <div className={compact ? "flex flex-col gap-2 pb-3" : "grid h-full grid-cols-2 gap-4 overflow-y-auto pr-1"}>
        <div className="flex flex-col gap-2">
          <AgePlate life={life} t={t} />
        </div>
      </div>
    )
  }
  const left = (
    <>
      <ExpectancyPlate lon={lon} life={life} t={t} />
      <HealthPlate life={life} t={t} />
      <AgePlate life={life} t={t} />
    </>
  )
  const right = (
    <>
      <FruitsPlate lon={lon} life={life} t={t} act={act} loadout={loadout} compact={compact} />
      <LongevityChart lon={lon} t={t} now={now} />
    </>
  )
  if (compact) {
    return (
      <div className="flex flex-col gap-2 pb-3">
        <ExpectancyPlate lon={lon} life={life} t={t} />
        <FruitsPlate lon={lon} life={life} t={t} act={act} loadout={loadout} compact />
        <LongevityChart lon={lon} t={t} now={now} />
        <HealthPlate life={life} t={t} />
        <AgePlate life={life} t={t} />
      </div>
    )
  }
  return (
    <div className="grid h-full grid-cols-[1fr_1.1fr] gap-4 overflow-y-auto pr-1">
      <div className="flex min-w-0 flex-col gap-3">{left}</div>
      <div className="flex min-w-0 flex-col gap-3">{right}</div>
    </div>
  )
}
