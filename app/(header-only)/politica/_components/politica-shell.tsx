"use client"

// A CASCA DA PLATAFORMA POLÍTICA — o canvas escuro azul-aço que TODAS as telas
// de `/politica` dividem. Mesma silhueta da casca do Games, sem pele em
// globals.css: as telas daqui já pintam com as cores de `politica-ui`.
//
// ⚠️ O FUNDO É ESTÁTICO (regra 7: nada animado do tamanho da janela). Dois
// gradientes e uma grade fina, num `fixed` sem z-index; o conteúdo vem em
// `relative z-10`.

import type { ReactNode } from "react"

export function PoliticaShell({ children }: { children: ReactNode }) {
  return (
    <div className="fl-root relative min-h-[100dvh] overflow-x-clip bg-[#0A1018] pb-24 text-[#F5F1E8]">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 select-none"
        style={{
          backgroundImage: [
            "radial-gradient(60% 50% at 15% 0%, rgba(30, 58, 95, 0.55), transparent 70%)",
            "radial-gradient(50% 40% at 90% 15%, rgba(242, 183, 5, 0.08), transparent 70%)",
            "repeating-linear-gradient(to right, rgba(127, 167, 217, 0.05) 0 1px, transparent 1px 48px)",
            "repeating-linear-gradient(to bottom, rgba(127, 167, 217, 0.04) 0 1px, transparent 1px 48px)",
          ].join(","),
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  )
}
