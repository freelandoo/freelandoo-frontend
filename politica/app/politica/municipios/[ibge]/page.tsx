"use client"

// /politica/municipios/[ibge] — A PÁGINA UNIVERSAL: uma rota para os 5.571
// municípios, parametrizada pelo código IBGE de 7 dígitos.

import { use } from "react"
import { useMeProfile } from "@/hooks/use-me-profile"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { PoliticaShell } from "../../_components/politica-shell"
import { PoliticaHeadcard } from "../../_components/politica-headcard"
import { CityStatusView } from "../../_components/city-status"

export default function PoliticaMunicipioPage({ params }: { params: Promise<{ ibge: string }> }) {
  const { ibge } = use(params)
  const tr = useTranslations("Politica")
  const { perfil } = useMeProfile()

  return (
    <PoliticaShell>
      <PoliticaHeadcard perfil={perfil} title={tr("pillMunicipios", "Municípios")} backHref="/politica/municipios" active="municipios" />
      <section className="mx-auto mt-8 w-full max-w-5xl px-3 md:px-10">
        <CityStatusView cod={ibge} />
      </section>
    </PoliticaShell>
  )
}
