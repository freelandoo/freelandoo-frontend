// RPG B8: setores que mudaram de nível de desenvolvimento no tique (forma de
// `last_tick.development`, A4). `?dev=sobe|cai|0` (dev) deixa só um lado ou nenhum.
import type { DevelopmentChange } from "../types"

export function tickDevelopment(industrial: boolean): DevelopmentChange[] | null {
  if (industrial) return null // 2027.1: sem desenvolvimento
  const q = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("dev") : null
  if (q === "0") return []
  const up: DevelopmentChange = { building: "hospital", from: 3, to: 4, dir: "sobe", cause_key: "sim3dDev_resultado_melhorou" }
  const down: DevelopmentChange = { building: "seguranca", from: 3, to: 2, dir: "cai", cause_key: "sim3dDev_queda_persistente" }
  return q === "sobe" ? [up] : q === "cai" ? [down] : [up, down]
}
