import { Quaternion, Vector3, type Matrix } from "@babylonjs/core/Maths/math.vector"
import type { Skeleton } from "@babylonjs/core/Bones/skeleton"
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode"

/**
 * Dedos conforme a mão (11/12, Alex: "os dedos estão tudo levantado… põe os dedos para baixo, normal").
 *
 * Os corpos do Tripo foram encaixados com os ossos da mão numa pose diferente do repouso do Sergio (para quem os
 * clipes foram feitos): o indicador esquerdo difere 61°, os polegares 25–32° (Rig Doctor, igual em todos os corpos).
 * O clipe põe o osso na pose do Sergio e a malha, modelada com a mão de outro jeito, sai com os dedos abertos em
 * garra, levantados e torcidos.
 *
 * Correção (retarget pelo encaixe): local = clipe · repouso⁻¹ · encaixe. O movimento que o clipe faz a partir do
 * repouso (fechar o punho no soco, relaxar no parado) vai somado à pose em que a malha foi modelada.
 *
 * Só indicador e polegar (os únicos dedos com osso; médio, anelar e mínimo vão com a mão). As pegadas de arma e
 * escudo leem a posição da BASE do dedo, que não muda.
 */
const FINGER = /Hand(Index|Thumb|Middle|Ring|Pinky)\d$/
const EPS = 1e-6

export function makeFingerFix(skel: Skeleton, rest?: Map<string, Quaternion> | null) {
  const items: { node: TransformNode; corr: Quaternion; last: Quaternion; tmp: Quaternion }[] = []
  const sc = new Vector3(), tr = new Vector3()
  for (const b of skel.bones) {
    const node = b.getTransformNode()
    if (!node?.rotationQuaternion || !FINGER.test(node.name)) continue
    const bind = new Quaternion()
    ;(b.getBaseMatrix() as Matrix).decompose(sc, bind, tr)
    const r = rest?.get(node.name) ?? node.rotationQuaternion
    // corr = repouso⁻¹ · encaixe (constante por osso); quase identidade = corpo sem diferença (Sergio): não entra
    const corr = Quaternion.Inverse(r).multiply(bind).normalize()
    if (Math.abs(corr.w) > 1 - EPS) continue
    items.push({ node, corr, last: new Quaternion(NaN, NaN, NaN, NaN), tmp: new Quaternion() })
  }
  return {
    count: items.length,
    /** Depois das animações do quadro. Osso que a animação não reescreveu (congelado/longe) não acumula. */
    apply() {
      for (const it of items) {
        const q = it.node.rotationQuaternion
        if (!q) continue
        const l = it.last
        if (Math.abs(q.x - l.x) < EPS && Math.abs(q.y - l.y) < EPS && Math.abs(q.z - l.z) < EPS && Math.abs(q.w - l.w) < EPS) continue
        q.multiplyToRef(it.corr, it.tmp)
        q.copyFrom(it.tmp)
        l.copyFrom(q)
      }
    },
  }
}

/** Rotação de repouso (a do glTF) dos dedos, lida ANTES da primeira animação. */
export function fingerRest(nodes: TransformNode[]): Map<string, Quaternion> {
  const m = new Map<string, Quaternion>()
  for (const n of nodes) if (n.rotationQuaternion && FINGER.test(n.name)) m.set(n.name, n.rotationQuaternion.clone())
  return m
}
