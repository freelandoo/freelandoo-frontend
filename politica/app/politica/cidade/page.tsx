"use client"

// /politica/cidade — O STATUS DA CIDADE de quem olha (o pill verde).
//
// ⚠️ A CIDADE É A DO PERFIL (pedido do Alex, 2026-12-01): Estado + Município do
// "Editar perfil". Não há escolha aqui dentro — sem município no perfil, a tela
// manda para o Editar perfil. Quem resolve o código IBGE é o backend
// (`PoliticsStorage.cityOfUser`); a tela só mostra o que ele disse.

import { useEffect, useState } from "react"
import Link from "next/link"
import { AlertCircle, MapPinned } from "lucide-react"
import { useMeProfile } from "@/hooks/use-me-profile"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { PoliticaShell } from "../_components/politica-shell"
import { PoliticaHeadcard } from "../_components/politica-headcard"
import { CityStatusView } from "../_components/city-status"
import { EDIT_PROFILE_HREF, politicsApi, type ResidenceState } from "../_components/politica-api"
import { NoCityBox } from "../_components/no-city-box"
import { GOLD, STEEL, StateBox } from "../_components/politica-ui"

const CTA = "inline-flex border-2 border-[#0B0B0D] px-4 py-2 text-xs font-extrabold uppercase tracking-[0.12em]"

export default function PoliticaCidadePage() {
  const tr = useTranslations("Politica")
  const { perfil } = useMeProfile()
  const [state, setState] = useState<ResidenceState | null>(null)
  const [loading, setLoading] = useState(true)
  const [logged, setLogged] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!getToken()) {
      setLogged(false)
      setLoading(false)
      return
    }
    let cancelled = false
    politicsApi
      .myResidence()
      .then((d) => !cancelled && setState(d))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : String(e)))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [])

  const res = state?.residence ?? null

  return (
    <PoliticaShell>
      <PoliticaHeadcard perfil={perfil} title={tr("pillCidade", "Minha Cidade")} backHref="/politica" active="cidade" />
      <section className="mx-auto mt-8 w-full max-w-5xl space-y-4 px-3 md:px-10">
        {loading ? (
          <div className="h-40 animate-pulse border-2 border-[#F5F1E8]/10 bg-[#111A26]" />
        ) : !logged ? (
          <StateBox
            icon={<MapPinned className="h-6 w-6" />}
            title={tr("needLogin", "Entre na sua conta para abrir o Brasil de Todos.")}
            desc={tr("cityLoginDescProfile", "A sua cidade é a que está no seu perfil.")}
            accent={STEEL}
            action={
              <Link href="/login?next=/politica/cidade" className={CTA} style={{ background: GOLD, color: "#0B0B0D" }}>
                {tr("loginCta", "Entrar")}
              </Link>
            }
          />
        ) : error ? (
          <StateBox icon={<AlertCircle className="h-6 w-6" />} title={tr("loadFailedTitle", "Não deu pra carregar.")} desc={error} accent={STEEL} />
        ) : !res ? (
          <NoCityBox state={state} />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-[#C9D2DD]">
                {tr("youLiveIn", "Você mora em")} <strong className="text-[#F5F1E8]">{res.nome} · {res.uf}</strong>
              </p>
              <Link
                href={EDIT_PROFILE_HREF}
                className="border-2 border-[#0B0B0D] bg-[#111A26] px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] hover:bg-[#16304F]"
              >
                {tr("changeInProfile", "Trocar no perfil")}
              </Link>
            </div>
            <CityStatusView cod={res.cod_municipio} />
          </>
        )}
      </section>
    </PoliticaShell>
  )
}
