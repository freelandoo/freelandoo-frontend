// RPG B7/P7: guarda-roupa em dev, com o contrato da A8 (GET /me/wardrobe,
// POST /me/wardrobe/purchases, PUT /me/wardrobe/equipped, PUT /me/appearance).
// Catálogo e arquivos copiados do back (src/politics/simulator/wardrobe.js +
// wardrobeAssets.json): os GLB já são servidos pelo front em /simulador-3d/avatar/.
// Estado em memória; a compra debita o patrimônio legítimo da carteira de
// exemplo (fixtures/ethics). Sem caixa aleatória; roupa não mexe em nada do jogo.
import type { Appearance, AppearanceKey, AppearanceOption, WardrobeItem, WardrobeSlot, WardrobeStyle, WardrobeView } from "../types"
import { legitBalance, spendLegit } from "./ethics"

const BASE = "/simulador-3d/avatar/"
const SLOTS: WardrobeSlot[] = ["cabeca", "tronco", "calca", "tenis", "acessorio"]
/** Slots que nunca ficam vazios (o resto pode tirar). */
export const REQUIRED_SLOTS: WardrobeSlot[] = ["cabeca", "tronco", "calca", "tenis"]

// [slot, nome, estilo, rótulo, reais]
const LIST: [WardrobeSlot, string, WardrobeStyle, string, number][] = [
  ["cabeca","curto","social","Cabelo curto",0],
  ["cabeca","raspado","esportivo","Raspado",0],
  ["cabeca","blackpower","casual","Black power",0],
  ["cabeca","cacheado","casual","Cacheado",0],
  ["cabeca","rabo","casual","Rabo de cavalo",0],
  ["cabeca","coque","casual","Coque",0],
  ["cabeca","franja","casual","Franja",0],
  ["cabeca","barba","social","Barba cheia",0],
  ["cabeca","grisalho","executivo","Grisalho",0],
  ["cabeca","calvo","social","Calvo",0],
  ["tronco","social","executivo","Camisa social",0],
  ["tronco","camiseta","casual","Camiseta",400],
  ["tronco","regata","esportivo","Regata",350],
  ["tronco","polo","social","Camisa polo",900],
  ["tronco","time","esportivo","Camisa de time",1200],
  ["tronco","moletom","casual","Moletom",1500],
  ["tronco","jaqueta","casual","Jaqueta",3800],
  ["tronco","terno","executivo","Terno completo",22000],
  ["calca","jeans","casual","Jeans",0],
  ["calca","bermuda","casual","Bermuda",300],
  ["calca","jogger","esportivo","Jogger",600],
  ["calca","chino","social","Chino",1100],
  ["calca","social","executivo","Calça social",1800],
  ["calca","terno","executivo","Calça de terno",9000],
  ["tenis","casual","casual","Tênis casual",0],
  ["tenis","skate","casual","Tênis de skate",700],
  ["tenis","canoalto","casual","Tênis cano alto",900],
  ["tenis","corrida","esportivo","Tênis de corrida",1400],
  ["tenis","social","executivo","Sapato social",2200],
  ["tenis","mocassim","social","Mocassim",4800],
]
// [slot, nome, estilo, rótulo, reais, desenho, cor]
const CODE: [WardrobeSlot, string, WardrobeStyle, string, number, string, string][] = [
  ["acessorio","relogio_digital","esportivo","Relógio digital",500,"relogio","#22262c"],
  ["acessorio","oculos","casual","Óculos de grau",800,"oculos","#2a2622"],
  ["acessorio","oculos_sol","esportivo","Óculos escuros",1600,"oculos_sol","#121212"],
  ["acessorio","relogio_prata","social","Relógio clássico prata",2800,"relogio","#c9ccd2"],
  ["acessorio","relogio_ouro","executivo","Relógio dourado",35000,"relogio","#d9aa48"],
]
// peça → [arquivo, início do sha256, miniatura]
const FILES: Record<string, [string, string, string | null]> = {
  cabeca_barba: ["cabeca-barba-ccee3af0.glb","ccee3af05c211683","cabeca-barba-ccee3af0.webp"],
  cabeca_blackpower: ["cabeca-blackpower-380ba6d6.glb","380ba6d601dfe218","cabeca-blackpower-380ba6d6.webp"],
  cabeca_cacheado: ["cabeca-cacheado-0dd7db1b.glb","0dd7db1b67327e4a","cabeca-cacheado-0dd7db1b.webp"],
  cabeca_calvo: ["cabeca-calvo-60203192.glb","60203192eff74745","cabeca-calvo-60203192.webp"],
  cabeca_coque: ["cabeca-coque-907530cc.glb","907530cc7f8921c7","cabeca-coque-907530cc.webp"],
  cabeca_curto: ["cabeca-curto-a69a0e20.glb","a69a0e20ecdf36d4","cabeca-curto-a69a0e20.webp"],
  cabeca_franja: ["cabeca-franja-fe454404.glb","fe45440452f4fa0e","cabeca-franja-fe454404.webp"],
  cabeca_grisalho: ["cabeca-grisalho-3f4afb1e.glb","3f4afb1e40d7547a","cabeca-grisalho-3f4afb1e.webp"],
  cabeca_rabo: ["cabeca-rabo-e3356b4e.glb","e3356b4eb490bac1","cabeca-rabo-e3356b4e.webp"],
  cabeca_raspado: ["cabeca-raspado-660a171c.glb","660a171c0b3a49e5","cabeca-raspado-660a171c.webp"],
  calca_bermuda: ["calca-bermuda-ad92aaae.glb","ad92aaae973f22fb","calca-bermuda-ad92aaae.webp"],
  calca_chino: ["calca-chino-1baa7af3.glb","1baa7af38062f8bd","calca-chino-1baa7af3.webp"],
  calca_jeans: ["calca-jeans-ce91dcdf.glb","ce91dcdfb2c91602","calca-jeans-ce91dcdf.webp"],
  calca_jogger: ["calca-jogger-af080645.glb","af0806458f9d3927","calca-jogger-af080645.webp"],
  calca_social: ["calca-social-4e1d2552.glb","4e1d25527c97bae3","calca-social-4e1d2552.webp"],
  calca_terno: ["calca-terno-9a8ae105.glb","9a8ae1058e69e52c","calca-terno-9a8ae105.webp"],
  tenis_canoalto: ["tenis-canoalto-c087a947.glb","c087a947d3d19b3b","tenis-canoalto-c087a947.webp"],
  tenis_casual: ["tenis-casual-66533f98.glb","66533f98e7dd2816","tenis-casual-66533f98.webp"],
  tenis_corrida: ["tenis-corrida-1667a3e2.glb","1667a3e2ba9aa262","tenis-corrida-1667a3e2.webp"],
  tenis_mocassim: ["tenis-mocassim-53f6d3a2.glb","53f6d3a294f0afbd","tenis-mocassim-53f6d3a2.webp"],
  tenis_skate: ["tenis-skate-54442721.glb","54442721c5f1f9a2","tenis-skate-54442721.webp"],
  tenis_social: ["tenis-social-a12f258a.glb","a12f258a3e22eb71","tenis-social-a12f258a.webp"],
  tronco_camiseta: ["tronco-camiseta-2aa4f645.glb","2aa4f6456d293785","tronco-camiseta-2aa4f645.webp"],
  tronco_jaqueta: ["tronco-jaqueta-af0463ed.glb","af0463ed8d6aa21a","tronco-jaqueta-af0463ed.webp"],
  tronco_moletom: ["tronco-moletom-4069e5f5.glb","4069e5f506cbcedc","tronco-moletom-4069e5f5.webp"],
  tronco_polo: ["tronco-polo-6f2faea3.glb","6f2faea32fcb7d8d","tronco-polo-6f2faea3.webp"],
  tronco_regata: ["tronco-regata-3a9d9bfb.glb","3a9d9bfb3f3a5f33","tronco-regata-3a9d9bfb.webp"],
  tronco_social: ["tronco-social-7fed8b70.glb","7fed8b70fbc180aa","tronco-social-7fed8b70.webp"],
  tronco_terno: ["tronco-terno-511173ee.glb","511173ee20878e02","tronco-terno-511173ee.webp"],
  tronco_time: ["tronco-time-2487c43d.glb","2487c43d88088ce0","tronco-time-2487c43d.webp"],
}
const SKELETON: [string, string] = ["esqueleto-idle-679fbdf6.glb","679fbdf6bf76ed1f"]

const OPTIONS: Record<AppearanceKey, AppearanceOption[]> = {
  "skin": [
    {
      "key": "pele_1",
      "label": "Tom 1",
      "color": "#f1d2b8"
    },
    {
      "key": "pele_2",
      "label": "Tom 2",
      "color": "#e0b393"
    },
    {
      "key": "pele_3",
      "label": "Tom 3",
      "color": "#c99a7a"
    },
    {
      "key": "pele_4",
      "label": "Tom 4",
      "color": "#a8765a"
    },
    {
      "key": "pele_5",
      "label": "Tom 5",
      "color": "#7d5440"
    },
    {
      "key": "pele_6",
      "label": "Tom 6",
      "color": "#5a3a2a"
    }
  ],
  "hair_color": [
    {
      "key": "preto",
      "label": "Preto",
      "color": "#1e1a17"
    },
    {
      "key": "castanho",
      "label": "Castanho",
      "color": "#3a2a20"
    },
    {
      "key": "castanho_claro",
      "label": "Castanho-claro",
      "color": "#6b4a2e"
    },
    {
      "key": "loiro",
      "label": "Loiro",
      "color": "#b8925a"
    },
    {
      "key": "ruivo",
      "label": "Ruivo",
      "color": "#8a3e22"
    },
    {
      "key": "grisalho",
      "label": "Grisalho",
      "color": "#9a9590"
    }
  ]
}

const tierOf = (c: number) => (c >= 2_000_000 ? "premium" : c >= 500_000 ? "fino" : "basico") as WardrobeItem["tier"]

const CATALOG: Omit<WardrobeItem, "owned">[] = [
  ...LIST.filter(([slot, nome]) => FILES[`${slot}_${nome}`]).map(([slot, nome, style, label, reais]) => {
    const key = `${slot}_${nome}`
    const [file, sha, thumb] = FILES[key]
    return { key, slot, style, label, label_key: `sim3dWrItem_${key}`, price_cents: reais * 100, for_sale: slot !== "cabeca", tier: tierOf(reais * 100), glb_url: BASE + file, glb_hash: sha, thumb_url: thumb ? BASE + thumb : null, color: null, variant: nome }
  }),
  ...CODE.map(([slot, nome, style, label, reais, variant, color]) => ({ key: `${slot}_${nome}`, slot, style, label, label_key: `sim3dWrItem_${slot}_${nome}`, price_cents: reais * 100, for_sale: true, tier: tierOf(reais * 100), glb_url: null, glb_hash: null, thumb_url: null, color, variant })),
].sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot) || a.price_cents - b.price_cents || a.key.localeCompare(b.key))

let st: { owned: Set<string>; equipped: Partial<Record<WardrobeSlot, string | null>>; appearance: Appearance } | null = null
function state() {
  if (st) return st
  st = {
    owned: new Set(CATALOG.filter((i) => i.price_cents === 0).map((i) => i.key)),
    equipped: {"cabeca":"cabeca_curto","tronco":"tronco_social","calca":"calca_jeans","tenis":"tenis_casual","acessorio":null},
    appearance: {"skin":"pele_3","hair_color":"castanho"},
  }
  return st
}

const err = (msg: string, status: number, code: string) => Object.assign(new Error(msg), { status, code })
const withOwned = (i: Omit<WardrobeItem, "owned">, owned: boolean): WardrobeItem => ({ ...i, owned })

export function wardrobe(industrial: boolean): WardrobeView {
  const s = state()
  return {
    // 2027.1 não tem carteira: dá para ver e trocar o que já é seu, não comprar
    balance_cents: industrial ? null : legitBalance(),
    slots: SLOTS,
    required_slots: REQUIRED_SLOTS,
    skeleton: { glb_url: BASE + SKELETON[0], glb_hash: SKELETON[1], clips: ["idle"] },
    items: CATALOG.map((i) => withOwned(i, s.owned.has(i.key))),
    equipped: { ...s.equipped },
    appearance: { ...s.appearance },
    appearance_options: OPTIONS,
  }
}

export function buy(key: string, industrial: boolean): { item: WardrobeItem; balance_cents: number | null; idempotent?: true } {
  const s = state()
  const i = CATALOG.find((x) => x.key === key)
  if (!i || i.for_sale === false) throw err("Peça desconhecida.", 400, "item_desconhecido")
  if (s.owned.has(key)) return { item: withOwned(i, true), balance_cents: industrial ? null : legitBalance(), idempotent: true }
  if (industrial) throw err("Esta temporada não tem patrimônio pessoal.", 409, "sem_carteira")
  const bal = spendLegit(i.price_cents, { item: key, label: i.label, wardrobe: true })
  s.owned.add(key)
  return { item: withOwned(i, true), balance_cents: bal }
}

export function equip(slot: WardrobeSlot, key: string | null): { equipped: Partial<Record<WardrobeSlot, string | null>> } {
  const s = state()
  if (key === null) {
    if (REQUIRED_SLOTS.includes(slot)) throw err("Este slot não pode ficar vazio.", 400, "slot_obrigatorio")
  } else {
    const i = CATALOG.find((x) => x.key === key)
    if (!i || i.slot !== slot) throw err("Peça não serve neste slot.", 400, "slot_invalido")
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
