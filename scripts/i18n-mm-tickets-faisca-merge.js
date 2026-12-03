// Meu Mundo — 03/12/2026: Tickets de Faísca (o Doutor do Laboratório vende por Gold), a ficha dos personagens
// nas Convocações (vida, ataque…, consumo de energia; o deus gasta 10% menos) e a fileira de cartas da abertura.
// Idempotente: chave nova entra; valor que mudou é ATUALIZADO (OVERRIDE).
// Rodar: node scripts/i18n-mm-tickets-faisca-merge.js
const fs = require("fs")
const path = require("path")

const KEYS = {
  gear_ticket_faisca: ["Ticket de Faísca", "Spark Ticket", "Ticket de Chispa"],
  pvTickets: ["Comprar Tickets de Faísca", "Buy Spark Tickets", "Comprar Tickets de Chispa"],
  // Fonte (gacha-panel)
  gaTickets: ["{n} Ticket(s)", "{n} Ticket(s)", "{n} Ticket(s)"],
  gaConfirmMix: ["Gastar {s} Faísca(s) e {k} Ticket(s) ({a} → {b} Tickets)?", "Spend {s} Spark(s) and {k} Ticket(s) ({a} → {b} Tickets)?", "¿Gastar {s} Chispa(s) y {k} Ticket(s) ({a} → {b} Tickets)?"],
  gaNoSpark: ["Sem Faísca nem Ticket: o Doutor vende Tickets no Laboratório de Criogenia.", "No Sparks or Tickets: the Doctor sells Tickets at the Cryogenics Lab.", "Sin Chispa ni Ticket: el Doctor vende Tickets en el Laboratorio de Criogenia."],
  gaRuleSpark2: [
    "Faísca de Éter só se ganha jogando (Domínios e Loja de troca). O Ticket de Faísca o Doutor vende por Gold no Laboratório; cada um vale 1 giro. A Faísca é gasta primeiro.",
    "Aether Sparks are only earned by playing (Domains and the Exchange Shop). The Doctor sells Spark Tickets for Gold at the Lab; each one is worth 1 summon. Sparks are spent first.",
    "La Chispa de Éter solo se gana jugando (Dominios y Tienda de canje). El Doctor vende el Ticket de Chispa por Gold en el Laboratorio; cada uno vale 1 giro. La Chispa se gasta primero.",
  ],
  gaSeeCards: ["Ver as cartas", "See the cards", "Ver las cartas"],
  gaNew: ["Novo", "New", "Nuevo"],
  gaStars: ["{n} estrelas", "{n} stars", "{n} estrellas"],
  // ficha (character-showcase)
  gsPickAria: ["Personagens que podem sair", "Characters you can get", "Personajes que pueden salir"],
  gsGod: ["Deus", "God", "Dios"],
  gsSpecial: ["Especial", "Special", "Especial"],
  gsHp: ["Vida (HP)", "Health (HP)", "Vida (HP)"],
  gsAtk: ["Ataque", "Attack", "Ataque"],
  gsDef: ["Defesa", "Defense", "Defensa"],
  gsAcc: ["Acuracidade", "Accuracy", "Precisión"],
  gsSpd: ["Velocidade", "Speed", "Velocidad"],
  gsHeight: ["Adulto: {m} m · chega jovem e cresce em 30 dias", "Adult: {m} m · arrives young and grows in 30 days", "Adulto: {m} m · llega joven y crece en 30 días"],
  gsLevel: ["Nv. 1", "Lv. 1", "Nv. 1"],
  gsAtBirth: ["ao despertar (média)", "on waking (average)", "al despertar (promedio)"],
  gsWeightsNote: ["% = o peso do corpo: multiplica o que o treino e o nível dão. Cresce sem teto.", "% = the body's weight: multiplies what training and level give. No cap.", "% = el peso del cuerpo: multiplica lo que dan el entrenamiento y el nivel. Sin tope."],
  gsEnergy: ["Consumo de energia", "Energy use", "Consumo de energía"],
  gsGodSaves: ["deus: −{p}% em tudo", "god: −{p}% on everything", "dios: −{p}% en todo"],
  gsEnIdle: ["Parado (por hora)", "Idle (per hour)", "Quieto (por hora)"],
  gsEnWork: ["Trabalhando (por hora)", "Working (per hour)", "Trabajando (por hora)"],
  gsEnStudy: ["Estudando (por hora)", "Studying (per hour)", "Estudiando (por hora)"],
  gsEnTrain: ["Treinando (por hora)", "Training (per hour)", "Entrenando (por hora)"],
  gsEnGame: ["Minijogo (por hora)", "Minigame (per hour)", "Minijuego (por hora)"],
  gsEnWin: ["Luta vencida", "Fight won", "Pelea ganada"],
  gsEnLoss: ["Luta perdida", "Fight lost", "Pelea perdida"],
  gsEnSleep: ["Dormindo (por hora)", "Sleeping (per hour)", "Durmiendo (por hora)"],
  gsFrags: ["Seus fragmentos", "Your fragments", "Tus fragmentos"],
  gsFragsHow: ["Completo, ele desperta em \"Usar fragmentos\" no Laboratório.", "Once complete, they wake at \"Use fragments\" in the Lab.", "Completo, despierta en \"Usar fragmentos\" en el Laboratorio."],
  // vitrine do Doutor (ticket-shop)
  tsTitle: ["Doutor · Tickets de Faísca", "Doctor · Spark Tickets", "Doctor · Tickets de Chispa"],
  tsEyebrow: ["Laboratório de Criogenia", "Cryogenics Lab", "Laboratorio de Criogenia"],
  tsLine: [
    "“Cada Ticket vale um giro na Fonte do Éter do seu bairro. Aqui eu só vendo — quem convoca é a água.”",
    "“Each Ticket is one summon at the Aether Fountain in your neighborhood. I only sell here — the water does the summoning.”",
    "“Cada Ticket vale un giro en la Fuente del Éter de tu barrio. Aquí solo vendo — quien convoca es el agua.”",
  ],
  tsGold: ["Gold", "Gold", "Gold"],
  tsTickets: ["Tickets", "Tickets", "Tickets"],
  tsSparks: ["Faíscas", "Sparks", "Chispas"],
  tsAddGold: ["Comprar Gold", "Buy Gold", "Comprar Gold"],
  tsPackN: ["{n}× Ticket", "{n}× Ticket", "{n}× Ticket"],
  tsPerPull: ["{n} giro(s) na Fonte", "{n} summon(s) at the Fountain", "{n} giro(s) en la Fuente"],
  tsPrice: ["{g} Gold", "{g} Gold", "{g} Gold"],
  tsShort: ["Falta Gold — toque para comprar", "Not enough Gold — tap to buy", "Falta Gold — toca para comprar"],
  tsConfirm: ["Pagar {g} Gold por {n} Ticket(s) de Faísca?", "Pay {g} Gold for {n} Spark Ticket(s)?", "¿Pagar {g} Gold por {n} Ticket(s) de Chispa?"],
  tsBuy: ["Comprar", "Buy", "Comprar"],
  tsDone: [
    "+{n} Ticket(s) de Faísca na mochila. Vá à Fonte do Éter, na pracinha do seu bairro, para convocar.",
    "+{n} Spark Ticket(s) in your bag. Go to the Aether Fountain, in your neighborhood's little square, to summon.",
    "+{n} Ticket(s) de Chispa en la mochila. Ve a la Fuente del Éter, en la placita de tu barrio, para convocar.",
  ],
  tsNetwork: [
    "A resposta não chegou. Toque em “Tentar de novo”: a mesma compra nunca é cobrada duas vezes.",
    "The response didn't arrive. Tap “Try again”: the same purchase is never charged twice.",
    "La respuesta no llegó. Toca “Intentar de nuevo”: la misma compra nunca se cobra dos veces.",
  ],
  tsBanners: ["Banners da Fonte", "Fountain banners", "Banners de la Fuente"],
  tsBannersHint: ["O que pode sair · convoque na Fonte do Éter", "What you can get · summon at the Aether Fountain", "Lo que puede salir · convoca en la Fuente del Éter"],
}
const dir = path.join(__dirname, "..", "messages")
let changed = 0
for (const [i, locale] of ["pt-BR", "en", "es"].entries()) {
  const file = path.join(dir, `${locale}.json`)
  const json = JSON.parse(fs.readFileSync(file, "utf8"))
  json.MeuMundo = json.MeuMundo || {}
  for (const [key, vals] of Object.entries(KEYS)) {
    if (json.MeuMundo[key] !== vals[i]) {
      json.MeuMundo[key] = vals[i]
      changed++
    }
  }
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + "\n")
}
console.log(`i18n meu-mundo tickets de faísca: ${changed} chaves gravadas`)
