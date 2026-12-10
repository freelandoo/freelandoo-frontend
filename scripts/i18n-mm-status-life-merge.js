// Meu Mundo 3D — status premium S4/S5 (10/12/2026): a página VIDA do STATUS (longevidade e frutos ancestrais)
// e os 7 itens `fruto_<domínio>` do catálogo do back (`src/utils/mmItems/catalog/fruits.js`).
// Namespace "MeuMundo". Idempotente, fill-if-absent (mudar valor = OVERRIDE abaixo).
// Rodar: node scripts/i18n-mm-status-life-merge.js
const fs = require("fs")
const path = require("path")

const dir = path.join(__dirname, "..", "messages")

// [pt, en, es]
const MEU_MUNDO = {
  lvTitle: ["Expectativa de vida", "Life expectancy", "Esperanza de vida"],
  lvDays: ["dias", "days", "días"],
  lvOriginal: ["Original: {n} dias", "Original: {n} days", "Original: {n} días"],
  lvModifier: ["Modificador {p}", "Modifier {p}", "Modificador {p}"],
  lvVigor: ["Vigor {tier} {p}", "{tier} vigor {p}", "Vigor {tier} {p}"],
  lvVigorHint: ["Vigor de nascença: sorteado ao nascer, não muda.", "Birth vigor: rolled at birth, it never changes.", "Vigor de nacimiento: se sortea al nacer y no cambia."],
  lvTierCommon: ["Comum", "Common", "Común"],
  lvTierRare: ["Raro", "Rare", "Raro"],
  lvTierEpic: ["Épico", "Epic", "Épico"],
  lvTierLegendary: ["Lendário", "Legendary", "Legendario"],
  lvRemaining: ["Vida restante", "Life left", "Vida restante"],
  lvRemainingSub: ["cerca de {a} a {b} dias", "about {a} to {b} days", "entre {a} y {b} días aprox."],
  lvDead: ["Fim da vida", "End of life", "Fin de la vida"],
  lvAge: ["Idade", "Age", "Edad"],
  lvOldAt: ["velho aos {n}", "old at {n}", "anciano a los {n}"],
  lvDev: ["Desenvolvimento", "Development", "Desarrollo"],
  lvDevSub: ["saúde e comida em dia", "health and meals on track", "salud y comidas al día"],
  lvBase: ["Base da espécie", "Species base", "Base de la especie"],
  lvNDays: ["{n} dias", "{n} days", "{n} días"],
  lvVigorRow: ["Vigor de nascença", "Birth vigor", "Vigor de nacimiento"],
  lvFruitsRow: ["Frutos ancestrais", "Ancestral fruits", "Frutos ancestrales"],
  lvLossRow: ["Perda por maus-tratos", "Loss from neglect", "Pérdida por maltrato"],
  lvRule: [
    "Cada dia do jogo é um dia real. Fome, sono, estresse e doença tiram dias para sempre; só os frutos ancestrais aumentam a expectativa de novo.",
    "Every game day is a real day. Hunger, lack of sleep, stress and illness take days away for good; only the ancestral fruits raise the expectancy again.",
    "Cada día del juego es un día real. El hambre, el sueño, el estrés y la enfermedad quitan días para siempre; solo los frutos ancestrales vuelven a aumentar la esperanza.",
  ],
  lvHealth: ["Saúde", "Health", "Salud"],
  lvHealthNow: ["Saúde", "Health", "Salud"],
  lvVitality: ["Vitalidade (teto da saúde)", "Vitality (health cap)", "Vitalidad (tope de la salud)"],
  lvNoAilments: ["Nenhum mal no corpo agora.", "No ailments right now.", "Ningún mal en el cuerpo ahora."],
  lvFruits: ["Frutos ancestrais", "Ancestral fruits", "Frutos ancestrales"],
  lvFruitsHint: [
    "Um por Domínio, uma vez por personagem. O guardião do setor 10 entrega o primeiro.",
    "One per Domain, once per character. The sector 10 guardian gives the first one.",
    "Uno por Dominio, una vez por personaje. El guardián del sector 10 entrega el primero.",
  ],
  lvEat: ["Comer", "Eat", "Comer"],
  lvEaten: ["Comido", "Eaten", "Comido"],
  lvAte: ["Fruto comido: a expectativa de vida aumentou para sempre", "Fruit eaten: life expectancy went up for good", "Fruto comido: la esperanza de vida aumentó para siempre"],
  lvChart: ["Histórico da longevidade", "Longevity history", "Historial de longevidad"],
  lvChartSoon: ["O histórico começa a desenhar quando o primeiro dia fechar.", "The history starts drawing once the first day closes.", "El historial empieza a dibujarse cuando cierre el primer día."],
  lvToday: ["hoje", "today", "hoy"],
  lvLegendExp: ["Expectativa atual", "Current expectancy", "Esperanza actual"],
  lvLegendOrig: ["Original", "Original", "Original"],
  lvLegendAge: ["Idade", "Age", "Edad"],
  lvLegendFruit: ["fruto", "fruit", "fruto"],
  lvLegendLoss: ["perda", "loss", "pérdida"],
  lvLegendOld: ["idade de velho", "old age", "edad de anciano"],
}

// os 7 frutos: [domínio, pt, en, es, nome do Domínio pt/en/es, bônus]
const FRUITS = [
  ["floresta", "Fruto do Luar Sombrio", "Shadow Moonlight Fruit", "Fruto del Claro de Luna Sombrío", "Floresta da Lua", "Moon Forest", "Bosque de la Luna", "3,5", "3.5"],
  ["canion", "Figo dos Ventos", "Fig of the Winds", "Higo de los Vientos", "Cânion das Tempestades", "Storm Canyon", "Cañón de las Tormentas", "6", "6"],
  ["gelo", "Baga da Geada Eterna", "Everfrost Berry", "Baya de la Escarcha Eterna", "Mar de Gelo", "Ice Sea", "Mar de Hielo", "8,5", "8.5"],
  ["fabrica", "Pera de Engrenagem", "Cogwheel Pear", "Pera de Engranaje", "Fábrica de Bronze", "Bronze Factory", "Fábrica de Bronce", "11,5", "11.5"],
  ["vulcao", "Romã de Brasa", "Ember Pomegranate", "Granada de Brasa", "Vulcão de Kragor", "Kragor's Volcano", "Volcán de Kragor", "14", "14"],
  ["orbital", "Fruto Estelar", "Star Fruit", "Fruto Estelar", "Cidade Orbital", "Orbital City", "Ciudad Orbital", "17", "17"],
  ["vermelha", "Maçã do Leão Rubro", "Ruby Lion Apple", "Manzana del León Rubí", "Floresta Vermelha", "Red Forest", "Bosque Rojo", "19,5", "19.5"],
]
for (const [d, pt, en, es, dpt, den, des, pc, pdot] of FRUITS) {
  MEU_MUNDO[`gear_fruto_${d}`] = [pt, en, es]
  MEU_MUNDO[`gearDesc_fruto_${d}`] = [
    `Fruto ancestral do ${dpt}. Comido, aumenta para sempre a expectativa de vida do personagem em ${pc}% (uma vez por personagem).`,
    `Ancestral fruit of ${den}. Once eaten, it raises the character's life expectancy by ${pdot}% for good (once per character).`,
    `Fruto ancestral de ${des}. Al comerlo, aumenta para siempre la esperanza de vida del personaje en un ${pc}% (una vez por personaje).`,
  ]
}
const OVERRIDE = {}

const LOCALES = ["pt-BR", "en", "es"]
let added = 0
for (const [i, locale] of LOCALES.entries()) {
  const file = path.join(dir, `${locale}.json`)
  const json = JSON.parse(fs.readFileSync(file, "utf8"))
  json.MeuMundo = json.MeuMundo || {}
  for (const [key, vals] of Object.entries(MEU_MUNDO)) {
    if (json.MeuMundo[key] === undefined) {
      json.MeuMundo[key] = vals[i]
      added++
    }
  }
  for (const [key, vals] of Object.entries(OVERRIDE)) {
    if (json.MeuMundo[key] !== vals[i]) {
      json.MeuMundo[key] = vals[i]
      added++
    }
  }
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + "\n")
}
console.log(`i18n meu-mundo vida (status premium): ${added} chaves adicionadas/atualizadas`)
