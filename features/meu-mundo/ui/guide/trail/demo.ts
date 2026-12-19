// features/meu-mundo/ui/guide/trail/demo.ts — a lição de DEMONSTRAÇÃO do motor (G3, 18/12).
//
// Escondida atrás de `?mmtrail=demo`: card da casa → andar até a casa (corredor) → tocar no
// menu (holofote travado) → "Agora você sabe". Serve para provar o motor no harness; as
// lições de verdade (G5) registram do mesmo jeito.

import { registerLesson, queueLesson } from "./store"
import type { TrailLesson } from "./types"

export const DEMO_LESSON: TrailLesson = {
  id: "demo",
  build: (t) => [
    {
      kind: "card",
      id: "card",
      title: t("trDemoHouse", "Sua casa"),
      img: "/meu-mundo/casas/thumb-n01-692b3513.webp",
      text: t("trDemoCard", "Esta é a sua casa. É lá que você come, dorme e guarda as suas coisas."),
      sub: t("trDemoCardSub", "Vamos até lá juntos."),
    },
    {
      kind: "walk",
      id: "walk",
      to: { to: "home" },
      text: t("trDemoWalk", "Siga o caminho que brilha até a sua casa. Só dá para andar nele!"),
    },
    {
      kind: "tap",
      id: "tap",
      target: '[data-tour="menu"]',
      text: t("trDemoTap", "Agora abra o menu: toque onde a setinha aponta."),
      done: () => !!document.querySelector("#mm-drawer[data-open]"),
    },
    {
      kind: "learned",
      id: "learned",
      title: t("trDemoLearnedTitle", "Seguir a seta"),
      text: t("trDemoLearned", "Agora você sabe: quando a seta aparece, o caminho que brilha leva aonde você precisa ir."),
    },
  ],
}

let asked = false
/** `?mmtrail=demo` na URL: registra e põe a demonstração na fila (uma vez por carga). */
export function maybeQueueDemo() {
  if (asked || typeof window === "undefined") return
  asked = true
  if (new URLSearchParams(window.location.search).get("mmtrail") !== "demo") return
  registerLesson(DEMO_LESSON)
  queueLesson(DEMO_LESSON.id)
}
