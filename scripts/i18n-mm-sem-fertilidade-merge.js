// Namespace "MeuMundo" — 2026-12-10: a fertilidade saiu do jogo (pedido do Alex).
// Tira as chaves que só serviam a ela e reescreve o efeito do Elixir de Ferro (OVERRIDE).
// Idempotente. Rodar: node scripts/i18n-mm-sem-fertilidade-merge.js
const fs = require("fs")
const path = require("path")

const dir = path.join(__dirname, "..", "messages")

const REMOVE = ["atFertility", "atFertilityText", "sgFertWhere"]

const OVERRIDE = {
  lkFxAnabolic: [
    "Força no treino em dobro e cresce mais rápido. Pesa no Desgaste.",
    "Double strength from training and faster growth. Adds to Wear.",
    "Fuerza del entrenamiento al doble y crece más rápido. Suma Desgaste.",
  ],
}

for (const [file, idx] of [["pt-BR.json", 0], ["en.json", 1], ["es.json", 2]]) {
  const p = path.join(dir, file)
  const d = JSON.parse(fs.readFileSync(p, "utf8"))
  const mm = (d.MeuMundo = d.MeuMundo || {})
  let removed = 0
  let changed = 0
  for (const k of REMOVE) if (k in mm) (delete mm[k], removed++)
  for (const [k, vals] of Object.entries(OVERRIDE)) if (mm[k] !== vals[idx]) ((mm[k] = vals[idx]), changed++)
  fs.writeFileSync(p, JSON.stringify(d, null, 2) + "\n", "utf8")
  console.log(`${file}: -${removed} chaves, ${changed} reescritas`)
}
