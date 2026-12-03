// Meu Mundo 3D — destino no mapa da cidade com a seta do guia (03/12, pedido do Alex).
// Namespace "MeuMundo". Idempotente: preenche o que falta; OVERRIDE troca valor que mudou.
// Rodar: node scripts/i18n-mm-mapa-destino-merge.js
const fs = require("fs")
const path = require("path")

const dir = path.join(__dirname, "..", "messages")

const KEYS = {
  mapPickHint: [
    "Toque num lugar do mapa: a seta mostra o caminho até lá.",
    "Tap a place on the map: the arrow shows the way there.",
    "Toca un lugar del mapa: la flecha muestra el camino hasta allí.",
  ],
  mapGoTo: ["Marcar caminho até {name}", "Mark the way to {name}", "Marcar el camino hasta {name}"],
  mapTargetOn: ["Caminho marcado: {name}", "Way marked: {name}", "Camino marcado: {name}"],
  mapTargetClear: ["Tirar caminho", "Clear the way", "Quitar camino"],
  mapPoint: ["Ponto marcado", "Marked spot", "Punto marcado"],
}


// valores que mudaram depois de publicados (vazio por enquanto)
const OVERRIDE = {}

const LOCALES = ["pt-BR", "en", "es"]
LOCALES.forEach((loc, i) => {
  const file = path.join(dir, `${loc}.json`)
  const dict = JSON.parse(fs.readFileSync(file, "utf8"))
  const ns = (dict.MeuMundo = dict.MeuMundo || {})
  let added = 0
  let changed = 0
  for (const [k, v] of Object.entries(KEYS)) {
    if (!(k in ns)) {
      ns[k] = v[i]
      added++
    }
  }
  for (const [k, v] of Object.entries(OVERRIDE)) {
    if (ns[k] !== v[i]) {
      ns[k] = v[i]
      changed++
    }
  }
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n")
  console.log(`${loc}: +${added} ~${changed}`)
})
