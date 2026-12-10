// Meu Mundo (09/12/2026): a aba "Admin" das Configurações da tela de início
// (features/meu-mundo/ui/opening/start-settings.tsx) com o botão de zerar o progresso da própria conta.
// Idempotente (fill-if-absent). node <script> [pasta dos dicionários]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

const T = {
  "pt-BR": {
    stAdmin: "Admin",
    stResetTitle: "Zerar meu progresso",
    stResetLead: "Apaga TODO o progresso do Meu Mundo desta conta para testar o jogo do zero: personagens, mochila, missões, nível do treinador, néctar, Arquivo, Domínios, classe, casa e placares. Não dá para desfazer.",
    stResetKeeps: "Fica como está: Esmeralda, Pólens, convites trocados com outras pessoas e as configurações deste aparelho.",
    stResetType: "Para confirmar, digite {word}:",
    stResetWord: "ZERAR",
    stResetBtn: "Zerar meu progresso",
    stResetting: "Zerando…",
    stResetDone: "Progresso zerado. Recomeçando…",
    stResetFail: "Não deu para zerar: {err}",
  },
  en: {
    stAdmin: "Admin",
    stResetTitle: "Reset my progress",
    stResetLead: "Deletes ALL of this account's Meu Mundo progress so you can test the game from scratch: characters, backpack, quests, trainer level, nectar, Archive, Domains, class, house and scores. This cannot be undone.",
    stResetKeeps: "Kept as is: Emeralds, Pollens, invites exchanged with other people and this device's settings.",
    stResetType: "To confirm, type {word}:",
    stResetWord: "RESET",
    stResetBtn: "Reset my progress",
    stResetting: "Resetting…",
    stResetDone: "Progress reset. Starting over…",
    stResetFail: "Could not reset: {err}",
  },
  es: {
    stAdmin: "Admin",
    stResetTitle: "Reiniciar mi progreso",
    stResetLead: "Borra TODO el progreso de Meu Mundo de esta cuenta para probar el juego desde cero: personajes, mochila, misiones, nivel del entrenador, néctar, Archivo, Dominios, clase, casa y marcadores. No se puede deshacer.",
    stResetKeeps: "Se mantiene igual: Esmeraldas, Pólenes, invitaciones intercambiadas con otras personas y la configuración de este dispositivo.",
    stResetType: "Para confirmar, escribe {word}:",
    stResetWord: "REINICIAR",
    stResetBtn: "Reiniciar mi progreso",
    stResetting: "Reiniciando…",
    stResetDone: "Progreso reiniciado. Empezando de nuevo…",
    stResetFail: "No se pudo reiniciar: {err}",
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
