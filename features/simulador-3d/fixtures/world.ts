// Fixture dos acontecimentos do mundo (RPG A2) para a cidade de exemplo: os
// alertas viram balões como no back (crítico = grave, aviso = atenção) e
// entram alguns acontecimentos de exemplo das outras fontes.
import type { MeCity, WorldEvent, WorldEvents, WorldSeverity } from "../types"

const ALERT_KEY: Record<string, string> = {
  leitos_lotados: "Fila muito grande!",
  leitos_no_limite: "Leitos quase lotados!",
  atencao_basica: "Atenção básica baixa!",
  mortalidade_infantil: "Mortalidade infantil alta!",
}

export function worldFixture(city: MeCity | null): WorldEvents {
  const events: WorldEvent[] = []
  const month = city?.hud?.month ?? 7
  for (const b of city?.buildings ?? []) {
    for (const a of b.alerts) {
      if (a.severity === "info") continue
      const code = Object.keys(ALERT_KEY).find((k) => a.id?.includes(k))
      const severity: WorldSeverity = a.severity === "critico" ? "grave" : "atencao"
      events.push({
        id: `alerta:${b.id}:${a.id}`,
        group_key: `${b.id}:${severity}`,
        building: b.id,
        sector: b.sector,
        severity,
        kind: "problema",
        text_key: code ? `sim3dEvt_alerta_${code}` : "sim3dEvt_alerta",
        text_fallback: code ? ALERT_KEY[code] : a.title,
        params: { title: a.title, cause: a.cause },
        since_month: a.since_month ?? month,
        valid_until_month: null,
        href_sector: b.sector,
      })
    }
  }
  const extra = (building: WorldEvent["building"], severity: WorldSeverity, kind: string, code: string, fallback: string, params: WorldEvent["params"] = {}): WorldEvent => ({
    id: `ex:${building}:${code}`,
    group_key: `${building}:${severity}`,
    building,
    sector: city?.buildings.find((b) => b.id === building)?.sector ?? null,
    severity,
    kind,
    text_key: `sim3dEvt_${code}`,
    text_fallback: fallback,
    params,
    since_month: month,
    valid_until_month: month + 1,
    href_sector: city?.buildings.find((b) => b.id === building)?.sector ?? null,
  })
  events.push(
    extra("legislativo", "melhora", "legislativo", "proposta_aprovada", "Proposta aprovada!", { code: "PL nº 1/2027" }),
    extra("escola", "atencao", "problema", "indicador_vermelho", "Notas no vermelho!", { indicador: "Notas" }),
    extra("imprensa", "info", "noticia", "noticia", "Nova notícia disponível!"),
    extra("praca", "atencao", "popularidade", "popularidade_queda", "Popularidade em queda!", { delta: -2 }),
    extra("polo_industrial", "info", "oportunidade", "empresa_interessada", "Empresa interessada!", { company: "Rota Sul Logística" }),
  )
  const rank: Record<WorldSeverity, number> = { grave: 0, atencao: 1, melhora: 2, info: 3 }
  events.sort((a, b) => rank[a.severity] - rank[b.severity] || (b.since_month ?? 0) - (a.since_month ?? 0) || a.id.localeCompare(b.id))
  return { model_version: city?.session?.model_version, month, pending_results: false, events }
}
