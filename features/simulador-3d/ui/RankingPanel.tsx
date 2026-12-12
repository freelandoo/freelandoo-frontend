"use client"

// Ranking da temporada e resultado do jogador (fatia B4), por cima da cidade 3D.
// Dados: GET /politics/simulator/ranking (público, 3 recortes, paginado) e
// GET /politics/simulator/me/result (nota, componentes, penalidades, selo).
// A ordem é a do backend (nota → nota antes das penalidades → selo); a tela não reordena.

import { useEffect, useRef, useState } from "react"
import { Check, Copy, Loader2, Trophy, X } from "lucide-react"
import type { CareerRole, CitySession, RankingItem, RankingScope, SeasonResult } from "../types"
import { getMyResult, getRanking, prevSeason, type FixtureKey } from "../api"

type Tr = (key: string, fallback: string) => string

const PANEL = "fl-sharp border-2 border-[#0B0B0D] bg-[#111A26]/95 text-[#F5F1E8] shadow-[4px_4px_0_0_#0B0B0D]"
const GOLD = "#F2B705"
const PAGE = 50
/** Teto do impacto de um componente, em faixas (SCORE.maxBands do modelo). */
const MAX_BANDS = 3

const COMP_PT: Record<string, string> = {
  educacao: "Educação",
  saude: "Saúde",
  seguranca: "Segurança",
  saneamento: "Saneamento",
  emprego_renda: "Emprego e renda",
  crescimento_economico: "Crescimento econômico",
  produtividade: "Produtividade",
  sustentabilidade_fiscal: "Contas em dia",
  capacidade_investimento: "Capacidade de investir",
  reducao_pobreza: "Redução da pobreza",
}
const PEN_PT: Record<string, string> = {
  piso_educacao: "Educação abaixo do piso",
  piso_saude: "Saúde abaixo do piso",
  pessoal_rcl: "Folha acima do limite",
  deficit: "Déficit acima do limite",
  imprevisto: "Escândalo abafado",
}

const nf = (v: number | null | undefined, d = 2) =>
  v == null ? "—" : v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d })

export function RankingPanel({
  session,
  pending,
  fixture,
  initialSeason,
  onClose,
  tr,
}: {
  session: CitySession | null
  pending: boolean
  fixture: FixtureKey | null
  /** Temporada aberta ao montar (o aviso de fim de temporada abre na anterior). */
  initialSeason?: string | null
  onClose: () => void
  tr: Tr
}) {
  const current = session?.season_id ?? null
  const seasons = current ? [current, prevSeason(current)] : []
  const [season, setSeason] = useState<string | null>(initialSeason ?? current)
  const [scope, setScope] = useState<RankingScope>("nacional")
  // A11: ranking por cargo; abre no cargo da sessão
  const [role, setRole] = useState<CareerRole>(session?.role ?? "prefeito")
  const [items, setItems] = useState<RankingItem[]>([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [tiebreak, setTiebreak] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [result, setResult] = useState<SeasonResult | null | undefined>(undefined)
  const closeRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => closeRef.current?.focus(), [])

  // resultado do jogador na temporada escolhida
  useEffect(() => {
    if (!session) {
      setResult(null)
      return
    }
    let cancelled = false
    setResult(undefined)
    getMyResult(season, fixture)
      .then((r) => !cancelled && setResult(r))
      .catch(() => !cancelled && setResult(null))
    return () => {
      cancelled = true
    }
  }, [season, fixture, session])

  // lista: troca de recorte ou temporada recomeça da página 1
  useEffect(() => {
    const ac = new AbortController()
    setLoading(true)
    setError(false)
    getRanking(
      { role, scope, uf: session?.municipio.uf, ibge: session?.cod_municipio, season, page: 1, limit: PAGE },
      fixture,
      ac.signal,
    )
      .then((r) => {
        setItems(r.items)
        setPage(1)
        setHasMore(r.has_more)
        setTiebreak(r.tiebreak)
      })
      .catch((e) => {
        if ((e as Error).name !== "AbortError") setError(true)
      })
      .finally(() => !ac.signal.aborted && setLoading(false))
    return () => ac.abort()
  }, [role, scope, season, fixture, session])

  const more = () => {
    setLoading(true)
    getRanking({ role, scope, uf: session?.municipio.uf, ibge: session?.cod_municipio, season, page: page + 1, limit: PAGE }, fixture)
      .then((r) => {
        setItems((xs) => [...xs, ...r.items])
        setPage(r.page)
        setHasMore(r.has_more)
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }

  const mine = result?.auditHash ?? null
  const scopes: { key: RankingScope; label: string; disabled: boolean }[] = [
    { key: "nacional", label: tr("sim3dRankNational", "Brasil"), disabled: false },
    { key: "uf", label: session?.municipio.uf ?? "UF", disabled: !session || role === "presidente" },
    { key: "cidade", label: session?.municipio.nome ?? tr("sim3dRankCity", "Cidade"), disabled: !session || role === "presidente" },
  ]
  const roles: { key: CareerRole; label: string }[] = [
    { key: "prefeito", label: tr("sim3dRankRolePrefeito", "Prefeitos") },
    { key: "governador", label: tr("sim3dRankRoleGovernador", "Governadores") },
    { key: "presidente", label: tr("sim3dRankRolePresidente", "Presidente") },
  ]
  const pickRole = (r: CareerRole) => {
    setRole(r)
    if (r === "presidente") setScope("nacional")
  }

  return (
    <div
      className="absolute inset-0 z-30 flex items-stretch justify-center bg-[#0B0B0D]/45 p-2 pb-20 md:items-center md:p-6"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="sim3d-rank-title"
        className={`${PANEL} flex max-h-full w-full max-w-4xl flex-col overflow-hidden`}
        data-sim3d="ranking"
      >
        {/* cabeçalho */}
        <header className="flex flex-wrap items-center gap-2 border-b-2 border-[#0B0B0D] px-3 py-2">
          <Trophy className="h-4 w-4" style={{ color: GOLD }} />
          <h2 id="sim3d-rank-title" className="text-sm font-black uppercase tracking-[0.14em]">
            {tr("sim3dRankTitle", "Ranking da temporada")}
          </h2>
          <div className="ml-auto flex items-center gap-1" role="group" aria-label={tr("sim3dSeason", "Temporada")}>
            {seasons.map((s, i) => (
              <button
                key={s}
                type="button"
                onClick={() => setSeason(s)}
                aria-pressed={season === s}
                className={`fl-sharp border border-[#0B0B0D] px-2 py-0.5 text-[11px] font-extrabold ${season === s ? "text-[#0B0B0D]" : "hover:bg-white/10"}`}
                style={season === s ? { background: GOLD } : undefined}
              >
                {i === 0 ? tr("sim3dSeasonCurrent", "Atual") : tr("sim3dSeasonPrev", "Anterior")} · {s}
              </button>
            ))}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={tr("sim3dClose", "Fechar")}
            className="fl-sharp border border-[#0B0B0D] p-1 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#F2B705]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {pending && season === current && (
          <p className="border-b-2 border-[#0B0B0D] px-3 py-1.5 text-[11px] font-bold text-[#0B0B0D]" style={{ background: GOLD }}>
            {tr("sim3dRankPending", "Resultados pendentes: as posições são as do último tique da meia-noite.")}
          </p>
        )}

        <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:overflow-hidden">
          {/* meu resultado */}
          <div className="border-b-2 border-[#0B0B0D] p-3 md:overflow-y-auto md:border-b-0 md:border-r-2">
            <ResultCard result={result} hasSession={!!session} tr={tr} />
          </div>

          {/* lista */}
          <div className="flex min-h-0 flex-col p-3 md:overflow-hidden">
            <div className="mb-1 flex gap-1" role="tablist" aria-label={tr("sim3dRankRole", "Cargo")} data-sim3d="ranking-roles">
              {roles.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  role="tab"
                  aria-selected={role === r.key}
                  onClick={() => pickRole(r.key)}
                  data-sim3d={`ranking-role-${r.key}`}
                  className={`fl-sharp min-w-0 flex-1 truncate border-2 border-[#0B0B0D] px-2 py-0.5 text-[11px] font-extrabold ${role === r.key ? "bg-[#F5F1E8] text-[#0B0B0D]" : "hover:bg-white/10"}`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <div className="mb-2 flex gap-1" role="tablist" aria-label={tr("sim3dRankScope", "Recorte")}>
              {scopes.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  role="tab"
                  aria-selected={scope === s.key}
                  disabled={s.disabled}
                  onClick={() => setScope(s.key)}
                  className={`fl-sharp min-w-0 flex-1 truncate border-2 border-[#0B0B0D] px-2 py-1 text-xs font-extrabold disabled:opacity-40 ${scope === s.key ? "text-[#0B0B0D]" : "hover:bg-white/10"}`}
                  style={scope === s.key ? { background: GOLD } : undefined}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <ol className="min-h-0 flex-1 space-y-1 md:overflow-y-auto md:pr-1" data-sim3d="ranking-list">
              {items.map((it, i) => {
                const me = mine != null && it.audit_hash === mine
                const tie = items[i - 1]?.score === it.score || items[i + 1]?.score === it.score
                return (
                  <li
                    key={`${it.audit_hash}-${it.position}`}
                    className={`fl-sharp flex items-center gap-2 border px-2 py-1.5 ${me ? "border-[#0B0B0D] text-[#0B0B0D]" : "border-white/10"}`}
                    style={me ? { background: GOLD } : undefined}
                    aria-current={me ? "true" : undefined}
                  >
                    <span className="w-9 shrink-0 text-right text-sm font-black tabular-nums">#{it.position}</span>
                    <Avatar item={it} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-extrabold">
                        {it.player.display_name}
                        {me && <span className="ml-1 text-[10px] font-black uppercase">· {tr("sim3dRankYou", "você")}</span>}
                      </span>
                      <span className={`block truncate text-[10px] ${me ? "opacity-80" : "opacity-60"}`}>
                        {it.ente ? `${it.ente.nome} · ${tr("sim3dRankFrom", "origem")} ${it.municipio.nome}` : `${it.municipio.nome} · ${it.municipio.uf}`} · {tr("sim3dMonth", "Mês")}{" "}
                        {it.month}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-sm font-black tabular-nums">{nf(it.score)}</span>
                      {tie && (
                        <span className="block text-[9px] font-bold uppercase opacity-70" title={tiebreak.join(" → ")}>
                          {tr("sim3dRankTie", "desempate")}
                        </span>
                      )}
                    </span>
                  </li>
                )
              })}
            </ol>

            {loading && (
              <p className="mt-2 flex items-center gap-2 text-xs opacity-80">
                <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: GOLD }} /> {tr("sim3dLoadingShort", "Carregando…")}
              </p>
            )}
            {!loading && error && <p className="mt-2 text-xs text-[#FCA5A5]">{tr("sim3dRankError", "Não deu para carregar o ranking. Tente de novo.")}</p>}
            {!loading && !error && items.length === 0 && (
              <p className="mt-2 text-xs opacity-70">{tr("sim3dRankEmpty", "Ninguém nesta lista ainda.")}</p>
            )}
            {!loading && hasMore && (
              <button
                type="button"
                onClick={more}
                className="fl-sharp mt-2 border-2 border-[#0B0B0D] px-3 py-1 text-xs font-extrabold text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D]"
                style={{ background: GOLD }}
              >
                {tr("sim3dRankMore", "Ver mais")}
              </button>
            )}
            <p className="mt-2 text-[10px] opacity-60">
              {tr("sim3dRankTiebreak", "Ordem: nota; empate vai pela nota antes das penalidades e depois pelo selo de auditoria.")}
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}

function Avatar({ item }: { item: RankingItem }) {
  const initial = (item.player.display_name || item.player.username || "?").trim().charAt(0).toUpperCase()
  // avatar é a única coisa redonda permitida
  return item.player.avatar_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={item.player.avatar_url} alt="" className="h-7 w-7 shrink-0 rounded-full border border-[#0B0B0D] object-cover" loading="lazy" />
  ) : (
    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-[#0B0B0D] bg-[#24364D] text-xs font-black text-[#F5F1E8]">
      {initial}
    </span>
  )
}

function ResultCard({ result, hasSession, tr }: { result: SeasonResult | null | undefined; hasSession: boolean; tr: Tr }) {
  const [copied, setCopied] = useState(false)
  if (result === undefined)
    return (
      <p className="flex items-center gap-2 text-xs opacity-80">
        <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: GOLD }} /> {tr("sim3dLoadingShort", "Carregando…")}
      </p>
    )
  if (result === null)
    return (
      <p className="text-sm opacity-80">
        {hasSession ? tr("sim3dRankNotPlayed", "Você não jogou esta temporada.") : tr("sim3dRankNoSession", "Entre numa cidade para aparecer no ranking.")}
      </p>
    )

  const comps = Object.entries(result.components)
  const pens = Object.entries(result.penalties?.kinds ?? {}).filter(([, n]) => n > 0)
  const copy = () => {
    navigator.clipboard?.writeText(result.auditHash).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    })
  }

  return (
    <div className="space-y-3" data-sim3d="result">
      {result.final ? (
        <p className="fl-sharp border-2 border-[#0B0B0D] px-2 py-1 text-xs font-black uppercase tracking-[0.12em] text-[#0B0B0D]" style={{ background: GOLD }}>
          {tr("sim3dSeasonClosed", "Temporada encerrada")} · {result.season.id}
        </p>
      ) : (
        <p className="text-[10px] font-extrabold uppercase tracking-[0.18em]" style={{ color: GOLD }}>
          {tr("sim3dSeasonOngoing", "Parcial · mês {m} de {t}").replace("{m}", String(result.month)).replace("{t}", String(result.months))}
        </p>
      )}

      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">{result.municipio.nome} · {result.municipio.uf}</p>
        <p className="text-4xl font-black tabular-nums leading-none">{nf(result.score)}</p>
        {result.gross != null && result.penalty > 0 && (
          <p className="mt-1 text-[11px] opacity-80">
            {tr("sim3dScoreLine", "Evolução {g} − penalidades {p}").replace("{g}", nf(result.gross)).replace("{p}", nf(result.penalty))}
          </p>
        )}
      </div>

      <div className="grid grid-cols-3 gap-1">
        {(["nacional", "uf", "cidade"] as const).map((k) => (
          <div key={k} className="fl-sharp border border-white/15 px-2 py-1">
            <p className="truncate text-[9px] font-bold uppercase tracking-wider opacity-70">
              {k === "nacional" ? tr("sim3dRankNational", "Brasil") : k === "uf" ? result.municipio.uf : tr("sim3dRankCity", "Cidade")}
            </p>
            <p className="text-base font-black tabular-nums">{result.positions[k] != null ? `#${result.positions[k]}` : "—"}</p>
            <p className="text-[9px] opacity-60">
              {tr("sim3dRankOf", "de {n}").replace("{n}", String(result.totals[k] ?? 0))}
            </p>
          </div>
        ))}
      </div>

      <div>
        <h3 className="mb-1 text-[10px] font-extrabold uppercase tracking-[0.18em]" style={{ color: GOLD }}>
          {tr("sim3dComponents", "De onde vem a nota")}
        </h3>
        <ul className="space-y-1">
          {comps.map(([k, v]) => (
            <li key={k} className="grid grid-cols-[minmax(0,1fr)_88px_44px] items-center gap-2 text-[11px]">
              <span className="truncate">{tr(`simComp_${k}`, COMP_PT[k] || k)}</span>
              <span className="relative h-2 bg-white/10" aria-hidden>
                <span className="absolute inset-y-0 left-1/2 w-px bg-white/40" />
                {v != null && (
                  <span
                    className="absolute inset-y-0"
                    style={{
                      background: v >= 0 ? "#3FB950" : "#E5534B",
                      left: v >= 0 ? "50%" : `${50 - (Math.min(MAX_BANDS, -v) / MAX_BANDS) * 50}%`,
                      width: `${(Math.min(MAX_BANDS, Math.abs(v)) / MAX_BANDS) * 50}%`,
                    }}
                  />
                )}
              </span>
              <span className={`text-right tabular-nums ${v == null ? "opacity-50" : ""}`}>{v == null ? tr("sim3dNoData", "sem dado") : nf(v)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-1 text-[10px] opacity-60">{tr("sim3dComponentsHint", "Em faixas do indicador desde o início do mandato. Sem dado não pontua.")}</p>
      </div>

      <div>
        <h3 className="mb-1 text-[10px] font-extrabold uppercase tracking-[0.18em]" style={{ color: GOLD }}>
          {tr("simPenalties", "Penalidades")}
        </h3>
        {pens.length === 0 ? (
          <p className="text-[11px] opacity-70">{tr("sim3dNoPenalties", "Nenhuma.")}</p>
        ) : (
          <ul className="space-y-0.5 text-[11px]">
            {pens.map(([k, n]) => (
              <li key={k} className="flex justify-between">
                <span>{tr(`simPen_${k}`, PEN_PT[k] || k)}</span>
                <b className="tabular-nums text-[#FCA5A5]">−{n}</b>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="fl-sharp border border-white/15 p-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em]" style={{ color: GOLD }}>
            {tr("simAudit", "Selo de auditoria")}
          </p>
          <button
            type="button"
            onClick={copy}
            className="fl-sharp flex items-center gap-1 border border-[#0B0B0D] px-1.5 py-0.5 text-[10px] font-bold hover:bg-white/10"
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            {copied ? tr("sim3dCopied", "Copiado") : tr("sim3dCopy", "Copiar")}
          </button>
        </div>
        <p className="mt-1 break-all font-mono text-[10px] opacity-80" data-sim3d="audit">{result.auditHash}</p>
        <p className="mt-1 text-[10px] opacity-60">
          {tr("sim3dAuditHint", "Modelo {v} · semente {s}. Mesma semente e mesmas decisões dão a mesma nota e o mesmo selo.")
            .replace("{v}", result.model_version)
            .replace("{s}", result.seed)}
        </p>
      </div>
    </div>
  )
}
