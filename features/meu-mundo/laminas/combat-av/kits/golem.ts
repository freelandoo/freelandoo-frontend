// features/meu-mundo/laminas/combat-av/kits/golem.ts — Golem de Pedra, a Montanha (piloto Combat AV, 07/12).
//
// IDENTIDADE (ficha completa em MEU MUNDO 3D/pipeline/combat-av/docs/fichas.md):
//  forma = BLOCO e LASCA; energia = pedra + veio verde-esmeralda que acende nas rachaduras;
//  ritmo = lento para carregar, brutal no contato, poeira que demora a baixar. A energia anda
//  POR BAIXO do chão (o golpe rasga a terra em linha), o impacto ARREMESSA pedra para cima e
//  levanta poeira opaca (não é brilho somado). Som: baque grave, rocha rachando, cascalho.
//  Corpo: 4 m, centro de gravidade baixo, inclina pouco e demora a voltar; respira fundo e
//  devagar; a antecipação é longa e afunda o tronco. Regra do Alex: as duas pedras atrás dos
//  ombros com o raio verde continuam (float-stones.ts do jogo); aqui elas ganham mola.

import { Vector3, Quaternion } from "@babylonjs/core/Maths/math.vector"
import type { Mesh } from "@babylonjs/core/Meshes/mesh"
import type { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh"
import "@babylonjs/core/Meshes/instancedMesh"
import type { AvContext, AvKit, AvMark, MarkArgs, SkillFx } from "../combat-av"
import { EnergyMaterial } from "../energy-material"
import { boulderMesh, quadMesh, shardMesh, stripMesh } from "../geo"
import { signatureOf } from "../../abilities/signatures"
import { familySkills } from "../family/kit"
import { FAMILY_LOOK } from "../family/looks"
import { MAX_CAMERA, maxUlt } from "../max"
import { avTex, Burst, TEX_BASE } from "../parts"
import { Texture } from "@babylonjs/core/Materials/Textures/texture"

// signatures.ts golem.pal: #04140a #127a2e #33ff4d #c8ff8a #f4ffe8
const RAMP_VEIN: [string, string, string] = ["#04140a", "#1fd14a", "#e6ffc8"]
// pedra do próprio corpo (arenito bege com musgo), veio esmeralda
const RAMP_ROCK: [string, string, string] = ["#6e5c40", "#1fd14a", "#e6ffc8"]
const RAMP_DUST: [string, string, string] = ["#6d675c", "#a59c8a", "#d8d0bf"]

interface Pop {
  inst: InstancedMesh
  t: number
  life: number
  h: number
  base: Vector3
  tilt: Quaternion
  on: boolean
}

/** Escala das rochas do Golem (Alex, 07/12: "as rochas precisam ficar 5x maiores"). */
const ROCK_K = 5
/** Distância entre lascas na fileira (m). */
const POP_GAP = 2.2
/** A fileira começa a esta distância do ponto de saída (a lasca tem 2,7 m de raio; o Golem fica livre). */
const POP_START = 3.4

/** Soco de Pedra: o soco no chão manda uma fileira de lascas rasgando a terra até o alvo. */
function groundRip(ctx: AvContext): SkillFx {
  const { scene, tier } = ctx
  const hi = tier !== "low"
  const rockTex = avTex(scene, "gl_rock", tier, true)
  rockTex.wrapV = Texture.WRAP_ADDRESSMODE
  const crackTex = avTex(scene, "gl_cracks", tier)
  const dustTex = new Texture(`${TEX_BASE}gl_dust-a${tier === "low" ? "-128" : ""}.webp`, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE)

  // lascas: UMA malha, várias instâncias (uma chamada de desenho). Escala: Alex (07/12) pediu as
  // rochas 5× maiores — lasca de ~2,7 m de raio e 7–11 m de altura para um corpo de 4 m (ROCK_K).
  const shard = shardMesh(scene, "gl-shard", 0.55 * ROCK_K, 1, 5, 0.14) as Mesh
  const shardM = new EnergyMaterial(scene, "gl-shard-m", { mode: "rock", ramp: RAMP_ROCK, tex: rockTex, tile: [3, 5], gain: 1.4, twoSided: true })
  shard.material = shardM.mat
  // instância só desenha com a base LIGADA (prova de 07/12: no low as lascas sumiam): a base
  // fica ligada e enterrada; quem aparece são as instâncias
  const bury = (m: Mesh) => {
    m.setEnabled(true)
    m.position.y = -200
  }
  bury(shard)
  const NP = hi ? 16 : 10
  const pops: Pop[] = Array.from({ length: NP }, (_, i) => {
    const inst = shard.createInstance(`gl-shard-${i}`)
    inst.setEnabled(false)
    inst.rotationQuaternion = new Quaternion()
    return { inst, t: 0, life: 0.55, h: 1, base: new Vector3(), tilt: new Quaternion(), on: false }
  })
  // pedregulhos do impacto (voam com gravidade)
  const chunk = boulderMesh(scene, "gl-chunk", 0.45 * ROCK_K, 0.36 * ROCK_K, 0.4 * ROCK_K, 3) as Mesh
  chunk.material = shardM.mat
  bury(chunk)
  const NC = hi ? 9 : 5
  const chunks = Array.from({ length: NC }, (_, i) => {
    const inst = chunk.createInstance(`gl-chunk-${i}`)
    inst.setEnabled(false)
    return { inst, v: new Vector3(), spin: new Vector3(), on: false }
  })
  // fenda acesa no chão ao longo do caminho
  const fissure = stripMesh(scene, "gl-fissure", 1, 0.8, 12)
  const fissureM = new EnergyMaterial(scene, "gl-fissure-m", { mode: "ribbon", ramp: RAMP_VEIN, noise: 0.9, taper: 0.15, gain: 1.5, twoSided: true })
  fissure.material = fissureM.mat
  // rachadura do impacto (decalque radial)
  const crater = quadMesh(scene, "gl-crater", 5.2 * 2.2)
  const craterM = new EnergyMaterial(scene, "gl-crater-m", { mode: "plane", ramp: RAMP_VEIN, tex: crackTex, noise: 0.2, gain: 1.4, twoSided: true })
  crater.material = craterM.mat
  const dust = new Burst(scene, "gl-dust", tier, { tex: dustTex, cap: 26, from: "#cfc6b4", to: "#8a8273", size: [2.2, 4.8], life: [0.7, 1.4], speed: [1.5, 4.5], gravity: 0.4, smoke: true, up: true, spin: 1.2 })
  const grit = new Burst(scene, "gl-grit", tier, { tex: dustTex, cap: 30, from: "#e6ffc8", to: "#1fd14a", size: [0.08, 0.2], life: [0.35, 0.7], speed: [4, 9], gravity: -14, up: true })

  let t = 0
  let phase: "idle" | "wind" | "rip" | "hit" = "idle"
  let ripT = 0
  let hitT = 0
  let lastPop = 0
  let nextPop = 0
  let yaw = 0
  const start = new Vector3()
  const at = new Vector3()

  const pop = (p: Vector3, big = 1) => {
    const s = pops[nextPop++ % pops.length]
    s.on = true
    s.t = 0
    s.h = (1.4 + Math.random() * 0.9) * big * ROCK_K
    s.base.set(p.x + (Math.random() - 0.5) * 1.2, 0, p.z + (Math.random() - 0.5) * 1.2)
    Quaternion.RotationYawPitchRollToRef(Math.random() * 6.28, (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7, s.tilt)
    s.inst.rotationQuaternion!.copyFrom(s.tilt)
    s.inst.setEnabled(true)
    if (Math.random() < 0.6) dust.fire(s.base, 2)
  }

  const hideAll = () => {
    pops.forEach((p) => {
      p.on = false
      p.inst.setEnabled(false)
    })
    chunks.forEach((c) => {
      c.on = false
      c.inst.setEnabled(false)
    })
    fissure.setEnabled(false)
    crater.setEnabled(false)
  }

  return {
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        phase = "wind"
        t = 0
        // o pé de apoio afunda: poeira baixa em volta antes do soco
        dust.fire(a.at, 4)
      } else if (m === "spawn") {
        phase = "rip"
        ripT = 0
        yaw = a.facing
        start.set(a.at.x, 0, a.at.z)
        at.copyFrom(start)
        lastPop = 0
        fissure.position.set(start.x, 0.025, start.z)
        fissure.rotation.y = yaw
        fissure.scaling.z = 0.01
        fissure.setEnabled(true)
        // a primeira lasca nasce à frente: com 2,7 m de raio, no ponto de saída ela engoliria o próprio Golem
        pop(new Vector3(start.x + Math.sin(yaw) * POP_START, 0, start.z + Math.cos(yaw) * POP_START), 0.7)
        lastPop = POP_START
        ctx.shake(0.12)
      } else if (m === "impact") {
        phase = "hit"
        hitT = 0
        at.set(a.at.x, 0, a.at.z)
        crater.position.set(at.x, 0.03, at.z)
        crater.rotation.y = Math.random() * 6.28
        crater.setEnabled(true)
        for (let i = 0; i < 3; i++) pop(at, 1.5)
        chunks.forEach((c) => {
          c.on = true
          c.inst.position.set(at.x, 0.3, at.z)
          const ang = Math.random() * 6.28
          const sp = 3 + Math.random() * 4
          c.v.set(Math.sin(ang) * sp, 7 + Math.random() * 5, Math.cos(ang) * sp)
          c.spin.set(Math.random() * 8, Math.random() * 8, Math.random() * 8)
          c.inst.scaling.setAll(0.7 + Math.random() * 0.9)
          c.inst.setEnabled(true)
        })
        dust.fire(at, 18)
        grit.fire(at.add(new Vector3(0, 0.3, 0)), 26)
        ctx.shake(0.4)
        ctx.hitStop(0.09)
      } else if (m === "end") {
        if (phase === "rip") phase = "hit"
      }
    },
    track(_id: number, p: Vector3) {
      at.set(p.x, 0, p.z)
    },
    step(dt: number) {
      t += dt
      // lascas: sobem rápido (80 ms), ficam, afundam e esfarelam
      let any = false
      for (const s of pops) {
        if (!s.on) continue
        any = true
        s.t += dt
        const u = s.t / s.life
        const up = Math.min(1, s.t / 0.08)
        const down = Math.max(0, (u - 0.6) / 0.4)
        const y = -s.h + s.h * (1 - Math.pow(1 - up, 3)) - s.h * 0.8 * down
        s.inst.position.set(s.base.x, y, s.base.z)
        s.inst.scaling.set(1, s.h, 1)
        if (u >= 1) {
          s.on = false
          s.inst.setEnabled(false)
        }
      }
      for (const c of chunks) {
        if (!c.on) continue
        any = true
        c.v.y -= 22 * dt
        c.inst.position.addInPlace(c.v.scale(dt))
        c.inst.rotation.addInPlace(c.spin.scale(dt))
        if (c.inst.position.y < -0.45 * ROCK_K) {
          c.on = false
          c.inst.setEnabled(false)
        }
      }
      if (phase === "rip") {
        ripT += dt
        const len = Math.hypot(at.x - start.x, at.z - start.z)
        fissure.scaling.z = Math.max(0.01, len)
        fissureM.set(t, ripT, 1, 0, 1, 0)
        // uma lasca a cada POP_GAP de caminho (rocha 5× maior → espaçadas para não virar um bloco só)
        while (len - lastPop > POP_GAP) {
          lastPop += POP_GAP
          pop(new Vector3(start.x + Math.sin(yaw) * lastPop, 0, start.z + Math.cos(yaw) * lastPop))
        }
        return true
      }
      if (phase === "hit") {
        hitT += dt
        // fenda e cratera ficam acesas 0,35 s e esfriam até 1,4 s (a poeira baixa devagar)
        const cool = Math.max(0, (hitT - 0.35) / 1.05)
        fissureM.set(t, 1, Math.max(0, 1 - cool), Math.min(1, cool), 1, 0)
        crater.scaling.setAll(Math.min(1, 0.4 + hitT * 6))
        craterM.set(t, hitT, Math.max(0, 1 - cool), Math.min(1, cool * 0.9), 1, 0)
        craterM.gain(1.4 + Math.max(0, 0.25 - hitT) * 6)
        if (hitT > 1.4 && !any) {
          hideAll()
          phase = "idle"
          return false
        }
        return true
      }
      return phase === "wind" || any
    },
    stop() {
      hideAll()
      dust.stop()
      grit.stop()
      phase = "idle"
    },
    dispose() {
      hideAll()
      pops.forEach((p) => p.inst.dispose())
      chunks.forEach((c) => c.inst.dispose())
      ;[shardM, fissureM, craterM].forEach((m) => m.dispose())
      ;[shard, chunk, fissure, crater].forEach((m) => m.dispose())
      dust.dispose()
      grit.dispose()
      rockTex.dispose()
      crackTex.dispose()
      dustTex.dispose()
    },
  }
}

const rest = ({ dash, shield, ult }: ReturnType<typeof familySkills>) => {
  // Diretor Cinematográfico (07/12): o Poder é da ficha — efeito, câmera e linha do tempo próprios (estudio/direcao/golem-poder.md)
  ult.sfx = { cast: [{ id: "gl_ult_charge" }, { id: "gl_ult_rise", at: 0.42 }], impact: [{ id: "gl_ult_impact", gain: 1.2 }], end: [{ id: "gl_ult_tail" }] }
  // 07/12 (Alex): a muralha saiu. Máximo = o Escudo dele 3× maior + pentagrama verde no chão + o colosso
  // (da cintura para cima) surge atrás e bate no chão com as duas mãos no dano (max.ts).
  ult.fx = maxUlt(FAMILY_LOOK.stone, signatureOf("golem"), {
    file: "/meu-mundo/laminas/abilities/summon-max/golem-55a168e3.glb",
    size: 3,
    back: 1.1,
    clip: 1.6,
    sigil: "pentagram",
    ramp: ["#04140a", "#1fd14a", "#e6ffc8"],
    shieldK: 3,
  })
  ult.own = { camera: MAX_CAMERA }
  // Kimodo "gl_ult3b" (07/12): braços sobem devagar acima da cabeça e despencam num agachamento, punhos no chão.
  // Trecho 0,42–0,95 do clipe (2,0 s) em 0,95 s: braços no alto ~0,3 s, punhos no chão ~0,82 s (o dano é 0,85)
  ult.kimodo = { clip: "KgUlt", from: 0.42, to: 0.95, dur: 0.95 }
  return { dash, shield, ult }
}

export const GOLEM_KIT: AvKit = {
  id: "golem",
  bodies: ["golem"],
  profile: {
    id: "golem",
    // montanha: respira fundo e devagar, ombros sobem e descem pesados; tronco curvado para frente
    breath: { rate: 0.16, chest: 2.6, shoulder: 2.2, combatK: 1.25 },
    sway: { deg: 2.2, period: 5.5 },
    lean: { k: 0.7, max: 7, settle: 2.6 },
    look: { yaw: 35, pitch: 12, speed: 2.5 },
    stance: { spine: [5, 0, 0], chest: [6, 0, 0], head: [-6, 0, 0] },
  },
  kimodoMoves: { guard: "KgIdle" },
  skills: {
    slash: {
      slot: "slash",
      // martelada no chão com as duas mãos (o rasgo nasce do contato)
      body: { clip: "XSmash", from: 0.18, to: 0.72 },
      // Kimodo: braços no alto a 56%, punhos no chão no fim do clipe → desce 0,60–1,0 em 0,27 s (contato ≈ 0,22 s) e volta à guarda
      kimodo: { clip: "KgSlash", from: 0.6, to: 1, dur: 0.27 },
      // antecipação longa: afunda e torce para trás; no contato (0,22 s) despenca para frente
      pose: [
        { t: 0, spine: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0] },
        { t: 0.17, spine: [-10, -10, 0], chest: [-8, -6, 0], head: [6, 4, 0], shrug: [8, 8] },
        { t: 0.23, spine: [16, 6, 0], chest: [12, 4, 0], head: [-10, 0, 0], shrug: [-6, -6] },
        { t: 0.45, spine: [10, 2, 0], chest: [8, 0, 0], head: [-6, 0, 0] },
        { t: 0.75, spine: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0] },
      ],
      sfx: {
        cast: [{ id: "gl_slash_cast", at: 0.19, gain: 1.1, pitch: 0.02 }],
        spawn: [{ id: "gl_slash_travel", loop: true, gain: 0.7 }],
        impact: [{ id: "gl_slash_impact", gain: 1.15, pitch: 0.02 }],
      },
      loops: ["gl_slash_travel"],
      fx: groundRip,
    },
    // 07/12 (elenco): Investida, Escudo e Poder pela receita da família pedra (Avanço do Colosso, Casca de Rocha, Pedras Gêmeas: corpo + aura; o grande final segue no diretor), com os sons do Golem
    ...rest(familySkills(signatureOf("golem"), FAMILY_LOOK.stone, "gl", (l) => `gl_${l}`)),
  },
  sounds: ["gl_slash_cast", "gl_slash_travel", "gl_slash_impact", "gl_dash", "gl_dash_end", "gl_shield_up", "gl_shield_hit", "gl_shield_off", "gl_ult_charge", "gl_ult_rise", "gl_ult_impact", "gl_ult_tail"],
  textures: ["gl_rock", "gl_cracks", "gl_dust"],
}
