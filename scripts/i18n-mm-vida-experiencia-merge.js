// Meu Mundo — idade pela experiência, sem energia e a Nívea (03/12/2026, regra do Alex): o personagem
// fica adulto e velho pela experiência (dias + vitórias), velho pede a criogenia e pode morrer a
// qualquer momento; selo de qualidade e a mistura pela qualidade; energia zerada manda para casa e
// pede para dormir; morto, a Nívea leva o corpo para o freezer com metade dos status.
// Idempotente; grava sempre o valor (OVERRIDE).
//   node scripts/i18n-mm-vida-experiencia-merge.js [pasta dos dicionários]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

// [chave, pt, en, es]
const ROWS = [
  // avisos (cards) e notificações
  ["needSpent", "Fiquei sem energia! Preciso dormir agora — acordado eu perco saúde.", "I'm out of energy! I need to sleep now — awake I lose health.", "¡Me quedé sin energía! Necesito dormir ya — despierto pierdo salud."],
  ["needOld", "Me leva pra criogenia, que eu estou próximo da morte.", "Take me to cryogenics, I'm close to death.", "Llévame a la criogenia, que estoy cerca de la muerte."],
  ["ntOld", "Fiquei velho: posso morrer a qualquer momento. Me leva pra criogenia!", "I've grown old: I could die at any moment. Take me to cryogenics!", "Me hice viejo: puedo morir en cualquier momento. ¡Llévame a la criogenia!"],
  ["ntSpent", "Minha energia acabou. Fui para casa: preciso dormir.", "My energy ran out. I went home: I need to sleep.", "Se me acabó la energía. Fui a casa: necesito dormir."],
  ["ntNivea", "A Nívea levou seu personagem para o freezer. Ele perdeu 50% dos status.", "Nívea took your character to the freezer. They lost 50% of their stats.", "Nívea llevó a tu personaje al congelador. Perdió el 50% de sus estadísticas."],
  // sem energia (brilho vermelho)
  ["spentTitle", "Sem energia", "Out of energy", "Sin energía"],
  ["spentLine", "Ele precisa dormir. Acordado, ele pode perder saúde.", "They need to sleep. Awake, they may lose health.", "Necesita dormir. Despierto, puede perder salud."],
  ["spentGrace", "O café ainda dá {n} luta(s).", "The coffee still gives {n} fight(s).", "El café todavía da {n} pelea(s)."],
  ["spentRule", "Sem luta nem minijogo até dormir. Um café dá mais 3 lutas, uma vez.", "No fights or minigames until they sleep. A coffee gives 3 more fights, once.", "Sin peleas ni minijuegos hasta dormir. Un café da 3 peleas más, una vez."],
  // morreu: a cama e a Nívea
  ["dwBedTitle", "Ele está na cama.", "They're in bed.", "Está en la cama."],
  ["dwBedLine", "Não se mexeu a noite toda.", "They didn't move all night.", "No se movió en toda la noche."],
  ["dwDeadTitle", "Seu personagem morreu.", "Your character died.", "Tu personaje murió."],
  ["dwNiveaLine", "A Nívea veio na sua casa e levou ele para congelar. Você perde 50% dos status dele.", "Nívea came to your house and took them to be frozen. You lose 50% of their stats.", "Nívea vino a tu casa y se lo llevó para congelarlo. Pierdes el 50% de sus estadísticas."],
  ["dwNiveaRule", "Ele fica no freezer do Laboratório só para a mistura. Um novo hóspede chega agora.", "They stay in the Lab freezer, only for mixing. A new guest arrives now.", "Se queda en el congelador del Laboratorio solo para la mezcla. Un nuevo huésped llega ahora."],
  ["dwContinue", "Continuar", "Continue", "Continuar"],
  ["stNivea", "A Nívea leva o corpo para o freezer do Laboratório: ele perde 50% dos status.", "Nívea takes the body to the Lab freezer: it loses 50% of its stats.", "Nívea lleva el cuerpo al congelador del Laboratorio: pierde el 50% de sus estadísticas."],
  ["stNiveaMix", "Lá ele só serve para a mistura. Um novo hóspede chega agora.", "There it's only good for mixing. A new guest arrives now.", "Allí solo sirve para la mezcla. Un nuevo huésped llega ahora."],
  ["stNiveaButton", "Chamar a Nívea e receber novo hóspede", "Call Nívea and receive a new guest", "Llamar a Nívea y recibir un nuevo huésped"],
  // idade pela experiência (Ficha e Registro)
  ["agTitle", "Idade pela experiência", "Age by experience", "Edad por experiencia"],
  ["agYoung", "Jovem", "Young", "Joven"],
  ["agAdult", "Adulto", "Adult", "Adulto"],
  ["agOld", "Velho", "Old", "Viejo"],
  ["agSeal", "Selo de qualidade", "Quality seal", "Sello de calidad"],
  ["agToAdult", "{d} de {n} dias para virar adulto", "{d} of {n} days to become an adult", "{d} de {n} días para volverse adulto"],
  ["agToOld", "{d} de {n} dias para ficar velho", "{d} of {n} days to grow old", "{d} de {n} días para hacerse viejo"],
  ["agRule", "Cada dia conta 1 e cada {w} vitórias contam mais 1. Chegar a velho com {w} vitórias por dia dá o selo de qualidade.", "Each day counts 1 and every {w} wins count 1 more. Growing old with {w} wins a day earns the quality seal.", "Cada día cuenta 1 y cada {w} victorias cuentan 1 más. Llegar a viejo con {w} victorias por día da el sello de calidad."],
  ["agNearDeath", "Pode morrer a qualquer momento: leve para a criogenia.", "They could die at any moment: take them to cryogenics.", "Puede morir en cualquier momento: llévalo a la criogenia."],
  ["agMix", "Na mistura ele vale {p}% dos status.", "In a mix they're worth {p}% of their stats.", "En la mezcla vale el {p}% de sus estadísticas."],
  // mistura pela qualidade
  ["cryFinal", "Falecido", "Deceased", "Fallecido"],
  ["cryNotNear", "Longe da morte", "Far from death", "Lejos de la muerte"],
  ["cryOld", "Velho", "Old", "Viejo"],
  ["cryMixIntro4", "Escolha dois personagens que você já treinou (1 dia ou mais). O filho leva uma parte do maior atributo dos dois, pela qualidade de cada um: velho com selo de qualidade 15%, velho sem selo 5%, longe da morte 2,5% (dois com selo = 30%). O primeiro passa a personalidade; você escolhe a espécie entre as dos dois. Os dois somem e o filho sai andando com você, com 15 anos.", "Pick two characters you have already trained (1 day or more). The child gets a share of the higher attribute of the two, by each one's quality: old with the quality seal 15%, old without the seal 5%, far from death 2.5% (two with the seal = 30%). The first passes on their personality; you choose the species from theirs. Both disappear and the child walks with you, at 15.", "Elige dos personajes que ya entrenaste (1 día o más). El hijo se lleva una parte del mayor atributo de los dos, según la calidad de cada uno: viejo con sello de calidad 15%, viejo sin sello 5%, lejos de la muerte 2,5% (dos con sello = 30%). El primero pasa su personalidad; tú eliges la especie entre las de los dos. Los dos desaparecen y el hijo sale caminando contigo, con 15 años."],
  ["cryInheritBoth", "Herança: {p} do maior atributo dos dois ({a} + {b})", "Inheritance: {p} of the higher attribute of the two ({a} + {b})", "Herencia: {p} del mayor atributo de los dos ({a} + {b})"],
  ["cryOutlookSub2", "A herança dos dois comparada com quem chega sem mistura", "The two's inheritance compared with someone who arrives without a mix", "La herencia de los dos comparada con quien llega sin mezcla"],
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
console.log(`i18n meu-mundo vida pela experiência: ${changed} chaves gravadas`)
