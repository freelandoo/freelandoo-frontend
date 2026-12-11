import { forwardToBackend } from "@/lib/api-proxy"

// Painel fiscal (Projeto B): categorias, perfil, folha e rotas (B3) e a fila de NFS-e (B6).
// Só administrador (o backend confere).
type Ctx = { params: Promise<{ path: string[] }> }

async function sub(ctx: Ctx) {
  const { path } = await ctx.params
  return `/admin/fiscal/${path.map(encodeURIComponent).join("/")}`
}

export async function GET(request: Request, ctx: Ctx) {
  return forwardToBackend(request, "GET", await sub(ctx))
}

export async function POST(request: Request, ctx: Ctx) {
  return forwardToBackend(request, "POST", await sub(ctx))
}

export async function PUT(request: Request, ctx: Ctx) {
  return forwardToBackend(request, "PUT", await sub(ctx))
}
