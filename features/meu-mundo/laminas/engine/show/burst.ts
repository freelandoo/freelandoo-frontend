// features/meu-mundo/laminas/engine/show/burst.ts — estouro de brilho no adversário + fumaça do chão
// em TODO acerto (Show na luta, S1, 16/12).
//
// Pedido do Alex: "o golpe bate e ainda solta um brilho no adversário" e "sai fumaça do chão quando
// bate", para todos (básico inclusive). Por cima das camadas de impacto (strike-layers), que já têm
// núcleo, faíscas e um sopro de fumaça no ponto do contato, aqui entram:
//  - CLARÃO: um disco de luz aditivo no corpo de quem apanha (cresce em 50 ms, apaga em ~0,25 s),
//    branco no meio e a borda na cor do golpe; malha de efeito, então a GlowLayer da luta faz o halo;
//  - LAMPEJO: uma cruz fina de luz por cima (só habilidade, crítico e Poder);
//  - FUMAÇA DO CHÃO: um anel de baforadas saindo rente ao chão, para fora, embaixo de quem apanha.
// A família de quem bate decide o peso: pedra, sombra e guerra = fumaça grossa e escura que demora;
// brasa e sol = quente e sobe; tempestade e prisma = leve e rápida (FAMILY_LOOK.smoke/weight/gravity).
// Tudo montado uma vez (FxStage), reaproveitado; low = metade das baforadas.

import type { Scene } from "@babylonjs/core/scene";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3, type Matrix } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Constants } from "@babylonjs/core/Engines/constants";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import "@babylonjs/core/Particles/particleSystemComponent";
import type { FxBuilder, FxEffect, FxStage } from "../../../engine/fx/fx-core";
import type { FxFamily } from "../../abilities/signatures";
import { FAMILY_LOOK } from "../../combat-av/family/looks";
import type { Pal } from "../strike-layers";

export interface ShowBurst {
  /** Ponto do contato (no corpo de quem apanha). */
  at: Vector3;
  /** Altura do chão embaixo (sem = 0). */
  floor?: number;
  pal: Pal;
  /** Família de quem bate (null = neutra: monstro antigo). */
  family: FxFamily | null;
  /** 0 = básico leve … 3 = Poder/S/nocaute. */
  power: number;
  /** Tamanho de quem apanha (1 = gente). */
  scale?: number;
  /** Escada de brilho (show/tier.ts): clarão no corpo (sem = liga). */
  flare?: boolean;
  /** Lampejo em cruz por cima (sem = habilidade/crítico/Poder). */
  cross?: boolean;
  /** Multiplica tamanho e quantidade da fumaça do chão (sem = 1). */
  smoke?: number;
}

const FLARES = 4;
const FLARE = [0.95, 1.25, 1.75, 2.5];
const FLARE_LIFE = [0.22, 0.26, 0.32, 0.42];
const PUFF = [7, 10, 14, 22];

function tex(
  scene: Scene,
  name: string,
  size: number,
  draw: (g: CanvasRenderingContext2D, s: number) => void,
) {
  const t = new DynamicTexture(
    name,
    { width: size, height: size },
    scene,
    true,
  );
  const g = t.getContext() as unknown as CanvasRenderingContext2D;
  g.clearRect(0, 0, size, size);
  draw(g, size);
  t.hasAlpha = true;
  t.update();
  return t;
}

const radial = (
  g: CanvasRenderingContext2D,
  s: number,
  stops: [number, string][],
) => {
  const c = s / 2;
  const gr = g.createRadialGradient(c, c, 0, c, c, c);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr;
  g.fillRect(0, 0, s, s);
};

function addMat(scene: Scene, name: string, t: DynamicTexture) {
  const m = new StandardMaterial(name, scene);
  m.diffuseTexture = t;
  m.opacityTexture = t;
  m.diffuseColor = Color3.Black();
  m.specularColor = Color3.Black();
  m.emissiveColor = Color3.White();
  m.disableLighting = true;
  m.backFaceCulling = false;
  m.disableDepthWrite = true;
  // aditivo e sem luz: a camada de brilho da luta (show/glow.ts) pega sozinha
  m.alphaMode = Constants.ALPHA_ADD;
  return m;
}

interface Flare {
  on: boolean;
  t: number;
  life: number;
  size: number;
  core: Mesh;
  coreMat: StandardMaterial;
  cross: Mesh;
  crossMat: StandardMaterial;
  crossOn: boolean;
  tint: Color3;
}

function build(scene: Scene, k: number): FxEffect<ShowBurst> {
  const glowT = tex(scene, "show-flare", 128, (g, s) =>
    radial(g, s, [
      [0, "rgba(255,255,255,1)"],
      [0.18, "rgba(255,255,255,0.95)"],
      [0.45, "rgba(255,255,255,0.35)"],
      [1, "rgba(255,255,255,0)"],
    ]),
  );
  const crossT = tex(scene, "show-cross", 128, (g, s) => {
    const c = s / 2;
    for (const [w, h] of [
      [s, s * 0.05],
      [s * 0.05, s],
    ]) {
      const gr = g.createRadialGradient(c, c, 0, c, c, c);
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.fillRect(c - w / 2, c - h / 2, w, h);
    }
  });
  const puffT = tex(scene, "show-puff", 64, (g, s) =>
    radial(g, s, [
      [0, "rgba(255,255,255,0.9)"],
      [0.55, "rgba(255,255,255,0.45)"],
      [1, "rgba(255,255,255,0)"],
    ]),
  );
  const flares: Flare[] = [];
  const meshes: Mesh[] = [];
  const mats: StandardMaterial[] = [];
  const plane = (name: string, mat: StandardMaterial) => {
    const m = CreatePlane(name, { size: 1 }, scene);
    m.material = mat;
    m.billboardMode = Mesh.BILLBOARDMODE_ALL;
    m.isPickable = false;
    m.alwaysSelectAsActiveMesh = true;
    m.renderingGroupId = 1;
    m.setEnabled(false);
    meshes.push(m);
    mats.push(mat);
    return m;
  };
  for (let i = 0; i < FLARES; i++) {
    const coreMat = addMat(scene, `show-flare-mat-${i}`, glowT);
    const crossMat = addMat(scene, `show-cross-mat-${i}`, crossT);
    flares.push({
      on: false,
      t: 0,
      life: 0.3,
      size: 1,
      core: plane(`show-flare-${i}`, coreMat),
      coreMat,
      cross: plane(`show-cross-${i}`, crossMat),
      crossMat,
      crossOn: false,
      tint: new Color3(1, 1, 1),
    });
  }

  // fumaça do chão: uma só, mistura normal (lê como fumaça em areia clara e no Domínio escuro)
  const smoke = new ParticleSystem("show-ground-smoke", 120, scene);
  smoke.particleTexture = puffT;
  smoke.blendMode = ParticleSystem.BLENDMODE_STANDARD;
  smoke.renderingGroupId = 1;
  smoke.emitRate = 0;
  smoke.manualEmitCount = 0;
  smoke.minSize = 0.5;
  smoke.maxSize = 0.9;
  smoke.minAngularSpeed = -1;
  smoke.maxAngularSpeed = 1;
  smoke.maxInitialRotation = Math.PI * 2;
  smoke.addDragGradient(0, 0.15);
  smoke.addDragGradient(1, 0.85);
  smoke.addSizeGradient(0, 0.45);
  smoke.addSizeGradient(0.3, 1);
  smoke.addSizeGradient(1, 1.7);
  smoke.emitter = new Vector3(0, -50, 0);
  let ringR = 0.4;
  let up = 0.35;
  let lastA = 0;
  // anel rente ao chão, saindo para fora
  smoke.startPositionFunction = (w: Matrix, out: Vector3) => {
    const a = Math.random() * Math.PI * 2;
    lastA = a;
    const r = ringR * (0.7 + Math.random() * 0.4);
    Vector3.TransformCoordinatesFromFloatsToRef(
      Math.sin(a) * r,
      Math.random() * 0.1,
      Math.cos(a) * r,
      w,
      out,
    );
  };
  smoke.startDirectionFunction = (_w: Matrix, out: Vector3) => {
    out.set(Math.sin(lastA), up * (0.6 + Math.random() * 0.8), Math.cos(lastA));
  };
  smoke.start();

  const n = (base: number) => Math.max(2, Math.round(base * k));
  const hide = (f: Flare) => {
    f.on = false;
    f.core.setEnabled(false);
    f.cross.setEnabled(false);
  };

  return {
    warm() {
      for (const m of mats) m.forceCompilation(meshes[0]);
    },
    play(b) {
      const p = Math.max(0, Math.min(3, Math.round(b.power)));
      const sc = b.scale ?? 1;
      const look = b.family ? FAMILY_LOOK[b.family] : null;
      // ── clarão no corpo ──
      const sk = b.smoke ?? 1;
      if (b.flare !== false) {
        const f =
          flares.find((x) => !x.on) ??
          flares.reduce((a, c) => (a.t / a.life > c.t / c.life ? a : c));
        f.on = true;
        f.t = 0;
        f.life = FLARE_LIFE[p];
        f.size = FLARE[p] * sc;
        f.tint = Color3.FromHexString(b.pal[3]);
        f.core.position.copyFrom(b.at);
        f.core.scaling.setAll(0.01);
        f.core.setEnabled(true);
        f.crossOn = p >= 2 && b.cross !== false;
        f.cross.position.copyFrom(b.at);
        f.cross.rotation.z = Math.random() * Math.PI;
        f.cross.scaling.setAll(0.01);
        f.cross.setEnabled(f.crossOn);
      }
      // ── fumaça do chão ──
      const heavy = look?.smoke ?? false;
      const weight = look?.weight ?? 0.4;
      const floor = b.floor ?? 0;
      (smoke.emitter as Vector3).set(b.at.x, floor + 0.05, b.at.z);
      ringR = (0.35 + p * 0.12) * sc * Math.sqrt(sk);
      // pesado = espalha baixo e devagar; quente (gravidade positiva) = sobe
      up = Math.max(
        0.1,
        0.25 +
          (look ? Math.max(0, look.gravity) * 0.08 : 0) -
          (heavy ? 0.1 : 0),
      );
      const speed = (1.6 + p * 0.5) * (1.15 - weight * 0.45);
      smoke.minEmitPower = speed * 0.7;
      smoke.maxEmitPower = speed * 1.3;
      smoke.minLifeTime = 0.5 + weight * 0.5;
      smoke.maxLifeTime = 0.85 + weight * 0.8;
      const s0 = (0.55 + p * 0.15) * sc * (heavy ? 1.25 : 1) * sk;
      smoke.minSize = s0 * 0.8;
      smoke.maxSize = s0 * 1.25;
      smoke.gravity.set(
        0,
        look ? Math.max(-0.3, look.gravity * 0.05) + 0.25 : 0.3,
        0,
      );
      // cor: fumaça grossa = cinza escuro puxando para o escuro do golpe; leve = a cor quente clareada
      const dark = Color3.FromHexString(b.pal[0]);
      const hot = Color3.FromHexString(b.pal[2]);
      const base = heavy
        ? Color3.Lerp(new Color3(0.3, 0.28, 0.27), dark, 0.35)
        : Color3.Lerp(new Color3(0.78, 0.74, 0.7), hot, 0.35);
      const a0 = heavy ? 0.85 : 0.6;
      smoke.color1 = new Color4(base.r, base.g, base.b, a0);
      smoke.color2 = new Color4(
        base.r * 0.85,
        base.g * 0.85,
        base.b * 0.85,
        a0 * 0.85,
      );
      smoke.colorDead = new Color4(base.r * 0.7, base.g * 0.7, base.b * 0.7, 0);
      smoke.manualEmitCount =
        Math.max(0, smoke.manualEmitCount) +
        n(PUFF[p] * (heavy ? 1.3 : 1) * sk);
    },
    step(dt) {
      let any = smoke.getActiveCount() > 0 || smoke.manualEmitCount > 0;
      for (const f of flares) {
        if (!f.on) continue;
        f.t += dt;
        if (f.t >= f.life) {
          hide(f);
          continue;
        }
        any = true;
        const u = f.t / f.life;
        // cresce em 50 ms, depois abre um pouco e apaga
        const grow = Math.min(1, f.t / 0.05);
        const s = f.size * (grow < 1 ? grow : 1 + (u - 0.05) * 0.35);
        const fade = grow < 1 ? 1 : Math.pow(1 - u, 1.6);
        f.core.scaling.setAll(Math.max(0.01, s));
        // branco no começo, a cor do golpe enquanto apaga
        const w = Math.max(0, 1 - u * 2.2);
        f.coreMat.emissiveColor.set(
          (f.tint.r + (1 - f.tint.r) * w) * fade,
          (f.tint.g + (1 - f.tint.g) * w) * fade,
          (f.tint.b + (1 - f.tint.b) * w) * fade,
        );
        if (f.crossOn) {
          f.cross.scaling.setAll(Math.max(0.01, s * 1.9));
          f.crossMat.emissiveColor.set(
            (f.tint.r * 0.5 + 0.5) * fade,
            (f.tint.g * 0.5 + 0.5) * fade,
            (f.tint.b * 0.5 + 0.5) * fade,
          );
        }
      }
      return any;
    },
    stop() {
      for (const f of flares) hide(f);
      smoke.manualEmitCount = 0;
      smoke.reset();
    },
    dispose() {
      smoke.dispose();
      for (const m of meshes) m.dispose();
      for (const m of mats) m.dispose();
      for (const t of [glowT, crossT, puffT]) t.dispose();
    },
  };
}

export interface ShowBurstFx {
  warm: () => void;
  play: (b: ShowBurst) => void;
}

export function showBurst(stage: FxStage): ShowBurstFx {
  const make: FxBuilder<ShowBurst> = ({ scene, budget }) =>
    build(scene, budget.particles);
  return {
    warm: () => stage.warm("show-burst", make),
    play: (b) => stage.play("show-burst", make, b),
  };
}
