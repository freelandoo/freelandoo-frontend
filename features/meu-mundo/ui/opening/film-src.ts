// features/meu-mundo/ui/opening/film-src.ts — 18/12: no celular EM PÉ os filmes (abertura e intro grande) usam a
// versão em pé (`<nome>-celular.mp4`: o mesmo vídeo esmaecido atrás + a frente com um pouco de zoom e foco por
// plano; MEU MUNDO 3D → freelavideo/projetos/celular-falling-tails). Mesmo tempo e mesmo som do original.

export function inPortrait(): boolean {
  return !!window.matchMedia?.("(orientation: portrait)").matches;
}

/** o filme certo para a tela agora (escolhido ao abrir; girar no meio não troca) */
export function filmFor(src: string): string {
  return inPortrait() ? src.replace(/\.mp4$/, "-celular.mp4") : src;
}

/** o quadro parado do fim (o banner do título) para a tela agora: em pé, `<nome>-celular.webp` */
export function stillFor(src: string): string {
  return inPortrait() ? src.replace(/\.webp$/, "-celular.webp") : src;
}
