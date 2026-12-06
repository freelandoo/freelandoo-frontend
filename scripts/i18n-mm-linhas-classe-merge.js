// Meu Mundo (05/12/2026): as LINHAS DE CORPO das classes (features/meu-mundo/clan-lines.ts) — 3 vampiros
// e raposas com corpo próprio (Brasa, Rochedo, Manopla e Bruxa, cada um com menino e menina), o nome, o
// jeito do corpo na escolha da classe e os fragmentos da loja do Laboratório.
// Idempotente (fill-if-absent). node <script> [pasta dos dicionários]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

const NAMES = {
  vampiro_brasa: ["Vampiro Brasa", "Ember Vampire", "Vampiro Brasa"],
  vampira_brasa: ["Vampira Brasa", "Ember Vampire", "Vampira Brasa"],
  vampiro_rochedo: ["Vampiro Rochedo", "Boulder Vampire", "Vampiro Roca"],
  vampira_rochedo: ["Vampira Rochedo", "Boulder Vampire", "Vampira Roca"],
  raposa_manopla: ["Raposo Manopla", "Gauntlet Fox", "Zorro Guantelete"],
  raposa_manopla_f: ["Raposa Manopla", "Gauntlet Fox", "Zorra Guantelete"],
  raposa_bruxa: ["Raposo Bruxo", "Witch Fox", "Zorro Brujo"],
  raposa_bruxa_f: ["Raposa Bruxa", "Witch Fox", "Zorra Bruja"],
}
const HINTS = {
  vampiro_brasa: ["Diabrete magrelo; adulto vira um demônio de chama roxa, de espada.", "Skinny imp; as an adult he becomes a purple-flame demon, with a sword.", "Diablillo flaco; de adulto se vuelve un demonio de llama morada, con espada."],
  vampira_brasa: ["Diabrete magrela; adulta vira uma demônia de chama roxa, de espada.", "Skinny imp; as an adult she becomes a purple-flame demon, with a sword.", "Diablilla flaca; de adulta se vuelve una demonia de llama morada, con espada."],
  vampiro_rochedo: ["Demônio forte; adulto vira um gigante de armadura de 4 m, de martelo.", "Strong demon; as an adult he becomes a 4 m armored giant, with a hammer.", "Demonio fuerte; de adulto se vuelve un gigante acorazado de 4 m, con martillo."],
  vampira_rochedo: ["Demônia parruda; adulta vira uma gigante de armadura, de martelo.", "Sturdy demon; as an adult she becomes an armored giant, with a hammer.", "Demonia robusta; de adulta se vuelve una gigante acorazada, con martillo."],
  raposa_manopla: ["Manoplas mecânicas mágicas: atira com as mãos, o cajado fica nas costas.", "Magic mechanical gauntlets: shoots with his hands, the staff stays on his back.", "Guanteletes mecánicos mágicos: dispara con las manos, el bastón queda en la espalda."],
  raposa_manopla_f: ["Manoplas mecânicas mágicas: atira com as mãos, o cajado fica nas costas.", "Magic mechanical gauntlets: shoots with her hands, the staff stays on her back.", "Guanteletes mecánicos mágicos: dispara con las manos, el bastón queda en la espalda."],
  raposa_bruxa: ["Raposinho bruxo de chapéu; adulto vira um bruxo encapuzado, de cajado.", "Little witch fox in a hat; as an adult he becomes a hooded warlock, with a staff.", "Zorrito brujo con sombrero; de adulto se vuelve un brujo encapuchado, con bastón."],
  raposa_bruxa_f: ["Raposinha bruxa de chapéu; adulta vira uma bruxa encapuzada, de cajado.", "Little witch fox in a hat; as an adult she becomes a hooded witch, with a staff.", "Zorrita bruja con sombrero; de adulta se vuelve una bruja encapuchada, con bastón."],
}
const LANGS = ["pt-BR", "en", "es"]
const T = { "pt-BR": {}, en: {}, es: {} }
LANGS.forEach((lang, i) => {
  for (const [id, n] of Object.entries(NAMES)) {
    T[lang][`lineBody_${id}`] = n[i]
    T[lang][`lineBodyHint_${id}`] = HINTS[id][i]
    T[lang][`gear_frag_personagem_${id}`] = [`Fragmento de personagem: ${n[0]}`, `Character fragment: ${n[1]}`, `Fragmento de personaje: ${n[2]}`][i]
    T[lang][`gearDesc_frag_personagem_${id}`] = [
      `Junte 200 para despertar ${n[0]}. No Laboratório de Criogenia, "Usar fragmentos" desperta o personagem, com 15 anos. Só a loja de fragmentos do Laboratório vende.`,
      `Collect 200 to awaken ${n[1]}. At the Cryogenics Lab, "Use fragments" awakens the character at 15 years old. Only the Lab's fragment shop sells them.`,
      `Junta 200 para despertar a ${n[2]}. En el Laboratorio de Criogenia, "Usar fragmentos" despierta al personaje con 15 años. Solo la tienda de fragmentos del Laboratorio los vende.`,
    ][i]
  }
})
Object.assign(T["pt-BR"], { clanLineTitle: "Corpo", clanLineClassic: "Clássico", clanLineClassicHint: "O corpo de sempre: magrinho quando jovem, musculoso quando adulto." })
Object.assign(T.en, { clanLineTitle: "Body", clanLineClassic: "Classic", clanLineClassicHint: "The usual body: skinny when young, muscular as an adult." })
Object.assign(T.es, { clanLineTitle: "Cuerpo", clanLineClassic: "Clásico", clanLineClassicHint: "El cuerpo de siempre: delgado de joven, musculoso de adulto." })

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
