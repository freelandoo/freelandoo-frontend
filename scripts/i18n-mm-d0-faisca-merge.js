// Meu Mundo — D0 (10/12/2026): sem sorteio pago. O Doutor não vende mais o Ticket de Faísca por Gold; a vitrine
// dele mostra só os Banners da Fonte, e a Fonte se paga só com a Faísca de Éter (ganha jogando).
// Chaves novas (as antigas ficam por causa do texto já traduzido; a tela não usa mais).
// Idempotente: chave nova entra; valor que mudou é ATUALIZADO (OVERRIDE).
// Rodar: node scripts/i18n-mm-d0-faisca-merge.js
const fs = require("fs")
const path = require("path")

const KEYS = {
  // balcão do Doutor (place-view) e a vitrine (ui/lab/ticket-shop.tsx)
  pvFonteBanners: ["Ver os Banners da Fonte", "See the Fountain banners", "Ver los banners de la Fuente"],
  tsTitleD0: ["Doutor · Banners da Fonte", "Doctor · Fountain banners", "Doctor · Banners de la Fuente"],
  tsLineD0: [
    "“A Faísca não se compra: vem dos Domínios, dos minijogos e da Loja de troca. Aqui eu só mostro o que a Fonte pode dar — quem convoca é a água.”",
    "“Sparks are not for sale: they come from the Domains, the minigames and the Exchange Shop. Here I only show what the Fountain can give — the water does the summoning.”",
    "“La Chispa no se compra: viene de los Dominios, los minijuegos y la Tienda de canje. Aquí solo muestro lo que la Fuente puede dar — quien convoca es el agua.”",
  ],
  // Fonte (gacha-panel)
  gaRuleSparkD0: [
    "Faísca de Éter só se ganha jogando (Domínios, minijogos e Loja de troca). Não se compra com Gold nem com Esmeralda.",
    "Aether Sparks are only earned by playing (Domains, minigames and the Exchange Shop). They cannot be bought with Gold or Emerald.",
    "La Chispa de Éter solo se gana jugando (Dominios, minijuegos y Tienda de canje). No se compra con Gold ni con Esmeralda.",
  ],
  gaNoSparkD0: [
    "Sem Faísca de Éter: ganhe jogando nos Domínios, nos minijogos e na Loja de troca.",
    "No Aether Sparks: earn them by playing in the Domains, the minigames and the Exchange Shop.",
    "Sin Chispa de Éter: gánala jugando en los Dominios, los minijuegos y la Tienda de canje.",
  ],
}

const dir = path.join(__dirname, "..", "messages")
let changed = 0
for (const [i, locale] of ["pt-BR", "en", "es"].entries()) {
  const file = path.join(dir, `${locale}.json`)
  const json = JSON.parse(fs.readFileSync(file, "utf8"))
  json.MeuMundo = json.MeuMundo || {}
  for (const [key, vals] of Object.entries(KEYS)) {
    if (json.MeuMundo[key] !== vals[i]) {
      json.MeuMundo[key] = vals[i]
      changed++
    }
  }
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + "\n")
}
console.log(`i18n meu-mundo D0 (Faísca só jogando): ${changed} chaves gravadas`)
