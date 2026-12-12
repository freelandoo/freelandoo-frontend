"use client"

// Corpo do painel de qualquer setor de gestão (B7, contrato A6): qualidade,
// conservação do prédio, indicadores com régua, contexto sem régua (cinza),
// orçamento do envelope, bairros (habitação) e as ações com prévia e proposta.

import { useMemo } from "react"
import type { FixtureKey } from "../api"
import type { Proposal, SectorView } from "../types"
import { ActionsPreview, DOT, Fact, Section, brl, num } from "./BuildingPanel"

type Tr = (key: string, fallback: string) => string
const GOLD = "#F2B705"

function Bar({ value, marks, color }: { value: number; marks?: number[]; color: string }) {
  return (
    <div className="fl-sharp relative h-2.5 border border-[#0B0B0D] bg-white/10">
      <div className="h-full" style={{ width: `${Math.max(0, Math.min(100, value * 100))}%`, background: color }} />
      {marks?.map((m) => <div key={m} className="absolute inset-y-0 w-0.5 bg-[#F5F1E8]/70" style={{ left: `${m * 100}%` }} aria-hidden />)}
    </div>
  )
}

export function SectorBody({ view, fixture, onDraft, tr }: { view: SectorView; fixture: FixtureKey | null; onDraft: (p: Proposal) => void; tr: Tr }) {
  const labelOf = useMemo(() => new Map(view.metrics.map((m) => [m.key, m.label])), [view.metrics])
  const q = view.quality
  const cons = view.conservation
  const nb = view.neighborhoods
  return (
    <>
      {(q != null || cons) && (
        <div className="grid grid-cols-2 gap-2" data-sim3d="sector-quality">
          {q != null && (
            <div>
              <p className="mb-0.5 flex justify-between text-[10px] font-bold">
                <span>{tr("sim3dQuality", "Qualidade")}</span>
                <span className="tabular-nums">{Math.round(q * 100)}%</span>
              </p>
              <Bar value={q} marks={[0.2, 0.4, 0.6, 0.8]} color={q >= 0.6 ? DOT.green : q >= 0.4 ? DOT.yellow : DOT.red} />
            </div>
          )}
          {cons && (
            <div title={tr("sim3dConservationHint", "Estimado: cai um pouco por mês sem manutenção")}>
              <p className="mb-0.5 flex justify-between text-[10px] font-bold">
                <span>{tr("sim3dConservation", "Conservação")}</span>
                <span className="tabular-nums">{Math.round(cons.value)}</span>
              </p>
              <Bar value={cons.value / 100} marks={[cons.critical / 100, cons.low / 100]} color={cons.value <= cons.critical ? DOT.red : cons.value <= cons.low ? DOT.yellow : DOT.green} />
            </div>
          )}
        </div>
      )}

      {view.metrics.length > 0 && (
        <Section title={tr("sim3dIndicators", "Indicadores")}>
          <ul className="space-y-1">
            {view.metrics.map((m) => (
              <li key={m.key} className="flex items-center gap-2">
                <span className="fl-sharp h-2.5 w-2.5 shrink-0 border border-[#0B0B0D]" style={{ background: DOT[m.color] }} aria-hidden />
                <span className="min-w-0 flex-1 truncate" title={[m.source, m.period].filter(Boolean).join(" · ")}>
                  {m.label}
                  {m.origin === "simulado" && <span className="ml-1 text-[9px] opacity-50">({tr("sim3dSimulated", "simulado")})</span>}
                </span>
                <span className="font-black tabular-nums">
                  {num(m.value)} <span className="font-bold opacity-60">{m.unit}</span>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {(view.info?.length ?? 0) > 0 && (
        <Section title={tr("sim3dContext", "Contexto (sem régua)")}>
          <ul className="space-y-0.5">
            {view.info!.map((i) => (
              <li key={i.key} className="flex items-center gap-2 opacity-85" title={[i.source, i.period].filter(Boolean).join(" · ")}>
                <span className="fl-sharp h-2.5 w-2.5 shrink-0 border border-[#0B0B0D]" style={{ background: DOT.gray }} aria-hidden />
                <span className="min-w-0 flex-1 truncate">{i.label}</span>
                <span className="font-bold tabular-nums">
                  {num(i.value)} <span className="opacity-60">{i.unit}</span>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {nb && nb.items.length > 0 && (
        <Section title={tr("sim3dNeighborhoods", "Bairros (fictícios, somam a cidade)")}>
          <table className="w-full text-[11px]" data-sim3d="neighborhoods">
            <thead>
              <tr className="text-left opacity-70">
                <th className="font-bold">{tr("sim3dNb", "Bairro")}</th>
                <th className="text-right font-bold">{tr("sim3dPop", "Pop.")}</th>
                <th className="text-right font-bold">{tr("sim3dQuality", "Qualidade")}</th>
                <th className="text-right font-bold">{tr("sim3dLevel", "Nível")}</th>
              </tr>
            </thead>
            <tbody>
              {nb.items.map((n) => (
                <tr key={n.id} className="border-t border-white/10">
                  <td className="py-0.5 font-bold">{n.label}</td>
                  <td className="py-0.5 text-right tabular-nums">{n.pop.toLocaleString("pt-BR")}</td>
                  <td className="py-0.5 text-right tabular-nums">{n.quality == null ? "—" : `${Math.round(n.quality * 100)}%`}</td>
                  <td className="py-0.5 text-right tabular-nums">{n.level ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-0.5 text-[10px] opacity-60">{nb.note}</p>
        </Section>
      )}

      <Section title={tr("sim3dBudgetAny", "Orçamento")}>
        <div className="grid grid-cols-3 gap-2">
          <Fact label={tr("sim3dShare", "Da receita")} value={`${num(view.budget.share_pct)}%`} />
          <Fact label={view.budget.floor_pct != null ? tr("sim3dFloor", "Piso") : tr("sim3dBaseShare", "No retrato")} value={`${num(view.budget.floor_pct ?? view.budget.base_share_pct ?? null)}%`} />
          <Fact label={tr("sim3dPerMonth", "Por mês")} value={brl(view.budget.monthly_cents)} />
        </div>
        {(view.budget.shared_with?.length ?? 0) > 0 && (
          <p className="mt-0.5 text-[10px] opacity-60">
            {tr("sim3dSharedWith", "Envelope dividido com")}: {view.budget.shared_with!.join(", ")}
          </p>
        )}
      </Section>

      <Section title={tr("sim3dActionsAny", "Ações")}>
        {view.actions_available && view.actions.length > 0 ? (
          <ActionsPreview view={view} fixture={fixture} labelOf={labelOf} onDraft={onDraft} tr={tr} />
        ) : (
          <p className="opacity-80">{tr("sim3dActionsSoonAny", "As ações dos prédios começam na temporada de janeiro. Nesta temporada, a cidade se mexe pelo orçamento, no modo lista.")}</p>
        )}
      </Section>
      <p className="text-[10px] opacity-50" style={{ color: GOLD }}>
        {tr("sim3dMonth", "Mês")} {view.month} · {view.model_version}
      </p>
    </>
  )
}
