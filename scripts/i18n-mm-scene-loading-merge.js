// Meu Mundo (05/12/2026): a tela de carregamento entre cenas (features/meu-mundo/ui/loading).
// Idempotente (fill-if-absent). node <script> [pasta dos dicionários]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

const T = {
  "pt-BR": {
    loadEyebrow: "Carregando",
    loadTo_inicio: "Meu Mundo",
    loadTo_bairro: "O bairro",
    loadTo_centro: "O centro",
    loadTo_predio: "Por dentro",
    loadTo_casa: "Sua casa",
    loadTo_dominio: "O Domínio",
    loadTo_luta: "A luta",
    loadTo_minijogo: "O minijogo",
    loadTo_laboratorio: "O laboratório",
    loadTip1: "Quem não tem personalidade luta sempre igual; quem tem pode surpreender.",
    loadTip2: "Energia zerada manda para casa: um café vale mais três lutas.",
    loadTip3: "Os monstros da rua só saem de noite, das 18h às 6h.",
    loadTip4: "Toda luta abre na tela de versus e só começa no seu botão.",
    loadTip5: "A arma muda o modelo, o rastro e o bônus; os golpes vêm do personagem.",
    loadTip6: "Velho pede criogenia: misture antes que seja tarde.",
    loadTip7: "Nos minijogos, vaga vazia vira computador depois de um minuto.",
    loadTip8: "Cada personagem tem o seu nível de aventura: trocou, começa do 1.",
  },
  en: {
    loadEyebrow: "Loading",
    loadTo_inicio: "My World",
    loadTo_bairro: "The neighborhood",
    loadTo_centro: "Downtown",
    loadTo_predio: "Inside",
    loadTo_casa: "Your home",
    loadTo_dominio: "The Domain",
    loadTo_luta: "The fight",
    loadTo_minijogo: "The minigame",
    loadTo_laboratorio: "The lab",
    loadTip1: "Without a personality you always fight the same; with one you can surprise.",
    loadTip2: "Zero energy sends you home: a coffee is worth three more fights.",
    loadTip3: "Street monsters only come out at night, from 6 PM to 6 AM.",
    loadTip4: "Every fight opens on the versus screen and only starts at your button.",
    loadTip5: "The weapon changes the model, the trail and the bonus; the moves come from the character.",
    loadTip6: "The old ones need cryogenics: mix them before it's too late.",
    loadTip7: "In minigames, an empty slot becomes a computer after one minute.",
    loadTip8: "Each character has its own adventure level: switch, and it starts at 1.",
  },
  es: {
    loadEyebrow: "Cargando",
    loadTo_inicio: "Mi Mundo",
    loadTo_bairro: "El barrio",
    loadTo_centro: "El centro",
    loadTo_predio: "Por dentro",
    loadTo_casa: "Tu casa",
    loadTo_dominio: "El Dominio",
    loadTo_luta: "La pelea",
    loadTo_minijogo: "El minijuego",
    loadTo_laboratorio: "El laboratorio",
    loadTip1: "Sin personalidad se pelea siempre igual; con ella se puede sorprender.",
    loadTip2: "Con la energía en cero vuelves a casa: un café vale tres peleas más.",
    loadTip3: "Los monstruos de la calle solo salen de noche, de 18 h a 6 h.",
    loadTip4: "Toda pelea abre en la pantalla de versus y solo empieza con tu botón.",
    loadTip5: "El arma cambia el modelo, la estela y el bono; los golpes vienen del personaje.",
    loadTip6: "Los viejos piden criogenia: mézclalos antes de que sea tarde.",
    loadTip7: "En los minijuegos, la plaza vacía pasa a ser computadora tras un minuto.",
    loadTip8: "Cada personaje tiene su propio nivel de aventura: si cambias, empieza en 1.",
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
