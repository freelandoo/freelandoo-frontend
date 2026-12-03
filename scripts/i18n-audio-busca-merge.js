// Namespace "Composer" — busca enquanto digita na biblioteca de músicas
// (exatas + relacionadas). Idempotente, fill-if-absent.
// Rodar: node scripts/i18n-audio-busca-merge.js
const fs = require("fs")
const path = require("path")

const dir = path.join(__dirname, "..", "messages")

const COMPOSER = {
  "audio.searchSmart": ["Busque por tema: boleto, natal, ex, funk…", "Search by theme: bills, christmas, ex, funk…", "Busca por tema: facturas, navidad, ex, funk…"],
  "audio.clearSearch": ["Limpar busca", "Clear search", "Limpiar búsqueda"],
  "audio.typeMore": ["Digite pelo menos 3 letras para buscar.", "Type at least 3 letters to search.", "Escribe al menos 3 letras para buscar."],
  "audio.noExact": ["Nenhuma com esse nome — veja as parecidas:", "None with that name — see similar ones:", "Ninguna con ese nombre — mira las parecidas:"],
  "audio.related": ["Relacionadas", "Related", "Relacionadas"],
}

const GROUPS = { Composer: COMPOSER }

function load(file) {
  return JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"))
}
function save(file, obj) {
  fs.writeFileSync(path.join(dir, file), JSON.stringify(obj, null, 2) + "\n", "utf8")
}
function fill(target, ns, key, val) {
  if (!target[ns]) target[ns] = {}
  if (!(key in target[ns])) {
    target[ns][key] = val
    return 1
  }
  return 0
}

for (const [file, idx] of [["pt-BR.json", 0], ["en.json", 1], ["es.json", 2]]) {
  const d = load(file)
  let added = 0
  for (const [ns, group] of Object.entries(GROUPS)) {
    for (const [k, vals] of Object.entries(group)) added += fill(d, ns, k, vals[idx])
  }
  save(file, d)
  console.log(`${file}: +${added} chaves`)
}
