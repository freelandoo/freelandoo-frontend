"use client"

// Corpo do painel da Câmara Municipal (B5): reserva de caixa, propostas do
// jogador (mais nova primeiro) e, ao abrir uma, a linha do tempo, o parecer
// (portões duros + nota branda) e as ações possíveis na fase.

import { useCallback, useEffect, useState } from "react"
import { Check, ChevronDown, ChevronRight, FileText, Loader2, X as XIcon } from "lucide-react"
import { getProposals, proposalAction, type ApiError, type FixtureKey, type ProposalAction } from "../api"
import type { Proposal, ProposalList, ProposalOpinion, ProposalStatus } from "../types"
import { brl } from "./BuildingPanel"

type Tr = (key: string, fallback: string) => string
const GOLD = "#F2B705"

export function proposalStatusLabel(tr: Tr, s: ProposalStatus) {
  const m: Record<ProposalStatus, [string, string]> = {
    draft: ["sim3dPsDraft", "Rascunho"],
    generated: ["sim3dPsGenerated", "Rascunho pronto"],
    submitted: ["sim3dPsSubmitted", "Protocolada, vota à meia-noite"],
    frozen: ["sim3dPsFrozen", "Em votação"],
    validating: ["sim3dPsValidating", "Em votação"],
    approved: ["sim3dPsApproved", "Aprovada"],
    rejected: ["sim3dPsRejected", "Rejeitada"],
    amended: ["sim3dPsAmended", "Emendada, espera o seu aceite"],
    accepted: ["sim3dPsAccepted", "Emenda aceita, vota de novo"],
    executing: ["sim3dPsExecuting", "Em execução"],
    completed: ["sim3dPsCompleted", "Concluída"],
    cancelled: ["sim3dPsCancelled", "Retirada"],
  }
  return tr(m[s][0], m[s][1])
}

const TONE: Partial<Record<ProposalStatus, string>> = {
  approved: "#2ECC71",
  executing: "#2ECC71",
  completed: "#2ECC71",
  rejected: "#E74C3C",
  amended: GOLD,
  submitted: "#5DADE2",
  accepted: "#5DADE2",
  frozen: "#5DADE2",
  validating: "#5DADE2",
}

const GATE_PT: Record<string, string> = {
  competencia: "Competência",
  conflito: "Conflito",
  piso_educacao: "Piso da educação",
  piso_saude: "Piso da saúde",
  orcamento_valido: "Orçamento válido",
  caixa: "Caixa",
}
const COMP_PT: Record<string, string> = { viabilidade: "Viabilidade", magnitude: "Tamanho da mudança", coerencia: "Coerência", apoio: "Apoio na Câmara" }

export function LegislativoBody({
  fixture,
  focusId,
  reloadKey,
  onOpenDoc,
  onChanged,
  tr,
}: {
  fixture: FixtureKey | null
  /** proposta para abrir já expandida (a que acabou de ser protocolada). */
  focusId: string | null
  reloadKey: number
  onOpenDoc: (p: Proposal) => void
  onChanged: () => void
  tr: Tr
}) {
  const [list, setList] = useState<ProposalList | null>(null)
  const [err, setErr] = useState<ApiError | null>(null)
  const [open, setOpen] = useState<string | null>(focusId)
  const [busy, setBusy] = useState<string | null>(null)
  const [actErr, setActErr] = useState<string | null>(null)

  const load = useCallback(() => {
    let cancelled = false
    getProposals(fixture)
      .then((l) => !cancelled && (setList(l), setErr(null)))
      .catch((e: ApiError) => !cancelled && setErr(e))
    return () => {
      cancelled = true
    }
  }, [fixture])
  useEffect(() => load(), [load, reloadKey])
  useEffect(() => setOpen(focusId), [focusId])

  const act = async (p: Proposal, a: ProposalAction) => {
    setBusy(`${p.id}:${a}`)
    setActErr(null)
    try {
      await proposalAction(p.id, a, fixture)
      load()
      onChanged()
    } catch (e) {
      setActErr((e as ApiError).code === "transicao_invalida" ? tr("sim3dErrTransition", "Esta proposta já mudou de fase. Feche e abra de novo.") : tr("sim3dErrAction", "Não deu certo agora. Tente de novo."))
    } finally {
      setBusy(null)
    }
  }

  if (err)
    return (
      <p className="opacity-90">
        {err.status === 401 || err.status === 404
          ? tr("sim3dNoSessionLeg", "Entre na temporada pelo modo lista para ver as propostas da sua cidade.")
          : tr("sim3dLegError", "Não deu para ler a Câmara agora. Tente de novo em instantes.")}
      </p>
    )
  if (!list)
    return (
      <p className="flex items-center gap-2 opacity-80">
        <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: GOLD }} /> {tr("sim3dLoadingLeg", "Lendo a pauta da Câmara…")}
      </p>
    )
  if (!list.legislative_available)
    return <p className="opacity-80">{tr("sim3dLegSoon", "A Câmara começa a votar na temporada de janeiro. Nesta temporada, as decisões são tomadas direto no modo lista.")}</p>

  const r = list.reserve
  return (
    <div className="space-y-3" data-sim3d="legislativo">
      {r && (
        <div>
          <p className="mb-1 text-[10px] font-extrabold uppercase tracking-[0.18em]" style={{ color: GOLD }}>
            {tr("sim3dReserve", "Reserva de caixa")}
          </p>
          <div className="grid grid-cols-3 gap-2">
            <Fact label={tr("sim3dReserveAvail", "Livre")} value={brl(r.available_cents)} />
            <Fact label={tr("sim3dReserveCommitted", "Comprometido")} value={brl(r.reserved_cents)} />
            <Fact label={tr("sim3dReserveProv", "Em votação")} value={brl(r.provisional_cents)} />
          </div>
          <p className="mt-0.5 text-[10px] opacity-60">{tr("sim3dReserveNote", "Livre = caixa + crédito − obras ainda a pagar − propostas protocoladas.")}</p>
        </div>
      )}

      <div>
        <p className="mb-1 text-[10px] font-extrabold uppercase tracking-[0.18em]" style={{ color: GOLD }}>
          {tr("sim3dProposals", "Suas propostas")} · {tr("sim3dMonth", "Mês")} {list.month}
        </p>
        {list.items.length === 0 && <p className="opacity-80">{tr("sim3dNoProposals", "Nenhuma proposta ainda. Abra um prédio, marque as ações e escreva a proposta.")}</p>}
        <ul className="space-y-1.5" data-sim3d="proposal-list">
          {list.items.map((p) => {
            const isOpen = open === p.id
            return (
              <li key={p.id} data-sim3d-proposal={p.id} data-status={p.status} className={`fl-sharp border-2 ${isOpen ? "border-[#F2B705]" : "border-[#0B0B0D]"} bg-white/5`}>
                <button type="button" onClick={() => setOpen(isOpen ? null : p.id)} aria-expanded={isOpen} className="flex w-full items-start gap-1.5 px-2 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#F2B705]">
                  {isOpen ? <ChevronDown className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                  <span className="min-w-0 flex-1">
                    <span className="block font-black">{p.code}</span>
                    <span className="line-clamp-2 block opacity-75">{p.document.ementa}</span>
                    <span className="mt-0.5 block text-[10px] font-extrabold" style={{ color: TONE[p.status] ?? "#BDC3C7" }}>
                      {proposalStatusLabel(tr, p.status)}
                    </span>
                  </span>
                </button>
                {isOpen && (
                  <div className="space-y-2 border-t border-[#0B0B0D] px-2 py-2">
                    <div className="grid grid-cols-2 gap-2">
                      <Fact label={tr("sim3dDocUpfront", "Implantação")} value={brl(p.cost_initial_cents)} />
                      <Fact label={tr("sim3dDocMonthly", "Por mês")} value={brl(p.cost_monthly_cents)} />
                    </div>
                    <Trail p={p} tr={tr} />
                    {p.opinion && <Opinion op={p.opinion} tr={tr} />}
                    <div className="flex flex-wrap gap-1.5">
                      <SmallBtn onClick={() => onOpenDoc(p)} icon={<FileText className="h-3.5 w-3.5" />}>
                        {tr("sim3dSeeDoc", "Ver documento")}
                      </SmallBtn>
                      {p.status === "generated" && (
                        <SmallBtn gold busy={busy === `${p.id}:submit`} onClick={() => act(p, "submit")}>
                          {tr("sim3dDocSubmit", "Protocolar na Câmara")}
                        </SmallBtn>
                      )}
                      {p.status === "amended" && (
                        <SmallBtn gold busy={busy === `${p.id}:accept-amendment`} onClick={() => act(p, "accept-amendment")} data="accept-amendment">
                          {tr("sim3dAcceptAmend", "Aceitar a emenda")}
                        </SmallBtn>
                      )}
                      {(p.status === "generated" || p.status === "submitted") && (
                        <SmallBtn busy={busy === `${p.id}:withdraw`} onClick={() => act(p, "withdraw")} data="withdraw">
                          {tr("sim3dWithdraw", "Retirar")}
                        </SmallBtn>
                      )}
                    </div>
                    {p.status === "amended" && <p className="text-[10px] opacity-70">{tr("sim3dAmendNote", "Aceitar a emenda gera a revisão 2 (texto novo, selo novo), que vota de novo na meia-noite seguinte, só pelos portões. Se não aceitar, a proposta fica parada.")}</p>}
                    {actErr && <p className="font-bold text-[#E74C3C]">{actErr}</p>}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

function Trail({ p, tr }: { p: Proposal; tr: Tr }) {
  // só as passagens que o jogador entende (sem as internas frozen/validating)
  const steps = p.trail.filter((t) => !["draft", "frozen", "validating"].includes(t.to))
  return (
    <ol className="space-y-0.5 border-l-2 border-[#F2B705]/60 pl-2 text-[10px]" aria-label={tr("sim3dTrail", "Linha do tempo")}>
      {steps.map((t, i) => (
        <li key={i} className="flex justify-between gap-2">
          <span className="font-bold">{proposalStatusLabel(tr, t.to as ProposalStatus)}</span>
          <span className="shrink-0 opacity-60">
            {tr("sim3dMonth", "Mês")} {t.month} · {new Date(t.at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}
          </span>
        </li>
      ))}
    </ol>
  )
}

function Opinion({ op, tr }: { op: ProposalOpinion; tr: Tr }) {
  const res = op.result === "approved" ? tr("sim3dOpApproved", "Aprovada") : op.result === "rejected" ? tr("sim3dOpRejected", "Rejeitada") : tr("sim3dOpAmended", "Aprovada com emenda")
  return (
    <div className="fl-sharp space-y-1.5 border border-[#0B0B0D] bg-black/25 p-2" data-sim3d="opinion">
      <p className="text-[10px] font-extrabold uppercase tracking-[0.15em]" style={{ color: GOLD }}>
        {op.route === "ato_rotina" ? tr("sim3dOpAct", "Autorização do ato") : tr("sim3dOpinion", "Parecer da Câmara")} · {tr("sim3dMonth", "Mês")} {op.month}
      </p>
      <p className="font-black">{res}</p>
      {op.gates.length > 0 && (
        <ul className="space-y-0.5">
          {op.gates.map((g) => (
            <li key={g.code} className="flex gap-1.5" title={g.message}>
              {g.ok ? <Check className="mt-0.5 h-3 w-3 shrink-0 text-[#2ECC71]" /> : <XIcon className="mt-0.5 h-3 w-3 shrink-0 text-[#E74C3C]" />}
              <span className="min-w-0">
                <span className="font-bold">{tr(`sim3dGate_${g.code}`, GATE_PT[g.code] ?? g.code)}</span>
                {!g.ok && <span className="block opacity-80">{g.message}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {op.score && (
        <div className="space-y-1">
          <div className="flex justify-between text-[10px] font-bold">
            <span>
              {tr("sim3dOpScore", "Nota")} {op.score.total.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}
            </span>
            <span className="opacity-60">
              {tr("sim3dOpAmendFloor", "emenda a partir de")} {op.score.amend_floor} · {tr("sim3dOpThreshold", "aprova com")} {op.score.threshold}
            </span>
          </div>
          <div className="fl-sharp relative h-2.5 border border-[#0B0B0D] bg-white/10">
            <div className="h-full" style={{ width: `${Math.min(100, op.score.total)}%`, background: op.score.total >= op.score.threshold ? "#2ECC71" : op.score.total >= op.score.amend_floor ? GOLD : "#E74C3C" }} />
            <div className="absolute inset-y-0 w-0.5 bg-[#F5F1E8]/70" style={{ left: `${op.score.amend_floor}%` }} aria-hidden />
            <div className="absolute inset-y-0 w-0.5 bg-[#F5F1E8]" style={{ left: `${op.score.threshold}%` }} aria-hidden />
          </div>
          <ul className="space-y-0.5">
            {op.score.components.map((c) => (
              <li key={c.key} title={c.why}>
                <div className="flex justify-between text-[10px]">
                  <span className="font-bold">
                    {tr(`sim3dComp_${c.key}`, COMP_PT[c.key] ?? c.key)} <span className="opacity-50">×{c.weight}</span>
                  </span>
                  <span className="tabular-nums">{Math.round(c.value)}</span>
                </div>
                <p className="text-[10px] opacity-60">{c.why}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {op.reasons.map((t, i) => (
        <p key={i} className="opacity-85">
          {t}
        </p>
      ))}
    </div>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="fl-sharp min-w-0 border border-[#0B0B0D] bg-white/5 px-1.5 py-1">
      <p className="truncate text-[9px] font-bold uppercase tracking-wider opacity-70">{label}</p>
      <p className="truncate font-black tabular-nums">{value}</p>
    </div>
  )
}

function SmallBtn({ children, onClick, gold, busy, icon, data }: { children: React.ReactNode; onClick: () => void; gold?: boolean; busy?: boolean; icon?: React.ReactNode; data?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      data-sim3d-act={data}
      className={`fl-sharp flex items-center gap-1 border-2 border-[#0B0B0D] px-2 py-1 text-[11px] font-extrabold disabled:opacity-60 ${gold ? "text-[#0B0B0D] shadow-[2px_2px_0_0_#0B0B0D]" : "hover:bg-white/10"}`}
      style={gold ? { background: GOLD } : undefined}
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : icon}
      {children}
    </button>
  )
}
