"use client"

// /politica/simulador — "Freelandoo — Simulador de Governo", nível Prefeito.
//
// A tela só DESENHA e manda decisões: quem joga os meses é o backend (relógio
// preguiçoso + tique de 10 min), com o modelo público `/simulator/model`.
// Decisões valem a partir do próximo mês. O jogo NUNCA escreve no
// observatório (dados oficiais ≠ dados de jogo).

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { AlertCircle, ArrowDown, ArrowUp, Gamepad, Loader2, LogIn, Minus, Siren } from "lucide-react"
import { useMeProfile } from "@/hooks/use-me-profile"
import { useFeatureStrict } from "@/components/feature-flags/FeatureFlagsProvider"
import dynamic from "next/dynamic"
import { useLocale, useTranslations } from "@/components/i18n/I18nProvider"
import { getPublicBackendUrl } from "@/lib/backend-public"
import { postProposal } from "@/features/simulador-3d/api"
import type { Proposal } from "@/features/simulador-3d/types"
import { roleLabel } from "@/features/simulador-3d/ui/CareerCard"
import { PoliticaShell } from "../_components/politica-shell"
import { PoliticaHeadcard } from "../_components/politica-headcard"
import { NoCityBox } from "../_components/no-city-box"
import {
  politicsApi,
  type ResidenceState,
  type SimDecisions,
  type SimEventOption,
  type SimIndicator,
  type SimMe,
  type SimRole,
  type SimModel,
  type SimSession,
} from "../_components/politica-api"
import { CARD, GOLD, STEEL, StateBox, StatusDot, brlCompact, fmtValue, type StatusColor } from "../_components/politica-ui"

type Tr = (key: string, fallback: string) => string

// Cidade 3D (flag global `politics_sim_3d`): o Babylon só baixa nesta rota e só
// com a flag ligada. Flag desligada = a tela de sempre, intacta (o "modo lista").
const ProposalModal = dynamic(() => import("@/features/simulador-3d/ui/ProposalModal").then((m) => m.ProposalModal), { ssr: false })
const Sim3dView = dynamic(() => import("@/features/simulador-3d/Sim3dView").then((m) => m.Sim3dView), { ssr: false })
// Vitrine do design system RPG (só em desenvolvimento, `?ds=1`).
const DsShowcase = dynamic(() => import("@/features/simulador-3d/rpg/DsShowcase").then((m) => m.DsShowcase), { ssr: false })

export default function PoliticaSimuladorPage() {
  const flag3d = useFeatureStrict("politics_sim_3d")
  const [devFixture, setDevFixture] = useState(false)
  const [lista, setLista] = useState(false)
  const [ds, setDs] = useState(false)
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search)
    if (process.env.NODE_ENV !== "production" && sp.has("fixture")) setDevFixture(true)
    if (process.env.NODE_ENV !== "production" && sp.get("ds") === "1") setDs(true)
    if (sp.get("modo") === "lista") setLista(true)
  }, [])
  if (ds) return <DsShowcase />
  if ((flag3d || devFixture) && !lista) return <Sim3dView onListMode={() => setLista(true)} />
  return <SimuladorLista />
}
type Labels = Record<string, { label: string; unit: string }>

const ENV_ORDER = ["educacao", "saude", "saneamento", "seguranca", "transporte", "assistencia", "economia", "obras", "maquina"]
const ENV_PT: Record<string, string> = {
  educacao: "Educação",
  saude: "Saúde",
  saneamento: "Saneamento",
  seguranca: "Segurança",
  transporte: "Transporte",
  assistencia: "Assistência social",
  economia: "Desenvolvimento econômico",
  obras: "Obras e investimento",
  maquina: "Máquina pública",
}
const PROG_PT: Record<string, [string, string]> = {
  creche_mutirao: ["Mutirão de creches", "Abre vagas de creche em seis meses de obra."],
  busca_ativa: ["Busca ativa escolar", "Equipes vão atrás de quem largou a escola."],
  saude_familia: ["Saúde da Família", "Mais equipes de atenção básica nos bairros."],
  concessao_esgoto: ["Concessão do esgoto", "Uma empresa assume o esgoto e paga outorga à prefeitura."],
  guarda_iluminacao: ["Guarda + iluminação", "Guarda municipal nas ruas e luz nos pontos escuros."],
  corredor_onibus: ["Corredor de ônibus", "Obra longa que encurta a viagem e ajuda a economia."],
  incentivo_iss: ["Incentivo de ISS", "Desconto de ISS para atrair empresas: arrecada menos, emprega mais."],
  regularizacao: ["Regularização fundiária", "Dá escritura a quem mora em área irregular; arrecada IPTU depois."],
}
const EV_PT: Record<string, string> = {
  enchente: "Enchente",
  queda_repasse: "Queda no repasse federal",
  greve_professores: "Greve de professores",
  surto_dengue: "Surto de dengue",
  crise_economica: "Crise econômica",
  fabrica_nova: "Fábrica quer se instalar",
  onda_violencia: "Onda de violência",
  seca: "Seca",
  verba_extra: "Verba extra",
  escandalo_contrato: "Escândalo em contrato",
}
const OPT_PT: Record<string, string> = {
  enchente_adiar: "Adiar a reconstrução",
  enchente_reconstruir: "Reconstruir já",
  queda_repasse_absorver: "Absorver no caixa",
  queda_repasse_endividar: "Pegar empréstimo",
  greve_professores_negociar: "Negociar sem reajuste",
  greve_professores_reajuste: "Dar reajuste",
  surto_dengue_nada: "Não fazer nada",
  surto_dengue_mutirao: "Mutirão contra o mosquito",
  crise_economica_austeridade: "Apertar o cinto",
  crise_economica_estimulo: "Estimular a economia",
  fabrica_nova_recusar: "Recusar",
  fabrica_nova_incentivar: "Dar incentivo",
  onda_violencia_nada: "Não fazer nada",
  onda_violencia_forca_tarefa: "Força-tarefa",
  seca_nada: "Não fazer nada",
  seca_carro_pipa: "Carros-pipa",
  verba_extra_caixa: "Guardar no caixa",
  verba_extra_obras: "Gastar em obras",
  escandalo_contrato_ignorar: "Abafar",
  escandalo_contrato_auditoria: "Mandar auditar",
}
const COMP_PT: Record<string, string> = {
  educacao: "Educação",
  saude: "Saúde",
  seguranca: "Segurança",
  saneamento: "Saneamento",
  emprego_renda: "Emprego e renda",
  crescimento_economico: "Crescimento econômico",
  produtividade: "Produtividade",
  sustentabilidade_fiscal: "Contas em dia",
  capacidade_investimento: "Capacidade de investir",
  reducao_pobreza: "Redução da pobreza",
}
const PEN_PT: Record<string, string> = {
  piso_educacao: "Educação abaixo do piso",
  piso_saude: "Saúde abaixo do piso",
  pessoal_rcl: "Folha acima do limite",
  deficit: "Déficit acima do limite",
  imprevisto: "Escândalo abafado",
}

const round1 = (v: number) => Math.round(v * 10) / 10
const sumShares = (s: Record<string, number>) => Object.values(s).reduce((a, v) => a + v, 0)

/** Cor do valor atual pela mesma regra do observatório. */
function colorOf(v: number | null, ind: SimIndicator): StatusColor {
  if (v == null) return "gray"
  const { green, yellow } = ind.rule
  if (ind.direction === "lower") return v <= green ? "green" : v <= yellow ? "yellow" : "red"
  return v >= green ? "green" : v >= yellow ? "yellow" : "red"
}

function draftOf(s: SimSession): SimDecisions {
  const shares: Record<string, number> = {}
  for (const [k, v] of Object.entries(s.decisions.shares)) shares[k] = round1(v)
  return { shares, taxDelta: s.decisions.taxDelta, programs: [...s.decisions.programs].sort(), eventChoice: null }
}

// Slider sem canto arredondado: trilho reto e polegar quadrado (o nativo é redondo).
const SLIDER =
  "h-3 w-full cursor-pointer appearance-none border-2 border-[#0B0B0D] bg-[#0D1520] disabled:cursor-not-allowed disabled:opacity-60 " +
  "[&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#0B0B0D] [&::-webkit-slider-thumb]:bg-[#F2B705] " +
  "[&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:rounded-none [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#0B0B0D] [&::-moz-range-thumb]:bg-[#F2B705]"

const BTN = "inline-flex items-center gap-2 border-2 border-[#0B0B0D] font-extrabold uppercase tracking-[0.12em] shadow-[3px_3px_0_0_#0B0B0D] disabled:opacity-50"

/** A11: quem ganhou cargo (promoção, mandato anterior, ex-presidente) escolhe com que cargo joga; pode descer. */
function RolePicker({ role, picked, onPick, tr }: { role: NonNullable<SimMe["role"]>; picked: SimRole; onPick: (r: SimRole) => void; tr: Tr }) {
  const why =
    role.granted?.by === "promocao"
      ? tr("simRoleByPromo", "Você foi promovido(a) no fecho da temporada passada.")
      : role.granted?.by === "ex_presidente"
        ? tr("simRoleByExPres", "Depois da Presidência, você volta ao grupo de governadores com o título.")
        : role.granted?.by === "mandato_anterior"
          ? tr("simRoleByPrev", "O cargo acumula: você governou na temporada passada.")
          : null
  return (
    <fieldset className="mt-4 space-y-2" data-sim3d="role-picker">
      <legend className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#F2B705]">{tr("simRolePick", "Com que cargo você joga")}</legend>
      {why && <p className="text-sm text-[#C9D2DD]">{why}</p>}
      <div className="flex flex-wrap gap-2">
        {role.available.map((r) => (
          <label
            key={r}
            className={`fl-sharp flex cursor-pointer items-center gap-2 border-2 px-3 py-1.5 text-sm font-extrabold ${picked === r ? "border-[#F2B705] bg-[#F2B705]/10" : "border-[#0B0B0D] bg-white/5"}`}
          >
            <input type="radio" name="sim-role" checked={picked === r} onChange={() => onPick(r)} className="accent-[#F2B705]" />
            {roleLabel(tr, r)}
            {r !== "prefeito" && role.ente && r === role.granted?.role && <span className="text-xs font-bold opacity-70">· {role.ente.label}</span>}
          </label>
        ))}
      </div>
      <p className="text-[12px] text-[#C9D2DD]">
        {tr("simRoleNote", "Governador(a) e Presidente jogam com os números oficiais do próprio ente (SICONFI). O que não tem base oficial fica cinza e não pontua.")}
      </p>
    </fieldset>
  )
}

function SimuladorLista() {
  const tr = useTranslations("Politica") as Tr
  const { perfil } = useMeProfile()
  const [me, setMe] = useState<SimMe | null>(null)
  const [model, setModel] = useState<SimModel | null>(null)
  const [labels, setLabels] = useState<Labels>({})
  const [residence, setResidence] = useState<ResidenceState | null>(null)
  const [error, setError] = useState<{ msg: string; status?: number } | null>(null)
  const [enrolling, setEnrolling] = useState(false)
  const [enrollError, setEnrollError] = useState<{ msg: string; code?: string } | null>(null)
  // A11: cargo escolhido na inscrição (null = o padrão da temporada)
  const [pickedRole, setPickedRole] = useState<SimRole | null>(null)

  useEffect(() => {
    let cancelled = false
    politicsApi.simModel().then((m) => !cancelled && setModel(m)).catch(() => {})
    politicsApi
      .simMe()
      .then((d) => {
        if (cancelled) return
        setMe(d)
        if (!d.session && !d.can_enroll) politicsApi.myResidence().then((r) => !cancelled && setResidence(r)).catch(() => {})
      })
      .catch((e: Error & { status?: number }) => !cancelled && setError({ msg: e?.message || String(e), status: e?.status }))
    return () => {
      cancelled = true
    }
  }, [])

  // Rótulos e unidades dos indicadores vêm do status da cidade (catálogo).
  const cod = me?.session?.cod_municipio
  useEffect(() => {
    if (!cod) return
    let cancelled = false
    politicsApi
      .municipio(cod)
      .then((st) => {
        if (cancelled) return
        const out: Labels = {}
        for (const a of st.areas) for (const i of a.indicators) out[i.key] = { label: i.label, unit: i.unit }
        setLabels(out)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [cod])

  const enroll = async () => {
    setEnrolling(true)
    setEnrollError(null)
    const role = pickedRole ?? me?.role?.default ?? null
    try {
      setMe(await politicsApi.simEnroll(me?.role && role ? role : undefined))
    } catch (e) {
      const err = e as Error & { status?: number }
      const higher = role != null && role !== "prefeito"
      setEnrollError({
        msg: err.message,
        code:
          err.status === 422
            ? higher
              ? "sem_dados_ente"
              : "sem_dados_fiscais"
            : err.status === 409
              ? "sem_cidade"
              : err.status === 503
                ? "siconfi_indisponivel"
                : undefined,
      })
    } finally {
      setEnrolling(false)
    }
  }

  return (
    <PoliticaShell>
      <PoliticaHeadcard perfil={perfil} title={tr("pillSimulador", "Simulador")} backHref="/politica" active="simulador" />
      <section className="mx-auto mt-8 w-full max-w-5xl space-y-5 px-3 pb-16 md:px-10">
        <div className={`${CARD} p-4 md:p-5`}>
          <span
            className="inline-block -rotate-1 border-2 border-[#0B0B0D] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.18em]"
            style={{ background: GOLD, color: "#0B0B0D" }}
          >
            {me ? `${tr("simSeason", "Temporada")} ${me.season.id}` : tr("simLevel_prefeito", "Prefeito virtual")}
          </span>
          <h2 className="fl-display mt-3 text-3xl leading-none md:text-4xl">{tr("simName", "Freelandoo — Simulador de Governo")}</h2>
          <p className="mt-2 text-sm text-[#C9D2DD]">
            {tr(
              "simIntro2",
              "Você governa uma cópia da sua cidade, partindo dos números oficiais dela. A temporada dura um mês do calendário e vale 48 meses de mandato: a cada dia o relógio anda cerca de um mês e meio. A nota é o quanto a cidade melhorou desde o retrato."
            )}
          </p>
        </div>

        {error ? (
          error.status === 401 ? (
            <StateBox
              icon={<LogIn className="h-6 w-6" />}
              title={tr("simLoginTitle", "Entre para jogar.")}
              desc={tr("simLoginDesc", "O simulador guarda a sua temporada na sua conta.")}
              accent={STEEL}
              action={
                <Link href="/login?next=/politica/simulador" className={`${BTN} px-4 py-2 text-xs`} style={{ background: GOLD, color: "#0B0B0D" }}>
                  {tr("loginCta", "Entrar")}
                </Link>
              }
            />
          ) : (
            <StateBox icon={<AlertCircle className="h-6 w-6" />} title={tr("loadFailedTitle", "Não deu pra carregar.")} desc={error.msg} accent={STEEL} />
          )
        ) : !me ? (
          <div className="h-40 animate-pulse border-2 border-[#F5F1E8]/10 bg-[#111A26]" />
        ) : !me.session ? (
          me.can_enroll && me.starting_municipio ? (
            <div className={`${CARD} p-4 md:p-5`}>
              <h3 className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#F2B705]">{tr("simStart", "Onde você começa")}</h3>
              <p className="fl-display mt-2 text-2xl">
                {me.starting_municipio.nome} · {me.starting_municipio.uf}
              </p>
              <p className="mt-1 text-sm text-[#C9D2DD]">
                {tr(
                  "simEnrollDesc",
                  "Ao se inscrever, o jogo tira um retrato dos números oficiais da cidade e você assume a prefeitura. Quem entra no meio da temporada começa no mês do calendário, com os meses passados jogados no orçamento do retrato."
                )}
              </p>
              {enrollError && (
                <p className="mt-3 border-l-4 pl-3 text-sm" style={{ borderColor: "#EF4444" }} role="alert">
                  {enrollError.code === "sem_dados_fiscais"
                    ? tr(
                        "simNoFiscal",
                        "Sua cidade ainda não tem receita ou população publicada, então não dá para montar o orçamento dela. Tente de novo quando o observatório tiver esses dados."
                      )
                    : enrollError.code === "sem_dados_ente"
                      ? tr("simNoEnte", "O ente do cargo não tem população ou receita publicada no SICONFI. Jogue como prefeito(a) enquanto o dado não sai.")
                      : enrollError.code === "siconfi_indisponivel"
                        ? tr("simSiconfiDown", "O SICONFI não respondeu agora. Tente de novo em alguns minutos.")
                        : enrollError.msg}
                </p>
              )}
              {me.role && me.role.available.length > 1 && (
                <RolePicker role={me.role} picked={pickedRole ?? me.role.default} onPick={setPickedRole} tr={tr} />
              )}
              <button type="button" onClick={enroll} disabled={enrolling} className={`${BTN} mt-4 px-5 py-2.5 text-sm`} style={{ background: GOLD, color: "#0B0B0D" }}>
                {enrolling && <Loader2 className="h-4 w-4 animate-spin" />}
                {(pickedRole ?? me.role?.default ?? "prefeito") === "governador"
                  ? tr("simEnrollGov", "Assumir o governo do estado")
                  : (pickedRole ?? me.role?.default) === "presidente"
                    ? tr("simEnrollPres", "Assumir a Presidência")
                    : tr("simEnroll", "Assumir a prefeitura")}
              </button>
            </div>
          ) : (
            <NoCityBox state={residence} />
          )
        ) : (
          <Game key={me.session.id} session={me.session} model={model} labels={labels} tr={tr} onUpdate={setMe} />
        )}

        <p className="flex items-start gap-2 border-l-4 pl-3 text-[12px] text-[#C9D2DD]" style={{ borderColor: GOLD }}>
          <Gamepad className="mt-0.5 h-4 w-4 shrink-0" />
          {tr(
            "simDisclaimer",
            "O jogo nunca altera os dados oficiais do observatório, e a classificação do jogo não comprova competência na gestão pública real."
          )}
        </p>
      </section>
    </PoliticaShell>
  )
}

function Game({
  session,
  model,
  labels,
  tr,
  onUpdate,
}: {
  session: SimSession
  model: SimModel | null
  labels: Labels
  tr: Tr
  onUpdate: (m: SimMe) => void
}) {
  const locale = useLocale()
  const [draft, setDraft] = useState<SimDecisions>(() => draftOf(session))
  const [saving, setSaving] = useState(false)
  const [saveMsg, setSaveMsg] = useState<{ ok: boolean; msg: string } | null>(null)
  const [answering, setAnswering] = useState<string | null>(null)
  // Do modelo 2027.2 em diante, mudar orçamento, imposto ou programa é proposta à Câmara
  // (o PUT de decisões só aceita a resposta de imprevisto).
  const modelVersion = (session as SimSession & { model_version?: string }).model_version
  const viaCamara = !!modelVersion && modelVersion !== "2027.1"
  const [docs, setDocs] = useState<Proposal[]>([])

  const ended = session.month >= session.months
  const base = session.budget
  const receita = useMemo(() => {
    const k = ENV_ORDER.find((x) => base[x]?.share > 0)
    return k ? base[k].annual / (base[k].share / 100) : 0
  }, [base])
  const labelOf = useCallback((k: string) => labels[k]?.label || k, [labels])
  const nf = useCallback((v: number, d = 1) => new Intl.NumberFormat(locale, { maximumFractionDigits: d }).format(v), [locale])

  const saved = useMemo(() => draftOf(session), [session])
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)
  const total = sumShares(draft.shares)
  const maqMin = base.maquina.share * (model?.limits.maquinaMinOfBase ?? 0.5)
  const maqEff = base.maquina.share * (model?.limits.maquinaEfficiencyOfBase ?? 0.7)
  const floors = model?.floors ?? { educacao: 25, saude: 15 }
  const floorOf = (k: string) => (k in floors ? Math.min(floors[k], base[k].share) : null)
  const invalid =
    total > 110 + 1e-9
      ? tr("simErrTotal", "O orçamento passa de 110% da receita.")
      : draft.shares.maquina < maqMin - 1e-9
        ? tr("simErrMaquina", "A máquina pública não pode cair abaixo da metade do retrato.")
        : null

  const sendToCouncil = async () => {
    const shares: Record<string, number> = {}
    for (const [k, v] of Object.entries(draft.shares)) if (v !== saved.shares[k]) shares[k] = v
    const on = draft.programs.filter((k) => !saved.programs.includes(k))
    const off = saved.programs.filter((k) => !draft.programs.includes(k))
    const pl = {
      ...(draft.taxDelta !== saved.taxDelta ? { taxDelta: draft.taxDelta } : {}),
      ...(on.length ? { programs: on } : {}),
      ...(off.length ? { programs_off: off } : {}),
    }
    const made: Proposal[] = []
    if (Object.keys(shares).length) made.push(await postProposal({ kind: "orcamento", sector: "administracao", changes: { shares } }, null))
    if (Object.keys(pl).length) made.push(await postProposal({ kind: "pl", sector: "administracao", changes: pl }, null))
    setDocs(made)
  }
  const nextDoc = (protocolled: boolean) => {
    setDocs((d) => {
      const rest = d.slice(1)
      if (!rest.length) {
        setDraft(saved)
        setSaveMsg({
          ok: true,
          msg: protocolled
            ? tr("simCouncilSent", "Protocolado. A Câmara vota na primeira meia-noite depois de hoje; o resultado aparece amanhã.")
            : tr("simCouncilDraft", "Rascunho guardado. Protocole quando quiser, pela Câmara na cidade 3D ou enviando de novo."),
        })
      }
      return rest
    })
  }

  const save = async () => {
    setSaving(true)
    setSaveMsg(null)
    try {
      if (viaCamara) {
        await sendToCouncil()
        return
      }
      const r = await politicsApi.simDecide({ ...draft, eventChoice: session.decisions.eventChoice ?? null })
      onUpdate(r)
      if (r.session) setDraft(draftOf(r.session))
      setSaveMsg({ ok: true, msg: tr("simSaved", "Decisões salvas. Valem a partir do próximo mês.") })
    } catch (e) {
      setSaveMsg({ ok: false, msg: e instanceof Error ? e.message : String(e) })
    } finally {
      setSaving(false)
    }
  }

  const answer = async (opt: string) => {
    setAnswering(opt)
    setSaveMsg(null)
    try {
      // A resposta vai com as decisões JÁ salvas: o rascunho do orçamento fica como está.
      onUpdate(await politicsApi.simDecide({ ...saved, eventChoice: opt }))
    } catch (e) {
      setSaveMsg({ ok: false, msg: e instanceof Error ? e.message : String(e) })
    } finally {
      setAnswering(null)
    }
  }

  const setShare = (k: string, v: number) => setDraft((d) => ({ ...d, shares: { ...d.shares, [k]: round1(v) } }))
  const toggleProgram = (k: string) =>
    setDraft((d) => ({ ...d, programs: d.programs.includes(k) ? d.programs.filter((p) => p !== k) : [...d.programs, k].sort() }))

  const res = session.result
  const pend = session.pending_event

  return (
    <>
      {docs[0] && (
        <div className="fixed inset-0 z-50">
          <ProposalModal
            key={docs[0].id}
            proposal={docs[0]}
            fixture={null}
            onClose={() => nextDoc(false)}
            onChanged={() => {}}
            onProtocolled={() => nextDoc(true)}
            tr={tr}
          />
        </div>
      )}
      {/* ── Painel ─────────────────────────────────────────────── */}
      <div className={`${CARD} grid gap-4 p-4 md:grid-cols-[minmax(180px,auto)_1fr] md:p-5`}>
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#F2B705]">
            {session.municipio.nome} · {session.municipio.uf}
          </p>
          <p className="fl-display mt-2 text-5xl leading-none" style={{ color: res.score >= 0 ? "#22C55E" : "#EF4444" }}>
            {res.score > 0 ? "+" : ""}
            {nf(res.score, 2)}
          </p>
          <p className="mt-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#9AA6B5]">{tr("simScore", "Nota")}</p>
          <div className="mt-3 h-2 w-full border-2 border-[#0B0B0D] bg-[#0D1520]">
            <div className="h-full" style={{ width: `${(session.month / session.months) * 100}%`, background: GOLD }} />
          </div>
          <p className="mt-1 text-sm font-extrabold">
            {tr("simMonth", "Mês")} {session.month}/{session.months}
          </p>
          <p className="text-[11px] text-[#9AA6B5]">
            {ended
              ? tr("simEnded", "Mandato encerrado nesta temporada.")
              : tr("simTarget", "O calendário pede o mês {m}; o relógio anda sozinho.").replace("{m}", String(session.target_month))}
          </p>
          {res.penalty > 0 && (
            <p className="mt-2 text-[11px] text-[#FCA5A5]">
              {tr("simPenaltyLine", "Evolução {g} − penalidades {p}").replace("{g}", nf(res.gross, 2)).replace("{p}", nf(res.penalty, 0))}
            </p>
          )}
        </div>
        <div>
          <h3 className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#F2B705]">{tr("simComponents", "De onde vem a nota")}</h3>
          <ul className="mt-2 grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
            {Object.entries(res.components).map(([k, v]) => (
              <li key={k} className="flex items-center justify-between gap-2 border-b border-[#F5F1E8]/10 pb-1 text-sm">
                <span>
                  {tr(`simComp_${k}`, COMP_PT[k] || k)}
                  {model?.score_weights[k] != null && <span className="ml-1 text-[10px] text-[#9AA6B5]">({nf(model.score_weights[k] * 100, 0)}%)</span>}
                </span>
                {v == null ? (
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#9AA6B5]">{tr("simNoData", "sem dado")}</span>
                ) : (
                  <Delta v={v} fmt={(x) => nf(x, 2)} />
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-[#9AA6B5]">
            {tr("simComponentsHint", "Em faixas da regra: +1 = andou, no sentido bom, a distância entre o amarelo e o verde.")}
          </p>
        </div>
      </div>

      {/* ── Imprevisto pendente ─────────────────────────────────── */}
      {pend && !ended && (
        <div className={`${CARD} border-l-8 p-4 md:p-5`} style={{ borderLeftColor: "#EF4444" }}>
          <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.18em] text-[#FCA5A5]">
            <Siren className="h-4 w-4" />
            {tr("simPending", "Imprevisto no mês {m}").replace("{m}", String(pend.month))}
          </p>
          <p className="fl-display mt-2 text-2xl">{tr(`simEv_${pend.key}`, EV_PT[pend.key] || pend.key)}</p>
          <p className="mt-1 text-sm text-[#C9D2DD]">{tr("simPendingHint", "Escolha a resposta até o próximo mês. Sem resposta, vale a primeira opção.")}</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {pend.options.map((o, i) => {
              const def = model?.events.find((e) => e.key === pend.key)?.options.find((x) => x.key === o)
              const picked = session.decisions.eventChoice
              const chosen = picked === o || (picked == null && i === 0)
              return (
                <button
                  key={o}
                  type="button"
                  disabled={!!answering}
                  onClick={() => answer(o)}
                  aria-pressed={picked === o}
                  className="border-2 border-[#0B0B0D] p-3 text-left shadow-[3px_3px_0_0_#0B0B0D] disabled:opacity-60"
                  style={{ background: chosen ? GOLD : "#0D1520", color: chosen ? "#0B0B0D" : "#F5F1E8" }}
                >
                  <span className="flex items-center gap-2 text-sm font-extrabold">
                    {answering === o && <Loader2 className="h-4 w-4 animate-spin" />}
                    {tr(`simEvOpt_${pend.key}_${o}`, OPT_PT[`${pend.key}_${o}`] || o)}
                  </span>
                  <span className="mt-1 block text-[11px] opacity-80">
                    {picked == null && i === 0 ? `${tr("simDefault", "Padrão")} · ` : picked === o ? `${tr("simChosen", "Sua resposta")} · ` : ""}
                    {def ? optionSummary(def, tr, labelOf, nf) : ""}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* ── Orçamento ───────────────────────────────────────────── */}
      <div className={`${CARD} p-4 md:p-5`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#F2B705]">{tr("simBudget", "Orçamento (% da receita)")}</h3>
          <span className="text-[11px] text-[#9AA6B5]">
            {tr("simRevenue", "Receita do retrato")}: {brlCompact(receita, locale)}/{tr("simYear", "ano")}
          </span>
        </div>
        <p className="mt-1 flex flex-wrap gap-x-4 text-[11px] text-[#9AA6B5]">
          <span>
            <span className="mr-1 inline-block h-2 w-0.5 align-middle" style={{ background: "#7FA7D9" }} />
            {tr("simLegendPortrait", "retrato da cidade")}
          </span>
          <span>
            <span className="mr-1 inline-block h-2 w-0.5 align-middle" style={{ background: "#EF4444" }} />
            {tr("simLegendFloor", "piso")}
          </span>
        </p>
        <ul className="mt-3 space-y-3">
          {ENV_ORDER.filter((k) => base[k]).map((k) => {
            const v = draft.shares[k] ?? 0
            const fl = floorOf(k)
            const min = k === "maquina" ? maqMin : null
            const below = (fl != null && v < fl - 1e-9) || (min != null && v < min - 1e-9)
            const diff = v - base[k].share
            return (
              <li key={k}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                  <label htmlFor={`env-${k}`} className="font-extrabold">
                    {tr(`simEnv_${k}`, ENV_PT[k])}
                    {base[k].estimated && (
                      <span className="ml-2 border border-[#9AA6B5] px-1 text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#9AA6B5]">
                        {tr("simEstimated", "estimado")}
                      </span>
                    )}
                  </label>
                  <span className="tabular-nums">
                    <b style={{ color: below ? "#EF4444" : undefined }}>{nf(v)}%</b>{" "}
                    <span className="text-[11px] text-[#9AA6B5]">
                      ({brlCompact((v / 100) * receita, locale)} · {tr("simPortrait", "retrato")} {nf(base[k].share)}%
                      {Math.abs(diff) >= 0.05 ? `, ${diff > 0 ? "+" : ""}${nf(diff)}` : ""})
                    </span>
                  </span>
                </div>
                <div className="relative mt-1">
                  <input
                    id={`env-${k}`}
                    type="range"
                    min={0}
                    max={60}
                    step={0.1}
                    value={v}
                    disabled={ended}
                    onChange={(e) => setShare(k, Number(e.target.value))}
                    className={SLIDER}
                    style={{ background: `linear-gradient(to right, #8A6A00 ${(v / 60) * 100}%, #0D1520 ${(v / 60) * 100}%)` }}
                  />
                  <Tick at={base[k].share} color="#7FA7D9" />
                  {fl != null && <Tick at={fl} color="#EF4444" />}
                  {min != null && <Tick at={min} color="#EF4444" />}
                </div>
                {fl != null && (
                  <p className="text-[11px]" style={{ color: below ? "#FCA5A5" : "#9AA6B5" }}>
                    {tr("simFloorHint", "Piso: {p}% (o menor entre a lei e o retrato). Abaixo dele, 1 ponto de penalidade por mês.").replace("{p}", nf(fl))}
                  </p>
                )}
                {k === "maquina" && (
                  <p className="text-[11px]" style={{ color: below ? "#FCA5A5" : "#9AA6B5" }}>
                    {v < maqEff - 1e-9
                      ? tr("simMaqLow", "Abaixo de 70% do retrato, a prefeitura perde fôlego: os efeitos positivos rendem 70%.")
                      : tr("simMaqHint", "Mínimo de {p}% (metade do retrato). Abaixo de {e}% os efeitos positivos rendem 70%.")
                          .replace("{p}", nf(maqMin))
                          .replace("{e}", nf(maqEff))}
                  </p>
                )}
              </li>
            )
          })}
        </ul>

        <div className="mt-4 border-t-2 border-[#0B0B0D] pt-3">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-extrabold">{tr("simTotal", "Total")}</span>
            <span className="font-extrabold tabular-nums" style={{ color: total > 110 ? "#EF4444" : total > 100 ? "#EAB308" : "#22C55E" }}>
              {nf(total)}% / 110%
            </span>
          </div>
          <div className="relative mt-1 h-3 border-2 border-[#0B0B0D] bg-[#0D1520]">
            <div
              className="h-full"
              style={{ width: `${Math.min(100, (total / 110) * 100)}%`, background: total > 110 ? "#EF4444" : total > 100 ? "#EAB308" : "#22C55E" }}
            />
            <span className="absolute top-0 h-full w-0.5 bg-[#F5F1E8]" style={{ left: `${(100 / 110) * 100}%` }} aria-hidden />
          </div>
          <p className="mt-1 text-[11px] text-[#9AA6B5]">{tr("simTotalHint", "Acima de 100% a cidade gasta mais do que arrecada: o déficit cresce e a dívida também.")}</p>
        </div>

        <div className="mt-4">
          <label htmlFor="tax" className="flex items-baseline justify-between text-sm font-extrabold">
            <span>{tr("simTax", "IPTU e ISS")}</span>
            <span className="tabular-nums">
              {draft.taxDelta > 0 ? "+" : ""}
              {draft.taxDelta}%
            </span>
          </label>
          <input
            id="tax"
            type="range"
            min={-(model?.economy.maxTaxDelta ?? 20)}
            max={model?.economy.maxTaxDelta ?? 20}
            step={1}
            value={draft.taxDelta}
            disabled={ended}
            onChange={(e) => setDraft((d) => ({ ...d, taxDelta: Math.round(Number(e.target.value)) }))}
            className={SLIDER}
          />
          <p className="text-[11px] text-[#9AA6B5]">{tr("simTaxHint", "Subir a alíquota arrecada mais, mas freia um pouco a economia. Baixar faz o contrário.")}</p>
        </div>
      </div>

      {/* ── Programas ───────────────────────────────────────────── */}
      <div>
        <h3 className="mb-3 text-xs font-extrabold uppercase tracking-[0.18em] text-[#F2B705]">{tr("simPrograms", "Programas")}</h3>
        {!model ? (
          <div className="h-24 animate-pulse border-2 border-[#F5F1E8]/10 bg-[#111A26]" />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {model.programs.map((p) => {
              const on = draft.programs.includes(p.key)
              const running = session.programs[p.key]
              const [name, desc] = PROG_PT[p.key] || [p.key, ""]
              return (
                <li key={p.key} className={`${CARD} flex flex-col p-3`} style={on ? { boxShadow: `4px 4px 0 0 ${GOLD}` } : undefined}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-extrabold">{tr(`simProg_${p.key}`, name)}</p>
                      <p className="text-[12px] text-[#C9D2DD]">{tr(`simProgDesc_${p.key}`, desc)}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      aria-label={tr(`simProg_${p.key}`, name)}
                      disabled={ended}
                      onClick={() => toggleProgram(p.key)}
                      className="shrink-0 border-2 border-[#0B0B0D] px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] disabled:opacity-60"
                      style={{ background: on ? GOLD : "#0D1520", color: on ? "#0B0B0D" : "#F5F1E8" }}
                    >
                      {on ? tr("simOn", "Ligado") : tr("simOff", "Desligado")}
                    </button>
                  </div>
                  <dl className="mt-2 grid grid-cols-2 gap-x-3 text-[11px]">
                    <dt className="text-[#9AA6B5]">{tr("simSetup", "Implantação")}</dt>
                    <dd className="text-right tabular-nums">
                      {p.setup ? tr("simSetupVal", "R$ {v}/hab em {m} meses").replace("{v}", nf(p.setup, 0)).replace("{m}", String(p.setupMonths)) : "—"}
                    </dd>
                    <dt className="text-[#9AA6B5]">{tr("simUpkeep", "Manutenção")}</dt>
                    <dd className="text-right tabular-nums">{p.upkeep ? tr("simUpkeepVal", "R$ {v}/hab por mês").replace("{v}", nf(p.upkeep)) : "—"}</dd>
                    {p.cashIn ? (
                      <>
                        <dt className="text-[#9AA6B5]">{tr("simCashIn", "Entrada no caixa")}</dt>
                        <dd className="text-right tabular-nums">R$ {nf(p.cashIn, 0)}/hab</dd>
                      </>
                    ) : null}
                    {p.ownRevenue ? (
                      <>
                        <dt className="text-[#9AA6B5]">{tr("simOwnRevenue", "Arrecadação própria")}</dt>
                        <dd className="text-right tabular-nums">
                          {p.ownRevenue > 0 ? "+" : ""}
                          {nf(p.ownRevenue * 100)}%
                        </dd>
                      </>
                    ) : null}
                  </dl>
                  <ul className="mt-2 space-y-0.5 text-[11px] text-[#C9D2DD]">
                    {p.effects.map((ef) => (
                      <li key={ef.to}>
                        ↑ {labelOf(ef.to)}:{" "}
                        {tr("simEffectVal", "+{b} faixa, começa em {l} meses e chega inteiro em {r}")
                          .replace("{b}", nf(ef.bands))
                          .replace("{l}", String(ef.lag))
                          .replace("{r}", String(ef.lag + ef.ramp))}
                      </li>
                    ))}
                  </ul>
                  {running && (
                    <p className="mt-2 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#7FA7D9]">
                      {running.stop == null
                        ? tr("simRunningSince", "Rodando desde o mês {m}").replace("{m}", String(running.start))
                        : tr("simStoppedAt", "Desligado no mês {m} (o efeito decai devagar)").replace("{m}", String(running.stop))}
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {/* ── Salvar ──────────────────────────────────────────────── */}
      {!ended && (
        <div className={`${CARD} sticky bottom-24 z-10 md:bottom-3 flex flex-wrap items-center justify-between gap-3 p-3`}>
          <p className="text-[12px]" role="status">
            {invalid ? (
              <span className="text-[#FCA5A5]">{invalid}</span>
            ) : saveMsg ? (
              <span style={{ color: saveMsg.ok ? "#86EFAC" : "#FCA5A5" }}>{saveMsg.msg}</span>
            ) : dirty ? (
              tr("simDirty", "Você mudou o plano. Salve para valer a partir do próximo mês.")
            ) : (
              <span className="text-[#9AA6B5]">{tr("simClean", "Plano salvo. O relógio joga os meses com ele.")}</span>
            )}
          </p>
          <div className="flex gap-2">
            {dirty && (
              <button
                type="button"
                onClick={() => {
                  setDraft(saved)
                  setSaveMsg(null)
                }}
                className="border-2 border-[#0B0B0D] bg-[#0D1520] px-3 py-2 text-xs font-extrabold uppercase tracking-[0.12em]"
              >
                {tr("simUndo", "Desfazer")}
              </button>
            )}
            <button type="button" onClick={save} disabled={!dirty || !!invalid || saving} className={`${BTN} px-4 py-2 text-xs`} style={{ background: GOLD, color: "#0B0B0D" }}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {viaCamara ? tr("simSendCouncil", "Enviar à Câmara") : tr("simSave", "Salvar decisões")}
            </button>
          </div>
        </div>
      )}

      {/* ── Indicadores ─────────────────────────────────────────── */}
      <div className={`${CARD} p-4 md:p-5`}>
        <h3 className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#F2B705]">{tr("simIndicators", "Indicadores: retrato × agora")}</h3>
        {session.indicators.length === 0 ? (
          <p className="mt-2 text-sm text-[#C9D2DD]">{tr("simNoIndicators", "A cidade não tem indicadores com regra para andar no jogo.")}</p>
        ) : (
          <ul className="mt-2 divide-y divide-[#F5F1E8]/10">
            {session.indicators.map((i) => {
              const unit = labels[i.key]?.unit || ""
              const imp = res.indicators[i.key]
              return (
                <li key={i.key} className="grid grid-cols-2 items-center gap-x-3 gap-y-1 py-2 text-sm sm:grid-cols-[1fr_10rem_10rem_5rem]">
                  <span className="col-span-2 sm:col-span-1">{labelOf(i.key)}</span>
                  <span className="flex items-center gap-1.5 text-[12px] text-[#9AA6B5]">
                    <StatusDot color={i.color} size="sm" />
                    {tr("simPortrait", "retrato")} {fmtValue(i.start, unit, locale)}
                  </span>
                  <span className="flex items-center gap-1.5 text-[12px]">
                    <StatusDot color={colorOf(i.now, i)} size="sm" />
                    {tr("simNow", "agora")} <b>{fmtValue(i.now, unit, locale)}</b>
                  </span>
                  <span className="col-span-2 text-right sm:col-span-1">
                    {imp != null ? <Delta v={imp} fmt={(x) => nf(x, 2)} /> : <span className="text-[11px] text-[#9AA6B5]">—</span>}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {/* ── Histórico ───────────────────────────────────────────── */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className={`${CARD} p-4`}>
          <h3 className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#F2B705]">{tr("simHistory", "Imprevistos da temporada")}</h3>
          {session.events.length === 0 ? (
            <p className="mt-2 text-sm text-[#9AA6B5]">{tr("simNoEvents", "Nenhum ainda.")}</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {[...session.events].reverse().map((e) => (
                <li key={`${e.month}-${e.key}`} className="flex justify-between gap-2 border-b border-[#F5F1E8]/10 pb-1">
                  <span>
                    <span className="text-[11px] text-[#9AA6B5]">
                      {tr("simMonth", "Mês")} {e.month}
                    </span>{" "}
                    {tr(`simEv_${e.key}`, EV_PT[e.key] || e.key)}
                  </span>
                  <span className="text-right text-[12px] text-[#C9D2DD]">{tr(`simEvOpt_${e.key}_${e.choice}`, OPT_PT[`${e.key}_${e.choice}`] || e.choice)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className={`${CARD} p-4`}>
          <h3 className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#F2B705]">{tr("simPenalties", "Penalidades")}</h3>
          {session.penalties.total === 0 ? (
            <p className="mt-2 text-sm text-[#9AA6B5]">{tr("simNoPenalties", "Nenhuma. As contas estão dentro dos limites.")}</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {Object.entries(session.penalties.kinds).map(([k, n]) => (
                <li key={k} className="flex justify-between gap-2 border-b border-[#F5F1E8]/10 pb-1">
                  <span>{tr(`simPen_${k}`, PEN_PT[k] || k)}</span>
                  <b className="tabular-nums text-[#FCA5A5]">−{n}</b>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-[11px] text-[#9AA6B5]">{tr("simPenaltiesHint", "1 ponto por mês fora do limite: piso de educação e saúde, folha de pessoal e déficit.")}</p>
        </div>
      </div>

      {/* ── Modelo público ──────────────────────────────────────── */}
      {model && (
        <details className={`${CARD} p-4`}>
          <summary className="cursor-pointer text-xs font-extrabold uppercase tracking-[0.18em] text-[#F2B705]">
            {tr("simModel", "Tabela pública do modelo")} · {model.version}
          </summary>
          <p className="mt-2 text-[12px] text-[#C9D2DD]">
            {tr("simModelHint", "Cada linha: quanto gasto extra acumulado (R$ por habitante) move o indicador uma faixa, e com quantos meses de atraso.")}
          </p>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead className="text-[10px] uppercase tracking-[0.12em] text-[#9AA6B5]">
                <tr>
                  <th className="py-1 pr-3">{tr("simModelEnvelope", "Envelope")}</th>
                  <th className="py-1 pr-3">{tr("simModelIndicator", "Indicador")}</th>
                  <th className="py-1 pr-3 text-right">{tr("simModelPerBand", "R$/hab por faixa")}</th>
                  <th className="py-1 text-right">{tr("simModelLag", "Atraso")}</th>
                </tr>
              </thead>
              <tbody>
                {model.relationships.map((r) => (
                  <tr key={`${r.from}-${r.to}`} className="border-t border-[#F5F1E8]/10">
                    <td className="py-1 pr-3">{tr(`simEnv_${r.from}`, ENV_PT[r.from] || r.from)}</td>
                    <td className="py-1 pr-3">{labelOf(r.to)}</td>
                    <td className="py-1 pr-3 text-right tabular-nums">{nf(r.perBand, 0)}</td>
                    <td className="py-1 text-right tabular-nums">
                      {r.lag} {tr("simMonthsShort", "meses")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[12px] text-[#C9D2DD]">
            {tr(
              "simCalibration",
              "Versão inicial de jogo, ainda NÃO calibrada com séries reais: as ordens de grandeza foram escolhidas para que +10% de gasto sustentado por 2 anos mova cerca de 1/3 de faixa."
            )}
          </p>
          <a
            href={`${getPublicBackendUrl()}/politics/simulator/model`}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-block text-[12px] font-extrabold text-[#F2B705] underline"
          >
            {tr("simModelJson", "Ver o modelo inteiro (JSON)")}
          </a>
          <p className="mt-2 break-all text-[10px] text-[#9AA6B5]">
            {tr("simAudit", "Selo de auditoria")}: {res.auditHash}
          </p>
        </details>
      )}
    </>
  )
}

function Tick({ at, color }: { at: number; color: string }) {
  if (!(at >= 0 && at <= 60)) return null
  return <span className="pointer-events-none absolute -bottom-1 h-2 w-0.5" style={{ left: `calc(${(at / 60) * 100}% - 1px)`, background: color }} aria-hidden />
}

function Delta({ v: raw, fmt }: { v: number; fmt: (x: number) => string }) {
  // Abaixo de 0,005 o número arredondado seria "0" ou "-0": mostra 0 neutro.
  const v = Math.abs(raw) < 0.005 ? 0 : raw
  const Icon = v > 0 ? ArrowUp : v < 0 ? ArrowDown : Minus
  const color = v > 0 ? "#22C55E" : v < 0 ? "#EF4444" : "#9AA6B5"
  return (
    <span className="inline-flex items-center gap-0.5 text-[12px] font-extrabold tabular-nums" style={{ color }}>
      <Icon className="h-3 w-3" strokeWidth={3} aria-hidden />
      {v > 0 ? "+" : ""}
      {fmt(v)}
    </span>
  )
}

function optionSummary(o: SimEventOption, tr: Tr, labelOf: (k: string) => string, nf: (v: number, d?: number) => string): string {
  const parts: string[] = []
  if (o.cost) parts.push(tr("simOptCost", "custa R$ {v}/hab").replace("{v}", nf(o.cost, 0)))
  if (o.cashIn) parts.push(tr("simOptCashIn", "entra R$ {v}/hab").replace("{v}", nf(o.cashIn, 0)))
  if (o.debt) parts.push(tr("simOptDebt", "dívida + R$ {v}/hab").replace("{v}", nf(o.debt, 0)))
  if (o.penalty) parts.push(tr("simOptPenalty", "−{v} pontos").replace("{v}", nf(o.penalty, 0)))
  for (const [k, b] of Object.entries(o.shock || {})) parts.push(`${b < 0 ? "↓" : "↑"} ${labelOf(k)}`)
  return parts.length ? parts.join(" · ") : tr("simOptNothing", "sem efeito imediato")
}
