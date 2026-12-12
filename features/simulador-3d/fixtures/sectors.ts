// Setores de mentira para o modo fixture (B7, formato do contrato A6). Só fora
// de produção: importado por `import()` no ramo de fixture do api.ts.

import type { BuildingId, SectorAction, SectorMetric, SectorView } from "../types"

type Def = { building: BuildingId; envelope: string; share: number; floor?: number; metrics: [string, string, string, number, number, "higher" | "lower"][]; actions: [string, string, number, number, number, boolean][] }

const DEFS: Record<string, Def> = {
  administracao: {
    building: "prefeitura",
    envelope: "maquina",
    share: 14.2,
    metrics: [["adm.eficiencia", "Eficiência da máquina", "%", 61, 55, "higher"], ["fis.pessoal_rcl", "Pessoal sobre a receita", "%", 51.3, 54, "lower"]],
    actions: [["governo_digital", "Governo digital (serviços pela internet)", 180000000, 9000000, 4, false], ["concurso_gestao", "Concurso para carreira de gestão", 40000000, 22000000, 6, true], ["revisao_contratos", "Revisão de contratos", 8000000, 0, 2, false]],
  },
  educacao: {
    building: "escola",
    envelope: "educacao",
    share: 26.1,
    floor: 25,
    metrics: [["edu.ideb_ai", "IDEB anos iniciais", "", 5.6, 5.2, "higher"], ["edu.creche", "Cobertura de creche", "%", 38, 34, "higher"], ["edu.abandono", "Abandono escolar", "%", 2.4, 3.1, "lower"]],
    actions: [["tempo_integral", "Escola em tempo integral", 260000000, 31000000, 8, true], ["reforco", "Reforço de leitura e matemática", 12000000, 6000000, 2, false], ["novas_creches", "Novas vagas de creche", 420000000, 18000000, 14, true]],
  },
  habitacao: {
    building: "bairros",
    envelope: "urbanismo",
    share: 6.4,
    metrics: [["hab.deficit", "Déficit habitacional", "%", 8.9, 9.4, "lower"], ["san.agua", "Acesso a água", "%", 93, 92, "higher"]],
    actions: [["regularizacao", "Regularização fundiária", 30000000, 4000000, 6, false], ["moradia_popular", "Conjunto de moradia popular", 900000000, 6000000, 20, true], ["urbanizacao", "Urbanização de favela", 520000000, 3000000, 16, true]],
  },
  industria: {
    building: "polo_industrial",
    envelope: "desenvolvimento",
    share: 2.1,
    metrics: [["eco.empregos_ind", "Empregos na indústria", "mil", 4.8, 4.6, "higher"], ["sim.pib_crescimento", "Crescimento do PIB", "% a.a.", 1.9, 1.4, "higher"]],
    actions: [["distrito_infra", "Infraestrutura do distrito industrial", 600000000, 5000000, 12, true], ["qualifica", "Qualificação profissional", 20000000, 7000000, 3, false], ["balcao_empresa", "Balcão único da empresa", 6000000, 1500000, 2, false]],
  },
  comercio: {
    building: "centro_comercial",
    envelope: "desenvolvimento",
    share: 2.1,
    metrics: [["eco.empregos_com", "Empregos no comércio", "mil", 9.1, 8.8, "higher"], ["fis.receita_propria", "Receita própria", "%", 17.5, 16.9, "higher"]],
    actions: [["centro_vivo", "Revitalização do centro", 150000000, 3000000, 8, true], ["feira_noturna", "Feira noturna", 3000000, 1200000, 1, false], ["credito_mei", "Microcrédito para MEI", 25000000, 2000000, 2, false]],
  },
  transporte: {
    building: "transporte",
    envelope: "urbanismo",
    share: 6.4,
    metrics: [["mob.tempo", "Tempo médio de viagem", "min", 38, 35, "lower"], ["mob.frota", "Ônibus em operação", "", 64, 70, "higher"]],
    actions: [["faixa_onibus", "Faixas exclusivas de ônibus", 40000000, 2000000, 4, false], ["renovar_frota", "Renovação da frota", 380000000, 12000000, 10, true], ["bilhete_unico", "Bilhete único", 15000000, 9000000, 3, true]],
  },
  seguranca: {
    building: "seguranca",
    envelope: "seguranca",
    share: 3.2,
    metrics: [["seg.homicidios", "Homicídios por 100 mil", "", 18.4, 21.0, "lower"], ["seg.iluminacao", "Ruas iluminadas", "%", 81, 78, "higher"]],
    actions: [["iluminacao_led", "Iluminação LED", 90000000, 1000000, 5, false], ["guarda", "Ampliar a guarda municipal", 30000000, 26000000, 6, true], ["cameras", "Videomonitoramento", 70000000, 3500000, 4, false]],
  },
  saneamento: {
    building: "saneamento",
    envelope: "urbanismo",
    share: 6.4,
    metrics: [["san.esgoto", "Esgoto coletado", "%", 71, 68, "higher"], ["san.perdas", "Perdas de água", "%", 39, 41, "lower"]],
    actions: [["rede_esgoto", "Ampliar a rede de esgoto", 700000000, 4000000, 18, true], ["caca_vazamento", "Caça-vazamento", 18000000, 2500000, 3, false], ["ete", "Estação de tratamento", 1100000000, 9000000, 24, true]],
  },
  rural: {
    building: "rural",
    envelope: "desenvolvimento",
    share: 2.1,
    metrics: [["rur.estradas", "Estradas rurais boas", "%", 54, 49, "higher"], ["rur.pnae", "Merenda da agricultura familiar", "%", 33, 30, "higher"]],
    actions: [["patrulha_rural", "Patrulha mecanizada", 45000000, 3000000, 3, false], ["feira_produtor", "Feira do produtor", 4000000, 800000, 1, false], ["irrigacao", "Programa de irrigação", 160000000, 2000000, 9, true]],
  },
}

export function sectorFixture(sector: string, model: "2027.1" | "2027.2", month: number): SectorView | null {
  const d = DEFS[sector]
  if (!d) return null
  const live = model === "2027.2"
  const metrics: SectorMetric[] = d.metrics.map(([key, label, unit, value, start, direction]) => {
    const better = direction === "higher" ? value >= start : value <= start
    return { key, label, unit: unit || null, value, start, origin: key.startsWith("sim.") ? "simulado" : "oficial", color: better ? "green" : Math.abs(value - start) / Math.max(1, start) < 0.08 ? "yellow" : "red", direction, rule: null, period: 2024, source: "fixture" }
  })
  const actions: SectorAction[] = live
    ? d.actions.map(([key, label, ci, cr, lag, law], i) => ({ key, label, cost_initial_cents: ci, cost_recurring_cents: cr, setup_months: Math.max(1, Math.round(lag / 2)), lag_months: lag, effects: [{ metric: metrics[i % metrics.length].key, bands: 1, lag_months: lag, ramp_months: 6 }], requires_law: law, active: i === 2 && !law, since_month: i === 2 && !law ? 3 : null }))
    : []
  const q = 0.35 + ((sector.length * 7) % 50) / 100
  return {
    month,
    model_version: model,
    sector,
    building: d.building,
    level: (Math.min(5, Math.max(1, Math.ceil(q * 5))) as 1 | 2 | 3 | 4 | 5),
    status: q >= 0.4 ? "ok" : "atencao",
    quality: q,
    conservation: live ? { value: Math.round(40 + q * 50), start: 70, origin: "estimado", decay_per_month: 0.6, low: 45, critical: 25 } : null,
    metrics,
    info: [{ key: `${sector}.pop`, label: "População atendida", unit: "mil", value: 112.4, origin: "oficial", color: "gray", period: 2022, source: "IBGE (fixture)" }],
    budget: { envelope: d.envelope, share_pct: d.share, base_share_pct: d.share - 0.4, floor_pct: d.floor ?? null, monthly_cents: Math.round(d.share * 4200000), base_estimated: false, shared_with: Object.entries(DEFS).filter(([k, v]) => v.envelope === d.envelope && k !== sector).map(([k]) => k) },
    actions,
    actions_available: live,
    alerts: [],
    ...(sector === "habitacao"
      ? {
          neighborhoods: {
            items: [1, 2, 3, 4, 5].map((n) => ({ id: `b${n}`, label: `Bairro ${n}`, pop: [31200, 24800, 22100, 18400, 15900][n - 1], values: {}, quality: [0.71, 0.55, 0.48, 0.33, 0.62][n - 1], level: ([4, 3, 3, 2, 4] as const)[n - 1], origin: "simulado" as const })),
            reconciliation: { pop_total: 112400, pop_sum: 112400, metrics: {} },
            note: "Bairros fictícios: somam a população e reconciliam a média ponderada com a cidade.",
          },
        }
      : {}),
  }
}
