// Conta de recebimento das corridas (Split 1:1, Projeto B, B10). O texto ao
// usuário nunca nomeia o gateway: é "conta de recebimento".
import { getPublicBackendUrl } from "@/lib/backend-public"

export type DeliveryAccount = {
  available: boolean
  connected: boolean
  needsReauth: boolean
  connectedAt: string | null
}

function authHeaders(): Record<string, string> {
  const t = typeof window !== "undefined" ? localStorage.getItem("token") : null
  return { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}) }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${getPublicBackendUrl()}/payments/mp${path}`, {
    method,
    headers: authHeaders(),
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data && data.error) || "")
  return data as T
}

export const getDeliveryAccount = () => call<DeliveryAccount>("GET", "/conexao")
export const disconnectDeliveryAccount = () => call<{ connected: false }>("DELETE", "/conexao")

/** Vai para a autorização; na volta, a pessoa cai em `returnTo` com `?conta=ok`. */
export async function startDeliveryAccountConnect(returnTo: string) {
  const { url } = await call<{ url: string }>("POST", "/oauth/start", { returnTo })
  window.location.assign(url)
}
