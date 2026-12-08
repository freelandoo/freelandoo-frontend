// features/meu-mundo/laminas/combat-av/family/common.ts — ataques comuns, combo, levar golpe e morrer POR FAMÍLIA (08/12).
//
// Alex: "liga os ataques comuns, combo, levar golpe e morrer por família na luta". Os clipes vêm do Tripo (texto→movimento,
// MEU MUNDO 3D/pipeline/locomocao/tripo-anim: spec-fam2.json → jogo-fam2/anim-tripo-<arch>-t2.glb, o mesmo arquivo da
// guarda e dos 4 poderes). Trechos: o pico de velocidade das mãos medido em cada clipe (jogo-fam2/picos.json) cai a ~47%
// da janela, como nos golpes antigos das classes (jogo-fam2/segs.json). Sem o clipe no corpo, a luta usa o de sempre.
//
// Sem Babylon: laminas-game.ts lê daqui.

import { archClip, type AvArch, type AvMove } from "../archetypes"

export type FamSeg = { clip: string; from: number; to: number }
export interface FamMoves {
  /** um por passo do combo (A, A, A); o 3º sorteia */
  swings: FamSeg[][]
  /** golpe S */
  special: FamSeg[]
  hit: FamSeg
  hitHeavy: FamSeg
  fall: string[]
}

type W = [number, number]
const SEGS: Partial<Record<AvArch, { atk1: W; atk2: W; atk3: W; atk4: W; combo: W }>> = {
  bw: { atk1: [0.08, 0.46], atk2: [0.33, 0.71], atk3: [0.5, 0.82], atk4: [0.27, 0.56], combo: [0, 0.33] },
  bx: { atk1: [0.02, 0.4], atk2: [0.01, 0.39], atk3: [0.09, 0.41], atk4: [0.01, 0.3], combo: [0.01, 0.33] },
  cl: { atk1: [0.02, 0.4], atk2: [0.31, 0.69], atk3: [0.14, 0.47], atk4: [0.07, 0.35], combo: [0.13, 0.46] },
  cn: { atk1: [0.01, 0.39], atk2: [0.36, 0.74], atk3: [0.36, 0.69], atk4: [0.2, 0.49], combo: [0, 0.33] },
  gn: { atk1: [0.28, 0.66], atk2: [0.58, 0.96], atk3: [0.37, 0.7], atk4: [0.38, 0.67], combo: [0.33, 0.66] },
  hd: { atk1: [0.31, 0.69], atk2: [0.08, 0.46], atk3: [0.1, 0.43], atk4: [0.27, 0.56], combo: [0.06, 0.39] },
  hm: { atk1: [0.08, 0.46], atk2: [0.13, 0.51], atk3: [0.06, 0.39], atk4: [0.01, 0.3], combo: [0.13, 0.46] },
  m1: { atk1: [0.3, 0.68], atk2: [0.21, 0.59], atk3: [0.2, 0.52], atk4: [0.3, 0.59], combo: [0.26, 0.59] },
  st: { atk1: [0.36, 0.74], atk2: [0.02, 0.4], atk3: [0.14, 0.47], atk4: [0, 0.29], combo: [0, 0.33] },
  sw: { atk1: [0.19, 0.57], atk2: [0.06, 0.44], atk3: [0.21, 0.54], atk4: [0.03, 0.32], combo: [0.09, 0.42] },
}

/** Os clipes comuns da família (null = Zephyra, Golem e o ringue: ficam nos de sempre). */
export function familyMoves(arch: AvArch | null): FamMoves | null {
  const s = arch ? SEGS[arch] : undefined
  if (!arch || !s) return null
  const c = (m: AvMove, w: W): FamSeg => ({ clip: archClip(arch, m), from: w[0], to: w[1] })
  return {
    swings: [[c("Atk1", s.atk1)], [c("Atk2", s.atk2)], [c("Atk3", s.atk3), c("Atk4", s.atk4)]],
    special: [c("Combo", s.combo)],
    // levar golpe: o tranco está no começo do clipe; o pesado vai até o corpo voltar
    hit: c("Hit", [0, 0.45]),
    hitHeavy: c("Hit", [0, 0.85]),
    fall: [c("Die", [0, 1]).clip],
  }
}

/** Morrer: o clipe da família é longo (3 s) — toca em 2,2 s e fica deitado. */
export const FAM_FALL_DUR = 2.2

/**
 * Brasa no ar (08/12, Alex: "gerar os ataques como os ataques comuns do Dragon Ball, solta pequenas bolas com as duas
 * mãos"): golpes comuns de rajada de energia do Tripo (texto→movimento, pernas de voo; tripo-anim/clipes-br →
 * anim-tripo-voo-<conjunto>-t2.glb, nomes FlyAtk1..4/FlyCombo). Trechos com o pico da mão a ~48% (tripo-anim maos.py).
 * Só vale para quem paira na luta; sem o clipe, cai na família.
 */
export const FLY_FAM: Pick<FamMoves, "swings" | "special"> = {
  swings: [
    [{ clip: "FlyAtk1", from: 0.05, to: 0.7 }],
    [{ clip: "FlyAtk2", from: 0.18, to: 0.8 }],
    [{ clip: "FlyAtk3", from: 0.2, to: 0.85 }, { clip: "FlyAtk4", from: 0.2, to: 0.75 }],
  ],
  special: [{ clip: "FlyCombo", from: 0.15, to: 0.9 }],
}

/** Bolinhas de energia de cada golpe no ar: [fração do golpe em que sai, mão ("B" = as duas juntas, bola maior)]. */
export const KI_BALLS: Record<string, [number, "R" | "L" | "B"][]> = {
  FlyAtk1: [[0.46, "R"]],
  FlyAtk2: [[0.46, "L"]],
  FlyAtk3: [[0.25, "R"], [0.5, "L"], [0.82, "R"]],
  FlyAtk4: [[0.54, "B"]],
  FlyCombo: [[0.22, "R"], [0.36, "L"], [0.5, "R"], [0.64, "L"], [0.86, "B"]],
}
