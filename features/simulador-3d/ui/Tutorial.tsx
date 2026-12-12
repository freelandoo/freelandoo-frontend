"use client"

// Tutorial jogável em LABORATÓRIO (B13). Roda sobre a cidade de exemplo em
// memória: escolher o lugar, visitar o hospital, ler a demanda, alocar verba
// (prévia), gerar o documento, acompanhar a votação e ver o retorno do dia
// seguinte. Nada grava na conta, disputa ranking ou mexe na temporada.

import { useEffect } from "react"
import { FlaskConical, GraduationCap, X } from "lucide-react"
import type { BuildingId } from "../types"
import { cue } from "./prefs"

type Tr = (key: string, fallback: string) => string

const PANEL = "fl-sharp border-2 border-[#0B0B0D] bg-[#111A26]/95 text-[#F5F1E8] shadow-[4px_4px_0_0_#0B0B0D]"
const GOLD = "#F2B705"

type Step = { key: string; title: string; body: string; action?: { label: string; run: () => void }; done?: boolean }

export function Tutorial({
  step,
  setStep,
  selected,
  docOpen,
  onGo,
  onOpenDay,
  onExit,
  tr,
}: {
  step: number
  setStep: (n: number) => void
  selected: BuildingId | null
  docOpen: boolean
  onGo: (id: BuildingId) => void
  onOpenDay: () => void
  onExit: () => void
  tr: Tr
}) {
  const steps: Step[] = [
    {
      key: "lab",
      title: tr("sim3dTutLabTitle", "Bem-vindo ao laboratório"),
      body: tr("sim3dTutLabBody", "Este tutorial usa uma cidade de exemplo. Nada aqui grava na sua conta, disputa o ranking ou mexe na temporada de verdade."),
    },
    {
      key: "hud",
      title: tr("sim3dTutHudTitle", "O painel do mandato"),
      body: tr(
        "sim3dTutHudBody",
        "No topo ficam o mês, o caixa, a popularidade, a confiança e o ranking. Caixa é o dinheiro em conta do mandato. PIB é o tamanho da economia da cidade: não é dinheiro da prefeitura.",
      ),
    },
    {
      key: "hospital",
      title: tr("sim3dTutHospitalTitle", "Visite o hospital"),
      body: tr("sim3dTutHospitalBody", "Toque no prédio do hospital na cidade, ou em Hospital na lista de locais."),
      action: { label: tr("sim3dTutHospitalGo", "Ir ao hospital"), run: () => onGo("hospital") },
      done: selected === "hospital",
    },
    {
      key: "demanda",
      title: tr("sim3dTutDemandTitle", "Leia a demanda"),
      body: tr(
        "sim3dTutDemandBody",
        "Cada indicador traz a cor (verde, amarelo, vermelho), a fonte e o período do dado. Cinza quer dizer sem dado oficial: não pontua e o jogo não inventa número.",
      ),
    },
    {
      key: "verba",
      title: tr("sim3dTutBudgetTitle", "Aloque a verba"),
      body: tr("sim3dTutBudgetBody", "Marque uma ação do hospital e toque em Simular 12 meses. A prévia mostra nota, caixa e indicadores, e não grava nada."),
    },
    {
      key: "documento",
      title: tr("sim3dTutDocTitle", "Gere o documento"),
      body: tr(
        "sim3dTutDocBody",
        "Com a ação marcada, toque em Escrever projeto de lei (ou Assinar portaria). Revise a folha e protocole: o carimbo confirma o envio à Câmara.",
      ),
      done: docOpen,
    },
    {
      key: "votacao",
      title: tr("sim3dTutVoteTitle", "Acompanhe a votação"),
      body: tr("sim3dTutVoteBody", "Na Câmara ficam a pauta, o parecer, as emendas e o resultado do voto da sua proposta."),
      action: { label: tr("sim3dTutVoteGo", "Ir à Câmara"), run: () => onGo("legislativo") },
      done: selected === "legislativo",
    },
    {
      key: "retorno",
      title: tr("sim3dTutDayTitle", "Veja o retorno"),
      body: tr("sim3dTutDayBody", "À meia-noite o relógio do jogo anda cerca de um mês e meio. O cartão do dia seguinte mostra o que mudou e por quê."),
      action: { label: tr("sim3dTutDayGo", "Ver o dia seguinte"), run: onOpenDay },
    },
    {
      key: "fim",
      title: tr("sim3dTutEndTitle", "Pronto para governar"),
      body: tr("sim3dTutEndBody", "No jogo de verdade você governa uma cópia da sua cidade, partindo dos números oficiais dela. Saia do laboratório para começar."),
    },
  ]
  const s = steps[Math.min(step, steps.length - 1)]
  const last = step >= steps.length - 1

  // passo concluído pela própria ação do jogador: avança sozinho
  useEffect(() => {
    if (!s.done) return
    const t = window.setTimeout(() => setStep(step + 1), 700)
    return () => window.clearTimeout(t)
  }, [s.done, step, setStep])

  const next = () => {
    cue("step")
    if (last) onExit()
    else setStep(step + 1)
  }

  return (
    <aside
      className={`${PANEL} pointer-events-auto absolute bottom-32 left-2 z-40 w-[min(92vw,340px)] p-3 text-xs md:bottom-auto md:left-16 md:top-36`}
      aria-live="polite"
      aria-label={tr("sim3dTutAria", "Tutorial em laboratório")}
      data-sim3d="tutorial"
      data-step={s.key}
    >
      <div className="mb-1 flex items-center gap-1.5">
        <span className="fl-sharp flex items-center gap-1 border border-[#0B0B0D] bg-[#7F8C8D] px-1.5 text-[9px] font-black uppercase text-[#0B0B0D]" data-sim3d="lab-badge">
          <FlaskConical className="h-2.5 w-2.5" /> {tr("sim3dLab", "Laboratório")}
        </span>
        <span className="text-[10px] font-bold opacity-70">
          {step + 1}/{steps.length}
        </span>
        <button
          type="button"
          onClick={onExit}
          aria-label={tr("sim3dTutExit", "Sair do laboratório")}
          className="fl-sharp ml-auto border border-[#0B0B0D] p-0.5 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#F2B705]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <p className="flex items-center gap-1 text-sm font-black">
        <GraduationCap className="h-4 w-4 shrink-0" style={{ color: GOLD }} /> {s.title}
      </p>
      <p className="mt-1 opacity-90">{s.body}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {s.action && (
          <button
            type="button"
            onClick={() => {
              cue("step")
              s.action!.run()
            }}
            data-sim3d="tutorial-action"
            className="fl-sharp border-2 border-[#0B0B0D] bg-[#F5F1E8] px-2.5 py-1 font-extrabold text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D]"
          >
            {s.action.label}
          </button>
        )}
        <button
          type="button"
          onClick={next}
          data-sim3d="tutorial-next"
          className="fl-sharp border-2 border-[#0B0B0D] px-2.5 py-1 font-extrabold text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D]"
          style={{ background: GOLD }}
        >
          {last ? tr("sim3dTutExit", "Sair do laboratório") : step === 0 ? tr("sim3dTutStart", "Começar") : tr("sim3dTutNext", "Próximo")}
        </button>
        {step > 0 && !last && (
          <button type="button" onClick={() => setStep(step - 1)} className="fl-sharp border border-[#0B0B0D] px-2 py-1 font-bold hover:bg-white/10">
            {tr("sim3dTutBack", "Voltar")}
          </button>
        )}
      </div>
    </aside>
  )
}
