// features/meu-mundo/laminas/combat-av/growth.ts — o show dos poderes CRESCE com o personagem (Alex, 18/12).
//
// "No primeiro dia é só o rastrinho; conforme passa o tempo e ele treina, vai aparecendo uma coisinha ou
// outra; quando fica adulto, todos os golpes ficam 100%." Substitui a escada pelo Poder (2.000/5.000/10.000).
// A régua é a IDADE do personagem (o /life: dias de vida + vitórias, adulto em `adultAt`), de 0 (nasceu)
// a 1 (adulto ou velho). Cada Kit (family/fx.ts) põe as peças dele numa fila e acende só as que a idade
// alcança. Só desenho: nunca muda dano, alcance nem recarga.

import type { Scene } from "@babylonjs/core/scene"
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh"
import type { IParticleSystem } from "@babylonjs/core/Particles/IParticleSystem"

/** Quem se apaga/acende pela idade (o Kit). */
export interface Grows {
  readonly foe: boolean
  refresh(g: number): void
}

const hero = new WeakMap<Scene, number>()
const foes = new WeakMap<Scene, number>()
const kits = new WeakMap<Scene, Set<Grows>>()

const clamp01 = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 1))

/** Idade do show na cena (sem valor = 1: o Studio e os harness veem tudo). */
export function avGrowth(scene: Scene, foe = false): number {
  return (foe ? foes : hero).get(scene) ?? 1
}

/** O jogo manda a idade de quem joga (e do rival); todos os kits da cena se acertam na hora. */
export function setAvGrowth(scene: Scene, g: number, foe = false) {
  const v = clamp01(g)
  ;(foe ? foes : hero).set(scene, v)
  for (const k of kits.get(scene) ?? []) if (k.foe === foe) k.refresh(v)
}

export function joinGrowth(scene: Scene, k: Grows) {
  let set = kits.get(scene)
  if (!set) kits.set(scene, (set = new Set()))
  set.add(k)
}

export function leaveGrowth(scene: Scene, k: Grows) {
  kits.get(scene)?.delete(k)
}

/**
 * Idade do show de um personagem pelo /life: adulto/velho = 1; jovem = dias ÷ dias para ser adulto
 * (os dias já contam as vitórias: treinar adianta). Sem idade = o corpo decide (adulto 1, jovem 0,3).
 */
export function growthOfLife(
  c: { age?: { stage?: string; days?: number; adultAt?: number } | null; growth?: { stage?: string; pct?: number } | null } | null | undefined,
  body?: string,
): number {
  const a = c?.age
  if (a && a.stage) {
    if (a.stage !== "young") return 1
    const at = Number(a.adultAt) || 0
    return at > 0 ? clamp01((Number(a.days) || 0) / at) : 0
  }
  const g = c?.growth
  if (g && g.stage) {
    if (g.stage === "adult") return 1
    const p = Number(g.pct) || 0
    return clamp01(p > 1 ? p / 100 : p)
  }
  return body && /adult/.test(body) ? 1 : 0.3
}

// ── Sistemas antigos (peça do elemento, grande final da assinatura): tudo que o efeito criou na cena ──

/** O que um efeito criou: malhas e partículas, na ordem em que nasceram. */
export interface GrowOwn {
  meshes: AbstractMesh[]
  systems: IParticleSystem[]
}

/** Marca o começo de um efeito (antes de montar) … */
export const growMark = (scene: Scene) => ({ m: scene.meshes.length, p: scene.particleSystems.length })
/** … e pega tudo que nasceu desde a marca. */
export function growOwn(scene: Scene, mark: { m: number; p: number }): GrowOwn {
  return { meshes: scene.meshes.slice(mark.m), systems: scene.particleSystems.slice(mark.p) }
}

const psMask = new WeakMap<IParticleSystem, number>()

/**
 * Acende pela idade: grãos primeiro, depois as malhas, espalhados entre `from` e o adulto (1 = tudo).
 * `keep` = quantas malhas do começo ficam sempre (o rastro do efeito).
 */
export function growApply(own: GrowOwn, g: number, from = 0.08, keep = 0) {
  const list: ((vis: boolean) => void)[] = []
  const always: AbstractMesh[] = own.meshes.slice(0, keep)
  for (const m of always) m.isVisible = true
  for (const p of own.systems)
    list.push((vis) => {
      if (!psMask.has(p)) psMask.set(p, p.layerMask)
      p.layerMask = vis ? (psMask.get(p) as number) : 0
    })
  for (const m of own.meshes.slice(keep)) list.push((vis) => (m.isVisible = vis))
  const n = list.length
  list.forEach((on, j) => on(g >= from + ((1 - from) * (j + 1)) / n - 1e-6))
}
