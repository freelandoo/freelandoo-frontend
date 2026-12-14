import type { Metadata } from "next"
import { NovoEventoPage } from "../_components/cadastros"

// /eventos/novo — cadastro manual de evento (fatia E7). Precisa de login;
// verificado publica direto, o resto passa pela fila do admin.
export const metadata: Metadata = { title: "Cadastrar evento" }

export default function Page() {
  return <NovoEventoPage />
}
