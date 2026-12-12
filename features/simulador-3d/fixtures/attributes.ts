// RPG B6: atributos do mandato em dev (forma de GET /me/attributes, A5).
// Popularidade e confiança vêm do HUD da cidade de exemplo; os outros são fixos.
import type { AttributeKey, AttributesView, CityHud } from "../types"

const ORDER: AttributeKey[] = ["popularidade", "confianca", "gestao_financeira", "gestao_pessoas", "eficiencia", "negociacao", "governabilidade"]

export function attributesFixture(hud: CityHud | null, industrial: boolean): AttributesView {
  if (industrial) {
    // 2027.1: população e negociação sem dado
    const v: Partial<Record<AttributeKey, number | null>> = { gestao_financeira: 58.4, gestao_pessoas: 61.2 }
    return { model_version: "2027.1", month: 23, ledger: [], attributes: ORDER.map((key) => ({ key, label_key: `sim3dAttr_${key}`, value: v[key] ?? null, bar: v[key] != null ? (v[key] as number) / 100 : null, delta_recent: v[key] != null ? 0 : null })) }
  }
  const v: Record<AttributeKey, number> = {
    popularidade: hud?.popularity ?? 48.3,
    confianca: hud?.trust ?? 51.2,
    gestao_financeira: 63.7,
    gestao_pessoas: 55.9,
    eficiencia: 70.4,
    negociacao: 44.6,
    governabilidade: 66.1,
  }
  const d: Partial<Record<AttributeKey, number>> = { popularidade: -1.9, confianca: 0.4, eficiencia: 1.2 }
  return {
    model_version: "2027.2",
    month: 7,
    attributes: ORDER.map((key) => ({ key, label_key: `sim3dAttr_${key}`, value: Math.round(v[key] * 10) / 10, bar: v[key] / 100, delta_recent: d[key] ?? 0 })),
    ledger: [
      { key: "popularidade", delta: -1.9, reason_key: "sim3dAttr_alertas_abertos", text_fallback: "Alertas abertos nos serviços", params: { setor: "saude" }, event_id: null, month: 7 },
      { key: "eficiencia", delta: 1.2, reason_key: "sim3dAttr_setor_melhorou", text_fallback: "Um setor melhorou", params: { setor: "educacao" }, event_id: null, month: 7 },
      { key: "confianca", delta: 0.4, reason_key: "sim3dAttr_media_movel", text_fallback: "Média dos últimos meses", params: null, event_id: null, month: 7 },
    ],
  }
}
