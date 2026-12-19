// Meu Mundo 3D — G5 (18/12/2026): textos das LIÇÕES TRAVADAS (ui/guide/trail/lessons.ts): comida,
// dormir, ficha, arma e luta, Armeiro, fragmento, Forja, pó de refino, Refinar, personagem e Faísca.
// Namespace "MeuMundo". Idempotente; OVERRIDE (o valor daqui vence).
// Rodar: node scripts/i18n-mm-g5-licoes-merge.js
const fs = require("fs")
const path = require("path")

const root = path.join(__dirname, "..")
const TEXT = {
  trArmoryBuy: ["Abra o balcão e compre 1 peça: toque em Comprar e confirme.", "Open the counter and buy 1 piece: tap Buy and confirm.", "Abre el mostrador y compra 1 pieza: toca Comprar y confirma."],
  trArmoryClose: ["Comprou! Agora feche o balcão.", "Bought it! Now close the counter.", "¡Comprado! Ahora cierra el mostrador."],
  trArmoryTab: ["Abra a aba Proteção.", "Open the Protection tab.", "Abre la pestaña Protección."],
  trArmoryCard: ["O Arsenal abriu! Lá o Armeiro vende proteção para você aguentar mais nas lutas.", "The Arsenal is open! There the Armorer sells protection so you last longer in fights.", "¡El Arsenal abrió! Allí el Armero vende protección para que aguantes más en las peleas."],
  trArmoryEquip: ["Agora vista a peça: toque nela e em Equipar.", "Now wear the piece: tap it and then Equip.", "Ahora ponte la pieza: tócala y luego Equipar."],
  trArmoryLearned: ["Agora você sabe: compre proteção no Arsenal e vista pela mochila. Peça vestida deixa você mais forte.", "Now you know: buy protection at the Arsenal and wear it from the backpack. Worn gear makes you stronger.", "Ahora lo sabes: compra protección en el Arsenal y póntela desde la mochila. El equipo puesto te hace más fuerte."],
  trArmoryLearnedTitle: ["Armeiro", "Armorer", "Armero"],
  trArmoryTitle: ["Arsenal", "Arsenal", "Arsenal"],
  trArmoryWalk: ["Siga o caminho que brilha até o balcão do Armeiro.", "Follow the glowing path to the Armorer's counter.", "Sigue el camino que brilla hasta el mostrador del Armero."],
  trCharAwaken: ["Toque em Despertar.", "Tap Awaken.", "Toca Despertar."],
  trCharCard: ["Você achou um personagem nos Domínios! Ele dorme numa cápsula até você despertá-lo.", "You found a character in the Domains! It sleeps in a capsule until you awaken it.", "¡Encontraste un personaje en los Dominios! Duerme en una cápsula hasta que lo despiertes."],
  trCharLearned: ["Agora você sabe: os personagens dos Domínios despertam no Laboratório. Depois é só trocar de personagem.", "Now you know: characters from the Domains awaken at the Laboratory. Then you can switch to them.", "Ahora lo sabes: los personajes de los Dominios despiertan en el Laboratorio. Después puedes cambiar a ellos."],
  trCharLearnedTitle: ["Despertar", "Awaken", "Despertar"],
  trCharOpen: ["Use o console para ver as cápsulas.", "Use the console to see the capsules.", "Usa la consola para ver las cápsulas."],
  trCharTitle: ["Personagem novo", "New character", "Personaje nuevo"],
  trCharWalk: ["Siga o caminho até o console das cápsulas, no Laboratório.", "Follow the path to the capsule console, in the Laboratory.", "Sigue el camino hasta la consola de las cápsulas, en el Laboratorio."],
  trFoodCard: ["Você ganhou comida! É fraquinha, mas tira um pouco da fome.", "You got food! It's weak, but it takes away a bit of hunger.", "¡Ganaste comida! Es poquita, pero quita un poco el hambre."],
  trFoodCardSub: ["Ela fica guardada na geladeira da sua casa.", "It's kept in the fridge at your house.", "Se guarda en la nevera de tu casa."],
  trFoodDo: ["Abra a geladeira e coma.", "Open the fridge and eat.", "Abre la nevera y come."],
  trFoodLearned: ["Agora você sabe: você sempre tem que comer. Com fome, o seu personagem fica fraco e triste.", "Now you know: you always have to eat. When hungry, your character gets weak and sad.", "Ahora lo sabes: siempre tienes que comer. Con hambre, tu personaje se pone débil y triste."],
  trFoodLearnedTitle: ["Comer", "Eating", "Comer"],
  trFoodWalk: ["Siga o caminho que brilha até a geladeira da sua casa.", "Follow the glowing path to the fridge at your house.", "Sigue el camino que brilla hasta la nevera de tu casa."],
  trForgeCard: ["A Forja abriu! Com fragmentos suficientes, você monta armas e proteções novas.", "The Forge is open! With enough fragments, you assemble new weapons and protection.", "¡La Forja abrió! Con suficientes fragmentos, montas armas y protecciones nuevas."],
  trForgeGo: ["Toque em Montar para juntar os fragmentos.", "Tap Assemble to put the fragments together.", "Toca Montar para juntar los fragmentos."],
  trForgeLearned: ["Agora você sabe: quando a barra do fragmento enche, venha à Forja e monte a peça.", "Now you know: when the fragment bar is full, come to the Forge and assemble the piece.", "Ahora lo sabes: cuando la barra del fragmento se llene, ven a la Forja y monta la pieza."],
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
  trSparkLearned: ["Agora você sabe: use as Faíscas nas Convocações para chamar personagens e itens.", "Now you know: use Sparks in the Summons to call characters and items.", "Ahora lo sabes: usa las Chispas en las Convocatorias para llamar personajes y objetos."],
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
