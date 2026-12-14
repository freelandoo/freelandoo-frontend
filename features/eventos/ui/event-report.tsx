"use client"

// Eventos (E7) — "Sugerir correção" e "Denunciar" na página do evento.
// A correção vai para a fila do admin e, aprovada, aparece por cima do dado da
// fonte (que nunca é sobrescrito). A denúncia é uma por pessoa.

import { useState } from "react"
import { Flag, Loader2, PencilLine, X } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { EVENT_CATEGORIES } from "@/features/eventos/eventCategories"
import { EventsApiError } from "@/features/eventos/events-api"
import { REPORT_REASONS, submitApi, type ReportReason } from "@/features/eventos/submit-api"

const field =
  "w-full border-2 border-[#F5F1E8]/15 bg-[#15120E] px-3 py-2 text-sm text-[#F5F1E8] placeholder:text-[#F5F1E8]/35 focus:border-[#F2B705] focus:outline-none"

const REASON_LABEL: Record<ReportReason, [string, string]> = {
  wrong_info: ["rpWrongInfo", "Informação errada (data, local, preço)"],
  not_exists: ["rpNotExists", "Este evento não existe"],
  duplicate: ["rpDuplicate", "Evento repetido"],
  spam: ["rpSpam", "Spam ou propaganda"],
  fraud: ["rpFraud", "Golpe ou venda falsa de ingresso"],
  inappropriate: ["rpInappropriate", "Conteúdo impróprio"],
  hate: ["rpHate", "Discurso de ódio"],
  personal_data: ["rpPersonalData", "Expõe dados pessoais"],
  other: ["rpOther", "Outro motivo"],
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const t = useTranslations("Eventos")
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fl-sharp relative max-h-[90dvh] w-full max-w-md overflow-auto border-2 border-[#F2B705] bg-[#0b0804] p-5 text-[#F5F1E8]">
        <button type="button" onClick={onClose} aria-label={t("cnClose", "Fechar")} className="absolute right-3 top-3 p-1 text-[#F5F1E8]/60">
          <X className="h-4 w-4" aria-hidden />
        </button>
        <p className="pr-6 text-sm font-black uppercase">{title}</p>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  )
}

type Ev = { id_event: number; title: string; description?: string | null; category: string }

export function EventReportBar({ ev, logged }: { ev: Ev; logged: boolean }) {
  const t = useTranslations("Eventos")
  const [open, setOpen] = useState<"report" | "suggest" | null>(null)
  const [reason, setReason] = useState<ReportReason>("wrong_info")
  const [text, setText] = useState("")
  const [title, setTitle] = useState(ev.title)
  const [description, setDescription] = useState(ev.description || "")
  const [category, setCategory] = useState(ev.category)
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  function start(kind: "report" | "suggest") {
    if (!logged || !getToken()) {
      window.location.href = `/login?next=${encodeURIComponent(`/eventos/${ev.id_event}`)}`
      return
    }
    setMsg(null)
    setOpen(kind)
  }

  async function run(fn: () => Promise<string>) {
    setBusy(true)
    setMsg(null)
    try {
      setMsg({ ok: true, text: await fn() })
      setTimeout(() => setOpen(null), 1600)
    } catch (e) {
      setMsg({ ok: false, text: e instanceof EventsApiError && e.message !== "save" ? e.message : t("subSaveFail", "Não foi possível salvar. Tente de novo.") })
    } finally {
      setBusy(false)
    }
  }

  const sendReport = () =>
    run(async () => {
      const r = await submitApi.report(ev.id_event, reason, text.trim())
      return r.already ? t("rpAlready", "Você já tinha denunciado este evento. A equipe vai olhar.") : t("rpSent", "Denúncia enviada. Obrigado por avisar.")
    })

  const sendSuggestion = () =>
    run(async () => {
      const body: { title?: string; description?: string; category?: string; note?: string } = {}
      if (title.trim() !== ev.title) body.title = title.trim()
      if (description.trim() !== (ev.description || "").trim()) body.description = description.trim()
      if (category !== ev.category) body.category = category
      if (note.trim()) body.note = note.trim()
      await submitApi.suggest(ev.id_event, body)
      return t("sgSent", "Correção enviada. A equipe confere antes de mudar.")
    })

  return (
    <>
      <div className="flex flex-wrap gap-4 text-[11px] font-black uppercase">
        <button type="button" onClick={() => start("suggest")} className="inline-flex items-center gap-1.5 text-[#F5F1E8]/60 hover:text-[#F2B705]">
          <PencilLine className="h-3.5 w-3.5" aria-hidden /> {t("sgOpen", "Sugerir correção")}
        </button>
        <button type="button" onClick={() => start("report")} className="inline-flex items-center gap-1.5 text-[#F5F1E8]/60 hover:text-[#E8505B]">
          <Flag className="h-3.5 w-3.5" aria-hidden /> {t("rpOpen", "Denunciar")}
        </button>
      </div>

      {open === "report" && (
        <Modal title={t("rpTitle", "Denunciar evento")} onClose={() => setOpen(null)}>
          <div className="space-y-1.5">
            {REPORT_REASONS.map((r) => (
              <label key={r} className="flex cursor-pointer items-center gap-2 text-sm">
                <input type="radio" name="rp" checked={reason === r} onChange={() => setReason(r)} className="accent-[#F2B705]" />
                {t(REASON_LABEL[r][0], REASON_LABEL[r][1])}
              </label>
            ))}
          </div>
          <textarea
            className={`${field} mt-3 min-h-[80px]`}
            maxLength={1000}
            placeholder={t("rpDetails", "Conte o que está errado (opcional)")}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          {msg && <p className={`mt-2 text-sm font-bold ${msg.ok ? "text-[#22C55E]" : "text-[#E8505B]"}`} role="status">{msg.text}</p>}
          <button
            type="button"
            disabled={busy}
            onClick={() => void sendReport()}
            className="mt-3 inline-flex items-center gap-2 border-2 border-[#0B0B0D] bg-[#F2B705] px-4 py-2 text-xs font-black uppercase text-[#0B0B0D]"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />} {t("rpSend", "Enviar denúncia")}
          </button>
        </Modal>
      )}

      {open === "suggest" && (
        <Modal title={t("sgTitle", "Sugerir correção")} onClose={() => setOpen(null)}>
          <p className="text-xs text-[#F5F1E8]/60">{t("sgHint", "Mude só o que estiver errado. A equipe confere antes de publicar.")}</p>
          <label className="mt-3 block text-[11px] font-black uppercase text-[#F5F1E8]/70">{t("subTitle", "Nome do evento")}</label>
          <input className={field} value={title} maxLength={300} onChange={(e) => setTitle(e.target.value)} />
          <label className="mt-3 block text-[11px] font-black uppercase text-[#F5F1E8]/70">{t("subCategory", "Categoria")}</label>
          <select className={field} value={category} onChange={(e) => setCategory(e.target.value)}>
            {EVENT_CATEGORIES.filter((c) => !c.virtual).map((c) => (
              <option key={c.key} value={c.key}>
                {t(`cat_${c.key}`, c.label)}
              </option>
            ))}
          </select>
          <label className="mt-3 block text-[11px] font-black uppercase text-[#F5F1E8]/70">{t("subDescription", "Sobre o evento")}</label>
          <textarea className={`${field} min-h-[100px]`} maxLength={5000} value={description} onChange={(e) => setDescription(e.target.value)} />
          <label className="mt-3 block text-[11px] font-black uppercase text-[#F5F1E8]/70">{t("sgNote", "Recado para a equipe (opcional)")}</label>
          <textarea
            className={`${field} min-h-[60px]`}
            maxLength={600}
            placeholder={t("sgNotePh", "Ex.: o horário mudou para 20h; a capa é de outro evento")}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          {msg && <p className={`mt-2 text-sm font-bold ${msg.ok ? "text-[#22C55E]" : "text-[#E8505B]"}`} role="status">{msg.text}</p>}
          <button
            type="button"
            disabled={busy}
            onClick={() => void sendSuggestion()}
            className="mt-3 inline-flex items-center gap-2 border-2 border-[#0B0B0D] bg-[#F2B705] px-4 py-2 text-xs font-black uppercase text-[#0B0B0D]"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />} {t("sgSend", "Enviar correção")}
          </button>
        </Modal>
      )}
    </>
  )
}
