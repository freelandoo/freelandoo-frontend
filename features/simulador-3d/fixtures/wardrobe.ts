// RPG B7: guarda-roupa em dev, com a forma do contrato da A8 (GET /me/wardrobe,
// POST /me/wardrobe/purchases, PUT /me/wardrobe/equipped, PUT /me/appearance).
// Estado em memória; a compra debita o patrimônio legítimo da carteira de
// exemplo (fixtures/ethics), então o HUD e a residência enxergam o mesmo saldo.
// Sem caixa aleatória: cada peça tem preço fixo e roupa não mexe em nada do jogo.
import type { Appearance, AppearanceKey, AppearanceOption, WardrobeItem, WardrobeSlot, WardrobeStyle, WardrobeView } from "../types"
import { legitBalance, spendLegit } from "./ethics"

type Raw = [key: string, slot: WardrobeSlot, style: WardrobeStyle, label: string, reais: number, color: string | null, variant?: string]

const CATALOG: Raw[] = [
  ["cab_curto", "cabelo", "social", "Curto clássico", 0, null, "curto"],
  ["cab_raspado", "cabelo", "esportivo", "Raspado", 600, null, "raspado"],
  ["cab_ondulado", "cabelo", "casual", "Ondulado", 1_200, null, "ondulado"],
  ["cab_longo", "cabelo", "casual", "Longo", 1_800, null, "longo"],
  ["cab_topete", "cabelo", "executivo", "Topete", 2_500, null, "topete"],
  ["cam_social_branca", "camisa", "social", "Social branca", 0, "#e9e5dc", "social"],
  ["cam_camiseta_cinza", "camisa", "casual", "Camiseta cinza", 300, "#8a8f98", "camiseta"],
  ["cam_polo_verde", "camisa", "esportivo", "Polo verde", 700, "#3f7a5a", "polo"],
  ["cam_social_azul", "camisa", "social", "Social azul-clara", 900, "#b9cde6", "social"],
  ["cam_linho", "camisa", "casual", "Linho areia", 1_500, "#d8c9a8", "social"],
  ["cam_seda", "camisa", "executivo", "Seda vinho", 6_000, "#6e2433", "social"],
  ["bla_marinho", "blazer", "social", "Blazer marinho", 0, "#2b3754"],
  ["bla_jaqueta", "blazer", "esportivo", "Jaqueta esportiva", 2_200, "#7a1f2b"],
  ["bla_bege", "blazer", "casual", "Blazer de linho bege", 3_200, "#b49d78"],
  ["bla_grafite", "blazer", "executivo", "Paletó grafite", 4_500, "#3c3f46"],
  ["bla_preto", "blazer", "executivo", "Terno preto premium", 28_000, "#15171b"],
  ["cal_chino", "calca", "casual", "Chino cáqui", 0, "#bfa982"],
  ["cal_agasalho", "calca", "esportivo", "Calça de agasalho", 600, "#2a2d33"],
  ["cal_jeans", "calca", "casual", "Jeans escuro", 900, "#2f4560"],
  ["cal_social", "calca", "social", "Social marinho", 1_100, "#26314a"],
  ["cal_alfaiataria", "calca", "executivo", "Alfaiataria grafite", 5_200, "#3a3c42"],
  ["sap_tenis", "sapatos", "casual", "Tênis branco", 0, "#efefea"],
  ["sap_corrida", "sapatos", "esportivo", "Tênis de corrida", 1_100, "#d2552e"],
  ["sap_social", "sapatos", "social", "Sapato social preto", 1_400, "#1a1a1c"],
  ["sap_couro", "sapatos", "executivo", "Couro italiano", 9_000, "#5b3520"],
  ["rel_digital", "relogio", "esportivo", "Digital esportivo", 500, "#22262c"],
  ["rel_classico", "relogio", "social", "Clássico prata", 2_800, "#c9ccd2"],
  ["rel_ouro", "relogio", "executivo", "Dourado de luxo", 35_000, "#d9aa48"],
  ["ace_broche", "acessorio", "social", "Broche dourado", 0, "#d9aa48", "broche"],
  ["ace_oculos", "acessorio", "casual", "Óculos de grau", 800, "#2a2622", "oculos"],
  ["ace_oculos_sol", "acessorio", "esportivo", "Óculos escuros", 1_600, "#121212", "oculos_sol"],
  ["ace_broche_brasao", "acessorio", "executivo", "Broche do brasão", 12_000, "#f2c25a", "broche"],
]

const OPTIONS: Record<AppearanceKey, AppearanceOption[]> = {
  skin: [
    { key: "pele_1", label: "Tom 1", color: "#f1d2b8" },
    { key: "pele_2", label: "Tom 2", color: "#e0b393" },
    { key: "pele_3", label: "Tom 3", color: "#c99a7a" },
    { key: "pele_4", label: "Tom 4", color: "#a8765a" },
    { key: "pele_5", label: "Tom 5", color: "#7d5440" },
    { key: "pele_6", label: "Tom 6", color: "#5a3a2a" },
  ],
  hair_color: [
    { key: "preto", label: "Preto", color: "#1e1a17" },
    { key: "castanho", label: "Castanho", color: "#3a2a20" },
    { key: "castanho_claro", label: "Castanho-claro", color: "#6b4a2e" },
    { key: "loiro", label: "Loiro", color: "#b8925a" },
    { key: "ruivo", label: "Ruivo", color: "#8a3e22" },
    { key: "grisalho", label: "Grisalho", color: "#9a9590" },
  ],
  beard: [
    { key: "nenhuma", label: "Sem barba" },
    { key: "bigode", label: "Bigode" },
    { key: "curta", label: "Barba curta" },
    { key: "cheia", label: "Barba cheia" },
  ],
  face: [
    { key: "padrao", label: "Padrão" },
    { key: "oval", label: "Oval" },
    { key: "quadrado", label: "Quadrado" },
  ],
}

const item = (r: Raw, owned: boolean): WardrobeItem => ({
  key: r[0],
  slot: r[1],
  style: r[2],
  label: r[3],
  label_key: `sim3dWrItem_${r[0]}`,
  price_cents: r[4] * 100,
  glb_url: null,
  glb_hash: null,
  thumb_url: null,
  owned,
  color: r[5],
  variant: r[6] ?? null,
})

/** Slots que nunca ficam vazios (o resto pode tirar). */
export const REQUIRED_SLOTS: WardrobeSlot[] = ["cabelo", "rosto", "camisa", "calca", "sapatos"]

let st: { owned: Set<string>; equipped: Partial<Record<WardrobeSlot, string | null>>; appearance: Appearance } | null = null
function state() {
  if (st) return st
  st = {
    owned: new Set(CATALOG.filter((r) => r[4] === 0).map((r) => r[0])),
    equipped: { cabelo: "cab_curto", camisa: "cam_social_branca", blazer: "bla_marinho", calca: "cal_chino", sapatos: "sap_tenis", relogio: null, acessorio: "ace_broche" },
    appearance: { skin: "pele_3", hair_color: "castanho", beard: "nenhuma", face: "padrao" },
  }
  return st
}

const err = (msg: string, status: number, code: string) => Object.assign(new Error(msg), { status, code })

export function wardrobe(industrial: boolean): WardrobeView {
  const s = state()
  return {
    // 2027.1 não tem carteira: dá para ver e trocar o que já é seu, não comprar
    balance_cents: industrial ? null : legitBalance(),
    items: CATALOG.map((r) => item(r, s.owned.has(r[0]))),
    equipped: { ...s.equipped },
    appearance: { ...s.appearance },
    appearance_options: OPTIONS,
  }
}

export function buy(key: string, industrial: boolean): { item: WardrobeItem; balance_cents: number | null; idempotent?: true } {
  const s = state()
  const r = CATALOG.find((x) => x[0] === key)
  if (!r) throw err("Peça desconhecida.", 400, "item_desconhecido")
  if (s.owned.has(key)) return { item: item(r, true), balance_cents: industrial ? null : legitBalance(), idempotent: true }
  if (industrial) throw err("Esta temporada não tem patrimônio pessoal.", 409, "sem_carteira")
  const bal = spendLegit(r[4] * 100, { item: key, label: r[3], wardrobe: true })
  s.owned.add(key)
  return { item: item(r, true), balance_cents: bal }
}

export function equip(slot: WardrobeSlot, key: string | null): { equipped: Partial<Record<WardrobeSlot, string | null>> } {
  const s = state()
  if (key === null) {
    if (REQUIRED_SLOTS.includes(slot)) throw err("Este slot não pode ficar vazio.", 400, "slot_obrigatorio")
  } else {
    const r = CATALOG.find((x) => x[0] === key)
    if (!r || r[1] !== slot) throw err("Peça não serve neste slot.", 400, "slot_invalido")
    if (!s.owned.has(key)) throw err("Compre a peça antes de usar.", 409, "nao_possui")
  }
  s.equipped[slot] = key
  return { equipped: { ...s.equipped } }
}

export function setAppearance(patch: Partial<Appearance>): { appearance: Appearance } {
  const s = state()
  for (const [k, v] of Object.entries(patch) as [AppearanceKey, string][]) {
    if (!OPTIONS[k]?.some((o) => o.key === v)) throw err("Opção de aparência inválida.", 400, "aparencia_invalida")
    s.appearance[k] = v
  }
  return { appearance: { ...s.appearance } }
}
