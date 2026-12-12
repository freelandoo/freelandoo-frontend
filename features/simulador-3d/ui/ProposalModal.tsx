"use client"

// Folha da proposta por cima da cidade (B5). Rascunho gerado → "Protocolar na
// Câmara" bate o carimbo PROTOCOLADO e devolve a proposta para a câmera ir ao
// Legislativo. Ato de rotina já chega AUTORIZADO (ou indeferido).

import { cue, reducedMotion } from "./prefs"
import { useEffect, useRef, useState } from "react"
import { Loader2, Stamp, X } from "lucide-react"
import { proposalAction, type ApiError, type FixtureKey } from "../api"
import type { Proposal } from "../types"
import { ProposalPaper, stampFor } from "./ProposalDoc"

type Tr = (key: string, fallback: string) => string
const GOLD = "#F2B705"
/** Quanto o carimbo fica na tela antes da câmera ir para a Câmara. */
export const STAMP_HOLD_MS = 1100

const fmtDate = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : null)

export function ProposalModal({
  proposal,
  fresh,
  fixture,
  onClose,
  onChanged,
  onProtocolled,
  tr,
}: {
  proposal: Proposal
  /** true = acabou de ser gerada (o carimbo do ato bate ao abrir). */
  fresh?: boolean
  fixture: FixtureKey | null
  onClose: () => void
  onChanged: (p: Proposal) => void
  onProtocolled: (p: Proposal) => void
  tr: Tr
}) {
  const [p, setP] = useState(proposal)
  const [busy, setBusy] = useState<null | "submit" | "withdraw">(null)
  const [err, setErr] = useState<string | null>(null)
  const [animate, setAnimate] = useState(!!fresh && proposal.kind === "ato")
  const timer = useRef<number | null>(null)
  const boxRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => () => void (timer.current && window.clearTimeout(timer.current)), [])
  // Esc é tratado pela tela (fecha a folha antes do painel)
  useEffect(() => boxRef.current?.focus({ preventScroll: true }), [])

  const run = async (action: "submit" | "withdraw") => {
    setBusy(action)
    setErr(null)
    try {
      const np = await proposalAction(p.id, action, fixture)
      setP(np)
      onChanged(np)
      if (action === "submit") {
        // B13: carimbo com som; movimento reduzido = carimbo parado
        const reduce = reducedMotion()
        setAnimate(!reduce)
        cue("stamp")
        timer.current = window.setTimeout(() => onProtocolled(np), reduce ? 300 : STAMP_HOLD_MS)
        return
      }
      setBusy(null)
    } catch (e) {
      const ae = e as ApiError
      setErr(ae.code === "transicao_invalida" ? tr("sim3dErrTransition", "Esta proposta já mudou de fase. Feche e abra de novo.") : tr("sim3dErrAction", "Não deu certo agora. Tente de novo."))
      setBusy(null)
    }
  }

  const stamp = stampFor(p)
  const stampDate = fmtDate(p.status === "submitted" ? p.submitted_at : p.voted_at ?? p.submitted_at ?? p.created_at)
  const isAct = p.kind === "ato"

  return (
    <div className="absolute inset-0 z-40 flex items-start justify-center overflow-y-auto bg-[#0B0B0D]/55 p-3 pt-16 md:pt-20" data-sim3d="proposal-modal" role="dialog" aria-modal="true" aria-label={p.code}>
      <div ref={boxRef} tabIndex={-1} className="w-full max-w-[580px] outline-none">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="fl-sharp border-2 border-[#0B0B0D] bg-[#111A26] px-2 py-1 text-[11px] font-extrabold uppercase tracking-[0.15em]" style={{ color: GOLD }}>
            {isAct ? tr("sim3dDocActTitle", "Ato do Executivo") : tr("sim3dDocDraftTitle", "Proposta para a Câmara")}
          </p>
          <button type="button" onClick={onClose} disabled={!!busy} aria-label={tr("sim3dClose", "Fechar")} className="fl-sharp border-2 border-[#0B0B0D] bg-[#F5F1E8] p-1 text-[#0B0B0D] disabled:opacity-50">
            <X className="h-4 w-4" />
          </button>
        </div>

        <ProposalPaper doc={p.document} hash={p.document_hash} stamp={stamp} stampDate={stampDate} animate={animate} tr={tr} />

        <div className="fl-sharp mt-3 border-2 border-[#0B0B0D] bg-[#111A26] p-2 text-xs text-[#F5F1E8] shadow-[4px_4px_0_0_#0B0B0D]">
          {p.status === "generated" && (
            <>
              <p className="mb-2 opacity-80">{tr("sim3dDocSubmitNote", "Ao protocolar, o texto congela. A Câmara vota na primeira meia-noite depois de hoje; até lá dá para retirar.")}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => run("submit")}
                  disabled={!!busy}
                  data-sim3d="protocolar"
                  className="fl-sharp flex items-center gap-1.5 border-2 border-[#0B0B0D] px-3 py-1.5 text-sm font-extrabold text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D] disabled:opacity-60"
                  style={{ background: GOLD }}
                >
                  {busy === "submit" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Stamp className="h-4 w-4" />}
                  {tr("sim3dDocSubmit", "Protocolar na Câmara")}
                </button>
                <button type="button" onClick={() => run("withdraw")} disabled={!!busy} className="fl-sharp border border-[#0B0B0D] px-3 py-1.5 text-xs font-bold hover:bg-white/10 disabled:opacity-60">
                  {tr("sim3dDocDiscard", "Descartar rascunho")}
                </button>
              </div>
            </>
          )}
          {p.status === "submitted" && <p className="font-bold" style={{ color: GOLD }}>{tr("sim3dDocSubmitted", "Protocolado. Indo para a Câmara…")}</p>}
          {isAct && p.status === "executing" && <p>{tr("sim3dDocActOk", "Ato de rotina: o Executivo decide sozinho e a medida começa no mês seguinte. O efeito aparece depois do atraso de cada ação.")}</p>}
          {isAct && p.status === "rejected" && <p>{p.opinion?.reasons.join(" ") || tr("sim3dDocActNo", "O ato não passou na checagem de caixa.")}</p>}
          {p.status === "cancelled" && <p>{tr("sim3dDocCancelled", "Rascunho descartado.")}</p>}
          {err && <p className="mt-1 font-bold text-[#E74C3C]">{err}</p>}
        </div>
      </div>
    </div>
  )
}
