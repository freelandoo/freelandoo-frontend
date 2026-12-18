"use client"
// HUD e navegação RPG (B2, ref. 01): barra superior horizontal, menu lateral
// dos locais, cartão de objetivos com retrato e os botões do canto.
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react"
import { PageBackLink } from "@/components/tabloide"
import type { BuildingId, CityHud, CitySession } from "../types"
import { levelBar } from "../ui/CareerCard"
import { AnimatedResourceCounter, AttributeBar, GameButton, XPBar } from "./controls"
import { GameIcon, type IconName } from "./GameIcon"
import { feedback } from "./feedback"
import s from "./rpg.module.css"

type Tr = (key: string, fallback: string) => string

/** Centavos → "R$ 87 mi" / "R$ 4,2 mi" / "R$ 850 mil" (como na ref. 01). */
export function brlShort(cents: number | null | undefined) {
  if (cents == null) return "—"
  const v = cents / 100
  const a = Math.abs(v)
  const sign = v < 0 ? "−" : ""
  const f = (n: number, d: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: d })
  if (a >= 1e9) return `${sign}R$ ${f(a / 1e9, 1)} bi`
  if (a >= 1e6) return `${sign}R$ ${f(a / 1e6, a >= 1e8 ? 0 : 1)} mi`
  if (a >= 1e3) return `${sign}R$ ${f(a / 1e3, 0)} mil`
  return `${sign}R$ ${f(a, 0)}`
}

/** Brasão fictício da cidade, variando pelo código do município. */
export function CityCrest({ seed = 0, size = 40 }: { seed?: number; size?: number }) {
  const v = Math.abs(seed) % 4
  const field = ["#173A63", "#5B1E22", "#1E4D33", "#3C2A63"][v]
  return (
    <svg viewBox="0 0 40 44" width={size} height={(size * 44) / 40} aria-hidden data-rpg-crest={v}>
      <path d="M12 6l3 3 5-6 5 6 3-3 2 7H10z" fill="url(#rpg-gold)" />
      <path d="M6 13h28v13c0 8-6 13-14 16C12 39 6 34 6 26V13z" fill="url(#rpg-gold)" />
      <path d="M9 16h22v10c0 6.4-4.6 10.4-11 12.8C13.6 36.4 9 32.4 9 26V16z" fill={field} />
      {v % 2 === 0 ? <path d="M9 16l22 18M31 16 9 34" stroke="url(#rpg-gold)" strokeWidth="2" /> : <path d="M20 16v22M9 25h22" stroke="url(#rpg-gold)" strokeWidth="2.4" />}
      <circle cx="20" cy="25" r="3.4" fill="url(#rpg-gold)" />
    </svg>
  )
}

function Cell({
  icon,
  label,
  children,
  onClick,
  aria,
  data,
  hint,
}: {
  icon: IconName
  label: string
  children: ReactNode
  onClick?: () => void
  aria?: string
  data?: string
  hint?: string
}) {
  const body = (
    <>
      <GameIcon name={icon} size={30} />
      <span className="min-w-0 text-left leading-tight">
        <span className="block truncate text-[13px] font-medium text-[#E9E1CC]">{label}</span>
        <span className="block truncate text-[18px] font-bold text-white">{children}</span>
      </span>
    </>
  )
  const cls = "flex h-full shrink-0 items-center gap-2 px-2.5 2xl:px-4"
  return onClick ? (
    <button type="button" onClick={onClick} aria-label={aria} title={hint} data-sim3d={data} className={`${cls} transition-[filter] hover:brightness-125 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#22B9F5]`}>
      {body}
    </button>
  ) : (
    <div className={cls} title={hint} data-sim3d={data}>
      {body}
    </div>
  )
}

const SEP = <span aria-hidden className="h-[60%] w-px shrink-0" style={{ background: "linear-gradient(180deg,transparent,rgba(217,170,72,.7),transparent)" }} />

export function GameHUD({
  hud,
  session,
  placeName,
  roleName,
  tr,
  onLevel,
  onPlace,
  onTreasury,
  onWealth,
  onRanking,
  onMonth,
  extra,
}: {
  hud: CityHud | null
  session: CitySession | null
  placeName: string
  roleName: string
  tr: Tr
  onLevel: () => void
  onPlace: () => void
  onTreasury: () => void
  onWealth: () => void
  onRanking: () => void
  onMonth: () => void
  extra?: ReactNode
}) {
  const lb = hud ? levelBar(hud.xp, hud.level) : null
  const xpStart = hud?.xp_level_start ?? lb?.start ?? 0
  const xpNext = hud?.xp_next_level === undefined ? lb?.next ?? 0 : hud.xp_next_level
  const pos = hud?.ranking?.position ?? hud?.rank ?? null
  const popBar = hud?.popularity_bar ?? (hud?.popularity != null ? hud.popularity / 100 : null)
  const trustBar = hud?.trust_bar ?? (hud?.trust != null ? hud.trust / 100 : null)
  return (
    <header
      className="pointer-events-auto absolute inset-x-0 top-0 z-30 flex h-[76px] items-stretch overflow-x-auto overflow-y-hidden [scrollbar-width:none]"
      style={{
        background: "linear-gradient(180deg,rgba(14,28,44,.97) 0%,rgba(7,16,27,.96) 100%)",
        borderBottom: "2px solid transparent",
        borderImage: "linear-gradient(90deg,#6E4A12,#FFE39A 30%,#C8963A 60%,#6E4A12) 1",
        boxShadow: "0 6px 24px rgba(0,0,0,.55)",
      }}
      data-rpg-hud
    >
      {/* logo + voltar */}
      <div className="relative flex shrink-0 flex-col items-start justify-center pl-2 pr-5 sm:pl-3 sm:pr-7" style={{ background: "linear-gradient(90deg,#07111C,#0E1E30)", clipPath: "polygon(0 0,100% 0,88% 100%,0 100%)" }}>
        <PageBackLink href="/politica" className="!m-0 !p-0 text-[11px] !text-[#FFD77A] opacity-80 hover:opacity-100" />
        <span className={`${s.serif} -mt-0.5 flex items-end gap-1 text-[30px] font-bold italic leading-none text-white`} style={{ textShadow: "0 2px 6px rgba(0,0,0,.7)" }}>
          <GameIcon name="residencial" size={22} />
          <span className="hidden sm:inline">Freelando</span>
        </span>
      </div>

      {/* cidade (abre o panorama regional) e mês (abre a linha do tempo) */}
      <div className="flex min-w-[120px] shrink items-center gap-2 pl-1 pr-2 sm:min-w-[150px] sm:pr-3">
        <span className="hidden shrink-0 sm:block">
          <CityCrest seed={session?.cod_municipio ?? 0} size={38} />
        </span>
        <div className="min-w-0 max-w-[260px] leading-tight">
          <button type="button" onClick={onPlace} className={`${s.serif} flex max-w-full items-center gap-1 truncate text-[18px] font-semibold text-white hover:brightness-125 sm:text-[22px]`} data-sim3d="hud-place" aria-label={tr("sim3dRpgPlaceOpen", "Abrir o panorama do território")}>
            <span className="truncate">{placeName}</span>
            <span className="text-[12px] text-[#FFD77A]">▾</span>
          </button>
          <button type="button" onClick={onMonth} className="text-[12px] text-[#C9BFA6] hover:text-white" data-sim3d="hud-month" aria-label={tr("sim3dTimelineOpen", "Abrir a linha do tempo")}>
            {hud ? `${tr("sim3dMonth", "Mês")} ${hud.month}/${hud.monthsTotal}` : "—"}
          </button>
        </div>
      </div>
      {SEP}

      {/* cargo + nível + XP (abre a ficha do personagem) */}
      <button type="button" onClick={onLevel} className="flex shrink-0 items-center gap-2 px-2 hover:brightness-125 sm:gap-3 sm:px-3" data-sim3d="hud-level" aria-label={tr("sim3dRpgProfileOpen", "Abrir o perfil do personagem")}>
        <span className="flex items-center gap-1.5 text-[18px] font-semibold text-white" title={roleName}>
          <GameIcon name="usuario" size={24} />
          <span className="hidden md:inline">{roleName}</span>
        </span>
        <span className="hidden md:contents">{SEP}</span>
        <span className="w-[118px] text-left sm:w-[150px]">
          <span className={`${s.serif} block text-[20px] font-bold leading-tight text-[#FFD77A]`}>
            {tr("sim3dRpgLevel", "Nível")} {hud?.level ?? "—"}
          </span>
          <XPBar value={(hud?.xp ?? 0) - xpStart} max={xpNext != null ? xpNext - xpStart : 1} height={7} showText={false} />
          <span className="mt-0.5 block text-center text-[11px] text-[#E9E1CC]">
            {hud ? (xpNext != null ? `${hud.xp.toLocaleString("pt-BR")} / ${xpNext.toLocaleString("pt-BR")} XP` : tr("sim3dRpgMaxLevel", "Nível máximo")) : "—"}
          </span>
        </span>
      </button>
      {SEP}

      <Cell icon="tesouro" label={tr("sim3dRpgTreasury", "Tesouro")} onClick={onTreasury} data="hud-treasury" aria={tr("sim3dRpgTreasuryOpen", "Ver a prefeitura")} hint={tr("sim3dTreasuryHint", "Caixa: dinheiro em conta do mandato (receitas menos despesas). PIB é o tamanho da economia da cidade e não é caixa da prefeitura.")}>
        <AnimatedResourceCounter value={hud?.treasury_cents ?? null} format={(n) => brlShort(n)} />
      </Cell>
      {SEP}
      <Cell icon="pessoas" label={tr("sim3dPopularity", "Popularidade")} data="hud-pop" hint={tr("sim3dPopularityHint", "Popularidade: aprovação simulada da gestão (0 a 100). Fictícia, não é pesquisa real.")}>
        <span className="flex w-[88px] items-center gap-1.5 pt-1">
          <span className="grid h-[14px] w-[14px] shrink-0 place-items-center rounded-full text-[10px] leading-none" style={{ background: popBar == null ? "#556" : popBar >= 0.5 ? "#70D94B" : popBar >= 0.35 ? "#F0A93B" : "#E75C4C", color: "#08131F" }} aria-hidden>
            {popBar == null ? "·" : popBar >= 0.5 ? "☺" : popBar >= 0.35 ? "–" : "☹"}
          </span>
          <AttributeBar value={popBar == null ? null : popBar * 100} color={popBar != null && popBar < 0.35 ? "red" : "green"} compact height={6} />
        </span>
      </Cell>
      {SEP}
      <Cell icon="escudo" label={tr("sim3dTrust", "Confiança")} data="hud-trust" hint={tr("sim3dTrustHint", "Confiança: quanto a população simulada acredita nas promessas e nas contas (0 a 100).")}>
        <span className="block w-[80px] pt-1.5">
          <AttributeBar value={trustBar == null ? null : trustBar * 100} color="blue" compact height={6} />
        </span>
      </Cell>
      {SEP}
      <Cell icon="louros" label={tr("sim3dRank", "Ranking")} onClick={onRanking} data="hud-rank" aria={tr("sim3dRankOpen", "Abrir o ranking")}>
        {pos ? `#${pos.toLocaleString("pt-BR")}` : "—"}
      </Cell>
      {SEP}
      <Cell icon="moedas" label={tr("sim3dRpgWealth", "Patrimônio Pessoal")} onClick={onWealth} data="hud-wealth" aria={tr("sim3dWealthOpen", "Abrir a residência e o patrimônio")} hint={tr("sim3dWealthHint", "Patrimônio virtual legítimo: fictício, sem conversão para dinheiro real e fora da nota de governo")}>
        <AnimatedResourceCounter value={hud?.wealth_cents ?? null} format={(n) => brlShort(n)} />
      </Cell>
      {extra && <div className="ml-auto flex shrink-0 items-center gap-2 px-3">{extra}</div>}
    </header>
  )
}

// ── menu lateral ─────────────────────────────────────────────────────────────

export function GameNavigation({
  places,
  selected,
  nameOf,
  alertsOf,
  onGo,
  tr,
}: {
  places: BuildingId[]
  selected: BuildingId | null
  nameOf: (id: BuildingId) => string
  alertsOf: (id: BuildingId) => number
  onGo: (id: BuildingId | null) => void
  tr: Tr
}) {
  // setas, Home e End andam pelo menu
  const onKey = (e: ReactKeyboardEvent<HTMLUListElement>) => {
    const items = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-rpg-place]")]
    const i = items.indexOf(document.activeElement as HTMLButtonElement)
    const to = e.key === "ArrowDown" ? i + 1 : e.key === "ArrowUp" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : null
    if (to == null || !items.length) return
    e.preventDefault()
    items[(to + items.length) % items.length].focus()
  }
  const row = (key: string, icon: IconName, label: string, on: boolean, n: number, onClick: () => void) => (
    <li key={key}>
      <button
        type="button"
        onClick={onClick}
        aria-pressed={on}
        data-rpg-place={key}
        title={label}
        className="group relative flex min-h-[38px] w-full items-center gap-3 py-1 pl-4 pr-3 text-left text-[16px] font-medium leading-[1.15] text-[#F5EFDF] outline-none transition-colors hover:bg-white/[0.06] focus-visible:bg-white/[0.08] focus-visible:shadow-[inset_0_0_0_2px_#FFD77A] [@media(max-height:820px)]:min-h-[32px] [@media(max-height:820px)]:text-[14px]"
        style={
          on
            ? {
                background: "linear-gradient(90deg,rgba(217,170,72,.38),rgba(217,170,72,.12) 85%,transparent)",
                boxShadow: "inset 0 1px 0 rgba(255,215,122,.65), inset 0 -1px 0 rgba(255,215,122,.65), inset 3px 0 0 #FFD77A",
              }
            : undefined
        }
      >
        <GameIcon name={icon} size={22} />
        <span className={`${label.length > 30 ? "line-clamp-3 text-[14px]" : "line-clamp-2"} min-w-0 flex-1 break-words`} data-rpg-label>
          {label}
        </span>
        {n > 0 && (
          <span className="grid h-[20px] min-w-[20px] shrink-0 place-items-center rounded-full px-1 text-[11px] font-bold text-white" style={{ background: "#C8402F", boxShadow: "0 0 0 1.5px #FFD77A" }} aria-label={`${n} ${tr("sim3dAlerts", "Alertas")}`}>
            {n}
          </span>
        )}
        {on && <span aria-hidden className="absolute -right-[9px] top-1/2 h-0 w-0 -translate-y-1/2" style={{ borderTop: "10px solid transparent", borderBottom: "10px solid transparent", borderLeft: "9px solid #D9AA48" }} />}
      </button>
    </li>
  )
  return (
    <nav aria-label={tr("sim3dPlaces", "Locais")} className="pointer-events-none absolute bottom-[78px] left-3 top-[206px] z-20 hidden w-[208px] flex-col justify-end md:flex" data-rpg-nav>
      <div className={`${s.frame} pointer-events-auto min-h-0 overflow-y-auto py-2 [scrollbar-width:thin]`} data-tone="plain">
        <ul className="divide-y divide-white/[0.06]" onKeyDown={onKey}>
          {places.map((id) =>
            row(id, id as IconName, nameOf(id), selected === id, alertsOf(id), () => {
              onGo(id)
            }),
          )}
          {row("panorama", "panorama", tr("sim3dRpgPanorama", "Modo Panorama"), selected == null, 0, () => {
            feedback("select")
            onGo(null)
          })}
        </ul>
      </div>
    </nav>
  )
}

/** Celular: o menu vira uma faixa rolável embaixo. */
export function GameNavigationMobile({
  places,
  selected,
  nameOf,
  alertsOf,
  onGo,
  tr,
}: {
  places: BuildingId[]
  selected: BuildingId | null
  nameOf: (id: BuildingId) => string
  alertsOf: (id: BuildingId) => number
  onGo: (id: BuildingId | null) => void
  tr: Tr
}) {
  return (
    <nav aria-label={tr("sim3dPlaces", "Locais")} className="pointer-events-auto absolute inset-x-2 bottom-[72px] z-20 md:hidden" data-rpg-nav-mobile>
      <ul className={`${s.frame} flex gap-1 overflow-x-auto p-1.5 [scrollbar-width:none]`} data-tone="plain">
        {places.map((id) => {
          const on = selected === id
          const n = alertsOf(id)
          return (
            <li key={id} className="shrink-0">
              <button
                type="button"
                onClick={() => onGo(id)}
                aria-pressed={on}
                aria-label={nameOf(id)}
                className="relative grid h-[52px] w-[60px] place-items-center rounded-md text-[10px] leading-tight text-[#F5EFDF]"
                style={on ? { background: "linear-gradient(180deg,rgba(217,170,72,.45),rgba(217,170,72,.12))", boxShadow: "inset 0 0 0 1px #FFD77A" } : undefined}
              >
                <GameIcon name={id as IconName} size={22} />
                <span className="w-full truncate px-0.5">{nameOf(id)}</span>
                {n > 0 && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-[#E75C4C] ring-1 ring-[#FFD77A]" />}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

// ── cartão de objetivos (retrato + "Ver objetivos") ──────────────────────────

export function ObjectivesCard({
  player,
  count,
  onGo,
  onClose,
  tr,
}: {
  player: CityHud["player"]
  count: number
  onGo: () => void
  onClose: () => void
  tr: Tr
}) {
  const avatar = player?.avatar_url && /^(https?:\/\/|\/)/.test(player.avatar_url) ? player.avatar_url : null
  return (
    <div className="pointer-events-auto absolute left-3 top-[90px] z-20 hidden items-center md:flex" data-rpg-objectives>
      <div className="relative z-10 grid h-[104px] w-[96px] shrink-0 place-items-center" style={{ clipPath: "polygon(50% 0,100% 22%,100% 78%,50% 100%,0 78%,0 22%)", background: "linear-gradient(135deg,#7a5518,#ffe39a 30%,#b07c25 70%,#6e4a12)" }}>
        <div className="grid h-[98px] w-[90px] place-items-center overflow-hidden" style={{ clipPath: "polygon(50% 0,100% 22%,100% 78%,50% 100%,0 78%,0 22%)", background: "radial-gradient(circle at 50% 35%,#2b4664,#0b1828)" }}>
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="" className="h-full w-full object-cover" />
          ) : (
            <GameIcon name="usuario" size={58} />
          )}
        </div>
      </div>
      <div className={`${s.frame} -ml-4 max-w-[270px] py-2.5 pl-7 pr-9`} data-tone="plain">
        <button type="button" onClick={onClose} className="absolute right-2 top-2 text-[#FFD77A]/70 hover:text-[#FFD77A]" aria-label={tr("sim3dRpgClose", "Fechar")}>
          <GameIcon name="fechar" size={12} tone="current" />
        </button>
        <p className={`${s.serif} flex items-center gap-2 text-[20px] font-bold leading-tight`}>
          <GameIcon name={count > 0 ? "alerta" : "check"} size={20} />
          {count > 0 ? tr("sim3dRpgFirstChallenges", "Primeiros desafios") : tr("sim3dRpgAllGood", "Cidade em ordem")}
        </p>
        <p className="mt-0.5 text-[14px] text-[#E9E1CC]">
          {count > 0 ? tr("sim3dRpgNeedsYou", "A cidade precisa da sua atenção.") : tr("sim3dRpgNoAlerts", "Nenhum alerta agora. Explore os setores.")}
        </p>
        {count > 0 && (
          <GameButton size="sm" className="mt-2" onClick={onGo} sound="select" data-sim3d="rpg-objectives-go">
            {tr("sim3dRpgSeeObjectives", "Ver objetivos")} ›
          </GameButton>
        )}
      </div>
    </div>
  )
}
