// features/meu-mundo/laminas/combat-av/load-model.ts — peças sólidas (Tripo) dos poderes (Show na luta, 17/12).
//
// Padrão de float-stones.ts: UM arquivo por cena (Promise em WeakMap), `ensureLoaders()` antes de
// carregar e `.catch(() => null)` = a camada some e o golpe sai sem ela (a regra nem fica sabendo).
// O arquivo vem do pipeline A (estudio/tripo/show-vamp): 1 malha, altura 1 m, base em y=0.
// Aqui a malha sai da árvore do glTF (o __root__ espelha z) com o transform ASSADO nos vértices,
// fica LIGADA e enterrada (instância só desenha com a base ligada) e quem aparece são as instâncias.

import type { Scene } from "@babylonjs/core/scene"
import { Mesh } from "@babylonjs/core/Meshes/mesh"
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader"
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial"
import "@babylonjs/core/Meshes/instancedMesh"
import { ensureLoaders } from "../../engine/avatars"

const cache = new WeakMap<Scene, Map<string, Promise<Mesh | null>>>()

/** Malha base da peça (ligada, enterrada a −200 m); null = não veio. */
export function loadAvModel(scene: Scene, url: string): Promise<Mesh | null> {
  let m = cache.get(scene)
  if (!m) cache.set(scene, (m = new Map()))
  let p = m.get(url)
  if (!p) {
    ensureLoaders()
    p = LoadAssetContainerAsync(url, scene)
      .then((c) => {
        c.addAllToScene()
        const src = c.meshes.find((x): x is Mesh => x instanceof Mesh && x.getTotalVertices() > 0)
        if (!src) {
          c.dispose()
          return null
        }
        src.computeWorldMatrix(true)
        const wm = src.getWorldMatrix().clone()
        src.parent = null
        src.position.setAll(0)
        src.rotationQuaternion = null
        src.rotation.setAll(0)
        src.scaling.setAll(1)
        // assa o espelho do glTF (e a escala da quantização); determinante < 0 já vira as faces
        src.bakeTransformIntoVertices(wm)
        for (const x of c.meshes) if (x !== src) x.dispose(true)
        for (const x of c.transformNodes) x.dispose(true)
        src.isPickable = false
        src.position.y = -200
        src.setEnabled(true)
        const mat = src.material
        if (mat instanceof PBRMaterial) {
          // o vermelho vivo (textura de emissão do build) acende; o resto continua sólido
          mat.emissiveIntensity = 1.8
          mat.backFaceCulling = false
          mat.environmentIntensity = 0.8
        }
        return src
      })
      .catch(() => null)
    m.set(url, p)
  }
  return p
}
