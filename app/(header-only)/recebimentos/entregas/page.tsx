"use client"

// /recebimentos/entregas — a conta de recebimento das CORRIDAS do delivery
// (Split 1:1, Projeto B, B10). Quem entrega conecta uma vez; a corrida paga
// cai direto nessa conta e a taxa da Freelandoo é separada na hora.
//
// ⚠️ O texto nunca nomeia o gateway (D20): é "conta de recebimento".
// A volta da autorização cai aqui (ou no quadro do delivery) com `?conta=ok|erro`.

import { Suspense, useCallback, useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { AlertCircle, CheckCircle2, Link2, Loader2, Unlink } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { PageBackLink } from "@/components/tabloide/PageBackLink"
import {
  ErrorState, LoadingState, PageShell, TabloidPageIntro,
  TABLOID_ACTION_CLASSES, TABLOID_PAPER_CARD_CLASSES,
} from "@/components/tabloide/kit"
import { cn } from "@/lib/utils"
import {
  disconnectDeliveryAccount, getDeliveryAccount, startDeliveryAccountConnect, type DeliveryAccount,
} from "@/lib/delivery-account"

function DeliveryAccountPage() {
  const t = useTranslations("DeliveryAccount")
  const params = useSearchParams()
  const [view, setView] = useState<DeliveryAccount | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const reasons: Record<string, string> = {
    MP_OAUTH_DENIED: t("errDenied", "Você cancelou a autorização. Nada foi conectado."),
    MP_OAUTH_STATE: t("errExpired", "O pedido expirou. Tente conectar de novo."),
    MP_ACCOUNT_TAKEN: t("errTaken", "Essa conta de recebimento já está ligada a outro usuário."),
    MP_DOC_TAKEN: t("errDocTaken", "Esse CPF já tem uma conta de recebimento em outro usuário."),
    MP_NEEDS_DOC: t("errNeedsDoc", "Cadastre seu CPF no perfil antes de conectar."),
  }
  const back = params.get("conta")
  const reason = params.get("motivo") || ""

  const load = useCallback(async () => {
    try {
      setView(await getDeliveryAccount())
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : t("loadError", "Não foi possível carregar sua conta de recebimento."))
    }
  }, [t])
  useEffect(() => { void load() }, [load])

  const connect = async () => {
    setBusy(true)
    setMsg(null)
    try {
      await startDeliveryAccountConnect("/recebimentos/entregas")
    } catch (e) {
      setMsg(e instanceof Error && e.message ? e.message : t("connectError", "Não deu para começar a conexão. Tente de novo."))
      setBusy(false)
    }
  }
  const disconnect = async () => {
    if (!window.confirm(t("disconnectConfirm", "Desconectar? Sem a conta conectada você não aceita corridas pagas."))) return
    setBusy(true)
    try {
      await disconnectDeliveryAccount()
      await load()
    } catch (e) {
      setMsg(e instanceof Error && e.message ? e.message : t("connectError", "Não deu para começar a conexão. Tente de novo."))
    } finally {
      setBusy(false)
    }
  }

  const backLink = <PageBackLink href="/recebimentos" />

  if (error) {
    return (
      <PageShell rail className="tabloid-account-page">
        <div className="relative z-10 mx-auto max-w-3xl px-4 py-10">
          {backLink}
          <div className="mt-8"><ErrorState title={t("unavailable", "Conta de recebimento indisponível")} description={error} /></div>
        </div>
      </PageShell>
    )
  }
  if (!view) {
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
          eyebrow={t("eyebrow", "Delivery entre vizinhos")}
          title={t("title", "CONTA DAS CORRIDAS.")}
          subtitle={t(
            "subtitle",
            "Conecte sua conta de recebimento uma vez. Cada corrida paga cai direto nela, no seu nome; a taxa da Freelandoo é separada na hora do pagamento."
          )}
        />

        {back === "ok" && (
          <p className="flex items-center gap-2 border-2 border-[#0B0B0D] bg-[#DDF5D5] px-3 py-2 text-sm font-bold text-[#0B0B0D]">
            <CheckCircle2 className="h-4 w-4" /> {t("connectedNow", "Conta conectada. Agora você pode aceitar corridas pagas.")}
          </p>
        )}
        {back === "erro" && (
          <p className="flex items-center gap-2 border-2 border-[#0B0B0D] bg-[#FDE2DE] px-3 py-2 text-sm font-bold text-[#0B0B0D]">
            <AlertCircle className="h-4 w-4" /> {reasons[reason] || t("errGeneric", "Não deu para conectar. Tente de novo.")}
          </p>
        )}
        {msg && <p className="border-2 border-[#0B0B0D] bg-[#F1EDE2] px-3 py-2 text-sm font-bold text-[#0B0B0D]">{msg}</p>}

        <section className={cn(TABLOID_PAPER_CARD_CLASSES, "flex flex-col gap-4 border-2 p-5 sm:p-6")}>
          {!view.available ? (
            <p className="text-sm">{t("comingSoon", "A conexão da conta de recebimento ainda não está disponível. Em breve.")}</p>
          ) : view.connected ? (
            <>
              <p className="flex items-center gap-2 text-base font-extrabold">
                <CheckCircle2 className="h-5 w-5 text-[#1F7A1F]" /> {t("connected", "Conta conectada")}
              </p>
              <p className="text-sm text-[#3A352D]">
                {t("connectedHint", "As corridas pagas que você aceitar caem direto nessa conta. A tarifa do pagamento e a taxa da Freelandoo saem do valor da corrida; o quadro mostra o líquido antes de você aceitar.")}
              </p>
              <button type="button" onClick={disconnect} disabled={busy} className={cn(TABLOID_ACTION_CLASSES, "self-start bg-[#F1EDE2] disabled:opacity-50")}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Unlink className="h-4 w-4" />} {t("disconnect", "Desconectar")}
              </button>
            </>
          ) : (
            <>
              <p className="text-base font-extrabold">
                {view.needsReauth ? t("reauth", "Sua conexão venceu. Conecte de novo.") : t("notConnected", "Nenhuma conta conectada")}
              </p>
              <p className="text-sm text-[#3A352D]">
                {t("connectHint", "Você vai para a página da instituição de pagamento parceira, entra na sua conta e autoriza. Depois volta para cá.")}
              </p>
              <button type="button" onClick={connect} disabled={busy} className={cn(TABLOID_ACTION_CLASSES, "self-start disabled:opacity-50")}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />} {t("connect", "Conectar conta de recebimento")}
              </button>
            </>
          )}
        </section>
      </main>
    </PageShell>
  )
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <DeliveryAccountPage />
    </Suspense>
  )
}
