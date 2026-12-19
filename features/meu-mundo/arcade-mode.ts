// features/meu-mundo/arcade-mode.ts — ARCADE (18/12/2026): "estou no Arcade" para quem roda dentro dos minijogos.
// No Arcade nada pode ler nem tocar o RPG (a história, por exemplo, passa por withLife no servidor): quem
// consultaria o RPG de dentro de um minijogo confere isto antes (ui/quest/god-voice.tsx).
let on = false
export const setArcadeMode = (v: boolean) => {
  on = v
}
export const isArcadeMode = () => on
