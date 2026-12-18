import type { Metadata } from "next"
import { EditarCadastroPage } from "../../_components/cadastros"

// /eventos/cadastros/[id] — editar, cancelar/adiar ou apagar um cadastro (fatia E7).
export const metadata: Metadata = { title: "Editar evento" }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <EditarCadastroPage id={id} />
}
