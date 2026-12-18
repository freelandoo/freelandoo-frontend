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

/**
 * Pegada da arma PESADA (Alex, 18/12: "machado se segura com a lâmina para fora, não igual espada").
 * Todo arquivo de 3 m (as 28 pesadas da loja/dos deuses e o machado do Brutamontes) vem com a origem
 * a 0,93 m da ponta do cabo (31%): a mão pegava no meio e sobrava cabo atrás, como espada. Deslocando
 * a arma 0,68 m (unidades do arquivo) ao longo do cabo, a mão fica a 0,25 m da ponta (~8%) e a cabeça
 * vai bem para fora. O valor fica em unidades do arquivo: a escala da pegada (weaponScale) acompanha.
 */
export const HEAVY_HAFT_SHIFT = 0.68
/** Deslocamento da arma ao longo do cabo (+Y do arquivo) para a família/comprimento; 0 = pega na origem. */
export const haftShift = (family: WeaponFamily | number) =>
  (typeof family === "number" ? family : WEAPON_FILE_LEN[family]) >= 2.5 ? HEAVY_HAFT_SHIFT : 0

/** Pesada: da origem do arquivo até a ponta da cabeça (3 m − 0,93) e meia largura típica da cabeça (unidades do arquivo). */
export const HEAVY_TIP = 2.07
export const HEAVY_HEAD_HALF = 0.45

/** Pesada parada: eixo da arma no mundo — lado direito de quem segura, 45° para cima, um pouco à frente. */
export function heavyRestAim(facing: number, out: { set(x: number, y: number, z: number): unknown }) {
  const c = Math.cos(facing), s = Math.sin(facing)
  const r = Math.SQRT1_2, fw = 0.2
  // frente = (sen f, 0, cos f); direita = (cos f, 0, −sen f)
  const x = c * r + s * fw, y = r, z = -s * r + c * fw
  const n = Math.hypot(x, y, z)
  out.set(x / n, y / n, z / n)
}
