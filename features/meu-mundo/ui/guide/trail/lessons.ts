// features/meu-mundo/ui/guide/trail/lessons.ts — G5 (18/12): as LIÇÕES TRAVADAS da tabela do Alex.
//
// Cada lição: card do item/lugar → andar só no caminho da seta → tocar só no holofote → fazer (o
// servidor confirma: progress.ts transforma a resposta da API em sinal) → "Agora você sabe".
// Quem dispara cada uma está em progress.ts (família da 1ª vez, presente do Cap. 1, nível do treinador,
// primeira noite). Botão de ação desligado (falta moeda/ficha/fragmento) não prende: a lição segue.
//
// Lugares (plantas do back, meuMundoCenterInteriors.js): Arsenal `arsenal` (armory), Forja `forja`
// (forge, refine), Laboratório `criolab` (cryo). A Forja abre no 10 e o Refinar no 14: as famílias que
// caem 1 nível antes (fragmentos 9, pós 13) levam até a PORTA; a lição do nível seguinte entra e usa.

import { myClan } from "../../../classes"
import { isNightHour } from "../../../engine/audio/themes"
import { brasiliaHour } from "../../../engine/steampunk/atmosphere"
import { guideStatus } from "../../../engine/guide-target"
import { doneOrBlocked, orTapped, signalSince, waitAny, waitElement, waitGone, waitUntil } from "./progress"
import type { T, TrailLesson, TrailStep } from "./types"

/** O shell abre a luta de treino quando ouve este evento (passo "fazer" da lição da arma). */
export const TRAIL_TRAIN_FIGHT = "mm:trail-train-fight"

const now = () => performance.now()
const drawerOpen = () => !!document.querySelector("#mm-drawer[data-open]")
const tour = (id: string) => `[data-tour="${id}"]`

/** Abrir o menu (a gaveta). */
const tapMenu = (t: T): TrailStep => ({ kind: "tap", id: "menu", target: tour("menu"), text: t("trTapMenu", "Abra o menu: toque onde a setinha aponta."), done: drawerOpen })

const menuThere = () => !!document.querySelector(tour("menu"))
/** Dentro de um prédio não há menu: primeiro sair pela porta. `skip` = nada a fazer lá fora. */
const leavePlace = (t: T, skip?: () => boolean): TrailStep => ({
  kind: "walk",
  id: "leave",
  to: { to: "praca" },
  text: t("trLeave", "Agora saia pela porta: o menu fica lá fora."),
  until: () => menuThere() || !!skip?.(),
})

// ── Comida (nível 1: presente do Cap. 1 ou 1ª comida que cai) ────────────────
const FOOD: TrailLesson = {
  id: "tr_food",
  build: (t) => {
    const t0 = now()
    const vamp = myClan() === "vampiro"
    return [
      {
        kind: "card",
        id: "card",
        title: vamp ? t("item_sangue_velho", "Sangue velho") : t("item_carne_seca", "Carne seca"),
        text: t("trFoodCard", "Você ganhou comida! É fraquinha, mas tira um pouco da fome."),
        sub: t("trFoodCardSub", "Ela fica guardada na geladeira da sua casa."),
      },
      {
        kind: "walk",
        id: "walk",
        to: { to: "fridge" },
        text: t("trFoodWalk", "Siga o caminho que brilha até a geladeira da sua casa."),
        until: () => signalSince("eat", t0),
      },
      { kind: "do", id: "eat", text: t("trFoodDo", "Abra a geladeira e coma."), waitFor: (sg) => waitAny(["eat"], t0, sg) },
      {
        kind: "learned",
        id: "learned",
        title: t("trFoodLearnedTitle", "Comer"),
        text: t("trFoodLearned", "Agora você sabe: você sempre tem que comer. Com fome, o seu personagem fica fraco e triste."),
      },
    ]
  },
}

// ── Dormir (nível 1, de noite) ───────────────────────────────────────────────
const SLEEP: TrailLesson = {
  id: "tr_sleep",
  build: (t) => {
    const t0 = now()
    return [
      {
        kind: "walk",
        id: "walk",
        to: { to: "bed" },
        text: t("trSleepWalk", "Já é noite. Siga o caminho que brilha até a sua cama."),
        emotion: "tired",
        until: () => signalSince("sleep", t0),
      },
      { kind: "do", id: "sleep", text: t("trSleepDo", "Deite na cama para dormir."), emotion: "tired", waitFor: (sg) => waitAny(["sleep"], t0, sg) },
      {
        kind: "learned",
        id: "learned",
        title: t("trSleepLearnedTitle", "Dormir"),
        text: t("trSleepLearned", "Agora você sabe: dormir recupera a energia. Durma toda noite na sua cama."),
      },
    ]
  },
}

// ── Ficha (nível 3: 1ª ficha de minijogo) ────────────────────────────────────
const TOKENS: TrailLesson = {
  id: "tr_tokens",
  build: (t) => {
    const t0 = now()
    return [
      {
        kind: "card",
        id: "card",
        title: t("trTokensTitle", "Ficha"),
        text: t("trTokensCard", "Você ganhou uma ficha! Fichas caem nos minijogos."),
        sub: t("trTokensCardSub", "Na Loja, as fichas viram prêmios."),
      },
      ...(menuThere() ? [] : [leavePlace(t)]),
      tapMenu(t),
      { kind: "tap", id: "shop", target: tour("menu-shop"), text: t("trTapShop", "Toque na Loja.") },
      { kind: "tap", id: "tab", target: tour("shop-tab-exchange"), text: t("trTokensTab", "Abra a aba Troca.") },
      {
        kind: "tap",
        id: "go",
        target: tour("exchange-go"),
        text: t("trTokensGo", "Toque em Trocar para levar o prêmio."),
        done: doneOrBlocked(["exchange", "fail:exchange"], t0, tour("exchange-go")),
      },
      {
        kind: "learned",
        id: "learned",
        title: t("trTokensLearnedTitle", "Trocar fichas"),
        text: t("trTokensLearned", "Agora você sabe: jogue minijogos, junte fichas e troque por prêmios na aba Troca da Loja."),
      },
    ]
  },
}

// ── Arma + luta de treino + monstro da rua (nível 4) ─────────────────────────
const WEAPON: TrailLesson = {
  id: "tr_weapon",
  build: (t) => {
    const t0 = now()
    let asked = false
    const night = isNightHour(brasiliaHour())
    const steps: TrailStep[] = [
      {
        kind: "card",
        id: "card",
        title: t("trWeaponTitle", "Sua primeira luta"),
        text: t("trWeaponCard", "Nível 4! Agora você pode lutar."),
        sub: t("trWeaponCardSub", "Primeiro um treino, sem perigo."),
        emotion: "angry",
      },
      {
        kind: "do",
        id: "train",
        text: t("trWeaponTrain", "Vamos treinar: vença a luta de treino."),
        emotion: "angry",
        waitFor: (sg) => {
          if (!asked && !signalSince("fight", t0)) {
            asked = true
            window.dispatchEvent(new CustomEvent(TRAIL_TRAIN_FIGHT))
          }
          return waitAny(["fight"], t0, sg)
        },
      },
    ]
    if (night) {
      const t1 = now()
      // os monstros nascem a cada 4–10 min: sem nenhum na rua por 15 s, a lição termina sem prender
      let noMobSince = 0
      let gaveUp = false
      const noMob = () => {
        if (guideStatus().mob != null || document.hidden) noMobSince = 0
        else if (!noMobSince) noMobSince = now()
        else if (now() - noMobSince > 15_000) gaveUp = true
        return gaveUp
      }
      steps.push(
        {
          kind: "walk",
          id: "mob",
          to: { to: "mob" },
          text: t("trWeaponMob", "Agora um monstro de verdade: siga o caminho até ele."),
          emotion: "angry",
          until: () => signalSince("fight:mob", t1) || noMob(),
        },
        { kind: "do", id: "mobfight", text: t("trWeaponMobDo", "Lute com o monstro!"), emotion: "angry", waitFor: (sg) => (gaveUp ? Promise.resolve() : Promise.race([waitAny(["fight:mob"], t1, sg), waitUntil(noMob, sg)])) },
      )
    }
    steps.push({
      kind: "learned",
      id: "learned",
      title: t("trWeaponLearnedTitle", "Lutar"),
      text: night
        ? t("trWeaponLearnedNight", "Agora você sabe: treine quando quiser, e de noite enfrente os monstros da rua. Vencer dá prêmios e faz o treinador subir.")
        : t("trWeaponLearned", "Agora você sabe: treine quando quiser. De noite os monstros saem nas ruas — vencer dá prêmios e faz o treinador subir."),
    })
    return steps
  },
}

// ── Armeiro (nível 6) ────────────────────────────────────────────────────────
const ARMORY: TrailLesson = {
  id: "tr_armory",
  build: (t) => {
    const t0 = now()
    const bought = () => signalSince("buy", t0)
    let goneSince = 0
    return [
      {
        kind: "card",
        id: "card",
        title: t("trArmoryTitle", "Arsenal"),
        text: t("trArmoryCard", "O Arsenal abriu! Lá você compra armas para bater mais forte nas lutas."),
      },
      {
        kind: "walk",
        id: "walk",
        // Raposa = cajados (Davi, balcão "weapons"); Vampiro = espadas (Dora, balcão "armory")
        to: { to: "use", place: "arsenal", use: myClan() === "vampiro" ? "armory" : "weapons" },
        text: t("trArmoryWalk", "Siga o caminho que brilha até o balcão das suas armas."),
        until: () => !!document.querySelector(tour("card-active")),
      },
      { kind: "do", id: "open", text: t("trArmoryOpen", "Fale com quem está no balcão para ver as armas."), waitFor: (sg) => waitElement(tour("card-active"), sg) },
      {
        kind: "do",
        id: "buy",
        text: t("trArmoryBuy", "Escolha uma arma, toque em Comprar e confirme."),
        waitFor: (sg) =>
          Promise.race([
            waitAny(["buy", "fail:buy"], t0, sg),
            // fechou o balcão (ou saiu do prédio) sem comprar: não prende, a lição segue
            waitUntil(() => {
              if (document.querySelector(`${tour("card-active")},${tour("shop-buy")},${tour("shop-confirm")}`)) goneSince = 0
              else if (!goneSince) goneSince = now()
              return !!goneSince && now() - goneSince > 2500
            }, sg),
            // sem moeda para nenhuma peça: segue
            new Promise<void>((resolve) => {
              const done = doneOrBlocked([], t0, tour("shop-buy"))
              const id = window.setInterval(() => {
                if (!done()) return
                window.clearInterval(id)
                resolve()
              }, 500)
              sg.addEventListener("abort", () => window.clearInterval(id), { once: true })
            }),
          ]),
      },
      // sem compra (faltou moeda), os passos de vestir passam direto
      {
        kind: "do",
        id: "close",
        text: t("trArmoryClose", "Comprou! Agora feche o balcão."),
        waitFor: (sg) => (bought() ? waitGone(`${tour("shop-buy")},${tour("shop-confirm")},${tour("card-active")}`, sg) : Promise.resolve()),
      },
      leavePlace(t, () => !bought()),
      { kind: "tap", id: "menu", target: tour("menu"), text: t("trTapMenu", "Abra o menu: toque onde a setinha aponta."), done: () => !bought() || drawerOpen() },
      { kind: "tap", id: "bag", target: tour("menu-bag"), text: t("trTapBag", "Toque na mochila."), done: () => !bought() || !!document.querySelector('[data-tour^="bag-tab-"]') },
      { kind: "tap", id: "armor", target: tour("bag-tab-weapons"), text: t("trArmoryTab", "Abra a aba Armas."), done: orTapped(() => !bought(), tour("bag-tab-weapons")) },
      {
        kind: "do",
        id: "equip",
        text: t("trArmoryEquip", "Agora equipe: toque na arma e em Equipar."),
        waitFor: (sg) => (bought() ? waitAny(["equip", "fail:equip"], t0, sg) : Promise.resolve()),
      },
      {
        kind: "learned",
        id: "learned",
        title: t("trArmoryLearnedTitle", "Armeiro"),
        text: t("trArmoryLearned", "Agora você sabe: compre armas no Arsenal e equipe pela mochila. Arma melhor, golpe mais forte."),
      },
    ]
  },
}

// ── Fragmento (nível 9: 1º fragmento) ────────────────────────────────────────
const FRAGMENTS: TrailLesson = {
  id: "tr_fragments",
  build: (t) => [
    {
      kind: "card",
      id: "card",
      title: t("trFragTitle", "Fragmento"),
      text: t("trFragCard", "Você ganhou um fragmento! Juntando vários, você monta uma arma ou uma proteção nova."),
      sub: t("trFragCardSub", "Eles ficam na mochila."),
    },
    ...(menuThere() ? [] : [leavePlace(t)]),
    tapMenu(t),
    { kind: "tap", id: "bag", target: tour("menu-bag"), text: t("trTapBag", "Toque na mochila.") },
    { kind: "tap", id: "tab", target: tour("bag-tab-fragments"), text: t("trFragTab", "Abra a aba Fragmentos.") },
    { kind: "tap", id: "cell", target: tour("bag-cell-first"), text: t("trFragCell", "Toque no fragmento para ver quantos faltam. Depois feche a mochila.") },
    {
      kind: "walk",
      id: "walk",
      to: { to: "place", id: "forja" },
      text: t("trFragWalk", "Feche a mochila e siga o caminho até a Forja: é lá que se monta."),
    },
    {
      kind: "learned",
      id: "learned",
      title: t("trFragLearnedTitle", "Fragmentos"),
      text: t("trFragLearned", "Agora você sabe: junte fragmentos lutando. A Forja abre no nível 10 do treinador e lá você monta a peça."),
    },
  ],
}

// ── Forja: montar (nível 10) ─────────────────────────────────────────────────
const FORGE: TrailLesson = {
  id: "tr_forge",
  build: (t) => {
    const t0 = now()
    return [
      {
        kind: "card",
        id: "card",
        title: t("trForgeTitle", "Forja"),
        text: t("trForgeCard", "A Forja abriu! Com fragmentos suficientes, você monta armas novas."),
      },
      {
        kind: "walk",
        id: "walk",
        to: { to: "use", place: "forja", use: "forge" },
        text: t("trForgeWalk", "Siga o caminho que brilha até a bigorna."),
        until: () => !!document.querySelector('[data-tour^="forge-tab-"]'),
      },
      { kind: "do", id: "open", text: t("trForgeOpen", "Use a bigorna para abrir a Forja."), waitFor: (sg) => waitElement('[data-tour^="forge-tab-"]', sg) },
      { kind: "tap", id: "tab", target: tour("forge-tab-forge"), text: t("trForgeTab", "Toque na aba Forja.") },
      { kind: "tap", id: "mode", target: tour("forge-mode-assemble"), text: t("trForgeMode", "Agora em Montar.") },
      { kind: "tap", id: "pick", target: tour("card-active"), text: t("trForgePick", "Escolha a arma: toque na carta."), done: () => !!document.querySelector(tour("forge-assemble-go")) },
      {
        kind: "tap",
        id: "go",
        target: tour("forge-assemble-go"),
        text: t("trForgeGo", "Toque em Montar para juntar os fragmentos."),
        done: doneOrBlocked(["assemble", "fail:assemble"], t0, tour("forge-assemble-go")),
      },
      {
        kind: "learned",
        id: "learned",
        title: t("trForgeLearnedTitle", "Montar"),
        text: t("trForgeLearned", "Agora você sabe: quando a barra do fragmento enche, venha à Forja, escolha a arma e monte."),
      },
    ]
  },
}

// ── Pó de refino (nível 13: 1º pó) ───────────────────────────────────────────
const POWDERS: TrailLesson = {
  id: "tr_powders",
  build: (t) => [
    {
      kind: "card",
      id: "card",
      title: t("trPowderTitle", "Pó de refino"),
      text: t("trPowderCard", "Você ganhou pó de refino! Ele deixa a sua arma mais forte."),
      sub: t("trPowderCardSub", "Quem refina é a Forja."),
    },
    {
      kind: "walk",
      id: "walk",
      to: { to: "place", id: "forja" },
      text: t("trPowderWalk", "Siga o caminho até a Forja."),
    },
    {
      kind: "learned",
      id: "learned",
      title: t("trPowderLearnedTitle", "Pó de refino"),
      text: t("trPowderLearned", "Agora você sabe: guarde o pó. O Refinar da Forja abre no nível 14 do treinador."),
    },
  ],
}

// ── Refinar (nível 14) ───────────────────────────────────────────────────────
const REFINE: TrailLesson = {
  id: "tr_refine",
  build: (t) => {
    const t0 = now()
    return [
      {
        kind: "card",
        id: "card",
        title: t("trRefineTitle", "Refinar"),
        text: t("trRefineCard", "O Refinar abriu! O pó de refino deixa a sua arma mais forte — mas às vezes falha."),
      },
      {
        kind: "walk",
        id: "walk",
        to: { to: "use", place: "forja", use: "refine" },
        text: t("trRefineWalk", "Siga o caminho até a bancada de refino."),
        until: () => !!document.querySelector('[data-tour^="forge-tab-"]'),
      },
      { kind: "do", id: "open", text: t("trRefineOpen", "Use a bancada para abrir o Refinar."), waitFor: (sg) => waitElement('[data-tour^="forge-tab-"]', sg) },
      { kind: "tap", id: "tab", target: tour("forge-tab-refine"), text: t("trRefineTab", "Toque na aba Refinar.") },
      { kind: "tap", id: "pick", target: tour("card-active"), text: t("trRefinePick", "Escolha a sua arma: toque na carta."), done: () => !!document.querySelector(tour("refine-go")) },
      {
        kind: "tap",
        id: "go",
        target: tour("refine-go"),
        text: t("trRefineGo", "Toque em Refinar."),
        done: doneOrBlocked(["refine", "fail:refine"], t0, tour("refine-go")),
      },
      {
        kind: "tap",
        id: "accept",
        target: tour("refine-accept"),
        text: t("trRefineAccept", "Gostou? Toque em Aceitar para ficar com o resultado."),
        done: () => signalSince("refine_decide", t0) || signalSince("fail:refine_decide", t0),
      },
      {
        kind: "learned",
        id: "learned",
        title: t("trRefineLearnedTitle", "Refinar"),
        text: t("trRefineLearned", "Agora você sabe: refinar gasta pó e pode falhar. Se não gostar do resultado, recuse e tente de novo."),
      },
    ]
  },
}

// ── Domínios: personagem (despertar no Laboratório) ──────────────────────────
const CHARACTER: TrailLesson = {
  id: "tr_character",
  build: (t) => {
    return [
      {
        kind: "card",
        id: "card",
        title: t("trCharTitle", "Fragmento de personagem"),
        text: t("trCharCard", "Você ganhou um fragmento de personagem! Juntando todos, um personagem novo acorda."),
        emotion: "loving",
      },
      {
        kind: "walk",
        id: "walk",
        to: { to: "use", place: "criolab", use: "summon" },
        text: t("trCharWalk", "Siga o caminho até o tanque dos fragmentos, no Laboratório."),
        until: () => !!document.querySelector(tour("lab-summon-panel")),
      },
      { kind: "do", id: "open", text: t("trCharOpen", "Use o tanque para abrir Usar fragmentos."), waitFor: (sg) => waitElement(tour("lab-summon-panel"), sg) },
      {
        kind: "learned",
        id: "learned",
        title: t("trCharLearnedTitle", "Despertar"),
        text: t("trCharLearned", "Agora você sabe: junte os fragmentos nos Domínios. Com a barra cheia, congele quem anda com você e toque em Despertar."),
      },
    ]
  },
}

// ── Domínios: Faísca (Convocações) ───────────────────────────────────────────
const SPARK: TrailLesson = {
  id: "tr_spark",
  build: (t) => [
    {
      kind: "card",
      id: "card",
      title: t("trSparkTitle", "Faísca"),
      text: t("trSparkCard", "Você ganhou Faísca! Ela serve para convocar nas Convocações."),
      emotion: "loving",
    },
    // as Convocações não ficam no menu: abrem na Fonte do Éter, na pracinha do bairro
    {
      kind: "walk",
      id: "walk",
      to: { to: "fountain" },
      text: t("trSparkWalk", "Siga o caminho que brilha até a Fonte do Éter, na pracinha do bairro."),
      until: () => !!document.querySelector(tour("gacha-panel")),
    },
    { kind: "do", id: "open", text: t("trSparkDo", "Toque em Convocar, na Fonte."), waitFor: (sg) => waitElement(tour("gacha-panel"), sg) },
    {
      kind: "learned",
      id: "learned",
      title: t("trSparkLearnedTitle", "Convocar"),
      text: t("trSparkLearned", "Agora você sabe: junte Faíscas e use na Fonte do Éter para convocar personagens e itens."),
    },
  ],
}

/** Todas, na ordem da tabela §3. */
export const TRAIL_LESSONS: readonly TrailLesson[] = [FOOD, SLEEP, TOKENS, WEAPON, ARMORY, FRAGMENTS, FORGE, POWDERS, REFINE, CHARACTER, SPARK]
