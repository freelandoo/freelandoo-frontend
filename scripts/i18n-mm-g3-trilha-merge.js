/* eslint-disable @typescript-eslint/no-require-imports */
// i18n — Meu Mundo, G3 (18/12): o motor da LIÇÃO TRAVADA (ui/guide/trail) e a lição de
// demonstração (?mmtrail=demo). Namespace MeuMundo. Fill-if-absent, idempotente.
// Uso: node scripts/i18n-mm-g3-trilha-merge.js
const fs = require("fs")
const path = require("path")

const DICTS = ["pt-BR", "en", "es"]
const NS = "MeuMundo"

const KEYS = {
  trEyebrow: ["Lição", "Lesson", "Lección"],
  trLearned: ["Agora você sabe", "Now you know", "Ahora lo sabes"],
  trGotIt: ["Entendi", "Got it", "Entendido"],
  trContinue: ["Continuar", "Continue", "Continuar"],
  trWalkDist: ["{d} m pelo caminho", "{d} m along the path", "{d} m por el camino"],
  trWalkExit: ["Pela saída · {d} m", "Through the exit · {d} m", "Por la salida · {d} m"],
  trFreed: ["Pode andar livre — siga a seta.", "You can walk freely — follow the arrow.", "Puedes andar libre — sigue la flecha."],
  trDoWait: ["Faça agora — eu espero.", "Do it now — I'll wait.", "Hazlo ahora — te espero."],
  trDemoHouse: ["Sua casa", "Your house", "Tu casa"],
  trDemoCard: [
    "Esta é a sua casa. É lá que você come, dorme e guarda as suas coisas.",
    "This is your house. It's where you eat, sleep and keep your things.",
    "Esta es tu casa. Ahí comes, duermes y guardas tus cosas.",
  ],
  trDemoCardSub: ["Vamos até lá juntos.", "Let's go there together.", "Vamos juntos hasta allá."],
  trDemoWalk: [
    "Siga o caminho que brilha até a sua casa. Só dá para andar nele!",
    "Follow the glowing path to your house. You can only walk on it!",
    "Sigue el camino que brilla hasta tu casa. ¡Solo se puede andar por él!",
  ],
  trDemoTap: [
    "Agora abra o menu: toque onde a setinha aponta.",
    "Now open the menu: tap where the little arrow points.",
    "Ahora abre el menú: toca donde apunta la flechita.",
  ],
  trDemoLearnedTitle: ["Seguir a seta", "Follow the arrow", "Seguir la flecha"],
  trDemoLearned: [
    "Agora você sabe: quando a seta aparece, o caminho que brilha leva aonde você precisa ir.",
    "Now you know: when the arrow shows up, the glowing path takes you where you need to go.",
    "Ahora lo sabes: cuando aparece la flecha, el camino que brilla te lleva adonde necesitas ir.",
  ],
}

let added = 0
for (let i = 0; i < DICTS.length; i += 1) {
  const file = path.join(__dirname, "..", "messages", `${DICTS[i]}.json`)
  const dict = JSON.parse(fs.readFileSync(file, "utf8"))
  dict[NS] = dict[NS] || {}
  for (const [key, values] of Object.entries(KEYS)) {
    if (dict[NS][key] === undefined) {
      dict[NS][key] = values[i]
      added += 1
    }
  }
  fs.writeFileSync(file, `${JSON.stringify(dict, null, 2)}\n`, "utf8")
}
console.log(`${added} chaves adicionadas.`)
