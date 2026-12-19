// Meu Mundo 3D — G1 (18/12/2026): só o nível do treinador abre prédios e funções.
// Fonte única: features/meu-mundo/ui/buildings/buildings-text.json e ui/quest/chapters-text.json
// ({ chave: [pt, en, es] }). Namespace "MeuMundo". Idempotente; OVERRIDE (o valor do JSON vence:
// bm_pr_arsenal_what e bldLabFull mudaram de texto).
// Rodar: node scripts/i18n-mm-g1-treinador-merge.js
const fs = require("fs")
const path = require("path")

const root = path.join(__dirname, "..")
const read = (...p) => JSON.parse(fs.readFileSync(path.join(root, ...p), "utf8"))
const BLD = read("features", "meu-mundo", "ui", "buildings", "buildings-text.json")
const CH = read("features", "meu-mundo", "ui", "quest", "chapters-text.json")

const KEYS = [
  ...["academia", "arma", "treino"].flatMap((m) => [`bm_pr_${m}_title`, `bm_pr_${m}_what`]),
  "bm_pr_arsenal_what",
  "bldLabFull",
  "bldFightLocked",
  "bldArmoryLocked",
  "bldGachaLocked",
  "bldTrainFight",
]
const CH_KEYS = ["qs_cap5_forja_what", "qs_cap5_forja_where", "qs_cap5_forja_done"]

const TEXT = {}
for (const k of KEYS) TEXT[k] = BLD[k]
for (const k of CH_KEYS) TEXT[k] = CH[k]
for (const [k, v] of Object.entries(TEXT)) if (!Array.isArray(v) || v.length !== 3) throw new Error(`chave ${k}: precisa de [pt, en, es]`)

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
console.log(`i18n G1 treinador: ${changed} chaves gravadas`)
