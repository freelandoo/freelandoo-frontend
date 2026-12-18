// "Minhas notas fiscais" (Projeto B, B12): NFS-e em que a pessoa é a tomadora.
// O XML é o da nota guardada na emissão; o PDF é um comprovante simplificado do
// back (o DANFSe oficial do Emissor Nacional exige o certificado da empresa).

export type MyNfse = {
  id: number
  number: string | null
  accessKey: string
  status: "ISSUED" | "CANCELED"
  issuedAt: string | null
  canceledAt: string | null
  valueCents: number
  description: string | null
  hasXml: boolean
}

function authHeaders(): Record<string, string> {
  const t = typeof window !== "undefined" ? localStorage.getItem("token") : null
  return t ? { Authorization: `Bearer ${t}` } : {}
}

export async function listMyNfse(): Promise<MyNfse[]> {
  const res = await fetch(`/api/me/nfse`, { headers: authHeaders(), cache: "no-store" })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data && data.error) || "")
  return Array.isArray(data.items) ? (data.items as MyNfse[]) : []
}

/** Baixa o arquivo com o token (a rota é autenticada, um link simples não levaria o cabeçalho). */
export async function downloadMyNfse(note: MyNfse, kind: "xml" | "pdf"): Promise<void> {
  const res = await fetch(`/api/me/nfse/${note.id}/${kind}`, { headers: authHeaders(), cache: "no-store" })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error((data && data.error) || "")
  }
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `nfse-${note.number || note.id}.${kind}`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
