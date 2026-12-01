"use client"

// /politica/simulador — "Freelandoo — Simulador de Governo", EM PREPARAÇÃO.
//
// ⚠️ SÓ CONTRATOS: a tela mostra as regras e os níveis que o backend já fixou
// (`src/politics/simulator/contracts.js`). Não há partida, nem pontuação, nem
// botão de jogar — prometer o que não existe seria porta pintada. O jogo
// NUNCA escreve no observatório (dados oficiais ≠ dados de jogo).

import { useEffect, useState } from "react"
import Link from "next/link"
import { AlertCircle, Gamepad } from "lucide-react"
import { useMeProfile } from "@/hooks/use-me-profile"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { PoliticaShell } from "../_components/politica-shell"
import { PoliticaHeadcard } from "../_components/politica-headcard"
import { EDIT_PROFILE_HREF, politicsApi } from "../_components/politica-api"
import { CARD, GOLD, STEEL, StateBox } from "../_components/politica-ui"

type Sim = Awaited<ReturnType<typeof politicsApi.simulator>>

export default function PoliticaSimuladorPage() {
  const tr = useTranslations("Politica")
  const { perfil } = useMeProfile()
  const [sim, setSim] = useState<Sim | null>(null)
  const [error, setError] = useState("")

  useEffect(() => {
    let cancelled = false
    politicsApi
      .simulator()
      .then((d) => !cancelled && setSim(d))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <PoliticaShell>
      <PoliticaHeadcard perfil={perfil} title={tr("pillSimulador", "Simulador")} backHref="/politica" active="simulador" />
      <section className="mx-auto mt-8 w-full max-w-5xl space-y-5 px-3 md:px-10">
        <div className={`${CARD} p-4 md:p-5`}>
          <span
            className="inline-block -rotate-1 border-2 border-[#0B0B0D] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.18em]"
            style={{ background: GOLD, color: "#0B0B0D" }}
          >
            {tr("simSoon", "Em preparação")}
          </span>
          <h2 className="fl-display mt-3 text-3xl leading-none md:text-4xl">
            {tr("simName", "Freelandoo — Simulador de Governo")}
          </h2>
          <p className="mt-2 text-sm text-[#C9D2DD]">
            {tr(
              "simIntro",
              "Você governa uma cópia da sua cidade, partindo dos números oficiais dela. Uma temporada dura um mês e vale quatro anos de mandato. Quem mais melhora a própria cidade sobe de nível."
            )}
          </p>
        </div>

        {error ? (
          <StateBox icon={<AlertCircle className="h-6 w-6" />} title={tr("loadFailedTitle", "Não deu pra carregar.")} desc={error} accent={STEEL} />
        ) : !sim ? (
          <div className="h-40 animate-pulse border-2 border-[#F5F1E8]/10 bg-[#111A26]" />
        ) : (
          <>
            <div className={`${CARD} p-4`}>
              <h3 className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#F2B705]">{tr("simStart", "Onde você começa")}</h3>
              {sim.starting_municipio ? (
                <p className="mt-2 text-sm">
                  <Link href={`/politica/municipios/${sim.starting_municipio.cod_municipio}`} className="font-extrabold underline decoration-dotted">
                    {sim.starting_municipio.nome} · {sim.starting_municipio.uf}
                  </Link>
                </p>
              ) : (
                <p className="mt-2 text-sm text-[#C9D2DD]">
                  {tr("simNoCityProfile", "Coloque o município onde você mora no seu perfil — é ali que o seu jogo começa.")}{" "}
                  <Link href={EDIT_PROFILE_HREF} className="font-extrabold text-[#F2B705] underline">
                    {tr("needsCityProfileCta", "Editar perfil")}
                  </Link>
                </p>
              )}
            </div>

            <div>
              <h3 className="mb-3 text-xs font-extrabold uppercase tracking-[0.18em] text-[#F2B705]">{tr("simLevels", "Os cinco níveis")}</h3>
              <ol className="grid gap-3 md:grid-cols-5">
                {sim.levels.map((l) => (
                  <li key={l.key} className={`${CARD} p-3`}>
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#9AA6B5]">
                      {tr("simLevel", "Nível")} {l.level}
                    </span>
                    <p className="mt-1 text-sm font-extrabold">{tr(`simLevel_${l.key}`, l.label)}</p>
                  </li>
                ))}
              </ol>
            </div>

            <div className={`${CARD} p-4`}>
              <h3 className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#F2B705]">{tr("simRules", "Regras")}</h3>
              <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-[#C9D2DD]">
                {sim.rules.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>

            <p className="flex items-start gap-2 border-l-4 pl-3 text-[12px] text-[#C9D2DD]" style={{ borderColor: GOLD }}>
              <Gamepad className="mt-0.5 h-4 w-4 shrink-0" />
              {tr(
                "simDisclaimer",
                "O jogo nunca altera os dados oficiais do observatório, e a classificação do jogo não comprova competência na gestão pública real."
              )}
            </p>
          </>
        )}
      </section>
    </PoliticaShell>
  )
}
