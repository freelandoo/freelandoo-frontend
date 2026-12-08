// features/meu-mundo/laminas/combat-av/family/kit.ts — a FICHA de qualquer personagem pelo arquétipo + família (Combat AV, 07/12).
//
// familyKit(corpo, arquétipo) junta três coisas que já existem:
//  - a assinatura (abilities/signatures.ts): cor, forma do golpe, nome dos poderes;
//  - a receita da família (looks.ts + fx.ts): matéria, escudo, rastro, sons;
//  - o arquétipo (archetypes.ts): os clipes do Kimodo e o peso do corpo.
// O resultado é um AvKit igual aos do piloto: o jogo não sabe se a ficha foi escrita à mão ou montada.

import { signatureOf, type Signature } from "../../abilities/signatures"
import type { AvKit, ClipSeg, SkillAv } from "../combat-av"
import type { MotionProfile, PoseKey } from "../motion"
import { ARCH_WEIGHT, archClip, type AvArch } from "../archetypes"
import { FAMILY_LOOK, famSfx, type FamilyLook } from "./looks"
import { familyDash, familyShield, familySlash, familyUlt } from "./fx"
import { MAX_CAMERA, MAX_CAMERA_OPEN, MAX_SUMMONS, maxUlt } from "../max"
import { SPECIAL_SHIELDS } from "../special/recipes"
import { specialShield } from "../special/shields"
import { withEcho } from "../special/echo"

/** Corpo pelo peso do arquétipo (o leve respira rápido e inclina muito; o pesado o contrário). */
const PROFILE: Record<"light" | "mid" | "heavy", Omit<MotionProfile, "id">> = {
  light: { breath: { rate: 0.3, chest: 1.5, shoulder: 1.1, combatK: 1.5 }, sway: { deg: 1.2, period: 3.4 }, lean: { k: 1.4, max: 11, settle: 8 }, look: { yaw: 55, pitch: 18, speed: 7 }, stance: { spine: [-2, 0, 0], chest: [-3, 0, 0], head: [-2, 0, 0] } },
  mid: { breath: { rate: 0.24, chest: 1.8, shoulder: 1.5, combatK: 1.4 }, sway: { deg: 1.6, period: 4.2 }, lean: { k: 1.1, max: 9, settle: 6 }, look: { yaw: 45, pitch: 15, speed: 5 }, stance: { spine: [2, 0, 0], chest: [0, 0, 0], head: [-2, 0, 0] } },
  heavy: { breath: { rate: 0.16, chest: 2.4, shoulder: 2.2, combatK: 1.3 }, sway: { deg: 2.2, period: 5.5 }, lean: { k: 0.7, max: 7, settle: 2.6 }, look: { yaw: 35, pitch: 12, speed: 2.5 }, stance: { spine: [5, 0, 0], chest: [6, 0, 0], head: [-6, 0, 0] } },
}

/** Antecipação e chicote do tronco no Corte (o disparo da regra é 0,22 s), mais fundo no pesado. */
function slashPose(w: number): PoseKey[] {
  const k = 1 + w * 0.6
  return [
    { t: 0, spine: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0] },
    { t: 0.16, spine: [4 * k, -16 * k, 3], chest: [-5, -12 * k, 0], head: [-3, 9, 0], shrug: [0, 6] },
    { t: 0.24, spine: [-5 * k, 20 * k, -3], chest: [4 * k, 14 * k, 0], head: [2, -7, 0], shrug: [0, -4] },
    { t: 0.42, spine: [-2, 7, 0], chest: [0, 4, 0], head: [0, -2, 0] },
    { t: 0.6, spine: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0] },
  ]
}

/**
 * Trechos dos clipes do Kimodo por slot (fração do clipe; `dur` = segundos de tela).
 * Medidos na folha de conferência (pipeline/combat-av/kimodo/out/folha-elenco.jpg): o golpe cai a
 * ~40% do trecho do Corte (= disparo 0,22 de 0,55 s); o Poder libera a ~53% (0,85 de 1,6 s).
 */
// 08/12: trechos dos golpes do Tripo — Corte: 37% do clipe (~1,1 s) com o pico de velocidade dos braços a 40% do trecho
// (medido em jogo-fam/segs.json); Poder: o clipe quase inteiro (carga longa → lançamento)
export const ARCH_SEGS: Record<AvArch, { slash: [number, number]; dash: [number, number]; shield: [number, number]; ult: [number, number] }> = {
  st: { slash: [0.0, 0.37], dash: [0.05, 0.85], shield: [0, 0.6], ult: [0.03, 0.97] },
  sw: { slash: [0.21, 0.58], dash: [0.05, 0.85], shield: [0, 0.6], ult: [0.03, 0.97] },
  hm: { slash: [0.19, 0.56], dash: [0.05, 0.85], shield: [0, 0.6], ult: [0.03, 0.97] },
  cl: { slash: [0.04, 0.41], dash: [0.05, 0.85], shield: [0, 0.6], ult: [0.03, 0.97] },
  bw: { slash: [0.44, 0.81], dash: [0.05, 0.85], shield: [0, 0.6], ult: [0.03, 0.97] },
  gn: { slash: [0.63, 1.0], dash: [0.05, 0.85], shield: [0, 0.6], ult: [0.03, 0.97] },
  bx: { slash: [0.1, 0.47], dash: [0.05, 0.85], shield: [0, 0.6], ult: [0.03, 0.97] },
  hd: { slash: [0.26, 0.63], dash: [0.05, 0.85], shield: [0, 0.6], ult: [0.03, 0.97] },
  m1: { slash: [0.44, 0.81], dash: [0.05, 0.85], shield: [0, 0.6], ult: [0.03, 0.97] },
  cn: { slash: [0.22, 0.59], dash: [0.05, 0.85], shield: [0, 0.6], ult: [0.03, 0.97] },
  zp: { slash: [0.12, 0.82], dash: [0.15, 0.6], shield: [0, 0.55], ult: [0.05, 0.95] },
  gl: { slash: [0.6, 1], dash: [0.15, 0.6], shield: [0, 0.55], ult: [0.05, 0.95] },
}

const seg = (clip: string, r: [number, number], dur?: number): ClipSeg => ({ clip, from: r[0], to: r[1], ...(dur ? { dur } : {}) })

/** Os sons de uma ficha (para o warm) a partir das marcas. */
export function soundsOf(skills: Partial<Record<string, SkillAv>>): string[] {
  const out = new Set<string>()
  for (const s of Object.values(skills)) for (const cues of Object.values(s?.sfx ?? {})) for (const c of cues ?? []) out.add(c.id)
  return [...out]
}

/** Os 4 slots da receita (a ficha à mão do piloto pode trocar um deles). */
export function familySkills(sig: Signature, look: FamilyLook, arch: AvArch, sfxId: (layer: Parameters<typeof famSfx>[1]) => string = (l) => famSfx(look, l)): Record<"slash" | "dash" | "shield" | "ult", SkillAv> {
  const w = look.weight * 0.5 + (ARCH_WEIGHT[arch] === "heavy" ? 0.5 : ARCH_WEIGHT[arch] === "mid" ? 0.25 : 0)
  const S = ARCH_SEGS[arch]
  return {
    slash: {
      slot: "slash",
      kimodo: seg(archClip(arch, "Slash"), S.slash),
      kimodoPose: true,
      pose: slashPose(w),
      sfx: { cast: [{ id: sfxId("slash_cast"), at: 0.1 }], spawn: [{ id: sfxId("slash_travel"), loop: true, gain: 0.5 }], impact: [{ id: sfxId("slash_impact"), gain: 1.1 }] },
      loops: [sfxId("slash_travel")],
      // 08/12: no acerto, as peças do personagem brotam em volta do alvo (special/echo.ts)
      fx: SPECIAL_SHIELDS[sig.id] ? withEcho(familySlash(look, sig), look, sig, SPECIAL_SHIELDS[sig.id], { on: ["end"], mult: 0.7, life: 0.45 }) : familySlash(look, sig),
    },
    dash: {
      slot: "dash",
      kimodo: seg(archClip(arch, "Dash"), S.dash),
      sfx: { cast: [{ id: sfxId("dash") }], impact: [{ id: sfxId("dash_end") }] },
      // 08/12: eco das peças na saída e na chegada
      fx: SPECIAL_SHIELDS[sig.id] ? withEcho(familyDash(look, sig), look, sig, SPECIAL_SHIELDS[sig.id], { on: ["cast", "end"], mult: 0.55, life: 0.35 }) : familyDash(look, sig),
    },
    shield: {
      slot: "shield",
      kimodo: seg(archClip(arch, "Shield"), S.shield, 0.6),
      sfx: { cast: [{ id: sfxId("shield_up") }], hit: [{ id: sfxId("shield_hit") }], end: [{ id: sfxId("shield_off") }] },
      // 08/12: quem tem escudo próprio (special/recipes.ts) usa o dele; o resto, a forma da família
      fx: SPECIAL_SHIELDS[sig.id] ? specialShield(look, sig, SPECIAL_SHIELDS[sig.id]) : familyShield(look, sig),
    },
    ult: {
      slot: "ult",
      kimodo: seg(archClip(arch, "Ult"), S.ult),
      sfx: { cast: [{ id: sfxId("ult_charge") }], impact: [{ id: sfxId("ult_impact"), gain: 1.15 }] },
      fx: familyUlt(look, sig),
    },
  }
}

/** Ficha de qualquer corpo do elenco. */
export function familyKit(body: string, arch: AvArch): AvKit {
  const sig = signatureOf(body)
  const look = FAMILY_LOOK[sig.family]
  const skills = familySkills(sig, look, arch)
  // Regras do Alex que o clipe genérico do arquétipo quebraria:
  //  - a Dama das Garras não fecha a guarda (o Escudo do arquétipo cruza os braços na frente do rosto) → sem gesto
  //  - o Ciborgue carrega a arma na cintura, cotovelo em L → guarda de sempre (XIdle), não a pistola erguida
  if (body === "garras") delete skills.shield.kimodo
  // 07/12 (Alex): Máximo = Escudo 3× + selo no chão + aparição de meio-corpo com gesto no dano (max.ts)
  const max = MAX_SUMMONS[sig.id]
  if (max) skills.ult = { ...skills.ult, fx: maxUlt(look, sig, max), own: { camera: max.opener ? MAX_CAMERA_OPEN : MAX_CAMERA } }
  const guard = body === "ciborgue" ? undefined : { guard: archClip(arch, "Idle") }
  return {
    id: `${sig.id}:${arch}`,
    bodies: [body],
    profile: { id: sig.id, ...PROFILE[ARCH_WEIGHT[arch]] },
    kimodoMoves: guard,
    skills,
    sounds: soundsOf(skills),
    textures: [look.streak, look.grain, look.ground, look.shell],
  }
}
