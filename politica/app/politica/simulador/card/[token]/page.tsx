"use client"

// /politica/simulador/card/<token> — card público da Carreira no Simulador
// (B11, contrato A10 `GET /career/cards/:token`). O card só existe porque o
// jogador clicou em "Compartilhar"; some se ele deixar a carreira privada.
// Flag global `politics_sim_3d` desligada = página não encontrada.

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { Loader2 } from "lucide-react"
import { PageBackLink } from "@/components/tabloide"
import { useFeatureStrict } from "@/components/feature-flags/FeatureFlagsProvider"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getCareerCard } from "@/features/simulador-3d/api"
import { CareerCard } from "@/features/simulador-3d/ui/CareerCard"
import type { ShareCard } from "@/features/simulador-3d/types"
import { PoliticaShell } from "../../../_components/politica-shell"

type Tr = (key: string, fallback: string) => string

export default function Sim3dCardPage() {
  const tr = useTranslations("Politica") as Tr
  const flag = useFeatureStrict("politics_sim_3d")
  const { token } = useParams<{ token: string }>()
  const [card, setCard] = useState<ShareCard | null>(null)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    if (!flag || !token) return
    let cancelled = false
    getCareerCard(String(token))
      .then((c) => !cancelled && setCard(c))
      .catch(() => !cancelled && setMissing(true))
    return () => {
      cancelled = true
    }
  }, [flag, token])

  return (
    <PoliticaShell>
      <section className="mx-auto w-full max-w-md space-y-4 px-3 py-6">
        <div className="fl-sharp inline-block border-2 border-[#0B0B0D] bg-[#F5F1E8] px-2 py-1 text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D]">
          <PageBackLink href="/politica/simulador" />
        </div>
        {!flag || missing ? (
          <p className="fl-sharp border-2 border-[#0B0B0D] bg-[#111A26] p-4 text-sm font-bold text-[#F5F1E8] shadow-[4px_4px_0_0_#0B0B0D]" data-sim3d="card-missing">
            {tr("sim3dCardMissing", "Card não encontrado. Ele pode ter sido removido ou o dono deixou a carreira privada.")}
          </p>
        ) : card ? (
          <>
            <CareerCard card={card} tr={tr} />
            <Link
              href="/politica/simulador"
              className="fl-sharp inline-block border-2 border-[#0B0B0D] bg-[#F2B705] px-3 py-1.5 text-sm font-extrabold text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D]"
            >
              {tr("sim3dCardPlay", "Jogar o Simulador de Governo")}
            </Link>
          </>
        ) : (
          <p className="flex items-center gap-2 text-sm text-[#F5F1E8]">
            <Loader2 className="h-4 w-4 animate-spin text-[#F2B705]" /> {tr("sim3dCardLoading", "Abrindo o card…")}
          </p>
        )}
      </section>
    </PoliticaShell>
  )
}
