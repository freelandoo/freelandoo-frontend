"use client"

// /politica/cidade — O STATUS DA CIDADE de quem olha (o pill verde).
//
// ⚠️ A CIDADE É A RESIDÊNCIA DECLARADA (tb_user_municipio, mig 474). Sem
// residência, a tela é a escolha. A troca tem intervalo de 180 dias
// (anti-manipulação: a cidade carimba os posts de "Minha cidade"); o backend
// responde 409 com a data, e a tela só repete o que ele disse.

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { AlertCircle, Loader2, MapPinned } from "lucide-react"
import { useMeProfile } from "@/hooks/use-me-profile"
import { useLocale, useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { PoliticaShell } from "../_components/politica-shell"
import { PoliticaHeadcard } from "../_components/politica-headcard"
import { CityStatusView } from "../_components/city-status"
import { MuniPicker } from "../_components/muni-picker"
import { politicsApi, type Muni, type ResidenceState } from "../_components/politica-api"
import { GOLD, STEEL, StateBox } from "../_components/politica-ui"

export default function PoliticaCidadePage() {
  const tr = useTranslations("Politica")
  const locale = useLocale()
  const { perfil } = useMeProfile()
  const [state, setState] = useState<ResidenceState | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [changing, setChanging] = useState(false)
  const [saving, setSaving] = useState(false)
  const logged = typeof window !== "undefined" && !!getToken()

  useEffect(() => {
    if (!getToken()) {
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

  const pick = useCallback(
    async (m: Muni) => {
      const first = !state?.residence
      const msg = first
        ? tr("confirmFirst", "Confirmar {c} como o município onde você mora?")
        : tr("confirmChange", "Trocar para {c}? Depois disso, a próxima troca só em {d} dias.")
      if (!window.confirm(msg.replace("{c}", `${m.nome} · ${m.uf}`).replace("{d}", String(state?.cooldown_days ?? 180)))) return
      setSaving(true)
      try {
        const d = await politicsApi.setResidence(m.cod_municipio)
        setState(d)
        setChanging(false)
        toast.success(tr("residenceSaved", "Município salvo."))
      } catch (e) {
        toast.error(e instanceof Error ? e.message : String(e))
      } finally {
        setSaving(false)
      }
    },
    [state, tr]
  )

  const res = state?.residence ?? null

  return (
    <PoliticaShell>
      <PoliticaHeadcard perfil={perfil} title={tr("pillCidade", "Status da Cidade")} backHref="/politica" active="cidade" />
      <section className="mx-auto mt-8 w-full max-w-5xl space-y-4 px-3 md:px-10">
        {loading ? (
          <div className="h-40 animate-pulse border-2 border-[#F5F1E8]/10 bg-[#111A26]" />
        ) : !logged ? (
          <StateBox
            icon={<MapPinned className="h-6 w-6" />}
            title={tr("needLogin", "Entre na sua conta para abrir a Política.")}
            desc={tr("cityLoginDesc", "Depois de entrar, escolha o município onde você mora.")}
            accent={STEEL}
            action={
              <Link
                href="/login?next=/politica/cidade"
                className="inline-flex border-2 border-[#0B0B0D] px-4 py-2 text-xs font-extrabold uppercase tracking-[0.12em]"
                style={{ background: GOLD, color: "#0B0B0D" }}
              >
                {tr("loginCta", "Entrar")}
              </Link>
            }
          />
        ) : error ? (
          <StateBox icon={<AlertCircle className="h-6 w-6" />} title={tr("loadFailedTitle", "Não deu pra carregar.")} desc={error} accent={STEEL} />
        ) : !res || changing ? (
          <>
            <div>
              <h2 className="text-lg font-extrabold">
                {res ? tr("changeTitle", "Trocar o município") : tr("pickTitle", "Onde você mora?")}
              </h2>
              <p className="mt-1 text-sm text-[#C9D2DD]">
                {tr(
                  "pickDesc",
                  "É a sua cidade no feed (\"Minha cidade\") e no Simulador. Pode trocar uma vez a cada 180 dias, para ninguém mudar de cidade só para inflar uma discussão."
                )}
              </p>
            </div>
            {saving && <Loader2 className="h-5 w-5 animate-spin text-[#9AA6B5]" />}
            <MuniPicker onPick={pick} actionLabel={tr("pickCta", "Moro aqui")} showStatus={false} />
            {res && (
              <button
                type="button"
                onClick={() => setChanging(false)}
                className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#9AA6B5] hover:text-[#F5F1E8]"
              >
                {tr("cancel", "Cancelar")}
              </button>
            )}
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-[#C9D2DD]">
                {tr("youLiveIn", "Você mora em")} <strong className="text-[#F5F1E8]">{res.nome} · {res.uf}</strong>
              </p>
              {state?.can_change ? (
                <button
                  type="button"
                  onClick={() => setChanging(true)}
                  className="border-2 border-[#0B0B0D] bg-[#111A26] px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] hover:bg-[#16304F]"
                >
                  {tr("changeCta", "Trocar município")}
                </button>
              ) : (
                state?.next_change_at && (
                  <span className="text-[11px] text-[#9AA6B5]">
                    {tr("nextChange", "Próxima troca a partir de")} {new Date(state.next_change_at).toLocaleDateString(locale)}
                  </span>
                )
              )}
            </div>
            <CityStatusView cod={res.cod_municipio} />
          </>
        )}
      </section>
    </PoliticaShell>
  )
}
