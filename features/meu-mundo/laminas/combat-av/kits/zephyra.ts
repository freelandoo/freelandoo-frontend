// features/meu-mundo/laminas/combat-av/kits/zephyra.ts — Zephyra, a Tempestade (piloto Combat AV, 07/12).
//
// IDENTIDADE (ficha completa em MEU MUNDO 3D/pipeline/combat-av/docs/fichas.md):
//  forma = ÂNGULO e ZIGUE-ZAGUE; energia = vento cortante + eletricidade; ritmo = rápido, seco,
//  estalado; núcleo branco, borda ciano, sombra azul-noite. Trajetória reta e veloz; o impacto
//  RAMIFICA (raios abrindo), nunca explode redondo. Dissipa em fagulhas que piscam e somem.
//  Som: estalo agudo + assobio de vento + trovão curto. Corpo: leve, alto, tronco que torce,
//  cabeça erguida; gestos de maga (clipes R* da biblioteca), não o boxe de antes.

import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import { TransformNode as TN } from "@babylonjs/core/Meshes/transformNode"
import type { AvContext, AvKit, AvMark, MarkArgs, SkillFx } from "../combat-av"
import { EnergyMaterial } from "../energy-material"
import { arcMesh, boltPoints, BoltRibbon, quadMesh, stripMesh } from "../geo"
import { signatureOf } from "../../abilities/signatures"
import { familySkills } from "../family/kit"
import { FAMILY_LOOK } from "../family/looks"
import { MAX_CAMERA_OPEN, MAX_SUMMONS, maxUlt } from "../max"
import { avTex, Burst } from "../parts"

// rampa: escuro, corpo, núcleo (signatures.ts zephyra.pal: #03102b #1656d9 #4dc3ff #d8f6ff #ffffff)
const RAMP_EDGE: [string, string, string] = ["#03102b", "#1f7bff", "#e8fbff"]
const RAMP_WIND: [string, string, string] = ["#03102b", "#3fb8ff", "#ffffff"]

/** Corte de Vento: lâmina de vento em crescente com raios correndo na borda; o acerto ramifica. */
function windSlash(ctx: AvContext): SkillFx {
  const { scene, tier } = ctx
  const hi = tier !== "low"
  const windTex = avTex(scene, "zp_wind_streak", tier, true)
  const sparkTex = avTex(scene, "zp_spark", tier)

  const root = new TN("zp-slash", scene)
  // lâmina principal: crescente largo, vento rolando ao longo, pontas afiadas
  const blade = arcMesh(scene, "zp-slash-blade", 1.5, 2.6, 1.0, 28, 0.25)
  const bladeM = new EnergyMaterial(scene, "zp-slash-blade-m", { mode: "ribbon", ramp: RAMP_WIND, tex: windTex, scroll: [-3.2, 0], tile: [2, 1], noise: 0.55, taper: 1.1, gain: 1.45, twoSided: true })
  blade.material = bladeM.mat
  blade.parent = root
  // eco: segunda lâmina mais aberta e mais fraca, atrás (só mid/high: camada)
  const echo = hi ? arcMesh(scene, "zp-slash-echo", 1.95, 2.3, 0.45, 24, 0.4) : null
  const echoM = echo ? new EnergyMaterial(scene, "zp-slash-echo-m", { mode: "ribbon", ramp: RAMP_EDGE, tex: windTex, scroll: [-5, 0], tile: [3, 1], noise: 0.7, taper: 2.2, gain: 1, twoSided: true }) : null
  if (echo && echoM) {
    echo.material = echoM.mat
    echo.parent = root
    echo.position.z = -0.35
  }
  // raios correndo na borda (re-tremem a cada 50 ms)
  const NB = hi ? 3 : 2
  const edgeBolts = Array.from({ length: NB }, (_, i) => {
    const r = new BoltRibbon(scene, `zp-slash-bolt${i}`, 9, 0.12)
    const m = new EnergyMaterial(scene, `zp-slash-bolt-m${i}`, { mode: "ribbon", ramp: RAMP_EDGE, noise: 0.2, taper: 0.4, gain: 1.6, twoSided: true })
    r.mesh.material = m.mat
    return { r, m, pts: [] as Vector3[] }
  })
  // rastro no chão: faixa de vento que fica e some
  const trail = stripMesh(scene, "zp-slash-trail", 1, 1.1, 10)
  const trailM = new EnergyMaterial(scene, "zp-slash-trail-m", { mode: "ribbon", ramp: RAMP_WIND, tex: windTex, scroll: [-2, 0], tile: [4, 1], noise: 0.6, taper: 0.5, gain: 0.8, twoSided: true })
  trail.material = trailM.mat
  // impacto: raios abrindo do ponto (ramificado, não redondo)
  const NI = hi ? 5 : 3
  const forks = Array.from({ length: NI }, (_, i) => {
    const r = new BoltRibbon(scene, `zp-fork${i}`, 8, 0.26)
    const m = new EnergyMaterial(scene, `zp-fork-m${i}`, { mode: "ribbon", ramp: RAMP_EDGE, noise: 0.15, taper: 0.5, gain: 1.8, twoSided: true })
    r.mesh.material = m.mat
    return { r, m, pts: [] as Vector3[], to: new Vector3() }
  })
  // assinatura: o acerto puxa um raio do céu (o golpe da Zephyra termina vindo de cima)
  const sky = new BoltRibbon(scene, "zp-sky", 14, 0.42)
  const skyM = new EnergyMaterial(scene, "zp-sky-m", { mode: "ribbon", ramp: RAMP_EDGE, noise: 0.1, taper: 0.25, gain: 2.1, twoSided: true })
  sky.mesh.material = skyM.mat
  const skyPts: Vector3[] = []
  const skyTop = new Vector3()
  const flash = quadMesh(scene, "zp-flash", 3.2, true)
  const flashM = new EnergyMaterial(scene, "zp-flash-m", { mode: "plane", ramp: RAMP_EDGE, tex: sparkTex, noise: 0, gain: 1.6, twoSided: true })
  flash.material = flashM.mat
  flash.billboardMode = TN.BILLBOARDMODE_ALL
  const sparks = new Burst(scene, "zp-sparks", tier, { tex: sparkTex, cap: 40, from: "#e8fbff", to: "#1f7bff", size: [0.08, 0.22], life: [0.12, 0.32], speed: [4, 9], gravity: -6, stretch: true })
  const handSparks = new Burst(scene, "zp-hand", tier, { tex: sparkTex, cap: 14, from: "#ffffff", to: "#3fb8ff", size: [0.06, 0.16], life: [0.08, 0.18], speed: [1, 3] })

  const all = [blade, echo, trail, flash, sky.mesh, ...edgeBolts.map((b) => b.r.mesh), ...forks.map((f) => f.r.mesh)].filter(Boolean) as TransformNode[]
  const hide = () => all.forEach((m) => m.setEnabled(false))

  let t = 0
  let phase: "idle" | "charge" | "fly" | "hit" = "idle"
  let flyT = 0
  let hitT = 0
  let jitter = 0
  const start = new Vector3()
  const at = new Vector3()
  const hand = new Vector3()
  let yaw = 0

  const edgePoint = (u: number, out: Vector3) => {
    // ponto na borda externa do crescente, no mundo
    const a = -1.3 + 2.6 * u
    const r = 1.5 + 0.45
    const lx = Math.sin(a) * r
    const lz = Math.cos(a) * r
    out.set(at.x + lx * Math.cos(yaw) + lz * Math.sin(yaw), at.y + Math.sin(Math.PI * u) * 0.25, at.z - lx * Math.sin(yaw) + lz * Math.cos(yaw))
    return out
  }
  const ea = new Vector3()
  const eb = new Vector3()

  return {
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        phase = "charge"
        t = 0
        hand.copyFrom(a.hand ?? a.at.add(new Vector3(0, 1.6, 0)))
        handSparks.fire(hand, 10)
      } else if (m === "spawn") {
        phase = "fly"
        flyT = 0
        yaw = a.facing
        start.copyFrom(a.at)
        at.copyFrom(a.at)
        root.position.copyFrom(at)
        root.rotation.y = yaw
        blade.setEnabled(true)
        echo?.setEnabled(true)
        trail.setEnabled(true)
        edgeBolts.forEach((b) => b.r.mesh.setEnabled(true))
        trail.position.set(start.x, 0.03, start.z)
        trail.rotation.y = yaw
      } else if (m === "impact") {
        phase = "hit"
        hitT = 0
        at.copyFrom(a.at)
        flash.position.copyFrom(at)
        flash.setEnabled(true)
        sparks.fire(at, 40)
        skyTop.set(at.x + (Math.random() - 0.5) * 1.5, at.y + 9, at.z + (Math.random() - 0.5) * 1.5)
        sky.mesh.setEnabled(true)
        forks.forEach((f, i) => {
          // raios abrindo para cima e para os lados, cada um de um comprimento
          const ang = yaw + Math.PI + (i / (forks.length - 1 || 1) - 0.5) * 2.4 + (Math.random() - 0.5) * 0.3
          const len = 1.8 + Math.random() * 1.4
          f.to.set(at.x + Math.sin(ang) * len, at.y + 0.4 + Math.random() * 1.4, at.z + Math.cos(ang) * len)
          f.r.mesh.setEnabled(true)
        })
        ctx.shake(0.18)
        ctx.hitStop(0.06)
      } else if (m === "end") {
        if (phase !== "hit") phase = "hit"
      }
    },
    track(_id: number, p: Vector3) {
      at.copyFrom(p)
      root.position.copyFrom(at)
    },
    step(dt: number) {
      t += dt
      jitter -= dt
      const eye = ctx.eye()
      const rejag = jitter <= 0
      if (rejag) jitter = 0.05
      if (phase === "charge") {
        if (t < 0.25 && Math.random() < 0.5) handSparks.fire(hand, 2)
        return true
      }
      if (phase === "fly") {
        flyT += dt
        const open = Math.min(1, flyT / 0.07) // abre em 70 ms: a silhueta já nasce inteira
        root.scaling.set(0.6 + 0.4 * open, 1, 0.6 + 0.4 * open)
        bladeM.set(t, flyT, open, 0, 1, 0)
        echoM?.set(t, flyT, open * 0.55, 0.15, 1, 0)
        edgeBolts.forEach((b, i) => {
          if (rejag) {
            const u0 = (i / NB) * 0.7 + Math.random() * 0.15
            boltPoints(edgePoint(u0, ea), edgePoint(u0 + 0.25 + Math.random() * 0.1, eb), 9, 0.12, b.pts)
            b.r.update(b.pts, eye, 0.7 + Math.random() * 0.6)
          }
          b.m.set(t, flyT, 0.9, 0, 1, 0)
        })
        const len = Math.hypot(at.x - start.x, at.z - start.z)
        trail.scaling.z = Math.max(0.01, len)
        trailM.set(t, flyT, 0.55, Math.max(0, flyT - 0.25) * 2, 1, 0)
        return true
      }
      if (phase === "hit") {
        hitT += dt
        // lâmina se desfaz em 120 ms; raios piscam 2 vezes; rastro some até 0,5 s
        const d = Math.min(1, hitT / 0.12)
        bladeM.set(t, 1, 1 - d * 0.4, d, 1, 0)
        echoM?.set(t, 1, 0.5 * (1 - d), d, 1, 0)
        if (d >= 1) {
          blade.setEnabled(false)
          echo?.setEnabled(false)
          edgeBolts.forEach((b) => b.r.mesh.setEnabled(false))
        }
        const blink = hitT < 0.06 || (hitT > 0.1 && hitT < 0.16) ? 1 : 0.15
        forks.forEach((f) => {
          if (rejag) {
            boltPoints(at, f.to, 8, 0.18, f.pts)
            f.r.update(f.pts, eye, 1 - Math.min(1, hitT / 0.3) * 0.7)
          }
          f.m.set(t, hitT, blink * Math.max(0, 1 - hitT / 0.3), Math.min(1, hitT / 0.3), 1, 0)
        })
        if (rejag) {
          boltPoints(skyTop, at, 14, 0.07, skyPts)
          sky.update(skyPts, eye, 1 - Math.min(1, hitT / 0.25) * 0.6)
        }
        // pisca duas vezes (golpe e repique) e some em 0,25 s
        skyM.set(t, hitT, (hitT < 0.05 || (hitT > 0.09 && hitT < 0.14) ? 1 : 0.25) * Math.max(0, 1 - hitT / 0.25), Math.min(1, hitT / 0.25), 1, 0)
        if (hitT > 0.25) sky.mesh.setEnabled(false)
        flash.scaling.setAll(0.6 + hitT * 5)
        flashM.set(t, hitT, Math.max(0, 1 - hitT / 0.1), 0, 1, 0)
        trailM.set(t, 1, 0.55 * Math.max(0, 1 - hitT / 0.5), Math.min(1, 0.3 + hitT * 1.6), 1, 0)
        if (hitT > 0.5) {
          hide()
          phase = "idle"
          return false
        }
        return true
      }
      return false
    },
    stop() {
      hide()
      sparks.stop()
      handSparks.stop()
      phase = "idle"
    },
    dispose() {
      ;[bladeM, echoM, trailM, flashM, skyM, ...edgeBolts.map((b) => b.m), ...forks.map((f) => f.m)].forEach((m) => m?.dispose())
      all.forEach((m) => m.dispose())
      sparks.dispose()
      handSparks.dispose()
      root.dispose()
      windTex.dispose()
      sparkTex.dispose()
    },
  }
}

const rest = ({ dash, shield, ult }: ReturnType<typeof familySkills>) => {
  shield.sfx = { ...shield.sfx, cast: [{ id: "zp_shield_up" }, { id: "zp_shield_loop", loop: true, gain: 0.45, at: 0.15 }] }
  shield.loops = ["zp_shield_loop"]
  // Diretor Cinematográfico (07/12): o Poder é da ficha — efeito, câmera e linha do tempo próprios (estudio/direcao/zephyra-poder.md)
  ult.sfx = { cast: [{ id: "zp_ult_charge" }, { id: "zp_ult_wheel", at: 0.7 }], impact: [{ id: "zp_ult_impact", gain: 1.15 }], end: [{ id: "zp_ult_tail" }] }
  // 07/12 (Alex): o molde do Golem para todos — Escudo 3× + pentagrama + a Auriga (da cintura para cima)
  // surge atrás, ergue os braços ao céu e aponta o raio para a frente no dano (max.ts). A carruagem saiu.
  ult.fx = maxUlt(FAMILY_LOOK.storm, signatureOf("zephyra"), MAX_SUMMONS.zephyra)
  ult.own = { camera: MAX_CAMERA_OPEN }
  // Kimodo "zp_ult3b" (07/12): passo longo com a perna direita e a mão direita esticada à frente.
  // Trecho 0,1–0,72 do clipe (1,4 s) em 0,95 s: fundo do passo ~0,72 s, congela até o dano e o duplo corre
  ult.kimodo = { clip: "KzUlt", from: 0.1, to: 0.72, dur: 0.95 }
  return { dash, shield, ult }
}

export const ZEPHYRA_KIT: AvKit = {
  id: "zephyra",
  bodies: ["zephyra"],
  profile: {
    id: "zephyra",
    // leve: respira rápido e curto, quase não balança; peito aberto, queixo erguido
    breath: { rate: 0.32, chest: 1.6, shoulder: 1.2, combatK: 1.5 },
    sway: { deg: 1.2, period: 3.4 },
    lean: { k: 1.6, max: 12, settle: 9 },
    look: { yaw: 55, pitch: 18, speed: 7 },
    stance: { spine: [-2, 0, 0], chest: [-4, 0, 0], head: [-3, 0, 0] },
  },
  moves: { guard: "RIdle", win: "RArea2" },
  kimodoMoves: { guard: "KzIdle" },
  skills: {
    slash: {
      slot: "slash",
      // varrida de maga da direita para a esquerda (o arco do vento sai do gesto)
      body: { clip: "RAtk2", from: 0.15, to: 0.75 },
      // Kimodo: o pulso direito chicoteia a 40% do clipe → trecho 0,12–0,82 põe o chicote no disparo (0,22 de 0,55 s)
      kimodo: { clip: "KzSlash", from: 0.12, to: 0.82 },
      // o clipe girava o corpo 82° no lugar (terminava de lado): direção do quadril travada no make_anim_glb; a torção vem da pose
      kimodoPose: true,
      // tronco torce para trás na carga (antecipação) e chicoteia no lançamento (0,22 s = fireAt)
      pose: [
        { t: 0, spine: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0] },
        { t: 0.16, spine: [4, -18, 4], chest: [-6, -14, 0], head: [-4, 10, 0], shrug: [0, 6] },
        { t: 0.24, spine: [-6, 22, -3], chest: [4, 16, 0], head: [2, -8, 0], shrug: [0, -4] },
        { t: 0.42, spine: [-2, 8, 0], chest: [0, 4, 0], head: [0, -2, 0] },
        { t: 0.6, spine: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0] },
      ],
      sfx: {
        cast: [{ id: "zp_slash_cast", at: 0.12, gain: 1 }],
        spawn: [{ id: "zp_slash_travel", loop: true, gain: 0.55 }],
        impact: [{ id: "zp_slash_impact", gain: 1.1 }],
      },
      loops: ["zp_slash_travel"],
      fx: windSlash,
    },
    // 07/12 (elenco): Rastro de Raio, Olho da Tormenta e Carruagem do Trovão (corpo + aura) pela receita da tempestade, com os sons da Zephyra
    ...rest(familySkills(signatureOf("zephyra"), FAMILY_LOOK.storm, "zp", (l) => `zp_${l}`)),
  },
  sounds: ["zp_slash_cast", "zp_slash_travel", "zp_slash_impact", "zp_dash", "zp_dash_end", "zp_shield_up", "zp_shield_loop", "zp_shield_hit", "zp_shield_off", "zp_ult_charge", "zp_ult_wheel", "zp_ult_impact", "zp_ult_tail"],
  textures: ["zp_wind_streak", "zp_bolt", "zp_vortex", "zp_spark"],
}
