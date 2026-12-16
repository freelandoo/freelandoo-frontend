"use client"

// A PÁGINA UNIVERSAL DO MUNICÍPIO — uma peça para os 5.571, alimentada pelo
// `GET /politics/municipios/:ibge`. Serve à rota `/politica/municipios/[ibge]`
// e ao Status da Cidade (a cidade de quem olha).
//
// ⚠️ A TELA NÃO CALCULA NADA: cor, percentual e ano vêm prontos do backend
// (`politicsStatus.js`, puro e testado). Aqui só se desenha. Recalcular no
// front seria a segunda régua — e a primeira correção entraria só numa.
//
// ⚠️ SEM DADO = CINZA E DITO: "Sem dados" com a fonte pendente. Nunca zero.
//
// ⚠️ EMENDAS NUNCA SOMAM À RECEITA: as especiais já estão dentro das
// transferências da União; a tela mostra a fatia, não um total novo.

import { useEffect, useState } from "react"
import { AlertCircle, ChevronDown, ExternalLink, Info, Loader2 } from "lucide-react"
import { useLocale, useTranslations } from "@/components/i18n/I18nProvider"
import { politicsApi, type AreaView, type CityStatus, type IndicatorView, type YearValue } from "./politica-api"
import { CARD, GOLD, STATUS_HEX, STEEL, StateBox, StatusDot, brlCompact, fmtPct, fmtValue } from "./politica-ui"

export function CityStatusView({ cod, onLoaded }: { cod: string | number; onLoaded?: (d: CityStatus) => void }) {
  const tr = useTranslations("Politica")
  const [data, setData] = useState<CityStatus | null>(null)
  const [error, setError] = useState("")
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    let cancelled = false
    setData(null)
    setError("")
    setSlow(false)
    const t = setTimeout(() => !cancelled && setSlow(true), 2500)
    politicsApi
      .municipio(cod)
      .then((d) => {
        if (cancelled) return
        setData(d)
        onLoaded?.(d)
      })
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : String(e)))
      .finally(() => clearTimeout(t))
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [cod, onLoaded])

  if (error) {
    return (
      <StateBox
        icon={<AlertCircle className="h-6 w-6" />}
        title={tr("cityLoadFailed", "Não deu pra abrir este município.")}
        desc={error}
        accent={STEEL}
      />
    )
  }
  if (!data) {
    return (
      <div className={`${CARD} flex items-center gap-3 p-5`}>
        <Loader2 className="h-5 w-5 animate-spin text-[#9AA6B5]" />
        <p className="text-sm text-[#C9D2DD]">
          {slow
            ? tr("cityFetching", "Buscando os dados oficiais desta cidade no Tesouro e no IBGE. Na primeira vez leva alguns segundos.")
            : tr("cityLoading", "Carregando…")}
        </p>
      </div>
    )
  }
  return <CityStatusBody data={data} />
}

function CityStatusBody({ data }: { data: CityStatus }) {
  const tr = useTranslations("Politica")
  const locale = useLocale()
  const { municipio: m, overall, header, areas, spending, amendments, subsidies } = data
  const scored = areas.filter((a) => a.in_overall)
  const extra = areas.filter((a) => !a.in_overall)

  return (
    <div className="space-y-6">
      {/* Cabeçalho da cidade */}
      <div className={`${CARD} p-4 md:p-5`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#9AA6B5]">
              {tr("ibgeCode", "Código IBGE")} {m.cod_municipio}
              {m.nome_rgint ? ` · ${m.nome_rgint}` : ""}
            </p>
            <h2 className="fl-display mt-1 text-3xl leading-none md:text-4xl">
              {m.nome} <span className="text-[#9AA6B5]">· {m.uf}</span>
            </h2>
          </div>
          <div className="flex flex-col items-end gap-1">
            <StatusDot color={overall.color} size="lg" withLabel />
            <span className="text-[11px] text-[#9AA6B5]">
              {tr("areasCount", "{g} atendem · {y} atenção · {r} abaixo · {n} sem dados")
                .replace("{g}", String(overall.counts.green ?? 0))
                .replace("{y}", String(overall.counts.yellow ?? 0))
                .replace("{r}", String(overall.counts.red ?? 0))
                .replace("{n}", String(overall.counts.gray ?? 0))}
            </span>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-px border-2 border-[#0B0B0D] bg-[#0B0B0D] md:grid-cols-4">
          <Fact label={tr("hPop", "População")} v={header.populacao} fmt={(x) => fmtValue(x, "people", locale)} />
          <Fact label={tr("hPib", "PIB")} v={header.pib} fmt={(x) => brlCompact(x, locale)} />
          <Fact label={tr("hPibPc", "PIB por habitante")} v={header.pib_pc} fmt={(x) => fmtValue(x, "brl_pc", locale)} />
          <Fact label={tr("hProd", "PIB por trabalhador")} v={header.produtividade} fmt={(x) => fmtValue(x, "brl_pc", locale)} />
          <Fact label={tr("hReceita", "Receita total")} v={header.receita_total} fmt={(x) => brlCompact(x, locale)} />
          <Fact label={tr("hPropria", "Receita própria")} v={header.receita_propria} fmt={(x) => brlCompact(x, locale)} />
          <Fact label={tr("hTransf", "Transferências")} v={header.transferencias} fmt={(x) => brlCompact(x, locale)} />
          <Fact label={tr("hEmendas", "Emendas especiais")} v={header.emendas_especiais} fmt={(x) => brlCompact(x, locale)} />
        </dl>
        {data.updated_at && (
          <p className="mt-3 text-[11px] text-[#9AA6B5]">
            {tr("updatedAt", "Dados buscados em")} {new Date(data.updated_at).toLocaleDateString(locale)}
          </p>
        )}
      </div>

      {/* Áreas da nota geral */}
      <section>
        <SectionTitle>{tr("areasTitle", "Como a cidade está, área por área")}</SectionTitle>
        <div className="grid gap-3 md:grid-cols-2">
          {scored.map((a) => (
            <AreaCard key={a.key} area={a} />
          ))}
        </div>
      </section>

      {extra.length > 0 && (
        <section>
          <SectionTitle>{tr("dependencyTitle", "Dependência financeira")}</SectionTitle>
          <p className="mb-3 text-sm text-[#C9D2DD]">
            {tr(
              "dependencyNote",
              "Mostra quanto da receita vem de transferências. Não entra na cor geral: depender de repasse não é sinal de má gestão."
            )}
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {extra.map((a) => (
              <AreaCard key={a.key} area={a} defaultOpen />
            ))}
          </div>
        </section>
      )}

      {/* Para onde vai o dinheiro? */}
      <section>
        <SectionTitle>{tr("spendingTitle", "Para onde vai o dinheiro?")}</SectionTitle>
        <p className="mb-3 text-sm text-[#C9D2DD]">
          {spending.year
            ? tr("spendingNote", "Despesa liquidada em {y}, em % da receita total do mesmo ano (sem intraorçamentárias).").replace(
                "{y}",
                String(spending.year)
              )
            : tr("spendingNone", "O Tesouro ainda não entregou as contas desta cidade.")}
        </p>
        <div className={`${CARD} divide-y-2 divide-[#0B0B0D]`}>
          {spending.items.map((s) => {
            const w = s.pct_receita != null ? Math.max(1, Math.min(100, s.pct_receita)) : 0
            const money = !s.unit || s.unit === "brl"
            return (
              <div key={s.key} className="px-3 py-2.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-bold">{s.label}</span>
                  <span className="shrink-0 text-sm tabular-nums">
                    {s.value != null && !money ? (
                      <>
                        {fmtValue(s.value, "people", locale)} <span className="text-[#9AA6B5]">{tr("spendingPeople", "pessoas")}</span>
                        {s.year != null && <span className="ml-1 text-[11px] text-[#9AA6B5]">{s.year}</span>}
                      </>
                    ) : s.value != null ? (
                      <>
                        {brlCompact(s.value, locale)} <span className="text-[#9AA6B5]">· {fmtPct(s.pct_receita, locale)}</span>
                      </>
                    ) : (
                      <span className="text-[#9AA6B5]">
                        {s.available
                          ? tr("noValue", "Sem dados")
                          : s.source?.status === "no_national_source"
                            ? tr("sourceNoNational", "Sem fonte nacional")
                            : tr("sourcePending", "Fonte pendente")}
                      </span>
                    )}
                  </span>
                </div>
                <div className="mt-1.5 h-2 bg-[#0A1018]">
                  {s.value != null && money && <div className="h-2" style={{ width: `${w}%`, background: GOLD }} />}
                </div>
                {(s.note || (!s.available && s.source)) && (
                  <p className="mt-1 text-[11px] text-[#9AA6B5]">
                    {s.note}
                    {!s.available && s.source ? ` ${tr("sourceLabel", "Fonte")}: ${s.source.name}.` : ""}
                  </p>
                )}
              </div>
            )
          })}
        </div>
        <p className="mt-2 text-[11px] text-[#9AA6B5]">
          {tr(
            "spendingAmendNote",
            "Quanto de cada área veio de emenda parlamentar: sem evidência documental por área na contabilidade da prefeitura, por isso não é presumido."
          )}
        </p>
      </section>

      {/* Emendas */}
      <section>
        <SectionTitle>{tr("amendTitle", "Emendas parlamentares")}</SectionTitle>
        <div className={`${CARD} p-4`}>
          {amendments.especial ? (
            <>
              <p className="text-sm">
                {tr("amendEspecial", "Transferências especiais (emendas \"Pix\") recebidas em {y}:").replace(
                  "{y}",
                  String(amendments.especial.year)
                )}{" "}
                <strong className="tabular-nums">{brlCompact(amendments.especial.value, locale)}</strong>
              </p>
              <ul className="mt-2 space-y-1 text-sm text-[#C9D2DD]">
                <li>
                  {tr("amendPctUniao", "Parte das transferências da União")}: {fmtPct(amendments.pct_das_transferencias_uniao, locale)}
                </li>
                <li>
                  {tr("amendPctReceita", "Parte da receita total")}: {fmtPct(amendments.pct_da_receita, locale)}
                </li>
              </ul>
              <p className="mt-2 text-[11px] text-[#9AA6B5]">
                {tr("amendNoDouble", "Já está dentro das transferências — não é somado de novo à receita.")}
              </p>
            </>
          ) : (
            <p className="text-sm text-[#C9D2DD]">{tr("amendNone", "Nenhuma transferência especial registrada nas contas entregues.")}</p>
          )}
          {amendments.detalhado_disponivel ? (
            <ul className="mt-3 space-y-1 text-sm">
              {amendments.by_area.map((a) => (
                <li key={a.area} className="flex justify-between gap-3">
                  <span>{a.area}</span>
                  <span className="tabular-nums">
                    {brlCompact(a.value, locale)} <span className="text-[#9AA6B5]">· {fmtPct(a.pct, locale)}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 flex items-start gap-2 text-[11px] text-[#9AA6B5]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {tr(
                "amendPending",
                "O detalhe por autor e por área vem do Portal da Transparência, que ainda não está conectado."
              )}
            </p>
          )}
        </div>
      </section>

      {/* Subsídios */}
      <section>
        <SectionTitle>{tr("subsTitle", "Subsídios e incentivos")}</SectionTitle>
        <div className={`${CARD} grid gap-px bg-[#0B0B0D] md:grid-cols-3`}>
          <Fact label={tr("subsEco", "Subvenções econômicas (pago)")} v={subsidies.despesa_realizada.subvencoes_economicas} fmt={(x) => brlCompact(x, locale)} />
          <Fact label={tr("subsSoc", "Subvenções sociais (pago)")} v={subsidies.despesa_realizada.subvencoes_sociais} fmt={(x) => brlCompact(x, locale)} />
          <div className="bg-[#111A26] p-3">
            <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#9AA6B5]">
              {tr("subsRenuncia", "Receita renunciada")}
            </dt>
            <dd className="mt-1 text-sm text-[#9AA6B5]">
              {tr("subsRenunciaNone", "Sem fonte nacional. Está no anexo da LDO de cada prefeitura.")}
            </dd>
          </div>
        </div>
        <p className="mt-2 text-[11px] text-[#9AA6B5]">
          {tr("subsNote", "Dinheiro pago (despesa) e imposto que deixou de entrar (renúncia) são coisas diferentes e não se somam.")}
        </p>
      </section>

      <p className="border-l-4 pl-3 text-[12px] text-[#C9D2DD]" style={{ borderColor: GOLD }}>
        {tr(
          "disclaimer",
          "Classificação calculada por regras públicas sobre dados oficiais. Não é juízo sobre pessoas nem sobre gestores."
        )}
      </p>
    </div>
  )
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-3 text-xs font-extrabold uppercase tracking-[0.18em] text-[#F2B705]">{children}</h3>
}

function Fact({ label, v, fmt }: { label: string; v: YearValue; fmt: (x: number) => string }) {
  return (
    <div className="bg-[#111A26] p-3">
      <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#9AA6B5]">{label}</dt>
      <dd className="mt-1 text-lg font-extrabold tabular-nums">
        {v ? fmt(v.value) : "—"}
        {v && <span className="ml-1 text-[11px] font-bold text-[#9AA6B5]">{v.year}</span>}
      </dd>
    </div>
  )
}

function AreaCard({ area, defaultOpen = false }: { area: AreaView; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className={CARD} style={{ borderLeft: `6px solid ${STATUS_HEX[area.color]}` }}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-3 py-3 text-left"
      >
        <span className="flex items-center gap-2">
          <StatusDot color={area.color} />
          <span className="text-sm font-extrabold uppercase tracking-[0.08em]">{area.label}</span>
        </span>
        <ChevronDown className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul className="divide-y-2 divide-[#0B0B0D] border-t-2 border-[#0B0B0D]">
          {area.indicators.map((i) => (
            <IndicatorRow key={i.key} ind={i} />
          ))}
        </ul>
      )}
    </div>
  )
}

function IndicatorRow({ ind }: { ind: IndicatorView }) {
  const tr = useTranslations("Politica")
  const locale = useLocale()
  const [more, setMore] = useState(false)
  const pending = ind.value == null && ind.source && ind.source.status !== "active"
  return (
    <li className="px-3 py-2.5">
      <div className="flex items-start justify-between gap-3">
        <span className="flex min-w-0 items-start gap-2">
          {ind.color ? <StatusDot color={ind.color} size="sm" /> : <span className="inline-block h-4 w-4 shrink-0" />}
          <span className="text-sm">{ind.label}</span>
        </span>
        <span className="shrink-0 text-right text-sm font-bold tabular-nums">
          {ind.value != null ? fmtValue(ind.value, ind.unit, locale) : <span className="text-[#9AA6B5]">{pending
                ? ind.source?.status === "no_national_source"
                  ? tr("sourceNoNational", "Sem fonte nacional")
                  : ind.source?.status === "no_state_source"
                    ? tr("sourceNoState", "Sem fonte no estado")
                    : tr("sourcePending", "Fonte pendente")
                : tr("noValue", "Sem dados")}</span>}
          {ind.year != null && <span className="ml-1 text-[11px] text-[#9AA6B5]">{ind.year}</span>}
        </span>
      </div>
      <button
        type="button"
        onClick={() => setMore((v) => !v)}
        className="mt-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#7FA7D9] hover:text-[#F5F1E8]"
      >
        {more ? tr("hideMethod", "Fechar método") : tr("showMethod", "Método e fonte")}
      </button>
      {more && (
        <div className="mt-1.5 space-y-1 text-[12px] text-[#C9D2DD]">
          <p>{ind.method}</p>
          {ind.rule && ind.direction !== "none" && (
            <p className="text-[#9AA6B5]">
              {(ind.direction === "higher"
                ? tr("ruleHigher", "Regra v{v}: verde a partir de {g}, amarelo a partir de {y}.")
                : tr("ruleLower", "Regra v{v}: verde até {g}, amarelo até {y}.")
              )
                .replace("{v}", String(ind.rule.version))
                .replace("{g}", fmtValue(ind.rule.green, ind.unit, locale))
                .replace("{y}", fmtValue(ind.rule.yellow, ind.unit, locale))}
            </p>
          )}
          {ind.source && (
            <p className="text-[#9AA6B5]">
              {tr("sourceLabel", "Fonte")}:{" "}
              <a
                href={ind.source_ref || ind.source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 underline decoration-dotted hover:text-[#F5F1E8]"
              >
                {ind.source.name}
                <ExternalLink className="h-3 w-3" />
              </a>
              {ind.source.status === "needs_key" && ` · ${tr("sourceNeedsKey", "aguardando credencial")}`}
              {ind.source.status === "pending" && ` · ${tr("sourceNotConnected", "ainda não conectada")}`}
              {ind.source.status === "no_national_source" && ` · ${tr("sourceNoNationalHint", "não existe base nacional; só o documento de cada cidade")}`}
              {ind.source.status === "no_state_source" && ` · ${tr("sourceNoStateHint", "o governo deste estado não publica este número por município em formato aberto")}`}
            </p>
          )}
        </div>
      )}
    </li>
  )
}
