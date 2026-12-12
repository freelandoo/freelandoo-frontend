// Jornal e população de mentira para o modo fixture (B9, formato do contrato A8).
// Moradores citados são fictícios, como no back.

import type { LazerView, NewsEdition, NewsView, PopEvent } from "../types"

const SELO = "SIMULAÇÃO"
const DISCLAIMER = "Jornal fictício do Simulador de Governo. Fatos gerados pelo jogo, sem relação com a cidade real."

const ev = (id: string, kind: PopEvent["kind"], building: PopEvent["building"], title: string, cause: string, status: PopEvent["status"], month: number): PopEvent => ({
  id,
  key: `${kind}:${id}`,
  kind,
  sector: null,
  building,
  priority: kind === "crise" ? 3 : 2,
  title,
  cause,
  status,
  month,
  date: "2027-01-11",
  resolved_month: null,
  resolved_date: null,
  source: { kind: kind === "oportunidade" ? "mercado" : "alerta", ref: id, href: null },
  effects: { popularity: kind === "crise" ? -2.4 : kind === "elogio" ? 1.2 : -0.8, trust: kind === "elogio" ? 0.4 : -0.3 },
  selo: SELO,
})

const OPEN: PopEvent[] = [
  ev("e1", "crise", "hospital", "Fila no pronto-socorro passa de 6 horas", "Leitos lotados há três meses", "aberto", 6),
  ev("e3", "reclamacao", "bairros", "Moradores cobram moradia", "Déficit habitacional subindo desde o mês 5", "aberto", 6),
]
const RECENT: PopEvent[] = [
  ev("e2", "elogio", "escola", "Pais elogiam a volta às aulas", "Evasão escolar voltou ao normal", "informativo", 7),
  ev("e4", "oportunidade", "polo_industrial", "Rota Sul escolhe a cidade para centro de distribuição", "Projeto ganho no mercado de empresas", "informativo", 7),
]

function edition(date: string, month: number, head: string, body: string, pop: number, dpop: number): NewsEdition {
  return {
    selo: SELO,
    disclaimer: DISCLAIMER,
    paper: "Gazeta do Vale",
    date,
    month,
    city: "Cidade Pequena (fixture)",
    headline: { title: head, body, kind: "crise", source: { kind: "proposta", ref: "2", href: null }, event_key: "votacao:2" },
    items: [
      { id: "n1", event_key: "alerta:hospital", kind: "crise", sector: "saude", building: "hospital", priority: 3, title: "Crise: fila no pronto-socorro passa de 6 horas", body: "Leitos lotados há três meses. A prefeitura acompanha o caso.", quote: { npc: "Dona Cida", role: "aposentada", place: "Bairro 3", text: "A gente espera resposta rápida.", ficticio: true }, source: { kind: "alerta", ref: "lotacao", href: null }, month },
      { id: "n2", event_key: "elogio:escola", kind: "elogio", sector: "educacao", building: "escola", priority: 2, title: "Boa notícia: pais elogiam a volta às aulas", body: "A evasão escolar voltou ao normal.", quote: { npc: "Márcio", role: "pai de aluno", place: "Bairro 1", text: "Tem que continuar assim.", ficticio: true }, source: { kind: "alerta", ref: "evasao", href: null }, month },
      { id: "n3", event_key: "mercado:w3", kind: "oportunidade", sector: "industria", building: "polo_industrial", priority: 2, title: "Rota Sul Logística escolhe a cidade", body: "O centro de distribuição regional deve gerar 190 empregos quando operar.", quote: { npc: "Juliana", role: "comerciante", place: "Bairro 2", text: "Se trouxer emprego, é bem-vindo.", ficticio: true }, source: { kind: "mercado", ref: "w3", href: null }, month },
    ],
    columns: { popularity: { value: pop, delta: dpop }, trust: { value: 51.2, delta: 0.4 }, governability: { value: 47.5, delta: -0.6 } },
    pulse: `Popularidade em ${pop} (${dpop > 0 ? "+" : ""}${dpop}); confiança em 51.2.`,
    hash: "f".repeat(64),
  }
}

export function news(legacy: boolean): NewsView {
  if (legacy) return { model_version: "2027.1", month: 23, selo: SELO, disclaimer: DISCLAIMER, pending_results: false, news_available: false, population: null, editions: [], open_events: [] }
  return {
    model_version: "2027.2",
    month: 7,
    selo: SELO,
    disclaimer: DISCLAIMER,
    pending_results: false,
    news_available: true,
    population: { popularity: 48.3, trust: 51.2, governability: 47.5, business_credibility: 58.1, efficiency: 52.4, reputation: 50.9 },
    editions: [
      edition("2027-01-11", 7, "Câmara corta pela metade o pacote de médicos", "O projeto de contratação foi aprovado com emenda: a implantação fica em duas etapas.", 48.3, -1.9),
      edition("2027-01-10", 5, "Hospital opera acima da capacidade pelo terceiro mês", "A ocupação chegou a 118% e a fila no pronto-socorro cresce.", 50.2, -0.7),
    ],
    open_events: OPEN,
  }
}

export function lazer(legacy: boolean): LazerView {
  const attrs: [string, string, number | null][] = [
    ["popularity", "Popularidade", 48.3],
    ["trust", "Confiança", 51.2],
    ["governability", "Governabilidade", 47.5],
    ["business_credibility", "Credibilidade com empresas", 58.1],
    ["efficiency", "Eficiência percebida", 52.4],
    ["reputation", "Reputação", 50.9],
  ]
  return {
    sector: "lazer",
    building: "praca",
    level: legacy ? null : 3,
    status: legacy ? "sem_dados" : "ok",
    month: legacy ? 23 : 7,
    model_version: legacy ? "2027.1" : "2027.2",
    population: {
      available: !legacy,
      attributes: attrs.map(([key, label, value]) => ({ key, label, value: legacy ? null : value, origin: "simulado" })),
      components: legacy
        ? []
        : [
            { key: "servicos", label: "Serviços públicos", value: 56, origin: "simulado", why: "Média da qualidade dos prédios de gestão." },
            { key: "alertas", label: "Problemas abertos", value: -6.5, origin: "simulado", why: "Dois alertas abertos (um crítico)." },
            { key: "imposto", label: "Imposto", value: -1.2, origin: "simulado", why: "IPTU/ISS acima do retrato." },
          ],
      note: "População agregada e fictícia: ninguém é uma pessoa real. Fica fora da nota do ranking.",
    },
    events: { open: legacy ? [] : OPEN, recent: legacy ? [] : RECENT },
  }
}
