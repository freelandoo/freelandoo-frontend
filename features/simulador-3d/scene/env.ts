// Céu e reflexo do Simulador 3D, sem baixar nada: o céu é pintado num canvas
// (degradê + nuvens) e uma sonda de reflexo o fotografa uma vez para virar o
// env map dos materiais PBR (o vidro reflete o céu e a cidade ao fundo).

import type { Scene } from "@babylonjs/core/scene"
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh"
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder"
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture"
import { Texture } from "@babylonjs/core/Materials/Textures/texture"
import { ReflectionProbe } from "@babylonjs/core/Probes/reflectionProbe"
import { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture"
import { Color3 } from "@babylonjs/core/Maths/math.color"
import { Vector3 } from "@babylonjs/core/Maths/math.vector"

import { rng } from "./geo"

/** Cor do horizonte (também é a cor da névoa). */
export const HORIZON = new Color3(0.8, 0.86, 0.92)

function paintSky(ctx: CanvasRenderingContext2D, W: number, H: number) {
  // v = 0 no zênite, 0,5 no horizonte (a esfera usa coordenada equirretangular)
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, "#3f7fc4")
  g.addColorStop(0.28, "#6fa6dc")
  g.addColorStop(0.46, "#bcd6ec")
  g.addColorStop(0.5, "#dce6ee")
  g.addColorStop(0.56, "#b9c4b4")
  g.addColorStop(1, "#7f8f6c")
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  // nuvens cúmulo: grupos de bolhas brancas com fundo levemente cinza
  const r = rng(7)
  for (let k = 0; k < 46; k++) {
    const cy = H * (0.18 + r() * 0.27)
    const cx = r() * W
    const s = (0.6 + r() * 1.2) * (0.35 + (cy / H - 0.15) * 1.6) * (W / 1024)
    const n = 6 + Math.floor(r() * 8)
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < n; i++) {
        const px = cx + (r() - 0.5) * 70 * s
        const py = cy + (r() - 0.6) * 14 * s
        const rad = (10 + r() * 18) * s
        const gr = ctx.createRadialGradient(px, py - (pass ? 0 : rad * 0.2), 0, px, py, rad)
        const a = pass ? 0.75 : 0.3
        gr.addColorStop(0, pass ? `rgba(255,255,255,${a})` : `rgba(170,182,198,${a})`)
        gr.addColorStop(1, "rgba(255,255,255,0)")
        ctx.fillStyle = gr
        ctx.beginPath()
        ctx.ellipse(px, py + (pass ? 0 : rad * 0.25), rad * 1.6, rad, 0, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
}

export type SkyEnv = { dome: AbstractMesh; probe: ReflectionProbe; dispose: () => void }

/**
 * Cúpula do céu + sonda de reflexo (renderizada uma vez). `reflected` = malhas que
 * aparecem no reflexo além do céu (chão distante, prédios de fundo).
 */
export function createSky(scene: Scene, reflected: AbstractMesh[], lite: boolean): SkyEnv {
  const W = lite ? 1024 : 2048, H = W / 2
  const tex = new DynamicTexture("sim3d-ceu-tex", { width: W, height: H }, scene, true)
  // a esfera lê a textura de baixo para cima: pinta num canvas à parte e copia invertido
  const src = document.createElement("canvas")
  src.width = W
  src.height = H
  paintSky(src.getContext("2d")!, W, H)
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D
  ctx.save()
  ctx.translate(0, H)
  ctx.scale(1, -1)
  ctx.drawImage(src, 0, 0)
  ctx.restore()
  tex.update(false)
  tex.wrapU = Texture.WRAP_ADDRESSMODE
  tex.wrapV = Texture.CLAMP_ADDRESSMODE

  const mat = new StandardMaterial("sim3d-ceu", scene)
  mat.backFaceCulling = false
  mat.disableLighting = true
  mat.emissiveTexture = tex
  mat.diffuseColor = new Color3(0, 0, 0)
  mat.specularColor = new Color3(0, 0, 0)
  mat.fogEnabled = false
  const dome = CreateSphere("sim3d-ceu", { diameter: 3000, segments: 24, sideOrientation: 1 }, scene)
  dome.material = mat
  dome.infiniteDistance = true
  dome.isPickable = false
  dome.applyFog = false

  const probe = new ReflectionProbe("sim3d-reflexo", lite ? 128 : 256, scene, true)
  probe.position = new Vector3(0, 30, 0)
  probe.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE
  probe.renderList!.push(dome, ...reflected)

  return {
    dome,
    probe,
    dispose() {
      probe.dispose()
      tex.dispose()
    },
  }
}
