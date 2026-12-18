"use client"

// CPF obrigatório antes de pagar (Projeto B, B12).
//
// Toda compra de receita própria da Freelandoo gera nota fiscal, e a nota
// precisa do CPF de quem paga. O back recusa a cobrança de quem ainda não tem
// CPF no cadastro com 428 e `code: "CPF_REQUIRED"` (contas antigas e quem teve
// a dispensa da mig 326 — a janela do cadastro, `BirthdateGate`, não pede o
// CPF dessas contas).
//
// Em vez de tratar o erro em cada uma das telas que abrem cobrança, este
// componente (montado uma vez no chrome da plataforma) embrulha o `fetch` do
// navegador: quando a resposta é esse 428, abre a janela, grava o CPF pela
// mesma rota do cadastro (`/me/onboarding/birthdate`, `identity_only`) e
// REPETE a chamada original — a pessoa segue para o pagamento sem clicar de
// novo. Se fechar a janela, a tela recebe o 428 como antes e mostra a mensagem.

import { useCallback, useEffect, useRef, useState } from "react"
import { Loader2, ShieldCheck } from "lucide-react"
import {
  TabloidDialog, TabloidField, TabloidInput, TABLOID_ACTION_CLASSES, TABLOID_OUTLINE_ACTION_CLASSES,
} from "@/components/tabloide"
import { cn } from "@/lib/utils"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { formatCPF, isValidCPF, onlyDigits } from "@/lib/validation/signup"

type Waiter = (ok: boolean) => void
type PatchedWindow = Window & { __flCpfFetchPatched?: boolean }

// A janela montada agora (o embrulho do fetch é feito uma vez só e chama sempre a atual).
let currentAsk: (() => Promise<boolean>) | null = null

function token(): string | null {
  return typeof window !== "undefined" ? localStorage.getItem("token") : null
}

/** A chamada pode ser repetida sem perder o corpo (texto, FormData, blob…; nunca stream nem Request já lido). */
function canRetry(input: RequestInfo | URL, init?: RequestInit): boolean {
  if (input instanceof Request) return false
  const body = init?.body
  return !(typeof ReadableStream !== "undefined" && body instanceof ReadableStream)
}

export function CpfRequiredHost() {
  const t = useTranslations("CpfRequired")
  const [open, setOpen] = useState(false)
  const [cpf, setCpf] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const waiters = useRef<Waiter[]>([])

  const settle = useCallback((ok: boolean) => {
    const list = waiters.current
    waiters.current = []
    list.forEach((w) => w(ok))
  }, [])

  const ask = useCallback(
    () =>
      new Promise<boolean>((resolve) => {
        waiters.current.push(resolve)
        setError(null)
        setOpen(true)
      }),
    []
  )

  useEffect(() => {
    currentAsk = ask
    return () => { if (currentAsk === ask) currentAsk = null }
  }, [ask])

  useEffect(() => {
    const w = window as PatchedWindow
    if (w.__flCpfFetchPatched) return
    w.__flCpfFetchPatched = true
    const original = window.fetch.bind(window)
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const res = await original(input, init)
      if (res.status !== 428) return res
      const data = await res.clone().json().catch(() => null)
      if (!data || data.code !== "CPF_REQUIRED" || !token() || !currentAsk) return res
      const ok = await currentAsk()
      if (!ok || !canRetry(input, init)) return res
      return original(input, init)
    }
  }, [])

  const digits = onlyDigits(cpf)
  const valid = isValidCPF(cpf)

  const save = async () => {
    if (!valid || saving) return
    setSaving(true)
    setError(null)
    try {
      const tk = token()
      const res = await fetch("/api/me/onboarding/birthdate", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(tk ? { Authorization: `Bearer ${tk}` } : {}) },
        body: JSON.stringify({ cpf: digits, identity_only: true }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError((data && data.error) || t("saveFail", "Não deu para salvar o CPF. Tente de novo."))
        return
      }
      setOpen(false)
      setCpf("")
      settle(true)
    } catch {
      setError(t("saveFail", "Não deu para salvar o CPF. Tente de novo."))
    } finally {
      setSaving(false)
    }
  }

  const cancel = () => {
    setOpen(false)
    settle(false)
  }

  return (
    <TabloidDialog
      open={open}
      onOpenChange={(v) => { if (!v) cancel() }}
      size="sm"
      closeLabel={t("cancel", "Agora não")}
      title={<span className="flex items-center gap-2"><ShieldCheck className="h-5 w-5" /> {t("title", "Falta o seu CPF")}</span>}
      description={t(
        "description",
        "Toda compra na Freelandoo sai com nota fiscal, e a nota vai no seu CPF. Informe uma vez e o pagamento continua daqui."
      )}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={cancel} disabled={saving} className={cn(TABLOID_OUTLINE_ACTION_CLASSES, "disabled:opacity-50")}>
            {t("cancel", "Agora não")}
          </button>
          <button type="button" onClick={save} disabled={!valid || saving} className={cn(TABLOID_ACTION_CLASSES, "disabled:opacity-50")}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("continue", "Salvar e continuar")}
          </button>
        </div>
      }
    >
      <TabloidField
        label={t("label", "CPF")}
        htmlFor="checkout-cpf"
        error={error || (digits.length === 11 && !valid ? t("invalid", "CPF inválido. Confira os números.") : undefined)}
      >
        <TabloidInput
          id="checkout-cpf"
          inputMode="numeric"
          autoComplete="off"
          placeholder="000.000.000-00"
          value={cpf}
          invalid={digits.length === 11 && !valid}
          ok={valid}
          onChange={(e) => setCpf(formatCPF(e.target.value))}
          onKeyDown={(e) => { if (e.key === "Enter") void save() }}
        />
      </TabloidField>
    </TabloidDialog>
  )
}
