"use client"

// /wallet/carteira/notas-fiscais — "Minhas notas fiscais" (Projeto B, B12).
//
// As NFS-e em que a pessoa é a tomadora: compras de receita própria da
// Freelandoo e, na intermediação, as notas contra a conta de recebimento dela.
// O aviso de nota emitida/cancelada (notificação e e-mail) aponta para cá.
// Baixa o XML da nota e um comprovante simplificado em PDF; a nota vale pela
// chave de acesso no portal nacional da NFS-e.

import { useCallback, useEffect, useState } from "react"
import { Copy, FileCode2, FileText, Loader2 } from "lucide-react"
import { useLocale, useTranslations } from "@/components/i18n/I18nProvider"
import { PageBackLink } from "@/components/tabloide/PageBackLink"
import {
  EmptyState, ErrorState, LoadingState, PageShell, TabloidPageIntro,
  TABLOID_OUTLINE_ACTION_CLASSES, TABLOID_PAPER_CARD_CLASSES,
} from "@/components/tabloide/kit"
import { cn } from "@/lib/utils"
import { downloadMyNfse, listMyNfse, type MyNfse } from "@/lib/my-nfse"

function intlTag(locale: string) {
  return locale.startsWith("en") ? "en-US" : locale.startsWith("es") ? "es-ES" : "pt-BR"
}

export default function MyNfsePage() {
  const t = useTranslations("MyNfse")
  const locale = useLocale()
  const tag = intlTag(String(locale || "pt-BR"))
  const [items, setItems] = useState<MyNfse[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setItems(await listMyNfse())
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : t("loadError", "Não foi possível carregar suas notas fiscais."))
    }
  }, [t])
  useEffect(() => { void load() }, [load])

  const money = (cents: number) =>
    new Intl.NumberFormat(tag, { style: "currency", currency: "BRL" }).format((cents || 0) / 100)
  const date = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString(tag, { timeZone: "America/Sao_Paulo" }) : "-"

  const download = async (note: MyNfse, kind: "xml" | "pdf") => {
    setBusy(`${note.id}:${kind}`)
    setMsg(null)
    try {
      await downloadMyNfse(note, kind)
    } catch (e) {
      setMsg(e instanceof Error && e.message ? e.message : t("downloadError", "Não deu para baixar o arquivo. Tente de novo."))
    } finally {
      setBusy(null)
    }
  }
  const copyKey = async (note: MyNfse) => {
    try {
      await navigator.clipboard.writeText(note.accessKey)
      setMsg(t("keyCopied", "Chave de acesso copiada."))
    } catch {
      setMsg(note.accessKey)
    }
  }

  const backLink = <PageBackLink href="/wallet/carteira" />

  if (error) {
    return (
      <PageShell rail className="tabloid-account-page">
        <div className="relative z-10 mx-auto max-w-3xl px-4 py-10">
          {backLink}
          <div className="mt-8"><ErrorState title={t("unavailable", "Notas fiscais indisponíveis")} description={error} /></div>
        </div>
      </PageShell>
    )
  }
  if (!items) {
    return (
      <PageShell rail className="tabloid-account-page">
        <div className="relative z-10 px-4 py-16"><LoadingState label={t("loading", "Carregando...")} /></div>
      </PageShell>
    )
  }

  return (
    <PageShell rail className="tabloid-account-page">
      <main className="relative z-10 mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
        <TabloidPageIntro
          back={backLink}
          eyebrow={t("eyebrow", "Carteira")}
          title={t("title", "MINHAS NOTAS FISCAIS.")}
          subtitle={t(
            "subtitle",
            "As notas fiscais de serviço (NFS-e) das suas compras na Freelandoo. Baixe o XML ou o comprovante, e confira qualquer nota no portal nacional da NFS-e pela chave de acesso."
          )}
        />

        {msg && <p className="border-2 border-[#0B0B0D] bg-[#F1EDE2] px-3 py-2 text-sm font-bold text-[#0B0B0D] break-all">{msg}</p>}

        {items.length === 0 ? (
          <EmptyState
            title={t("emptyTitle", "Nenhuma nota ainda")}
            description={t("emptyHint", "Quando uma compra sua tiver nota fiscal emitida, ela aparece aqui e você recebe um aviso.")}
          />
        ) : (
          <ul className="flex flex-col gap-4">
            {items.map((n) => (
              <li key={n.id} className={cn(TABLOID_PAPER_CARD_CLASSES, "flex flex-col gap-3 border-2 p-5")}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-base font-extrabold">
                    {t("number", "Nota nº {n}").replace("{n}", n.number || "-")}
                  </p>
                  <span
                    className={cn(
                      "border-2 border-[#0B0B0D] px-2 py-0.5 text-xs font-extrabold uppercase",
                      n.status === "CANCELED" ? "bg-[#FDE2DE]" : "bg-[#DDF5D5]"
                    )}
                  >
                    {n.status === "CANCELED" ? t("statusCanceled", "Cancelada") : t("statusIssued", "Emitida")}
                  </span>
                </div>
                <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                  <div><dt className="inline font-bold">{t("value", "Valor")}: </dt><dd className="inline">{money(n.valueCents)}</dd></div>
                  <div><dt className="inline font-bold">{t("issuedAt", "Emissão")}: </dt><dd className="inline">{date(n.issuedAt)}</dd></div>
                  {n.description && (
                    <div><dt className="inline font-bold">{t("service", "Serviço")}: </dt><dd className="inline">{n.description}</dd></div>
                  )}
                  {n.canceledAt && (
                    <div><dt className="inline font-bold">{t("canceledAt", "Cancelamento")}: </dt><dd className="inline">{date(n.canceledAt)}</dd></div>
                  )}
                </dl>
                <p className="text-xs text-[#3A352D]">
                  <span className="font-bold">{t("accessKey", "Chave de acesso")}: </span>
                  <span className="break-all font-mono">{n.accessKey}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => download(n, "pdf")}
                    disabled={busy !== null}
                    className={cn(TABLOID_OUTLINE_ACTION_CLASSES, "disabled:opacity-50")}
                  >
                    {busy === `${n.id}:pdf` ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                    {t("downloadPdf", "Comprovante (PDF)")}
                  </button>
                  {n.hasXml && (
                    <button
                      type="button"
                      onClick={() => download(n, "xml")}
                      disabled={busy !== null}
                      className={cn(TABLOID_OUTLINE_ACTION_CLASSES, "disabled:opacity-50")}
                    >
                      {busy === `${n.id}:xml` ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileCode2 className="h-4 w-4" />}
                      {t("downloadXml", "XML da nota")}
                    </button>
                  )}
                  <button type="button" onClick={() => copyKey(n)} className={TABLOID_OUTLINE_ACTION_CLASSES}>
                    <Copy className="h-4 w-4" /> {t("copyKey", "Copiar chave")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <p className="text-xs text-[#3A352D]">
          {t(
            "portalHint",
            "O comprovante em PDF é um resumo feito pela Freelandoo. A nota oficial é a do portal nacional (nfse.gov.br, Consulta pública), pela chave de acesso."
          )}
        </p>
      </main>
    </PageShell>
  )
}
