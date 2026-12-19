// Meu Mundo 3D — G6 (19/12/2026): textos que a prova das LIÇÕES TRAVADAS pediu (ui/guide/trail/trail-host.tsx).
// Namespace "MeuMundo". Idempotente; OVERRIDE (o valor daqui vence).
// Rodar: node scripts/i18n-mm-g6-prova-merge.js
const fs = require("fs")
const path = require("path")

const root = path.join(__dirname, "..")
const TEXT = {
  trLeave: ["Agora saia pela porta: o menu fica lá fora.", "Now go out the door: the menu is outside.", "Ahora sal por la puerta: el menú está afuera."],
  trArmoryOpen: ["Fale com quem está no balcão para ver as armas.", "Talk to whoever is at the counter to see the weapons.", "Habla con quien está en el mostrador para ver las armas."],
  trForgePick: ["Escolha a arma: toque na carta.", "Pick the weapon: tap the card.", "Elige el arma: toca la carta."],
  trRefinePick: ["Escolha a sua arma: toque na carta.", "Pick your weapon: tap the card.", "Elige tu arma: toca la carta."],
  trSparkWalk: ["Siga o caminho que brilha até a Fonte do Éter, na pracinha do bairro.", "Follow the glowing path to the Aether Fountain, in the neighborhood square.", "Sigue el camino que brilla hasta la Fuente del Éter, en la placita del barrio."],
  trSparkDo: ["Toque em Convocar, na Fonte.", "Tap Summon at the Fountain.", "Toca Convocar en la Fuente."],
  trWalkEnter: ["Chegou na porta: entre.", "You reached the door: go in.", "Llegaste a la puerta: entra."],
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
console.log(`i18n G6 prova: ${changed} chaves gravadas`)
