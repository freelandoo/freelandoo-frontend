// Falling Tails (18/12/2026): o jogo "Meu Mundo 3D" passa a se chamar FALLING TAILS (subtítulo
// "Blood & Sun"). Troca o NOME nos VALORES dos três dicionários; as chaves (MeuMundo.*, Profile.meuMundo,
// MeuMundoServer.<texto do back>) ficam como estão. OVERRIDE por regra, idempotente: rodar de novo não
// muda nada. "um mundo 3D" genérico (minúsculo) não é o nome e fica.
// node scripts/i18n-falling-tails-merge.js [pasta dos dicionários]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

const RULES = [
  [/Meu Mundo 3D|My World 3D|Mi Mundo 3D/g, "Falling Tails"],
  [/MEU MUNDO 3D|MY WORLD 3D|MI MUNDO 3D/g, "FALLING TAILS"],
  [/Meu Mundo|My World|Mi Mundo/g, "Falling Tails"],
  [/MEU MUNDO|MY WORLD|MI MUNDO/g, "FALLING TAILS"],
]

// valores escritos à mão (vencem a regra)
const OVERRIDE = {
  "pt-BR": { "HomeV2.gEyebrow": "Falling Tails · Blood & Sun" },
  en: { "HomeV2.gEyebrow": "Falling Tails · Blood & Sun" },
  es: { "HomeV2.gEyebrow": "Falling Tails · Blood & Sun" },
}

for (const loc of ["pt-BR", "en", "es"]) {
  const file = path.join(DIR, `${loc}.json`)
  const j = JSON.parse(fs.readFileSync(file, "utf8"))
  let n = 0
  ;(function walk(o) {
    for (const k of Object.keys(o)) {
      const v = o[k]
      if (v && typeof v === "object") walk(v)
      else if (typeof v === "string") {
        let w = v
        for (const [re, to] of RULES) w = w.replace(re, to)
        if (w !== v) {
          o[k] = w
          n++
        }
      }
    }
  })(j)
  for (const [dotted, val] of Object.entries(OVERRIDE[loc])) {
    const parts = dotted.split(".")
    let o = j
    for (const p of parts.slice(0, -1)) o = o[p] ?? (o[p] = {})
    const last = parts[parts.length - 1]
    if (o[last] !== val) {
      o[last] = val
      n++
    }
  }
  fs.writeFileSync(file, JSON.stringify(j, null, 2) + "\n")
  console.log(`${loc}: ${n} valores trocados`)
}
