// Meu Mundo — Misturar personagens (03/12/2026, pedido do Alex): a lista do "Escolher" mostra só quem
// já foi treinado (1 dia ou mais) e a tela mostra quanto o filho fica EM CIMA DO PADRÃO (por atributo,
// o esperado e a chance). Idempotente; grava sempre o valor (OVERRIDE).
//   node scripts/i18n-mm-mix-treino-merge.js [pasta dos dicionários]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

// [chave, pt, en, es]
const ROWS = [
  ["cryMixIntro3", "Escolha dois personagens que você já treinou (1 dia ou mais). O primeiro passa a personalidade e 20% de cada atributo dele; você escolhe a espécie do filho entre as dos dois. Os dois somem e o filho sai andando com você, com 15 anos.", "Pick two characters you have already trained (1 day or more). The first passes on their personality and 20% of each of their attributes; you choose the child's species from theirs. Both disappear and the child walks with you, at 15.", "Elige dos personajes que ya entrenaste (1 día o más). El primero pasa su personalidad y el 20% de cada atributo suyo; tú eliges la especie del hijo entre las de los dos. Los dos desaparecen y el hijo sale caminando contigo, con 15 años."],
  ["cryTrained1", "1 dia treinado", "1 day trained", "1 día entrenado"],
  ["cryTrainedN", "{n} dias treinados", "{n} days trained", "{n} días entrenados"],
  ["cryPickFirst", "Escolha o primeiro", "Pick the first", "Elige el primero"],
  ["cryPickSecond", "Escolha o segundo", "Pick the second", "Elige el segundo"],
  ["cryNoneTrained", "Nenhum personagem treinado ainda. Ande e treine com um deles pelo menos 1 dia para ele poder entrar na mistura.", "No trained characters yet. Walk and train with one of them for at least 1 day so they can be mixed.", "Ningún personaje entrenado todavía. Camina y entrena con uno de ellos al menos 1 día para que pueda entrar en la mezcla."],
  ["cryHiddenUntrained1", "1 personagem ainda sem nenhum dia de treino não aparece aqui.", "1 character with no training days yet isn't shown here.", "1 personaje todavía sin ningún día de entrenamiento no aparece aquí."],
  ["cryHiddenUntrainedN", "{n} personagens ainda sem nenhum dia de treino não aparecem aqui.", "{n} characters with no training days yet aren't shown here.", "{n} personajes todavía sin ningún día de entrenamiento no aparecen aquí."],
  ["cryOutlookTitle", "O filho em cima do padrão", "The child above the standard", "El hijo por encima del estándar"],
  ["cryOutlookSub", "Herança de {s} comparada com quem chega sem mistura", "{s}'s inheritance compared with someone who arrives without a mix", "Herencia de {s} comparada con quien llega sin mezcla"],
  ["cryOutlookAttr", "Atributo", "Attribute", "Atributo"],
  ["cryOutlookStd", "Padrão", "Standard", "Estándar"],
  ["cryOutlookKid", "Filho", "Child", "Hijo"],
  ["cryOutlookAbove", "Acima", "Above", "Encima"],
  ["cryOutlookChance", "Chance", "Chance", "Probabilidad"],
  ["cryOutlookHow", "O filho fica com o maior entre o que ele nasceria (a faixa do padrão) e a herança. \"Chance\" = a chance de a herança passar do padrão; 100% = garantido.", "The child keeps the higher of what they'd be born with (the standard range) and the inheritance. \"Chance\" = the chance the inheritance beats the standard; 100% = guaranteed.", "El hijo se queda con el mayor entre lo que nacería (el rango estándar) y la herencia. \"Probabilidad\" = la probabilidad de que la herencia supere el estándar; 100% = garantizado."],
  ["cryOutlookTotalShort", "{p} de status acima do padrão (esperado)", "{p} stats above the standard (expected)", "{p} de estadísticas por encima del estándar (esperado)"],
]

const LOCALES = ["pt-BR", "en", "es"]
let changed = 0
for (const [i, locale] of LOCALES.entries()) {
  const file = path.join(DIR, `${locale}.json`)
  const json = JSON.parse(fs.readFileSync(file, "utf8"))
  json.MeuMundo = json.MeuMundo || {}
  for (const row of ROWS) {
    if (row.length !== 4) throw new Error(`linha ${row[0]}: precisa de [chave, pt, en, es]`)
    const v = row[i + 1]
    if (json.MeuMundo[row[0]] !== v) {
      json.MeuMundo[row[0]] = v
      changed++
    }
  }
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + "\n")
}
console.log(`i18n meu-mundo mistura por treino: ${changed} chaves gravadas`)
