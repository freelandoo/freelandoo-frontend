"use client"

// mundo/app/convite/page.tsx (/meu-mundo/convite?c=CÓDIGO) — ARCADE: a porta do CONVIDADO (19/12/2026).
// Pública de propósito: quem recebeu o código joga sem cadastro. Nada do RPG é lido nem carregado aqui; o motor
// 3D só baixa quando a partida abre. Toda regra (código, sala, vitória) é do servidor.

import dynamic from "next/dynamic"
import { ArcadeLoading } from "@/features/meu-mundo/ui/arcade/arcade-parts"
import { useServerErrors } from "@/features/meu-mundo/server-errors"

const ArcadeGuest = dynamic(() => import("@/features/meu-mundo/ui/arcade/arcade-guest"), { ssr: false, loading: () => <ArcadeLoading /> })

export default function MeuMundoConvitePage() {
  useServerErrors()
  return (
    <main className="fixed inset-0 bg-[radial-gradient(ellipse_at_50%_35%,#3a1a66_0%,#160a2c_55%,#07030f_100%)]">
      <ArcadeGuest />
    </main>
  )
}
