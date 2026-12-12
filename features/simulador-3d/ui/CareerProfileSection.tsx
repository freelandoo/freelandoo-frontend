"use client"

// Seção "Carreira no Simulador" do perfil público (B11, contrato A10
// `GET /career/u/:username`). Só aparece com a flag global `politics_sim_3d`
// (quem monta confere) e quando a pessoa tem carreira pública; privada = 404
// para os outros (o dono ainda vê, com o aviso). Tudo rotulado SIMULAÇÃO.

import { useEffect, useState } from "react"
import Link from "next/link"
import { Award, EyeOff, Landmark, Medal, Trophy } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getPublicCareer } from "../api"
import type { PublicCareer } from "../types"
import { levelBar, roleLabel } from "./CareerCard"

type Tr = (key: string, fallback: string) => string
const GOLD = "#F2B705"

export function CareerProfileSection({ username }: { username: string }) {
  const tr = useTranslations("Politica") as Tr
  const [data, setData] = useState<PublicCareer | null>(null)

  useEffect(() => {
    let cancelled = false
    getPublicCareer(username)
      .then((d) => !cancelled && setData(d))
      .catch(() => !cancelled && setData(null))
    return () => {
      cancelled = true
    }
  }, [username])

  // sem carreira (nunca jogou e sem XP) ou privada: nada no perfil
  if (!data || (data.xp === 0 && data.mandates.length === 0 && data.achievements.length === 0)) return null
  const bar = levelBar(data.xp, data.level)
  return (
    <section className="fl-sharp mb-3 border-2 border-[#0B0B0D] bg-[#111A26] p-3 text-[#F5F1E8] shadow-[4px_4px_0_0_#0B0B0D]" data-sim3d="profile-career">
      <header className="flex flex-wrap items-center gap-2">
        <Medal className="h-4 w-4" style={{ color: GOLD }} />
        <h2 className="text-xs font-black uppercase tracking-[0.16em]">{tr("sim3dCareerTitle", "Carreira no Simulador")}</h2>
        <span className="fl-sharp border border-[#E74C3C] px-1.5 text-[10px] font-black tracking-[0.15em] text-[#F5B7B1]">{data.selo}</span>
        {data.visibility === "privado" && (
          <span className="flex items-center gap-1 text-[10px] font-bold opacity-80">
            <EyeOff className="h-3 w-3" /> {tr("sim3dProfileOnlyYou", "Privada: só você vê")}
          </span>
        )}
      </header>
      <div className="mt-2 flex items-center gap-3">
        <div className="fl-sharp grid h-11 w-11 shrink-0 place-items-center border-2 border-[#0B0B0D] text-lg font-black text-[#0B0B0D]" style={{ background: GOLD }}>
          {data.level}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-black">
            {roleLabel(tr, data.role)} · {tr("sim3dLevelN", "Nível {n}").replace("{n}", String(data.level))}
            <span className="ml-1 text-[11px] font-bold opacity-70">{data.xp.toLocaleString("pt-BR")} XP</span>
          </p>
          <div className="fl-sharp mt-1 h-1.5 w-full border border-[#0B0B0D] bg-white/10">
            <div className="h-full" style={{ width: `${Math.round(bar.progress * 100)}%`, background: GOLD }} />
          </div>
        </div>
      </div>
      {data.titles.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1">
          {data.titles.map((t) => (
            <li key={t.key} className="fl-sharp flex items-center gap-1 border border-[#0B0B0D] px-1.5 py-0.5 text-[11px] font-bold text-[#0B0B0D]" style={{ background: GOLD }}>
              <Trophy className="h-3 w-3" /> {t.label} · {t.season}
            </li>
          ))}
        </ul>
      )}
      {data.achievements.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1">
          {data.achievements.slice(0, 12).map((a, i) => (
            <li key={`${a.code}-${a.season_id}-${i}`} className="fl-sharp flex items-center gap-1 border border-[#0B0B0D] bg-white/10 px-1.5 py-0.5 text-[11px] font-bold">
              {a.kind === "trofeu" ? <Trophy className="h-3 w-3" style={{ color: GOLD }} /> : <Award className="h-3 w-3" style={{ color: GOLD }} />}
              {a.label ?? a.code}
            </li>
          ))}
        </ul>
      )}
      {data.mandates.length > 0 && (
        <ul className="mt-2 space-y-0.5 text-[11px]">
          {data.mandates.slice(0, 5).map((m) => (
            <li key={`${m.season_id}-${m.municipio.cod}`} className="flex items-center gap-1.5">
              <Landmark className="h-3 w-3 shrink-0" style={{ color: GOLD }} />
              <span className="min-w-0 flex-1 truncate">
                {roleLabel(tr, m.role)} · {m.municipio.nome}/{m.municipio.uf} · {m.season_id}
              </span>
              {m.score != null && <span className="font-extrabold tabular-nums">{m.score.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}</span>}
              {m.position != null && m.total != null && <span className="opacity-75">{m.position}º/{m.total}</span>}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-[10px] leading-snug opacity-75">{data.disclaimer}</p>
      <Link href="/politica/simulador" className="mt-1 inline-block text-[11px] font-extrabold underline" style={{ color: GOLD }}>
        {tr("sim3dCardPlay", "Jogar o Simulador de Governo")}
      </Link>
    </section>
  )
}
