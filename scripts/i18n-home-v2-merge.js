// Home (v2), 2026-12-03: a home nova (vinda da apresentação). Namespace "HomeV2".
// Os textos moram em components/home/v2/copy.cjs ([pt, en, es]).
// Idempotente: fill-if-absent; chaves em OVERRIDE trocam o valor que já existe.
// Rodar: node scripts/i18n-home-v2-merge.js
const fs = require("fs")
const path = require("path")

const COPY = require("../components/home/v2/copy.cjs")
const OVERRIDE = new Set([])
const dir = path.join(__dirname, "..", "messages")
const LOCALES = [["pt-BR", 0], ["en", 1], ["es", 2]]

for (const [loc, idx] of LOCALES) {
  const file = path.join(dir, `${loc}.json`)
  const json = JSON.parse(fs.readFileSync(file, "utf8"))
  const ns = (json.HomeV2 = json.HomeV2 || {})
  let added = 0
  for (const [k, vals] of Object.entries(COPY)) {
    if (ns[k] === undefined || OVERRIDE.has(k)) {
      if (ns[k] !== vals[idx]) added++
      ns[k] = vals[idx]
    }
  }
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + "\n")
  console.log(`${loc}: +${added}`)
}
