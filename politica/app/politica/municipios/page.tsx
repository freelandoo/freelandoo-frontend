"use client"

// /politica/municipios — a BUSCA livre: qualquer um dos 5.571 municípios
// abre a página universal (`/politica/municipios/<código IBGE>`).

import { useCallback } from "react"
import { useRouter } from "next/navigation"
import { useMeProfile } from "@/hooks/use-me-profile"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { PoliticaShell } from "../_components/politica-shell"
import { PoliticaHeadcard } from "../_components/politica-headcard"
import { MuniPicker } from "../_components/muni-picker"
import type { Muni } from "../_components/politica-api"

export default function PoliticaMunicipiosPage() {
  const tr = useTranslations("Politica")
  const { perfil } = useMeProfile()
  const router = useRouter()
  const open = useCallback((m: Muni) => router.push(`/politica/municipios/${m.cod_municipio}`), [router])

  return (
    <PoliticaShell>
      <PoliticaHeadcard perfil={perfil} title={tr("pillMunicipios", "Municípios")} backHref="/politica" active="municipios" />
      <section className="mx-auto mt-8 w-full max-w-5xl space-y-3 px-3 md:px-10">
        <p className="text-sm text-[#C9D2DD]">
          {tr(
            "municipiosDesc",
            "Escolha o estado ou digite o nome. Cada município tem a mesma página, com os mesmos indicadores e as mesmas regras."
          )}
        </p>
        <MuniPicker onPick={open} actionLabel={tr("openCta", "Abrir")} />
      </section>
    </PoliticaShell>
  )
}
