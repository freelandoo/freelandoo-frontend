"use client"

// O HEADCARD DA PLATAFORMA POLÍTICA — peça ÚNICA das telas de `/politica`.
// Silhueta do headcard do Games (banner desenhado, chip do ambiente, foto 2/3
// mordendo a borda com os pills escapando por trás, título ao lado).
//
// ⚠️ A PILHA TEM QUATRO LUGARES: 4 × 36 + 3 × 6 = 162px contra a foto de
// 192px (216 no md). Status da Cidade, Municípios, Ranking, Simulador. Um
// QUINTO não cabe — refazer a conta antes.
//
// ⚠️ O STATUS DA CIDADE É VERDE E VEM PRIMEIRO (pedido: "pill pequeno e
// verde"). O verde é o do pill, não o da cidade: a cor da cidade só aparece
// dentro da página, com símbolo e texto.
//
// ⚠️ A FOTO É A DE QUEM OLHA (`perfil.avatar`). Sem foto própria da
// plataforma (a lista de `platform-avatar` é fechada em finance/games).

import Link from "next/link"
import { ArrowLeft, Gamepad, Landmark, MapPinned, Search, Trophy } from "lucide-react"
import { useMemo, type ReactNode } from "react"
import type { PerfilCompleto } from "@/lib/types/account"
import { PillStack, type PillSpec } from "@/components/profile/headcard-pills"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { GOLD, STATUS_GREEN, STEEL, STEEL_GLOW, initialsOf } from "./politica-ui"

export type PoliticaPillKey = "cidade" | "municipios" | "ranking" | "simulador"

export const POLITICA_ROUTES: Record<PoliticaPillKey, string> = {
  cidade: "/politica/cidade",
  municipios: "/politica/municipios",
  ranking: "/politica/ranking",
  simulador: "/politica/simulador",
}

export function PoliticaHeadcard({
  perfil,
  title,
  backHref = "/account",
  active = null,
  action = null,
}: {
  perfil: PerfilCompleto | null
  title: string
  backHref?: string
  active?: PoliticaPillKey | null
  action?: ReactNode
}) {
  const tr = useTranslations("Politica")

  const pills = useMemo<PillSpec[]>(
    () => [
      {
        key: "cidade",
        icon: MapPinned,
        label: tr("pillCidade", "Status da Cidade"),
        ariaLabel: tr("pillCidadeAria", "O status da sua cidade: indicadores públicos em verde, amarelo e vermelho"),
        bg: STATUS_GREEN,
        bgHover: "#0F5F2E",
        href: POLITICA_ROUTES.cidade,
        active: active === "cidade",
      },
      {
        key: "municipios",
        icon: Search,
        label: tr("pillMunicipios", "Municípios"),
        ariaLabel: tr("pillMunicipiosAria", "Buscar qualquer município do Brasil"),
        bg: STEEL,
        bgHover: "#16304F",
        href: POLITICA_ROUTES.municipios,
        active: active === "municipios",
      },
      {
        key: "ranking",
        icon: Trophy,
        label: tr("pillRanking", "Ranking"),
        ariaLabel: tr("pillRankingAria", "Municípios pelo status dos indicadores"),
        bg: "#7C2D12",
        bgHover: "#5F220E",
        href: POLITICA_ROUTES.ranking,
        active: active === "ranking",
      },
      {
        key: "simulador",
        icon: Gamepad,
        label: tr("pillSimulador", "Simulador"),
        ariaLabel: tr("pillSimuladorAria", "Simulador de Governo: governe uma cópia da sua cidade"),
        bg: GOLD,
        bgHover: "#D9A200",
        fg: "#0B0B0D",
        href: POLITICA_ROUTES.simulador,
        active: active === "simulador",
      },
    ],
    [active, tr]
  )

  const avatarSrc = perfil?.avatar ?? null

  return (
    <>
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-3 pt-6 md:px-10">
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.16em] text-[#9AA6B5] transition hover:text-[#F5F1E8]"
        >
          <ArrowLeft className="h-4 w-4" /> {tr("back", "Voltar")}
        </Link>
        {perfil?.username && (
          <span className="inline-flex items-center gap-2 border-2 border-[#0B0B0D] bg-[#111A26] px-3 py-1.5 text-[#F5F1E8]">
            <span className="h-2 w-2 rounded-full" style={{ background: STEEL_GLOW }} />
            <span className="text-[11px] font-extrabold uppercase tracking-[0.2em]">@{perfil.username}</span>
          </span>
        )}
      </div>

      <header className="relative mx-auto mt-4 max-w-5xl px-0 md:px-10">
        <div
          className="relative z-0 overflow-hidden border-2 border-[#0B0B0D]"
          style={{ boxShadow: "8px 8px 0 0 rgba(13, 29, 48, 0.95)" }}
        >
          <div className="relative h-44 bg-[#111A26] md:h-56">
            <div
              aria-hidden
              className="absolute inset-0"
              style={{
                backgroundImage: [
                  "radial-gradient(70% 120% at 18% 0%, rgba(30, 58, 95, 0.75), transparent 65%)",
                  "radial-gradient(60% 120% at 88% 10%, rgba(242, 183, 5, 0.16), transparent 68%)",
                  "repeating-linear-gradient(to right, rgba(127, 167, 217, 0.10) 0 1px, transparent 1px 40px)",
                  "repeating-linear-gradient(to bottom, rgba(127, 167, 217, 0.07) 0 1px, transparent 1px 40px)",
                ].join(","),
              }}
            />
            <Landmark
              aria-hidden
              className="pointer-events-none absolute -right-6 -top-6 h-64 w-64 select-none md:h-80 md:w-80"
              strokeWidth={1}
              style={{ color: "rgba(127, 167, 217, 0.10)" }}
            />
            <div
              aria-hidden
              className="absolute inset-0"
              style={{ background: "linear-gradient(180deg, transparent 40%, #0A1018cc 100%)" }}
            />
            <span className="absolute left-4 top-4 z-20 -rotate-2 border-2 border-[#0B0B0D] bg-[#F2B705] px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#0B0B0D]">
              {tr("platformTitle", "Política")}
            </span>
            <span className="absolute right-4 top-4 z-20 flex h-14 min-w-14 flex-col items-center justify-center border-2 border-[#0B0B0D] bg-[#111A26] px-2">
              <span className="text-[8px] font-bold uppercase text-[#9AA6B5]">{tr("platformLabel", "Plataforma")}</span>
              <Landmark className="h-6 w-6" style={{ color: STEEL_GLOW }} />
            </span>
          </div>
        </div>

        <div className="relative z-20 -mt-24 flex flex-wrap items-end gap-4 px-2 md:-mt-[108px] md:px-3">
          <div className="relative shrink-0">
            <PillStack pills={pills} avatarPadClass="pl-32 md:pl-36" className="absolute left-0 top-1/2 -translate-y-1/2" />
            <div
              className="relative aspect-[2/3] w-32 overflow-hidden border-2 border-[#0B0B0D] bg-[#111A26] md:w-36"
              style={{ outline: `2px solid ${STEEL_GLOW}`, outlineOffset: "2px" }}
            >
              {avatarSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarSrc} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="grid h-full w-full place-items-center fl-display text-4xl text-[#F5F1E8]/40">
                  {initialsOf(perfil?.nome)}
                </span>
              )}
            </div>
          </div>

          {/* No celular o título desce para baixo da foto (mesma razão do Games:
              o rótulo do pill aberto não pode cobrir o nome). */}
          <div aria-hidden className="flex-1 md:hidden" />
          <div className="order-last basis-full pl-1 pt-1 md:order-none md:basis-auto md:flex-1 md:pb-2 md:pl-12 md:pt-0">
            <h1 className="fl-display text-4xl leading-[0.85] text-[#F5F1E8] sm:text-5xl md:text-6xl">{title}</h1>
          </div>

          {action && <div className="pb-1">{action}</div>}
        </div>
      </header>
    </>
  )
}
