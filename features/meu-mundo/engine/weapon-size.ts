/**
 * Tamanho da arma na mão (Alex, 18/12): sempre na PROPORÇÃO de quem segura.
 * - Quem anda no chão: a arma mais longa da família mede 120% da altura do personagem (1 m → 1,20 m).
 * - Quem voa (anim-machine FLYING_BODIES: Brasa, Manopla): leva a arma nas costas pairando, então ela é menor,
 *   do tamanho do tronco, para a ponta não atravessar o chão.
 * Antes cada família tinha um número fixo (espada/cajado 3 m no adulto, pesada 3 m, arco 2,4 m): num corpo
 * pequeno a arma chegava a 300% dele.
 *
 * O fator vai na raiz da pegada (WeaponGrip.root): divide pelo comprimento do ARQUIVO da família, assim
 * armas curtas da mesma família (pistola 0,62 m ao lado do fuzil de 1 m) continuam menores que as longas.
 */
export const WEAPON_OVER_HEIGHT = 1.2
export const FLYER_WEAPON_OVER_HEIGHT = 0.55

/** Comprimento do arquivo por família (medido em public/meu-mundo/armas, glb-audit --mesh). */
export const WEAPON_FILE_LEN = {
  espada: 1.065,
  cajado: 1.553,
  pesada: 3,
  machado: 3,
  arco: 1,
  fogo: 1,
} as const
export type WeaponFamily = keyof typeof WEAPON_FILE_LEN

/** Comprimento em metros que a arma deve ter na mão. */
export const weaponLength = (height: number, flyer = false) =>
  Math.max(0.3, height) * (flyer ? FLYER_WEAPON_OVER_HEIGHT : WEAPON_OVER_HEIGHT)

/** Fator para a raiz da pegada: arquivo da família (ou `fileLen` medido) → comprimento certo para a altura. */
export const weaponScale = (height: number, family: WeaponFamily | number, flyer = false) =>
  weaponLength(height, flyer) / (typeof family === "number" ? family : WEAPON_FILE_LEN[family])
