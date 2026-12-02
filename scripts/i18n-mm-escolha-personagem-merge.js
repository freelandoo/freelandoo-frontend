// Meu Mundo (02/12/2026, pedido do Alex): o novo jeito de conseguir personagens.
//   • a ENTRADA DO JOGO (ui/clan/clan-choice.tsx): Raposa ou Vampiro em 3D, o nome dele embaixo,
//     a explicação da Nívea (falas em ui/talk/npc-text.json) e "Agora coloque o seu nome";
//   • a LOJA DE FRAGMENTOS DE CÁPSULA no Laboratório (ui/lab/lab-panel.tsx), com teto por dia;
//   • a sala congelada (ui/lab/cryo-stage.tsx): deslizar e a fileira dos seus;
//   • todo personagem chega na cápsula com 15 anos e o deus pede 250 fragmentos (era 100):
//     textos do Laboratório e descrições das Cápsulas/fragmentos de deus mudam (OVERRIDE).
// Idempotente. node <script> [pasta dos dicionários]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

// [chave, pt, en, es] — só entra se faltar
const UI = [
  // entrada do jogo
  ["clanPickTitle", "Raposa ou Vampiro?", "Fox or Vampire?", "¿Zorro o Vampiro?"],
  ["clanPickHint", "Toque em um para ver.", "Tap one to see it.", "Toca uno para verlo."],
  ["clanPetLabel", "Nome do seu personagem", "Your character's name", "Nombre de tu personaje"],
  ["clanPetConfirm", "Escolher {name}", "Choose {name}", "Elegir a {name}"],
  ["clanYouTitle", "Agora coloque o seu nome.", "Now enter your name.", "Ahora pon tu nombre."],
  ["clanYouLine", "{pet} vai te chamar pelo seu nome.", "{pet} will call you by your name.", "{pet} te va a llamar por tu nombre."],
  ["clanYouLabel", "Seu nome no jogo", "Your name in the game", "Tu nombre en el juego"],
  ["clanYouConfirm", "Pronto", "Done", "Listo"],
  // loja de fragmentos
  ["pvFragments", "Loja de fragmentos", "Fragment shop", "Tienda de fragmentos"],
  ["labFragTitle", "Loja de fragmentos", "Fragment shop", "Tienda de fragmentos"],
  ["labFragIntro", "Fragmentos de cápsula: junte 100 de um especial ou 250 de um deus e ele chega na cápsula, congelado, com 15 anos. Até {n} por personagem por dia.", "Capsule fragments: gather 100 of a special or 250 of a god and they arrive in the capsule, frozen, at 15 years old. Up to {n} per character per day.", "Fragmentos de cápsula: junta 100 de un especial o 250 de un dios y llega a la cápsula, congelado, con 15 años. Hasta {n} por personaje por día."],
  ["labFragGod", "Deus", "God", "Dios"],
  ["labFragSpecial", "Especial", "Special", "Especial"],
  ["labFragHave", "{have}/{need} fragmentos", "{have}/{need} fragments", "{have}/{need} fragmentos"],
  ["labFragEach", "{p} cada", "{p} each", "{p} cada uno"],
  ["labFragLeft", "Hoje: mais {n}", "Today: {n} more", "Hoy: {n} más"],
  ["labFragAssemble", "Montar a Cápsula", "Assemble the Capsule", "Montar la Cápsula"],
  ["labFragBuy", "+{n} · {p}", "+{n} · {p}", "+{n} · {p}"],
  ["labFragBought", "+{n} fragmentos de {s}.", "+{n} {s} fragments.", "+{n} fragmentos de {s}."],
  ["labFragDone", "{s} chegou na cápsula, congelado, com 15 anos.", "{s} arrived in the capsule, frozen, at 15 years old.", "{s} llegó a la cápsula, congelado, con 15 años."],
  // sala congelada
  ["cryList", "Seus personagens", "Your characters", "Tus personajes"],
]

// valores que MUDARAM (OVERRIDE): todo personagem chega com 15 anos; deus pede 250
const UI_OVERRIDE = [
  ["crySwipe", "{i} de {n} · deslize para o lado", "{i} of {n} · swipe sideways", "{i} de {n} · desliza hacia el lado"],
  ["clanPetHint", "Dê um nome (2 a 20 letras)", "Give a name (2 to 20 letters)", "Ponle un nombre (2 a 20 letras)"],
  ["labLine3", "Todo mundo chega aqui com 15 anos. Eu não guardo bebê em cápsula — dá trabalho demais.", "Everyone arrives here at 15. I don't keep babies in capsules — too much work.", "Todos llegan aquí con 15 años. No guardo bebés en cápsulas: dan demasiado trabajo."],
  ["labBought", "Embrião na cápsula. Ele chega com 15 anos.", "Embryo in the capsule. They arrive at 15 years old.", "Embrión en la cápsula. Llega con 15 años."],
  ["labEmbryoIntro", "O embrião vai para a cápsula, congelado, já com 15 anos. É só descongelar e jogar.", "The embryo goes into the capsule, frozen, already 15 years old. Just thaw and play.", "El embrión va a la cápsula, congelado, ya con 15 años. Solo descongela y juega."],
  ["labCapsuleIntro", "A Cápsula se completa com os fragmentos do personagem (100; deus, 250). Aqui ela vira o personagem: chega congelado, com 15 anos, numa vaga livre. Repetido pode: é outro indivíduo.", "A Capsule is completed with the character's fragments (100; a god, 250). Here it becomes the character: they arrive frozen, at 15 years old, in a free slot. Duplicates are fine: it's another individual.", "La Cápsula se completa con los fragmentos del personaje (100; un dios, 250). Aquí se convierte en el personaje: llega congelado, con 15 años, en un lugar libre. Repetido vale: es otro individuo."],
  ["labCapsuleNone", "Você ainda não tem Cápsulas. Junte os fragmentos nas Convocações, nos Domínios ou na Loja de fragmentos.", "You don't have any Capsules yet. Gather fragments in the Summons, the Domains or the Fragment shop.", "Todavía no tienes Cápsulas. Junta fragmentos en las Convocaciones, los Dominios o la Tienda de fragmentos."],
  ["labCapsuleDone", "Pronto: o personagem chegou congelado, com 15 anos, numa vaga da cápsula.", "Done: the character arrived frozen, at 15 years old, in a capsule slot.", "Listo: el personaje llegó congelado, con 15 años, a un lugar de la cápsula."],
]

// os 12 jogáveis da Cápsula (bestiário PLAYABLE_CAPSULE do back): 7 deuses e 5 especiais
const GODS = ["noctis", "zephyra", "maru", "aeryn", "kragor", "iris", "varkos"]
const SPECIALS = ["ciborgue", "cavaleiro", "golem", "garras", "brutamontes"]
// a 2ª frase da descrição da Cápsula (a 1ª, com o nome traduzido, fica — só o número do deus muda)
const CRIO = [
  "Use no Laboratório de Criogenia: o personagem chega congelado, com 15 anos, numa vaga da cápsula (precisa de uma vaga livre).",
  "Use it at the Cryogenics Lab: the character arrives frozen, at 15 years old, in a capsule slot (you need a free slot).",
  "Úsala en el Laboratorio de Criogenia: el personaje llega congelado, con 15 años, a un lugar de la cápsula (necesitas un lugar libre).",
]

const LOCALES = ["pt-BR", "en", "es"]
LOCALES.forEach((loc, i) => {
  const file = path.join(DIR, `${loc}.json`)
  const dict = JSON.parse(fs.readFileSync(file, "utf8"))
  const mm = dict.MeuMundo
  if (!mm) throw new Error("sem MeuMundo em " + loc)
  let n = 0
  for (const row of UI) if (!(row[0] in mm)) { mm[row[0]] = row[i + 1]; n++ }
  for (const row of UI_OVERRIDE) if (mm[row[0]] !== row[i + 1]) { mm[row[0]] = row[i + 1]; n++ }
  for (const id of [...GODS, ...SPECIALS]) {
    const k = `gearDesc_embriao_${id}`
    const cur = mm[k]
    if (typeof cur !== "string") continue
    let first = cur.split(/(?<=\.)\s/)[0]
    if (GODS.includes(id)) first = first.replace(/\b100\b/, "250")
    const next = `${first} ${CRIO[i]}`
    if (cur !== next) { mm[k] = next; n++ }
  }
  for (const id of GODS) {
    const k = `gearDesc_frag_deus_${id}`
    const cur = mm[k]
    if (typeof cur !== "string") continue
    const next = cur.replace(/\b100\b/, "250")
    if (cur !== next) { mm[k] = next; n++ }
  }
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n")
  console.log(`${loc}: ${n} chaves`)
})
