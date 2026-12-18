// Falling Tails (18/12/2026, noite): modal de servidores refeito pela imagem do Alex
// (features/meu-mundo/ui/servers/server-modal.tsx): card "Continue sua jornada", lista única,
// rodapé com o escolhido e "Entrar no servidor".
// Idempotente (fill-if-absent). node <script> [pasta dos dicionários]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

const T = {
  "pt-BR": {
    svContinue: "Continue sua jornada",
    svLastServerShort: "Último servidor",
    svAvailable: "Servidores disponíveis",
    svSelected: "{nome} selecionado",
    svNoneSelected: "Escolha um servidor",
    svEnterServer: "Entrar no servidor",
    svConnecting: "Conectando…",
  },
  en: {
    svContinue: "Continue your journey",
    svLastServerShort: "Last server",
    svAvailable: "Available servers",
    svSelected: "{nome} selected",
    svNoneSelected: "Choose a server",
    svEnterServer: "Enter server",
    svConnecting: "Connecting…",
  },
  es: {
    svContinue: "Continúa tu viaje",
    svLastServerShort: "Último servidor",
    svAvailable: "Servidores disponibles",
    svSelected: "{nome} seleccionado",
    svNoneSelected: "Elige un servidor",
    svEnterServer: "Entrar al servidor",
    svConnecting: "Conectando…",
  },
}

for (const [lang, add] of Object.entries(T)) {
  const file = path.join(DIR, lang + ".json")
  const dict = JSON.parse(fs.readFileSync(file, "utf8"))
  const mm = dict.MeuMundo
  let n = 0
  for (const [k, v] of Object.entries(add)) if (!(k in mm)) { mm[k] = v; n++ }
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n")
  console.log(lang, "+" + n)
}
