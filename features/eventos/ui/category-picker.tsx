"use client"

// Escolha das CATEGORIAS FAVORITAS de eventos (E4, mig 765) — como a escolha do
// esporte no Esportes, só que várias. Vazio vale ("todas": o feed volta a
// mostrar tudo). É a base do "Minhas categorias" e, na E8, da recomendação.

import { useState } from "react"
import { Check, Loader2, X } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { EVENT_CATEGORIES } from "@/features/eventos/eventCategories"
import { eventsApi } from "@/features/eventos/events-api"

export function CategoryPicker({
  initial,
  onClose,
  onSaved,
}: {
  initial: string[]
  onClose: () => void
  onSaved: (categories: string[]) => void
}) {
  const t = useTranslations("Eventos")
  const [sel, setSel] = useState<string[]>(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)
  const toggle = (k: string) => setSel((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]))

  const save = async () => {
    setSaving(true)
    setError(false)
    try {
      const d = await eventsApi.setMyCategories(sel)
      onSaved(d.categories ?? [])
    } catch {
      setError(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t("pickerTitle", "Suas categorias")}
      onClick={onClose}
    >
      <div
        className="fl-sharp max-h-[90dvh] w-full max-w-lg overflow-y-auto border-2 border-[#0B0B0D] bg-[#15120E] p-5 text-[#F5F1E8]"
        style={{ boxShadow: "4px 4px 0 0 #0B0B0D" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.18em] text-[#F2B705]">{t("pickerKicker", "Feed de eventos")}</p>
            <h2 className="mt-1 text-xl font-black uppercase">{t("pickerTitle", "Suas categorias")}</h2>
            <p className="mt-1 text-xs text-[#F5F1E8]/70">
              {t("pickerDesc", "Marque o que você curte. \"Minhas categorias\" mostra só posts disso.")}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label={t("close", "Fechar")} className="p-1 text-[#F5F1E8]/70 hover:text-[#F5F1E8]">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          {EVENT_CATEGORIES.filter((c) => !c.virtual).map((c) => {
            const on = sel.includes(c.key)
            const Icon = c.icon
            return (
              <button
                key={c.key}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(c.key)}
                className={`flex items-center gap-2 border-2 px-3 py-2 text-left text-xs font-black ${
                  on ? "border-[#0B0B0D] text-[#0B0B0D]" : "border-[#F5F1E8]/20 text-[#F5F1E8]/85 hover:border-[#F5F1E8]/50"
                }`}
                style={on ? { background: c.color } : undefined}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{t(`cat_${c.key}`, c.label)}</span>
                {on && <Check className="h-4 w-4 shrink-0" aria-hidden />}
              </button>
            )
          })}
        </div>

        {error && <p className="mt-3 text-xs font-bold text-[#F87171]">{t("pickerError", "Não deu para salvar. Tente de novo.")}</p>}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <button type="button" onClick={() => setSel([])} className="text-[11px] font-bold text-[#F5F1E8]/60 hover:underline">
            {t("pickerClear", "Limpar (ver tudo)")}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={save}
            className="inline-flex items-center gap-2 border-2 border-[#0B0B0D] bg-[#F2B705] px-5 py-2 text-xs font-black uppercase text-[#0B0B0D] disabled:opacity-60"
            style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("pickerSave", "Salvar")}
          </button>
        </div>
      </div>
    </div>
  )
}
