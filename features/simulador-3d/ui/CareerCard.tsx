"use client"

// Peças leves da carreira (B11): card de compartilhar, barra de nível e rótulo
// do cargo. Sem dependência dos painéis da cidade: usadas também no perfil
// público e na página pública do card.

import { Award, Landmark, Medal } from "lucide-react"
import type { ShareCard } from "../types"

type Tr = (key: string, fallback: string) => string
const LEVEL_BASE = 125

/** XP mínimo do nível L = 125 × L × (L − 1) (regra pública da A10). */
export function levelBar(xp: number, level: number) {
  const start = LEVEL_BASE * level * (level - 1)
  const next = LEVEL_BASE * (level + 1) * level
  return { start, next, progress: Math.max(0, Math.min(1, (xp - start) / (next - start))) }
}

export function roleLabel(tr: Tr, role: string | undefined) {
  return role === "governador" ? tr("sim3dRoleGov", "Governador(a)") : role === "presidente" ? tr("sim3dRolePres", "Presidente") : tr("sim3dRolePref", "Prefeito(a)")
}

export function CareerCard({ card, tr }: { card: ShareCard; tr: Tr }) {
  const Icon = card.kind === "conquista" ? Award : card.kind === "temporada" ? Landmark : Medal
  return (
    <article className="fl-sharp relative border-2 border-[#0B0B0D] bg-[#F5F1E8] p-4 text-[#0B0B0D] shadow-[4px_4px_0_0_#0B0B0D]" data-sim3d="career-card">
      <span className="fl-sharp absolute right-3 top-3 rotate-[-4deg] border-2 border-[#C0392B] px-2 py-0.5 text-[11px] font-black tracking-[0.2em] text-[#C0392B]">
        {card.selo}
      </span>
      <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] opacity-70">{tr("sim3dTitle", "Simulador de Governo")}</p>
      <h3 className="mt-1 flex items-start gap-2 pr-24 text-lg font-black leading-tight">
        <Icon className="mt-0.5 h-5 w-5 shrink-0" style={{ color: "#B8860B" }} />
        {card.title}
      </h3>
      {card.player && <p className="mt-1 text-xs font-bold">@{card.player.username}</p>}
      <ul className="mt-2 space-y-0.5 text-sm">
        {card.lines.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
      <p className="mt-3 border-t border-[#0B0B0D]/30 pt-2 text-[10px] leading-snug opacity-80">{card.disclaimer}</p>
    </article>
  )
}

