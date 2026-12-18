// Falling Tails (18/12/2026): ABERTURA + TÍTULO na tela de início (features/meu-mundo/ui/opening/opening-title.tsx) —
// convite de entrar (toque/tecla), pular o filme, ligar o som.
// Idempotente (fill-if-absent). node <script> [pasta dos dicionários]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

const T = {
  "pt-BR": {
    opTapAnywhere: "Toque em qualquer lugar da tela",
    opPressAnyKey: "Aperte qualquer tecla",
    opSkip: "Pular",
    opSoundOn: "Ligar o som",
    opFilmLabel: "Abertura do jogo",
    opTitleAlt: "Falling Tails: Blood & Sun",
  },
  en: {
    opTapAnywhere: "Tap anywhere on the screen",
    opPressAnyKey: "Press any key",
    opSkip: "Skip",
    opSoundOn: "Turn sound on",
    opFilmLabel: "Game opening",
    opTitleAlt: "Falling Tails: Blood & Sun",
  },
  es: {
    opTapAnywhere: "Toca en cualquier lugar de la pantalla",
    opPressAnyKey: "Pulsa cualquier tecla",
    opSkip: "Saltar",
    opSoundOn: "Activar el sonido",
    opFilmLabel: "Apertura del juego",
    opTitleAlt: "Falling Tails: Blood & Sun",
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
