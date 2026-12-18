import { forwardToBackend } from "@/lib/api-proxy"

// Painel fiscal — configuração (Projeto B, B3). Só administrador (o backend confere).
export async function GET(request: Request) {
  return forwardToBackend(request, "GET", "/admin/fiscal")
}
