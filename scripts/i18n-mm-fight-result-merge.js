// Meu Mundo — tela de resultado da luta em página inteira (10/12/2026).
// Idempotente: só chaves novas (fill-if-absent); valor trocado vai em OVERRIDE.
// node scripts/i18n-mm-fight-result-merge.js [pasta dos dicionários]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")
const KEYS = {
  "pt-BR": { fightResTabs: "Resultado", fightResTabStatus: "STATUS", fightResTabItems: "ITENS", fightResDrops: "Drops obtidos", fightResGains: "Status ganhos", fightResItemsWon: "Itens conquistados", fightResNoDrops: "Nada caiu desta vez.", fightResNoGains: "Nenhum status mudou nesta luta.", fightResHintA: "Vá para a aba", fightResHintTab: "Itens", fightResHintB: "para conferir os itens obtidos.", fightResHintPick: "Toque num item para ver a ficha dele.", fightResGot: "Obtido nesta luta", fightResWallet: "Na carteira", fightResLevelNow: "Nível de aventura", fightResFragProgress: "Progresso da coleção", fightResFragLeft: "Faltam {n}", fightResLoadingItem: "Abrindo a ficha…" },
  en: { fightResTabs: "Result", fightResTabStatus: "STATUS", fightResTabItems: "ITEMS", fightResDrops: "Drops", fightResGains: "Stats gained", fightResItemsWon: "Items won", fightResNoDrops: "Nothing dropped this time.", fightResNoGains: "No stat changed in this fight.", fightResHintA: "Go to the", fightResHintTab: "Items", fightResHintB: "tab to check what you got.", fightResHintPick: "Tap an item to see its details.", fightResGot: "Won in this fight", fightResWallet: "In your wallet", fightResLevelNow: "Adventure level", fightResFragProgress: "Collection progress", fightResFragLeft: "{n} to go", fightResLoadingItem: "Opening the details…" },
  es: { fightResTabs: "Resultado", fightResTabStatus: "ESTADO", fightResTabItems: "OBJETOS", fightResDrops: "Botín obtenido", fightResGains: "Estado ganado", fightResItemsWon: "Objetos conseguidos", fightResNoDrops: "Esta vez no cayó nada.", fightResNoGains: "Ningún atributo cambió en esta pelea.", fightResHintA: "Ve a la pestaña", fightResHintTab: "Objetos", fightResHintB: "para ver lo que obtuviste.", fightResHintPick: "Toca un objeto para ver su ficha.", fightResGot: "Obtenido en esta pelea", fightResWallet: "En la cartera", fightResLevelNow: "Nivel de aventura", fightResFragProgress: "Progreso de la colección", fightResFragLeft: "Faltan {n}", fightResLoadingItem: "Abriendo la ficha…" },
}
const OVERRIDE = { "pt-BR": {}, en: {}, es: {} }
for (const loc of Object.keys(KEYS)) {
  const file = path.join(DIR, `${loc}.json`)
  const dict = JSON.parse(fs.readFileSync(file, "utf8"))
  for (const [k, v] of Object.entries(KEYS[loc])) if (!(k in dict.MeuMundo)) dict.MeuMundo[k] = v
  for (const [k, v] of Object.entries(OVERRIDE[loc])) dict.MeuMundo[k] = v
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n")
}
