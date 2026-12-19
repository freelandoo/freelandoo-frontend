// Meu Mundo 3D — G5 (18/12/2026): textos das LIÇÕES TRAVADAS (ui/guide/trail/lessons.ts): comida,
// dormir, ficha, arma e luta, Armeiro, fragmento, Forja, pó de refino, Refinar, personagem e Faísca.
// Namespace "MeuMundo". Idempotente; OVERRIDE (o valor daqui vence).
// Rodar: node scripts/i18n-mm-g5-licoes-merge.js
const fs = require("fs")
const path = require("path")

const root = path.join(__dirname, "..")
const TEXT = {
  trArmoryBuy: ["Escolha uma arma, toque em Comprar e confirme.", "Pick a weapon, tap Buy and confirm.", "Elige un arma, toca Comprar y confirma."],
  trArmoryClose: ["Comprou! Agora feche o balcão.", "Bought it! Now close the counter.", "¡Comprado! Ahora cierra el mostrador."],
  trArmoryTab: ["Abra a aba Armas.", "Open the Weapons tab.", "Abre la pestaña Armas."],
  trArmoryCard: ["O Arsenal abriu! Lá você compra armas para bater mais forte nas lutas.", "The Arsenal is open! There you buy weapons to hit harder in fights.", "¡El Arsenal abrió! Allí compras armas para pegar más fuerte en las peleas."],
  trArmoryEquip: ["Agora equipe: toque na arma e em Equipar.", "Now equip it: tap the weapon and then Equip.", "Ahora equípala: toca el arma y luego Equipar."],
  trArmoryLearned: ["Agora você sabe: compre armas no Arsenal e equipe pela mochila. Arma melhor, golpe mais forte.", "Now you know: buy weapons at the Arsenal and equip them from the backpack. Better weapon, stronger hit.", "Ahora lo sabes: compra armas en el Arsenal y equípalas desde la mochila. Mejor arma, golpe más fuerte."],
  trArmoryLearnedTitle: ["Armeiro", "Armorer", "Armero"],
  trArmoryTitle: ["Arsenal", "Arsenal", "Arsenal"],
  trArmoryWalk: ["Siga o caminho que brilha até o balcão das suas armas.", "Follow the glowing path to the counter with your weapons.", "Sigue el camino que brilla hasta el mostrador de tus armas."],
  trCharAwaken: ["Toque em Despertar.", "Tap Awaken.", "Toca Despertar."],
  trCharCard: ["Você ganhou um fragmento de personagem! Juntando todos, um personagem novo acorda.", "You got a character fragment! Gather them all and a new character wakes up.", "¡Ganaste un fragmento de personaje! Al juntarlos todos, despierta un personaje nuevo."],
  trCharLearned: ["Agora você sabe: junte os fragmentos nos Domínios. Com a barra cheia, congele quem anda com você e toque em Despertar.", "Now you know: gather the fragments in the Domains. With the bar full, freeze whoever walks with you and tap Awaken.", "Ahora lo sabes: junta los fragmentos en los Dominios. Con la barra llena, congela a quien anda contigo y toca Despertar."],
  trCharLearnedTitle: ["Despertar", "Awaken", "Despertar"],
  trCharOpen: ["Use o tanque para abrir Usar fragmentos.", "Use the tank to open Use fragments.", "Usa el tanque para abrir Usar fragmentos."],
  trCharTitle: ["Fragmento de personagem", "Character fragment", "Fragmento de personaje"],
  trCharWalk: ["Siga o caminho até o tanque dos fragmentos, no Laboratório.", "Follow the path to the fragment tank, in the Laboratory.", "Sigue el camino hasta el tanque de fragmentos, en el Laboratorio."],
  trFoodCard: ["Você ganhou comida! É fraquinha, mas tira um pouco da fome.", "You got food! It's weak, but it takes away a bit of hunger.", "¡Ganaste comida! Es poquita, pero quita un poco el hambre."],
  trFoodCardSub: ["Ela fica guardada na geladeira da sua casa.", "It's kept in the fridge at your house.", "Se guarda en la nevera de tu casa."],
  trFoodDo: ["Abra a geladeira e coma.", "Open the fridge and eat.", "Abre la nevera y come."],
  trFoodLearned: ["Agora você sabe: você sempre tem que comer. Com fome, o seu personagem fica fraco e triste.", "Now you know: you always have to eat. When hungry, your character gets weak and sad.", "Ahora lo sabes: siempre tienes que comer. Con hambre, tu personaje se pone débil y triste."],
  trFoodLearnedTitle: ["Comer", "Eating", "Comer"],
  trFoodWalk: ["Siga o caminho que brilha até a geladeira da sua casa.", "Follow the glowing path to the fridge at your house.", "Sigue el camino que brilla hasta la nevera de tu casa."],
  trForgeCard: ["A Forja abriu! Com fragmentos suficientes, você monta armas novas.", "The Forge is open! With enough fragments, you assemble new weapons.", "¡La Forja abrió! Con fragmentos suficientes, montas armas nuevas."],
  trForgeGo: ["Toque em Montar para juntar os fragmentos.", "Tap Assemble to put the fragments together.", "Toca Montar para juntar los fragmentos."],
  trForgeLearned: ["Agora você sabe: quando a barra do fragmento enche, venha à Forja, escolha a arma e monte.", "Now you know: when the fragment bar is full, come to the Forge, pick the weapon and assemble it.", "Ahora lo sabes: cuando la barra del fragmento se llena, ven a la Forja, elige el arma y móntala."],
  trForgeLearnedTitle: ["Montar", "Assemble", "Montar"],
  trForgeMode: ["Agora em Montar.", "Now on Assemble.", "Ahora en Montar."],
  trForgeOpen: ["Use a bigorna para abrir a Forja.", "Use the anvil to open the Forge.", "Usa el yunque para abrir la Forja."],
  trForgeTab: ["Toque na aba Forja.", "Tap the Forge tab.", "Toca la pestaña Forja."],
  trForgeTitle: ["Forja", "Forge", "Forja"],
  trForgeWalk: ["Siga o caminho que brilha até a bigorna.", "Follow the glowing path to the anvil.", "Sigue el camino que brilla hasta el yunque."],
  trFragCard: ["Você ganhou um fragmento! Juntando vários, você monta uma arma ou uma proteção nova.", "You got a fragment! Gather several and you assemble a new weapon or protection.", "¡Ganaste un fragmento! Juntando varios, montas un arma o una protección nueva."],
  trFragCardSub: ["Eles ficam na mochila.", "They're kept in the backpack.", "Se guardan en la mochila."],
  trFragCell: ["Toque no fragmento para ver quantos faltam.", "Tap the fragment to see how many are missing.", "Toca el fragmento para ver cuántos faltan."],
  trFragLearned: ["Agora você sabe: junte fragmentos lutando. A Forja abre no nível 10 do treinador e lá você monta a peça.", "Now you know: gather fragments by fighting. The Forge opens at trainer level 10, and there you assemble the piece.", "Ahora lo sabes: junta fragmentos peleando. La Forja abre en el nivel 10 del entrenador y allí montas la pieza."],
  trFragLearnedTitle: ["Fragmentos", "Fragments", "Fragmentos"],
  trFragTab: ["Abra a aba Fragmentos.", "Open the Fragments tab.", "Abre la pestaña Fragmentos."],
  trFragTitle: ["Fragmento", "Fragment", "Fragmento"],
  trFragWalk: ["Feche a mochila e siga o caminho até a Forja: é lá que se monta.", "Close the backpack and follow the path to the Forge: that's where you assemble.", "Cierra la mochila y sigue el camino hasta la Forja: allí se monta."],
  trPowderCard: ["Você ganhou pó de refino! Ele deixa a sua arma mais forte.", "You got refining powder! It makes your weapon stronger.", "¡Ganaste polvo de refinado! Hace tu arma más fuerte."],
  trPowderCardSub: ["Quem refina é a Forja.", "The Forge does the refining.", "Quien refina es la Forja."],
  trPowderLearned: ["Agora você sabe: guarde o pó. O Refinar da Forja abre no nível 14 do treinador.", "Now you know: keep the powder. The Forge's Refine opens at trainer level 14.", "Ahora lo sabes: guarda el polvo. El Refinar de la Forja abre en el nivel 14 del entrenador."],
  trPowderLearnedTitle: ["Pó de refino", "Refining powder", "Polvo de refinado"],
  trPowderTitle: ["Pó de refino", "Refining powder", "Polvo de refinado"],
  trPowderWalk: ["Siga o caminho até a Forja.", "Follow the path to the Forge.", "Sigue el camino hasta la Forja."],
  trRefineAccept: ["Gostou? Toque em Aceitar para ficar com o resultado.", "Like it? Tap Accept to keep the result.", "¿Te gusta? Toca Aceptar para quedarte con el resultado."],
  trRefineCard: ["O Refinar abriu! O pó de refino deixa a sua arma mais forte — mas às vezes falha.", "Refine is open! Refining powder makes your weapon stronger — but sometimes it fails.", "¡Refinar abrió! El polvo de refinado hace tu arma más fuerte, pero a veces falla."],
  trRefineGo: ["Toque em Refinar.", "Tap Refine.", "Toca Refinar."],
  trRefineLearned: ["Agora você sabe: refinar gasta pó e pode falhar. Se não gostar do resultado, recuse e tente de novo.", "Now you know: refining spends powder and can fail. If you don't like the result, reject it and try again.", "Ahora lo sabes: refinar gasta polvo y puede fallar. Si no te gusta el resultado, recházalo e inténtalo de nuevo."],
  trRefineLearnedTitle: ["Refinar", "Refine", "Refinar"],
  trRefineOpen: ["Use a bancada para abrir o Refinar.", "Use the bench to open Refine.", "Usa la mesa para abrir Refinar."],
  trRefineTab: ["Toque na aba Refinar.", "Tap the Refine tab.", "Toca la pestaña Refinar."],
  trRefineTitle: ["Refinar", "Refine", "Refinar"],
  trRefineWalk: ["Siga o caminho até a bancada de refino.", "Follow the path to the refining bench.", "Sigue el camino hasta la mesa de refinado."],
  trSleepDo: ["Deite na cama para dormir.", "Lie down on the bed to sleep.", "Acuéstate en la cama para dormir."],
  trSleepLearned: ["Agora você sabe: dormir recupera a energia. Durma toda noite na sua cama.", "Now you know: sleeping restores energy. Sleep in your bed every night.", "Ahora lo sabes: dormir recupera la energía. Duerme en tu cama todas las noches."],
  trSleepLearnedTitle: ["Dormir", "Sleeping", "Dormir"],
  trSleepWalk: ["Já é noite. Siga o caminho que brilha até a sua cama.", "It's night already. Follow the glowing path to your bed.", "Ya es de noche. Sigue el camino que brilla hasta tu cama."],
  trSparkCard: ["Você ganhou Faísca! Ela serve para convocar nas Convocações.", "You got Spark! It's used to summon in the Summons.", "¡Ganaste Chispa! Sirve para convocar en las Convocatorias."],
  trSparkLearned: ["Agora você sabe: junte Faíscas e use na Fonte do Éter para convocar personagens e itens.", "Now you know: gather Sparks and use them at the Aether Fountain to summon characters and items.", "Ahora lo sabes: junta Chispas y úsalas en la Fuente del Éter para convocar personajes y objetos."],
  trSparkLearnedTitle: ["Convocar", "Summon", "Convocar"],
  trSparkTap: ["Toque em Convocações.", "Tap Summons.", "Toca Convocatorias."],
  trSparkTitle: ["Faísca", "Spark", "Chispa"],
  trTapBag: ["Toque na mochila.", "Tap the backpack.", "Toca la mochila."],
  trTapMenu: ["Abra o menu: toque onde a setinha aponta.", "Open the menu: tap where the arrow points.", "Abre el menú: toca donde apunta la flechita."],
  trTapShop: ["Toque na Loja.", "Tap the Shop.", "Toca la Tienda."],
  trTokensCard: ["Você ganhou uma ficha! Fichas caem nos minijogos.", "You got a token! Tokens drop in the minigames.", "¡Ganaste una ficha! Las fichas caen en los minijuegos."],
  trTokensCardSub: ["Na Loja, as fichas viram prêmios.", "At the Shop, tokens become prizes.", "En la Tienda, las fichas se vuelven premios."],
  trTokensGo: ["Toque em Trocar para levar o prêmio.", "Tap Exchange to take the prize.", "Toca Intercambiar para llevarte el premio."],
  trTokensLearned: ["Agora você sabe: jogue minijogos, junte fichas e troque por prêmios na aba Troca da Loja.", "Now you know: play minigames, gather tokens and trade them for prizes in the Shop's Exchange tab.", "Ahora lo sabes: juega minijuegos, junta fichas y cámbialas por premios en la pestaña Intercambio de la Tienda."],
  trTokensLearnedTitle: ["Trocar fichas", "Trading tokens", "Cambiar fichas"],
  trTokensTab: ["Abra a aba Troca.", "Open the Exchange tab.", "Abre la pestaña Intercambio."],
  trTokensTitle: ["Ficha", "Token", "Ficha"],
  trWeaponCard: ["Nível 4! Agora você pode lutar: a sua arma está na mochila.", "Level 4! Now you can fight: your weapon is in the backpack.", "¡Nivel 4! Ahora puedes pelear: tu arma está en la mochila."],
  trWeaponCardSub: ["Primeiro um treino, sem perigo.", "First a practice round, no danger.", "Primero un entrenamiento, sin peligro."],
  trWeaponLearned: ["Agora você sabe: treine quando quiser. De noite os monstros saem nas ruas — vencer dá prêmios e faz o treinador subir.", "Now you know: practice whenever you want. At night monsters come out on the streets — winning gives prizes and levels up the trainer.", "Ahora lo sabes: entrena cuando quieras. De noche los monstruos salen a las calles: ganar da premios y sube al entrenador."],
  trWeaponLearnedNight: ["Agora você sabe: treine quando quiser, e de noite enfrente os monstros da rua. Vencer dá prêmios e faz o treinador subir.", "Now you know: practice whenever you want, and at night face the street monsters. Winning gives prizes and levels up the trainer.", "Ahora lo sabes: entrena cuando quieras y de noche enfrenta a los monstruos de la calle. Ganar da premios y sube al entrenador."],
  trWeaponLearnedTitle: ["Lutar", "Fighting", "Pelear"],
  trWeaponMob: ["Agora um monstro de verdade: siga o caminho até ele.", "Now a real monster: follow the path to it.", "Ahora un monstruo de verdad: sigue el camino hasta él."],
  trWeaponMobDo: ["Lute com o monstro!", "Fight the monster!", "¡Pelea con el monstruo!"],
  trWeaponTitle: ["Sua primeira arma", "Your first weapon", "Tu primera arma"],
  trWeaponTrain: ["Vamos treinar: vença a luta de treino.", "Let's practice: win the practice fight.", "Vamos a entrenar: gana la pelea de entrenamiento."],
}

const LOCALES = ["pt-BR", "en", "es"]
let changed = 0
for (const [i, locale] of LOCALES.entries()) {
  const file = path.join(root, "messages", `${locale}.json`)
  const json = JSON.parse(fs.readFileSync(file, "utf8"))
  json.MeuMundo = json.MeuMundo || {}
  for (const [key, vals] of Object.entries(TEXT)) {
    if (json.MeuMundo[key] !== vals[i]) {
      json.MeuMundo[key] = vals[i]
      changed++
    }
  }
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + "\n")
}
console.log(`i18n G5 lições: ${changed} chaves gravadas`)
