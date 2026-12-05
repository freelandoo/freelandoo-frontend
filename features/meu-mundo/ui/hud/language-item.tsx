"use client"

// Idioma do jogo: o botão solto da escolha de classe, que abre antes do jogo.
// Na gaveta não existe mais (05/12): o idioma fica nas Configurações da tela de
// início (ui/opening/start-settings.tsx).

import { Languages } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { useLocaleSwitch } from "@/components/i18n/use-locale-switch"
import { LOCALE_FLAGS, LOCALE_LABELS } from "@/lib/i18n/config"
import { MM } from "./tokens"

export function LanguageButton() {
  const t = useTranslations("MeuMundo")
  const { locale, cycle } = useLocaleSwitch()
  return (
    <button
      type="button"
      onClick={cycle}
      aria-label={`${t("menuLanguage", "Idioma")}: ${LOCALE_LABELS[locale]}`}
      className="inline-flex h-7 items-center gap-1.5 rounded-lg border px-2 text-[11px] font-bold"
      style={{ borderColor: "rgba(255,255,255,.18)", color: MM.text }}
    >
      <Languages className="h-4 w-4" />
      {LOCALE_FLAGS[locale]}
    </button>
  )
}
