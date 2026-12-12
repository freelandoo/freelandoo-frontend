// Carreira de mentira para o modo fixture (B11, formato do contrato A10).
// Estado em memória: privacidade e cards mudam até recarregar. Tudo fictício.
// `?xp=<n>` (dev) troca o XP total para testar níveis e a barra.

import type { CareerAchievement, CareerView, CareerVisibility, LastTick, ShareCard, ShareKind } from "../types"

const SELO = "SIMULAÇÃO"
const DISCLAIMER = "Carreira fictícia do Simulador de Governo. Cargos, XP e conquistas são do jogo e não representam cargo público real."
const BASE = 125
const MAX = 99

const MILESTONES: { code: string; label: string; xp: number; cap: number }[] = [
  { code: "posse", label: "Posse no mandato", xp: 50, cap: 1 },
  { code: "ano_de_mandato", label: "Ano de mandato completo", xp: 100, cap: 4 },
  { code: "mandato_concluido", label: "Mandato concluído", xp: 300, cap: 1 },
  { code: "lei_aprovada", label: "Lei aprovada na Câmara", xp: 40, cap: 10 },
  { code: "entrega_concluida", label: "Entrega concluída", xp: 30, cap: 10 },
  { code: "alerta_resolvido", label: "Alerta resolvido", xp: 15, cap: 12 },
  { code: "projeto_empresa", label: "Projeto de empresa na cidade", xp: 80, cap: 3 },
]

const ACH: Omit<CareerAchievement, "earned" | "times" | "last">[] = [
  { code: "primeira_lei", kind: "conquista", scope: "conta", xp: 50, label: "Primeira lei", description: "Teve a primeira proposta aprovada na Câmara." },
  { code: "investidor", kind: "conquista", scope: "conta", xp: 100, label: "Investidor", description: "Trouxe o primeiro projeto de empresa para a cidade." },
  { code: "primeiro_mandato", kind: "conquista", scope: "conta", xp: 200, label: "Primeiro mandato", description: "Concluiu o primeiro mandato completo." },
  { code: "veterano", kind: "conquista", scope: "conta", xp: 300, label: "Veterano", description: "Concluiu 3 mandatos." },
  { code: "contas_em_dia", kind: "conquista", scope: "temporada", xp: 150, label: "Contas em dia", description: "Terminou o mandato com caixa positivo e sem nenhuma penalidade (pisos, pessoal, déficit, imprevisto)." },
  { code: "mao_limpa", kind: "conquista", scope: "temporada", xp: 150, label: "Mão limpa", description: "Recusou todos os dilemas éticos do mandato (pelo menos um)." },
  { code: "gestao_exemplar", kind: "conquista", scope: "temporada", xp: 200, label: "Gestão exemplar", description: "Terminou o mandato com nota 70 ou mais." },
  { code: "entre_os_melhores", kind: "conquista", scope: "temporada", xp: 250, label: "Entre os melhores", description: "Terminou entre os 10% melhores do ranking nacional." },
  { code: "campeao_nacional", kind: "trofeu", scope: "temporada", xp: 500, label: "Campeão nacional", description: "Terminou em 1º lugar no ranking nacional da temporada." },
]

const EARNED: Record<string, { season_id: string; at: string; times: number }> = {
  primeira_lei: { season_id: "2026-12", at: "2026-12-09T03:04:00.000Z", times: 1 },
  primeiro_mandato: { season_id: "2026-12", at: "2027-01-01T03:10:00.000Z", times: 1 },
  mao_limpa: { season_id: "2026-12", at: "2027-01-01T03:10:00.000Z", times: 1 },
}

let visibility: CareerVisibility = "publico"
const cards = new Map<string, ShareCard>()

/** XP mínimo do nível L = 125 × L × (L − 1). */
export function levelOf(xp: number) {
  let level = 1
  while (level < MAX && BASE * (level + 1) * level <= xp) level++
  const start = BASE * level * (level - 1)
  const next = level >= MAX ? null : BASE * (level + 1) * level
  return { xp, level, level_start_xp: start, next_level_xp: next, progress: next == null ? 1 : (xp - start) / (next - start) }
}

function xpTotal(): number {
  const raw = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("xp") : null
  const q = raw == null || raw === "" ? NaN : Number(raw)
  return Number.isFinite(q) && q >= 0 ? Math.floor(q) : 1185
}

/** HUD e "+XP" do dia seguinte da fixture seguem a carreira em memória. */
export function hudPatch(industrial: boolean) {
  const lv = levelOf(industrial ? 0 : xpTotal())
  return { xp: lv.xp, level: lv.level }
}

export function tickCareer(industrial: boolean): LastTick["career"] {
  if (industrial) return null
  const lv = levelOf(xpTotal())
  // RPG B8 (dev): `?levelup=1` faz o tique cruzar o começo do nível atual (modal de novo nível)
  const up = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("levelup") === "1"
  const gained = up ? Math.max(145, lv.xp - lv.level_start_xp + 25) : 145
  return {
    xp_gained: gained,
    items: [
      { kind: "marco", code: "setor_subiu", xp: 60, label: "Setor subiu de nível" },
      { kind: "marco", code: "entrega_concluida", xp: 30, label: "Entrega concluída" },
      { kind: "marco", code: "alerta_resolvido", xp: 15, label: "Alerta resolvido" },
      { kind: "marco", code: "lei_aprovada", xp: gained - 105, label: "Lei aprovada na Câmara" },
    ],
    xp: lv.xp,
    level: lv.level,
  }
}

const npc = (role: "governador" | "presidente", label: string) => ({
  npc: true as const,
  role,
  label,
  name: `${label} NPC`,
  season: "2027-01",
  from_season: "2026-12",
  selo: SELO,
  note: "Cargo ocupado por personagem fictício do jogo enquanto nenhum jogador é promovido.",
})

export function career(industrial: boolean): CareerView {
  const lv = levelOf(industrial ? 0 : xpTotal())
  const used: Record<string, number> = industrial ? {} : { posse: 1, lei_aprovada: 3, entrega_concluida: 2, alerta_resolvido: 4, projeto_empresa: 1 }
  return {
    selo: SELO,
    disclaimer: DISCLAIMER,
    career_available: !industrial,
    profile: {
      ...lv,
      visibility,
      titles: [],
      role: "prefeito",
      role_label: "Prefeito(a)",
      granted_role: null,
      next_role: null,
      mandates_done: industrial ? 0 : 1,
      promotions: [],
    },
    eligibility: { season: "2027-01", eligible: true, reason: null },
    season: { id: "2027-01", milestones: MILESTONES.map((m) => ({ ...m, used: used[m.code] ?? 0 })) },
    achievements: ACH.map((a) => {
      const e = industrial ? undefined : EARNED[a.code]
      return { ...a, earned: !!e, times: e?.times ?? 0, last: e ? { season_id: e.season_id, at: e.at } : null }
    }),
    recent: industrial
      ? []
      : [
          { id: "x9", kind: "marco", code: "lei_aprovada", xp: 40, season_id: "2027-01", month: 7, label: "Lei aprovada na Câmara", meta: null, created_at: "2027-01-11T03:04:00.000Z" },
          { id: "x8", kind: "marco", code: "alerta_resolvido", xp: 15, season_id: "2027-01", month: 7, label: "Alerta resolvido", meta: null, created_at: "2027-01-11T03:04:00.000Z" },
          { id: "x7", kind: "marco", code: "entrega_concluida", xp: 30, season_id: "2027-01", month: 7, label: "Entrega concluída", meta: null, created_at: "2027-01-11T03:04:00.000Z" },
          { id: "x6", kind: "marco", code: "projeto_empresa", xp: 80, season_id: "2027-01", month: 5, label: "Projeto de empresa na cidade", meta: null, created_at: "2027-01-08T03:04:00.000Z" },
          { id: "x5", kind: "marco", code: "posse", xp: 50, season_id: "2027-01", month: 0, label: "Posse no mandato", meta: null, created_at: "2027-01-01T03:10:00.000Z" },
          { id: "x4", kind: "conquista", code: "primeiro_mandato", xp: 200, season_id: "2026-12", month: 48, label: "Primeiro mandato", meta: null, created_at: "2027-01-01T03:10:00.000Z" },
        ],
    mandates: [
      {
        session_id: industrial ? "s-ind" : "s-cur",
        season_id: industrial ? "2026-12" : "2027-01",
        role: "prefeito",
        role_label: "Prefeito(a)",
        period: industrial ? { starts_at: "2026-12-01", ends_at: "2026-12-31", months: 48 } : { starts_at: "2027-01-01", ends_at: "2027-01-31", months: 48 },
        municipio: industrial ? { cod: 3548708, nome: "Cidade Industrial (exemplo)", uf: "SP" } : { cod: 3550803, nome: "Cidade Pequena (exemplo)", uf: "SP" },
        model_version: industrial ? "2027.1" : "2027.2",
        final: false,
        month: industrial ? 23 : 7,
        initial: { populacao: industrial ? 810_729 : 12_400, receita_anual: industrial ? 6_900_000_000 : 78_000_000, origin: "oficial" },
        result: { score: null, gross: null, audit_hash: null, cash_cents: null, penalties: null, origin: "simulado", position: null, total: null, eligible: null },
        sources: ["IBGE/SIDRA", "Siconfi (FINBRA)"],
        decisions: [],
        selo: SELO,
      },
      ...(industrial
        ? []
        : [
            {
              session_id: "s-prev",
              season_id: "2026-12",
              role: "prefeito" as const,
              role_label: "Prefeito(a)",
              period: { starts_at: "2026-12-01", ends_at: "2026-12-31", months: 48 },
              municipio: { cod: 3550803, nome: "Cidade Pequena (exemplo)", uf: "SP" },
              model_version: "2027.1",
              final: true,
              month: 48,
              initial: { populacao: 12_400, receita_anual: 76_500_000, origin: "oficial" as const },
              result: { score: 64.2, gross: 66.0, audit_hash: "a1b2c3", cash_cents: 1_250_000, penalties: 1.8, origin: "simulado" as const, position: 812, total: 5021, eligible: true },
              sources: ["IBGE/SIDRA", "Siconfi (FINBRA)", "Inep (Ideb)"],
              decisions: [
                { id: "d1", code: "PL nº 1/2026-12", kind: "pl", sector: "saude", status: "executada" },
                { id: "d2", code: "PORTARIA nº 2/2026-12", kind: "ato", sector: "educacao", status: "executada" },
              ],
              selo: SELO,
            },
          ]),
    ],
    offices: { season: "2027-01", selo: SELO, disclaimer: DISCLAIMER, governador: npc("governador", "Governador(a)"), presidente: npc("presidente", "Presidente") },
    rules: {
      selo: SELO,
      xp: MILESTONES.map((m) => ({ code: m.code, label: m.label, xp: m.xp, cap_per_season: m.cap })),
      achievements: ACH.map((a) => ({ ...a })),
      level: { formula: "XP mínimo do nível L = 125 × L × (L − 1)", max: MAX },
      not_counted: ["login", "cliques", "publicação na rede social", "compras cosméticas"],
      cosmetic: "XP, nível e conquistas não mexem em nota, caixa, voto, empresas nem no ranking de governo.",
      promotion: {
        rule: "No fecho da temporada, o 1º lugar nacional ELEGÍVEL de prefeitos vira governador na temporada seguinte; o 1º de governadores vira presidente.",
        tiebreak: ["nota desc", "nota antes das penalidades desc", "audit_hash asc", "id asc"],
        ineligible: "Responsabilizado pela fiscalização (A9) na temporada (ou dentro de ineligible_seasons) não sobe; vale o próximo elegível.",
        none: "Sem elegível, ninguém sobe e o cargo segue NPC.",
      },
    },
  }
}

export function setVisibility(v: CareerVisibility): CareerVisibility {
  visibility = v
  return v
}

export function share(body: { kind: ShareKind; season?: string; code?: string }): ShareCard {
  const ref = body.kind === "temporada" ? body.season : body.kind === "conquista" ? body.code : "nivel"
  const token = `fx${body.kind.slice(0, 4)}${String(ref ?? "").replace(/[^a-z0-9]/gi, "")}`.slice(0, 24).padEnd(24, "0")
  const hit = cards.get(token)
  if (hit) return hit
  const lv = levelOf(xpTotal())
  const ach = ACH.find((a) => a.code === body.code)
  const title =
    body.kind === "temporada" ? `Mandato ${body.season} — Cidade Pequena (exemplo)/SP` : body.kind === "conquista" ? `Conquista: ${ach?.label ?? body.code}` : "Carreira no Simulador de Governo"
  const lines = body.kind === "temporada" ? ["Nota final: 64.2", "Posição nacional: 812º de 5021"] : body.kind === "conquista" ? [ach?.description ?? ""] : []
  lines.push(`Nível ${lv.level} · ${lv.xp} XP`)
  const card: ShareCard = {
    token,
    href: `/politics/simulator/career/cards/${token}`,
    selo: SELO,
    disclaimer: DISCLAIMER,
    kind: body.kind,
    title,
    lines,
    season: body.season ?? (ach ? EARNED[ach.code]?.season_id ?? null : null),
    created_at: new Date().toISOString(),
  }
  cards.set(token, card)
  return card
}
