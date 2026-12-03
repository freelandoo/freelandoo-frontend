"use client"

// MORREU (03/12/2026, regra do Alex): "no dia seguinte aparece ele na cama, você pede para levantar
// e aparece: seu personagem morreu, a Nívea vem na sua casa e leva pra congelar e você perde 50% de
// status". Dois passos: a cama (com "Levantar") e a notícia; confirmar chama POST /life/newcomer — o
// servidor (MeuMundoLifeService.newcomer) leva o corpo para o freezer com metade e traz um hóspede novo.
import { useState } from "react"
import { BedDouble, Snowflake } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"

export function DeathWake({ busy, onConfirm }: { busy: boolean; onConfirm: () => void }) {
  const t = useTranslations("MeuMundo")
  const [step, setStep] = useState<"bed" | "nivea">("bed")
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4">
      <div className="w-[min(94vw,460px)] rounded-xl border border-white/15 bg-[#121620]/95 px-6 py-6 text-center text-white shadow-[0_0_40px_rgba(0,0,0,0.6)]">
        {step === "bed" ? (
          <>
            <BedDouble className="mx-auto h-12 w-12 text-white/70" />
            <p className="mt-3 text-[18px] font-semibold">{t("dwBedTitle", "Ele está na cama.")}</p>
            <p className="mt-1 text-[14px] text-white/70">{t("dwBedLine", "Não se mexeu a noite toda.")}</p>
            <button
              type="button"
              onClick={() => setStep("nivea")}
              className="mt-5 w-full rounded-lg bg-[#F2B705] px-4 py-3 text-[15px] font-bold uppercase text-black"
            >
              {t("stand", "Levantar")}
            </button>
          </>
        ) : (
          <>
            <Snowflake className="mx-auto h-12 w-12 text-sky-300" />
            <p className="mt-3 text-[18px] font-semibold text-red-300">{t("dwDeadTitle", "Seu personagem morreu.")}</p>
            <p className="mt-2 text-[15px] leading-snug">
              {t("dwNiveaLine", "A Nívea veio na sua casa e levou ele para congelar. Você perde 50% dos status dele.")}
            </p>
            <p className="mt-2 text-[13px] leading-snug text-white/65">
              {t("dwNiveaRule", "Ele fica no freezer do Laboratório só para a mistura. Um novo hóspede chega agora.")}
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className="mt-5 w-full rounded-lg bg-[#F2B705] px-4 py-3 text-[15px] font-bold uppercase text-black disabled:opacity-60"
            >
              {t("dwContinue", "Continuar")}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
