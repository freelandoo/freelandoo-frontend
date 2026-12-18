// features/meu-mundo/laminas/engine/show/glow.ts — brilho (bloom) dos efeitos na luta (Show na luta, S1, 16/12).
//
// A luta já tem uma GlowLayer só de efeito ("vfx-glow", engine/vfx.ts, mid/high; low sem), mas só
// os efeitos antigos do vfx.ts entravam nela: as fitas e lâminas do Combat AV, as camadas de
// impacto (strike-layers) e o estouro do show não brilhavam. Aqui toda malha de EFEITO que entra
// na cena passa a brilhar, cada uma com o próprio material (a cor do golpe, não halo branco):
//  - o shader de energia do Combat AV (`mmAvEnergy`);
//  - material sem luz e aditivo (estrela, núcleo, anel, brasa).
// Corpo, arena e céu nunca entram (têm luz ou mistura normal). Low: a camada não existe, nada muda.

import type { GlowLayer } from "@babylonjs/core/Layers/glowLayer"
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh"
import type { Mesh } from "@babylonjs/core/Meshes/mesh"
import type { Material } from "@babylonjs/core/Materials/material"
import type { Scene } from "@babylonjs/core/scene"
import { Constants } from "@babylonjs/core/Engines/constants"

const ENERGY = "mmAvEnergy"

/** O material é de efeito que deve brilhar? */
export function isGlowFx(mat: Material | null | undefined): boolean {
  if (!mat) return false
  const cls = mat.getClassName()
  if (cls === "ShaderMaterial") {
    const sp = (mat as unknown as { shaderPath?: unknown }).shaderPath
    const v = typeof sp === "string" ? sp : (sp as { vertex?: string } | undefined)?.vertex
    return v === ENERGY
  }
  if (cls === "StandardMaterial") {
    const m = mat as unknown as { disableLighting: boolean }
    return m.disableLighting && mat.alphaMode === Constants.ALPHA_ADD
  }
  return false
}

export interface FightGlow {
  /** Quantas malhas de efeito entraram (prova no harness). */
  readonly count: number
  /** Multiplica a força da camada (1 = a do degrau). */
  scale: (f: number) => void
  dispose: () => void
}

/** Liga as malhas de efeito na GlowLayer da luta. Sem a camada (low), devolve null. */
export function fightGlow(scene: Scene, intensity: number): FightGlow | null {
  const g = scene.getGlowLayerByName("vfx-glow") as GlowLayer | null
  if (!g) return null
  g.intensity = intensity
  let lastF = 1
  const seen = new WeakSet<AbstractMesh>()
  let count = 0
  const take = (m: AbstractMesh) => {
    if (seen.has(m) || m.isDisposed() || !isGlowFx(m.material)) return
    seen.add(m)
    g.addIncludedOnlyMesh(m as Mesh)
    // com o PRÓPRIO material: a cor do golpe na camada, e o shader de energia desenha igual
    g.referenceMeshToUseItsOwnMaterial(m)
    count++
    m.onDisposeObservable.addOnce(() => {
      try {
        g.removeIncludedOnlyMesh(m as Mesh)
        g.unReferenceMeshFromUsingItsOwnMaterial(m)
      } catch {
        // a camada já foi junto com a luta
      }
    })
  }
  for (const m of scene.meshes) take(m)
  // malha nova costuma ganhar o material depois de entrar na cena: confere nos quadros seguintes
  let pending: AbstractMesh[] = []
  const add = scene.onNewMeshAddedObservable.add((m) => pending.push(m))
  const tick = scene.onBeforeRenderObservable.add(() => {
    if (!pending.length) return
    const now = pending
    pending = []
    for (const m of now) {
      if (m.isDisposed()) continue
      if (m.material) take(m)
      else pending.push(m)
    }
    if (pending.length > 400) pending = []
  })
  return {
    get count() {
      return count
    },
    scale(f: number) {
      if (f === lastF) return
      lastF = f
      g.intensity = intensity * f
    },
    dispose() {
      scene.onNewMeshAddedObservable.remove(add)
      scene.onBeforeRenderObservable.remove(tick)
      pending = []
    },
  }
}
