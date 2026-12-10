// Status premium (10/12/2026): abas do STATUS (Visão geral · Vida · Equipamentos · Rotina · Registro)
// e textos novos das telas do personagem (features/meu-mundo/ui/status/*).
// Fill-if-absent no namespace MeuMundo. Idempotente. node <script> [pasta]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

const KEYS = {
  "pt-BR": {
    stPageOverview: "Visão geral",
    stPageLife: "Vida",
    stTabShortOverview: "Geral",
    stTabShortEquip: "Equip.",
    stTabs: "Telas do status",
  },
  en: {
    stPageOverview: "Overview",
    stPageLife: "Life",
    stTabShortOverview: "Overview",
    stTabShortEquip: "Gear",
    stTabs: "Status screens",
  },
  es: {
    stPageOverview: "Visión general",
    stPageLife: "Vida",
    stTabShortOverview: "General",
    stTabShortEquip: "Equipo",
    stTabs: "Pantallas de estado",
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
  console.log(loc, "status premium +", n)
}
