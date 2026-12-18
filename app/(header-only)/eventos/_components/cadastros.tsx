"use client"

// Eventos (E7) — cadastrar evento (/eventos/novo), meus cadastros
// (/eventos/cadastros) e editar um cadastro (/eventos/cadastros/[id]).
// Só a própria pessoa vê; precisa de login (o back exige maioridade).

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { CheckCircle2, Clock, Plus, XCircle } from "lucide-react"
import { PageBackLink } from "@/components/tabloide"
import { useLocale, useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { EventsApiError, formatWhen } from "@/features/eventos/events-api"
import { EventForm, type FormDone } from "@/features/eventos/ui/event-form"
import { submitApi, type EditPayload, type EventStatus, type Submission } from "@/features/eventos/submit-api"

function Shell({ back, title, subtitle, children }: { back: string; title: string; subtitle?: string; children: React.ReactNode }) {
  const t = useTranslations("Eventos")
  return (
    <div className="fl-root fl-sharp relative min-h-[100dvh] overflow-x-clip bg-[#0b0804] pb-24 text-[#F5F1E8]">
      <div className="mx-auto w-full max-w-3xl px-3 pt-6 md:px-10">
        <PageBackLink href={back} />
        <p className="mt-4 text-[11px] font-black uppercase tracking-[0.18em] text-[#F2B705]">{t("kicker", "Agenda da cidade")}</p>
        <h1 className="fl-display mt-1 text-3xl font-black uppercase tracking-tight">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-sm text-[#F5F1E8]/70">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  )
}

function useLoginGate(next: string) {
  const [ok, setOk] = useState(false)
  useEffect(() => {
    if (!getToken()) window.location.href = `/login?next=${encodeURIComponent(next)}`
    else setOk(true)
  }, [next])
  return ok
}

function Done({ r, edited }: { r: FormDone; edited?: boolean }) {
  const t = useTranslations("Eventos")
  return (
    <div className="border-2 border-[#F2B705] bg-[#15120E] p-5" style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}>
      <p className="flex items-center gap-2 text-lg font-black">
        {r.pending ? <Clock className="h-5 w-5 text-[#F2B705]" aria-hidden /> : <CheckCircle2 className="h-5 w-5 text-[#22C55E]" aria-hidden />}
        {r.pending
          ? t("subDonePending", "Enviado para análise")
          : edited
            ? t("subDoneSaved", "Alterações publicadas")
            : t("subDonePublished", "Evento publicado")}
      </p>
      <p className="mt-2 text-sm text-[#F5F1E8]/70">
        {r.pending
          ? t("subDonePendingDesc", "A equipe confere e o evento aparece na agenda assim que for aprovado. Acompanhe em Meus cadastros.")
          : t("subDonePublishedDesc", "Ele já aparece na agenda da cidade.")}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {!r.pending && (
          <Link href={`/eventos/${r.id_event}`} className="border-2 border-[#0B0B0D] bg-[#F2B705] px-3 py-1.5 text-xs font-black uppercase text-[#0B0B0D]">
            {t("subSeeEvent", "Ver o evento")}
          </Link>
        )}
        <Link href="/eventos/cadastros" className="border-2 border-[#F2B705] px-3 py-1.5 text-xs font-black uppercase text-[#F2B705]">
          {t("subMineTitle", "Meus cadastros")}
        </Link>
      </div>
    </div>
  )
}

export function NovoEventoPage() {
  const t = useTranslations("Eventos")
  const ok = useLoginGate("/eventos/novo")
  const [done, setDone] = useState<FormDone | null>(null)
  return (
    <Shell
      back="/eventos"
      title={t("subNewTitle", "Cadastrar evento")}
      subtitle={t("subNewSubtitle", "Show, feira, festa da comunidade, palestra… Conte para a cidade o que vai acontecer.")}
    >
      {!ok ? null : done ? <Done r={done} /> : <EventForm onDone={setDone} />}
    </Shell>
  )
}

const MOD_STYLE: Record<string, string> = {
  approved: "border-[#22C55E] text-[#22C55E]",
  pending: "border-[#F2B705] text-[#F2B705]",
  rejected: "border-[#E8505B] text-[#E8505B]",
}

function ModerationBadge({ s }: { s: Submission["moderation"] }) {
  const t = useTranslations("Eventos")
  const text =
    s === "approved" ? t("subModApproved", "Publicado") : s === "pending" ? t("subModPending", "Em análise") : t("subModRejected", "Não aprovado")
  return <span className={`border-2 px-2 py-0.5 text-[10px] font-black uppercase ${MOD_STYLE[s]}`}>{text}</span>
}

function useStatusLabel() {
  const t = useTranslations("Eventos")
  return (s: EventStatus) =>
    s === "cancelled" ? t("subStatusCancelled", "Cancelado") : s === "postponed" ? t("subStatusPostponed", "Adiado") : t("subStatusScheduled", "Confirmado")
}

export function MeusCadastrosPage() {
  const t = useTranslations("Eventos")
  const locale = useLocale()
  const ok = useLoginGate("/eventos/cadastros")
  const statusLabel = useStatusLabel()
  const [items, setItems] = useState<Submission[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!ok) return
    submitApi
      .mine()
      .then((r) => setItems(r.items))
      .catch(() => setError(true))
  }, [ok])

  return (
    <Shell
      back="/eventos/meus"
      title={t("subMineTitle", "Meus cadastros")}
      subtitle={t("subMineSubtitle", "Os eventos que você cadastrou e a situação de cada um.")}
    >
      <Link
        href="/eventos/novo"
        className="inline-flex items-center gap-1.5 border-2 border-[#0B0B0D] bg-[#F2B705] px-3 py-1.5 text-xs font-black uppercase text-[#0B0B0D]"
        style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}
      >
        <Plus className="h-3.5 w-3.5" aria-hidden /> {t("subNewTitle", "Cadastrar evento")}
      </Link>
      {error ? (
        <p className="mt-6 text-sm text-[#E8505B]">{t("loadError", "Não foi possível carregar. Tente de novo.")}</p>
      ) : !items ? (
        <div className="mt-6 h-24 animate-pulse bg-[#1D1810]" aria-busy="true" />
      ) : items.length === 0 ? (
        <p className="mt-6 text-sm text-[#F5F1E8]/60">{t("subMineEmpty", "Você ainda não cadastrou nenhum evento.")}</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {items.map((i) => (
            <li key={i.id_event} className="border-2 border-[#F5F1E8]/10 bg-[#15120E] p-4">
              <div className="flex flex-wrap items-center gap-2">
                <ModerationBadge s={i.moderation} />
                {i.status !== "scheduled" && (
                  <span className="border-2 border-[#F5F1E8]/30 px-2 py-0.5 text-[10px] font-black uppercase text-[#F5F1E8]/70">
                    {statusLabel(i.status)}
                  </span>
                )}
                {i.ended && <span className="text-[10px] font-black uppercase text-[#F5F1E8]/45">{t("subEnded", "Já aconteceu")}</span>}
              </div>
              <p className="mt-2 font-black">{i.title}</p>
              <p className="text-xs text-[#F5F1E8]/60">
                {formatWhen(i.starts_at, locale, true)}
                {i.venue_name ? ` — ${i.venue_name}` : ""}
                {i.municipio ? ` — ${i.municipio}/${i.uf}` : ""}
              </p>
              {i.moderation === "rejected" && i.moderation_note && (
                <p className="mt-2 flex items-start gap-1.5 text-xs text-[#E8505B]">
                  <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> {i.moderation_note}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-3 text-[11px] font-black uppercase">
                {i.moderation === "approved" && (
                  <Link href={`/eventos/${i.id_event}`} className="text-[#F2B705]">
                    {t("subSeeEvent", "Ver o evento")}
                  </Link>
                )}
                {!i.ended && (
                  <Link href={`/eventos/cadastros/${i.id_event}`} className="text-[#F2B705]">
                    {t("subEdit", "Editar")}
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Shell>
  )
}

export function EditarCadastroPage({ id }: { id: string }) {
  const t = useTranslations("Eventos")
  const ok = useLoginGate(`/eventos/cadastros/${id}`)
  const statusLabel = useStatusLabel()
  const [data, setData] = useState<EditPayload | null>(null)
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading")
  const [done, setDone] = useState<FormDone | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const load = useCallback(() => {
    submitApi
      .get(Number(id))
      .then((r) => {
        setData(r)
        setState("ready")
      })
      .catch((e) => setState(e instanceof EventsApiError && e.status === 404 ? "missing" : "error"))
  }, [id])

  useEffect(() => {
    if (ok) load()
  }, [ok, load])

  async function changeStatus(s: EventStatus) {
    setMsg(null)
    try {
      await submitApi.setStatus(Number(id), s)
      setData((d) => (d ? { ...d, event: { ...d.event, status: s } } : d))
      setMsg(t("subStatusSaved", "Situação atualizada."))
    } catch (e) {
      setMsg(e instanceof EventsApiError ? e.message : t("subSaveFail", "Não foi possível salvar. Tente de novo."))
    }
  }

  async function remove() {
    if (!window.confirm(t("subDeleteConfirm", "Apagar este cadastro? Não dá para desfazer."))) return
    try {
      await submitApi.remove(Number(id))
      window.location.href = "/eventos/cadastros"
    } catch (e) {
      setMsg(e instanceof EventsApiError ? e.message : t("subSaveFail", "Não foi possível salvar. Tente de novo."))
    }
  }

  const ev = data?.event
  return (
    <Shell back="/eventos/cadastros" title={t("subEditTitle", "Editar evento")}>
      {!ok || state === "loading" ? (
        <div className="h-24 animate-pulse bg-[#1D1810]" aria-busy="true" />
      ) : state === "missing" ? (
        <p className="text-sm text-[#F5F1E8]/60">{t("notFound", "Evento não encontrado.")}</p>
      ) : state === "error" || !ev || !data ? (
        <p className="text-sm text-[#E8505B]">{t("loadError", "Não foi possível carregar. Tente de novo.")}</p>
      ) : done ? (
        <Done r={done} edited />
      ) : (
        <>
          {ev.moderation === "rejected" && ev.moderation_note && (
            <p className="mb-4 border-2 border-[#E8505B] p-3 text-sm text-[#E8505B]">
              {t("subRejectedWhy", "Motivo da equipe:")} {ev.moderation_note}
            </p>
          )}
          {ev.moderation === "approved" && data.can_edit && (
            <div className="mb-6 border-2 border-[#F5F1E8]/10 bg-[#15120E] p-4">
              <p className="text-[11px] font-black uppercase tracking-[0.12em] text-[#F5F1E8]/70">
                {t("subStatusTitle", "Situação")}: {statusLabel(ev.status)}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {(["scheduled", "postponed", "cancelled"] as EventStatus[])
                  .filter((s) => s !== ev.status)
                  .map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void changeStatus(s)}
                      className="border-2 border-[#F2B705] px-3 py-1 text-[11px] font-black uppercase text-[#F2B705] hover:bg-[#F2B705]/10"
                    >
                      {s === "cancelled"
                        ? t("subMarkCancelled", "Marcar cancelado")
                        : s === "postponed"
                          ? t("subMarkPostponed", "Marcar adiado")
                          : t("subMarkScheduled", "Voltar a confirmado")}
                    </button>
                  ))}
              </div>
            </div>
          )}
          {msg && <p className="mb-4 text-sm font-bold text-[#F2B705]" role="status">{msg}</p>}
          {data.can_edit ? (
            <EventForm initial={data} onDone={setDone} />
          ) : (
            <p className="text-sm text-[#F5F1E8]/60">{t("subCantEdit", "Este evento já aconteceu e não pode mais ser editado.")}</p>
          )}
          {data.can_delete && (
            <button type="button" onClick={() => void remove()} className="mt-6 text-[11px] font-black uppercase text-[#E8505B]">
              {t("subDelete", "Apagar cadastro")}
            </button>
          )}
        </>
      )}
    </Shell>
  )
}
