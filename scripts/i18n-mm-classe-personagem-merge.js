// Classe do personagem (10/12/2026): a escala de classe dos itens no indivíduo (E … Mítica), o selo
// (ui/kit/rank-seal.tsx), a certidão com o lacre e a revelação no Laboratório. Os nomes E…Lendária
// reusam rankE…rankLegendary dos itens; a última, no personagem, é "Mítica" (charRankDivine).
// Fill-if-absent no namespace MeuMundo; OVERRIDE troca valor existente. Idempotente. node <script> [pasta]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

const KEYS = {
  "pt-BR": {
    lkRank: "Classe",
  },
  en: {
    lkRank: "Class",
  },
  es: {
    lkRank: "Clase",
  },
}
const OVERRIDE = { "pt-BR": {}, en: {}, es: {} }

for (const [loc, keys] of Object.entries(KEYS)) {
  const file = path.join(DIR, `${loc}.json`)
  const dict = JSON.parse(fs.readFileSync(file, "utf8"))
  dict.MeuMundo = dict.MeuMundo || {}
  let n = 0
  for (const [k, v] of Object.entries(keys)) {
    if (dict.MeuMundo[k] === undefined) {
      dict.MeuMundo[k] = v
      n++
    }
  }
  for (const [k, v] of Object.entries(OVERRIDE[loc] || {})) {
    if (dict.MeuMundo[k] !== v) {
      dict.MeuMundo[k] = v
      n++
    }
  }
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n")
  console.log(loc, "classe do personagem +", n)
}
