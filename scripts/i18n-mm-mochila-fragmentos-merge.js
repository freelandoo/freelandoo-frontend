// 2026-12-03: aba Fragmentos na Mochila do Meu Mundo, dividida em Armas · Proteções · Personagens
// (features/meu-mundo/ui/bag/bag-panel.tsx). Fill-if-absent no namespace MeuMundo. Idempotente. node <script> [pasta]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

const KEYS = {
  "pt-BR": {
    bagTabFragments: "Fragmentos",
    bagFragWeapons: "Armas",
    bagFragArmor: "Proteções",
    bagFragCharacters: "Personagens",
    bagEmptyFragments: "Nenhum fragmento aqui. Lute, convoque e explore os Domínios para juntar.",
  },
  en: {
    bagTabFragments: "Fragments",
    bagFragWeapons: "Weapons",
    bagFragArmor: "Protection",
    bagFragCharacters: "Characters",
    bagEmptyFragments: "No fragments here. Fight, summon and explore the Domains to collect them.",
  },
  es: {
    bagTabFragments: "Fragmentos",
    bagFragWeapons: "Armas",
    bagFragArmor: "Protecciones",
    bagFragCharacters: "Personajes",
    bagEmptyFragments: "No hay fragmentos aquí. Lucha, invoca y explora los Dominios para juntarlos.",
  },
}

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
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n")
  console.log(loc, "mochila fragmentos +", n)
}
