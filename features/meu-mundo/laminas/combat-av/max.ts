// features/meu-mundo/laminas/combat-av/max.ts — o PODER MÁXIMO com aparição de meio-corpo (07/12/2026).
//
// Pedido do Alex (07/12): o Máximo do Golem é "igual o escudo dele, mas 3x maior", com o pentagrama
// verde no chão, e a aparição (summon) surge e BATE NO CHÃO COM AS DUAS MÃOS. Toda aparição é da
// CINTURA PARA CIMA. Este arquivo é a receita para qualquer personagem que tenha a aparição pronta
// (MEU MUNDO 3D/pipeline/laminas/abilities/build_summon_max.py: malha do Tripo cortada na cintura,
// esqueleto simples e 1 clipe "Max" no MESMO relógio do Poder, contato no dano da regra 0,85 s).
//
// Camadas:  escudo da ficha × 3  ·  selo no chão (desenha do centro para fora, gira devagar)
//           ·  aparição holográfica (EnergyMaterial casca com esqueleto) sobe do selo atrás de quem
//           lança, faz o gesto, e no contato as mãos acendem o impacto  ·  some por dissolução.
// A aparição é OPCIONAL: se o GLB faltar ou falhar, o Poder sai só com escudo e selo (a regra não muda).
//
// Relógio: o da REGRA (`clock(t)` = `p.t` do Poder, pelo diretor); no Studio, o próprio dt.

import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture"
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader"
import type { AssetContainer } from "@babylonjs/core/assetContainer"
import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup"
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh"
import type { Scene } from "@babylonjs/core/scene"
import type { CamKey } from "../abilities/director"
import type { Signature } from "../abilities/signatures"
import { ensureLoaders } from "../../engine/avatars"
import type { AvContext, AvMark, MarkArgs, SkillFx } from "./combat-av"
import { EnergyMaterial } from "./energy-material"
import { quadMesh } from "./geo"
import { edgeOf, familyShield, impactSet, Kit, rampOf, type Ramp } from "./family/fx"
import type { FamilyLook } from "./family/looks"
import { drawSigil, type SigilId } from "./special/sigils"
import { SPECIAL_SHIELDS, SPECIAL_SIGILS } from "./special/recipes"
import { specialShield } from "./special/shields"
import { makeOpener, OPENERS, type OpenerSpec } from "./special/opener"

export type SigilKind = SigilId

export interface MaxSpec {
  /** GLB da aparição (cintura em y=0, cintura→topo = 1, clipe "Max" de 1,6 s). */
  file: string
  /** Altura da aparição (cintura→topo) em alturas do corpo de quem lança. */
  size: number
  /** Quanto atrás de quem lança ela nasce (alturas do corpo). */
  back: number
  /** Duração do clipe no arquivo (s): o quadro = relógio do Poder. */
  clip: number
  sigil: SigilKind
  /** Cor do selo e da aparição (escuro, corpo, núcleo). Sem = a rampa do personagem. */
  ramp?: Ramp
  /** Escudo da ficha maior (Alex: 3×). */
  shieldK: number
  /** 08/12 (Alex): o golpe ANTES da aparição (special/opener.ts); com ele a aparição sobe depois do acerto. */
  opener?: OpenerSpec
}

/** Base do Máximo de todos: o mesmo tamanho e lugar da aparição (3 corpos de altura, um pouco atrás). */
const BASE = { size: 3, back: 1.1, clip: 1.6, sigil: "pentagram" as SigilKind, shieldK: 3 }
const F = (id: string, hash: string) => `/meu-mundo/laminas/abilities/summon-max/${id}-${hash}.glb`

/**
 * Aparições de meio-corpo prontas (build_summon_max.py), pela assinatura. Quem não está aqui segue com o
 * Poder antigo até a aparição dele ficar pronta (objetos e bichos de quatro patas: Tripo, com OK do Alex).
 */
const SUMMONS: Record<string, MaxSpec> = {
  morkhan: { ...BASE, file: F("morkhan", "c5a05e27") },
  ciborgue: { ...BASE, file: F("ciborgue", "87bca1f8") },
  vampiro: { ...BASE, file: F("vampiro", "daa40d08") },
  aeryn: { ...BASE, file: F("aeryn", "4b4ae0bb") },
  maru: { ...BASE, file: F("maru", "10ff9063") },
  // 07/12: as 16 aparições novas do Tripo, cada uma com o seu gesto (Alex: "não precisa ser todas batendo no chão")
  zephyra: { ...BASE, file: F("zephyra", "34041c0f") }, // braços ao céu → aponta o raio
  aurion: { ...BASE, file: F("aurion", "cc1bcd96") }, // arcanjo solar: junta a luz e abre em V
  brutamontes: { ...BASE, file: F("brutamontes", "d545292f") }, // minotauro: rugido de braços abertos
  cavaleiro: { ...BASE, file: F("cavaleiro", "9afe99cd") }, // paladino: braços cruzados que abrem em X
  aventura: { ...BASE, file: F("aventura", "2324b1ac") }, // ferreiro: martelada de um braço
  ekaterina: { ...BASE, file: F("ekaterina", "ee9a7673") }, // donzela de gelo: empurra as palmas
  sergio: { ...BASE, file: F("sergio", "dfdd4343") }, // colosso a vapor: bate palmas à frente
  kragor: { ...BASE, file: F("kragor", "b032c2dc") }, // basalto: bate as duas mãos no chão
  garras: { ...BASE, file: F("garras", "ce033e56") }, // harpia: asas varrem para a frente
  raposa: { ...BASE, file: F("raposa", "9b7f2723") }, // nove caudas: bate as patas
  iris: { ...BASE, file: F("iris", "b5e74449") }, // camaleão de cristal: bote com as patas
  noctis: { ...BASE, file: F("noctis", "114a84c9") }, // onça da lua: unhada cruzando
  line_brasa: { ...BASE, file: F("line_brasa", "04a30efb") }, // diabo de pedra viva: rugido
  line_rochedo: { ...BASE, file: F("line_rochedo", "9e7dff93") }, // titã rachado: marreta de punhos juntos
  line_manopla: { ...BASE, file: F("line_manopla", "dbeb7988") }, // colosso de latão: soco-canhão
  line_bruxa: { ...BASE, file: F("line_bruxa", "be05d513") }, // fera da raiz: conjura as raízes
  // 08/12: Varkos, o Leão da Guerra — punhos cruzados no alto que rasgam o ar para baixo e para fora
  varkos: { ...BASE, file: F("varkos", "2c67bccd") },
  mon_corujinha: { ...BASE, file: F("mon_corujinha", "11f2098c") }, // coruja: bate as asas duas vezes
  mon_texugo: { ...BASE, file: F("mon_texugo", "2534660c") }, // texugo: cava com as garras
  mon_cervo: { ...BASE, file: F("mon_cervo", "f2fd0349") }, // cervo: investe com a galhada
  mon_urso_casca: { ...BASE, file: F("mon_urso_casca", "0abeb36a") }, // urso: patada de cima
  mon_rei_gorila: { ...BASE, file: F("mon_rei_gorila", "4c9abf3c") }, // gorila: bate no peito
  mon_suricato: { ...BASE, file: F("mon_suricato", "8a7b1d0d") }, // suricato: sinaliza de pé
  mon_chacal: { ...BASE, file: F("mon_chacal", "1066728c") }, // chacal: lança a pata à frente
  mon_abutre: { ...BASE, file: F("mon_abutre", "dea574c9") }, // abutre: fecha as asas como manto
  // F4 lote 2 (Tripo nº 28–35)
  mon_bisao: { ...BASE, file: F("mon_bisao", "0e3190f8") }, // bisão: escarva e pisoteia
  mon_carneiro: { ...BASE, file: F("mon_carneiro", "69552a53") }, // carneiro: tomba para trás e marra
  mon_pinguim: { ...BASE, file: F("mon_pinguim", "c1c30f41") }, // pinguim: abana e mergulha de barriga
  mon_foca: { ...BASE, file: F("mon_foca", "a1e68d71") }, // foca: acena e dá o tapa
  mon_tubarao: { ...BASE, file: F("mon_tubarao", "71487072") }, // tubarão: frenesi de cortes
  mon_morsa: { ...BASE, file: F("mon_morsa", "ec051d20") }, // morsa: crava as presas no chão
  mon_leviata: { ...BASE, file: F("mon_leviata", "35fc4a32") }, // leviatã: a onda sobe e quebra
  mon_pardal: { ...BASE, file: F("mon_pardal", "374ce1c4") }, // pardal de corda: catraca e solta
  // F4 lote 3 (Tripo nº 36–45)
  mon_corvo: { ...BASE, file: F("mon_corvo", "4067d03f") }, // corvo de corda: arrepia e abre gritando
  mon_gaviao: { ...BASE, file: F("mon_gaviao", "5d0cdc29") }, // gavião: mira e mergulha de garras
  mon_casuar: { ...BASE, file: F("mon_casuar", "d0d2955c") }, // casuar: recua e solta o chute
  mon_condor: { ...BASE, file: F("mon_condor", "d8d2b1fd") }, // condor: plana e bate as asas
  mon_salamandra: { ...BASE, file: F("mon_salamandra", "7caef3dd") }, // salamandra: rodopia as mãos e empurra a chama
  mon_bode: { ...BASE, file: F("mon_bode", "efcb081f") }, // bode: cabeçadas e a marrada funda
  mon_javali: { ...BASE, file: F("mon_javali", "403d4f39") }, // javali: socos e o gancho das presas
  mon_crocodilo: { ...BASE, file: F("mon_crocodilo", "a1b42fe2") }, // crocodilo: mãos de mandíbula fecham
  mon_tatu: { ...BASE, file: F("mon_tatu", "9ad55216") }, // tatu: fecha em bola e abre cavando
  mon_androide: { ...BASE, file: F("mon_androide", "f0fa891c") }, // androide: sobe em passos de robô e dispara
  // 07/12 (F4 lote 4, Tripo nº 46–54) — com ele os 35 monstros têm aparição
  mon_sentinela: { ...BASE, file: F("mon_sentinela", "209aeeb9") }, // sentinela: palmas em barreira, gira e empurra
  mon_camaleao: { ...BASE, file: F("mon_camaleao", "992e6898") }, // camaleão: some atrás das mãos e reaparece abrindo
  mon_mech_leao: { ...BASE, file: F("mon_mech_leao", "aa0b0bea") }, // leão mecânico: recua em trancos e dispara os dois punhos
  mon_colosso: { ...BASE, file: F("mon_colosso", "01761cb6") }, // colosso: punhos sobem dos lados e esmagam no meio
  mon_corvo_escudeiro: { ...BASE, file: F("mon_corvo_escudeiro", "0081bfb6") }, // corvo escudeiro: ergue o escudo e bate
  mon_hiena: { ...BASE, file: F("mon_hiena", "ffce88c8") }, // hiena: gargalha sacudindo e dá o bote
  mon_lobo_guerra: { ...BASE, file: F("mon_lobo_guerra", "895d3556") }, // lobo de guerra: uiva e cruza as garras
  mon_rinoceronte: { ...BASE, file: F("mon_rinoceronte", "ab027821") }, // rinoceronte: abaixa o chifre e investe
  mon_elefante: { ...BASE, file: F("mon_elefante", "1b2e5813") }, // elefante: barrido de braços erguidos e pisada
}
// 08/12: cada um com o seu selo no chão (special/recipes.ts; o pentagrama é do Golem)
// 08/12: os deuses, os Vampiros e as Raposas com o golpe de abertura (special/opener.ts)
export const MAX_SUMMONS: Record<string, MaxSpec> = Object.fromEntries(Object.entries(SUMMONS).map(([id, s]) => [id, { ...s, sigil: SPECIAL_SIGILS[id] ?? s.sigil, opener: OPENERS[id] }]))

const T0 = { sigil: 0.04, sigilEnd: 0.42, rise: 0.18, riseEnd: 0.55, fire: 0.85, shieldOff: 1.3, fade: 1.2, fadeEnd: 1.65, end: 1.9 }
/** Com golpe de abertura: o golpe chega no alvo em 0,42 s e a aparição sobe logo atrás (o contato segue em 0,85). */
const T_OPEN = { ...T0, rise: 0.44, riseEnd: 0.72 }
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const ease = (u: number) => u * u * (3 - 2 * u)

/** Um arquivo por cena (o Poder dos dois lados da luta usa o mesmo). */
const loads = new WeakMap<Scene, Map<string, Promise<AssetContainer>>>()
function summonFile(scene: Scene, url: string) {
  let m = loads.get(scene)
  if (!m) loads.set(scene, (m = new Map()))
  let p = m.get(url)
  if (!p) {
    ensureLoaders()
    p = LoadAssetContainerAsync(url, scene)
    m.set(url, p)
  }
  return p
}

/** Selo desenhado num canvas (branco no preto: o shader usa o canal r como máscara). */
function sigilTex(scene: Scene, name: string, kind: SigilKind, px: number) {
  const dt = new DynamicTexture(name, { width: px, height: px }, scene, true)
  const g = dt.getContext() as CanvasRenderingContext2D
  g.fillStyle = "#000"
  g.fillRect(0, 0, px, px)
  g.strokeStyle = "#fff"
  g.fillStyle = "#fff"
  g.lineCap = "round"
  g.lineJoin = "round"
  drawSigil(g, px, kind)
  dt.update(false)
  return dt
}

export function maxUlt(look: FamilyLook, sig: Signature, spec: MaxSpec) {
  return (ctx: AvContext): SkillFx => {
    const { scene, tier } = ctx
    const k = new Kit(ctx, `av-${sig.id}-max`)
    const T = spec.opener ? T_OPEN : T0
    const opener = spec.opener ? makeOpener(k, spec.opener) : null
    const ramp = spec.ramp ?? rampOf(sig)
    // 08/12: o escudo PRÓPRIO 3× é o poder que nasce antes da aparição (o Golem segue com as placas da família)
    const own = SPECIAL_SHIELDS[sig.id]
    // 08/12: no inimigo o escudo do Máximo fica menor (a câmera de quem joga ficava dentro dele)
    const shieldK = ctx.foe ? Math.min(spec.shieldK, 1.4) : spec.shieldK
    const shield = (own ? specialShield(look, sig, own, shieldK) : familyShield(look, sig, shieldK))(ctx)

    // selo: anel que abre do centro revelando o desenho (modo radial), gira devagar
    const stex = sigilTex(scene, `${k.root.name}-sigil-tex`, spec.sigil, tier === "low" ? 512 : 1024)
    k.texs.push(stex)
    const sigilRamp: Ramp = spec.ramp ? [spec.ramp[0], spec.ramp[1], spec.ramp[1]] : edgeOf(sig)
    const sigil = k.part(quadMesh(scene, `${k.root.name}-sigil`, 1), "radial", sigilRamp, { tex: stex, noise: 0.1, gain: 2, ring: 0.05 }, null)
    sigil.mesh.position.y = 0.06

    // impacto das duas mãos
    const hitL = impactSet(k, look, sig, 3)
    const hitR = impactSet(k, look, sig, 3)

    // aparição: nasce desligada; o arquivo chega quando chegar
    const holder = new TransformNode(`${k.root.name}-summon`, scene)
    holder.setEnabled(false)
    const holo = new EnergyMaterial(scene, `${k.root.name}-holo`, { mode: "shell", ramp, fresnel: 2.4, noise: 0.35, gain: 0.8 })
    // só a face da frente (sem ver o avesso do gigante por dentro)
    holo.mat.needDepthPrePass = true
    holo.mat.backFaceCulling = true
    let group: AnimationGroup | null = null
    let hands: TransformNode[] = []
    let meshes: AbstractMesh[] = []
    let disposed = false
    summonFile(scene, spec.file)
      .then((c) => {
        if (disposed) return
        const e = c.instantiateModelsToScene((n) => `${n}-${sig.id}-max`, false, { doNotInstantiate: true })
        for (const r of e.rootNodes) r.parent = holder
        meshes = e.rootNodes.flatMap((r) => r.getChildMeshes(false)).filter((m) => m.getTotalVertices() > 0)
        for (const m of meshes) {
          m.material = holo.mat
          m.isPickable = false
          // pele: a caixa não acompanha o gesto; o gigante sempre desenha enquanto existe
          m.alwaysSelectAsActiveMesh = true
        }
        hands = e.rootNodes.flatMap((r) => r.getDescendants(false)).filter((n): n is TransformNode => n instanceof TransformNode && /^hand\.[LR]/.test(n.name))
        group = e.animationGroups[0] ?? null
        for (const g of e.animationGroups.slice(1)) g.stop()
        if (group) {
          group.start(false, 1)
          group.pause()
          group.goToFrame(group.from)
        }
        // a variante com ossos é outro programa: compila agora, não no primeiro Poder
        if (meshes[0]) void holo.mat.forceCompilationAsync(meshes[0]).catch(() => undefined)
      })
      .catch(() => {
        // sem aparição: o Poder segue com escudo e selo
      })

    let t = -1
    let ruled = false
    let fired = false
    let H = 2
    const at = new Vector3()
    const fwd = new Vector3(0, 0, 1)
    const R = () => 0.95 * Math.max(0.7, H / 1.9) * shieldK * 1.15

    const hideAll = () => {
      sigil.mesh.setEnabled(false)
      holder.setEnabled(false)
      opener?.hide()
    }
    const fire = () => {
      if (fired) return
      fired = true
      const pts = hands.length === 2 ? hands.map((h) => h.getAbsolutePosition().clone()) : [-1, 1].map((s) => at.add(fwd.scale(H * 1.0)).add(new Vector3(fwd.z * s * H * 0.4, 0, -fwd.x * s * H * 0.4)))
      ;[hitL, hitR].forEach((h, i) => h.fire(new Vector3(pts[i].x, Math.max(0.3, Math.min(pts[i].y, H * 0.3)), pts[i].z)))
      ctx.shake(1)
      ctx.hitStop(0.09)
    }

    return {
      mark(m: AvMark, a: MarkArgs) {
        if (m === "cast") {
          t = 0
          fired = false
          H = ctx.bodyHeight()
          at.set(a.at.x, 0, a.at.z)
          const aim = a.aim ? a.aim.subtract(at) : null
          const f = aim && aim.lengthSquared() > 0.25 ? Math.atan2(aim.x, aim.z) : a.facing
          fwd.set(Math.sin(f), 0, Math.cos(f))
          shield.mark("cast", { ...a, at: at.clone() })
          // o golpe de abertura vai no alvo (sem alvo: à frente, na distância de sempre)
          if (opener) opener.start(at, a.aim && aim && aim.lengthSquared() > 0.25 ? new Vector3(a.aim.x, 0, a.aim.z) : at.add(fwd.scale(Math.max(4, H * 2.6))), H)
          const r = R()
          sigil.mesh.position.set(at.x, 0.06, at.z)
          sigil.mesh.scaling.setAll((2 * r) / 0.86)
          sigil.mesh.rotation.y = f
          sigil.mesh.setEnabled(true)
          const s = spec.size * H
          holder.position.set(at.x - fwd.x * spec.back * H, -s, at.z - fwd.z * spec.back * H)
          holder.rotation.y = f
          holder.scaling.setAll(s)
          holder.setEnabled(!!group)
        } else if (m === "impact") {
          if (t < 0) return
          if (t < T.fire) t = T.fire
          fire()
        } else if (m === "end") {
          if (t >= 0 && !fired) fire()
        }
      },
      track(_id: number, p: Vector3) {
        // quem lança não anda no Poder; se a regra empurrar, o selo fica onde nasceu
        void p
      },
      clock(rt: number) {
        if (t < 0) return
        t = rt
        ruled = true
      },
      step(dt: number) {
        let alive = shield.step(dt)
        alive = hitL.step(dt, Math.max(0, t)) || alive
        alive = hitR.step(dt, Math.max(0, t)) || alive
        if (t < 0) return alive
        if (!ruled) t += dt
        ruled = false
        if (opener) alive = opener.update(t, dt) || alive
        if (!fired && t >= T.fire) fire()
        if (t >= T.shieldOff) shield.mark("end", { at, facing: 0 })
        ctx.dim?.(t < 0.3 ? 1 - 0.25 * ease(t / 0.3) : t < T.fadeEnd ? 0.75 : 0.75 + 0.25 * ease(clamp01((t - T.fadeEnd) / 0.25)))

        // selo: abre do centro, pulsa no contato, apaga no fim
        const su = clamp01((t - T.sigil) / (T.sigilEnd - T.sigil))
        const pulse = fired ? Math.max(0, 1 - (t - T.fire) / 0.25) : 0
        const sgone = clamp01((t - T.fade) / (T.fadeEnd + 0.15 - T.fade))
        sigil.mesh.rotation.y += dt * 0.25
        sigil.m.gain(2 + pulse * 1.5)
        sigil.m.set(t, 0.05 + ease(su) * 0.95, 1 - sgone, sgone * 0.9)

        // aparição: sobe do selo, faz o gesto pelo relógio, some por buracos
        if (group && holder.isEnabled()) {
          const s = spec.size * H
          const rise = ease(clamp01((t - T.rise) / (T.riseEnd - T.rise)))
          holder.position.y = -s * 0.85 * (1 - rise)
          const fr = group.from + (group.to - group.from) * clamp01(t / spec.clip)
          group.goToFrame(fr)
          const gone = clamp01((t - T.fade) / (T.fadeEnd - T.fade))
          holo.gain(0.8 + pulse * 0.7)
          holo.set(t, rise, 0.25 + 0.75 * rise, Math.max(1 - rise, gone))
        }
        if (t >= T.end) {
          hideAll()
          t = -1
          return alive
        }
        return true
      },
      stop() {
        hideAll()
        shield.stop()
        k.stop()
        t = -1
      },
      dispose() {
        disposed = true
        hideAll()
        shield.dispose()
        holo.dispose()
        holder.dispose()
        k.dispose()
      },
    }
  }
}

/**
 * Câmera do Máximo (AbilityDirector: dist para corpo de 1,8 m, escala pela altura). GRUA: o escudo 3× fecha
 * um anel de placas mais alto que quem lança (prova na luta 07/12: câmera baixa só via parede), então ela
 * fica ACIMA das placas olhando para dentro — vê o pentagrama se desenhar, a aparição subir atrás e as mãos
 * baterem no chão — e só no fim desce de volta para as costas.
 */
/**
 * 08/12: câmera do Máximo com golpe de abertura — começa de lado (3/4) para ver o golpe correr até o alvo,
 * e só depois do acerto gira para a grua de sempre, a tempo da aparição.
 */
export const MAX_CAMERA_OPEN: CamKey[] = [
  { t: 0, yaw: 35, dist: 3.6, high: 1.6, look: 0.4, lead: 2.5, fov: 1.05 },
  { t: 0.3, yaw: 60, dist: 4.6, high: 1.8, look: 0.4, lead: 3.5, fov: 1.1 },
  { t: 0.46, yaw: 70, dist: 4.8, high: 2, look: 0.5, lead: 3.5, fov: 1.1 },
  { t: 0.66, yaw: 160, dist: 4.4, high: 3, look: 1, lead: 0, fov: 1.1 },
  { t: 0.8, yaw: 165, dist: 4.6, high: 2.4, look: 1.4, lead: -0.5, fov: 1.12 },
  { t: 0.88, yaw: 150, dist: 4.4, high: 2.8, look: 0.3, lead: 2.5, fov: 1.12 },
  { t: 1.4, yaw: 140, dist: 4.4, high: 2.6, look: 0.4, lead: 2, fov: 1.08 },
  { t: 1.85, yaw: 0, dist: 3.6, high: 0.9, look: 0.5, lead: 2, fov: 0.92 },
]

export const MAX_CAMERA: CamKey[] = [
  { t: 0, yaw: 20, dist: 3.2, high: 2.2, look: 0.3, lead: 1.5, fov: 1.05 },
  { t: 0.45, yaw: 160, dist: 4.2, high: 3, look: 0.9, lead: 0, fov: 1.1 },
  { t: 0.75, yaw: 165, dist: 4.6, high: 2.4, look: 1.4, lead: -0.5, fov: 1.12 },
  { t: 0.86, yaw: 150, dist: 4.4, high: 2.8, look: 0.3, lead: 2.5, fov: 1.12 },
  { t: 1.4, yaw: 140, dist: 4.4, high: 2.6, look: 0.4, lead: 2, fov: 1.08 },
  { t: 1.85, yaw: 0, dist: 3.6, high: 0.9, look: 0.5, lead: 2, fov: 0.92 },
]
