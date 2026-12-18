import { NextResponse } from "next/server"
import { getBackendApiUrl } from "@/lib/backend"

// Fechamento fiscal do mês (Projeto B, B7): ZIP com resumo, livro e notas para o
// contador. Rota própria porque o proxy genérico devolve JSON e aqui o corpo é
// um arquivo. Só administrador (o backend confere).
export async function GET(request: Request) {
  const auth = request.headers.get("authorization")
  if (!auth) return NextResponse.json({ error: "Autorização necessária" }, { status: 401 })
  const { search } = new URL(request.url)
  try {
    const res = await fetch(`${getBackendApiUrl()}/admin/fiscal/mensal/export${search}`, {
      headers: { Authorization: auth },
      cache: "no-store",
    })
    const body = await res.arrayBuffer()
    const headers = new Headers({ "Cache-Control": "no-store" })
    for (const h of ["content-type", "content-disposition"]) {
      const v = res.headers.get(h)
      if (v) headers.set(h, v)
    }
    return new NextResponse(body, { status: res.status, headers })
  } catch {
    return NextResponse.json({ error: "Falha ao falar com o servidor." }, { status: 502 })
  }
}
