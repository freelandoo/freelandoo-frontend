"use client"

// features/meu-mundo/ui/clan/admin-age-pick.tsx — 07/12 (Alex: "poder escolher o personagem já adulto ou jovem,
// para testar todos os corpos — distorção, peso, animação"): a escolha JOVEM/ADULTO, só de administrador.
//
//   • AdminAgePick: na tela de escolha da classe/linha — o valor vai no POST /clan como `stage`.
//   • AdminAgeSwitch: dentro do jogo (janela de Personagens) — troca o ativo na hora (POST /characters/admin-stage).
//
// Os dois somem para quem não é admin; quem decide é o servidor (o jogador comum recebe 403 e
// começa jovem, crescendo pela regra de idade).

import { useState } from "react"
import { getStoredUser } from "@/lib/auth"
import { MM } from "../hud/tokens"

type Tr = (key: string, fallback: string) => string
export type AdminStage = "young" | "adult"

/** Administrador pelo usuário guardado no aparelho (só para mostrar o botão; o servidor confere de novo). */
export function isMmAdmin(): boolean {
  if (typeof window === "undefined") return false
  const u = getStoredUser()
  return !!u && (!!u.is_admin || !!u.roles?.some((r) => r.desc_role === "Administrator"))
}

/** Lê uma vez, na montagem (o usuário guardado não muda com a tela aberta). */
export function useMmAdmin(): boolean {
  const [admin] = useState(isMmAdmin)
  return admin
}

interface SegProps {
  t: Tr
  value: AdminStage
  disabled?: boolean
  onPick: (stage: AdminStage) => void
}

/** Os dois botões (Jovem | Adulto) com a etiqueta de admin. */
function Seg({ t, value, disabled, onPick }: SegProps) {
  const opt = (stage: AdminStage, label: string) => {
    const on = value === stage
    return (
      <button
        type="button"
        disabled={disabled}
        aria-pressed={on}
        onClick={() => !on && onPick(stage)}
        className="min-h-9 flex-1 px-3 text-[13px] font-semibold uppercase tracking-[0.08em] disabled:opacity-50"
        style={{ background: on ? MM.borderStrong : MM.card, color: on ? "#14171C" : MM.text, border: `1px solid ${on ? MM.borderStrong : MM.border}` }}
      >
        {label}
      </button>
    )
  }
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] uppercase tracking-[0.16em]" style={{ color: MM.muted }}>
        {t("ageAdminLabel", "Idade (teste de admin)")}
      </span>
      <div className="flex" role="group" aria-label={t("ageAdminLabel", "Idade (teste de admin)")}>
        {opt("young", t("ageYoung", "Jovem"))}
        {opt("adult", t("ageAdult", "Adulto"))}
      </div>
    </div>
  )
}

export interface AdminAgePickProps {
  t: Tr
  value: AdminStage
  onChange: (stage: AdminStage) => void
  disabled?: boolean
}

/** Na escolha da classe/linha: só admin vê; o valor vai como `stage` no POST /clan. */
export default function AdminAgePick({ t, value, onChange, disabled }: AdminAgePickProps) {
  const admin = useMmAdmin()
  if (!admin) return null
  return <Seg t={t} value={value} disabled={disabled} onPick={onChange} />
}

export interface AdminAgeSwitchProps {
  t: Tr
  /** O personagem ativo é adulto agora. */
  adult: boolean
  disabled?: boolean
  /** Quem chama faz o pedido (POST /characters/admin-stage) e atualiza a tela. */
  onPick: (stage: AdminStage) => void
}

/** Dentro do jogo (janela de Personagens): troca o ativo entre jovem e adulto na hora. Só admin vê. */
export function AdminAgeSwitch({ t, adult, disabled, onPick }: AdminAgeSwitchProps) {
  const admin = useMmAdmin()
  if (!admin) return null
  return (
    <div className="mt-2 max-w-[320px]">
      <Seg t={t} value={adult ? "adult" : "young"} disabled={disabled} onPick={onPick} />
    </div>
  )
}
