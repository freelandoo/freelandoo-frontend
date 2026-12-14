import type { Metadata } from "next"
import { ExperienciasManagePage } from "../_components/experiencias-manage"

// /eventos/experiencias — organizar a vitrine "Experiências" do perfil
// (fatia E5): ligar/desligar, quem vê, estatísticas, ocultar/destacar/remover.
export const metadata: Metadata = { title: "Minhas experiências" }

export default function Page() {
  return <ExperienciasManagePage />
}
