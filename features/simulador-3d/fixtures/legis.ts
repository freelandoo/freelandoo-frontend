// Câmara de mentira para o modo fixture (só fora de produção; importado por
// `import()` dentro do ramo de fixture do api.ts). Imita o formato do contrato
// (A4) para a tela andar sem a API: cria, protocola, retira e aceita emenda.

import type { Proposal, ProposalChanges, ProposalItem, ProposalKind, ProposalList, SectorAction } from "../types"
import pequenaSaude from "./pequena-saude.json"

const HEX = "0123456789abcdef"
function fakeHash(seed: string) {
  let h = 2166136261
  let out = ""
  for (let i = 0; i < 64; i++) {
    for (const ch of seed + i) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
    out += HEX[(h >>> 0) % 16]
  }
  return out
}
const brl = (c: number) => `R$ ${(c / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const ACTIONS = (pequenaSaude as { actions: SectorAction[] }).actions
const SEASON = "2027-01"
const MUNI = "Cidade Pequena (fixture) · SP"
const T0 = Date.parse("2027-01-08T15:00:00-03:00")

function items(c: ProposalChanges): ProposalItem[] {
  const on = (c.actions ?? []).map((k) => ACTIONS.find((a) => a.key === k)!).filter(Boolean)
  const off = (c.actions_off ?? []).map((k) => ACTIONS.find((a) => a.key === k)!).filter(Boolean)
  const it = (a: SectorAction, isOff: boolean): ProposalItem => ({
    key: a.key,
    label: a.label,
    cost_initial_cents: isOff ? 0 : a.cost_initial_cents,
    cost_recurring_cents: isOff ? -a.cost_recurring_cents : a.cost_recurring_cents,
    setup_months: a.setup_months,
    lag_months: a.lag_months,
    requires_law: a.requires_law,
    ...(isOff ? { off: true } : {}),
  })
  return [...on.map((a) => it(a, false)), ...off.map((a) => it(a, true))]
}

let seq = 0
function build(kind: ProposalKind, number: number, c: ProposalChanges, month: number, status: Proposal["status"], at: number): Proposal {
  const its = items(c)
  const on = its.filter((i) => !i.off)
  const off = its.filter((i) => i.off)
  const ci = on.reduce((s, i) => s + i.cost_initial_cents, 0)
  const cm = its.reduce((s, i) => s + i.cost_recurring_cents, 0)
  const code = kind === "ato" ? `PORTARIA nº ${number}/${SEASON}` : kind === "orcamento" ? `PLA nº ${number}/${SEASON}` : `PL nº ${number}/${SEASON}`
  const artigos: { numero: number; texto: string }[] = []
  const art = (t: string) => artigos.push({ numero: artigos.length + 1, texto: t })
  for (const i of on)
    art(`${kind === "ato" ? "Fica determinado" : "Fica o Poder Executivo autorizado a implantar"}: ${i.label}. Custo de implantação ${brl(i.cost_initial_cents)} em ${i.setup_months} mês(es); manutenção ${brl(i.cost_recurring_cents)} por mês; primeiros efeitos em ${i.lag_months} mês(es).`)
  for (const i of off) art(`Fica encerrado(a): ${i.label}, com economia de ${brl(Math.abs(i.cost_recurring_cents))} por mês.`)
  art(kind === "ato" ? "Esta portaria entra em vigor no mês simulado seguinte." : "Esta lei entra em vigor no mês simulado seguinte ao da aprovação.")
  const parts = [
    on.length ? `${kind === "ato" ? "determina" : "autoriza"} ${on.map((i) => i.label.toLowerCase()).join("; ")}` : "",
    off.length ? `encerra ${off.map((i) => i.label.toLowerCase()).join("; ")}` : "",
  ].filter(Boolean)
  const tipo = kind === "ato" ? "Portaria (ato de rotina)" : kind === "orcamento" ? "Projeto de Lei Orçamentária" : "Projeto de Lei"
  const document = {
    selo: "SIMULAÇÃO — documento fictício do Simulador de Governo, sem valor legal",
    tipo,
    codigo: code,
    numero: number,
    revisao: 1,
    casa: kind === "ato" ? null : "Câmara Municipal (simulação)",
    autor: { cargo: "Prefeito(a) virtual", municipio: MUNI },
    temporada: SEASON,
    mes_simulado: month,
    setor: "saude",
    ementa: `${parts.join("; ").replace(/^./, (x) => x.toUpperCase())}.`,
    artigos,
    justificativa: `${tipo} do setor de Saúde. Custo de implantação total ${brl(ci)} e efeito no caixa de ${cm >= 0 ? "−" : "+"}${brl(Math.abs(cm))} por mês. Os efeitos são graduais e dependem do atraso de cada medida; a projeção não é resultado.`,
    valores: { custo_inicial_cents: ci, custo_mensal_cents: cm, itens: its, envelopes: [], tributo: null },
  }
  const hash = fakeHash(code + JSON.stringify(c))
  const iso = new Date(at).toISOString()
  return {
    id: String(++seq),
    number,
    code,
    kind,
    sector: "saude",
    status,
    changes: c,
    document,
    document_hash: hash,
    revision: 1,
    revisions: [{ revision: 1, hash, at: iso }],
    amendment: null,
    opinion: null,
    trail: [
      { from: null, to: "draft", at: iso, month },
      { from: "draft", to: "generated", at: iso, month },
    ],
    cost_initial_cents: ci,
    cost_monthly_cents: cm,
    created_month: month,
    executed_month: null,
    submitted_at: null,
    voted_at: null,
    created_at: iso,
  }
}

const CAP = { cash_cents: 184500000, credit_cents: 96000000, reserved_cents: 0, available_cents: 280500000, committed_before_cents: 0 }

function seed(): Proposal[] {
  seq = 0
  // portaria de rotina, autorizada na hora e em execução
  const a = build("ato", 1, { actions: ["abastecimento"] }, 3, "executing", T0)
  a.opinion = { result: "approved", month: 3, model_version: "2027.2", gates: [], score: null, reasons: ["Ato de rotina dentro da competência do Executivo."], capacity: CAP, route: "ato_rotina", hash: fakeHash("op1") }
  a.executed_month = 3
  a.trail.push({ from: "generated", to: "executing", at: a.created_at, month: 3, note: "ato_rotina" })
  // PL votado e emendado pela Câmara (espera o aceite)
  const b = build("pl", 1, { actions: ["contratar_medicos"] }, 5, "amended", T0 + 864e5 * 2)
  b.submitted_at = b.created_at
  b.voted_at = new Date(T0 + 864e5 * 3).toISOString()
  b.trail.push(
    { from: "generated", to: "submitted", at: b.created_at, month: 5 },
    { from: "submitted", to: "frozen", at: b.voted_at, month: 6 },
    { from: "frozen", to: "validating", at: b.voted_at, month: 6 },
    { from: "validating", to: "amended", at: b.voted_at, month: 6 },
  )
  b.opinion = {
    result: "amended",
    month: 6,
    model_version: "2027.2",
    gates: [
      { code: "competencia", ok: true, message: "Matéria de competência municipal." },
      { code: "conflito", ok: true, message: "Sem conflito com outra proposta em tramitação." },
      { code: "piso_saude", ok: true, message: "Mantém o piso constitucional da saúde (15%)." },
      { code: "piso_educacao", ok: true, message: "Mantém o piso da educação (25%)." },
      { code: "orcamento_valido", ok: true, message: "Envelopes somam até 100% da receita." },
      { code: "caixa", ok: true, message: "Cabe na reserva: caixa + crédito − compromissos." },
    ],
    score: {
      total: 46.2,
      threshold: 50,
      amend_floor: 40,
      components: [
        { key: "viabilidade", value: 58, weight: 0.35, origin: "simulado", why: "O custo mensal cabe, mas aperta a folga do caixa." },
        { key: "magnitude", value: 31, weight: 0.25, origin: "simulado", why: "Mudança grande para um só mês de mandato." },
        { key: "coerencia", value: 64, weight: 0.2, origin: "simulado", why: "Coerente com a lotação do hospital acima da meta." },
        { key: "apoio", value: 30, weight: 0.2, origin: "estimado", why: "Base na Câmara ainda pequena no começo do mandato." },
      ],
    },
    reasons: ["Nota 46,2 ficou entre o piso de emenda (40) e o mínimo de aprovação (50): a Câmara aprovou pela metade."],
    capacity: CAP,
    hash: fakeHash("op2"),
  }
  b.amendment = {
    changes: { actions: ["contratar_medicos"] },
    document: { ...b.document, revisao: 2, emenda_de: b.code, ementa: `${b.document.ementa.replace(/\.$/, "")}, com implantação em duas etapas.` },
    hash: fakeHash("amend2"),
    proposed_at: b.voted_at,
  }
  // PL rejeitado num portão
  const c = build("pl", 2, { actions: ["ampliar_leitos"] }, 4, "rejected", T0 + 864e5)
  c.submitted_at = c.created_at
  c.voted_at = new Date(T0 + 864e5 * 2).toISOString()
  c.trail.push({ from: "generated", to: "submitted", at: c.created_at, month: 4 }, { from: "submitted", to: "rejected", at: c.voted_at, month: 5 })
  c.opinion = {
    result: "rejected",
    month: 5,
    model_version: "2027.2",
    gates: [
      { code: "competencia", ok: true, message: "Matéria de competência municipal." },
      { code: "caixa", ok: false, message: "A obra passa da reserva disponível (caixa + crédito − compromissos)." },
    ],
    score: null,
    reasons: ["Caiu no portão de caixa: não há reserva para a implantação."],
    capacity: { ...CAP, available_cents: 42000000 },
    hash: fakeHash("op3"),
  }
  return [b, c, a]
}

let store: Proposal[] | null = null
const db = () => (store ??= seed())

export function list(): ProposalList {
  const items = [...db()].sort((x, y) => Number(y.id) - Number(x.id))
  const prov = items.filter((p) => p.status === "submitted").reduce((s, p) => s + p.cost_initial_cents, 0)
  return {
    model_version: "2027.2",
    legislative_available: true,
    month: 7,
    items,
    reserve: { cash_cents: CAP.cash_cents, credit_cents: CAP.credit_cents, reserved_cents: 12000000, available_cents: CAP.available_cents - 12000000 - prov, provisional_cents: prov },
  }
}

export function create(kind: ProposalKind, changes: ProposalChanges): Proposal {
  const all = db()
  for (const p of all) if (p.status === "generated" && p.kind === kind) p.status = "cancelled"
  const n = all.filter((p) => p.kind === kind).length + 1
  const p = build(kind, n, changes, 7, "generated", Date.now())
  if (kind === "ato") {
    p.status = "executing"
    p.executed_month = 7
    p.opinion = { result: "approved", month: 7, model_version: "2027.2", gates: [], score: null, reasons: ["Ato de rotina dentro da competência do Executivo."], capacity: CAP, route: "ato_rotina", hash: fakeHash("op" + p.id) }
    p.trail.push({ from: "generated", to: "executing", at: p.created_at, month: 7, note: "ato_rotina" })
  }
  all.push(p)
  return p
}

export function act(id: string, action: "submit" | "withdraw" | "accept-amendment"): Proposal {
  const p = db().find((x) => x.id === id)
  if (!p) throw Object.assign(new Error("Proposta não encontrada."), { status: 404 })
  const at = new Date().toISOString()
  const go = (to: Proposal["status"]) => {
    p.trail.push({ from: p.status, to, at, month: 7 })
    p.status = to
  }
  if (action === "submit" && p.status === "generated") {
    go("submitted")
    p.submitted_at = at
  } else if (action === "withdraw" && ["generated", "submitted"].includes(p.status)) go("cancelled")
  else if (action === "accept-amendment" && p.status === "amended" && p.amendment) {
    go("accepted")
    p.document = p.amendment.document
    p.document_hash = p.amendment.hash
    p.revision = 2
    p.revisions.push({ revision: 2, hash: p.amendment.hash, at })
    p.amendment = { ...p.amendment, accepted_at: at }
  } else throw Object.assign(new Error("Transição inválida."), { status: 409, code: "transicao_invalida" })
  return p
}
