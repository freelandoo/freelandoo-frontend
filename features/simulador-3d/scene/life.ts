// Vida decorativa da cidade (B9): carros andando nas vias e pedestres de maquete
// (bonequinhos brancos sem rosto, como nas maquetes de arquitetura) nas calçadas
// e na praça. Quantidade pelo estado agregado: `traffic` e `crowd` de 0 a 1.
// Não projeta sombra (o mapa de sombra é estático) e para no movimento reduzido.

import { onPrefsChange, reducedMotion } from "../ui/prefs"
import type { Scene } from "@babylonjs/core/scene"
import type { Mesh } from "@babylonjs/core/Meshes/mesh"
import type { Material } from "@babylonjs/core/Materials/material"
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector"
import { Geo, rng, type RGB } from "./geo"

const MAX_CARS = 70
const MAX_PEDS = 180

/** Bonequinho de maquete, 1,75 m: tronco afinando, cabeça e pernas sugeridas. */
export function personGeo(): Geo {
  const g = new Geo()
  const W: RGB = [0.97, 0.97, 0.96]
  g.prism(-0.09, 0, 0, 0.85, 0.08, 5, W, { r1: 0.1 })
  g.prism(0.09, 0, 0, 0.85, 0.08, 5, W, { r1: 0.1 })
  g.prism(0, 0, 0.85, 1.45, 0.2, 6, W, { r1: 0.15, top: W })
  g.prism(0, 0, 1.47, 1.75, 0.11, 6, W, { r1: 0.1, top: W })
  return g
}

type Car = { axis: "x" | "z"; c: number; lane: number; dir: 1 | -1; t: number; v: number; col: RGB }
type Ped = { kind: "calcada"; x0: number; z0: number; x1: number; z1: number; s: number; v: number } | { kind: "praca"; cx: number; cz: number; r: number; a: number; v: number }

export type LifeOpts = {
  roadsZ: [number, number][]
  roadsX: [number, number][]
  /** Fim da via x = 0 (ela para no Legislativo). */
  stopX0: number
  half: number
  blocks: [number, number, number, number][]
  plaza: [number, number]
  carGeo: Geo
  carColors: RGB[]
  carMat: Material
  personMat: Material
}

export function createLife(scene: Scene, o: LifeOpts) {
  const r = rng(4242)
  // B13: segue a preferência do jogador (ou do sistema) e muda sem remontar
  let reduce = reducedMotion()
  const offPrefs = onPrefsChange(() => (reduce = reducedMotion()))
  const span = o.half + 70

  // carros: faixas nas duas direções de cada via
  const cars: Car[] = []
  const lanesOf = (w: number) => (w > 12 ? [-6.8, -3.2, 3.2, 6.8] : [-2.5, 2.5])
  for (let i = 0; i < MAX_CARS; i++) {
    const onZ = r() < 0.62
    const road = onZ ? o.roadsZ[Math.floor(r() * o.roadsZ.length)] : o.roadsX[Math.floor(r() * o.roadsX.length)]
    const lanes = lanesOf(road[1])
    const lane = lanes[Math.floor(r() * lanes.length)]
    cars.push({ axis: onZ ? "x" : "z", c: road[0], lane, dir: lane < 0 ? 1 : -1, t: (r() * 2 - 1) * span, v: 7 + r() * 7, col: o.carColors[Math.floor(r() * o.carColors.length)] })
  }
  // pedestres: volta na calçada de uma quadra, ou passeio em volta do chafariz
  const peds: Ped[] = []
  for (let i = 0; i < MAX_PEDS; i++) {
    if (i % 3 === 0) {
      peds.push({ kind: "praca", cx: o.plaza[0], cz: o.plaza[1], r: 5.5 + r() * 5, a: r() * Math.PI * 2, v: (r() < 0.5 ? -1 : 1) * (0.06 + r() * 0.06) })
    } else {
      const [x0, z0, x1, z1] = o.blocks[Math.floor(r() * o.blocks.length)]
      peds.push({ kind: "calcada", x0: x0 + 1.5, z0: z0 + 1.5, x1: x1 - 1.5, z1: z1 - 1.5, s: r(), v: (r() < 0.5 ? -1 : 1) * (1.1 + r() * 0.5) })
    }
  }
  // na ordem do sorteio, a praça e a calçada se misturam: o recorte por quantidade fica proporcional

  const carMesh = o.carGeo.build("sim3d-transito", scene, o.carMat)
  const pedMesh = personGeo().build("sim3d-pedestres", scene, o.personMat)
  const carMats = new Float32Array(MAX_CARS * 16)
  const pedMats = new Float32Array(MAX_PEDS * 16)
  const carCols = new Float32Array(MAX_CARS * 4)
  const pedCols = new Float32Array(MAX_PEDS * 4)
  cars.forEach((c, i) => carCols.set([c.col[0], c.col[1], c.col[2], 1], i * 4))
  const PED_TONES: RGB[] = [[1, 1, 1], [0.92, 0.92, 0.9], [0.85, 0.86, 0.88], [0.95, 0.9, 0.82]]
  peds.forEach((_, i) => {
    const t = PED_TONES[i % PED_TONES.length]
    pedCols.set([t[0], t[1], t[2], 1], i * 4)
  })
  for (const [m, mats, cols] of [[carMesh, carMats, carCols], [pedMesh, pedMats, pedCols]] as const) {
    m.thinInstanceSetBuffer("matrix", mats, 16, false)
    m.thinInstanceSetBuffer("color", cols, 4, true)
    m.isPickable = false
    m.alwaysSelectAsActiveMesh = true
    m.receiveShadows = true
  }

  let nCars = 0
  let nPeds = 0
  const q = new Quaternion(), sc = new Vector3(1, 1, 1), tr = new Vector3(), M = new Matrix()
  const write = (arr: Float32Array, i: number, x: number, y: number, z: number, yaw: number, s = 1) => {
    Quaternion.RotationYawPitchRollToRef(yaw, 0, 0, q)
    tr.set(x, y, z)
    sc.set(s, s, s)
    Matrix.ComposeToRef(sc, q, tr, M)
    M.copyToArray(arr, i * 16)
  }
  let last = performance.now()
  let clock = 0
  const step = () => {
    const now = performance.now()
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    if (!reduce) clock += dt
    for (let i = 0; i < nCars; i++) {
      const c = cars[i]
      if (!reduce) {
        c.t += c.v * c.dir * dt
        if (c.t > span) c.t -= span * 2
        if (c.t < -span) c.t += span * 2
      }
      // a via x = 0 acaba no Legislativo: o carro some ali e volta do outro lado
      const hidden = c.axis === "z" && c.c === 0 && c.t > o.stopX0
      if (c.axis === "x") write(carMats, i, c.t, 0.03, c.c + c.lane, c.dir > 0 ? 0 : Math.PI, 1)
      else write(carMats, i, c.c + c.lane, hidden ? -50 : 0.03, c.t, c.dir > 0 ? -Math.PI / 2 : Math.PI / 2, 1)
    }
    for (let i = 0; i < nPeds; i++) {
      const p = peds[i]
      const bob = reduce ? 0 : Math.abs(Math.sin(clock * 7 + i)) * 0.04
      if (p.kind === "praca") {
        if (!reduce) p.a += p.v * dt
        const x = p.cx + Math.cos(p.a) * p.r, z = p.cz + Math.sin(p.a) * p.r
        write(pedMats, i, x, 0.27 + bob, z, -p.a + (p.v > 0 ? 0 : Math.PI), 1)
      } else {
        const w = p.x1 - p.x0, d = p.z1 - p.z0, per = 2 * (w + d)
        if (!reduce) p.s = (((p.s * per + p.v * dt) % per) + per) % per / per
        let u = p.s * per, x: number, z: number, yaw: number
        if (u < w) (x = p.x0 + u), (z = p.z0), (yaw = 0)
        else if ((u -= w) < d) (x = p.x1), (z = p.z0 + u), (yaw = -Math.PI / 2)
        else if ((u -= d) < w) (x = p.x1 - u), (z = p.z1), (yaw = Math.PI)
        else (u -= w), (x = p.x0), (z = p.z1 - u), (yaw = Math.PI / 2)
        write(pedMats, i, x, 0.16 + bob, z, p.v > 0 ? yaw : yaw + Math.PI, 1)
      }
    }
    carMesh.thinInstanceBufferUpdated("matrix")
    pedMesh.thinInstanceBufferUpdated("matrix")
  }
  const obs = scene.onBeforeRenderObservable.add(step)

  return {
    meshes: [carMesh, pedMesh] as Mesh[],
    /** traffic/crowd de 0 a 1 (null = metade). */
    set(traffic: number | null, crowd: number | null) {
      nCars = Math.round(MAX_CARS * Math.max(0.1, Math.min(1, traffic ?? 0.5)))
      nPeds = Math.round(MAX_PEDS * Math.max(0.08, Math.min(1, crowd ?? 0.5)))
      carMesh.thinInstanceCount = nCars
      pedMesh.thinInstanceCount = nPeds
    },
    counts: () => ({ cars: nCars, peds: nPeds }),
    dispose() {
      scene.onBeforeRenderObservable.remove(obs)
      offPrefs()
      carMesh.dispose()
      pedMesh.dispose()
    },
  }
}
