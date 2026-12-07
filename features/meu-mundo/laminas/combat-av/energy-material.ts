// features/meu-mundo/laminas/combat-av/energy-material.ts — UM programa de shader para todos os poderes (piloto Combat AV, 07/12).
//
// Por que existe: os poderes antigos repetem disco, anel e partícula com outra cor. Aqui a
// mesma tecnologia faz formas diferentes: a malha dá a silhueta (arco, fita, raio, cone,
// casca, decalque) e o shader dá a vida (núcleo claro, borda colorida pela rampa do personagem,
// rolagem de textura, erosão por ruído, dissolução, Fresnel). Um programa só compilado no
// `warm()`; cada uso é uma instância de material com parâmetros próprios (o Babylon reaproveita
// o mesmo efeito compilado). Sem luz: emissivo puro (aditivo) ou fumaça (alfa) ou pedra (opaca).
//
// Malha com esqueleto (aparição do Poder Máximo, max.ts): o ShaderMaterial do Babylon liga os ossos
// sozinho quando a malha tem esqueleto; os dois includes abaixo só existem nessa variante.
//
// Modos (uMode):
//  0 FITA   — u ao longo, v através: afina nas pontas, cabeça clara, rabo some (cortes, rastros, raios)
//  1 RADIAL — uv a partir do centro: anel/onda que abre por uLife (choque, rachadura no chão)
//  2 CASCA  — Fresnel na borda + textura correndo (escudo, vórtice, cúpula)
//  3 PLANO  — textura cheia pela máscara (clarão, nuvem, decalque, poeira)
//  4 PEDRA  — opaco, luz fixa simples + textura de rocha + veios acesos por ruído (lascas, monólito)

import type { Scene } from "@babylonjs/core/scene"
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial"
import { Effect } from "@babylonjs/core/Materials/effect"
import { Color3 } from "@babylonjs/core/Maths/math.color"
import { Vector2 } from "@babylonjs/core/Maths/math.vector"
import { Constants } from "@babylonjs/core/Engines/constants"
import type { Texture } from "@babylonjs/core/Materials/Textures/texture"

const NAME = "mmAvEnergy"

const VERT = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
#include<instancesDeclaration>
#include<bonesDeclaration>
uniform mat4 viewProjection;
uniform vec3 cameraPosition;
uniform float uTime;
uniform float uWobble;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
varying vec3 vW;
void main(void) {
  #include<instancesVertex>
  #include<bonesVertex>
  vec3 p = position;
  // tremor ao longo da normal (fita elétrica, borda de vórtice); 0 = parado
  p += normal * uWobble * sin(uv.x * 37.0 + uTime * 41.0) * sin(uv.y * 13.0 - uTime * 23.0);
  vec4 w = finalWorld * vec4(p, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(finalWorld) * normal);
  vV = normalize(cameraPosition - w.xyz);
  vUv = uv;
  gl_Position = viewProjection * w;
}`

const FRAG = `
precision highp float;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
varying vec3 vW;
uniform float uTime;
uniform float uLife;
uniform float uAlpha;
uniform float uMode;
uniform vec3 uDark;
uniform vec3 uBody;
uniform vec3 uCore;
uniform float uGain;
uniform sampler2D uTex;
uniform float uTexOn;
uniform vec2 uScroll;
uniform vec2 uTile;
uniform float uNoise;
uniform float uDissolve;
uniform float uFresnel;
uniform float uHead;
uniform float uTail;
uniform float uTaper;
uniform float uRing;
uniform float uSmoke;

float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) { return vnoise(p) * 0.65 + vnoise(p * 2.13 + 7.1) * 0.35; }

// rampa do personagem: escuro → corpo → núcleo
vec3 ramp(float i) {
  return i < 0.5 ? mix(uDark, uBody, i * 2.0) : mix(uBody, uCore, (i - 0.5) * 2.0);
}

void main(void) {
  vec2 uv = vUv;
  float tex = uTexOn > 0.5 ? texture2D(uTex, uv * uTile + uScroll * uTime).r : 1.0;
  float n = fbm(uv * vec2(9.0, 4.0) + vec2(uTime * 1.7, -uTime * 0.9));
  float a = 1.0;
  float inten = 1.0;

  if (uMode < 0.5) {
    // FITA: largura afina pelas pontas (uTaper), cabeça em uHead, rabo de comprimento uTail
    float taper = pow(max(0.0, sin(3.14159 * uv.x)), uTaper);
    float d = abs(uv.y - 0.5) * 2.0;
    float edge = 1.0 - smoothstep(taper * 0.55, taper, d + n * uNoise * 0.6);
    float core = 1.0 - smoothstep(0.0, taper * 0.45, d);
    float behind = uHead - uv.x;
    float trail = uTail <= 0.0 ? 1.0 : clamp(1.0 - behind / uTail, 0.0, 1.0) * step(-0.02, behind);
    // a textura risca o corpo (vento correndo) sem furar a silhueta
    a = edge * trail * mix(1.0, 0.55 + tex * 0.45, uTexOn);
    inten = clamp(mix(0.35, 0.95, core) * mix(0.6, 1.15, tex) + core * 0.4, 0.0, 1.0);
  } else if (uMode < 1.5) {
    // RADIAL: anel que abre com a vida (uRing = espessura); dentro do anel corre a textura
    vec2 c = uv - 0.5;
    float r = length(c) * 2.0;
    float front = uLife;
    float ring = 1.0 - smoothstep(0.0, uRing, abs(r - front) + n * uNoise * 0.25);
    float inside = uTexOn > 0.5 ? texture2D(uTex, uv).r * step(r, front + 0.02) : 0.0;
    a = max(ring, inside) * (1.0 - smoothstep(0.92, 1.0, r));
    inten = max(ring * 0.9, inside);
  } else if (uMode < 2.5) {
    // CASCA: Fresnel + textura correndo; pulsa com a vida
    float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), uFresnel);
    a = clamp(fr * 1.4 + tex * 0.55, 0.0, 1.0) * mix(0.75, 1.0, n);
    inten = clamp(fr + tex * 0.6, 0.0, 1.0);
  } else if (uMode < 3.5) {
    // PLANO: a máscara é a forma
    a = tex * mix(1.0, n * 1.6, uNoise);
    inten = tex;
  } else {
    // PEDRA: luz fixa de cima-frente, rocha pela textura, veio aceso onde o ruído cruza
    vec3 L = normalize(vec3(0.35, 0.85, -0.4));
    float lam = 0.38 + 0.62 * max(0.0, dot(normalize(vN), L));
    float rock = texture2D(uTex, uv * uTile).r;
    float vein = 1.0 - smoothstep(0.0, 0.035, abs(fbm(uv * 5.0) - 0.5));
    vec3 col = mix(uDark, uDark * 2.6 + 0.08, rock) * lam;
    col += ramp(0.85) * vein * uGain * (0.6 + 0.4 * sin(uTime * 6.0));
    // dissolve de pedra: some em pedaços (desmoronar), sem transparência
    if (fbm(uv * 7.0) < uDissolve) discard;
    gl_FragColor = vec4(col, 1.0);
    return;
  }

  // dissolução irregular (some por buracos, não por fade liso)
  float dis = smoothstep(uDissolve - 0.08, uDissolve + 0.08, n * 0.85 + tex * 0.15);
  a *= dis;
  // borda queimando da dissolução fica mais clara
  float burn = (1.0 - smoothstep(0.0, 0.12, abs(n * 0.85 + tex * 0.15 - uDissolve))) * step(0.01, uDissolve);
  inten = clamp(inten + burn * 0.5, 0.0, 1.0);

  a *= uAlpha;
  if (a < 0.004) discard;
  vec3 col = ramp(inten) * uGain;
  if (uSmoke > 0.5) {
    // fumaça (alfa): cor do pó, sem brilho somado
    gl_FragColor = vec4(mix(uDark, uBody, inten), a);
  } else {
    gl_FragColor = vec4(col * a, a);
  }
}`

export type EnergyMode = "ribbon" | "radial" | "shell" | "plane" | "rock"
const MODE: Record<EnergyMode, number> = { ribbon: 0, radial: 1, shell: 2, plane: 3, rock: 4 }

export interface EnergyParams {
  mode: EnergyMode
  /** Rampa: escuro, corpo, núcleo (hex do personagem). */
  ramp: [string, string, string]
  tex?: Texture | null
  /** Fumaça (alfa normal) em vez de aditivo. */
  smoke?: boolean
  scroll?: [number, number]
  tile?: [number, number]
  noise?: number
  fresnel?: number
  taper?: number
  ring?: number
  gain?: number
  wobble?: number
  /** Desenha os dois lados (fitas e decalques). */
  twoSided?: boolean
}

let registered = false
function register() {
  if (registered) return
  Effect.ShadersStore[`${NAME}VertexShader`] = VERT
  Effect.ShadersStore[`${NAME}FragmentShader`] = FRAG
  registered = true
}

/** Material com um uso só (cada fita, anel ou casca tem o seu). Animar por `set`. */
export class EnergyMaterial {
  readonly mat: ShaderMaterial
  constructor(scene: Scene, name: string, p: EnergyParams) {
    register()
    const rock = p.mode === "rock"
    const m = new ShaderMaterial(name, scene, { vertex: NAME, fragment: NAME }, {
      attributes: ["position", "normal", "uv"],
      uniforms: ["world", "viewProjection", "cameraPosition", "uTime", "uLife", "uAlpha", "uMode", "uDark", "uBody", "uCore", "uGain", "uTexOn", "uScroll", "uTile", "uNoise", "uDissolve", "uFresnel", "uHead", "uTail", "uTaper", "uRing", "uSmoke", "uWobble"],
      samplers: ["uTex"],
      needAlphaBlending: !rock,
    })
    m.backFaceCulling = !p.twoSided
    if (!rock) {
      m.alphaMode = p.smoke ? Constants.ALPHA_COMBINE : Constants.ALPHA_ONEONE
      m.disableDepthWrite = true
    }
    const [d, b, c] = p.ramp.map((h) => Color3.FromHexString(h))
    m.setColor3("uDark", d).setColor3("uBody", b).setColor3("uCore", c)
    m.setFloat("uMode", MODE[p.mode]).setFloat("uGain", p.gain ?? 1.25).setFloat("uSmoke", p.smoke ? 1 : 0)
    m.setVector2("uScroll", new Vector2(...(p.scroll ?? [0, 0]))).setVector2("uTile", new Vector2(...(p.tile ?? [1, 1])))
    m.setFloat("uNoise", p.noise ?? 0.4).setFloat("uFresnel", p.fresnel ?? 2.5).setFloat("uTaper", p.taper ?? 0.8).setFloat("uRing", p.ring ?? 0.08)
    m.setFloat("uWobble", p.wobble ?? 0)
    m.setFloat("uTexOn", p.tex ? 1 : 0)
    if (p.tex) m.setTexture("uTex", p.tex)
    m.setFloat("uTime", 0).setFloat("uLife", 0).setFloat("uAlpha", 1).setFloat("uDissolve", 0).setFloat("uHead", 1).setFloat("uTail", 0)
    m.onBindObservable.add(() => {
      const eff = m.getEffect()
      const cam = scene.activeCamera
      if (eff && cam) eff.setVector3("cameraPosition", cam.globalPosition)
    })
    this.mat = m
  }

  /** Um quadro: tempo, vida 0..1, alfa, dissolução e (fita) cabeça/rabo. */
  set(time: number, life: number, alpha: number, dissolve = 0, head = 1, tail = 0) {
    this.mat.setFloat("uTime", time).setFloat("uLife", life).setFloat("uAlpha", alpha).setFloat("uDissolve", dissolve).setFloat("uHead", head).setFloat("uTail", tail)
  }

  gain(g: number) {
    this.mat.setFloat("uGain", g)
  }

  wobble(w: number) {
    this.mat.setFloat("uWobble", w)
  }

  dispose() {
    this.mat.dispose(true, false)
  }
}
