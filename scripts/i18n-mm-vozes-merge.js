// Meu Mundo (08/12/2026): as VOZES faladas dos personagens — o volume próprio nas Configurações
// (features/meu-mundo/ui/opening/start-settings.tsx, canal "voice" do mixer) e a linha dos créditos
// (vozes geradas por IA). Idempotente (fill-if-absent). node <script> [pasta dos dicionários]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

const T = {
  "pt-BR": { stVolVoice: "Vozes dos personagens", stVoiceCredit: "As vozes dos personagens são geradas por IA (VoxCPM2)." },
  en: { stVolVoice: "Character voices", stVoiceCredit: "Character voices are AI-generated (VoxCPM2)." },
  es: { stVolVoice: "Voces de los personajes", stVoiceCredit: "Las voces de los personajes son generadas por IA (VoxCPM2)." },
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
