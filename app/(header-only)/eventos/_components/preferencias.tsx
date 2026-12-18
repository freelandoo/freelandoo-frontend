"use client"

// /eventos/preferencias — sugestões e avisos de eventos (E8).
// Padrão: sugestões personalizadas ligadas e só o aviso de alteração ou
// cancelamento do que a pessoa salvou. Lembrete da véspera, "amigos vão" e
// sugestão da semana são opcionais e respeitam o teto por dia (o back só
// avisa das 9h às 21h). Cada mudança grava na hora.

import { useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import { PageBackLink } from "@/components/tabloide"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { EventsApiError, eventsApi, type NotifyPrefs } from "@/features/eventos/events-api"

type Tr = (key: string, fallback: string) => string
type BoolKey = Exclude<keyof NotifyPrefs, "daily_cap">
const HERE = "/eventos/preferencias"

const NOTIFY: { key: BoolKey; label: [string, string]; desc: [string, string]; capped: boolean }[] = [
  {
    key: "notify_changes",
    label: ["prefChanges", "Mudanças nos meus eventos"],
    desc: ["prefChangesDesc", "Cancelado, adiado ou com nova data — do que você salvou, vai ou tem interesse."],
    capped: false,
  },
  {
    key: "notify_reminders",
    label: ["prefReminders", "Lembrete da véspera"],
    desc: ["prefRemindersDesc", "Um aviso no dia anterior do que você salvou ou disse que vai."],
    capped: true,
  },
  {
    key: "notify_friends_going",
    label: ["prefFriends", "Amigos vão"],
    desc: ["prefFriendsDesc", "Quando 2 ou mais amigos vão a um evento perto de você. Só o número, nunca os nomes."],
    capped: true,
  },
  {
    key: "notify_recommended",
    label: ["prefRecommended", "Sugestão da semana"],
    desc: ["prefRecommendedDesc", "No máximo uma por semana, só quando combina muito com você."],
    capped: true,
  },
]
const CAPS = [1, 2, 3, 5, 10]

export function PreferenciasPage() {
  const t = useTranslations("Eventos") as Tr
  const [prefs, setPrefs] = useState<NotifyPrefs | null>(null)
  const [state, setState] = useState<"loading" | "ready" | "error" | "off">("loading")
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!getToken()) {
      window.location.href = `/login?next=${encodeURIComponent(HERE)}`
      return
    }
    eventsApi
      .notifyPrefs()
      .then((d) => {
        setPrefs(d.prefs)
        setState("ready")
      })
      .catch((e) => {
        if (e instanceof EventsApiError && e.status === 401) {
          window.location.href = `/login?next=${encodeURIComponent(HERE)}`
          return
        }
        setState(e instanceof EventsApiError && e.status === 403 ? "off" : "error")
      })
  }, [])

  async function save(patch: Partial<NotifyPrefs>, key: string) {
    if (!prefs) return
    const before = prefs
    setPrefs({ ...prefs, ...patch })
    setBusy(key)
    setMsg(null)
    try {
      const d = await eventsApi.setNotifyPrefs(patch)
      setPrefs(d.prefs)
      setMsg(t("prefSaved", "Salvo."))
    } catch {
      setPrefs(before)
      setMsg(t("prefSaveFail", "Não foi possível salvar. Tente de novo."))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="fl-root fl-sharp relative min-h-[100dvh] overflow-x-clip bg-[#0b0804] pb-24 text-[#F5F1E8]">
      <div className="mx-auto w-full max-w-3xl px-3 pt-6 md:px-10">
        <PageBackLink href="/eventos/meus" />
        <p className="mt-4 text-[11px] font-black uppercase tracking-[0.18em] text-[#F2B705]">{t("kicker", "Agenda da cidade")}</p>
        <h1 className="fl-display mt-1 text-3xl font-black uppercase tracking-tight">{t("prefTitle", "Sugestões e avisos")}</h1>
        <p className="mt-2 text-sm text-[#F5F1E8]/70">
          {t("prefSubtitle", "Você escolhe o que recebe. Os avisos chegam pelo sino, só das 9h às 21h.")}
        </p>

        {state === "loading" && (
          <div className="mt-8 flex justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#F2B705]" aria-label={t("loading", "Carregando…")} />
          </div>
        )}
        {state === "error" && <p className="mt-8 text-sm text-[#F5F1E8]/70">{t("loadError", "Não deu para carregar. Tente de novo.")}</p>}
        {state === "off" && <p className="mt-8 text-sm text-[#F5F1E8]/70">{t("offDesc", "Estamos preparando a agenda da sua cidade. Volte em breve.")}</p>}

        {state === "ready" && prefs && (
          <>
            <section className="mt-6 border-2 border-[#0B0B0D] bg-[#15120E] p-4" style={{ boxShadow: "4px 4px 0 0 #0B0B0D" }}>
              <h2 className="text-sm font-black uppercase tracking-[0.12em] text-[#F2B705]">{t("prefRecSection", "Sugestões")}</h2>
              <Toggle
                on={prefs.personalize}
                busy={busy === "personalize"}
                onChange={(v) => void save({ personalize: v }, "personalize")}
                label={t("prefPersonalize", "Sugestões feitas para mim")}
                desc={t(
                  "prefPersonalizeDesc",
                  "Usa as suas categorias, o que você já marcou, a sua cidade e quantos amigos vão. Desligado, você vê só o que está em alta na cidade."
                )}
              />
            </section>

            <section className="mt-5 border-2 border-[#0B0B0D] bg-[#15120E] p-4" style={{ boxShadow: "4px 4px 0 0 #0B0B0D" }}>
              <h2 className="text-sm font-black uppercase tracking-[0.12em] text-[#F2B705]">{t("prefNotifySection", "Avisos pelo sino")}</h2>
              {NOTIFY.map((n) => (
                <Toggle
                  key={n.key}
                  on={prefs[n.key]}
                  busy={busy === n.key}
                  onChange={(v) => void save({ [n.key]: v } as Partial<NotifyPrefs>, n.key)}
                  label={t(n.label[0], n.label[1])}
                  desc={t(n.desc[0], n.desc[1]) + (n.capped ? "" : ` ${t("prefNoCap", "Não conta no limite do dia.")}`)}
                />
              ))}
              <div className="mt-4 border-t border-[#F5F1E8]/10 pt-4">
                <p className="text-sm font-black">{t("prefCap", "Limite por dia")}</p>
                <p className="mt-0.5 text-xs text-[#F5F1E8]/60">
                  {t("prefCapDesc", "No máximo este número de lembretes, \"amigos vão\" e sugestões por dia.")}
                </p>
                <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={t("prefCap", "Limite por dia")}>
                  {CAPS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={prefs.daily_cap === c}
                      disabled={busy === "daily_cap"}
                      onClick={() => prefs.daily_cap !== c && void save({ daily_cap: c }, "daily_cap")}
                      className={`min-w-10 border-2 px-3 py-1.5 text-xs font-black ${
                        prefs.daily_cap === c ? "border-[#0B0B0D] bg-[#F2B705] text-[#0B0B0D]" : "border-[#F2B705] text-[#F2B705]"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            </section>
            {msg && (
              <p className="mt-3 text-xs font-bold text-[#F2B705]" role="status">
                {msg}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function Toggle({
  on,
  busy,
  onChange,
  label,
  desc,
}: {
  on: boolean
  busy: boolean
  onChange: (v: boolean) => void
  label: string
  desc: string
}) {
  return (
    <label className="mt-4 flex cursor-pointer items-start justify-between gap-4">
      <span className="min-w-0">
        <span className="block text-sm font-black">{label}</span>
        <span className="mt-0.5 block text-xs text-[#F5F1E8]/60">{desc}</span>
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0 items-center">
        <input
          type="checkbox"
          className="peer sr-only"
          checked={on}
          disabled={busy}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span
          aria-hidden
          className={`flex h-6 w-11 items-center border-2 border-[#0B0B0D] px-0.5 transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-[#F2B705] ${
            on ? "justify-end bg-[#F2B705]" : "justify-start bg-[#2a2212]"
          }`}
        >
          <span className="h-4 w-4 bg-[#0B0B0D]" />
        </span>
      </span>
    </label>
  )
}
