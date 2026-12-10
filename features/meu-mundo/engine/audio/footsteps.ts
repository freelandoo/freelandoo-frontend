// features/meu-mundo/engine/audio/footsteps.ts — passos de quem joga (áudio S1, 2026-11-11).
//
// 07/12 (locomoção do Kimodo, Alex: "os sons para corrigir passos"): UMA pisada por vez, no quadro em que o pé
// encosta no chão — quem conta é o corpo (Character.takeFootfalls → AvatarRig: o Walk/SlowRun passou pela
// fração do ciclo em que cada pé pisa). Antes era um laço de 2 s por piso com a velocidade do arquivo seguindo a do
// corpo, que nunca caía no pé. Correndo, a pisada sai mais forte. Parado, sentado, deitado, de
// bicicleta/skate/patins: o corpo não conta pisada. Piso sem recorte aprovado: silêncio.
// Só os passos de QUEM JOGA (com ~20 pessoas na sala, passos de todos virariam ruído).

import type { FloorMat, InteriorDef } from "../../types"
import type { MoveState } from "../motion"
import { loadSample, playSample } from "./bank"
import { stepShots, type Floor } from "./cues"

export interface Footsteps {
  /** `falls` = pés que encostaram neste quadro (Character.takeFootfalls). */
  update(move: MoveState, speed: number, floor: Floor, falls: number): void
  dispose(): void
}

// 0.5 → 0.22 (2026-11-12): o Alex achou os passos altos demais (o laço tinha 2–5 pisadas sobrepostas; a pisada
// avulsa sai com o mesmo volume de pico). 0.22 → 0.17 (08/12, "diminui um pouco o volume"). 0.17 → 0.12 (09/12,
// "pode diminuir um pouco mais o volume de todos os passos").
// `outdoor` (08/12): fora das salas a pisada é a SECA (sem a cauda de sala) — cues.ts stepShots.
export function createFootsteps(gain = 0.12, outdoor = false): Footsteps {
  let floorNow: Floor | "" = ""
  let shots: string[] = []
  let last = -1
  return {
    update(move, _speed, floor, falls) {
      if (floor !== floorNow) {
        floorNow = floor
        shots = stepShots(floor, outdoor)
        for (const s of shots) void loadSample(s)
        last = -1
      }
      if ((move !== 1 && move !== 2) || falls <= 0 || !shots.length) return
      const run = move === 2
      for (let i = 0; i < falls; i++) {
        // nunca o mesmo recorte duas vezes seguidas
        let k = Math.floor(Math.random() * shots.length)
        if (shots.length > 1 && k === last) k = (k + 1) % shots.length
        last = k
        playSample(shots[k], { gain: gain * (run ? 1.3 : 1) * (0.9 + Math.random() * 0.2), vary: 0.05, rate: run ? 1.06 : 1 })
      }
    },
    dispose() {
      floorNow = ""
      shots = []
    },
  }
}

/** Piso do cômodo onde (x, z) está, no andar `floor` (mat das salas; quintal = grama). */
export function interiorFloor(def: InteriorDef, floor: number, x: number, z: number): Floor {
  const rooms = def.floors[floor]?.rooms ?? []
  const r = rooms.find((q) => x >= Math.min(q.x0, q.x1) && x <= Math.max(q.x0, q.x1) && z >= Math.min(q.z0, q.z1) && z <= Math.max(q.z0, q.z1))
  if (!r) return "wood"
  if (r.outdoor) return "grama"
  return r.mat as FloorMat
}
