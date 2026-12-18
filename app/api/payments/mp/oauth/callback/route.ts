import { NextResponse } from "next/server"
import { getBackendApiUrl } from "@/lib/backend"

// Volta da autorização da conta de recebimento (Split 1:1, Projeto B, B10).
// O endereço é o cadastrado na aplicação do gateway, letra por letra; por isso
// a rota mora aqui no front e repassa `code`/`state` ao backend. O `state` (uso
// único, preso a quem começou) é a prova de quem é: o navegador volta sem token.
const CODES = new Set(["MP_OAUTH_STATE", "MP_OAUTH_DENIED", "MP_OAUTH_CODE", "MP_ACCOUNT_TAKEN", "MP_DOC_TAKEN", "MP_NEEDS_DOC", "MP_OAUTH_OFF"])

export async function GET(request: Request) {
  const incoming = new URL(request.url)
  const q = new URLSearchParams()
  for (const k of ["code", "state", "error"]) {
    const v = incoming.searchParams.get(k)
    if (v) q.set(k, v.slice(0, 500))
  }
  const fallback = new URL("/recebimentos/entregas", incoming.origin)
  try {
    const res = await fetch(`${getBackendApiUrl()}/payments/mp/oauth/callback?${q.toString()}`, { cache: "no-store" })
    const data = await res.json().catch(() => ({}))
    if (res.ok && data?.connected) {
      const back = typeof data.returnTo === "string" && data.returnTo.startsWith("/") && !data.returnTo.startsWith("//")
        ? new URL(data.returnTo, incoming.origin)
        : fallback
      back.searchParams.set("conta", "ok")
      return NextResponse.redirect(back, 303)
    }
    fallback.searchParams.set("conta", "erro")
    if (typeof data?.code === "string" && CODES.has(data.code)) fallback.searchParams.set("motivo", data.code)
    return NextResponse.redirect(fallback, 303)
  } catch {
    fallback.searchParams.set("conta", "erro")
    return NextResponse.redirect(fallback, 303)
  }
}
