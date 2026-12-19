// Meu Mundo 3D — G2/G4 (18/12/2026): nome da comida fraca que cai (Carne seca, Sangue velho,
// Migalhas do banquete). Namespace "MeuMundo" (`item_<id>`, itemName em ui/status/status-pages.tsx).
// Idempotente; OVERRIDE (o valor daqui vence).
// Rodar: node scripts/i18n-mm-g4-predios-merge.js
const fs = require("fs")
const path = require("path")

const root = path.join(__dirname, "..")
const TEXT = {
  item_carne_seca: ["Carne seca", "Jerky", "Cecina"],
  item_sangue_velho: ["Sangue velho", "Stale blood", "Sangre rancia"],
  item_migalhas_banquete: ["Migalhas do banquete", "Banquet crumbs", "Migajas del banquete"],
}

const LOCALES = ["pt-BR", "en", "es"]
let changed = 0
for (const [i, locale] of LOCALES.entries()) {
  const file = path.join(root, "messages", `${locale}.json`)
  const json = JSON.parse(fs.readFileSync(file, "utf8"))
  json.MeuMundo = json.MeuMundo || {}
  for (const [key, vals] of Object.entries(TEXT)) {
    if (json.MeuMundo[key] !== vals[i]) {
      json.MeuMundo[key] = vals[i]
      changed++
    }
  }
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + "\n")
}
console.log(`i18n G4 prédios: ${changed} chaves gravadas`)
