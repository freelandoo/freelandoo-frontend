"use client"

// Carreira no Simulador (B11, contrato A10). Tudo cosmético e rotulado SIMULAÇÃO:
//  - CareerChip: cargo, nível e barra de XP no HUD (abre o painel).
//  - CareerPanel: perfil (nível, títulos, cargo ganho, elegibilidade, privacidade),
//    marcos da temporada com teto, conquistas, histórico de mandatos, cargos e regras.
//  - Compartilhar: o card só nasce no clique do jogador e nada vai para a rede
//    sozinho; a tela mostra o link para a pessoa copiar se quiser.
//  - CareerCard: o card (página pública e prévia).
//  - CareerDayBlock: o "+XP" do dia seguinte (`last_tick.career`).

import { useEffect, useRef, useState } from "react"
import { Award, Check, Copy, Eye, EyeOff, Landmark, Loader2, Medal, Share2, Star, Trophy, X } from "lucide-react"
import { cardPageHref, getCareer, setCareerVisibility, shareCareer, type ApiError, type FixtureKey } from "../api"
import type { CareerAchievement, CareerMandate, CareerView, CityHud, LastTick, OfficeHolder, ShareCard, ShareKind } from "../types"
import { Fact, Section, brl } from "./BuildingPanel"
import { CareerCard, levelBar, roleLabel } from "./CareerCard"

export { CareerCard, levelBar, roleLabel }

type Tr = (key: string, fallback: string) => string
const PANEL = "fl-sharp border-2 border-[#0B0B0D] bg-[#111A26]/95 text-[#F5F1E8] shadow-[4px_4px_0_0_#0B0B0D]"
const GOLD = "#F2B705"

const nf = (v: number) => v.toLocaleString("pt-BR")

function XpBar({ progress, label }: { progress: number; label: string }) {
  return (
    <div className="fl-sharp h-1.5 w-full border border-[#0B0B0D] bg-white/10" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
      <div className="h-full" style={{ width: `${Math.round(progress * 100)}%`, background: GOLD }} />
    </div>
  )
}

// ── HUD ──────────────────────────────────────────────────────────────────────

export function CareerChip({ hud, onOpen, tr }: { hud: CityHud | null; onOpen: () => void; tr: Tr }) {
  const xp = hud?.xp ?? 0
  const level = hud?.level ?? 1
  const bar = levelBar(xp, level)
  return (
    <button
      type="button"
      onClick={onOpen}
      data-sim3d="hud-career"
      aria-label={tr("sim3dCareerOpen", "Abrir a carreira")}
      className={`${PANEL} pointer-events-auto w-[150px] px-3 py-2 text-left outline-none hover:bg-[#1a2636] focus-visible:ring-2 focus-visible:ring-[#F2B705]`}
    >
      <p className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.14em]" style={{ color: GOLD }}>
        <Medal className="h-3 w-3" /> {roleLabel(tr, hud?.role)}
      </p>
      <p className="text-sm font-black leading-tight">
        {tr("sim3dLevelN", "Nível {n}").replace("{n}", String(level))}
        <span className="ml-1 text-[10px] font-bold opacity-70">{nf(xp)} XP</span>
      </p>
      <div className="mt-1">
        <XpBar progress={bar.progress} label={tr("sim3dXpToNext", "XP até o próximo nível")} />
      </div>
    </button>
  )
}

// ── Dia seguinte ─────────────────────────────────────────────────────────────

export function CareerDayBlock({ career, tr }: { career: NonNullable<LastTick["career"]>; tr: Tr }) {
  if (!career.xp_gained) return null
  return (
    <div className="fl-sharp border-2 border-[#0B0B0D] bg-white/5 px-2 py-1.5" data-sim3d="day-xp">
      <p className="flex items-center gap-1 font-black" style={{ color: GOLD }}>
        <Star className="h-3.5 w-3.5" /> +{nf(career.xp_gained)} XP
        <span className="ml-auto text-[10px] font-bold text-[#F5F1E8] opacity-80">
          {tr("sim3dLevelN", "Nível {n}").replace("{n}", String(career.level))} · {nf(career.xp)} XP
        </span>
      </p>
      <ul className="mt-1 space-y-0.5">
        {career.items.map((it, i) => (
          <li key={`${it.code}-${i}`} className="flex gap-2">
            <span className="min-w-0 flex-1 truncate">{it.label}</span>
            <span className="font-extrabold tabular-nums">+{it.xp}</span>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-[10px] opacity-70">{tr("sim3dXpCosmetic", "XP é só da carreira: não mexe em nota, caixa nem ranking.")}</p>
    </div>
  )
}

// ── Card ─────────────────────────────────────────────────────────────────────

function ShareSheet({ card, onClose, tr }: { card: ShareCard; onClose: () => void; tr: Tr }) {
  const [copied, setCopied] = useState(false)
  const url = typeof window !== "undefined" ? `${window.location.origin}${cardPageHref(card.token)}` : cardPageHref(card.token)
  return (
    <div className="space-y-2" data-sim3d="share-sheet">
      <CareerCard card={card} tr={tr} />
      <p className="text-[11px] opacity-90">{tr("sim3dShareNothingPosted", "Nada foi publicado: este link só existe porque você pediu. Copie e mande para quem quiser.")}</p>
      <div className="flex gap-1">
        <input readOnly value={url} className="fl-sharp min-w-0 flex-1 border border-[#0B0B0D] bg-white/10 px-2 py-1 text-[11px]" aria-label={tr("sim3dShareLink", "Link do card")} onFocus={(e) => e.currentTarget.select()} />
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(url).then(() => setCopied(true), () => {})
          }}
          className="fl-sharp flex items-center gap-1 border-2 border-[#0B0B0D] px-2 py-1 text-[11px] font-extrabold text-[#0B0B0D]"
          style={{ background: GOLD }}
          data-sim3d="share-copy"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? tr("sim3dCopied", "Copiado") : tr("sim3dCopy", "Copiar")}
        </button>
      </div>
      <button type="button" onClick={onClose} className="fl-sharp border border-[#0B0B0D] px-2 py-1 text-[11px] font-bold hover:bg-white/10">
        {tr("sim3dShareBack", "Voltar à carreira")}
      </button>
    </div>
  )
}

function ShareBtn({ onClick, busy, label }: { onClick: () => void; busy: boolean; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-label={label}
      title={label}
      className="fl-sharp flex shrink-0 items-center gap-1 border border-[#0B0B0D] px-1.5 py-0.5 text-[10px] font-extrabold hover:bg-white/10 disabled:opacity-50"
      data-sim3d="share-btn"
    >
      {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Share2 className="h-3 w-3" />}
      {label}
    </button>
  )
}

// ── Painel ───────────────────────────────────────────────────────────────────

type Tab = "perfil" | "conquistas" | "mandatos" | "cargos"

export function CareerPanel({ fixture, onClose, tr }: { fixture: FixtureKey | null; onClose: () => void; tr: Tr }) {
  const [view, setView] = useState<CareerView | null>(null)
  const [err, setErr] = useState<ApiError | null>(null)
  const [tab, setTab] = useState<Tab>("perfil")
  const [card, setCard] = useState<ShareCard | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [shareErr, setShareErr] = useState<string | null>(null)
  const closeRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => closeRef.current?.focus(), [])
  useEffect(() => {
    let cancelled = false
    getCareer(fixture)
      .then((v) => !cancelled && setView(v))
      .catch((e: ApiError) => !cancelled && setErr(e))
    return () => {
      cancelled = true
    }
  }, [fixture])

  const share = (key: string, body: { kind: ShareKind; season?: string; code?: string }) => {
    setBusy(key)
    setShareErr(null)
    shareCareer(body, fixture)
      .then(setCard)
      .catch((e: ApiError) =>
        setShareErr(
          e.code === "mandato_em_andamento"
            ? tr("sim3dShareRunning", "O card da temporada sai quando o mandato termina.")
            : tr("sim3dShareError", "Não deu para criar o card agora. Tente de novo em instantes."),
        ),
      )
      .finally(() => setBusy(null))
  }

  const toggleVisibility = () => {
    if (!view) return
    const next = view.profile.visibility === "publico" ? "privado" : "publico"
    setBusy("vis")
    setCareerVisibility(next, fixture)
      .then((v) => setView({ ...view, profile: { ...view.profile, visibility: v } }))
      .catch(() => {})
      .finally(() => setBusy(null))
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: "perfil", label: tr("sim3dCareerTabProfile", "Carreira") },
    { key: "conquistas", label: tr("sim3dCareerTabAch", "Conquistas") },
    { key: "mandatos", label: tr("sim3dCareerTabMandates", "Mandatos") },
    { key: "cargos", label: tr("sim3dCareerTabOffices", "Cargos e regras") },
  ]

  return (
    <div className="absolute inset-0 z-30 flex items-stretch justify-center bg-[#0B0B0D]/45 p-2 pb-20 md:items-center md:p-6" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section role="dialog" aria-modal="true" aria-labelledby="sim3d-career-title" className={`${PANEL} flex max-h-full w-full max-w-2xl flex-col overflow-hidden`} data-sim3d="career">
        <header className="flex items-center gap-2 border-b-2 border-[#0B0B0D] px-3 py-2">
          <Medal className="h-4 w-4" style={{ color: GOLD }} />
          <h2 id="sim3d-career-title" className="text-sm font-black uppercase tracking-[0.14em]">
            {tr("sim3dCareerTitle", "Carreira no Simulador")}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={tr("sim3dClose", "Fechar")}
            className="fl-sharp ml-auto border border-[#0B0B0D] p-1 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#F2B705]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {view && (
          <p className="border-b-2 border-[#0B0B0D] px-3 py-1 text-[10px] font-bold text-[#F5B7B1]" data-sim3d="selo">
            {view.selo} · {view.disclaimer}
          </p>
        )}

        {!card && view && (
          <div className="flex gap-1 border-b-2 border-[#0B0B0D] px-3 py-1.5" role="tablist" aria-label={tr("sim3dCareerTitle", "Carreira no Simulador")}>
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                data-sim3d={`career-tab-${t.key}`}
                className={`fl-sharp min-w-0 flex-1 truncate border-2 border-[#0B0B0D] px-1.5 py-1 text-[11px] font-extrabold ${tab === t.key ? "text-[#0B0B0D]" : "hover:bg-white/10"}`}
                style={tab === t.key ? { background: GOLD } : undefined}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-2 text-xs">
          {!view && !err && (
            <p className="flex items-center gap-2 opacity-80">
              <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: GOLD }} /> {tr("sim3dCareerLoading", "Lendo a carreira…")}
            </p>
          )}
          {err && (
            <p>
              {err.status === 401
                ? tr("sim3dCareerLogin", "Entre na sua conta para ver a carreira.")
                : tr("sim3dCareerError", "Não deu para ler a carreira agora. Tente de novo em instantes.")}
            </p>
          )}
          {shareErr && (
            <p className="fl-sharp border border-[#E74C3C] px-2 py-1 font-bold" role="alert">
              {shareErr}
            </p>
          )}
          {card && <ShareSheet card={card} onClose={() => setCard(null)} tr={tr} />}
          {view && !card && tab === "perfil" && <ProfileTab view={view} busy={busy} onShare={share} onToggle={toggleVisibility} tr={tr} />}
          {view && !card && tab === "conquistas" && <AchievementsTab items={view.achievements} busy={busy} onShare={share} tr={tr} />}
          {view && !card && tab === "mandatos" && <MandatesTab items={view.mandates} busy={busy} onShare={share} tr={tr} />}
          {view && !card && tab === "cargos" && <OfficesTab view={view} tr={tr} />}
        </div>
      </section>
    </div>
  )
}

type ShareFn = (key: string, body: { kind: ShareKind; season?: string; code?: string }) => void

function ProfileTab({ view, busy, onShare, onToggle, tr }: { view: CareerView; busy: string | null; onShare: ShareFn; onToggle: () => void; tr: Tr }) {
  const p = view.profile
  const pub = p.visibility === "publico"
  return (
    <>
      {!view.career_available && (
        <p className="fl-sharp border border-[#0B0B0D] bg-white/5 px-2 py-1 font-bold" data-sim3d="career-unavailable">
          {tr("sim3dCareerLater", "Nesta temporada o XP não conta: a carreira começa nas temporadas do modelo novo (a partir de janeiro).")}
        </p>
      )}
      <div className="flex items-start gap-3">
        <div className="fl-sharp grid h-14 w-14 shrink-0 place-items-center border-2 border-[#0B0B0D] text-xl font-black text-[#0B0B0D]" style={{ background: GOLD }}>
          {p.level}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.14em]" style={{ color: GOLD }}>
            {p.role_label}
          </p>
          <p className="text-base font-black leading-tight" data-sim3d="career-level">
            {tr("sim3dLevelN", "Nível {n}").replace("{n}", String(p.level))} · {nf(p.xp)} XP
          </p>
          <div className="mt-1">
            <XpBar progress={p.progress} label={tr("sim3dXpToNext", "XP até o próximo nível")} />
          </div>
          <p className="mt-0.5 text-[10px] opacity-75">
            {p.next_level_xp != null
              ? tr("sim3dXpNext", "Faltam {n} XP para o nível {l}").replace("{n}", nf(p.next_level_xp - p.xp)).replace("{l}", String(p.level + 1))
              : tr("sim3dXpMax", "Nível máximo")}
          </p>
        </div>
        <ShareBtn onClick={() => onShare("carreira", { kind: "carreira" })} busy={busy === "carreira"} label={tr("sim3dShare", "Compartilhar")} />
      </div>

      {(p.granted_role || p.next_role) && (
        <p className="fl-sharp border-2 border-[#0B0B0D] px-2 py-1.5 font-black text-[#0B0B0D]" style={{ background: GOLD }} data-sim3d="career-promo">
          <Trophy className="mr-1 inline h-3.5 w-3.5" />
          {p.granted_role
            ? tr("sim3dCareerGranted", "Você ganhou o cargo de {r} nesta temporada ({s}). O jogo de {r} chega em breve; por ora o mandato segue municipal.")
                .replaceAll("{r}", roleLabel(tr, p.granted_role.role))
                .replace("{s}", p.granted_role.season)
            : tr("sim3dCareerNextRole", "Promoção garantida: {r} na temporada {s}.").replace("{r}", roleLabel(tr, p.next_role!.role)).replace("{s}", p.next_role!.season)}
        </p>
      )}

      <div className="grid grid-cols-3 gap-1.5">
        <Fact label={tr("sim3dCareerMandates", "Mandatos concluídos")} value={String(p.mandates_done)} />
        <Fact label={tr("sim3dCareerAchCount", "Conquistas")} value={`${view.achievements.filter((a) => a.earned).length}/${view.achievements.length}`} />
        <Fact
          label={tr("sim3dCareerEligible", "Promoção")}
          value={view.eligibility.eligible ? tr("sim3dEligibleYes", "Elegível") : tr("sim3dEligibleNo", "Inelegível")}
        />
      </div>
      {!view.eligibility.eligible && (
        <p className="opacity-90" data-sim3d="career-ineligible">
          {tr("sim3dIneligibleWhy", "Responsabilizado pela fiscalização: não sobe de cargo até a temporada {s}. A carreira e o XP continuam.").replace(
            "{s}",
            view.eligibility.until_season ?? view.eligibility.season,
          )}
        </p>
      )}

      {p.titles.length > 0 && (
        <Section title={tr("sim3dCareerTitles", "Títulos")}>
          <ul className="space-y-0.5">
            {p.titles.map((t) => (
              <li key={t.key} className="flex items-center gap-1 font-bold">
                <Trophy className="h-3 w-3" style={{ color: GOLD }} /> {t.label} · {t.season}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {view.season && (
        <Section title={tr("sim3dCareerMilestones", "Marcos da temporada {s}").replace("{s}", view.season.id)}>
          <ul className="space-y-1" data-sim3d="career-milestones">
            {view.season.milestones.map((m) => (
              <li key={m.code} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate">{m.label}</span>
                <span className="text-[10px] opacity-75">+{m.xp} XP</span>
                <span className={`w-12 text-right font-extrabold tabular-nums ${m.used >= m.cap ? "" : "opacity-80"}`} style={m.used >= m.cap ? { color: GOLD } : undefined}>
                  {m.used}/{m.cap}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[10px] opacity-70">{tr("sim3dCareerCap", "O XP só vem de marcos validados no tique da meia-noite, com teto por temporada. Login, cliques e compras não contam.")}</p>
        </Section>
      )}

      {view.recent.length > 0 && (
        <Section title={tr("sim3dCareerRecent", "XP recente")}>
          <ul className="space-y-0.5">
            {view.recent.slice(0, 8).map((r) => (
              <li key={r.id} className="flex gap-2">
                <span className="w-14 shrink-0 opacity-70">{r.season_id}</span>
                <span className="min-w-0 flex-1 truncate">{r.label}</span>
                <span className="font-extrabold tabular-nums" style={{ color: GOLD }}>
                  +{r.xp}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title={tr("sim3dCareerPrivacy", "Privacidade")}>
        <div className="flex items-center gap-2">
          {pub ? <Eye className="h-4 w-4 shrink-0" /> : <EyeOff className="h-4 w-4 shrink-0" />}
          <p className="min-w-0 flex-1">
            {pub
              ? tr("sim3dCareerPublic", "Pública: aparece no seu perfil, nos cards e no nome dos cargos.")
              : tr("sim3dCareerPrivate", "Privada: some do perfil, dos cards e do nome dos cargos. Só você vê.")}
          </p>
          <button
            type="button"
            onClick={onToggle}
            disabled={busy === "vis"}
            aria-pressed={!pub}
            data-sim3d="career-visibility"
            className="fl-sharp shrink-0 border-2 border-[#0B0B0D] bg-[#F5F1E8] px-2 py-1 text-[11px] font-extrabold text-[#0B0B0D] disabled:opacity-50"
          >
            {pub ? tr("sim3dCareerMakePrivate", "Deixar privada") : tr("sim3dCareerMakePublic", "Deixar pública")}
          </button>
        </div>
      </Section>
    </>
  )
}

function AchievementsTab({ items, busy, onShare, tr }: { items: CareerAchievement[]; busy: string | null; onShare: ShareFn; tr: Tr }) {
  const groups: { key: CareerAchievement["scope"]; title: string }[] = [
    { key: "conta", title: tr("sim3dAchAccount", "Da conta (uma vez na vida)") },
    { key: "temporada", title: tr("sim3dAchSeason", "Da temporada (saem no fecho)") },
  ]
  return (
    <>
      {groups.map((g) => (
        <Section key={g.key} title={g.title}>
          <ul className="space-y-1.5">
            {items
              .filter((a) => a.scope === g.key)
              .map((a) => {
                const Icon = a.kind === "trofeu" ? Trophy : Award
                return (
                  <li
                    key={a.code}
                    data-sim3d={`ach-${a.code}`}
                    data-earned={a.earned ? "1" : "0"}
                    className={`fl-sharp flex items-start gap-2 border border-[#0B0B0D] px-2 py-1.5 ${a.earned ? "bg-white/10" : "opacity-55"}`}
                  >
                    <Icon className="mt-0.5 h-4 w-4 shrink-0" style={{ color: a.earned ? GOLD : undefined }} />
                    <div className="min-w-0 flex-1">
                      <p className="font-black">
                        {a.label}
                        {a.times > 1 && <span className="ml-1 text-[10px]">×{a.times}</span>}
                        <span className="ml-1 text-[10px] font-bold opacity-75">+{a.xp} XP</span>
                      </p>
                      <p className="opacity-85">{a.description}</p>
                      {a.last && <p className="text-[10px] opacity-70">{tr("sim3dAchWhen", "Obtida na temporada {s}").replace("{s}", a.last.season_id)}</p>}
                    </div>
                    {a.earned && <ShareBtn onClick={() => onShare(`ach-${a.code}`, { kind: "conquista", code: a.code })} busy={busy === `ach-${a.code}`} label={tr("sim3dShare", "Compartilhar")} />}
                  </li>
                )
              })}
          </ul>
        </Section>
      ))}
    </>
  )
}

function MandatesTab({ items, busy, onShare, tr }: { items: CareerMandate[]; busy: string | null; onShare: ShareFn; tr: Tr }) {
  if (!items.length) return <p className="opacity-85">{tr("sim3dMandatesNone", "Nenhum mandato ainda. Entre na temporada pelo modo lista.")}</p>
  return (
    <ul className="space-y-2" data-sim3d="career-mandates">
      {items.map((m) => (
        <li key={m.session_id} className="fl-sharp space-y-1.5 border-2 border-[#0B0B0D] bg-white/5 p-2" data-sim3d={`mandate-${m.season_id}`}>
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.14em]" style={{ color: GOLD }}>
                {m.role_label} · {m.season_id} · {m.model_version}
              </p>
              <p className="font-black">
                {m.municipio.nome}/{m.municipio.uf}
              </p>
              <p className="text-[10px] opacity-75">
                {m.final
                  ? tr("sim3dMandateDone", "Concluído ({n} meses simulados)").replace("{n}", String(m.period.months))
                  : tr("sim3dMandateRunning", "Em andamento: mês {a} de {b}").replace("{a}", String(m.month)).replace("{b}", String(m.period.months))}
              </p>
            </div>
            {m.final && <ShareBtn onClick={() => onShare(`season-${m.season_id}`, { kind: "temporada", season: m.season_id })} busy={busy === `season-${m.season_id}`} label={tr("sim3dShare", "Compartilhar")} />}
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            <Fact label={tr("sim3dMandatePop", "População (oficial)")} value={m.initial.populacao != null ? nf(m.initial.populacao) : "—"} />
            <Fact label={tr("sim3dMandateRev", "Receita anual (oficial)")} value={m.initial.receita_anual != null ? brl(m.initial.receita_anual * 100) : "—"} />
            <Fact label={tr("sim3dMandateScore", "Nota (simulada)")} value={m.result.score != null ? m.result.score.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "—"} />
            <Fact
              label={tr("sim3dMandatePos", "Posição nacional")}
              value={m.result.position != null && m.result.total != null ? `${nf(m.result.position)}º / ${nf(m.result.total)}` : "—"}
            />
          </div>
          {m.decisions.length > 0 && (
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wider opacity-75">{tr("sim3dMandateDecisions", "Decisões principais")}</p>
              <ul className="space-y-0.5">
                {m.decisions.map((d) => (
                  <li key={d.id} className="truncate">
                    {d.code}
                    {d.sector ? ` · ${d.sector}` : ""} · {d.status}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {m.sources.length > 0 && (
            <p className="text-[10px] opacity-75">
              {tr("sim3dMandateSources", "Dados iniciais oficiais de")}: {m.sources.join(", ")}
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}

function HolderRow({ h, tr }: { h: OfficeHolder; tr: Tr }) {
  return (
    <li className="fl-sharp flex items-start gap-2 border border-[#0B0B0D] bg-white/5 px-2 py-1.5">
      <Landmark className="mt-0.5 h-4 w-4 shrink-0" style={{ color: GOLD }} />
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.14em]" style={{ color: GOLD }}>
          {h.label}
        </p>
        {h.npc ? (
          <>
            <p className="font-black">{h.name}</p>
            <p className="text-[10px] opacity-75">{h.note}</p>
          </>
        ) : (
          <p className="font-black">
            {"private" in h.player ? tr("sim3dOfficePrivate", "Jogador(a) com carreira privada") : `@${h.player.username}`}
            {h.position != null && <span className="ml-1 text-[10px] font-bold opacity-75">{tr("sim3dOfficeFrom", "1º da temporada {s}").replace("{s}", h.from_season)}</span>}
          </p>
        )}
      </div>
    </li>
  )
}

function OfficesTab({ view, tr }: { view: CareerView; tr: Tr }) {
  const o = view.offices
  const r = view.rules
  return (
    <>
      {o && (
        <Section title={tr("sim3dOfficesTitle", "Cargos da temporada {s}").replace("{s}", o.season)}>
          <ul className="space-y-1.5" data-sim3d="career-offices">
            <HolderRow h={o.governador} tr={tr} />
            <HolderRow h={o.presidente} tr={tr} />
          </ul>
        </Section>
      )}
      <Section title={tr("sim3dPromoRule", "Promoção")}>
        <p>{r.promotion.rule}</p>
        <p className="mt-1 opacity-85">{r.promotion.ineligible}</p>
        <p className="mt-1 opacity-85">{r.promotion.none}</p>
        <p className="mt-1 text-[10px] opacity-75">
          {tr("sim3dPromoTiebreak", "Desempate")}: {r.promotion.tiebreak.join(" → ")}
        </p>
      </Section>
      <Section title={tr("sim3dXpRules", "De onde vem o XP")}>
        <ul className="space-y-0.5">
          {r.xp.map((x) => (
            <li key={x.code} className="flex gap-2">
              <span className="min-w-0 flex-1 truncate">{x.label}</span>
              <span className="tabular-nums opacity-80">
                +{x.xp} × {x.cap_per_season}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-1 opacity-85">{r.level.formula}</p>
        <p className="mt-1 opacity-85">
          {tr("sim3dXpNotCounted", "Não conta")}: {r.not_counted.join(", ")}.
        </p>
        <p className="mt-1 font-bold">{r.cosmetic}</p>
      </Section>
    </>
  )
}
