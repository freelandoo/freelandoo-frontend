// Meu Mundo (07/12/2026): as 16 LINHAS DE CORPO com o modelo do Tripo do Alex — a escolha por família
// (Brasa, Rochedo, Manopla, Bruxa) com o par em 3D e o botão "Adulto" de segurar, as dicas novas de cada
// linha (os adultos mudaram de desenho: OVERRIDE) e os 4 poderes (abilities/signatures.ts line_*).
// Idempotente: chave nova entra se faltar; OVERRIDE troca o valor sempre. node <script> [pasta dos dicionários]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")
const LANGS = ["pt-BR", "en", "es"]

const ADD = {
  lineFamily_brasa: ["Brasa", "Ember", "Brasa"],
  lineFamily_rochedo: ["Rochedo", "Boulder", "Roca"],
  lineFamily_manopla: ["Manopla", "Gauntlet", "Guantelete"],
  lineFamily_bruxa: ["Bruxa", "Witch", "Bruja"],
  clanAdultHold: ["Adulto", "Adult", "Adulto"],
}
const POWERS = {
  LineBrasa: [
    ["Chama do Abismo", "Corte de Brasa Roxa", "Salto do Diabrete", "Couraça de Pedra Viva"],
    ["Abyss Flame", "Purple Ember Slash", "Imp Leap", "Living Stone Plate"],
    ["Llama del Abismo", "Corte de Brasa Morada", "Salto del Diablillo", "Coraza de Piedra Viva"],
  ],
  LineRochedo: [
    ["Racha-Mundo", "Martelo Rachado", "Asa de Rocha", "Sobretudo de Prata"],
    ["World Splitter", "Cracked Hammer", "Rock Wing", "Silver Greatcoat"],
    ["Parte-Mundos", "Martillo Agrietado", "Ala de Roca", "Gabán de Plata"],
  ],
  LineManopla: [
    ["Caldeira de Latão", "Soco-Canhão", "Arranque a Vapor", "Manoplas em Cruz"],
    ["Brass Boiler", "Cannon Punch", "Steam Burst", "Crossed Gauntlets"],
    ["Caldera de Latón", "Puño Cañón", "Arranque a Vapor", "Guanteletes en Cruz"],
  ],
  LineBruxa: [
    ["Feitiço da Raiz Verde", "Chuva de Cristal", "Pulo do Fogo-Fátuo", "Círculo da Bruxa"],
    ["Green Root Hex", "Crystal Rain", "Will-o'-Wisp Hop", "Witch's Circle"],
    ["Hechizo de Raíz Verde", "Lluvia de Cristal", "Salto del Fuego Fatuo", "Círculo de la Bruja"],
  ],
}
for (const [k, langs] of Object.entries(POWERS)) {
  ;["Ult", "Slash", "Dash", "Shield"].forEach((part, j) => {
    ADD[`ability${k}${part}`] = langs.map((l) => l[j])
  })
}
const OVERRIDE = {
  lineBodyHint_vampiro_brasa: [
    "Diabrete de orelhonas; adulto vira um demônio de armadura de pedra, de espada.",
    "Big-eared imp; as an adult he becomes a stone-armored demon, with a sword.",
    "Diablillo orejón; de adulto se vuelve un demonio de armadura de piedra, con espada.",
  ],
  lineBodyHint_vampira_brasa: [
    "Diabrete de orelhonas; adulta vira uma demônia de armadura de pedra, de espada.",
    "Big-eared imp; as an adult she becomes a stone-armored demon, with a sword.",
    "Diablilla orejona; de adulta se vuelve una demonia de armadura de piedra, con espada.",
  ],
  lineBodyHint_vampiro_rochedo: [
    "Demônio de rachaduras brilhando; adulto de cabelo branco e sobretudo prata, de martelo.",
    "Demon with glowing cracks; as an adult, white hair and a silver greatcoat, with a hammer.",
    "Demonio de grietas brillantes; de adulto, pelo blanco y gabán de plata, con martillo.",
  ],
  lineBodyHint_vampira_rochedo: [
    "Demônia de rachaduras brilhando; adulta de cabelo branco e sobretudo prata, de martelo.",
    "Demon with glowing cracks; as an adult, white hair and a silver greatcoat, with a hammer.",
    "Demonia de grietas brillantes; de adulta, pelo blanco y gabán de plata, con martillo.",
  ],
  lineBodyHint_raposa_manopla: [
    "Manoplas de latão: atira com as mãos; adulto vira mecha de mão e canhão.",
    "Brass gauntlets: shoots with his hands; as an adult he becomes a mech with a hand and a cannon.",
    "Guanteletes de latón: dispara con las manos; de adulto se vuelve un mecha de mano y cañón.",
  ],
  lineBodyHint_raposa_manopla_f: [
    "Manoplas de latão: atira com as mãos; adulta vira mecha de mão e canhão.",
    "Brass gauntlets: shoots with her hands; as an adult she becomes a mech with a hand and a cannon.",
    "Guanteletes de latón: dispara con las manos; de adulta se vuelve un mecha de mano y cañón.",
  ],
  lineBodyHint_raposa_bruxa: [
    "Raposinho bruxo de chapéu; adulto vira fera de juba com cristal verde, de cajado.",
    "Little witch fox in a hat; as an adult he becomes a maned beast with a green crystal, with a staff.",
    "Zorrito brujo con sombrero; de adulto se vuelve una fiera de melena con cristal verde, con bastón.",
  ],
  lineBodyHint_raposa_bruxa_f: [
    "Raposinha bruxa de chapéu; adulta vira fera de juba com cristal verde, de cajado.",
    "Little witch fox in a hat; as an adult she becomes a maned beast with a green crystal, with a staff.",
    "Zorrita bruja con sombrero; de adulta se vuelve una fiera de melena con cristal verde, con bastón.",
  ],
}

LANGS.forEach((lang, i) => {
  const file = path.join(DIR, lang + ".json")
  const dict = JSON.parse(fs.readFileSync(file, "utf8"))
  const mm = dict.MeuMundo
  if (!mm) throw new Error("sem MeuMundo em " + lang)
  let n = 0
  for (const [k, v] of Object.entries(ADD)) if (!(k in mm)) { mm[k] = v[i]; n++ }
  let o = 0
  for (const [k, v] of Object.entries(OVERRIDE)) if (mm[k] !== v[i]) { mm[k] = v[i]; o++ }
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n")
  console.log(lang, "+" + n, "override " + o)
})
