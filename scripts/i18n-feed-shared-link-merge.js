// Feed aberto por link compartilhado (/p/<id> → /feed?post=<id>): botão que
// destrava o som no primeiro toque.
// Idempotente. Chaves novas = fill-if-absent; valor trocado = OVERRIDE.
// node <script> [pasta dos dicionários]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")
const KEYS = {
  "pt-BR": { tapToListen: "Toque para ouvir" },
  en: { tapToListen: "Tap to listen" },
  es: { tapToListen: "Toca para escuchar" },
}
const OVERRIDE = { "pt-BR": {}, en: {}, es: {} }
for (const loc of Object.keys(KEYS)) {
  const file = path.join(DIR, `${loc}.json`)
  const dict = JSON.parse(fs.readFileSync(file, "utf8"))
  dict.Feed = dict.Feed || {}
  for (const [k, v] of Object.entries(KEYS[loc])) if (!(k in dict.Feed)) dict.Feed[k] = v
  for (const [k, v] of Object.entries(OVERRIDE[loc])) dict.Feed[k] = v
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n")
}
