// features/meu-mundo/ui/opening/title-return.ts — volta do jogo para a TELA DE INÍCIO (05/12).
//
// O item "Tela de início" da gaveta (bairro, centro, casa) dispara o evento; a página
// (app/meu-mundo/admin) desmonta o jogo — o mundo sai da memória — e mostra a tela de
// início de novo, relendo o personagem por trás. Evento solto para a gaveta não precisar
// receber a função por props em cada cena.

export const TO_TITLE = "mm:to-title"

export function backToTitle() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(TO_TITLE))
}
