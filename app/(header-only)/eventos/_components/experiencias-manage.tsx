"use client"

// /eventos/experiencias — o dono organiza a vitrine "Experiências" (E5).
// A vitrine nasce desligada; menor de idade só pode "Só amigos" (o back
// recusa outra escolha). Cada item: ocultar, destacar ou remover (o "fui"
// continua; removidos voltam pela lista do fim da página).

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Eye, EyeOff, RotateCcw, Star, Trash2 } from "lucide-react"
import { PageBackLink } from "@/components/tabloide"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import {
  EventsApiError,
  cinemaApi,
  eventsApi,
  type MyShowcase,
  type ShowcaseMovie,
  type ShowcaseAudience,
  type ShowcaseItem,
  type ShowcaseSettings,
} from "@/features/eventos/events-api"
import { BadgesStrip, ExperiencesView, MoviesStrip } from "@/features/eventos/ui/experiences-showcase"

type Tr = (key: string, fallback: string) => string
const HERE = "/eventos/experiencias"

const AUDIENCES: { key: ShowcaseAudience; label: [string, string]; desc: [string, string] }[] = [
  { key: "public", label: ["scAudPublic", "Todo mundo"], desc: ["scAudPublicDesc", "Quem abrir o seu perfil."] },
  { key: "followers", label: ["scAudFollowers", "Seguidores"], desc: ["scAudFollowersDesc", "Só quem segue você."] },
  { key: "friends", label: ["scAudFriends", "Só amigos"], desc: ["scAudFriendsDesc", "Só quem vocês dois seguem."] },
]

export function ExperienciasManagePage() {
  const t = useTranslations("Eventos") as Tr
  const [data, setData] = useState<MyShowcase | null>(null)
  const [state, setState] = useState<"loading" | "ready" | "error" | "off">("loading")
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const load = useCallback(() => {
    eventsApi
      .myShowcase()
      .then((d) => {
        setData(d)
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

  useEffect(() => {
    if (!getToken()) {
      window.location.href = `/login?next=${encodeURIComponent(HERE)}`
      return
    }
    load()
  }, [load])

  const saveSettings = async (patch: Partial<ShowcaseSettings>) => {
    if (busy) return
    setBusy(true)
    setMsg(null)
    try {
      const r = await eventsApi.setShowcase(patch)
      setData((d) => (d ? { ...d, settings: r.settings } : d))
    } catch (e) {
      setMsg(e instanceof EventsApiError ? e.message : t("scSaveError", "Não deu para salvar. Tente de novo."))
    } finally {
      setBusy(false)
    }
  }

  const patchItem = async (it: ShowcaseItem, patch: { hidden?: boolean; favorite?: boolean; removed?: boolean }) => {
    if (busy) return
    setBusy(true)
    setMsg(null)
    try {
      await eventsApi.setShowcaseItem(it.id_event, patch)
      load()
    } catch (e) {
      setMsg(e instanceof EventsApiError ? e.message : t("scSaveError", "Não deu para salvar. Tente de novo."))
    } finally {
      setBusy(false)
    }
  }

  // Filme "vi" (E6): ocultar/mostrar na vitrine sem desfazer o "vi".
  const toggleMovie = async (m: ShowcaseMovie) => {
    if (busy) return
    setBusy(true)
    setMsg(null)
    try {
      await cinemaApi.interaction(m.id_movie, { showcase_hidden: !m.hidden })
      load()
    } catch (e) {
      setMsg(e instanceof EventsApiError ? e.message : t("scSaveError", "Não deu para salvar. Tente de novo."))
    } finally {
      setBusy(false)
    }
  }

  const btn = "flex items-center gap-1 border-2 px-1.5 py-0.5 text-[10px] font-black uppercase disabled:opacity-50"
  const actionsFor = (it: ShowcaseItem) => (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => patchItem(it, { favorite: !it.favorite })}
        className={`${btn} ${it.favorite ? "border-[#0B0B0D] bg-[#F2B705] text-[#0B0B0D]" : "border-[#F2B705] text-[#F2B705]"}`}
      >
        <Star className="h-3 w-3" /> {it.favorite ? t("scUnfavorite", "Tirar destaque") : t("scDoFavorite", "Destacar")}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => patchItem(it, { hidden: !it.hidden })}
        className={`${btn} border-[#F5F1E8]/40 text-[#F5F1E8]`}
      >
        {it.hidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
        {it.hidden ? t("scShow", "Mostrar") : t("scHide", "Ocultar")}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => patchItem(it, { removed: true })}
        className={`${btn} border-[#E8505B] text-[#E8505B]`}
      >
        <Trash2 className="h-3 w-3" /> {t("scRemove", "Remover")}
      </button>
    </>
  )

  const s = data?.settings
  return (
    <div className="fl-root fl-sharp relative min-h-[100dvh] overflow-x-clip bg-[#0b0804] pb-24 text-[#F5F1E8]">
      <div className="mx-auto w-full max-w-5xl px-3 pt-6 md:px-10">
        <PageBackLink href="/eventos/meus" />
        <p className="mt-4 text-[11px] font-black uppercase tracking-[0.18em] text-[#F2B705]">{t("scKicker", "Vitrine do perfil")}</p>
        <h1 className="fl-display mt-1 text-3xl font-black uppercase tracking-tight">{t("scManageTitle", "Minhas experiências")}</h1>
        <p className="mt-2 max-w-2xl text-sm text-[#F5F1E8]/70">
          {t(
            "scManageSubtitle",
            "Os eventos que você marcou como “fui” podem aparecer no seu perfil. A vitrine começa desligada e mostra só mês, ano e cidade — nunca horário, sessão ou sala."
          )}
        </p>

        {state === "loading" && <div className="mt-6 h-40 animate-pulse border-2 border-[#F5F1E8]/10 bg-[#1D1810]" aria-busy="true" />}
        {(state === "error" || state === "off") && (
          <p className="mt-6 text-sm text-[#F5F1E8]/70">
            {state === "off" ? t("offTitle", "A agenda de eventos ainda não abriu.") : t("errorTitle", "Não deu para carregar a agenda agora.")}
          </p>
        )}

        {state === "ready" && data && s && (
          <>
            <section className="mt-6 border-2 border-[#0B0B0D] bg-[#15120E] p-4" style={{ boxShadow: "4px 4px 0 0 #F2B705" }}>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  role="switch"
                  aria-checked={s.enabled}
                  disabled={busy}
                  onClick={() => saveSettings({ enabled: !s.enabled })}
                  className={`border-2 border-[#0B0B0D] px-3 py-1.5 text-xs font-black uppercase disabled:opacity-50 ${
                    s.enabled ? "bg-[#F2B705] text-[#0B0B0D]" : "bg-[#1D1810] text-[#F5F1E8]"
                  }`}
                >
                  {s.enabled ? t("scOn", "Vitrine ligada") : t("scOff", "Vitrine desligada")}
                </button>
                <p className="text-xs text-[#F5F1E8]/70">
                  {s.enabled
                    ? t("scOnDesc", "Aparece no seu perfil para quem você escolheu abaixo.")
                    : t("scOffDesc", "Ninguém vê. Ligue para mostrar no seu perfil.")}
                </p>
              </div>

              <p className="mt-4 text-[11px] font-black uppercase tracking-[0.16em] text-[#F5F1E8]/70">{t("scWhoSees", "Quem vê")}</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {AUDIENCES.map((a) => {
                  const locked = data.minor && a.key !== "friends"
                  const active = s.audience === a.key
                  return (
                    <button
                      key={a.key}
                      type="button"
                      disabled={busy || locked}
                      onClick={() => saveSettings({ audience: a.key })}
                      className={`border-2 p-2 text-left disabled:cursor-not-allowed ${
                        active ? "border-[#0B0B0D] bg-[#F2B705] text-[#0B0B0D]" : "border-[#F5F1E8]/25"
                      } ${locked ? "opacity-40" : ""}`}
                    >
                      <span className="block text-xs font-black uppercase">{t(a.label[0], a.label[1])}</span>
                      <span className={`block text-[11px] ${active ? "text-[#0B0B0D]/80" : "text-[#F5F1E8]/60"}`}>{t(a.desc[0], a.desc[1])}</span>
                    </button>
                  )
                })}
              </div>
              {data.minor && (
                <p className="mt-2 text-[11px] text-[#F5F1E8]/70">
                  {t("scMinorNote", "Para menores de 18, a vitrine é só para amigos.")}
                </p>
              )}

              <label className="mt-4 flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[#F2B705]"
                  checked={s.show_stats}
                  disabled={busy}
                  onChange={(e) => saveSettings({ show_stats: e.target.checked })}
                />
                {t("scShowStats", "Mostrar minhas estatísticas (quantas experiências, cidades, nota média)")}
              </label>
              <p className="mt-3 text-[11px] text-[#F5F1E8]/60">
                {t(
                  "scSeparateNote",
                  "A vitrine é separada da lista de quem foi de cada evento: aparecer numa não liga a outra. Bloqueios e perfil oculto valem aqui também."
                )}
              </p>
              {msg && <p className="mt-2 text-xs font-bold text-[#E8505B]">{msg}</p>}
            </section>

            <h2 className="mt-8 text-sm font-black uppercase tracking-[0.12em]">
              {t("scItemsTitle", "Itens da vitrine")} · {data.items.length}
            </h2>
            {data.items.length === 0 ? (
              <div className="mt-3 border-2 border-[#0B0B0D] bg-[#15120E] p-4">
                <p className="text-sm font-black uppercase">{t("scEmpty", "Nenhuma experiência ainda.")}</p>
                <p className="mt-1 text-xs text-[#F5F1E8]/70">
                  {t("scEmptyDesc", "Depois de um evento, abra a página dele e toque em “Eu fui”.")}
                </p>
                <Link href="/eventos" className="mt-3 inline-block border-2 border-[#F2B705] px-3 py-1.5 text-xs font-black uppercase text-[#F2B705]">
                  {t("seeAgenda", "Ver a agenda")}
                </Link>
              </div>
            ) : (
              <>
                <BadgesStrip badges={data.badges} />
                <ExperiencesView items={data.items} stats={data.stats} actionsFor={actionsFor} />
              </>
            )}

            <MoviesStrip
              movies={data.movies ?? []}
              actionsFor={(m) => (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => toggleMovie(m)}
                  className={`${btn} mt-1 self-start border-[#F5F1E8]/30 text-[#F5F1E8]/80`}
                >
                  {m.hidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  {m.hidden ? t("scShow", "Mostrar") : t("scHide", "Ocultar")}
                </button>
              )}
            />

            {data.removed.length > 0 && (
              <section className="mt-8">
                <h2 className="text-sm font-black uppercase tracking-[0.12em] text-[#F5F1E8]/70">
                  {t("scRemovedTitle", "Removidos da vitrine")} · {data.removed.length}
                </h2>
                <ul className="mt-2 divide-y divide-[#F5F1E8]/10 border-2 border-[#0B0B0D] bg-[#15120E]">
                  {data.removed.map((it) => (
                    <li key={it.id_event} className="flex items-center gap-2 px-3 py-2">
                      <Link href={`/eventos/${it.id_event}`} className="min-w-0 flex-1 truncate text-xs font-bold hover:underline">
                        {it.title}
                      </Link>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => patchItem(it, { removed: false })}
                        className={`${btn} border-[#F2B705] text-[#F2B705]`}
                      >
                        <RotateCcw className="h-3 w-3" /> {t("scRestore", "Devolver")}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  )
}
