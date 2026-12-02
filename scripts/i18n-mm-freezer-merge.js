// Meu Mundo — Laboratório de Criogenia refeito (02/12/2026, pedido do Alex): FREEZER (congelar /
// descongelar), MISTURAR PERSONAGENS (cards, filme, resultado em 3D) e USAR FRAGMENTOS (200 de um
// especial, 250 de um deus). Embrião, genética, acelerador e Cápsula saíram do jogo.
// Idempotente; as linhas gravam SEMPRE o valor (OVERRIDE): a fala 1 da criogenista mudou de texto.
//   node scripts/i18n-mm-freezer-merge.js [pasta dos dicionários]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

// [chave, pt, en, es]
const ROWS = [
  ["pvFreezer", "Freezer", "Freezer", "Congelador"],
  ["pvSummon", "Usar fragmentos", "Use fragments", "Usar fragmentos"],
  ["pvMix", "Misturar personagens", "Mix characters", "Mezclar personajes"],
  ["labFragIntro2", "Junte 200 fragmentos de um especial ou 250 de um deus e use em \"Usar fragmentos\": ele desperta com 15 anos e sai andando com você. Até {n} por personagem por dia.", "Gather 200 fragments of a special or 250 of a god and use them in \"Use fragments\": they wake up at 15 and walk with you. Up to {n} per character per day.", "Junta 200 fragmentos de un especial o 250 de un dios y úsalos en \"Usar fragmentos\": despierta con 15 años y camina contigo. Hasta {n} por personaje al día."],
  ["labLine1", "Bem-vindo ao Laboratório de Criogenia. Aqui ninguém envelhece: quem entra no freezer para no tempo.", "Welcome to the Cryogenics Lab. Nobody ages here: whoever goes into the freezer stops in time.", "Bienvenido al Laboratorio de Criogenia. Aquí nadie envejece: quien entra en el congelador se detiene en el tiempo."],
  ["labLine3", "Todo mundo chega aqui com 15 anos. Eu não guardo bebê em cápsula — dá trabalho demais.", "Everyone arrives here at 15. I don't keep babies in capsules — too much work.", "Todos llegan aquí con 15 años. No guardo bebés en cápsulas: da demasiado trabajo."],
  ["labLine9", "Junte os fragmentos de alguém e eu acordo ele aqui mesmo. Duzentos de um especial, duzentos e cinquenta de um deus.", "Gather someone's fragments and I'll wake them right here. Two hundred for a special, two hundred and fifty for a god.", "Junta los fragmentos de alguien y lo despierto aquí mismo. Doscientos de un especial, doscientos cincuenta de un dios."],
  ["labLine10", "Misturar é ciência, não sorte: o primeiro passa a personalidade e um pedaço da força dele. O que eu mostro é o que nasce.", "Mixing is science, not luck: the first one passes on their personality and a piece of their strength. What I show you is what's born.", "Mezclar es ciencia, no suerte: el primero pasa su personalidad y un pedazo de su fuerza. Lo que te muestro es lo que nace."],
  ["labLine11", "Para misturar ou despertar alguém, primeiro quem anda com você entra no freezer. E daqui ninguém sai sozinho.", "To mix or wake someone, whoever walks with you goes into the freezer first. And nobody leaves here alone.", "Para mezclar o despertar a alguien, primero quien camina contigo entra en el congelador. Y de aquí nadie sale solo."],
  ["cryNoLeave", "Você não pode sair sem personagem: descongele alguém, misture ou use fragmentos.", "You can't leave without a character: thaw someone, mix or use fragments.", "No puedes salir sin personaje: descongela a alguien, mezcla o usa fragmentos."],
  ["cryIced", "Congelado. Agora ninguém anda com você: descongele alguém, misture ou use fragmentos.", "Frozen. Now nobody walks with you: thaw someone, mix or use fragments.", "Congelado. Ahora nadie camina contigo: descongela a alguien, mezcla o usa fragmentos."],
  ["cryThawedWalk", "Descongelado: agora ele anda com você.", "Thawed: now they walk with you.", "Descongelado: ahora camina contigo."],
  ["cryMixFailed", "A mistura não aconteceu. Tente de novo.", "The mix didn't happen. Try again.", "La mezcla no ocurrió. Inténtalo de nuevo."],
  ["cryJustIced", "No freezer · ninguém anda com você", "In the freezer · nobody walks with you", "En el congelador · nadie camina contigo"],
  ["cryFreeze", "Congelar", "Freeze", "Congelar"],
  ["cryFreezeHint", "Congele quem anda com você para descongelar outro, misturar ou usar fragmentos.", "Freeze whoever walks with you to thaw another, mix or use fragments.", "Congela a quien camina contigo para descongelar a otro, mezclar o usar fragmentos."],
  ["cryThawHint", "Para descongelar este, primeiro congele quem anda com você.", "To thaw this one, first freeze whoever walks with you.", "Para descongelar a este, primero congela a quien camina contigo."],
  ["cryIcedHint", "Ninguém anda com você: descongele um dos seus, misture ou use fragmentos.", "Nobody walks with you: thaw one of yours, mix or use fragments.", "Nadie camina contigo: descongela a uno de los tuyos, mezcla o usa fragmentos."],
  ["cryEmptyFreezer", "Nenhum personagem no freezer.", "No characters in the freezer.", "Ningún personaje en el congelador."],
  ["cryFreezeFirst", "Primeiro quem anda com você entra no freezer. Depois de congelar, você mistura ou usa fragmentos — e só sai daqui com alguém andando com você.", "First, whoever walks with you goes into the freezer. After freezing, you mix or use fragments — and you only leave here with someone walking with you.", "Primero, quien camina contigo entra en el congelador. Después de congelar, mezclas o usas fragmentos, y solo sales de aquí con alguien caminando contigo."],
  ["chYoungMix", "Jovem · só adulto mistura", "Young · only adults mix", "Joven · solo adultos mezclan"],
  ["cryPick", "Escolher", "Choose", "Elegir"],
  ["cryMixIntro2", "Escolha dois adultos. O primeiro passa a personalidade e 20% de cada atributo dele; você escolhe a espécie do filho entre as dos dois. Os dois somem e o filho sai andando com você, com 15 anos.", "Choose two adults. The first passes on their personality and 20% of each attribute; you pick the child's species from the two. Both are gone and the child walks with you, at 15.", "Elige dos adultos. El primero pasa su personalidad y el 20% de cada atributo; tú eliges la especie del hijo entre las de los dos. Los dos desaparecen y el hijo camina contigo, con 15 años."],
  ["cryMixFirst2", "1. O primeiro", "1. The first", "1. El primero"],
  ["cryMixSecond2", "2. O segundo", "2. The second", "2. El segundo"],
  ["cryMixWarn2", "Os dois somem (ficam no histórico). O filho sai andando com você.", "Both are gone (they stay in the history). The child walks with you.", "Los dos desaparecen (quedan en el historial). El hijo camina contigo."],
  ["crySummonIntro", "Sua mochila de fragmentos. Com 200 de um especial ou 250 de um deus, aperte Despertar: ele acorda com 15 anos e sai andando com você.", "Your fragment backpack. With 200 of a special or 250 of a god, press Wake: they wake up at 15 and walk with you.", "Tu mochila de fragmentos. Con 200 de un especial o 250 de un dios, pulsa Despertar: despierta con 15 años y camina contigo."],
  ["crySummonGo", "Despertar", "Wake", "Despertar"],
  ["crySummonEmpty", "Nenhum fragmento de personagem na mochila ainda.", "No character fragments in your backpack yet.", "Todavía no hay fragmentos de personaje en la mochila."],
  ["cryMixing", "Misturando…", "Mixing…", "Mezclando…"],
  ["crySummoning", "Despertando {s}…", "Waking {s}…", "Despertando a {s}…"],
  ["cryFilmSkip", "Pular", "Skip", "Saltar"],
  ["cryBornTitle", "Nasceu da mistura", "Born from the mix", "Nació de la mezcla"],
  ["crySummonedTitle", "Despertou", "Awake", "Despertó"],
  ["cryStatPower", "Poder", "Power", "Poder"],
  ["cryStatTemper", "Personalidade", "Personality", "Personalidad"],
  ["cryInheritedTag", "+{n} herdado", "+{n} inherited", "+{n} heredado"],
  ["cryArrivedHint", "Ele já anda com você. Quem estava no freezer continua lá.", "They already walk with you. Whoever was in the freezer stays there.", "Ya camina contigo. Quien estaba en el congelador sigue allí."],
  ["cryContinue", "Continuar", "Continue", "Continuar"],
  ["gaCharactersText2", "Fragmentos dos personagens jogáveis. No Topo: 50% do seu alvo; se errar, o próximo Topo é garantido nele.", "Fragments of the playable characters. At the Top: 50% your target; if it misses, the next Top is guaranteed on it.", "Fragmentos de los personajes jugables. En el Tope: 50% tu objetivo; si falla, el próximo Tope está garantizado en él."],
  ["gaCharHowTo2", "Com 200 fragmentos de um especial (250 de um deus), vá em \"Usar fragmentos\" no Laboratório de Criogenia, no centro: ele desperta e sai andando com você.", "With 200 fragments of a special (250 of a god), go to \"Use fragments\" in the Cryogenics Lab, downtown: they wake up and walk with you.", "Con 200 fragmentos de un especial (250 de un dios), ve a \"Usar fragmentos\" en el Laboratorio de Criogenia, en el centro: despierta y camina contigo."],
  ["chMixAtLab2", "Freezer, misturar personagens e usar fragmentos: no Laboratório de Criogenia, atrás da academia.", "Freezer, mixing characters and using fragments: at the Cryogenics Lab, behind the gym.", "Congelador, mezclar personajes y usar fragmentos: en el Laboratorio de Criogenia, detrás del gimnasio."],
  ["itemFragmentWakes", "Junte {n} para despertar {of} no Laboratório de Criogenia.", "Gather {n} to wake {of} at the Cryogenics Lab.", "Junta {n} para despertar a {of} en el Laboratorio de Criogenia."],
]

const LOCALES = ["pt-BR", "en", "es"]
let changed = 0
for (const [i, locale] of LOCALES.entries()) {
  const file = path.join(DIR, `${locale}.json`)
  const json = JSON.parse(fs.readFileSync(file, "utf8"))
  json.MeuMundo = json.MeuMundo || {}
  for (const row of ROWS) {
    if (row.length !== 4) throw new Error(`linha ${row[0]}: precisa de [chave, pt, en, es]`)
    const v = row[i + 1]
    if (json.MeuMundo[row[0]] !== v) {
      json.MeuMundo[row[0]] = v
      changed++
    }
  }
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + "\n")
}
console.log(`i18n meu-mundo freezer: ${changed} chaves gravadas`)
