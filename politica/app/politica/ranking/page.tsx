"use client"

// /politica/ranking — os municípios JÁ AVALIADOS, pela cor geral e pela
// contagem de áreas. Ordem do backend (`PoliticsStorage.ranking`); a tela não
// reordena. Filtro por UF.

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { AlertCircle, Loader2, Trophy } from "lucide-react"
import { useMeProfile } from "@/hooks/use-me-profile"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { PoliticaShell } from "../_components/politica-shell"
import { PoliticaHeadcard } from "../_components/politica-headcard"
import { politicsApi, type Muni } from "../_components/politica-api"
import { CHIP, GOLD, STEEL, StateBox, StatusDot, UFS } from "../_components/politica-ui"

export default function PoliticaRankingPage() {
  const tr = useTranslations("Politica")
  const { perfil } = useMeProfile()
  const [uf, setUf] = useState<string | null>(null)
  const [items, setItems] = useState<Muni[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const load = useCallback(
    async (reset: boolean) => {
      setLoading(true)
      setError("")
      try {
        const d = await politicsApi.ranking(uf, reset ? 0 : items.length)
        setItems((prev) => (reset ? d.items : [...prev, ...d.items]))
        setHasMore(!!d.has_more)
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      } finally {
        setLoading(false)
      }
    },
    [uf, items.length]
  )

  useEffect(() => {
    void load(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recarrega só quando a UF muda
  }, [uf])

  return (
    <PoliticaShell>
      <PoliticaHeadcard perfil={perfil} title={tr("pillRanking", "Ranking")} backHref="/politica" active="ranking" />
      <section className="mx-auto mt-8 w-full max-w-5xl space-y-3 px-3 md:px-10">
        <p className="text-sm text-[#C9D2DD]">
          {tr(
            "rankingDesc",
            "Ordem pela quantidade de áreas que atendem às regras publicadas, entre as cidades já avaliadas. Uma cidade entra no ranking depois que alguém abre a página dela ou o varredor passa por ela."
          )}
        </p>
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            aria-pressed={uf === null}
            onClick={() => setUf(null)}
            className={`${CHIP} shrink-0`}
            style={uf === null ? { background: GOLD, color: "#0B0B0D" } : { background: "#111A26", color: "#F5F1E8" }}
          >
            {tr("brasil", "Brasil")}
          </button>
          {UFS.map((u) => (
            <button
              key={u}
              type="button"
              aria-pressed={uf === u}
              onClick={() => setUf(u)}
              className={`${CHIP} shrink-0`}
              style={uf === u ? { background: GOLD, color: "#0B0B0D" } : { background: "#111A26", color: "#F5F1E8" }}
            >
              {u}
            </button>
          ))}
        </div>

        {error ? (
          <StateBox icon={<AlertCircle className="h-6 w-6" />} title={tr("loadFailedTitle", "Não deu pra carregar.")} desc={error} accent={STEEL} />
        ) : !loading && items.length === 0 ? (
          <StateBox
            icon={<Trophy className="h-6 w-6" />}
            title={tr("rankingEmptyTitle", "Nenhuma cidade avaliada aqui ainda.")}
            desc={tr("rankingEmptyDesc", "Abra a página de um município para ele entrar no ranking.")}
            accent={STEEL}
          />
        ) : (
          <ol className="divide-y-2 divide-[#0B0B0D] border-2 border-[#0B0B0D] bg-[#111A26] shadow-[4px_4px_0_0_#0B0B0D]">
            {items.map((m) => (
              <li key={m.cod_municipio}>
                <Link
                  href={`/politica/municipios/${m.cod_municipio}`}
                  className="flex items-center gap-3 px-3 py-2.5 transition hover:bg-[#16304F]"
                >
                  <span className="w-10 shrink-0 text-right text-sm font-extrabold tabular-nums text-[#9AA6B5]">{m.position}</span>
                  <StatusDot color={m.overall_color} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-sm font-bold">
                    {m.nome} <span className="text-[#9AA6B5]">· {m.uf}</span>
                  </span>
                  <span className="shrink-0 text-[11px] tabular-nums text-[#9AA6B5]">
                    {m.n_green ?? 0}✓ {m.n_yellow ?? 0}! {m.n_red ?? 0}✕
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}

        {(loading || hasMore) && !error && (
          <div className="flex justify-center pt-1">
            {loading ? (
              <Loader2 className="h-5 w-5 animate-spin text-[#9AA6B5]" />
            ) : (
              <button
                type="button"
                onClick={() => load(false)}
                className="border-2 border-[#F5F1E8]/25 px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.12em] transition hover:border-[#F5F1E8]"
              >
                {tr("loadMore", "Carregar mais")}
              </button>
            )}
          </div>
        )}

        <p className="border-l-4 pl-3 text-[12px] text-[#C9D2DD]" style={{ borderColor: GOLD }}>
          {tr("rankingDisclaimer", "Não é juízo sobre gestores: é a contagem das regras públicas aplicadas aos dados oficiais.")}
        </p>
      </section>
    </PoliticaShell>
  )
}
