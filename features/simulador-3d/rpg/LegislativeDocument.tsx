"use client"
// Proposta de lei (B5, ref. 04): modal central com ilustração da Câmara, papel
// marfim com o resumo (verba, impacto, custo, chance quando a A6 mandar),
// efeitos da aprovação em cards grandes marcados como projeção, ENVIAR AO
// LEGISLATIVO com carimbo PROTOCOLADO, e o texto completo num botão
// secundário. Proposta já votada vira o resultado (aprovada/rejeitada, motivo,
// REVISAR PROPOSTA). Mesmas props do ProposalModal: troca direta no modo RPG.
import { useEffect, useRef, useState } from "react"
import { proposalAction, type ApiError, type FixtureKey } from "../api"
import type { CityHandle } from "../scene/city"
import type { Proposal } from "../types"
import { SECTOR_PT } from "../ui/BuildingPanel"
import { ProposalPaper, stampFor } from "../ui/ProposalDoc"
import { STAMP_HOLD_MS } from "../ui/ProposalModal"
import { reducedMotion } from "../ui/prefs"
import { GameButton } from "./controls"
import { GameModal, GoldenFrame, OrnateRule } from "./frame"
import { GameIcon, type IconName } from "./GameIcon"
import { brlShort } from "./hud"
import { feedback } from "./feedback"
import s from "./rpg.module.css"

type Tr = (key: string, fallback: string) => string

const SECTOR_ICON: Record<string, IconName> = { saude: "coracao", educacao: "capelo", seguranca: "seguranca", saneamento: "saneamento", transporte: "transporte", habitacao: "residencial", industria: "polo_industrial", comercio: "centro_comercial", rural: "rural", administracao: "prefeitura" }

/** Campos que a A6 acrescenta à proposta (opcionais até ela publicar). */
type ProposalRpg = Proposal & {
  effects?: { metric: string; delta: number; unit?: string; projecao: true; tone: "bom" | "ruim"; label?: string }[]
  approval_chance?: number | null
  implementation_months?: number | null
  result?: { outcome: "aprovada" | "rejeitada" | "emendada"; reason: string | null } | null
}

const REASON_FALLBACK: Record<string, string> = {
  recursos_insuficientes: "Recursos insuficientes no caixa.",
  alteracao_excessiva: "A mudança foi grande demais de uma vez.",
  obrigatorias_comprometidas: "Comprometeria verbas obrigatórias.",
  baixo_apoio: "Pouco apoio na Câmara.",
}

const DONE = new Set(["approved", "executing", "completed", "rejected", "amended", "accepted"])

export function LegislativeDocument({
  proposal,
  fresh,
  fixture,
  city,
  onClose,
  onChanged,
  onProtocolled,
  onRevise,
  tr,
}: {
  proposal: Proposal
  fresh?: boolean
  fixture: FixtureKey | null
  city: CityHandle | null
  onClose: () => void
  onChanged: (p: Proposal) => void
  onProtocolled: (p: Proposal) => void
  /** rejeitada: volta ao setor para refazer */
  onRevise?: (sector: string) => void
  tr: Tr
}) {
  const [p, setP] = useState<ProposalRpg>(proposal)
  const [busy, setBusy] = useState<null | "submit" | "withdraw">(null)
  const [err, setErr] = useState<string | null>(null)
  const [full, setFull] = useState(false)
  const [stamped, setStamped] = useState(!!fresh && proposal.kind === "ato")
  const [shot, setShot] = useState<string | null>(null)
  const timer = useRef<number | null>(null)
  useEffect(() => () => void (timer.current && window.clearTimeout(timer.current)), [])

  // ilustração: a própria Câmara da cidade, fotografada pela cena
  useEffect(() => {
    if (!city) return
    let alive = true
    city.focus("legislativo")
    const t = window.setTimeout(async () => {
      const img = await city.snapshot(900, 300)
      if (alive) setShot(img)
    }, 1300)
    return () => {
      alive = false
      window.clearTimeout(t)
    }
  }, [city])

  const run = async (action: "submit" | "withdraw") => {
    setBusy(action)
    setErr(null)
    try {
      const np = await proposalAction(p.id, action, fixture)
      setP(np)
      onChanged(np)
      if (action === "submit") {
        setStamped(true)
        feedback("stamp")
        timer.current = window.setTimeout(() => onProtocolled(np), reducedMotion() ? 300 : STAMP_HOLD_MS)
        return
      }
      setBusy(null)
    } catch (e) {
      const ae = e as ApiError
      feedback("error")
      setErr(ae.code === "transicao_invalida" ? tr("sim3dErrTransition", "Esta proposta já mudou de fase. Feche e abra de novo.") : tr("sim3dErrAction", "Não deu certo agora. Tente de novo."))
      setBusy(null)
    }
  }

  const sectorName = tr(`sim3dSector_${p.sector}`, SECTOR_PT[p.sector] ?? p.sector)
  const d = p.document
  const verba = d.valores.envelopes.reduce((n, e) => n + Math.max(0, e.delta_monthly_cents), 0) * 12 || p.cost_initial_cents + p.cost_monthly_cents * 12
  const custo = p.cost_initial_cents + p.cost_monthly_cents * 12
  const items = d.valores.itens.filter((i) => !i.off)
  // efeitos: os da A6, ou a leitura direta da proposta (setor melhora, popularidade, tesouro paga)
  const effects =
    p.effects?.map((e) => ({ label: e.label ?? e.metric, good: e.tone === "bom", icon: (e.metric.includes("pop") ? "pessoas" : e.metric.includes("tesouro") || e.metric.includes("caixa") ? "tesouro" : SECTOR_ICON[p.sector] ?? "estrela") as IconName })) ??
    [
      ...(items.length ? [{ label: tr("sim3dPopularity", "Popularidade"), good: true, icon: "pessoas" as IconName }, { label: sectorName, good: true, icon: SECTOR_ICON[p.sector] ?? ("estrela" as IconName) }] : []),
      ...(custo > 0 ? [{ label: tr("sim3dRpgTreasury", "Tesouro"), good: false, icon: "tesouro" as IconName }] : []),
    ]
  const done = DONE.has(p.status)
  const approved = p.status === "approved" || p.status === "executing" || p.status === "completed" || p.status === "accepted"
  const reasonCode = p.result?.reason ?? null
  const reason = reasonCode ? tr(`sim3dRpgReason_${reasonCode}`, REASON_FALLBACK[reasonCode] ?? reasonCode) : p.opinion?.reasons?.[0] ?? null
  const stamp = stampFor(p)

  return (
    <GameModal
      onClose={() => !busy && onClose()}
      variant="crest"
      title={p.kind === "ato" ? tr("sim3dRpgActTitle", "Ato do Executivo") : tr("sim3dRpgBillTitle", "Proposta de Lei")}
      crest={
        <span className="grid h-[72px] w-[92px] place-items-center rounded-t-[10px]" style={{ background: "linear-gradient(180deg,#14283d,#0a1626)", boxShadow: "inset 0 0 0 2px #C8963A" }}>
          <GameIcon name="prefeitura" size={46} />
        </span>
      }
      width={1000}
      label={p.code}
    >
      <div className="px-5 pb-6 pt-3 sm:px-8" data-sim3d="proposal-modal" data-rpg-doc={p.status}>
        {/* ilustração da Câmara */}
        <div className="relative h-[150px] overflow-hidden rounded-t-[10px] sm:h-[190px]" style={{ background: "linear-gradient(180deg,#5D7FA5 0%,#E2B27A 65%,#3B4A35 100%)" }}>
          {shot ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shot} alt="" className="h-full w-full object-cover" data-rpg-shot />
          ) : (
            <div className="grid h-full place-items-center opacity-80">
              <GameIcon name="legislativo" size={80} />
            </div>
          )}
          <span className="absolute left-3 top-3 rounded bg-black/55 px-2 py-0.5 text-[13px] font-semibold text-[#FFD77A]">{p.code}</span>
        </div>

        {/* papel */}
        <GoldenFrame tone="parchment" className="relative -mt-1 grid gap-5 p-5 sm:grid-cols-[1.45fr_1fr] sm:p-6">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <span className="grid h-[64px] w-[58px] shrink-0 place-items-center" style={{ clipPath: "polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%)", background: "linear-gradient(135deg,#7a5518,#ffe39a,#b07c25)" }}>
                <span className="grid h-[58px] w-[52px] place-items-center" style={{ clipPath: "polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%)", background: "linear-gradient(180deg,#5a1e18,#2e0d0a)" }}>
                  <GameIcon name={SECTOR_ICON[p.sector] ?? "estrela"} size={30} />
                </span>
              </span>
              <h3 className={`${s.serif} rounded-r-full py-1 pl-4 pr-10 text-[30px] font-bold italic leading-none text-[#F5EFDF]`} style={{ background: "linear-gradient(90deg,#1A2B40,#24384F 80%,transparent)" }}>
                {sectorName}
              </h3>
            </div>
            <dl className="mt-4 divide-y divide-[#B8862E]/30 text-[19px] text-[#2A2116]">
              <Row icon="moedas" label={tr("sim3dRpgDocBudget", "Verba destinada")} value={brlShort(verba)} />
              {items.length > 0 && <Row icon="seta_cima" label={tr("sim3dRpgDocImpact", "Impacto")} value={`+${items.length} ${items.length === 1 ? tr("sim3dRpgDocAction", "ação") : tr("sim3dRpgDocActions", "ações")} · ${sectorName}`} tone="#2E8B1E" />}
              <Row icon="seta_baixo" label={tr("sim3dRpgDocCost", "Custo")} value={`−${brlShort(custo)}`} tone="#B03A2E" />
              {p.approval_chance != null && <Row icon="martelo" label={tr("sim3dRpgDocChance", "Chance de aprovação")} value={`${Math.round(p.approval_chance * 100)}%`} tone="#2E8B1E" />}
            </dl>
            <OrnateRule className="my-3" />
            <p className={`${s.serif} text-[18px] italic leading-snug text-[#3A2E1E]`}>{d.ementa}</p>
          </div>

          <div className="flex flex-col gap-3" data-rpg-effects>
            <div className={`${s.serif} mx-auto rounded-full px-6 py-1 text-[18px] font-bold text-[#F5EFDF]`} style={{ background: "linear-gradient(180deg,#5A4520,#3A2C12)", boxShadow: "inset 0 0 0 1.5px #D9AA48" }}>
              {tr("sim3dRpgEffects", "Efeitos da aprovação")}
            </div>
            {effects.map((e) => (
              <div key={e.label + e.good} className="flex items-center gap-3 rounded-[10px] px-4 py-3 text-[20px] font-semibold text-white" style={{ background: e.good ? "linear-gradient(180deg,#2E6B1E,#173F10)" : "linear-gradient(180deg,#6E1F1A,#3D0F0C)", boxShadow: `0 0 0 2px ${e.good ? "#A8F08A" : "#E7705F"}, 0 6px 14px rgba(0,0,0,.35)` }}>
                <GameIcon name={e.icon} size={30} />
                <span className="flex-1">{e.label}</span>
                <span className="text-[24px]" style={{ color: e.good ? "#A8F08A" : "#FF8E7E" }}>
                  {e.good ? "+" : "−"}
                </span>
              </div>
            ))}
            <p className="text-center text-[12px] italic text-[#5A4A30]">{tr("sim3dRpgProjectionNote", "Projeção: o resultado depende do caixa e do tempo de cada ação.")}</p>
          </div>

          {/* carimbo */}
          {(stamped || stamp) && (
            <span className={`${stamped ? s.pop : ""} pointer-events-none absolute right-6 top-4 rotate-[-10deg] rounded border-[3px] px-3 py-1 text-[22px] font-black tracking-[0.2em]`} style={{ color: approved || stamp === "protocolado" || stamped ? "#1F6E2B" : "#B03A2E", borderColor: "currentColor", opacity: 0.85 }} data-rpg-stamp>
              {stamp === "aprovado"
                ? tr("sim3dRpgStampApproved", "APROVADA")
                : stamp === "autorizado"
                  ? tr("sim3dRpgStampAuthorized", "AUTORIZADO")
                  : p.status === "rejected"
                    ? tr("sim3dRpgStampRejected", "REJEITADA")
                    : stamp === "emendado"
                      ? tr("sim3dRpgStampAmended", "EMENDA")
                      : tr("sim3dRpgStampFiled", "PROTOCOLADO")}
            </span>
          )}
        </GoldenFrame>

        {/* resultado da votação */}
        {done && p.kind !== "ato" && (
          <div className="mt-4 flex items-center gap-4 rounded-[12px] px-5 py-3" style={{ background: approved ? "linear-gradient(180deg,#24521A,#12300C)" : "linear-gradient(180deg,#6E1F1A,#3D0F0C)", boxShadow: `0 0 0 2px ${approved ? "#A8F08A" : "#E7705F"}` }} data-rpg-result={approved ? "aprovada" : "rejeitada"}>
            <GameIcon name={approved ? "trofeu" : "alerta"} size={36} />
            <div className="min-w-0 flex-1">
              <div className={`${s.serif} text-[24px] font-bold text-white`}>{approved ? tr("sim3dRpgResultApproved", "A Câmara aprovou!") : p.status === "amended" ? tr("sim3dRpgResultAmended", "A Câmara pediu emenda") : tr("sim3dRpgResultRejected", "A Câmara rejeitou")}</div>
              {reason && <div className="text-[15px] text-[#F5EFDF]/90">{reason}</div>}
            </div>
            {!approved && onRevise && (
              <GameButton variant="secondary" icon="voltar" onClick={() => onRevise(p.sector)} data-sim3d="rpg-revise">
                {tr("sim3dRpgRevise", "Revisar proposta")}
              </GameButton>
            )}
          </div>
        )}

        {/* ações */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-4">
          <GameButton variant="secondary" icon="voltar" onClick={onClose} state={busy ? "disabled" : "idle"} sound="close">
            {tr("sim3dRpgBack", "Voltar")}
          </GameButton>
          {p.status === "generated" && (
            <GameButton size="lg" icon="legislativo" onClick={() => run("submit")} state={busy === "submit" ? "loading" : busy ? "disabled" : "idle"} data-sim3d="protocolar" className="min-w-[320px]">
              {p.kind === "ato" ? tr("sim3dRpgSignAct", "Assinar o ato") : tr("sim3dRpgSend", "Enviar ao Legislativo")}
            </GameButton>
          )}
          {p.status === "submitted" && <span className={`${s.serif} text-[20px] font-bold text-[#FFD77A]`}>{tr("sim3dDocSubmitted", "Protocolado. Indo para a Câmara…")}</span>}
          <GameButton size="sm" variant="ghost" onClick={() => setFull((v) => !v)} sound="select" data-sim3d="rpg-fulltext">
            {full ? tr("sim3dRpgHideText", "Esconder o texto") : tr("sim3dRpgFullText", "Ver texto completo")}
          </GameButton>
          {p.status === "generated" && (
            <GameButton size="sm" variant="ghost" onClick={() => run("withdraw")} state={busy ? "disabled" : "idle"}>
              {tr("sim3dDocDiscard", "Descartar rascunho")}
            </GameButton>
          )}
        </div>
        {p.status === "generated" && <p className="mt-2 text-center text-[13px] text-[#C9BFA6]">{tr("sim3dDocSubmitNote", "Ao protocolar, o texto congela. A Câmara vota na primeira meia-noite depois de hoje; até lá dá para retirar.")}</p>}
        {err && <p className="mt-2 text-center text-[15px] font-semibold text-[#FF9C8F]">{err}</p>}
        {full && (
          <div className="mx-auto mt-4 max-w-[620px]" data-rpg-paper>
            <ProposalPaper doc={p.document} hash={p.document_hash} stamp={stamp} stampDate={null} animate={false} tr={tr} />
          </div>
        )}
      </div>
    </GameModal>
  )
}

function Row({ icon, label, value, tone }: { icon: IconName; label: string; value: string; tone?: string }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <span className="grid w-8 place-items-center" style={{ color: tone ?? "#8A6420" }}>
        <GameIcon name={icon} size={24} tone={tone ? "current" : "gold"} />
      </span>
      <dt className="text-[#3A2E1E]">{label}:</dt>
      <dd className="font-bold" style={{ color: tone ?? "#2A2116" }}>
        {value}
      </dd>
    </div>
  )
}
