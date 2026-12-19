"use client"

// Perfil sem município (ou com um nome que não casou com o IBGE): a cidade da
// comunidade é a do PERFIL, então a saída é sempre o Editar perfil.

import Link from "next/link"
import { MapPinned } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { EDIT_PROFILE_HREF, type ResidenceState } from "./politica-api"
import { GOLD, STEEL, StateBox } from "./politica-ui"

const CTA = "inline-flex border-2 border-[#0B0B0D] px-4 py-2 text-xs font-extrabold uppercase tracking-[0.12em]"

/** Perfil sem município (ou com um nome que não casou com o IBGE): manda para o Editar perfil. */
export function NoCityBox({ state }: { state: ResidenceState | null }) {
  const tr = useTranslations("Politica")
  const p = state?.profile
  const typed = p?.municipio ? `${p.municipio}${p.estado ? ` · ${p.estado}` : ""}` : null
  return (
    <StateBox
      icon={<MapPinned className="h-6 w-6" />}
      title={
        typed
          ? tr("cityNotFoundTitle", "Não achamos {c} na lista do IBGE.").replace("{c}", typed)
          : tr("needsCityProfileTitle", "Seu perfil ainda não tem município.")
      }
      desc={tr(
        "needsCityProfileDesc",
        "A sua cidade no Brasil de Todos é a do seu perfil. Escolha o Estado e o Município em Editar perfil."
      )}
      accent={STEEL}
      action={
        <Link href={EDIT_PROFILE_HREF} className={CTA} style={{ background: GOLD, color: "#0B0B0D" }}>
          {tr("needsCityProfileCta", "Editar perfil")}
        </Link>
      }
    />
  )
}
