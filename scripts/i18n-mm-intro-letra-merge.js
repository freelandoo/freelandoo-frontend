// Falling Tails (18/12/2026): LETRA de "Capsule Three (Godslayer)" em legenda na intro grande
// (features/meu-mundo/ui/opening/intro-film.tsx + intro-lyrics.ts). en = letra original.
// Idempotente; mudar valor = OVERRIDE. node <script> [pasta dos dicionários]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

const T = {
  "pt-BR": {
    "ilFilmLabel": "Intro do jogo",
    "ilL01": "Gravaram nossos nomes na pedra, nos acorrentaram à eternidade",
    "ilL02": "Depois despejaram seu veneno verde em nossas gargantas",
    "ilL03": "Sob uma cruz invertida de miséria",
    "ilL04": "De joelhos, você vai sangrar pelo trono?",
    "ilL05": "Porque os deuses viraram pedra (pedra, pedra)",
    "ilL06": "Nenhuma coroa é mais fria que uma coroa de vidro",
    "ilL07": "Quando seu pelo vira cinza e a luz do sol não dura",
    "ilL08": "E eles rezam: eu não quero me curvar (ah), ela não quer se dobrar",
    "ilL09": "(Ah) Não quero servir ao sol, estou fugindo agora mesmo",
    "ilL10": "Bem-vindos ao fim dos deuses",
    "ilL11": "Suas estátuas ocas e pintadas de ganância",
    "ilL12": "Ah-ha-ha-ha-ha",
    "ilL13": "Ah, queime o altar com uma lâmina roubada",
    "ilL14": "Raposa e Vampiro fugindo da bagunça que eles fizeram",
    "ilL15": "Nenhuma dívida a mais para pagar",
    "ilL16": "Tique-taque-taque, veja os domínios caírem",
    "ilL17": "(Agora estamos por nossa conta)",
    "ilL18": "É uma guerra contra o divino",
    "ilL19": "(Derrubando o trono)",
    "ilL46": "Drene as estátuas (acorde quem dorme, agora)",
    "ilL47": "Acordei no gelo da Cápsula Três",
    "ilL48": "Agora estou arrastando o seu céu de joelhos ao chão",
    "ilL49": "Curvem-se a mim"
  },
  "en": {
    "ilFilmLabel": "Game intro",
    "ilL01": "They carved our names in stone, chained us to eternity",
    "ilL02": "Then they poured their green poison down our throats",
    "ilL03": "Beneath an upside-down cross of misery",
    "ilL04": "On your knees, will you bleed for the throne?",
    "ilL05": "'Cause the gods have turned to stone (stone, stone)",
    "ilL06": "No crown is ever colder than a crown made of glass",
    "ilL07": "When your fur turns to ash and the sunlight won't last",
    "ilL08": "And they pray: I don't wanna bend (ah), she don't wanna bow",
    "ilL09": "(Ah) I don't wanna serve the sun, I'm breaking out right now",
    "ilL10": "Welcome to the end of the gods",
    "ilL11": "You hollow, painted statues of greed",
    "ilL12": "Ah-ha-ha-ha-ha",
    "ilL13": "Ah, burn the altar with a stolen blade",
    "ilL14": "Fox and Vampire running from the mess they made",
    "ilL15": "No more debt to be paid",
    "ilL16": "Tick-tock-tock, watch the domains drop",
    "ilL17": "(Now we're on our own)",
    "ilL18": "It's a war on the divine",
    "ilL19": "(Breaking down the throne)",
    "ilL46": "Drain the statues (wake the sleeper now)",
    "ilL47": "I woke up in the ice of Capsule Three",
    "ilL48": "Now I'm dragging your heaven down to its knees",
    "ilL49": "Bow to me"
  },
  "es": {
    "ilFilmLabel": "Intro del juego",
    "ilL01": "Grabaron nuestros nombres en piedra, nos encadenaron a la eternidad",
    "ilL02": "Luego vertieron su veneno verde en nuestras gargantas",
    "ilL03": "Bajo una cruz invertida de miseria",
    "ilL04": "De rodillas, ¿vas a sangrar por el trono?",
    "ilL05": "Porque los dioses se volvieron piedra (piedra, piedra)",
    "ilL06": "Ninguna corona es más fría que una corona de cristal",
    "ilL07": "Cuando tu pelaje se vuelve ceniza y la luz del sol no dura",
    "ilL08": "Y ellos rezan: no quiero doblegarme (ah), ella no quiere inclinarse",
    "ilL09": "(Ah) No quiero servir al sol, me escapo ahora mismo",
    "ilL10": "Bienvenidos al fin de los dioses",
    "ilL11": "Ustedes, estatuas huecas y pintadas de codicia",
    "ilL12": "Ah-ja-ja-ja-ja",
    "ilL13": "Ah, quema el altar con una hoja robada",
    "ilL14": "Zorro y Vampiro huyendo del desastre que ellos hicieron",
    "ilL15": "No hay más deuda que pagar",
    "ilL16": "Tic-tac-tac, mira caer los dominios",
    "ilL17": "(Ahora estamos solos)",
    "ilL18": "Es una guerra contra lo divino",
    "ilL19": "(Derribando el trono)",
    "ilL46": "Drena las estatuas (despierta al durmiente ya)",
    "ilL47": "Desperté en el hielo de la Cápsula Tres",
    "ilL48": "Ahora arrastro tu cielo hasta ponerlo de rodillas",
    "ilL49": "Inclínense ante mí"
  }
}

for (const [lang, add] of Object.entries(T)) {
  const file = path.join(DIR, lang + ".json")
  const dict = JSON.parse(fs.readFileSync(file, "utf8"))
  const mm = dict.MeuMundo
  if (!mm) throw new Error("sem MeuMundo em " + lang)
  let n = 0
  for (const [k, v] of Object.entries(add)) if (mm[k] !== v) { mm[k] = v; n++ }
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n")
  console.log(lang, "+" + n)
}
