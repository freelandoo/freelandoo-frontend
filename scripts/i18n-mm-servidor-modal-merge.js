// Falling Tails (18/12/2026): tela de título → botão "Escolher servidor" → MODAL de servidores dividido
// (features/meu-mundo/ui/opening/opening-title.tsx e ui/servers/server-modal.tsx): todos os servidores
// (no ar e fora do ar) à esquerda; o atual e o histórico à direita.
// Idempotente (fill-if-absent). node <script> [pasta dos dicionários]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

const T = {
  "pt-BR": {
    opChooseServer: "Escolher servidor",
    opShowMenu: "Mostrar o menu",
    svModalTitle: "Escolher servidor",
    svAllServers: "Servidores",
    svOfflineGroup: "Fora do ar",
    svDraining: "Desligando",
    svOffline: "Fora do ar",
    svNoneOnline: "Nenhum servidor no ar agora.",
    svYouAreIn: "Você está em",
    svLastServer: "Seu último servidor",
    svNoCurrent: "Você ainda não entrou em nenhum servidor.",
    svHistory: "Por onde você já passou",
    svVisitWhen: "Última vez: {data}",
    svNoHistory: "Os servidores por onde você passar aparecem aqui.",
  },
  en: {
    opChooseServer: "Choose server",
    opShowMenu: "Show the menu",
    svModalTitle: "Choose server",
    svAllServers: "Servers",
    svOfflineGroup: "Offline",
    svDraining: "Shutting down",
    svOffline: "Offline",
    svNoneOnline: "No server is online right now.",
    svYouAreIn: "You are in",
    svLastServer: "Your last server",
    svNoCurrent: "You haven't joined any server yet.",
    svHistory: "Where you've been",
    svVisitWhen: "Last time: {data}",
    svNoHistory: "The servers you visit show up here.",
  },
  es: {
    opChooseServer: "Elegir servidor",
    opShowMenu: "Mostrar el menú",
    svModalTitle: "Elegir servidor",
    svAllServers: "Servidores",
    svOfflineGroup: "Fuera de línea",
    svDraining: "Apagándose",
    svOffline: "Fuera de línea",
    svNoneOnline: "No hay ningún servidor en línea ahora.",
    svYouAreIn: "Estás en",
    svLastServer: "Tu último servidor",
    svNoCurrent: "Todavía no entraste en ningún servidor.",
    svHistory: "Por dónde ya pasaste",
    svVisitWhen: "Última vez: {data}",
    svNoHistory: "Los servidores por los que pases aparecen aquí.",
  },
}

for (const [lang, add] of Object.entries(T)) {
  const file = path.join(DIR, lang + ".json")
  const dict = JSON.parse(fs.readFileSync(file, "utf8"))
  const mm = dict.MeuMundo
  if (!mm) throw new Error("sem MeuMundo em " + lang)
  let n = 0
  for (const [k, v] of Object.entries(add)) if (!(k in mm)) { mm[k] = v; n++ }
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n")
  console.log(lang, "+" + n)
}
