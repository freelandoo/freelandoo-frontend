"use client"

// Documento da proposta "em papel" (B5): o texto vem pronto do back (template +
// sha256 por revisão); aqui só se diagrama. O carimbo entra por cima quando a
// proposta é protocolada, autorizada, aprovada, emendada ou rejeitada.

import { Landmark } from "lucide-react"
import type { Proposal, ProposalDocument } from "../types"
import { brl } from "./BuildingPanel"

type Tr = (key: string, fallback: string) => string

const ord = (n: number) => (n <= 9 ? `${n}º` : `${n}`)

export type StampKind = "protocolado" | "autorizado" | "aprovado" | "emendado" | "rejeitado" | "retirado"

const STAMP_COLOR: Record<StampKind, string> = {
  protocolado: "#1F4E8C",
  autorizado: "#1E7B45",
  aprovado: "#1E7B45",
  emendado: "#B26B00",
  rejeitado: "#B0261C",
  retirado: "#5A5A5A",
}

export function stampFor(p: Proposal): StampKind | null {
  switch (p.status) {
    case "submitted":
    case "frozen":
    case "validating":
    case "accepted":
      return "protocolado"
    case "approved":
    case "executing":
    case "completed":
      return p.kind === "ato" ? "autorizado" : "aprovado"
    case "amended":
      return "emendado"
    case "rejected":
      return "rejeitado"
    case "cancelled":
      return p.submitted_at ? "retirado" : null
    default:
      return null
  }
}

export function stampLabel(tr: Tr, k: StampKind) {
  const m: Record<StampKind, [string, string]> = {
    protocolado: ["sim3dStampProtocolado", "PROTOCOLADO"],
    autorizado: ["sim3dStampAutorizado", "AUTORIZADO"],
    aprovado: ["sim3dStampAprovado", "APROVADO"],
    emendado: ["sim3dStampEmendado", "EMENDADO"],
    rejeitado: ["sim3dStampRejeitado", "REJEITADO"],
    retirado: ["sim3dStampRetirado", "RETIRADO"],
  }
  return tr(m[k][0], m[k][1])
}

export function ProposalPaper({
  doc,
  hash,
  stamp,
  stampDate,
  animate,
  tr,
}: {
  doc: ProposalDocument
  hash: string
  stamp: StampKind | null
  stampDate?: string | null
  /** true = o carimbo "bate" agora (some no movimento reduzido). */
  animate?: boolean
  tr: Tr
}) {
  const v = doc.valores
  return (
    <article
      data-sim3d-doc
      className="relative mx-auto w-full max-w-[560px] border border-[#CFC6AE] bg-[#FBF7EC] px-5 py-5 font-serif text-[13px] leading-relaxed text-[#1C1A16] shadow-[6px_6px_0_0_#0B0B0D] sm:px-8"
    >
      <p className="mb-3 border border-[#B0261C] px-2 py-0.5 text-center font-sans text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#B0261C]">{doc.selo}</p>
      <header className="text-center">
        <Landmark className="mx-auto h-7 w-7 text-[#3B352A]" aria-hidden />
        <p className="mt-1 font-sans text-[10px] font-bold uppercase tracking-[0.2em] text-[#5A5242]">{doc.autor.municipio}</p>
        {doc.casa && <p className="font-sans text-[10px] uppercase tracking-[0.2em] text-[#5A5242]">{doc.casa}</p>}
        <h3 className="mt-3 text-base font-bold uppercase tracking-wide">{doc.tipo}</h3>
        <p className="text-lg font-bold" data-sim3d-doc-code>
          {doc.codigo}
        </p>
        {doc.emenda_de && (
          <p className="font-sans text-[10px] font-bold uppercase text-[#B26B00]">
            {tr("sim3dDocAmendOf", "Emenda ao")} {doc.emenda_de} · {tr("sim3dDocRevision", "revisão")} {doc.revisao}
          </p>
        )}
      </header>

      <p className="my-4 ml-auto w-[85%] text-justify italic">{doc.ementa}</p>

      <ol className="space-y-2">
        {doc.artigos.map((a) => (
          <li key={a.numero} className="text-justify">
            <span className="font-bold">Art. {ord(a.numero)}</span> {a.texto}
          </li>
        ))}
      </ol>

      {(v.itens.length > 0 || v.envelopes.length > 0 || v.tributo) && (
        <table className="mt-4 w-full border-collapse font-sans text-[11px]">
          <caption className="mb-1 text-left text-[10px] font-extrabold uppercase tracking-[0.15em] text-[#5A5242]">{tr("sim3dDocValues", "Quadro de valores")}</caption>
          <thead>
            <tr className="border-b border-[#1C1A16] text-left">
              <th className="py-0.5 font-bold">{tr("sim3dDocItem", "Item")}</th>
              <th className="py-0.5 text-right font-bold">{tr("sim3dDocUpfront", "Implantação")}</th>
              <th className="py-0.5 text-right font-bold">{tr("sim3dDocMonthly", "Por mês")}</th>
            </tr>
          </thead>
          <tbody>
            {v.itens.map((i) => (
              <tr key={i.key} className="border-b border-[#D9D0B8]">
                <td className="py-0.5">
                  {i.off ? `${tr("sim3dDocEnds", "Encerra")}: ` : ""}
                  {i.label}
                  {i.requires_law && <span className="ml-1 text-[9px] font-bold text-[#1F4E8C]">({tr("sim3dDocLaw", "exige lei")})</span>}
                </td>
                <td className="py-0.5 text-right tabular-nums">{brl(i.cost_initial_cents)}</td>
                <td className="py-0.5 text-right tabular-nums">{brl(i.cost_recurring_cents)}</td>
              </tr>
            ))}
            {v.envelopes.map((e) => (
              <tr key={e.key} className="border-b border-[#D9D0B8]">
                <td className="py-0.5">
                  {e.label}: {e.from}% → {e.to}%
                </td>
                <td className="py-0.5 text-right">—</td>
                <td className="py-0.5 text-right tabular-nums">{brl(e.delta_monthly_cents)}</td>
              </tr>
            ))}
            {v.tributo && (
              <tr className="border-b border-[#D9D0B8]">
                <td className="py-0.5" colSpan={3}>
                  IPTU/ISS: {v.tributo.from}% → {v.tributo.to}%
                </td>
              </tr>
            )}
            <tr className="font-bold">
              <td className="py-0.5">{tr("sim3dDocTotal", "Total")}</td>
              <td className="py-0.5 text-right tabular-nums">{brl(v.custo_inicial_cents)}</td>
              <td className="py-0.5 text-right tabular-nums">{brl(v.custo_mensal_cents)}</td>
            </tr>
          </tbody>
        </table>
      )}

      <p className="mt-4 text-justify text-[12px]">
        <span className="font-bold">{tr("sim3dDocJustification", "Justificativa.")}</span> {doc.justificativa}
      </p>

      <footer className="mt-6 grid grid-cols-2 items-end gap-4 font-sans text-[10px] text-[#5A5242]">
        <div>
          <div className="mb-1 border-b border-[#1C1A16]" />
          <p className="font-bold text-[#1C1A16]">{doc.autor.cargo}</p>
          <p>
            {tr("sim3dSeason", "Temporada")} {doc.temporada} · {tr("sim3dMonth", "Mês")} {doc.mes_simulado}
          </p>
        </div>
        <p className="break-all text-right font-mono text-[8.5px] leading-tight" title="sha256" data-sim3d-doc-hash>
          sha256 {hash}
        </p>
      </footer>

      {stamp && (
        <div
          data-sim3d-stamp={stamp}
          aria-label={stampLabel(tr, stamp)}
          role="img"
          className={`pointer-events-none absolute bottom-20 right-5 select-none sm:right-10 font-sans motion-reduce:animate-none ${animate ? "sim3d-stamp-in" : ""}`}
          style={{ transform: "rotate(-12deg)", color: STAMP_COLOR[stamp] }}
        >
          <div className="border-[3px] px-3 py-1 text-center opacity-85 mix-blend-multiply" style={{ borderColor: STAMP_COLOR[stamp], outline: `1.5px solid ${STAMP_COLOR[stamp]}`, outlineOffset: 3 }}>
            <p className="text-xl font-black tracking-[0.12em]">{stampLabel(tr, stamp)}</p>
            {stampDate && <p className="text-[10px] font-bold tracking-wider">{stampDate}</p>}
          </div>
        </div>
      )}
      <style>{`@keyframes sim3dStamp{0%{opacity:0;transform:rotate(-12deg) scale(2.4)}60%{opacity:1;transform:rotate(-12deg) scale(.92)}100%{opacity:1;transform:rotate(-12deg) scale(1)}}.sim3d-stamp-in{animation:sim3dStamp .45s cubic-bezier(.2,.8,.3,1) both}@media (prefers-reduced-motion: reduce){.sim3d-stamp-in{animation:none}}`}</style>
    </article>
  )
}
