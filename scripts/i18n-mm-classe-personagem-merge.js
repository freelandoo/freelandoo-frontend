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
    charRankDivine: "Mítica",
    charRankOf: "Classe {r}",
    charRankHint: "Classe de nascença: melhora os atributos e o vigor",
    lvRankHint: "Classe de nascença: sorteada ao nascer, só sobe na mistura. Dá a faixa do vigor.",
    lvRankVigor: "Vigor {p}",
    cryRankTitle: "Classe de nascença",
    cryRankUp: "Subiu de {b} na mistura!",
    cryRankBonus: "+{p}% nos atributos",
    cdRankBirth: "Classe de nascença",
    cdRankMixUp: "Classe: subiu de {b} (a maior dos pais) para {r} na mistura.",
    cdRankMixKeep: "Classe: {r}, a maior dos pais.",
  },
  en: {
    lkRank: "Class",
    charRankDivine: "Mythic",
    charRankOf: "Class {r}",
    charRankHint: "Birth class: boosts the attributes and the vigor",
    lvRankHint: "Birth class: rolled at birth, only rises through mixing. Sets the vigor range.",
    lvRankVigor: "Vigor {p}",
    cryRankTitle: "Birth class",
    cryRankUp: "Rose from {b} in the mix!",
    cryRankBonus: "+{p}% to attributes",
    cdRankBirth: "Birth class",
    cdRankMixUp: "Class: rose from {b} (the higher parent) to {r} in the mix.",
    cdRankMixKeep: "Class: {r}, the higher of the parents.",
  },
  es: {
    lkRank: "Clase",
    charRankDivine: "Mítica",
    charRankOf: "Clase {r}",
    charRankHint: "Clase de nacimiento: mejora los atributos y el vigor",
    lvRankHint: "Clase de nacimiento: sorteada al nacer, solo sube en la mezcla. Define la franja del vigor.",
    lvRankVigor: "Vigor {p}",
    cryRankTitle: "Clase de nacimiento",
    cryRankUp: "¡Subió de {b} en la mezcla!",
    cryRankBonus: "+{p}% en los atributos",
    cdRankBirth: "Clase de nacimiento",
    cdRankMixUp: "Clase: subió de {b} (el mayor de los padres) a {r} en la mezcla.",
    cdRankMixKeep: "Clase: {r}, la mayor de los padres.",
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
