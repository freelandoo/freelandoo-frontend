// features/meu-mundo/laminas/combat-av/kits/zephyra-ult.ts — Zéphyra · Poder "Carruagem do Trovão" (Diretor Cinematográfico, 07/12).
//
// Conceito "A Estrada que não para" (MEU MUNDO 3D/pipeline/combat-av/estudio/direcao/zephyra-poder.md):
// o vento rasga uma ESTRADA RETA do pé dela até o alvo (filetes de raio nas bordas, nunca círculo);
// um DUPLO DE LUZ dela (a pose de agora, congelada) dispara pela estrada com duas rodas de raio nos
// pés (a carruagem); no dano o céu cai em fila ao longo da linha inteira e ramifica no fim (a mesma
// assinatura do Corte de Vento); ficam ESTÁTUAS DE RAIO dela "no meio do passo" (lore: a pedra a
// pegou correndo), que estilhaçam para trás. Céu escurece só na carga; nada de tela tingida.
//
// Relógio: a REGRA (`clock(t)` pelo diretor); no Studio, o próprio dt.
// Regra intocada: dano a 0,85 s no leque à frente (2,0 rad, 4,8 m).

import { Vector3, Matrix } from "@babylonjs/core/Maths/math.vector"
import { Mesh } from "@babylonjs/core/Meshes/mesh"
import type { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh"
import "@babylonjs/core/Meshes/instancedMesh"
import { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import type { AvContext, AvMark, MarkArgs, SkillFx } from "../combat-av"
import { EnergyMaterial } from "../energy-material"
import { boltPoints, BoltRibbon, quadMesh, stripMesh } from "../geo"
import { avTex, Burst } from "../parts"

const RAMP_EDGE: [string, string, string] = ["#03102b", "#1f7bff", "#e8fbff"]
const RAMP_WIND: [string, string, string] = ["#03102b", "#3fb8ff", "#ffffff"]

const T = { road: 0.22, roadEnd: 0.62, snap: 0.68, run: 0.73, fire: 0.85, statues: 1.0, statuesEnd: 1.35, fade: 0.95, fadeEnd: 1.45, end: 1.9 }
/** A estrada passa do alcance (4,8 m): a linha "continua" depois do alvo. */
const ROAD = 6.2
const ROAD_W = 2.6
/**
 * Onde ficam as estátuas na corrida (fração da estrada) e para que lado saem da linha (× ROAD_W).
 * Revisão v1: na ponta (0,76) a estátua tapava o alvo; agora ficam na primeira metade e fora do eixo.
 */
const STATUE_U = [0.2, 0.36, 0.52]
/** Todas do lado LONGE da câmera (o alvo fica na frente delas), em profundidades diferentes. */
const STATUE_S = [0.5, 0.85, 0.65]

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const ease = (u: number) => u * u * (3 - 2 * u)

export function zephyraUlt(ctx: AvContext): SkillFx {
  const { scene, tier } = ctx
  const low = tier === "low"
  const hi = tier === "high"
  const windTex = avTex(scene, "zp_wind_streak", tier, true)
  const sparkTex = avTex(scene, "zp_spark", tier)
  const wheelTex = avTex(scene, "zp_vortex", tier)

  // estrada: faixa de vento rolando para a frente + (mid/high) uma segunda camada mais larga e fraca
  const road = stripMesh(scene, "zp-ult-road", 1, ROAD_W, 16)
  const roadM = new EnergyMaterial(scene, "zp-ult-road-m", { mode: "ribbon", ramp: RAMP_WIND, tex: windTex, scroll: [-2.6, 0], tile: [5, 1], noise: 0.55, taper: 0.12, gain: 1.25, twoSided: true })
  road.material = roadM.mat
  const road2 = low ? null : stripMesh(scene, "zp-ult-road2", 1, ROAD_W * 1.9, 12)
  const road2M = road2 ? new EnergyMaterial(scene, "zp-ult-road2-m", { mode: "ribbon", ramp: RAMP_EDGE, tex: windTex, scroll: [-4.2, 0], tile: [3, 1], noise: 0.75, taper: 0.1, gain: 0.6, twoSided: true }) : null
  if (road2 && road2M) road2.material = road2M.mat
  // filetes de raio nas bordas da estrada
  const NE = low ? 1 : 2
  const edges = Array.from({ length: NE }, (_, i) => {
    const r = new BoltRibbon(scene, `zp-ult-edge-${i}`, 16, 0.24)
    const m = new EnergyMaterial(scene, `zp-ult-edge-m-${i}`, { mode: "ribbon", ramp: RAMP_EDGE, noise: 0.2, taper: 0.3, gain: 2.1, twoSided: true })
    r.mesh.material = m.mat
    return { r, m, pts: [] as Vector3[] }
  })
  // céu caindo em fila na estrada (+ ramos no fim, a assinatura do Corte)
  const NS = low ? 2 : hi ? 5 : 4
  const skies = Array.from({ length: NS }, (_, i) => {
    const r = new BoltRibbon(scene, `zp-ult-sky-${i}`, 14, 0.5)
    const m = new EnergyMaterial(scene, `zp-ult-sky-m-${i}`, { mode: "ribbon", ramp: RAMP_EDGE, noise: 0.1, taper: 0.25, gain: 2.1, twoSided: true })
    r.mesh.material = m.mat
    return { r, m, pts: [] as Vector3[], top: new Vector3(), foot: new Vector3(), at: 0 }
  })
  const NF = low ? 2 : 4
  const forks = Array.from({ length: NF }, (_, i) => {
    const r = new BoltRibbon(scene, `zp-ult-fork-${i}`, 8, 0.28)
    const m = new EnergyMaterial(scene, `zp-ult-fork-m-${i}`, { mode: "ribbon", ramp: RAMP_EDGE, noise: 0.15, taper: 0.5, gain: 1.8, twoSided: true })
    r.mesh.material = m.mat
    return { r, m, pts: [] as Vector3[], to: new Vector3() }
  })
  // rodas de raio da carruagem (cartão de vórtice de lado, girando)
  const wheels = [0, 1].map((i) => {
    const q = quadMesh(scene, `zp-ult-wheel-${i}`, 0.9, true)
    const m = new EnergyMaterial(scene, `zp-ult-wheel-m-${i}`, { mode: "plane", ramp: RAMP_EDGE, tex: wheelTex, noise: 0.3, gain: 2.6, twoSided: true })
    q.material = m.mat
    return { q, m }
  })
  const flash = quadMesh(scene, "zp-ult-flash", 4, true)
  const flashM = new EnergyMaterial(scene, "zp-ult-flash-m", { mode: "plane", ramp: RAMP_EDGE, tex: sparkTex, noise: 0, gain: 1.6, twoSided: true })
  flash.material = flashM.mat
  flash.billboardMode = TransformNode.BILLBOARDMODE_ALL
  const sparks = new Burst(scene, "zp-ult-sparks", tier, { tex: sparkTex, cap: 60, from: "#e8fbff", to: "#1f7bff", size: [0.08, 0.24], life: [0.15, 0.4], speed: [4, 10], gravity: -5, stretch: true })
  const shards = new Burst(scene, "zp-ult-shards", tier, { tex: sparkTex, cap: 70, from: "#ffffff", to: "#3fb8ff", size: [0.07, 0.2], life: [0.3, 0.7], speed: [2, 6], gravity: 1.5, stretch: true })
  // duplo: material de luz (casca com Fresnel); a malha nasce da pose dela no momento do disparo.
  // Dois lados: a raiz do glTF espelha z, a pose assada sai com as faces viradas.
  // silhueta CHEIA (sem textura: interior translúcido + borda de Fresnel): a juba e o halo recortam o contorno
  // (revisão v2: com a textura de vento as estátuas viravam um emaranhado de filetes, ninguém via a Zéphyra)
  const ghostM = new EnergyMaterial(scene, "zp-ult-ghost-m", { mode: "shell", ramp: RAMP_EDGE, noise: 0.25, fresnel: 1.8, gain: 1.5, twoSided: true })
  const statueM = new EnergyMaterial(scene, "zp-ult-statue-m", { mode: "shell", ramp: RAMP_EDGE, noise: 0.3, fresnel: 2.0, gain: 0.75, twoSided: true })
  // isca: o duplo dura 0,12 s — sem compilar antes (variante com instância) ele não aparece a tempo.
  // Duas malhas enterradas com uma instância cada: o warm() do motor acha e compila os dois materiais.
  const baits = [ghostM, statueM].map((em, i) => {
    const q = quadMesh(scene, `zp-ult-bait-${i}`, 0.01, true)
    q.material = em.mat
    q.setEnabled(true)
    q.position.y = -500
    const inst = q.createInstance(`zp-ult-bait-${i}-i`)
    inst.position.y = -500
    return { q, inst }
  })
  const ghostRoot = new TransformNode("zp-ult-ghost", scene)
  let ghost: Mesh[] = []
  let statues: { node: TransformNode; parts: InstancedMesh[] }[] = []

  let t = -1
  let ruled = false
  let fired = false
  let jitter = 0
  const at = new Vector3()
  let f = 0
  const fwd = new Vector3()
  const side = new Vector3()
  const origin = new Vector3()

  const roadPoint = (u: number, s: number, y: number, out: Vector3) =>
    out.set(at.x + fwd.x * ROAD * u + side.x * s, y, at.z + fwd.z * ROAD * u + side.z * s)

  /** Congela a pose de agora numa malha estática (osso aplicado na CPU, uma vez por Poder). */
  const snapshot = () => {
    dropGhost()
    // malhas com pele (corpo) e as presas a osso sem pele (juba, halo): o duplo tem que ser ELA inteira
    const src = (ctx.body?.() ?? []).filter((m): m is Mesh => m instanceof Mesh && m.isEnabled() && m.isVisible && m.getTotalVertices() > 0)
    for (const m of src) {
      try {
        m.computeWorldMatrix(true)
        const c = m.clone(`zp-ult-ghost-${m.name}`, null, true, false)
        if (!c) continue
        c.makeGeometryUnique()
        if (m.skeleton) c.applySkeleton(m.skeleton)
        c.skeleton = null
        // a pose vai para o mundo e depois para perto do pé dela (o duplo anda sozinho)
        const w = m.getWorldMatrix().multiply(Matrix.Translation(-at.x, 0, -at.z))
        c.bakeTransformIntoVertices(w)
        c.parent = ghostRoot
        c.position.setAll(0)
        c.rotation.setAll(0)
        c.rotationQuaternion = null
        c.scaling.setAll(1)
        c.material = ghostM.mat
        c.isPickable = false
        c.alwaysSelectAsActiveMesh = true
        c.refreshBoundingInfo()
        ghost.push(c)
      } catch (err) {
        console.warn("[meu-mundo] zephyra-ult: duplo não montou", err)
      }
    }
    // centra a pose no pé (o passo largo deixa o corpo ~1 m atrás do ponto de origem): duplo e estátuas
    // ficam onde a estrada manda, e as rodas caem nos pés dele
    if (ghost.length) {
      let mnx = Infinity, mxx = -Infinity, mnz = Infinity, mxz = -Infinity
      for (const g of ghost) {
        const bb = g.getBoundingInfo().boundingBox
        mnx = Math.min(mnx, bb.minimum.x)
        mxx = Math.max(mxx, bb.maximum.x)
        mnz = Math.min(mnz, bb.minimum.z)
        mxz = Math.max(mxz, bb.maximum.z)
      }
      for (const g of ghost) g.position.set(-(mnx + mxx) / 2, 0, -(mnz + mxz) / 2)
    }
    ghostRoot.position.set(at.x, 0, at.z)
    ghostRoot.setEnabled(ghost.length > 0)
    // estátuas: instâncias da mesma malha (1 chamada por parte do corpo), outro material não dá em instância → a base troca
    const NSt = low ? 1 : hi ? 3 : 2
    const eye = ctx.eye()
    const far = (eye.x - at.x) * side.x + (eye.z - at.z) * side.z > 0 ? -1 : 1
    statues = STATUE_U.slice(0, NSt).map((u, i) => {
      const node = new TransformNode(`zp-ult-statue-${i}`, scene)
      roadPoint(u, far * STATUE_S[i] * ROAD_W, 0, node.position)
      node.setEnabled(false)
      const parts = ghost.map((g) => {
        const s = g.createInstance(`${g.name}-st${i}`)
        s.parent = node
        return s
      })
      return { node, parts }
    })
  }
  function dropGhost() {
    statues.forEach((s) => {
      s.parts.forEach((p) => p.dispose())
      s.node.dispose()
    })
    statues = []
    ghost.forEach((g) => g.dispose(false, false))
    ghost = []
    ghostRoot.setEnabled(false)
  }

  const hideAll = () => {
    ;[road, road2, flash, ...edges.map((e) => e.r.mesh), ...skies.map((s) => s.r.mesh), ...forks.map((x) => x.r.mesh), ...wheels.map((w) => w.q)].forEach((m) => m?.setEnabled(false))
    dropGhost()
    ctx.dim?.(1)
  }
  hideAll()

  const fire = () => {
    if (fired) return
    fired = true
    // o céu cai em fila, da ponta dela até o alvo (30 ms entre quedas)
    skies.forEach((s, i) => {
      const u = 0.25 + (0.75 * i) / Math.max(1, NS - 1)
      roadPoint(u * (4.8 / ROAD), (Math.random() - 0.5) * 0.6, 0.05, s.foot)
      s.top.set(s.foot.x + (Math.random() - 0.5) * 2, 11, s.foot.z + (Math.random() - 0.5) * 2)
      s.at = T.fire + i * 0.03
    })
    const end = roadPoint(4.8 / ROAD, 0, 1.1, new Vector3())
    forks.forEach((x, i) => {
      const ang = f + (i / Math.max(1, NF - 1) - 0.5) * 2.2 + (Math.random() - 0.5) * 0.3
      const len = 1.8 + Math.random() * 1.6
      x.to.set(end.x + Math.sin(ang) * len, end.y + 0.3 + Math.random() * 1.6, end.z + Math.cos(ang) * len)
    })
    flash.position.copyFrom(end)
    flash.setEnabled(true)
    sparks.fire(end, 60)
    ctx.shake(0.25)
    ctx.hitStop(0.06)
  }

  return {
    mark(m: AvMark, a: MarkArgs) {
      if (m === "cast") {
        hideAll()
        t = 0
        fired = false
        at.set(a.at.x, 0, a.at.z)
        f = a.facing
        fwd.set(Math.sin(f), 0, Math.cos(f))
        side.set(Math.cos(f), 0, -Math.sin(f))
        origin.copyFrom(a.hand ?? at.add(new Vector3(0, 1.8, 0)))
        sparks.fire(origin, 8)
        road.position.set(at.x, 0.04, at.z)
        road.rotation.y = f
        road.scaling.z = 0.01
        if (road2) {
          road2.position.set(at.x, 0.03, at.z)
          road2.rotation.y = f
          road2.scaling.z = 0.01
        }
      } else if (m === "impact") {
        if (t < 0) t = T.fire
        fire()
      } else if (m === "end") {
        if (!fired && t >= 0) fire()
      }
    },
    track(_id: number, p: Vector3) {
      void p
    },
    clock(rt: number) {
      if (t < 0) return
      t = rt
      ruled = true
    },
    step(dt: number) {
      if (t < 0) return false
      if (!ruled) t += dt
      ruled = false
      jitter -= dt
      const rejag = jitter <= 0
      if (rejag) jitter = 0.05
      const eye = ctx.eye()
      if (!fired && t >= T.fire) fire()
      // céu escurece na carga, volta logo depois do raio
      ctx.dim?.(t < 0.5 ? 1 - 0.5 * ease(t / 0.5) : t < 0.95 ? 0.5 : 0.5 + 0.5 * ease(clamp01((t - 0.95) / 0.35)))

      // estrada se desenha do pé dela para a frente
      const ru = ease(clamp01((t - T.road) / (T.roadEnd - T.road)))
      const fade = clamp01((t - T.fade) / (T.fadeEnd - T.fade))
      const roadOn = t >= T.road && fade < 1
      road.setEnabled(roadOn)
      road2?.setEnabled(roadOn)
      if (roadOn) {
        road.scaling.z = Math.max(0.01, ROAD * ru)
        // some por ALFA liso (revisão v2: a dissolução por buracos do ruído em blocos virava um quadriculado)
        roadM.set(t, ru, (0.85 + (fired ? 0.15 : 0)) * (1 - ease(fade)), 0, 1, 0)
        if (road2 && road2M) {
          road2.scaling.z = Math.max(0.01, ROAD * ru)
          road2M.set(t, ru, 0.5 * (1 - ease(fade)), 0, 1, 0)
        }
      }
      edges.forEach((e, i) => {
        e.r.mesh.setEnabled(roadOn && ru > 0.05)
        if (!roadOn) return
        if (rejag) {
          const s = (i ? 1 : -1) * ROAD_W * 0.5
          boltPoints(roadPoint(0.02, s, 0.12, new Vector3()), roadPoint(Math.max(0.05, ru), s, 0.12, new Vector3()), 16, 0.03, e.pts)
          e.r.update(e.pts, eye, 0.8 + Math.random() * 0.4)
        }
        e.m.set(t, ru, (0.75 + (rejag ? 0.25 : 0)) * (1 - ease(fade)), 0, 1, 0)
      })
      if (t > T.road && t < T.run && Math.random() < 0.35) sparks.fire(roadPoint(ru, (Math.random() - 0.5) * ROAD_W, 0.15, new Vector3()), 1)

      // duplo: nasce da pose dela e dispara pela estrada
      if (t >= T.snap && ghost.length === 0 && statues.length === 0 && !fired) snapshot()
      if (ghost.length) {
        const run = clamp01((t - T.run) / (T.fire - T.run))
        const d = ROAD * 0.92 * run * run
        ghostRoot.position.set(at.x + fwd.x * d, 0, at.z + fwd.z * d)
        const alpha = t < T.run ? clamp01((t - T.snap) / 0.05) * 0.8 : t < T.fire + 0.05 ? 1 : Math.max(0, 1 - (t - T.fire - 0.05) / 0.12)
        // a base das estátuas é o duplo: some indo para baixo do chão (instância só desenha com a base ligada)
        if (t < T.fire + 0.1) ghostM.set(t, run, alpha, t > T.fire ? clamp01((t - T.fire) / 0.17) : 0, 1, 0)
        else ghostRoot.position.y = -500
        // estátuas aparecem quando o duplo passa por elas
        statues.forEach((s, i) => {
          // nasce quando o duplo passa por ela (uma de cada vez, atrás dele)
          const passed = d >= Vector3.Distance(s.node.position, new Vector3(at.x, 0, at.z)) + 0.4
          if (passed && t < T.statuesEnd) s.node.setEnabled(true)
        })
      }
      // rodas (~0,25 da altura dela): só nos pés do duplo, da prontidão ao dano; correndo viram RASTRO
      // horizontal na linha da estrada, nunca anel de frente (revisão v2: anel grande = círculo, contra a direção)
      {
        const wOn = ghost.length > 0 && t >= 0.72 && t < T.fire
        const wu = clamp01((t - 0.72) / 0.04)
        const runU = clamp01((t - T.run) / 0.04)
        wheels.forEach((w, i) => {
          w.q.setEnabled(wOn)
          if (!wOn) return
          const s = (i ? 1 : -1) * 0.32
          w.q.position.set(ghostRoot.position.x + side.x * s, 0.22, ghostRoot.position.z + side.z * s)
          w.q.scaling.set(1 + 1.6 * runU, 1 - 0.55 * runU, 1)
          w.q.rotation.set(0, f + Math.PI / 2, runU > 0.5 ? 0 : (w.q.rotation.z ?? 0) - dt * 26)
          w.m.set(t, wu, wu, 0, 1, 0)
        })
      }
      // estátuas ficam e estilhaçam para trás (o vento leva)
      const su = clamp01((t - T.statues) / (T.statuesEnd - T.statues))
      statueM.set(t, su, 0.9 * (1 - su * 0.3), su, 1, 0)
      if (su > 0 && su < 1 && Math.random() < 0.6) for (const s of statues) if (s.node.isEnabled()) shards.fire(s.node.position.add(new Vector3((Math.random() - 0.5) * 0.6, 0.6 + Math.random() * 2.2, 0)), 3)
      if (t >= T.statuesEnd) statues.forEach((s) => s.node.setEnabled(false))
      // as estátuas usam o material de estátua: troca na hora em que o duplo some
      if (t >= T.fire + 0.1 && ghost.length && ghost[0].material !== statueM.mat) ghost.forEach((g) => (g.material = statueM.mat))

      // queda do céu em fila + ramos no fim
      if (fired) {
        const ht = t - T.fire
        skies.forEach((s) => {
          const lt = t - s.at
          const on = lt >= 0 && lt < 0.28
          s.r.mesh.setEnabled(on)
          if (!on) return
          if (rejag) {
            boltPoints(s.top, s.foot, 14, 0.07, s.pts)
            s.r.update(s.pts, eye, 1 - (lt / 0.28) * 0.6)
          }
          const blink = lt < 0.05 || (lt > 0.09 && lt < 0.14) ? 1 : 0.25
          s.m.set(t, lt, blink * Math.max(0, 1 - lt / 0.28), clamp01(lt / 0.28), 1, 0)
        })
        const end = roadPoint(4.8 / ROAD, 0, 1.1, new Vector3())
        forks.forEach((x) => {
          const on = ht < 0.3
          x.r.mesh.setEnabled(on)
          if (!on) return
          if (rejag) {
            boltPoints(end, x.to, 8, 0.18, x.pts)
            x.r.update(x.pts, eye, 1 - Math.min(1, ht / 0.3) * 0.7)
          }
          x.m.set(t, ht, (ht < 0.06 || (ht > 0.1 && ht < 0.16) ? 1 : 0.15) * Math.max(0, 1 - ht / 0.3), Math.min(1, ht / 0.3), 1, 0)
        })
        flash.scaling.setAll(0.6 + ht * 5)
        flashM.set(t, ht, Math.max(0, 1 - ht / 0.1), 0, 1, 0)
        if (ht > 0.12) flash.setEnabled(false)
      }
      if (t >= T.end) {
        hideAll()
        t = -1
        return false
      }
      return true
    },
    stop() {
      hideAll()
      sparks.stop()
      shards.stop()
      t = -1
    },
    dispose() {
      hideAll()
      ;[roadM, road2M, flashM, ghostM, statueM, ...edges.map((e) => e.m), ...skies.map((s) => s.m), ...forks.map((x) => x.m), ...wheels.map((w) => w.m)].forEach((m) => m?.dispose())
      ;[road, road2, flash, ...edges.map((e) => e.r.mesh), ...skies.map((s) => s.r.mesh), ...forks.map((x) => x.r.mesh), ...wheels.map((w) => w.q)].forEach((m) => m?.dispose())
      ghostRoot.dispose()
      baits.forEach((x) => {
        x.inst.dispose()
        x.q.dispose()
      })
      sparks.dispose()
      shards.dispose()
      windTex.dispose()
      sparkTex.dispose()
      wheelTex.dispose()
    },
  }
}

/** Câmera do Poder: lateral, corre junto com o duplo (dist para corpo de 1,8 m; escala pela altura). */
export const ZEPHYRA_ULT_CAMERA = [
  { t: 0, yaw: 70, dist: 3.2, high: 0.5, look: 0.5, lead: 1.2, fov: 0.95 },
  { t: 0.3, yaw: 88, dist: 3.4, high: 0.42, look: 0.45, lead: 1.8, fov: 1.0 },
  { t: 0.7, yaw: 92, dist: 3.6, high: 0.4, look: 0.42, lead: 2.4, fov: 1.04 },
  // chicote lateral junto com o duplo
  { t: 0.86, yaw: 96, dist: 3.9, high: 0.42, look: 0.42, lead: 4.6, fov: 1.06 },
  { t: 1.15, yaw: 80, dist: 3.9, high: 0.5, look: 0.45, lead: 3.6, fov: 1.0 },
  { t: 1.7, yaw: 0, dist: 3.4, high: 0.9, look: 0.5, lead: 1.6, fov: 0.92 },
]
