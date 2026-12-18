// features/meu-mundo/laminas/engine/laminas-game.ts — ARENA DAS LÂMINAS (mm3d-48a): a cena.
//
// O jogador com a espada (presa ao osso da mão direita) contra a máquina. A
// regra é sim/fight.ts, em passo fixo de 1/60 s com relógio próprio (a sobra
// do quadro acumula — regra da Gincana mm3d-47c). Aqui:
//  - animações PROVISÓRIAS do boxe (AvatarRig.boxe): gancho = corte, direto =
//    corte de volta, o terceiro golpe = o forte; esquiva, pancada, queda e
//    vitória também. Trocam pelos FBX de espada do Mixamo quando chegarem;
//  - monstros provisórios (monster-view.ts) e o AVISO de cada golpe: o
//    pedaço de chão que vai ser atingido acende vermelho e enche até o golpe;
//  - câmera atrás do jogador, travada no inimigo mais perto; o joystick e o
//    WASD são relativos a ela;
//  - dano saltando (DOM sobre o canvas), faíscas, tranco de câmera, plateia.

import { adultBody } from "../../characters/rules"
import { Engine } from "@babylonjs/core/Engines/engine"
import { Scene } from "@babylonjs/core/scene"
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight"
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight"
import { SpotLight } from "@babylonjs/core/Lights/spotLight"
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera"
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture"
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color"
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector"
import { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import type { Mesh } from "@babylonjs/core/Meshes/mesh"
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder"
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder"
import { CreateDisc } from "@babylonjs/core/Meshes/Builders/discBuilder"
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder"
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder"
import "@babylonjs/core/Particles/particleSystemComponent"
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem"
import { liveGamesBump } from "../../engine/game"
import { ResolutionGovernor, frameCapMs, resolveQuality } from "../../engine/quality"
import { AvatarLibrary, type BoxeBase, type BoxeClip } from "../../engine/avatars"
import { Character } from "../../engine/player"
import { BoxeAudio } from "./audio"
import { StrikeAudio } from "./strike-audio"
import type { BodyId } from "../../types"
import { BOSS_ROAR, ARENA_R, COMBO, DT, Fight, MOBS, heroLevelScale, MOB_SHIELD, POWER, RANKS, SKILLS, mobAttack, type Cooldowns, type Rank, type SkillId, type Stats, type FightEvent, type FightSetup, type Input, type MobKind, type BossId, type Mob, type MobState } from "../sim/fight"
import { createSkillFx, SKILL_COLORS, type SkillPalette } from "./skill-fx"
import type { DuelChannel } from "./duel-link"
import { buildArena } from "./arena-view"
import { buildStreet } from "./street-view"
import { buildDomainStage, type DomainStageSpec } from "./domain-stage"
import { pushFrame, quantizeInput, replayFight, type FightFrames } from "../sim/replay"
import { buildRing } from "./ring-view"
import { BoxingGloves } from "./gloves"
import { isMonsterBody, monsterArms } from "../../monster-bodies"
import { MonsterModel, AXE_URL, AXE_EDGE, handEdge } from "./monster-view"
import { FloatStones } from "./float-stones"
import { Ray } from "./ray"
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader"
import { configureCodecs } from "../../engine/codecs"
import { ARCHER_BODIES, clanOfBody, CLAN_WEAPON, GUN_BODIES, SWORD_BODIES, type Clan } from "../../classes"
import { WeaponGrip, GRIP_BONES, BOW_GRIP_BONES } from "../../engine/weapon-grip"
import { godBow, godGun, godHeavy, shopBow, shopGun, shopHeavy, shopShield } from "../../engine/shop-swords"
import { shineWeapon } from "../../engine/weapon-shine"
import { LightArrows } from "./light-arrows"
import { ShieldGrip, SHIELD_BONES } from "../../engine/shield-grip"
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial"
import { awakenWeapon, decorateWeapon, weaponAppearanceProfile, type WeaponAppearance } from "../../engine/weapon-appearance"
import { BULKY_GUARD, PoseFix } from "../../engine/arm-ik"
import { createVfx, FIRE, VFX_COLORS, type Trail, type VfxColor } from "../../engine/vfx"
import { Spirits } from "../../engine/spirits"
import { tallness } from "../../engine/portrait"
import { probeNote } from "../../crash-probe"
import { FxStage } from "../../engine/fx/fx-core"
import { AbilityDirector } from "../abilities/director"
import { signatureFx, FX_TUNE, type SignatureClip } from "../abilities/signature-fx"
import { bloodHits } from "../abilities/blood-hit"
import { familyWave } from "../abilities/family-wave"
import { strikeStyle } from "../abilities/families"
import { CLIMAX_MS, climaxStreaks, lightCross, screenArc } from "../abilities/cinema-fx"
import { createClimaxPass } from "./climax-pass"
import { glitchFrame, grayVeil, introScript, OUTRO_LEAD_S, OUTRO_LOSE_S, OUTRO_WIN_S, outroScript, victorySign, whipStreaks } from "./fight-frame"
import { abilityKit } from "../abilities/registry"
import { CombatAv } from "../combat-av/combat-av"
import { avKitOf } from "../combat-av/registry"
import { growthOfLife, setAvGrowth } from "../combat-av/growth"
import type { AvKit, AvSlot as FoeAvSlot } from "../combat-av/combat-av"
import { isFlyer } from "../../engine/anim-machine"
import { HEAVY_HEAD_HALF, HEAVY_TIP, haftShift, heavyRestAim, weaponScale } from "../../engine/weapon-size"
import { archOf, castHandsOf } from "../combat-av/archetypes"
import { FAM_FALL_DUR, familyMoves, FLY_FAM, KI_BALLS, type FamSeg } from "../combat-av/family/common"
import type { AvSlot } from "../combat-av/combat-av"
import { signatureOf } from "../abilities/signatures"
import { fightSamples } from "./fight-samples"
import { MUSIC, fightMusic, piece as pieceSound, playSting, preloadSamples, sceneSound, type PieceSound } from "../../engine/audio"
import { createHitCounter } from "./hit-counter"
import { flatFrame, groundArcs, HEAVY_WARN, impactFrame, stateWord } from "./impact-fx"
import { flashMeshes, palOf, strikeLayers, type Pal } from "./strike-layers"
import { showBurst } from "./show/burst"
import { ShowDim } from "./show/dim"
import { impactFeel } from "./show/feel"
import { fightGlow } from "./show/glow"
import { showNumber, type NumberKind } from "./show/numbers"
import { showOn } from "./show/roster"
import { DIM_POWER, GLOW_ULT, SHOW_FRAME, feelOf, glowOf, layerOn, numberOf, showTier, smokeOf, type ShowTier } from "./show/tier"
import { powerOf, type PowerClass, type PowerGear, type PowerInput } from "../../power/power"
import { markSceneStart } from "../../engine/scene-meter"
import { elementFx, type ElementPiece } from "../abilities/element-fx"
import { anton } from "../../ui/hud/fight-plate"
import { releaseEngine, tuneEngine } from "../../engine/gpu-life"

/** Os sons de cada peça de elemento (element-fx.ts chama `hooks.sound` no instante de cada um). */
const PIECE_SOUNDS: Record<ElementPiece, PieceSound[]> = {
  quake: ["rachadura"], icicles: ["gelo-cresce", "gelo-estilhaca"], roots: ["raizes"], thunder: ["trovao"],
  geyser: ["vapor", "engrenagem"], eruption: ["erupcao"], prism: ["laser"], warwave: ["guerra"],
}

export interface LaminasHud {
  hp: number
  hpMax: number
  stam: number
  /** Barra do poder 0–100 (cheia = pode soltar). */
  power: number
  mobs: { id: number; kind: MobKind; hp: number; hpMax: number }[]
  over: null | { win: boolean }
  /** Algum golpe vindo agora (a tela pisca a dica de esquiva). */
  danger: boolean
  /** Apresentação 08: o golpe que vem é pesado (aviso na cor exclusiva). */
  dangerHeavy: boolean
  /** O que quem joga está soltando agora (o botão acende). */
  casting: SkillId | "ult" | null
  /** Caído ou fora de ação: os botões apagam. */
  locked: boolean
  /** Recarga restante de cada habilidade (s) e o escudo ainda aceso (s). */
  cd: Cooldowns
  shield: number
  /** Apresentação 07: o close do Poder Máximo está no ar (a HUD inteira some e volta com o controle). */
  cinema: boolean
  /** Apresentação 11: a regra está andando (falso na tela de versus e no plano de abertura). */
  live: boolean
}

/** Apresentação 11: o resumo da luta para a tela do resultado (só leitura da regra). */
export interface FightSummary {
  /** Tempo da regra até o fim (s). */
  time: number
  /** Maior sequência de acertos sem levar golpe. */
  combo: number
  /** Vida no fim (0–1). */
  hp: number
}

export interface LaminasGameOptions {
  canvas: HTMLCanvasElement
  /** A luta nasce parada até `begin()` (tela de versus). */
  hold?: boolean
  /** Textos que saltam na luta (já traduzidos). */
  labels?: {
    evade: string
    miss: string
    ult?: string
    /** mm3d-72: "PSICOPATA", o aviso do covarde e os nomes dos poderes do monstro (pelo corpo dele). */
    psycho?: string
    fleeWarn?: string
    /** Apresentação 07: legenda do contador da esquerda (golpes seguidos / dano do poder). */
    hits?: string
    damage?: string
    /** Apresentação 08: palavras de estado (monstro atordoado, monstro de escudo, eu de escudo). */
    stun?: string
    armored?: string
    guard?: string
    /** Lore v2 D4/D5: os nomes das fases 2 e 3 de cada deus chefão. */
    phases?: Partial<Record<BossId, [string, string]>>
    foeSkills?:Partial<Record<"slash" | "dash" | "shield" | "ult", string>>
  }
  body: BodyId
  look?: string
  /** Desafio do Hall (Alex, 2026-11-08): o adversário aparece com o personagem de quem foi desafiado (a regra segue a do Campeão). */
  foe?: { body: BodyId; look?: string; rig?: boolean }
  /** 18/12: idade do show de quem joga (0–1, combat-av/growth.ts); sem = o corpo decide até o /life chegar. */
  growth?: number
  setup: FightSetup
  /** O lugar: o coliseu (prédio das Lâminas e portal) ou o ringue (prédio do Boxe, mm3d-56). */
  /** mm3d-60l: "bairro"/"centro" = o cenário da rua (luta do monstro que pegou o jogador). */
  /** Lore v2 D1: "dominio" = o palco de um Domínio (kit do tema + entrada/fundo/palácio em `domain`). */
  stage?: "arena" | "ring" | "bairro" | "centro" | "dominio"
  domain?: DomainStageSpec
  onReady?: () => void
  onHud?: (h: LaminasHud) => void
  onEnd?: (win: boolean) => void
  /** Apresentação 11: a saída da luta acabou — a tela do resultado entra agora. */
  onCurtain?: (win: boolean) => void
  /** Apresentação 11: o letreiro que passa na saída da vitória. */
  victoryText?: string
  onError?: (reason: "context-lost") => void
  /**
   * mm3d-59: luta com ticket do servidor — a semente, os atributos e o kit vêm
   * no `setup` e não mudam mais (o servidor re-simula a gravação).
   * "mage" | "blade" decide o kit pela CLASSE; sem = o corpo decide (treino antigo).
   */
  kit?: "mage" | "blade" | "hammer" | "bow" | "gun"
  /** Equipamento/cosmético confirmado pelo servidor; ausente mantém a arma antiga. */
  appearance?: WeaponAppearance | null
  /**
   * Coliseu (2026-11-24): luta contra OUTRA PESSOA. O "monstro" da regra vira o boneco dela (segue o
   * estado que a sala repassa, sem cabeça própria); as pancadas vão para a sala, que guarda a vida
   * dos dois e decide o fim. Sem ticket nem prêmio.
   */
  duel?: DuelChannel
}

/** Os status dos dois lados, como a regra vai usar. `count` = quantos inimigos. */
export interface FightSheet {
  me: { hp: number; atk: number; def: number; acc: number; spd: number }
  foe: { hp: number; atk: number; def: number; acc: number; spd: number }
  count: number
}

export interface LaminasGameHandle {
  /** Solta a luta que nasceu parada. */
  begin: () => void
  /** Apresentação 11: pula o plano de abertura (um toque). */
  skipIntro: () => void
  summary: () => FightSummary
  sheet: () => FightSheet
  setMuted: (m: boolean) => void
  /** Atributos da vida (chegam do servidor depois de a luta abrir). */
  setStats: (s: Partial<Stats>) => void
  /** 18/12: a idade do show (0 = nasceu, 1 = adulto), do /life; as peças dos poderes acendem por ela. */
  setGrowth: (g: number) => void
  /** Joystick da tela: x = direita, y = para longe da câmera (−1…1). */
  setJoystick: (x: number, y: number) => void
  attack: () => void
  dodge: () => void
  /** Solta o poder (barra cheia). */
  power: () => void
  /** Habilidades (2026-11-03): Corte Mágico, Investida, Escudo. */
  skill: (id: SkillId) => void
  /** Show na luta (16/12): pular; no ar, atacar = mergulho. */
  jump: () => void
  /** Avisa quando uma habilidade foi recusada (recarga) — a tela treme o botão. */
  onDenied: (fn: ((id: SkillId | "ult" | "jump") => void) | null) => void
  /** mm3d-72: Desistir (a luta acaba em derrota; vai na gravação). */
  quit: () => void
  /** mm3d-59: a entrada gravada (1 bloco por trecho igual) para o servidor conferir. */
  frames: () => FightFrames
  dispose: () => void
}

/** mm3d-72: cor e altura (m) de cada monstro para os poderes dele. */
const foeColor = (k: MobKind) => (k === "stone" || k === "ciborgue" ? VFX_COLORS.golem : k === "cavaleiro" ? VFX_COLORS.lamina : VFX_COLORS.brutamontes)
const FOE_H: Record<MobKind, number> = { cavaleiro: 2, ciborgue: 2.7, garras: 2, brute: 4, wolf: 2.5, stone: 4 }
// 08/12 (Alex: "os monstros têm que usar tudo que vc criou"): o lado INIMIGO também desenha pelo Combat AV.
// Quem o monstro é: o corpo do adversário (monstro v3, personagem) ou, na rua, o personagem do tipo. Lobo não tem
// ficha (o raio roxo pela boca segue no caminho de sempre); o ringue do Boxe fica fora.
const MOB_AV_BODY: Partial<Record<MobKind, string>> = { cavaleiro: "cavaleiro", ciborgue: "ciborgue", garras: "garras", brute: "brutamontes", stone: "golem" }
/** A ficha do inimigo só com o EFEITO: som e gesto do monstro já saem pelo caminho dele (sem dobrar). */
function foeFxKit(k: AvKit): AvKit {
  const skills: AvKit["skills"] = {}
  for (const [slot, sk] of Object.entries(k.skills) as [FoeAvSlot, NonNullable<AvKit["skills"][FoeAvSlot]>][]) {
    // o escudo do monstro é o da regra (mobShield); a ficha dele não tem dono de câmera
    skills[slot] = { slot: sk.slot, sfx: {}, fx: sk.fx }
  }
  return { id: `foe:${k.id}`, bodies: k.bodies, profile: k.profile, skills, sounds: [], textures: k.textures }
}

/** Trecho do clipe do boxe para cada golpe do combo (0–1 do clipe; medidos em build_boxe_mocap). */
const SWING_CLIPS: { clip: BoxeClip; from: number; to: number }[] = [
  { clip: "BBox3", from: 9 / 66, to: 35 / 66 },
  { clip: "BBox1", from: 7 / 64, to: 35 / 64 },
  { clip: "BBox4", from: 9 / 66, to: 37 / 66 },
]
/**
 * Luta das CLASSES (mm3d-58): quem tem corpo de classe luta com os clipes e a
 * arma dela. Trechos medidos no harness das classes (peak.js: o contato é a
 * mão mais rápida) e cortados para o corte cair a ~47% do trecho, como o
 * `hitAt` da regra (0,29/0,62, 0,31/0,66, 0,42/0,86).
 */
type Seg = { clip: BoxeClip; from: number; to: number }
/**
 * 2026-11-02 (pedido do Alex: "golpes das pastas de cada um"): cada passo do
 * combo e o golpe S SORTEIAM entre vários clipes da pasta da classe (só o
 * desenho — a regra de tempo/dano é a mesma). Contato medido pelo peak.js
 * (harness das classes) e o trecho cortado para cair a ~47% (golpes 1–2,
 * janela 0,36) ou ~49% (finalizador, janela 0,44).
 */
const CLAN_MOVES: Record<Clan, { guard: BoxeBase; win: BoxeBase; swings: Seg[][]; special: Seg[]; dodge: Seg; hit: Seg; hitHeavy: Seg; fall: BoxeClip[] }> = {
  vampiro: {
    guard: "VIdle",
    win: "VPower",
    swings: [
      [
        { clip: "VSlash3", from: 0.22, to: 0.58 },
        { clip: "VSlash5", from: 0.32, to: 0.68 }, // contato 0,49
        { clip: "VSlash4", from: 0.02, to: 0.38 }, // giro: 1º corte a 0,19
      ],
      [
        { clip: "VSlash1", from: 0.25, to: 0.61 },
        { clip: "VSlash2", from: 0.36, to: 0.72 }, // 2º corte a 0,53
        { clip: "VAtk1", from: 0.3, to: 0.66 }, // 0,47
      ],
      [
        { clip: "VAtk2", from: 0.28, to: 0.72 },
        { clip: "VCombo", from: 0.45, to: 0.89 }, // último corte do combo a 0,66
      ],
    ],
    // golpe S: o corte grande de espada (contato a 0,44) ou o combo de espada (cortes a 0,21/0,43/0,66)
    special: [
      { clip: "VGSlash", from: 0.18, to: 0.72 },
      { clip: "VCombo", from: 0.15, to: 0.71 },
    ],
    dodge: { clip: "VStrafe", from: 0, to: 0.6 },
    hit: { clip: "VHit", from: 0, to: 0.7 },
    hitHeavy: { clip: "VHit", from: 0, to: 1 },
    fall: ["VDie", "VDie2"],
  },
  raposa: {
    // parado = de pé com o cajado em pé, pedra para cima (PoseFix + WeaponGrip.upright)
    guard: "RIdle",
    win: "RCast",
    swings: [
      [
        { clip: "RAtk1", from: 0.25, to: 0.58 },
        { clip: "RShot", from: 0.06, to: 0.42 }, // disparo de uma mão, 0,23
      ],
      [
        { clip: "RAtk2", from: 0.33, to: 0.67 },
        { clip: "RAtk3", from: 0.12, to: 0.42 },
      ],
      [
        { clip: "RArea1", from: 0.2, to: 0.64 }, // 0,41
        { clip: "RArea2", from: 0.33, to: 0.77 }, // 0,54
        { clip: "RAtk3", from: 0.05, to: 0.49 },
      ],
    ],
    // golpe S: o feitiço grande (Magic Attack 05, primeira explosão a 0,16) ou a área 02
    special: [
      { clip: "RAtk4", from: 0, to: 0.36 },
      { clip: "RArea2", from: 0.27, to: 0.83 },
    ],
    dodge: { clip: "RStrafe", from: 0, to: 0.6 },
    hit: { clip: "RHitS", from: 0, to: 0.8 },
    hitHeavy: { clip: "RHitL", from: 0, to: 0.9 },
    fall: ["RDie"],
  },
}
/**
 * 2026-11-02 (Alex: "escolhi o brutamontes … está com uma faquinha"): quem
 * veste o BRUTAMONTES luta com o machado de 3 m e os golpes de machado (mesma
 * tabela das classes; contato pelo peak.js — varrida 0,41, giro 0,36, revés
 * 0,31, pancada 0,36, salto 0,47, combo 0,63). O pacote não tem passo de lado:
 * a esquiva é a defesa com o machado. Roxo nos efeitos.
 */
const BRUTE_MOVES: (typeof CLAN_MOVES)[Clan] = {
  guard: "XIdle",
  win: "XThump",
  swings: [
    [{ clip: "XSweep", from: 0.24, to: 0.6 }],
    [
      { clip: "X360", from: 0.19, to: 0.55 },
      { clip: "XBack", from: 0.14, to: 0.5 },
    ],
    [{ clip: "XSmash", from: 0.15, to: 0.59 }],
  ],
  special: [
    { clip: "XJump", from: 0.19, to: 0.75 },
    { clip: "XCombo1", from: 0.35, to: 0.91 },
  ],
  dodge: { clip: "XBlock", from: 0, to: 0.6 },
  hit: { clip: "XHitG", from: 0, to: 0.7 },
  hitHeavy: { clip: "XHitL", from: 0, to: 0.9 },
  fall: ["BFall"],
}
/**
 * As arqueiras (mm3d-69): o pacote de arco longo do Alex. O golpe puxa a flecha
 * (ArDraw) e o disparo da regra troca para o recuo (ArShot); o S segura a corda
 * além do normal (ArOver). A esquiva é o mergulho.
 */
const ARCHER_MOVES: (typeof CLAN_MOVES)[Clan] = {
  guard: "ArIdle",
  win: "ArIdle",
  swings: [[{ clip: "ArDraw", from: 0.15, to: 0.95 }], [{ clip: "ArDraw", from: 0.15, to: 0.95 }], [{ clip: "ArDraw", from: 0.05, to: 0.95 }]],
  special: [{ clip: "ArOver", from: 0, to: 0.3 }],
  // regra do Alex (2026-11-07): sem cambalhota; esquiva como a raposa
  dodge: { clip: "RStrafe", from: 0, to: 0.6 },
  hit: { clip: "ArHitS", from: 0, to: 0.7 },
  hitHeavy: { clip: "ArHitL", from: 0, to: 0.9 },
  fall: ["ArDie"],
}
/**
 * Ciborgue e Noctis (mm3d-70): pacote de fuzil do Alex. O pacote não tem golpe levado
 * nem morte: esses vêm da maga. A vitória é a recarga.
 */
const GUN_MOVES: (typeof CLAN_MOVES)[Clan] = {
  guard: "FgPlay4",
  win: "FgRel",
  swings: [[{ clip: "FgFire1", from: 0, to: 0.45 }], [{ clip: "FgFire", from: 0, to: 0.4 }], [{ clip: "FgFire1", from: 0, to: 0.6 }]],
  special: [{ clip: "FgFire", from: 0, to: 1 }],
  dodge: { clip: "FgStrafe", from: 0, to: 0.6 },
  hit: { clip: "RHitS", from: 0, to: 0.7 },
  hitHeavy: { clip: "RHitL", from: 0, to: 0.9 },
  fall: ["RDie"],
}
/**
 * A Dama das Garras (2026-11-06, build_garras_anim.py): garras abertas, nunca guarda fechada.
 * Corte a ~47% do trecho, como os outros.
 */
const GARRAS_MOVES: (typeof CLAN_MOVES)[Clan] = {
  guard: "GaIdle",
  win: "GaRoar",
  swings: [
    [{ clip: "GaSlashR", from: 0.2, to: 0.7 }],
    [
      { clip: "GaSlashL", from: 0.2, to: 0.7 },
      { clip: "GaUpper", from: 0.2, to: 0.7 },
    ],
    [
      { clip: "GaCross", from: 0.2, to: 0.7 },
      { clip: "GaStab", from: 0.2, to: 0.66 },
    ],
  ],
  special: [
    { clip: "GaLeap", from: 0.15, to: 0.75 },
    { clip: "GaSpin", from: 0.15, to: 0.65 },
  ],
  dodge: { clip: "GaDodge", from: 0, to: 0.8 },
  hit: { clip: "GaHit", from: 0, to: 1 },
  hitHeavy: { clip: "GaHit", from: 0, to: 1 },
  fall: ["BFall"],
}
/** O Golem de Pedra sem martelo da loja (2026-11-06): socos de boxe e as pedras. */
const GOLEM_MOVES: (typeof CLAN_MOVES)[Clan] = {
  guard: "XIdle",
  win: "XThump",
  swings: [
    [{ clip: "BJab", from: 0.1, to: 0.8 }],
    [
      { clip: "BBox3", from: 9 / 66, to: 35 / 66 },
      { clip: "BBox1", from: 7 / 64, to: 35 / 64 },
    ],
    [{ clip: "BBox4", from: 9 / 66, to: 37 / 66 }],
  ],
  special: [{ clip: "XJump", from: 0.19, to: 0.75 }],
  dodge: { clip: "XBlock", from: 0, to: 0.6 },
  hit: { clip: "XHitG", from: 0, to: 0.7 },
  hitHeavy: { clip: "XHitL", from: 0, to: 0.9 },
  fall: ["BFall"],
}
/** Sorteia um da lista sem repetir o último que saiu (só visual). */
const lastPick = new Map<readonly unknown[], number>()
function pick<T>(list: readonly T[]): T {
  if (list.length < 2) return list[0]
  const prev = lastPick.get(list) ?? -1
  let i = Math.floor(Math.random() * (list.length - 1))
  if (i >= prev && prev >= 0) i++
  lastPick.set(list, i)
  return list[i]
}
/** Dano saltando por ranque (C, B, A, S): cor e tamanho. */
// 2026-11-03 (combate premium): normal branco, crítico (A/S) dourado,
// habilidade violeta, poder máximo laranja-dourado e maior, bloqueado azul-claro.
const RANK_COLOR = ["#FFFFFF", "#FFF3D6", "#FFD23F", "#FFE45C"]
// apresentação 07: escada única (11·13·16·24·40·72) — dano 16–24 px pelo ranque; S, o raro, 40
const RANK_SIZE = [16, 24, 24, 40]
const SKILL_NUM = "#C77DFF"
const ULT_NUM = "#FFA51F"
const BLOCK_NUM = "#9EDCFF"
// 2026-11-07 (pedido do Alex): todas as lutas com a câmera mais afastada
const CAM_DIST = 9.2
const CAM_H = 4.4
const FOV = 0.9
/** Até onde a câmera vai (raio a partir do centro): dentro do muro da arena. */
const CAM_R = ARENA_R + 0.4
const HAND = "mixamorig:RightHand"
/** Giro da espada em relação ao osso da mão (a lâmina sai do lado do polegar). */
const GRIP = Quaternion.RotationYawPitchRoll(0, 0, Math.PI / 2)
const GRIP_OFFSET = new Vector3(0.0, 0.085, 0.03)

/** Os nomes das fases 2 e 3 de cada deus chefão, quando a tela não manda os traduzidos (laminas-view manda). */
const BOSS_PHASE_PT: Record<BossId, [string, string]> = {
  noctis: ["LUA MINGUANTE", "LUA NOVA"],
  zephyra: ["VENTO QUE DERRUBA", "RASTRO DE RAIO"],
  maru: ["MARÉ ALTA", "GELO PARTIDO"],
  aeryn: ["CHUVA DE BRONZE", "VOO DA ÁGUIA"],
  kragor: ["MARTELO DE BASALTO", "CHIFRES DE LAVA"],
  iris: ["PRISMA", "MIL CORES"],
  varkos: ["ESTANDARTE EM CHAMAS", "RUGIDO DA GUERRA"],
}

export function createLaminasGame(opts: LaminasGameOptions): LaminasGameHandle {
  // 25/11: o corpo jovem (`<espécie>_jovem`) desenha o modelo jovem, mas luta com o kit, a arma e os golpes do adulto
  const kitBody = adultBody(opts.body) as BodyId
  const { canvas } = opts
  // a memória de vídeo volta na hora pelo releaseEngine (gpu-life.ts); sem isso a luta seguinte abria com a
  // anterior ainda presa e a aba do celular caía. Ele perde o contexto só com o canvas fora da página
  // ("lutar de novo" e o StrictMode do dev recriam no mesmo canvas: lá ele só encolhe a tela de desenho)
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: false, powerPreference: "high-performance", loseContextOnDispose: false }, false)
  tuneEngine(engine, { ownCap: true })
  // `__mmScene()` (chamadas, triângulos, quadros) também na luta: o Show na luta mede antes/durante/depois
  markSceneStart(engine)
  const unlive = liveGamesBump()
  let disposed = false
  const quality = resolveQuality()
  const low = quality.tier === "low"
  const touch = window.matchMedia?.("(pointer: coarse)").matches ?? false
  const capMs = frameCapMs()
  const profile = touch ? { ...quality, maxRatio: Math.max(quality.maxRatio, low ? 1.5 : 2), minRatio: Math.max(quality.minRatio, 1) } : quality
  const governor = new ResolutionGovernor(engine, profile, Math.min(window.devicePixelRatio || 1, touch ? 2 : 1.5))

  const ring = opts.stage === "ring"
  const street = opts.stage === "bairro" || opts.stage === "centro" ? opts.stage : null
  const dominio = opts.stage === "dominio" ? (opts.domain ?? { kit: "floresta", spot: "entrada" }) : null
  const scene = new Scene(engine)
  if (ring) {
    // mm3d-56: o ginásio do ringue à luz de lampião (fundo escuro, a lona acesa).
    scene.clearColor = new Color4(0.05, 0.035, 0.03, 1)
    scene.ambientColor = new Color3(0.3, 0.3, 0.35)
    scene.fogColor = new Color3(0.05, 0.035, 0.03)
    scene.fogStart = 30
    scene.fogEnd = 70
  } else {
    // mm3d-55: fim de tarde de fábrica (âmbar com fumaça).
    scene.clearColor = new Color4(0.86, 0.64, 0.44, 1)
    scene.ambientColor = new Color3(0.35, 0.3, 0.28)
    scene.fogColor = new Color3(0.86, 0.64, 0.44)
    scene.fogStart = 34
    scene.fogEnd = 100
  }
  scene.fogMode = Scene.FOGMODE_LINEAR
  scene.skipPointerMovePicking = true
  scene.skipPointerDownPicking = true
  scene.skipPointerUpPicking = true
  // na rua as luzes levam os nomes da atmosfera do bairro (applyLights acha pelo nome)
  const hemi = new HemisphericLight(street || dominio ? "mm-hemi" : "laminas-hemi", new Vector3(0, 1, 0), scene)
  hemi.intensity = 0.7
  hemi.diffuse = new Color3(1, 0.95, 0.88)
  hemi.groundColor = new Color3(0.35, 0.26, 0.2)
  const sun = new DirectionalLight(street || dominio ? "mm-sun" : "laminas-sun", new Vector3(-0.5, -1, 0.35), scene)
  sun.intensity = 0.75
  sun.diffuse = new Color3(1, 0.88, 0.7)
  if (ring) {
    // Sob a treliça: menos luz geral, o facho de cima faz o ringue brilhar.
    hemi.intensity = touch ? 0.72 : 0.62
    hemi.diffuse = new Color3(1, 0.88, 0.74)
    hemi.groundColor = new Color3(0.16, 0.11, 0.08)
    sun.intensity = 0.35
    const spot = new SpotLight("laminas-ring-spot", new Vector3(0, 13, 0), new Vector3(0, -1, 0), Math.PI / 1.45, 1.2, scene)
    spot.intensity = 1.15
    spot.diffuse = new Color3(1, 0.9, 0.74)
  }

  const arena = ring ? buildRing(scene, low) : street ? buildStreet(scene, low, street) : dominio ? buildDomainStage(scene, low, dominio) : buildArena(scene, low)
  const audio = new BoxeAudio()
  audio.resume()
  // som por família de golpe e por poder (lv2-B3), no canal de efeitos da luta
  const sfx = new StrikeAudio(audio.fxBus())

  // ── a luta ───────────────────────────────────────────────────────────────
  // a raposa luta como MAGA (bolas de fogo); o resto corta (mm3d-58)
  // mm3d-59: com ticket o kit é da CLASSE (vem do servidor); o personagem dá a aparência.
  // mm3d-69: a arqueira usa a regra do tiro da maga; o desenho é outro (ARCHER_MOVES, arco, flecha de luz)
  const bow = !ring && (opts.kit ? opts.kit === "bow" : ARCHER_BODIES.includes(kitBody))
  // mm3d-70: quem usa arma de fogo também (GUN_MOVES)
  const gun = !ring && (opts.kit ? opts.kit === "gun" : GUN_BODIES.includes(kitBody))
  const ranged = bow || gun
  const mage = ranged || (!ring && (opts.kit ? opts.kit === "mage" : clanOfBody(kitBody) === "raposa"))
  // com ticket a semente vem do servidor; sem ticket (treino) ela é sorteada aqui para poder ser refeita
  const seed = opts.setup.seed ?? (Date.now() & 0x7fffffff)
  const fight = new Fight({ ...opts.setup, seed, style: mage ? "mage" : undefined })
  const frames: FightFrames = []

  // ── Coliseu: o outro lutador é gente (duel-link.ts) ─────────────────────
  const duel = opts.duel ?? null
  const puppet: Mob | null = duel ? fight.mobs[0] : null
  if (duel && puppet) {
    // sem cabeça própria: quem move o boneco é o aparelho do outro (o golpe dele chega pela sala)
    ;(fight as unknown as { stepMob: (m: Mob) => void }).stepMob = () => {}
    puppet.hp = puppet.hpMax = fight.me.hpMax
  }
  let duelSentAt = 0
  let duelDmg = 0
  let duelHeavy = false
  let duelDmgAt = 0
  /** O estado do outro no MEU quadro: ele nasce no lado oposto do palco (girado meia volta). */
  const DUEL_MOB_STATE: Record<string, MobState> = { attack: "strike", power: "strike", skill: "strike", hurt: "hurt", down: "hurt", win: "circle", dodge: "chase" }
  const duelBefore = () => {
    if (!duel || !puppet) return
    const st = duel.foeState
    if (st) {
      const tx = -st.x
      const tz = -st.z
      const d = Math.hypot(tx - puppet.x, tz - puppet.z)
      if (d > 3) {
        puppet.x = tx
        puppet.z = tz
      } else {
        puppet.x += (tx - puppet.x) * 0.3
        puppet.z += (tz - puppet.z) * 0.3
      }
      puppet.facing = st.f + Math.PI
      const ms: MobState = DUEL_MOB_STATE[st.s] ?? (st.v > 0.3 ? "chase" : "circle")
      // só os golpes comuns do tipo (os poderes do monstro têm desenho próprio): o combo dele = o golpe dele
      const basic = puppet.attacks.map((x, i) => (x.skill ? -1 : i)).filter((i) => i >= 0)
      const atk = basic.length ? (st.s === "attack" ? basic[st.c % basic.length] : st.s === "power" || st.s === "skill" ? basic[basic.length - 1] : basic[0]) : 0
      if (puppet.state !== ms || (ms === "strike" && puppet.atk !== atk)) {
        puppet.state = ms
        puppet.atk = Math.max(0, atk)
        puppet.t = 0
      } else puppet.t += DT
      puppet.y = 0
    }
    if (duel.hp) {
      puppet.hpMax = duel.hp.foeMax
      puppet.hp = Math.max(duel.end?.win ? 0 : 1, duel.hp.foe)
      fight.me.hpMax = duel.hp.meMax
      fight.me.hp = duel.hp.me
    }
  }
  const duelAfter = () => {
    if (!duel || !puppet) return
    const now = performance.now()
    // minhas pancadas no boneco: somadas e mandadas no ritmo que a sala aceita
    for (const e of fight.events) {
      if (e.t === "hit" && e.on === "mob") {
        duelDmg += e.dmg
        duelHeavy = duelHeavy || e.heavy
      }
    }
    if (duelDmg > 0 && now - duelDmgAt >= 110) {
      duel.hit(duelDmg, duelHeavy)
      duelDmg = 0
      duelHeavy = false
      duelDmgAt = now
    }
    // o fim é da sala: a regra local não derruba ninguém sozinha
    if (fight.over && !duel.end) {
      if (fight.over.quit === "me") duel.quit()
      else {
        fight.over = null
        fight.events = fight.events.filter((e) => e.t !== "end")
        if (fight.me.state === "win") fight.me.state = "idle"
        if (puppet.state === "dead") {
          puppet.state = "hurt"
          puppet.t = 0
        }
        puppet.hp = Math.max(1, puppet.hp)
      }
    }
    // pancada que levei (a sala já descontou a vida)
    for (const h of duel.hurts.splice(0)) {
      const p = fight.me
      if (fight.over) break
      const l = Math.hypot(p.x - puppet.x, p.z - puppet.z) || 1
      const push = h.h ? 1.4 : 0.6
      p.x += ((p.x - puppet.x) / l) * push
      p.z += ((p.z - puppet.z) / l) * push
      p.queued = false
      p.state = h.h ? "down" : "hurt"
      p.t = 0
      fight.events.push({ t: "hit", on: "me", dmg: h.d, x: p.x, z: p.z, heavy: h.h, dead: (duel.hp?.me ?? 1) <= 0 })
    }
    if (duel.end && !fight.over) {
      const win = duel.end.win
      fight.over = { win, at: fight.time }
      fight.events.push({ t: "end", win })
      if (win) {
        fight.me.state = "win"
        fight.me.t = 0
        puppet.state = "dead"
        puppet.hp = 0
        puppet.t = 0
      } else {
        fight.me.hp = 0
        fight.me.state = "down"
        fight.me.t = 0
        puppet.state = "circle"
      }
    }
    if (now - duelSentAt >= 50) {
      duelSentAt = now
      const p = fight.me
      duel.state({ x: p.x, z: p.z, f: p.facing, s: p.state, t: p.t, c: p.combo, v: Math.hypot(p.vx, p.vz), k: p.state === "skill" ? (p.skill ?? undefined) : undefined })
    }
  }

  // ── o jogador e a espada ─────────────────────────────────────────────────
  // Corpo de classe (fora do ringue do Boxe): golpes e arma da classe.
  const clan = ring || opts.kit === "hammer" ? null : ranged ? "raposa" : opts.kit ? (opts.kit === "mage" ? "raposa" : "vampiro") : clanOfBody(kitBody)
  const lib = new AvatarLibrary(scene, false, false, 30, false, false, true, false, true, opts.kit || ranged ? clan : null)
  // o personagem Brutamontes: machado e golpes de machado (fora do ringue)
  // mm3d-67: Soldado de Pedra, Marú e Kragor também; o servidor manda o kit
  const brute = !ring && (opts.kit ? opts.kit === "hammer" : kitBody === "brutamontes" || kitBody === "golem")
  // o Ciborgue não fica de arma erguida: parado, a pose pesada de braços baixos; ergue para atirar
  const claws = !ring && !mage && kitBody === "garras"
  const stoneHero = brute && kitBody === "golem" && !shopHeavy(opts.appearance?.weaponId)
  const moves = claws ? GARRAS_MOVES : stoneHero ? GOLEM_MOVES : bow ? ARCHER_MOVES : gun ? (kitBody === "ciborgue" ? { ...GUN_MOVES, guard: "XIdle" as const } : GUN_MOVES) : clan ? CLAN_MOVES[clan] : brute ? BRUTE_MOVES : null
  // Combat AV (07/12): Zephyra e Golem de mãos nuas ganham corpo (clipes do Kimodo) + Corte novos (laminas/combat-av);
  // todos os outros seguem no sistema de sempre. Sem o arquivo dos clipes, a guarda cai no "Idle" e o Corte no clipe antigo.
  // 07/12 (elenco): todo corpo fora do ringue entra no motor; o arquétipo (arma + postura) escolhe os clipes do Kimodo
  const avArch = archOf({ body: opts.body, ring: !!ring, claws, stoneHero, bow, gun, brute, clan })
  lib.kimodoArch = avArch
  // 08/12 (Alex): ataques comuns, combo, levar golpe e morrer pela FAMÍLIA (Tripo, family/common.ts); sem o clipe no
  // corpo (arquivo não baixou), cai no da classe abaixo
  const fam = familyMoves(avArch)
  const famPick = (list: FamSeg[] | undefined): Seg | null => {
    const c = list && list.length ? pick(list) : null
    return c && hero.hasClip(c.clip) ? (c as Seg) : null
  }
  const famOn = (c: FamSeg | undefined): Seg | null => (c && hero.hasClip(c.clip) ? (c as Seg) : null)
  // Manopla e Brasa (07/12): poderes saem das MÃOS; a arma fica nas costas e só o golpe básico a usa
  const castHands = !ring && !bow && !gun && clan ? castHandsOf(opts.body) : null
  // 08/12 (Alex): o Brasa NUNCA usa a espada — fica nas costas com o cabo para cima, e o golpe básico também sai da mão
  const handOnly = !!castHands && /brasa/.test(opts.body)
  const avKit = avKitOf(kitBody, avArch)
  const GUARD: BoxeBase = (avKit?.kimodoMoves?.guard as BoxeBase | undefined) ?? (moves ? moves.guard : "BGuard")
  const shadowMat = new StandardMaterial("laminas-shadow", scene)
  shadowMat.diffuseColor = new Color3(0, 0, 0)
  shadowMat.specularColor = new Color3(0, 0, 0)
  shadowMat.disableLighting = true
  shadowMat.alpha = 0.35
  const hero = new Character(scene, lib, { shadow: shadowMat }, opts.body, null, true, opts.look ?? "")
  hero.setBoxe(GUARD)
  // 08/12 (Alex: "deixa ele pairando na luta"): a Brasa luta no ar — guarda = pairar do voo (frente A), golpes da família
  // por cima; sem os clipes de voo, fica no chão como antes
  const hoverFight = !ring && isFlyer(opts.body)
  hero.setFightHover(hoverFight)
  // Ajustes depois das animações (antes da pegada da arma, que nasce depois):
  // guarda baixa dos corpos volumosos e a mão do cajado de mago.
  // Efeitos (mm3d-58): arco da arma, clarão e anel no acerto, raios na vitória, poeira.
  const vfx = createVfx(scene, low)
  // ── Show na luta (S1, 16/12): só quando quem ATACA é da onda da vez (show/roster.ts) ─────────────
  // O resto luta exatamente como antes. 18/12 (Alex): o show CRESCE COM O PERSONAGEM — a régua é a idade
  // (combat-av/growth.ts: 0 = nasceu, só o rastro; 1 = adulto, tudo), não mais o Poder (2.000/5.000/10.000).
  // A tela manda a idade do /life por `setGrowth`; até lá, o corpo decide. `?cresce=0..1` força (harness).
  const showHero = showOn(opts.body)
  const showFoe = !!opts.foe && showOn(opts.foe.body)
  const forcedGrowth = (() => {
    const raw = new URLSearchParams(window.location.search).get("cresce")
    const v = raw == null ? NaN : Number(raw)
    return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : null
  })()
  const st = opts.setup
  const heroPower = powerOf({ heroLevelScale }, { attrs: (st.stats ?? {}) as PowerInput["attrs"], level: st.hero ?? 1, gear: (st.gear ?? null) as PowerGear | null, cls: (st.classGear ?? null) as PowerClass | null })
  let heroGrowth = forcedGrowth ?? opts.growth ?? growthOfLife(null, opts.body)
  // o rival: corpo adulto = tudo; senão cresce junto com quem joga (o Ringue copia os status de quem joga)
  const foeAdult = !!opts.foe && /adult/.test(opts.foe.body)
  let heroTier = showTier(heroGrowth)
  let foeTier = showTier(forcedGrowth ?? (foeAdult ? 1 : heroGrowth))
  setAvGrowth(scene, heroTier.all)
  setAvGrowth(scene, foeTier.all, true)
  const setGrowth = (g: number) => {
    if (forcedGrowth != null || !Number.isFinite(g)) return
    heroGrowth = g
    heroTier = showTier(g)
    if (!foeAdult) foeTier = showTier(g)
    setAvGrowth(scene, heroTier.all)
    setAvGrowth(scene, foeTier.all, true)
    skillFx.grow = heroTier.all
  }
  // brilho dos efeitos na camada do vfx (mid/high): a cena inteira, quando o herói é da onda
  const showGlow = showHero ? fightGlow(scene, glowOf(heroTier)) : null
  const fxColor = claws ? VFX_COLORS.brutamontes : stoneHero ? VFX_COLORS.golem : clan ? VFX_COLORS[clan] : brute ? VFX_COLORS.brutamontes : VFX_COLORS.lamina
  const weaponProfile = clan && !ranged && opts.appearance ? weaponAppearanceProfile(clan, opts.appearance) : null
  const heavy = stoneHero ? null : brute ? (shopHeavy(opts.appearance?.weaponId) ?? godHeavy(kitBody)) : bow ? (shopBow(opts.appearance?.weaponId) ?? godBow(kitBody)) : gun ? (shopGun(opts.appearance?.weaponId) ?? godGun(kitBody)) : null
  // 04/12: monstro v3 jogado pelo admin, sem arma da loja na mão: a arma dele (monster-bodies), na proporção do Kragor jovem
  const heroArms = !ring && isMonsterBody(kitBody) && !heavy && !weaponProfile?.model ? monsterArms(kitBody) : null
  const weaponColor = heavy ? { main: Color3.FromHexString(heavy.main), edge: Color3.FromHexString(heavy.edge) } : weaponProfile && (weaponProfile.model || weaponProfile.paint || weaponProfile.trail || weaponProfile.tier === "ether" || weaponProfile.tier === "solar") ? weaponProfile.color : fxColor
  // espíritos de luz do poder: lobo (cabeça) para quem não é vampiro, morcego para o vampiro
  const spirits = new Spirits(scene, (m) => vfx.addGlow(m))
  // habilidades (2026-11-03): lâmina de luz, investida, escudo, poder máximo; a cor é a do personagem
  const sig = abilityKit(kitBody, opts.stage).sig
  // fatia E: monstro v3 = skin — o inimigo bate com as cores (e a peça) da assinatura dele;
  // lobo e golem da lore seguem com o raio roxo e o verde
  const foeSig = opts.foe && isMonsterBody(opts.foe.body) ? signatureOf(opts.foe.body) : null
  const foeSigColor: VfxColor | null = foeSig ? { main: Color3.FromHexString(foeSig.pal[2]), edge: Color3.FromHexString(foeSig.pal[3]) } : null
  const mobColor = (k: MobKind): VfxColor => foeSigColor ?? foeColor(k)
  // lv2-B1: a família do golpe sai do personagem (os mesmos sinais que escolhem os golpes do corpo)
  const strike = strikeStyle({ ring, claws, bow, gun, brute, mage, body: kitBody })
  // áudio S1: os arquivos aprovados por cima do sintetizador (sem arquivo = toca o de antes)
  const smp = fightSamples({ sig: sig?.id ?? null, family: sig?.family ?? null, kinds: [opts.setup.kind], boss: fight.boss, ring: !!ring })
  // áudio S2: a faixa da luta (Boxe, chefe, deus solto ou a luta de sempre), acima da música da cena
  const musicSnd = sceneSound(fight.boss ? "boss" : "fight")
  musicSnd.set(fightMusic({ stage: opts.stage, boss: fight.boss, god: opts.setup.god ?? null }))
  const skillColors: SkillPalette = sig
    ? (() => {
        const [, mid, hot, edge, top] = sig.pal.map((c) => Color3.FromHexString(c))
        return { slash: { main: hot, edge: top }, dash: { main: hot, edge }, shield: { main: hot, edge }, ult: { main: mid, edge: top } }
      })()
    : SKILL_COLORS
  const skillFx = createSkillFx(scene, low, vfx, () => {
    const p = fight.me
    return [new Vector3(p.x, 0.25, p.z), new Vector3(p.x, hero.height * 0.95, p.z)]
  }, () => hero.height, skillColors, strike, sig ? { family: sig.family, back: sig.back } : undefined)
  skillFx.grow = heroTier.all
  // Aurion, Morkhan e Zéphyra lutam de espada (mm3d-66), mas morcego é só de vampiro
  const bat = clanOfBody(kitBody) === "vampiro"
  if (!bat && ring) spirits.preload()
  // adultos: mais brilho e mais desenho (pedido do Alex)
  const adult = /adult/.test(kitBody)
  const adultK = adult ? 1.3 : 1
  let hitStop = 0
  const heroFix = new PoseFix(scene, (n) => hero.bone(n), ring || clan || brute ? null : (BULKY_GUARD[opts.body] ?? null))
  // A arma da classe (GLB do build_armas.py) presa pelos ossos da mão.
  let weaponRoot: TransformNode | null = null
  let grip: WeaponGrip | null = null
  let decoration: ReturnType<typeof decorateWeapon> | null = null
  let awakening: (() => void) | null = null
  configureCodecs()
  if ((clan || brute) && !claws && !stoneHero) {
    LoadAssetContainerAsync(heavy?.file ?? heroArms?.file ?? (clan ? (weaponProfile?.model?.file ?? CLAN_WEAPON[clan]) : AXE_URL), scene)
      .then((c) => {
        if (disposed) return c.dispose()
        c.addAllToScene()
        weaponRoot = c.rootNodes[0] as TransformNode
        for (const m of weaponRoot.getChildMeshes(false)) {
          m.isPickable = false
          // sem mapa de ambiente, metal puro sai preto (mesma conta da espada da loja)
          if (heavy && m.material instanceof PBRMaterial) m.material.metallic = 0.25
        }
        if (clan && !ranged && opts.appearance) decoration = decorateWeapon(scene, weaponRoot, clan, opts.appearance, low, (m) => vfx.addGlow(m))
        shineWeapon(weaponRoot, (m) => vfx.addGlow(m))
        // E14: arma desperta acende na cor do deus (vale para espada, pesada, arco e arma de fogo)
        if (opts.appearance?.awakened) awakening = awakenWeapon(weaponRoot, opts.appearance.awakened, low, (m) => vfx.addGlow(m))
        weaponRoot.setEnabled(false)
      })
      .catch(() => {})
  }
  // Escudo da loja (mm3d-68): só desenho, o bônus já vem no ticket.
  const shieldItem = clan === "vampiro" ? shopShield(opts.appearance?.shieldId) : null
  let shieldRoot: TransformNode | null = null
  let shieldGrip: ShieldGrip | null = null
  if (shieldItem) {
    LoadAssetContainerAsync(shieldItem.file, scene)
      .then((c) => {
        if (disposed) return c.dispose()
        c.addAllToScene()
        shieldRoot = c.rootNodes[0] as TransformNode
        for (const m of shieldRoot.getChildMeshes(false)) {
          m.isPickable = false
          if (m.material instanceof PBRMaterial) m.material.metallic = 0.25
        }
        shineWeapon(shieldRoot)
        shieldRoot.setEnabled(false)
      })
      .catch(() => {})
  }
  // pontos da lâmina/cabeça no eixo +Y da arma (build_armas.py: espada 0,15→0,93 m; cajado: a pedra 0,55→0,95 m)
  // pesada/machado (arquivos de 3 m): a mão vai para a ponta do cabo, a cabeça para fora (weapon-size haftShift)
  const haft = heroArms ? haftShift(heroArms.len) : brute && !clan ? haftShift(heavy ? "pesada" : "machado") : 0
  const bladeLocal: [Vector3, Vector3] = haft ? [new Vector3(0, AXE_EDGE[0] + haft, 0), new Vector3(0, AXE_EDGE[1] + haft, 0)] : clan === "raposa" ? [new Vector3(0, 0.55, 0), new Vector3(0, 0.95, 0)] : clan ? [new Vector3(0, 0.15, 0), new Vector3(0, 0.93, 0)] : brute ? [new Vector3(0, AXE_EDGE[0], 0), new Vector3(0, AXE_EDGE[1], 0)] : [new Vector3(0, 0.15, 0), new Vector3(0, 1.15, 0)]
  // pedra do cajado (local +Y da arma): sempre acesa, carrega até o disparo
  const STONE = gun ? new Vector3(0.6, 0.1, 0) : bow ? new Vector3(0.08, 0, 0) : new Vector3(0, 0.82, 0)
  // o que a magia da raposa pinta de fogo, a arqueira pinta na cor do arco
  const SHOT = ranged ? weaponColor : FIRE
  const arrows = ranged ? new LightArrows(scene, vfx, weaponColor, gun ? 0.55 : 1) : null
  // Tiro reto (pedido do Alex): a imagem sai da boca da arma e segue na MESMA altura; a regra
  // voa a SHOT.y, mais baixo que a arma dos corpos altos. No plano, a sobra some aos poucos
  // até o fim do alcance: o caminho inteiro é uma linha só, sem descer nem dobrar.
  const shotOff = new Map<number, { off: Vector3; range: number; at: Vector3 }>()
  const stone = clan === "raposa" ? vfx.orb(weaponProfile?.paint ? weaponColor : SHOT) : null
  const heroTrail = vfx.trail(() => {
    const node = clan || brute ? grip?.root : ring ? null : sword
    if (!node || !node.isEnabled() || grip?.onBack) return null
    const m = node.getWorldMatrix()
    return [Vector3.TransformCoordinates(bladeLocal[0], m), Vector3.TransformCoordinates(bladeLocal[1], m)]
  }, weaponColor)
  // O rastro de éter também acompanha o disparo do cajado, sem alterar o tiro.
  const shotTrail = clan === "raposa" && weaponProfile?.trail ? vfx.trail(() => {
    const shot = fight.shots[0]
    const at = shot && shotOff.get(shot.id)?.at
    return at ? [at.add(new Vector3(-0.055, 0, 0)), at.add(new Vector3(0.055, 0, 0))] : null
  }, weaponColor) : null
  // garras: o rastro sai das duas mãos; o Golem: as pedras atrás dos ombros e o raio do poder
  const clawTrails = claws ? [vfx.trail(() => handEdge(hero, "Right"), fxColor), vfx.trail(() => handEdge(hero, "Left"), fxColor)] : []
  // Brasa (08/12): o golpe básico é da MÃO — rastro curto na cor dele (jovem: as duas mãos); liga só no golpe
  const brasaHand = (side: "Left" | "Right"): [Vector3, Vector3] | null => {
    const a = hero.bonePosition(`mixamorig:${side}Hand`)
    const b = hero.bonePosition(`mixamorig:${side}HandIndex3`)
    if (!a || !b) return null
    return [a, a.add(b.subtract(a).normalize().scale(hero.height * 0.16))]
  }
  const handColor: VfxColor = sig ? { main: Color3.FromHexString(sig.pal[2]), edge: Color3.FromHexString(sig.pal[3]) } : fxColor
  // Brasa no ar (08/12): as bolinhas de energia dos golpes comuns (KI_BALLS) — só imagem; o dano segue a regra
  type Ki = { id: number; wait: number; hand: "R" | "L" | "B"; from: Vector3 | null; to: Vector3 | null; t: number }
  const kiBalls: Ki[] = []
  let kiSeq = -1000
  const KI_FLY = 0.13
  const stepKi = (dt: number) => {
    for (let i = kiBalls.length - 1; i >= 0; i--) {
      const k = kiBalls[i]
      if (!k.from) {
        k.wait -= dt
        if (k.wait > 0) continue
        const r = hero.bonePosition("mixamorig:RightHand")
        const l = hero.bonePosition("mixamorig:LeftHand")
        const from = k.hand === "R" ? r : k.hand === "L" ? l : r && l ? r.add(l).scaleInPlace(0.5) : (r ?? l)
        if (!from) {
          kiBalls.splice(i, 1)
          continue
        }
        const tg = fight.target()
        const f = fight.me.facing
        const to = tg ? new Vector3(tg.x, 0, tg.z) : new Vector3(fight.me.x + Math.sin(f) * 5, 0, fight.me.z + Math.cos(f) * 5)
        to.y = Math.max(0.8, from.y - 0.35)
        k.from = from
        k.to = to
        vfx.shot(k.id, from, k.hand === "B", k.hand === "B" ? 0.6 : 0.34, handColor)
        continue
      }
      k.t += dt
      const u = Math.min(1, k.t / KI_FLY)
      vfx.moveShot(k.id, Vector3.Lerp(k.from, k.to!, u))
      if (u >= 1) {
        vfx.endShot(k.id)
        vfx.impact(k.to!, handColor, k.hand === "B", k.hand === "B" ? 0.8 : 0.45)
        kiBalls.splice(i, 1)
      }
    }
  }
  const handTrails = handOnly ? (castHands === "two" ? (["Right", "Left"] as const) : (["Right"] as const)).map((s) => vfx.trail(() => brasaHand(s), handColor)) : []
  const heroStones = stoneHero ? new FloatStones(scene, hero, (m) => vfx.addGlow(m)) : null
  const heroRay = stoneHero ? new Ray(scene, VFX_COLORS.golem.main, (m) => vfx.addGlow(m)) : null
  let heroRayLeft = 0
  const placeWeapon = () => {
    if (shieldRoot && !shieldGrip) {
      const arm = hero.bone(SHIELD_BONES.arm)
      const hand = hero.bone(SHIELD_BONES.hand)
      const index = hero.bone(SHIELD_BONES.index)
      const thumb = hero.bone(SHIELD_BONES.thumb)
      if (arm && hand && index && thumb) {
        shieldGrip = new ShieldGrip(scene, { arm, hand, index, thumb }, shieldRoot, adult || SWORD_BODIES.includes(kitBody) ? 1.7 : 1.05)
        shieldRoot.setEnabled(true)
      }
    }
    if (!weaponRoot) return
    if (!grip) {
      const bones = bow ? BOW_GRIP_BONES : GRIP_BONES
      const hand = hero.bone(bones.hand)
      const index = hero.bone(bones.index)
      const thumb = hero.bone(bones.thumb)
      if (!hand || !index || !thumb) return
      grip = new WeaponGrip(scene, { hand, index, thumb }, weaponRoot, "laminas-weapon", bow ? -1 : 1)
      // Tamanho das armas (Alex, 18/12; engine/weapon-size.ts): 120% da altura de quem segura; quem voa leva
      // uma menor nas costas. A escala vai na raiz da pegada, então o arco da lâmina e a pedra do cajado acompanham.
      const fly = isFlyer(opts.body)
      if (heroArms) grip.root.scaling.setAll(weaponScale(hero.height, heroArms.len, fly))
      else if (clan === "vampiro") grip.root.scaling.setAll(weaponScale(hero.height, "espada", fly))
      else if (gun) {
        grip.root.scaling.setAll(weaponScale(hero.height, "fogo", fly))
        // o glTF chega com o X invertido: meia-volta deixa o cano para a frente
        const turn = new TransformNode("laminas-gun-turn", scene)
        turn.parent = grip.root
        turn.rotation.y = Math.PI
        weaponRoot.parent = turn
      } else if (bow) {
        grip.root.scaling.setAll(weaponScale(hero.height, "arco", fly))
        // na mira o polegar fica de lado: o comprimento do arco vai para a normal da mão
        const stand = new TransformNode("laminas-bow", scene)
        stand.parent = grip.root
        stand.rotation.x = Math.PI / 2
        // o glTF chega com o X invertido: meia-volta deixa a corda do lado da arqueira
        const turn = new TransformNode("laminas-bow-turn", scene)
        turn.parent = stand
        turn.rotation.y = Math.PI
        weaponRoot.parent = turn
      }
      else if (clan === "raposa") grip.root.scaling.setAll(weaponScale(hero.height, "cajado", fly))
      // pesada da loja/do deus e o machado (arquivos de 3 m): antes iam no tamanho do arquivo
      else if (brute) grip.root.scaling.setAll(weaponScale(hero.height, heavy ? "pesada" : "machado", fly))
      if (haft) {
        const slide = new TransformNode("laminas-haft", scene)
        slide.parent = grip.root
        slide.position.y = haft
        weaponRoot.parent = slide
        // a cabeça, agora mais longe da mão, não entra no chão no golpe de cima para baixo
        const k = grip.root.scaling.y
        grip.reach = (HEAVY_TIP + haft) * k
        grip.spread = HEAVY_HEAD_HALF * k
        grip.floor = () => 0 // a luta põe o chão em y = 0 (hero.place(..., groundY = 0))
        grip.aim = new Vector3()
      }
      if (castHands) {
        const hips = hero.bone("mixamorig:Hips")
        const neck = hero.bone("mixamorig:Neck")
        const leftArm = hero.bone("mixamorig:LeftArm")
        const rightArm = hero.bone("mixamorig:RightArm")
        if (hips && neck && leftArm && rightArm) {
          grip.back = { hips, neck, leftArm, rightArm, forward: () => new Vector3(Math.sin(fight.me.facing), 0, Math.cos(fight.me.facing)), height: hero.height, hiltUp: handOnly }
          grip.onBack = true
        }
      }
      weaponRoot.setEnabled(true)
    }
  }

  const swordMats = {
    blade: Object.assign(new StandardMaterial("laminas-blade", scene), { diffuseColor: new Color3(0.86, 0.88, 0.92), specularColor: new Color3(0.9, 0.9, 0.9), specularPower: 64 }),
    gold: Object.assign(new StandardMaterial("laminas-hilt", scene), { diffuseColor: new Color3(0.9, 0.68, 0.22), specularColor: new Color3(0.4, 0.35, 0.2) }),
    grip: Object.assign(new StandardMaterial("laminas-grip", scene), { diffuseColor: new Color3(0.45, 0.12, 0.1), specularColor: new Color3(0.05, 0.05, 0.05) }),
  }
  const sword = new TransformNode("laminas-sword", scene)
  sword.rotationQuaternion = new Quaternion()
  const swordParts: Mesh[] = []
  {
    const blade = CreateBox("laminas-sword-blade", { width: 0.075, height: 0.92, depth: 0.018 }, scene)
    blade.position.y = 0.6
    blade.material = swordMats.blade
    const tip = CreateCylinder("laminas-sword-tip", { height: 0.12, diameterTop: 0, diameterBottom: 0.075, tessellation: 4 }, scene)
    tip.position.y = 1.12
    tip.scaling.z = 0.25
    tip.material = swordMats.blade
    const guard = CreateBox("laminas-sword-guard", { width: 0.3, height: 0.045, depth: 0.06 }, scene)
    guard.position.y = 0.13
    guard.material = swordMats.gold
    const grip = CreateCylinder("laminas-sword-grip", { height: 0.2, diameter: 0.038, tessellation: 8 }, scene)
    grip.position.y = 0.02
    grip.material = swordMats.grip
    const pommel = CreateSphere("laminas-sword-pommel", { diameter: 0.07, segments: 6 }, scene)
    pommel.position.y = -0.09
    pommel.material = swordMats.gold
    for (const m of [blade, tip, guard, grip, pommel]) {
      m.parent = sword
      m.isPickable = false
      swordParts.push(m)
    }
  }
  const tmpS = new Vector3()
  const tmpQ = new Quaternion()
  const tmpP = new Vector3()
  // Ringue do Boxe (mm3d-57): sem espada; luvas pretas no jogador.
  const heroGloves = ring ? new BoxingGloves(scene, hero, "black") : null
  const placeSword = () => {
    // a Dama luta com as garras, como quando aparece como monstro
    const hand = ring || clan || brute || kitBody === "garras" ? null : hero.bone(HAND)
    if (!hand) {
      sword.setEnabled(false)
      return
    }
    hero.bonePosition(HAND)
    hand.getWorldMatrix().decompose(tmpS, tmpQ, tmpP)
    sword.setEnabled(true)
    tmpQ.multiplyToRef(GRIP, sword.rotationQuaternion!)
    const off = GRIP_OFFSET.rotateByQuaternionToRef(tmpQ, new Vector3())
    sword.position.copyFrom(tmpP.add(off))
  }

  // ── monstros e avisos no chão ────────────────────────────────────────────
  const warnTexOf = (name: string, core: string, rim: string) => {
    const tex = new DynamicTexture(name, { width: 128, height: 128 }, scene, false)
    const g = tex.getContext() as CanvasRenderingContext2D
    const gr = g.createRadialGradient(64, 64, 10, 64, 64, 64)
    gr.addColorStop(0, `rgba(${core},0.55)`)
    gr.addColorStop(0.82, `rgba(${core},0.35)`)
    gr.addColorStop(0.9, `rgba(${rim},0.95)`)
    gr.addColorStop(1, `rgba(${rim},0)`)
    g.fillStyle = gr
    g.fillRect(0, 0, 128, 128)
    tex.hasAlpha = true
    tex.update()
    return tex
  }
  const warnTex = warnTexOf("laminas-warn", "255,40,40", "255,80,80")
  const warnHeavyTex = warnTexOf("laminas-warn-heavy", "200,255,36", "232,255,150")
  const warnMat = new StandardMaterial("laminas-warn-mat", scene)
  warnMat.diffuseTexture = warnTex
  warnMat.useAlphaFromDiffuseTexture = true
  warnMat.emissiveColor = new Color3(1, 0.3, 0.3)
  warnMat.disableLighting = true
  warnMat.backFaceCulling = false
  // apresentação 08: golpe PESADO avisa na cor exclusiva (verde-alarme), com a linha do monstro até quem joga
  const heavyCol = Color3.FromHexString(HEAVY_WARN)
  const warnHeavyMat = new StandardMaterial("laminas-warn-heavy-mat", scene)
  warnHeavyMat.diffuseTexture = warnHeavyTex
  warnHeavyMat.useAlphaFromDiffuseTexture = true
  warnHeavyMat.emissiveColor = heavyCol.scale(0.6)
  warnHeavyMat.disableLighting = true
  warnHeavyMat.backFaceCulling = false
  const warnLineMat = new StandardMaterial("laminas-warn-line-mat", scene)
  warnLineMat.emissiveColor = heavyCol
  warnLineMat.disableLighting = true
  warnLineMat.backFaceCulling = false
  const models = new Map<number, { model: MonsterModel; warn: Mesh; line: Mesh; px: number; pz: number; speed: number; trail: Trail | null; prev: string; beam: Mesh | null; beamLife: number; rays: Ray[]; claws: Trail[]; dash: Trail | null; fxAt: number; landed: boolean }>()
  // tiro do Ciborgue: a luz da arma dele, uma linha reta da boca até o peito de quem joga
  const gunColor = godGun("ciborgue")
  const beamMat = new StandardMaterial("laminas-mob-beam", scene)
  beamMat.emissiveColor = Color3.FromHexString(gunColor?.main ?? "#FF8A1F")
  beamMat.disableLighting = true
  const fireBeam = (v: { beam: Mesh | null; beamLife: number }, from: Vector3, to: Vector3, heavy: boolean) => {
    if (!v.beam) {
      v.beam = CreateCylinder("laminas-mob-beam", { height: 1, diameter: 1, tessellation: 6 }, scene)
      v.beam.material = beamMat
      v.beam.isPickable = false
      vfx.addGlow(v.beam)
    }
    const d = heavy ? 0.26 : 0.14
    const path = to.subtract(from)
    v.beam.scaling.set(d, path.length(), d)
    v.beam.rotationQuaternion = Quaternion.FromUnitVectorsToRef(Vector3.Up(), path.normalize(), v.beam.rotationQuaternion ?? new Quaternion())
    v.beam.position.copyFrom(from.add(to).scale(0.5))
    v.beam.setEnabled(true)
    v.beamLife = 0.14
  }
  for (const m of fight.mobs) {
    const warn = CreateDisc(`laminas-warn-${m.id}`, { radius: 1, tessellation: 32 }, scene)
    warn.rotation.x = Math.PI / 2
    warn.material = warnMat
    warn.isPickable = false
    warn.setEnabled(false)
    const line = CreateGround(`laminas-warn-line-${m.id}`, { width: 1, height: 1 }, scene)
    line.material = warnLineMat
    line.isPickable = false
    line.setEnabled(false)
    // F1: o Cavaleiro Dourado (Soldado de Pedra) tem 2 m; o Golem de Pedra, 4 m, na Arena e na rua
    const foe = opts.foe
    // D2: `rig` = outro corpo com os golpes e a arma do tipo (Selene de espada, Noctis de arma de fogo)
    // 04/12: monstro v3 dos Domínios luta com a arma dele, no estilo da arma (a regra segue a do setor)
    const arms = foe && !ring && isMonsterBody(foe.body) ? monsterArms(foe.body) : null
    const model = arms && foe
      ? new MonsterModel(scene, arms.style, 1, null, (x) => vfx.addGlow(x), foe.body, arms)
      : new MonsterModel(scene, m.kind, 1, ring ? { n: m.id } : foe && !foe.rig ? { n: 0, body: foe.body, look: foe.look, bare: true } : null, (x) => vfx.addGlow(x), foe?.rig ? foe.body : undefined)
    // Quem luta de machado: rastro roxo no golpe (no ringue e no Hall é gente de mão)
    const vk = arms?.style ?? m.kind
    const trail = (vk === "brute" || vk === "cavaleiro") && !ring && (!foe || foe.rig || !!arms) ? vfx.trail(() => model.axeEdge(), foeSigColor ?? (vk === "brute" ? VFX_COLORS.brutamontes : VFX_COLORS.lamina)) : null
    const glow = (x: Parameters<typeof vfx.addGlow>[0]) => vfx.addGlow(x)
    const rays = ring ? [] : m.kind === "stone" ? [new Ray(scene, mobColor(m.kind).main, glow), new Ray(scene, mobColor(m.kind).main, glow)] : m.kind === "wolf" ? [new Ray(scene, mobColor(m.kind).main, glow)] : []
    const claws = m.kind === "garras" && !ring && !arms ? [vfx.trail(() => model.clawEdge("Right"), VFX_COLORS.brutamontes), vfx.trail(() => model.clawEdge("Left"), VFX_COLORS.brutamontes)] : []
    // a investida do lobo deixa o rastro roxo na altura do corpo
    const dash = m.kind === "wolf" && !ring ? vfx.trail(() => [new Vector3(m.x, 0.5, m.z), new Vector3(m.x, 2, m.z)], VFX_COLORS.brutamontes) : null
    models.set(m.id, { model, warn, line, px: m.x, pz: m.z, speed: 0, trail, prev: m.state, beam: null, beamLife: 0, rays, claws, dash, fxAt: 0, landed: false })
  }

  // ── faíscas ──────────────────────────────────────────────────────────────
  const dotTex = new DynamicTexture("laminas-dot", { width: 32, height: 32 }, scene, false)
  {
    const g = dotTex.getContext() as CanvasRenderingContext2D
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16)
    gr.addColorStop(0, "rgba(255,255,255,1)")
    gr.addColorStop(1, "rgba(255,255,255,0)")
    g.fillStyle = gr
    g.fillRect(0, 0, 32, 32)
    dotTex.hasAlpha = true
    dotTex.update()
  }
  const spray = (name: string, c1: Color4, c2: Color4, cap: number) => {
    const ps = new ParticleSystem(name, cap, scene)
    ps.particleTexture = dotTex
    ps.color1 = c1
    ps.color2 = c2
    ps.colorDead = new Color4(c2.r, c2.g, c2.b, 0)
    ps.minSize = 0.04
    ps.maxSize = 0.11
    ps.minLifeTime = 0.2
    ps.maxLifeTime = 0.5
    ps.gravity = new Vector3(0, -6, 0)
    ps.minEmitPower = 2
    ps.maxEmitPower = 5
    ps.emitRate = 0
    ps.manualEmitCount = 0
    ps.blendMode = ParticleSystem.BLENDMODE_ADD
    ps.updateSpeed = 1 / 60
    ps.emitter = new Vector3(0, 1, 0)
    ps.direction1 = new Vector3(-1, 0.4, -1)
    ps.direction2 = new Vector3(1, 1.4, 1)
    ps.start()
    return ps
  }
  const sparks = spray("laminas-sparks", new Color4(1, 0.85, 0.4, 1), new Color4(1, 0.5, 0.15, 1), low ? 60 : 160)
  const ichor = spray("laminas-ichor", new Color4(0.75, 0.35, 1, 1), new Color4(0.45, 0.15, 0.8, 1), low ? 40 : 100)
  const burst = (ps: ParticleSystem, at: Vector3, n: number) => {
    ps.emitter = at.clone()
    ps.manualEmitCount = n
  }

  // ── entrada ──────────────────────────────────────────────────────────────
  const keys = new Set<string>()
  const stick = { x: 0, y: 0 }
  let wantAttack = false
  let wantDodge = false
  let wantPower = false
  let wantQuit = false
  const wantSkill = { slash: false, dash: false, shield: false }
  let wantJump = false
  let deniedFn: ((id: SkillId | "ult" | "jump") => void) | null = null
  const jump = () => {
    audio.resume()
    wantJump = true
  }
  const skill = (id: SkillId) => {
    audio.resume()
    wantSkill[id] = true
  }
  const power = () => {
    audio.resume()
    wantPower = true
  }
  const quit = () => {
    wantQuit = true
  }
  const attack = () => {
    audio.resume()
    wantAttack = true
  }
  const dodge = () => {
    audio.resume()
    wantDodge = true
  }
  const onKey = (e: KeyboardEvent, down: boolean) => {
    const k = e.key.toLowerCase()
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " ", "j", "k", "shift", "q", "1", "2", "3", "e", "r", "f", "c", "l"].includes(k)) e.preventDefault()
    if (down) {
      if ((k === "j" || k === " ") && !e.repeat) attack()
      else if ((k === "k" || k === "shift") && !e.repeat) dodge()
      else if (k === "q" && !e.repeat) power()
      else if ((k === "1" || k === "e") && !e.repeat) skill("slash")
      else if ((k === "2" || k === "r") && !e.repeat) skill("dash")
      else if ((k === "3" || k === "f") && !e.repeat) skill("shield")
      else if ((k === "c" || k === "l") && !e.repeat) jump()
      keys.add(k)
    } else keys.delete(k)
  }
  const kd = (e: KeyboardEvent) => onKey(e, true)
  const ku = (e: KeyboardEvent) => onKey(e, false)
  const blur = () => keys.clear()
  const click = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && e.button === 0) attack()
    if (e.pointerType === "mouse" && e.button === 2) dodge()
  }
  const noMenu = (e: Event) => e.preventDefault()
  window.addEventListener("keydown", kd)
  window.addEventListener("keyup", ku)
  window.addEventListener("blur", blur)
  canvas.addEventListener("pointerdown", click)
  canvas.addEventListener("contextmenu", noMenu)

  // ── câmera ───────────────────────────────────────────────────────────────
  const cam = new FreeCamera("laminas-cam", new Vector3(0, CAM_H, -5 - CAM_DIST), scene)
  cam.inputs.clear()
  cam.minZ = 0.1
  cam.maxZ = 220
  cam.fov = FOV
  scene.activeCamera = cam
  let camYaw = 0
  const camPos = cam.position.clone()
  const camLook = new Vector3(0, 1.2, 0)
  let shake = 0
  let shakeClock = 0
  let labView: { pos: Vector3; look: Vector3 } | null = null
  let ultZoom = 1
  let baseFov = FOV
  const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b))

  const readInput = (): Input => {
    let x = stick.x
    let y = stick.y
    if (keys.has("a") || keys.has("arrowleft")) x -= 1
    if (keys.has("d") || keys.has("arrowright")) x += 1
    if (keys.has("w") || keys.has("arrowup")) y += 1
    if (keys.has("s") || keys.has("arrowdown")) y -= 1
    const n = Math.hypot(x, y)
    if (n > 1) {
      x /= n
      y /= n
    }
    // relativo à câmera: frente = (sin yaw, cos yaw), direita = (cos yaw, −sin yaw)
    const fx = Math.sin(camYaw)
    const fz = Math.cos(camYaw)
    const mx = fx * y + fz * x
    const mz = fz * y - fx * x
    const inp: Input = { mx, mz, run: n > 0.85 && !fight.target(), attack: wantAttack, dodge: wantDodge, power: wantPower, slash: wantSkill.slash, dash: wantSkill.dash, shield: wantSkill.shield, quit: wantQuit, jump: wantJump }
    return inp
  }

  // ── dano saltando ────────────────────────────────────────────────────────
  const layer = document.createElement("div")
  layer.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:1"
  canvas.parentElement?.appendChild(layer)
  const pop = (at: Vector3, text: string, color: string, size: number, rank = 0) => {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    const p = Vector3.Project(at, Matrix.Identity(), scene.getTransformMatrix(), cam.viewport.toGlobal(w, h))
    if (p.z < 0 || p.z > 1) return
    const el = document.createElement("span")
    el.textContent = text
    // números grossos e grandes (pedido do Alex); A/S com brilho
    const glowCss = rank >= 3 ? `,0 0 12px ${color},0 0 24px ${color}` : rank >= 2 ? `,0 0 8px ${color}` : ""
    el.style.cssText = `position:absolute;left:${p.x + (Math.random() - 0.5) * 30}px;top:${p.y}px;font:italic 900 ${size}px/1 "Arial Black",system-ui,sans-serif;letter-spacing:-0.02em;color:${color};-webkit-text-stroke:${Math.max(2, Math.round(size * 0.1))}px #1b0d22;paint-order:stroke fill;text-shadow:0 ${size >= 40 ? 3 : 2}px 0 rgba(0,0,0,.45)${glowCss};transform:translate(-50%,-50%);will-change:transform,opacity;white-space:nowrap`
    layer.appendChild(el)
    const anim = el.animate(
      [
        { transform: "translate(-50%,-50%) scale(0.4)", opacity: 0 },
        { transform: "translate(-50%,-90%) scale(1.2)", opacity: 1, offset: 0.15 },
        { transform: "translate(-50%,-140%) scale(1)", opacity: 1, offset: 0.6 },
        { transform: "translate(-50%,-170%) scale(0.9)", opacity: 0 },
      ],
      { duration: rank >= 3 ? 1300 : 950, easing: "ease-out" },
    )
    anim.onfinish = () => el.remove()
  }
  // apresentação 07: o contador da esquerda (golpes seguidos / dano acumulado do poder)
  const counter = createHitCounter(layer, { font: anton.style.fontFamily, hitsLabel: opts.labels?.hits ?? "GOLPES", damageLabel: opts.labels?.damage ?? "DANO" })

  // ── habilidade cinematográfica (2026-11-07) ──────────────────────────────
  // Só o desenho: a regra do poder segue igual. Sem `cinematic` no kit, nada disso existe.
  const fxStage = new FxStage(scene, quality.tier)
  const subject = () => ({ x: fight.me.x, z: fight.me.z, facing: fight.me.facing, height: hero.height, head: () => hero.bonePosition("mixamorig:Head") })
  const director = new AbilityDirector({
    subject,
    obstacles: () => fight.mobs.filter((m) => m.state !== "dead").map((m) => ({ x: m.x, z: m.z, r: MOBS[m.kind].radius + 1.1 })),
    limit: CAM_R,
    far: () => 1 + 0.6 * tallness(scene),
  })
  // movimento reduzido: sem câmera lenta nem câmera voando, o efeito continua
  const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
  if (calm) director.slow = 0
  const light0 = { hemi: hemi.intensity, sun: sun.intensity, clear: scene.clearColor.clone(), fog: scene.fogColor.clone() }
  // o gesto do poder sai do kit de quem joga; `hit` = [clipe, de, até] e a fração do contato no trecho
  const powerClips: { pre: SignatureClip; hit: SignatureClip; contact: number; dur: number } = claws
    ? { pre: ["GaRoar", 0, 0.8], hit: ["GaCross", 0.2, 0.7], contact: 0.47, dur: 0.5 }
    : stoneHero
      ? { pre: ["XTaunt", 0, 0.9], hit: ["XJump", 0.19, 0.75], contact: 0.5, dur: 0.56 }
      : bow
        ? { pre: ["ArOver", 0, 0.5], hit: ["ArShot", 0, 0.9], contact: 0.2, dur: 0.34 }
        : gun
          ? { pre: ["FgPlay1", 0, 0.9], hit: ["FgFire", 0, 0.6], contact: 0.2, dur: 0.5 }
          : clan === "raposa"
            ? { pre: ["RCast", 0, 0.8], hit: ["RArea1", 0.2, 0.64], contact: 0.47, dur: 0.5 }
            : clan
              ? { pre: ["VPower", 0, 0.8], hit: ["VGSlash", 0.18, 0.72], contact: 0.48, dur: 0.5 }
              : brute
                ? { pre: ["XTaunt", 0, 0.9], hit: ["XSmash", 0.15, 0.59], contact: 0.47, dur: 0.5 }
                : { pre: ["BBox2", 0, 0.6], hit: ["BBox4", 9 / 66, 37 / 66], contact: 0.5, dur: 0.46 }
  const setDim = (k: number) => {
    hemi.intensity = light0.hemi * k
    sun.intensity = light0.sun * k
    scene.clearColor.r = light0.clear.r * k
    scene.clearColor.g = light0.clear.g * k
    scene.clearColor.b = light0.clear.b * k
    scene.fogColor.copyFrom(light0.fog).scaleInPlace(k)
  }
  // o acerto dos vampiros, e o instante em que o fundo escurece nos golpes fortes
  const hits = sig ? bloodHits(fxStage, sig) : null
  // lv2-B1: o Corte voa com a cara da família do personagem (lâmina, maga, martelo, arco, arma de fogo, garras, pedra)
  const waveFx = sig ? familyWave(scene, sig, strike, skillColors.slash, vfx, low, () => hero.height) : null
  // Combat AV: monta tudo (efeitos, sons, shaders) enquanto a luta abre; até ficar pronto, o Corte sai pelo caminho antigo
  const av = avKit
    ? new CombatAv(avKit, {
        scene,
        tier: quality.tier,
        eye: () => cam.position,
        shake: (n) => (shake = Math.max(shake, calm ? n * 0.3 : n)),
        hitStop: (s) => (hitStop = Math.max(hitStop, calm ? 0 : s)),
        bodyHeight: () => hero.height,
        hand: () => (castHands ? castPoint() : null),
        bone: (n) => hero.bonePosition(n),
        // Diretor Cinematográfico (07/12): o Poder dono da ficha usa o corpo (duplo da Zephyra), o céu e os anciãos do Golem
        body: () => hero.bodyMeshes,
        dim: (k) => setDim(calm ? 1 - (1 - k) * 0.4 : k),
        elders: (a, b, g) => heroStones?.lend(a, b, g) ?? false,
      })
    : null
  let avReady = false
  const avOn = (slot: AvSlot) => !!av && avReady && av.has(slot)
  let avGone = false
  const avWaves = new Set<number>()
  const avTarget = new Vector3()
  if (av) {
    av.bodySource = "kimodo"
    av.clipOk = (c) => hero.hasClip(c)
    void (async () => {
      while (!hero.loaded && !avGone) await new Promise((r) => setTimeout(r, 100))
      await av.warm()
      if (avGone) return
      av.motion.bind((n) => hero.bone(n))
      avReady = true
    })().catch((err) => console.warn("[meu-mundo] combat-av não ficou pronto", err))
  }
  // ── 08/12: o lado inimigo no Combat AV (escudo, Corte com eco, Investida, Máximo com aparição) ──
  // Um motor por TIPO de monstro; no médio/alto, até 3 instâncias com o próprio (vários juntos na rua = orçamento).
  // A regra não muda: as marcas saem dos estados que o servidor já decide (windup/strike/recover, mobShield).
  type FoeAv = { av: CombatAv; ready: boolean }
  const foeAvs = new Map<string, FoeAv>()
  const foeAvOf = new Map<number, FoeAv>()
  const foeLive = new Map<number, { shield: boolean; slash: { from: Vector3; to: Vector3; t: number; dur: number } | null; dash: boolean; ult: number }>()
  if (!ring) {
    let own = 0
    for (const m of fight.mobs) {
      const body = opts.foe?.body ?? MOB_AV_BODY[m.kind]
      if (!body || (!opts.foe && m.kind === "wolf")) continue
      const solo = quality.tier !== "low" && own < 3
      const key = solo ? `${body}#${m.id}` : body
      let f = foeAvs.get(key)
      if (!f) {
        const base = body === "golem" ? avKitOf("golem", "gl") : avKitOf(body, "st")
        if (!base) continue
        if (solo) own++
        const fav = new CombatAv(foeFxKit(base), {
          scene,
          tier: quality.tier,
          eye: () => cam.position,
          // o golpe do monstro treme menos que o de quem joga e não para o mundo
          shake: (n) => (shake = Math.max(shake, (calm ? n * 0.3 : n) * 0.5)),
          hitStop: () => undefined,
          bodyHeight: () => FOE_H[m.kind],
          foe: true,
        })
        const nf: FoeAv = { av: fav, ready: false }
        f = nf
        foeAvs.set(key, nf)
        void fav
          .warm()
          .then(() => {
            if (!avGone) nf.ready = true
          })
          .catch((err) => console.warn("[meu-mundo] combat-av do inimigo não ficou pronto", err))
      }
      foeAvOf.set(m.id, f)
      foeLive.set(m.id, { shield: false, slash: null, dash: false, ult: -1 })
    }
  }
  const foeAv = (id: number, slot: FoeAvSlot) => {
    const f = foeAvOf.get(id)
    return f && f.ready && f.av.has(slot) ? f.av : null
  }
  hits?.warm()
  let hitDark = 0
  // ── apresentação 08: impacto dos golpes comuns ───────────────────────────
  // fita em meia-lua no chão (só quem bate de perto), que sai no meio do gesto
  const melee = !mage && clan !== "raposa"
  const arcs = sig && melee ? groundArcs(fxStage, sig) : null
  arcs?.warm()
  let arcAt = -1
  let arcArgs: Parameters<NonNullable<typeof arcs>["play"]>[0] | null = null
  const toScreen = (at: Vector3) => {
    const p = Vector3.Project(at, Matrix.Identity(), scene.getTransformMatrix(), cam.viewport.toGlobal(canvas.clientWidth, canvas.clientHeight))
    return p.z < 0 || p.z > 1 ? null : p
  }
  // palavras empilham quando caem juntas no mesmo alvo
  const wordStack = new Map<string, { n: number; until: number }>()
  const word = (key: string, at: Vector3, text: string | undefined, color: string) => {
    if (!text || director.playing) return
    const s = toScreen(at)
    if (!s) return
    const now = performance.now()
    const w = wordStack.get(key)
    const n = w && w.until > now ? w.n + 1 : 0
    wordStack.set(key, { n, until: now + 600 })
    stateWord(layer, s.x, s.y, text, color, anton.style.fontFamily, n)
  }
  const flat = (colors: string[], alpha: number) => {
    // Show na luta (17/12): o acerto forte/nocaute também tingia a tela de vinho — quem é da onda leva o quadro neutro
    if (!calm && !director.playing) flatFrame(layer, showHero ? [SHOW_FRAME] : colors, showHero ? Math.min(alpha, 0.3) : alpha)
  }
  const pal = sig?.pal ?? ["#1a1208", "#a8761e", "#ffb02e", "#ffe09a", "#fff8e8"]
  // ── fatia B (05/12): as camadas de todo golpe que acerta ─────────────────
  // antecipação na arma, clímax (núcleo, anel, faíscas no sentido do golpe, fumaça, poeira),
  // marca no chão que apaga o brilho antes da forma, e o corpo atingido piscando
  const layers0 = strikeLayers(fxStage)
  // baque pesado e fumaça junto das camadas (cues.ts `piece`)
  const layers: typeof layers0 = { ...layers0, hit: (h) => (smp.layer(h.power, h.clean), layers0.hit(h)) }
  layers.warm()
  // Show na luta: clarão + fumaça do chão em todo acerto, escuro no golpe forte, número na cor do golpe
  const burstFx = showHero || showFoe ? showBurst(fxStage) : null
  burstFx?.warm()
  // o ambiente da cena baixa junto (sem isso a arena ao sol quase não escurece; os corpos têm emissiva e ficam acesos)
  const amb0 = scene.ambientColor.clone()
  const showDim = new ShowDim((k) => {
    setDim(k)
    scene.ambientColor.copyFrom(amb0).scaleInPlace(k)
  })
  const showPop = (at: Vector3, text: string, from: Pal, kind: NumberKind, size: number, t: ShowTier) => {
    const s = toScreen(at)
    if (s) showNumber(layer, { x: s.x, y: s.y, text, pal: from, kind, size: Math.round(size * numberOf(t)), width: canvas.clientWidth })
  }
  // Show na luta (17/12, ordem do Alex): o dano do Poder entra em parcelas (100, 200, 150…) enquanto o efeito gira,
  // e a barra do oponente desce junto. Só na tela: a regra continua com o mesmo acerto e o mesmo total.
  type Drip = { id: number; parts: number[]; at: Vector3; wait: number; every: number; left: number; total: number; pal: Pal; tier: ShowTier }
  // adversário vivo mais perto (o efeito mira nele: Investida do Brasa atira os demoninhos)
  const nearFoe = (x: number, z: number) => {
    let best = 12
    let out: Vector3 | null = null
    for (const m of fight.mobs) {
      if (m.hp <= 0) continue
      const d = Math.hypot(m.x - x, m.z - z)
      if (d < best) {
        best = d
        out = new Vector3(m.x, 0, m.z)
      }
    }
    return out
  }
  const drips: Drip[] = []
  const dripLeft = (id: number) => drips.reduce((a, d) => a + (d.id === id ? d.left : 0), 0)
  const splitDmg = (total: number, most = 10) => {
    const n = Math.max(1, Math.min(most, total))
    const w = Array.from({ length: n }, () => 0.6 + Math.random() * 0.8)
    const sum = w.reduce((a, b) => a + b, 0)
    const parts = w.map((x) => Math.max(1, Math.round((x / sum) * total)))
    let diff = total - parts.reduce((a, b) => a + b, 0)
    for (let i = parts.length - 1; diff !== 0 && i >= 0; i--) {
      const d = diff > 0 ? diff : Math.max(diff, 1 - parts[i])
      parts[i] += d
      diff -= d
    }
    return parts.filter((x) => x > 0)
  }
  const stepDrips = (dt: number) => {
    for (let i = drips.length - 1; i >= 0; i--) {
      const d = drips[i]
      d.wait -= dt
      if (d.wait > 0) continue
      const v = d.parts.shift()
      if (v != null) {
        d.left -= v
        d.wait = d.every
        showPop(d.at.add(new Vector3((Math.random() - 0.5) * 1.4, Math.random() * 1.2, (Math.random() - 0.5) * 1.4)), String(v), d.pal, "skill", 26, d.tier)
      } else {
        showPop(d.at.add(new Vector3(0, 1.4, 0)), String(d.total), d.pal, "ult", 40, d.tier)
        drips.splice(i, 1)
      }
    }
  }
  const feel = (force: number, t: ShowTier, onMe = false) => {
    const f = impactFeel(force, calm, onMe)
    const m = feelOf(t)
    shake = Math.max(shake, f.shake * m)
    if (!director.playing) hitStop = Math.max(hitStop, f.stop * m)
  }
  const burstOf = (t: ShowTier) => ({ flare: layerOn(t, "flare"), cross: layerOn(t, "cross"), smoke: smokeOf(t) })
  // fatia C: as peças por elemento (rachadura, gelo, raízes, trovão, gêiser, erupção, prisma, guerra)
  const elements = elementFx(fxStage, {
    shake: (n) => (shake = Math.max(shake, calm ? n * 0.3 : n)),
    hitStop: (t) => (hitStop = Math.max(hitStop, calm ? 0 : t)),
    sound: (name, gain) => smp.piece(name, gain),
  })
  // fatia D: a peça da assinatura de quem joga nasce já na tela de versus
  if (sig?.piece) elements.warm(sig.piece)
  if (foeSig?.piece && foeSig.piece !== sig?.piece) elements.warm(foeSig.piece)
  // os sons das peças da tela (a de quem joga e a do monstro inimigo)
  for (const k of new Set([sig?.piece, foeSig?.piece])) if (k) preloadSamples(PIECE_SOUNDS[k].map(pieceSound))
  /** A peça de elemento do Poder: de quem joga até o alvo (sem alvo, 6 m à frente). */
  const playPiece = (x: number, z: number, facing: number) => {
    if (!sig?.piece) return
    const tg = fight.target()
    const from = new Vector3(x, 0, z)
    const to = tg ? new Vector3(tg.x, 0, tg.z) : from.add(new Vector3(Math.sin(facing) * 6, 0, Math.cos(facing) * 6))
    elements.play(sig.piece, { from, to, pal, power: 1, height: hero.height, grow: heroTier.all })
  }
  /** Ponta da arma (ou o punho) agora: onde a antecipação junta o brilho. */
  const heroTip = () => {
    if (handOnly) return castPoint() ?? hero.bonePosition(HAND)
    const node = grip?.root
    if (node?.isEnabled()) return Vector3.TransformCoordinates(bladeLocal[1], node.getWorldMatrix())
    return hero.bonePosition(HAND)
  }
  /** De onde o poder sai em quem lança com as mãos: o meio das duas (jovem), a direita ou o canhão (esquerda). */
  const castPoint = (): Vector3 | null => {
    const r = hero.bonePosition("mixamorig:RightHand")
    const l = hero.bonePosition("mixamorig:LeftHand")
    if (castHands === "two") return r && l ? r.add(l).scaleInPlace(0.5) : (r ?? l)
    return castHands === "left" ? l : r
  }
  // A arma nas costas acende na cor do personagem antes de o poder sair das mãos
  const glowColor = Color3.FromHexString(pal[3])
  let backGlowT = 0
  const glowBase = new Map<PBRMaterial, Color3>()
  /** Depois do golpe básico a arma fica na mão mais um pouco (combo seguido não fica trocando). */
  const ARMED_TAIL = 0.35
  let armedLeft = 0
  let backGlowDur = 0
  const backGlow = (lead: number) => {
    if (!castHands || !grip?.onBack) return
    layers.charge({ at: heroTip, dur: lead, pal, power: 2 })
    backGlowDur = lead + 0.3
    backGlowT = backGlowDur
  }
  /** As cores de quem bate no herói (o monstro): a rampa do bicho. */
  const foeHitPal = (m: Mob | null): Pal => {
    if (foeSig && m) return foeSig.pal
    const c = m ? foeColor(m.kind) : VFX_COLORS.dano
    return palOf(c.main, c.edge)
  }
  /** O quadro de anime do Poder sai uma vez por Poder (no 1º acerto). */
  let ultFramed = false
  /** Show na luta: segundos com a camada de brilho baixa depois do acerto do Poder (sem estourar em branco). */
  let ultGlow = 0
  const yawTo = (ax: number, az: number, bx: number, bz: number) => Math.atan2(bx - ax, bz - az)
  /** Golpe forte da luta: o quadro de anime (não no movimento reduzido nem durante o cinema). */
  const animeFrame = (color: string, cinema = false) => {
    // Show na luta (17/12, o Alex reprovou a tela vinho/rosa): quem é da onda leva o quadro neutro, sem tingir a tela
    if (!calm && (cinema || !director.playing)) impactFrame(layer, showHero ? SHOW_FRAME : color, canvas)
  }
  // o mundo muda de cor enquanto o MEU escudo dura (só a cor das luzes; intensidade é do setDim)
  const tintTo = { hemi: Color3.FromHexString(pal[1]), ground: Color3.FromHexString(pal[0]), sun: Color3.FromHexString(pal[2]) }
  let tintK = 0
  let tintGoal = 0
  let tintBase: { hemi: Color3; ground: Color3; sun: Color3 } | null = null
  const stepTint = (dt: number) => {
    // Show na luta (17/12): quem é da onda não tinge as luzes do mundo (deixava a arena rosa); o escudo é a peça
    if (showHero && tintK === 0) return
    if (tintK === tintGoal && tintK === 0) return
    if (!tintBase) tintBase = { hemi: hemi.diffuse.clone(), ground: hemi.groundColor.clone(), sun: sun.diffuse.clone() }
    // entra em 0,3 s, sai em 0,4 s
    tintK = tintGoal > tintK ? Math.min(tintGoal, tintK + dt / 0.3) : Math.max(tintGoal, tintK - dt / 0.4)
    const k = tintK * tintK * (3 - 2 * tintK)
    Color3.LerpToRef(tintBase.hemi, tintTo.hemi, 0.55 * k, hemi.diffuse)
    Color3.LerpToRef(tintBase.ground, tintTo.ground, 0.6 * k, hemi.groundColor)
    Color3.LerpToRef(tintBase.sun, tintTo.sun, 0.35 * k, sun.diffuse)
    if (tintK === 0) {
      hemi.diffuse.copyFrom(tintBase.hemi)
      hemi.groundColor.copyFrom(tintBase.ground)
      sun.diffuse.copyFrom(tintBase.sun)
      tintBase = null
    }
  }
  // ── apresentação 09: Poder Máximo de cinema ───────────────────────────────
  // o passe do clímax (cores deslocadas + borrão radial) só existe fora do `low` e só fica preso à
  // câmera na janela do clímax; no `low` a imitação em DOM (dois planos de riscos) faz o papel
  const climaxPass = !low && !calm ? createClimaxPass(cam, engine) : null
  /** Onde o poder mira na tela: o alvo, ou 2,4 m à frente na altura do peito. */
  const aimScreen = () => {
    const tg = fight.target()
    const at = tg ? new Vector3(tg.x, 1, tg.z) : new Vector3(fight.me.x + Math.sin(fight.me.facing) * 2.4, 1, fight.me.z + Math.cos(fight.me.facing) * 2.4)
    return { at, s: toScreen(at) }
  }
  const cineRig = {
    arc: (i: number) => {
      // quem atira (maga, arco, arma) corta reto: todo tiro do jogo é reto
      if (!calm && sig) screenArc(layer, i, sig.pal, mage)
    },
    flat: (colors: string[], alpha: number) => {
      // Show na luta (17/12): quem é da onda não pinta a tela inteira de rosa/vinho: lampejo escuro e leve
      if (!calm) flatFrame(layer, showHero ? [SHOW_FRAME] : colors, showHero ? Math.min(alpha, 0.3) : alpha)
    },
    cross: () => {
      const s = aimScreen().s
      if (!calm && s) lightCross(layer, s.x, s.y, pal[3])
    },
    climax: () => {
      if (calm) return
      const s = aimScreen().s
      const x = s?.x ?? layer.clientWidth / 2
      const y = s?.y ?? layer.clientHeight / 2
      if (climaxPass) climaxPass.play(x / Math.max(1, layer.clientWidth), 1 - y / Math.max(1, layer.clientHeight), CLIMAX_MS)
      else climaxStreaks(layer, x, y)
    },
    pillar: () => {
      const at = aimScreen().at
      vfx.ground(new Vector3(at.x, 0, at.z), fxColor, 1.6, 1.4, true)
    },
  }
  const blood = sig
    ? signatureFx({
        stage: fxStage,
        vfx,
        audio,
        sig,
        area: mage,
        // o gesto de carga do boxe ergue o punho na frente do rosto: o close vai mais de lado
        guard: powerClips.pre[0] === "BBox2",
        grow: () => heroTier.all,
        subject,
        blade: () => {
          if (castHands) return castPoint()
          const node = grip?.root
          return node?.isEnabled() ? Vector3.TransformCoordinates(bladeLocal[1], node.getWorldMatrix()) : null
        },
        // Combat AV: o Poder inteiro (carga + liberação) num clipe do Kimodo do arquétipo; sem ele, os dois gestos de antes
        pre: () => {
          const us = avOn("ult") ? av?.body("ult") : null
          if (us) hero.boxeAct(us.clip as BoxeClip, us.dur ?? POWER.dur, us.from, us.to)
          else hero.boxeAct(powerClips.pre[0], POWER.fireAt - powerClips.dur * powerClips.contact, powerClips.pre[1], powerClips.pre[2])
        },
        strike: () => {
          if (!(avOn("ult") && av?.body("ult"))) hero.boxeAct(powerClips.hit[0], powerClips.dur, powerClips.hit[1], powerClips.hit[2])
        },
        strikeAt: POWER.fireAt - powerClips.dur * powerClips.contact,
        shake: (n) => (shake = Math.max(shake, calm ? n * 0.3 : n)),
        hitStop: (t) => (hitStop = Math.max(hitStop, calm ? 0 : t)),
        pace: () => director.scale(),
        dim: setDim,
        cine: cineRig,
      })
    : null
  if (blood) {
    blood.warm()
    climaxPass?.warm()
  }

  // ── animação do jogador ──────────────────────────────────────────────────
  let lastState = fight.me.state
  let wasDashing = false
  let wasReady = false
  const onEvents = (evs: FightEvent[]) => {
    for (const e of evs) {
      switch (e.t) {
        case "swing": {
          const dur = (COMBO[e.combo].dur * (e.rank === 3 ? 1.15 : 1)) / fight.me.rate
          // luz do chão: maga em todo feitiço; lâmina a partir do A; S com coluna. Adultos: mais desenho.
          const feet = new Vector3(fight.me.x, 0, fight.me.z)
          const gc = clan === "raposa" ? SHOT : fxColor
          const gr = [1.15, 1.35, 1.75, 2.7][e.rank] * adultK
          if (clan === "raposa" || e.rank >= 2) vfx.ground(feet, gc, gr, dur + 0.25, e.rank === 3, adult || e.rank === 3)
          if (e.rank === 3) {
            // a maga já explode no alvo: no início só o círculo e a coluna (senão a luz a esconde)
            if (clan !== "raposa") vfx.burst(new Vector3(fight.me.x, 1.2, fight.me.z), gc)
            pop(new Vector3(fight.me.x, 2.6, fight.me.z), "S!", "#FFE45C", 40, 3)
          }
          // Brasa no ar: rajada de energia (FLY_FAM) antes da família
          const c = (hoverFight ? famPick(e.rank === 3 ? FLY_FAM.special : FLY_FAM.swings[e.combo]) : null) ?? (fam ? famPick(e.rank === 3 ? fam.special : fam.swings[e.combo]) : null) ?? (!moves ? SWING_CLIPS[e.combo] : e.rank === 3 ? pick(moves.special) : pick(moves.swings[e.combo]))
          hero.boxeAct(c.clip, dur, c.from, c.to)
          for (const [at, hand] of KI_BALLS[c.clip] ?? []) kiBalls.push({ id: --kiSeq, wait: dur * at, hand, from: null, to: null, t: 0 })
          if (!smp.swing(e.combo)) audio.whoosh()
          // fatia B: antecipação — o brilho junta na ponta da arma até o contato
          layers.charge({ at: heroTip, dur: ((fight.combo[e.combo]?.hitAt ?? dur * 0.4) * (e.rank === 3 ? 1.15 : 1)) / fight.me.rate, pal, power: e.rank })
          // apresentação 08: a fita no chão nasce quando a lâmina passa (≈ 35% do gesto)
          if (arcs) {
            arcAt = dur * 0.35
            arcArgs = { at: feet, facing: 0, radius: [1.5, 1.7, 1.95, 2.6][e.rank] * adultK, mirror: e.combo % 2 === 1, life: e.rank === 3 ? 0.34 : 0.26 }
          }
          break
        }
        case "cast": {
          const s = fight.shots.find((x) => x.id === e.id)
          if (s) {
            // S: a bola é maior (o tamanho segue o ranque)
            // a imagem sai da PEDRA em linha reta (shotOff)
            const node = grip?.root
            const from = node ? Vector3.TransformCoordinates(STONE, node.getWorldMatrix()) : new Vector3(s.x, s.y, s.z)
            shotOff.set(e.id, { off: from.subtract(new Vector3(s.x, s.y, s.z)), range: Math.max(s.left, 0.01), at: from.clone() })
            if (arrows) {
              arrows.shot(e.id, from, e.heavy, e.rank === 3 ? 1.6 : 1)
              // o recuo do arco antigo só sem o golpe da família (o do Tripo já solta a flecha)
              if (bow && !famOn(fam?.swings[0][0])) hero.boxeAct("ArShot", 0.34, 0, 0.9)
            }
            else vfx.shot(e.id, from, e.heavy, e.rank === 3 ? 1.6 : 1)
          }
          if (!(mage ? smp.fireballOut() : smp.swing(1))) audio.whoosh()
          break
        }
        case "boom": {
          if (arrows) arrows.end(e.id)
          else vfx.endShot(e.id)
          const at = shotOff.get(e.id)?.at ?? new Vector3(e.x, e.y, e.z)
          shotOff.delete(e.id)
          vfx.impact(at, SHOT, e.heavy, (1 + e.rank * 0.4) * adultK)
          layers.hit({ at, dir: fight.me.facing, power: Math.min(3, e.rank + (e.heavy ? 1 : 0)), pal })
          if (e.rank >= 2) vfx.burst(at, SHOT)
          if (mage) smp.fireballBoom()
          break
        }
        case "power": {
          counter.power()
          ultFramed = false
          // Show na luta (17/12): a camada de brilho baixa desde o lançamento do Poder (estourava em branco)
          if (showHero) ultGlow = 3.2
          // Show na luta (degrau 3): o mundo baixa enquanto o Poder sai (a ficha dona do Poder cuida da própria luz)
          if (showHero && layerOn(heroTier, "dim") && !(av && avOn("ult") && av.owns("ult")) && !director.playing) showDim.kick({ depth: DIM_POWER, hold: 1.6 })
          if (av && avOn("ult")) {
            // alvo do Poder: o vivo mais perto dentro do leque à frente (só apresentação; a regra decide o dano)
            const fx0 = Math.sin(fight.me.facing)
            const fz0 = Math.cos(fight.me.facing)
            let aim: Vector3 | null = null
            let best = Infinity
            for (const m of fight.mobs) {
              if (m.hp <= 0) continue
              const dx = m.x - e.x
              const dz = m.z - e.z
              const d = Math.hypot(dx, dz)
              if (d < best && d < 9 && (dx * fx0 + dz * fz0) > d * 0.5) {
                best = d
                aim = new Vector3(m.x, 0, m.z)
              }
            }
            av.mark("ult", "cast", { at: new Vector3(e.x, 0, e.z), facing: fight.me.facing, hand: hero.bonePosition("mixamorig:RightHand"), aim })
          }
          backGlow(POWER.fireAt * 0.8)
          // o Poder é da ficha (Zephyra, Golem): corpo do Kimodo, efeito e câmera próprios; o grande final antigo não toca
          const own = av && avOn("ult") && av.owns("ult") ? avKit?.skills.ult?.own : null
          if (av && own) {
            const us = av.body("ult")
            if (us) hero.boxeAct(us.clip as BoxeClip, us.dur ?? POWER.dur, us.from, us.to)
            director.start({
              id: `av-${avKit?.id}-ult`,
              dur: POWER.dur + 0.5,
              time: own.time ?? [{ t: 0, k: 1 }],
              camera: own.camera,
              cues: [],
              step: (t) => av.clock("ult", t),
              finish: () => {},
              closeUntil: own.closeUntil ?? 0.9,
            })
            audio.excite(1)
            break
          }
          if (blood) {
            director.start(blood.script())
            audio.excite(1)
            break
          }
          // o poder: círculo largo, coluna de luz e estrelas subindo do chão
          vfx.ground(new Vector3(e.x, 0, e.z), clan === "raposa" ? SHOT : fxColor, 3.2, POWER.dur + 0.4, true)
          // fases do PODER MÁXIMO: anéis que se fecham, núcleo branco, energia convergindo
          vfx.ground(new Vector3(e.x, 0, e.z), SKILL_COLORS.ult, 2.2, POWER.fireAt + 0.2, false, false)
          skillFx.ultCharge(new Vector3(e.x, 0, e.z), POWER.fireAt)
          if (!smp.charge()) audio.charge(POWER.fireAt)
          if (claws) hero.boxeAct("GaRoar", POWER.dur, 0, 1)
          else if (clan === "raposa") hero.boxeAct(bow ? "ArOver" : gun ? "FgFire" : "RCast", POWER.dur, 0, bow ? 0.5 : 1)
          else if (clan) hero.boxeAct("VPower", POWER.dur, 0, 1)
          else if (brute) hero.boxeAct("XTaunt", POWER.dur, 0, 0.9)
          else hero.boxeAct("BBox2", POWER.dur, 0, 1)
          audio.excite(1)
          break
        }
        case "powerFire": {
          if ((e.n ?? 1) > 1) {
            // disparos extras do psicopata: estouro na frente e tranco a cada um
            const at = new Vector3(e.x + Math.sin(e.facing) * 2, 1.2, e.z + Math.cos(e.facing) * 2)
            vfx.burst(at, fxColor)
            vfx.ground(new Vector3(e.x, 0, e.z), SKILL_COLORS.ult, 3.2, 0.6, true)
            vfx.impact(at, SKILL_COLORS.ult, true, 1.5)
            audio.boom()
            shake = Math.max(shake, 0.5)
            hitStop = Math.max(hitStop, 0.08)
            break
          }
          if (av && avOn("ult")) av.mark("ult", "impact", { at: new Vector3(e.x, 0, e.z), facing: e.facing })
          if (av && avOn("ult") && av.owns("ult")) {
            heroRayLeft = 0
            if (e.heal) pop(new Vector3(e.x, 2.4, e.z), `+${e.heal}`, "#7CFFB2", 24)
            arena.cheer(0.8)
            break
          }
          if (blood) {
            playPiece(e.x, e.z, e.facing)
            heroRayLeft = stoneHero ? POWER.dur - POWER.fireAt : 0
            if (e.heal) pop(new Vector3(e.x, 2.4, e.z), `+${e.heal}`, "#7CFFB2", 24)
            arena.cheer(0.8)
            break
          }
          heroRayLeft = stoneHero ? POWER.dur - POWER.fireAt : 0
          const at = new Vector3(e.x, 1.2, e.z)
          const feet = new Vector3(e.x, 0, e.z)
          if (bat) spirits.bat(feet, e.facing, VFX_COLORS.vampiro.main)
          else spirits.wolf(feet, e.facing, clan === "raposa" ? SHOT.main : brute ? VFX_COLORS.brutamontes.main : VFX_COLORS.lamina.main)
          if (clan === "raposa") {
            // explosão de fogo em volta
            vfx.burst(at, SHOT)
            for (let i = 0; i < 6; i++) {
              const a = (i / 6) * Math.PI * 2
              vfx.impact(new Vector3(e.x + Math.sin(a) * 2.6, 1, e.z + Math.cos(a) * 2.6), SHOT, true)
            }
          } else {
            // golpe de sangue à frente
            vfx.burst(at, fxColor)
            for (let i = 1; i <= 3; i++) vfx.impact(new Vector3(e.x + Math.sin(e.facing) * 1.5 * i, 1.1, e.z + Math.cos(e.facing) * 1.5 * i), fxColor, true)
            if (e.heal) pop(new Vector3(e.x, 2.4, e.z), `+${e.heal}`, "#7CFFB2", 24)
          }
          skillFx.ultFire(feet, clan === "raposa" ? POWER.mageR : POWER.bladeRange)
          vfx.impact(at.add(new Vector3(0, 0.4, 0)), SKILL_COLORS.ult, true, 1.4)
          if (!smp.ultFire()) {
            audio.boom()
            if (sig) sfx.power(sig.family, !!e.heal)
          }
          shake = Math.max(shake, 0.45)
          hitStop = Math.max(hitStop, 0.1)
          arena.cheer(0.8)
          break
        }
        case "skill": {
          const feet = new Vector3(e.x, 0, e.z)
          // Combat AV (07/12, elenco): o gesto, o efeito e o som das 3 habilidades saem da ficha do personagem;
          // slot sem clipe carregado usa o gesto antigo, slot sem som carregado toca o som antigo
          const avSlot = e.id === "slash" || e.id === "dash" || e.id === "shield" ? e.id : null
          backGlow(e.id === "slash" ? SKILLS.slash.fireAt : e.id === "dash" ? 0.18 : 0.24)
          if (avSlot && av && avOn(avSlot)) {
            const seg = av.body(avSlot)
            const still = Math.hypot(fight.me.vx, fight.me.vz) < 0.5 && fight.me.state === "idle"
            if (avSlot === "slash") {
              if (seg) hero.boxeAct(seg.clip as BoxeClip, seg.dur ?? SKILLS.slash.dur, seg.from, seg.to)
              else {
                const c = moves ? pick(moves.special) : SWING_CLIPS[2]
                hero.boxeAct(c.clip, SKILLS.slash.dur, c.from, c.to)
              }
              av.mark("slash", "cast", { at: feet, facing: fight.me.facing, hand: castHands ? castPoint() : hero.bonePosition("mixamorig:RightHand") })
              if (!av.hasSound("slash", "cast") && !smp.slash()) {
                audio.slash()
                sfx.family(strike, "slash")
              }
            } else if (avSlot === "dash") {
              if (seg) hero.boxeAct(seg.clip as BoxeClip, seg.dur ?? SKILLS.dash.dur, seg.from, seg.to)
              else if (moves) hero.boxeAct(moves.dodge.clip, SKILLS.dash.dur, moves.dodge.from, moves.dodge.to)
              else hero.boxeAct("BDodge", SKILLS.dash.dur, 0, 0.49)
              av.mark("dash", "cast", { at: feet, facing: fight.me.facing, aim: nearFoe(feet.x, feet.z) })
              if (!av.hasSound("dash", "cast") && !smp.dash()) {
                audio.dash()
                sfx.family(strike, "dash")
              }
            } else {
              tintGoal = 1
              word("me", new Vector3(e.x, hero.height + 0.5, e.z), opts.labels?.guard, pal[3])
              // gesto de proteção só parado (andando ele seguiria deslizando)
              if (still) {
                if (seg) hero.boxeAct(seg.clip as BoxeClip, seg.dur ?? 0.5, seg.from, seg.to)
                else if (clan === "raposa") hero.boxeAct(bow ? "ArDraw" : gun ? "FgFire1" : "RCast", 0.5, 0, bow ? 0.9 : 0.35)
                else if (clan) hero.boxeAct("VPower", 0.5, 0, 0.35)
              }
              av.mark("shield", "cast", { at: feet, facing: fight.me.facing })
              if (!av.hasSound("shield", "cast") && !smp.shieldUp()) {
                audio.shieldUp()
                sfx.family(strike, "shield")
              }
            }
          } else if (e.id === "slash") {
            vfx.ground(feet, skillColors.slash, 1.3, SKILLS.slash.dur + 0.2)
            const c = moves ? pick(moves.special) : SWING_CLIPS[2]
            hero.boxeAct(c.clip, SKILLS.slash.dur, c.from, c.to)
            if (!smp.slash()) {
              audio.slash()
              sfx.family(strike, "slash")
            }
          } else if (e.id === "dash") {
            if (moves) hero.boxeAct(moves.dodge.clip, SKILLS.dash.dur, moves.dodge.from, moves.dodge.to)
            else hero.boxeAct("BDodge", SKILLS.dash.dur, 0, 0.49)
            vfx.impact(new Vector3(e.x, 1, e.z), skillColors.dash, false, 1)
            if (!smp.dash()) {
              audio.dash()
              sfx.family(strike, "dash")
            }
          } else {
            skillFx.shieldOn(feet)
            // apresentação 08: estado aceso = o mundo muda de cor enquanto dura, e a palavra em cima
            tintGoal = 1
            word("me", new Vector3(e.x, hero.height + 0.5, e.z), opts.labels?.guard, pal[3])
            // gesto de proteção só parado (andando ele seguiria deslizando)
            if (Math.hypot(fight.me.vx, fight.me.vz) < 0.5 && fight.me.state === "idle") {
              if (clan === "raposa") hero.boxeAct(bow ? "ArDraw" : gun ? "FgFire1" : "RCast", 0.5, 0, bow ? 0.9 : 0.35)
              else if (clan) hero.boxeAct("VPower", 0.5, 0, 0.35)
            }
            if (!smp.shieldUp()) {
              audio.shieldUp()
              sfx.family(strike, "shield")
            }
          }
          break
        }
        case "wave": {
          const w = fight.waves.find((x) => x.id === e.id)
          if (w && av && avReady) {
            avWaves.add(e.id)
            av.mark("slash", "spawn", { at: new Vector3(w.x, 1.05 + hero.height * 0.12, w.z), facing: Math.atan2(w.dx, w.dz), id: e.id })
          } else if (w && waveFx) waveFx.start(e.id, new Vector3(w.x, 1.05 + hero.height * 0.12, w.z), Math.atan2(w.dx, w.dz))
          else if (w) skillFx.wave(e.id, new Vector3(w.x, 1.05, w.z), Math.atan2(w.dx, w.dz))
          break
        }
        case "waveEnd":
          layers.hit({ at: new Vector3(e.x, 1.2, e.z), dir: yawTo(fight.me.x, fight.me.z, e.x, e.z), power: 1, pal })
          if (av && avWaves.delete(e.id)) {
            av.mark("slash", "impact", { at: new Vector3(e.x, 1.05 + hero.height * 0.12, e.z), facing: Math.atan2(e.x - fight.me.x, e.z - fight.me.z), id: e.id })
            if (!av.hasSound("slash", "impact")) smp.slashHit()
          } else if (waveFx) {
            waveFx.end(e.id)
            hits?.hit(new Vector3(e.x, 1.2, e.z), 1, 0)
            smp.slashHit()
          } else skillFx.endWave(e.id, new Vector3(e.x, 1.05, e.z))
          break
        case "shieldEnd":
          tintGoal = 0
          if (av && avOn("shield")) av.mark("shield", "end", { at: new Vector3(fight.me.x, 0, fight.me.z), facing: fight.me.facing })
          else skillFx.shieldOff()
          if (!(av && avOn("shield") && av.hasSound("shield", "end")) && !smp.shieldDown()) audio.shieldDown()
          break
        case "denied":
          if (!smp.denied()) audio.denied()
          deniedFn?.(e.id)
          break
        case "dodge":
          vfx.dust(new Vector3(fight.me.x, 0.15, fight.me.z), 8)
          if (moves) hero.boxeAct(moves.dodge.clip, 0.46, moves.dodge.from, moves.dodge.to)
          else hero.boxeAct("BDodge", 0.46, 0, 0.49)
          if (!smp.dodge()) audio.whoosh()
          break
        case "miss":
          if (e.on === "me") {
            pop(new Vector3(e.x, hero.height * 0.8, e.z), opts.labels?.evade ?? "ESQUIVOU!", "#7CFFB2", 24)
            if (e.auto && !hero.boxeBusy && fight.me.state !== "dodge") {
              if (moves) hero.boxeAct(moves.dodge.clip, 0.36, moves.dodge.from, moves.dodge.to)
              else hero.boxeAct("BDodge", 0.36, 0, 0.49)
            }
          } else pop(new Vector3(e.x, e.y + 2, e.z), opts.labels?.miss ?? "ERROU!", "#E8E2D5", 24)
          if (!(e.on === "me" ? smp.dodge() : smp.miss())) audio.whoosh()
          break
        case "hit":
          if (e.on === "mob") {
            const at = new Vector3(e.x, e.y + 1.3, e.z)
            if (foeLive.get(e.id)?.shield) foeAv(e.id, "shield")?.mark("shield", "hit", { at, facing: yawTo(fight.me.x, fight.me.z, e.x, e.z) })
            // 18/12: a onda do Corte acertou alguém (ela segue até o fim do alcance): a ficha que pede recebe o ponto do acerto
            if (e.src === "skill" && av && avWaves.size && fight.me.skill !== "dash" && av.kit.skills.slash?.hitMark) av.mark("slash", "hit", { at: new Vector3(e.x, e.y, e.z), facing: yawTo(fight.me.x, fight.me.z, e.x, e.z) })
            // combo (2026-11-03): 1º golpe faísca pequena, 2º mais forte, o 3º fecha com explosão curta e tranco
            const chain = !e.src && fight.me.state === "attack" ? fight.me.chain : 0
            counter.hit(e.dmg, e.src === "ult")
            combo++
            bestCombo = Math.max(bestCombo, combo)
            // apresentação 08: com o acerto de personagem, as 4–8 faíscas compridas dele bastam
            if (!hits) {
              burst(sparks, at, (e.heavy ? 40 : 22) + chain * 14)
              burst(ichor, at, (e.heavy ? 18 : 8) + chain * 6)
            }
            // Show na luta: o número na cor de quem bate, nasce grande no impacto e encolhe até o alvo
            if (showHero) {
              const dashDrip = e.src === "skill" && fight.me.state === "skill" && fight.me.skill === "dash" ? av?.kit.skills.dash?.drip : undefined
              if (e.src === "ult") drips.push({ id: e.id, parts: splitDmg(e.dmg), at: at.clone(), wait: 0.25, every: 0.17, left: e.dmg, total: e.dmg, pal, tier: heroTier })
              else if (dashDrip) drips.push({ id: e.id, parts: splitDmg(e.dmg, dashDrip.parts), at: at.clone(), wait: dashDrip.wait, every: dashDrip.every, left: e.dmg, total: e.dmg, pal, tier: heroTier })
              else if (e.src === "skill") showPop(at.add(new Vector3(0, 0.5, 0)), String(e.dmg), pal, "skill", 24, heroTier)
              else showPop(at.add(new Vector3(0, 0.5, 0)), e.rank >= 2 ? `${RANKS[e.rank]} ${e.dmg}` : String(e.dmg), pal, e.rank >= 2 ? "crit" : "basic", RANK_SIZE[e.rank], heroTier)
            } else if (e.src === "ult") pop(at.add(new Vector3(0, 0.7, 0)), String(e.dmg), ULT_NUM, 24, 3)
            else if (e.src === "skill") pop(at.add(new Vector3(0, 0.5, 0)), String(e.dmg), SKILL_NUM, 24, 2)
            else pop(at.add(new Vector3(0, 0.5, 0)), e.rank >= 2 ? `${RANKS[e.rank]} ${e.dmg}` : String(e.dmg), RANK_COLOR[e.rank], RANK_SIZE[e.rank], e.rank)
            // fatia B: o clímax do golpe (núcleo, anel, faíscas para onde empurra, fumaça, poeira, marca)
            // o Poder dono da ficha traz o próprio clímax (a muralha, o raio): sem estrela/núcleo genérico e sem faísca de sangue
            const ownUlt = e.src === "ult" && !!av && avOn("ult") && av.owns("ult")
            {
              const force = e.src === "ult" ? 3 : e.src === "skill" ? 2 : Math.min(3, e.rank + chain + (e.heavy ? 1 : 0))
              if (!ownUlt || e.dead) layers.hit({ at, dir: yawTo(fight.me.x, fight.me.z, e.x, e.z), power: e.dead ? 3 : force, pal, floor: e.y })
              // Show na luta: clarão + fumaça do chão em todo acerto, tremor/parada pela força, escuro no golpe forte (degrau 3)
              if (showHero && burstFx) {
                const sf = e.dead ? 3 : force
                // Poder: vários acertos empilhavam clarão + cruz aditivos até estourar em branco: clarão só no 1º, sem cruz
                const ultAgain = e.src === "ult" && ultFramed
                const bo = burstOf(heroTier)
                burstFx.play({ at, floor: e.y, pal, family: sig?.family ?? null, power: sf, scale: 1, ...bo, flare: bo.flare && !ultAgain, cross: bo.cross && e.src !== "ult" })
                if (e.src === "ult") ultGlow = 2.4
                feel(sf, heroTier)
                if (e.src === "ult" && !ownUlt && !director.playing && layerOn(heroTier, "dim")) showDim.kick({ depth: DIM_POWER, hold: 0.6 })
              }
              const mv = models.get(e.id)
              if (mv) layers.flash(flashMeshes(mv.model.root), pal)
              // quadro de anime: S, nocaute e o 1º acerto do Poder
              // o Poder dono da ficha não tinge a tela (o raio/a muralha é o clímax); nocaute e S seguem
              if (ownUlt ? e.dead : e.rank === 3 || e.dead || (e.src === "ult" && !ultFramed)) animeFrame(pal[2], e.src === "ult")
              if (e.src === "ult") ultFramed = true
            }
            if (ownUlt) {
              // nada aqui: o efeito da ficha já bateu
            } else if (e.src === "ult" && blood) blood.hit(at)
            else if (hits) {
              const force = e.src === "skill" ? 3 : Math.min(3, e.rank + chain)
              hits.hit(at, force, chain)
              if (force >= 2 && !calm) {
                if (!showHero) hitDark = 0.12
              }
            } else if (e.src === "skill") vfx.impact(at, SKILL_COLORS.slash, true, 1.2)
            else if (clan !== "raposa") vfx.impact(at, fxColor, e.heavy, (1 + e.rank * 0.35 + chain * 0.2) * adultK)
            if (chain === 2 && !e.src) {
              if (!hits) vfx.burst(at, SKILL_COLORS.ult)
              shake = Math.max(shake, 0.22)
            }
            const crit = e.rank >= 2 && !e.src
            if (e.rank === 3) {
              if (!hits) vfx.burst(at, fxColor)
              shake = Math.max(shake, 0.3)
            }
            // apresentação 08: pausa escalonada — curta no contato, mais longa no golpe que fecha
            // fatia B: leve 2–3 quadros, pesado 5–6 (quem bate e quem apanha param juntos: é o mundo)
            if (e.src !== "ult" && !calm) hitStop = Math.max(hitStop, e.dead ? 0.14 : e.rank === 3 ? 0.12 : e.heavy ? 0.09 : e.src ? 0.06 : ([0.035, 0.05, 0.08][chain] ?? 0.035))
            // quadro de cor chapada: só no nocaute (2 quadros), no S e no golpe que fecha o combo (1 quadro)
            if (e.src !== "ult") {
              if (e.dead) flat([pal[2], pal[0]], 0.5)
              else if (e.rank === 3 || (chain === 2 && !e.src)) flat([pal[1]], 0.38)
            }
            if (e.dead && !hits) vfx.burst(new Vector3(e.x, e.y + 1.2, e.z), fxColor)
            const hitKind = fight.mobs.find((x) => x.id === e.id)?.kind
            if (!smp.hit(e.heavy, crit)) {
              if (crit) audio.crit()
              audio.punch(e.heavy ? 1 : 0.6, e.heavy)
            }
            if (hitKind && !e.dead) smp.hurt(hitKind)
            shake = Math.max(shake, e.heavy ? 0.18 : 0.08)
            if (e.dead) {
              if (!(hitKind ? smp.death(hitKind) : smp.fall())) audio.fall()
              arena.cheer(1)
              audio.excite(0.9)
            } else arena.cheer(0.35)
          } else if (e.shield && !e.dead) {
            // o escudo segurou: onda no ponto da cúpula virado para quem bateu
            const src = fight.target()
            const dir = src ? new Vector3(src.x - e.x, 0, src.z - e.z).normalize() : new Vector3(0, 0, 1)
            const hr = Math.max(1.35, 0.95 + 0.3 * hero.height)
            if (av && avOn("shield")) av.mark("shield", "hit", { at: new Vector3(e.x + dir.x * hr, hero.height * 0.55, e.z + dir.z * hr), facing: Math.atan2(dir.x, dir.z) })
            else skillFx.shieldHit(new Vector3(e.x + dir.x * hr, hero.height * 0.55, e.z + dir.z * hr))
            layers.hit({ at: new Vector3(e.x + dir.x * hr, hero.height * 0.55, e.z + dir.z * hr), dir: Math.atan2(dir.x, dir.z), power: e.heavy ? 1 : 0, pal, clean: true })
            pop(new Vector3(e.x, 2.1, e.z), String(e.dmg), BLOCK_NUM, 16)
            if (!(av && avOn("shield") && av.hasSound("shield", "hit")) && !smp.took(e.heavy, true)) audio.shieldHit()
            shake = Math.max(shake, 0.06)
          } else {
            const at = new Vector3(e.x, 1.4, e.z)
            counter.hurt()
            combo = 0
            burst(sparks, at, 14)
            if (!showFoe) pop(at.add(new Vector3(0, 0.6, 0)), String(e.dmg), "#FF3B3B", 24)
            vfx.impact(at, foeSigColor ?? VFX_COLORS.dano, e.heavy)
            // fatia B: o golpe do monstro com as cores dele, empurrando para longe dele, e o herói piscando
            {
              const src = fight.mobs.filter((m) => m.hp > 0).reduce<Mob | null>((a, m) => (!a || Math.hypot(m.x - e.x, m.z - e.z) < Math.hypot(a.x - e.x, a.z - e.z) ? m : a), null)
              const fp = foeHitPal(src)
              layers.hit({ at: new Vector3(e.x, hero.height * 0.6, e.z), dir: src ? yawTo(src.x, src.z, e.x, e.z) : fight.me.facing + Math.PI, power: e.dead ? 3 : e.heavy ? 2 : 1, pal: fp })
              // Show na luta (o rival da onda batendo): número na cor do golpe dele, clarão + fumaça no herói, tremor pela força
              if (showFoe && burstFx) {
                const tf = e.dead ? 3 : e.heavy ? 2 : 1
                showPop(at.add(new Vector3(0, 0.6, 0)), String(e.dmg), fp, "taken", 24, foeTier)
                burstFx.play({ at: new Vector3(e.x, hero.height * 0.6, e.z), pal: fp, family: foeSig?.family ?? null, power: tf, scale: Math.max(0.8, hero.height / 1.8), ...burstOf(foeTier) })
                feel(tf, foeTier, true)
              }
              layers.flash(flashMeshes(hero.holder), fp)
              if (e.dead) animeFrame(fp[2])
            }
            if (!calm) hitStop = Math.max(hitStop, e.dead ? 0.14 : e.heavy ? 0.09 : 0.035)
            if (!smp.took(e.heavy, false)) audio.punch(e.heavy ? 1 : 0.5, false)
            shake = Math.max(shake, e.heavy ? 0.32 : 0.16)
            const famFall = e.dead && fam ? famOn({ clip: fam.fall[0], from: 0, to: 1 }) : null
            const famHit = !e.dead && fam ? famOn(e.heavy ? fam.hitHeavy : fam.hit) : null
            if (famFall) hero.boxeAct(famFall.clip, FAM_FALL_DUR, 0, 1, true)
            else if (famHit) hero.boxeAct(famHit.clip, e.heavy ? 0.7 : 0.36, famHit.from, famHit.to)
            else if (moves) {
              if (e.dead) hero.boxeAct(pick(moves.fall), 1.6, 0, 1, true)
              else if (e.heavy) hero.boxeAct(moves.hitHeavy.clip, 0.7, moves.hitHeavy.from, moves.hitHeavy.to)
              else hero.boxeAct(moves.hit.clip, 0.36, moves.hit.from, moves.hit.to)
            } else if (e.dead) hero.boxeAct("BFall", 1.2, 0, 1, true)
            else if (e.heavy) hero.boxeAct("BHit", 0.7, 0, 0.9)
            else hero.boxeAct("BHitLite", 0.32, 0, 0.66)
          }
          break
        case "stagger": {
          // apresentação 08: o monstro perdeu a postura — palavra de estado na cor de quem bateu
          const m = fight.mobs.find((x) => x.id === e.id)
          // sem postura (poise 0) ele cambaleia a cada pancada: palavra só quando a postura QUEBROU
          if (m && m.hp > 0 && m.poise > 0) word(`m${m.id}`, new Vector3(m.x, FOE_H[m.kind] + 0.4, m.z), opts.labels?.stun, pal[3])
          break
        }
        case "evade":
          pop(new Vector3(fight.me.x, 2.2, fight.me.z), "✓", "#7CFFB2", 24)
          break
        // mm3d-72: a personalidade na luta
        case "psycho": {
          const at = new Vector3(fight.me.x, hero.height + 0.9, fight.me.z)
          pop(at, opts.labels?.psycho ?? "PSICOPATA", "#FF2E4D", 40, 3)
          shake = Math.max(shake, 0.35)
          audio.excite(1)
          break
        }
        case "fleeWarn":
          pop(new Vector3(fight.me.x, hero.height + 0.6, fight.me.z), opts.labels?.fleeWarn ?? "Tô com medo dessa luta, vou sair.", "#9FB4FF", 16)
          audio.denied()
          break
        case "mobShield": {
          const m = fight.mobs.find((x) => x.id === e.id)
          if (m) {
            const c = mobColor(m.kind)
            const fav = foeAv(m.id, "shield")
            if (fav) {
              fav.mark("shield", "cast", { at: new Vector3(m.x, 0, m.z), facing: m.facing })
              const fl = foeLive.get(m.id)
              if (fl) fl.shield = true
            } else {
              vfx.ground(new Vector3(m.x, 0, m.z), c, MOBS[m.kind].radius + 1.2, MOB_SHIELD.dur, true)
              vfx.burst(new Vector3(m.x, 1.4, m.z), c)
            }
            word(`m${m.id}`, new Vector3(m.x, FOE_H[m.kind] + 0.4, m.z), opts.labels?.armored, c.edge.toHexString())
            audio.shieldUp()
          }
          break
        }
        // lore v2 D4: o deus chefão trocou de fase — grita, a arena muda e o nome da fase salta
        case "phase": {
          const m = fight.mobs.find((x) => x.id === e.id)
          if (!m) break
          const bp = signatureOf(fight.boss ?? "noctis").pal
          const c = { main: Color3.FromHexString(bp[2]), edge: Color3.FromHexString(bp[3]) }
          vfx.ground(new Vector3(m.x, 0, m.z), c, 4.5, BOSS_ROAR + 0.4, true)
          vfx.burst(new Vector3(m.x, 1.6, m.z), c)
          vfx.impact(new Vector3(m.x, 1.4, m.z), c, true, 2.4)
          // D5: cada deus tem os nomes das próprias fases (Noctis: as luas; Zéphyra: a tempestade)
          const boss = fight.boss ?? "noctis"
          const names = opts.labels?.phases?.[boss] ?? BOSS_PHASE_PT[boss]
          pop(new Vector3(m.x, FOE_H[m.kind] + 0.9, m.z), names[e.phase >= 3 ? 1 : 0], bp[3], 40, 3)
          arena.phase?.(e.phase)
          shake = Math.max(shake, 0.55)
          hitStop = Math.max(hitStop, 0.12)
          if (!smp.roar(boss)) audio.boom()
          audio.excite(1)
          break
        }
        case "end":
          // apresentação 11: a saída espera o poder que encerrou a luta fechar (o clímax não é cortado)
          outro = { win: e.win, wait: OUTRO_LEAD_S, started: false, left: 0 }
          if (!smp.end(e.win)) audio.bell(e.win ? 3 : 1)
          void playSting(e.win ? MUSIC.win : MUSIC.lose)
          if (e.win) {
            arena.cheer(1)
            vfx.burst(new Vector3(fight.me.x, 1.3, fight.me.z), fxColor)
          }
          opts.onEnd?.(e.win)
          break
      }
    }
  }

  // ── laço ─────────────────────────────────────────────────────────────────
  let simClock = 0
  let ran = 0
  let hudAt = 0
  const framedOut = new Set<number>()
  let hudClose = false
  let readyFired = false
  let heroBound = false
  let held = !!opts.hold
  // apresentação 11: entrada (a regra só anda quando o plano de abertura fecha) e saída
  let intro = false
  let combo = 0
  let bestCombo = 0
  let outro: { win: boolean; wait: number; started: boolean; left: number } | null = null
  let curtainFired = false
  const curtain = (win: boolean) => {
    if (curtainFired || disposed) return
    curtainFired = true
    opts.onCurtain?.(win)
  }
  const release = () => {
    if (!intro) return
    intro = false
    held = false
    wantAttack = false
    wantDodge = false
    wantPower = false
    wantSkill.slash = wantSkill.dash = wantSkill.shield = false
    wantJump = false
  }
  const stepOutro = (realDt: number) => {
    if (!outro) return
    const o = outro
    if (!o.started) {
      o.wait -= realDt
      // o roteiro do poder que deu o golpe final segue sozinho até fechar
      if (o.wait > 0 || (director.playing && !calm)) return
      o.started = true
      o.left = o.win ? OUTRO_WIN_S - OUTRO_LEAD_S : OUTRO_LOSE_S - OUTRO_LEAD_S
      if (calm) return
      director.start(outroScript(o.win))
      const ms = o.left * 1000
      const s = toScreen(new Vector3(fight.me.x, hero.height * 0.6, fight.me.z))
      const u = s ? s.x / Math.max(1, layer.clientWidth) : 0.5
      const v = s ? 1 - s.y / Math.max(1, layer.clientHeight) : 0.5
      if (o.win) glitchFrame(layer)
      if (climaxPass) climaxPass.outro(u, v, ms, o.win ? 0.55 : 0.01)
      else {
        grayVeil(layer, ms)
        if (o.win && s) climaxStreaks(layer, s.x, s.y)
      }
      if (o.win) victorySign(layer, opts.victoryText ?? "VITÓRIA", anton.style.fontFamily)
      return
    }
    o.left -= realDt
    if (o.left <= 0) {
      outro = null
      curtain(o.win)
    }
  }
  const frame = (ms: number) => {
    const realDt = Math.min(ms / 1000, 0.1)
    // pausa de impacto: o mundo quase para por um instante no golpe forte
    const slow = hitStop > 0
    hitStop = Math.max(0, hitStop - realDt)
    counter.tick(realDt, director.playing)
    climaxPass?.tick(realDt)
    stepOutro(realDt)
    // câmera lenta: só o ritmo desta luta, que é local e passo a passo (ver abilities/director.ts)
    const pace = slow ? 0.08 : director.scale()
    if (arcAt >= 0 && arcs && arcArgs) {
      // no tempo do jogo: a pausa de impacto segura a fita junto com o gesto
      arcAt -= realDt * pace
      if (arcAt < 0) {
        arcArgs.at = new Vector3(fight.me.x, 0, fight.me.z)
        arcArgs.facing = fight.me.facing
        arcs.play(arcArgs)
        arcArgs = null
      }
    }
    stepTint(realDt)
    showDim.tick(realDt, director.playing)
    if (drips.length) stepDrips(realDt)
    if (ultGlow > 0) {
      ultGlow -= realDt
      showGlow?.scale(ultGlow > 0 ? GLOW_ULT : 1)
    }
    if (hitDark > 0 && !director.playing && !showDim.on) {
      hitDark -= realDt
      setDim(hitDark > 0 ? 0.5 : 1)
    }
    scene.animationTimeScale = pace
    const dt = realDt * pace
    if (!held) simClock += dt
    let steps = 0
    while (ran + DT <= simClock && steps < 8) {
      // quantizada: o aparelho joga exatamente o que o servidor vai re-simular
      const inp = quantizeInput(readInput())
      if (!fight.over) pushFrame(frames, inp)
      wantAttack = false
      wantDodge = false
      wantPower = false
      wantQuit = false
      wantSkill.slash = wantSkill.dash = wantSkill.shield = false
      wantJump = false
      duelBefore()
      fight.step(inp)
      duelAfter()
      onEvents(fight.events)
      ran += DT
      steps++
    }
    if (steps >= 8) ran = simClock
    // a sequência anda no tempo da regra enquanto o poder dura; depois fecha sozinha
    director.update(realDt, fight.me.state === "power" && !fight.over ? fight.me.t : null)
    arena.update(dt)
    audio.tick(dt)

    // jogador
    const p = fight.me
    hero.place(p.x, p.z, p.facing, p.y, 0)
    hero.setAir(p.air)
    const sp = Math.hypot(p.vx, p.vz)
    const tgt = fight.target()
    if (av && avReady) av.motion.feed({ vx: p.vx, vz: p.vz, facing: p.facing, target: tgt ? avTarget.set(tgt.x, hero.height * 0.6, tgt.z) : null, combat: p.hp > 0, still: p.hp <= 0 || hero.boxeHolding })
    const near = !!tgt && Math.hypot(tgt.x - p.x, tgt.z - p.z) < 9
    let base: BoxeBase | null = GUARD
    if (p.state === "win") base = moves ? moves.win : "BWin"
    else if (hoverFight && p.state === "idle" && hero.hasClip("FlyHover") && !(sp > 0.3 && !near)) base = "FlyHover"
    else if (ranged && p.state === "idle" && sp > 0.3) {
      // anda de costas e de lado mirando (o arco só tem o passo para a esquerda)
      const fwd = (p.vx * Math.sin(p.facing) + p.vz * Math.cos(p.facing)) / sp
      const left = (p.vz * Math.sin(p.facing) - p.vx * Math.cos(p.facing)) / sp
      // as arqueiras andam como a raposa (corrida e passo de lado dela), sem andar agachadas
      if (bow) base = "RIdle"
      else base = fwd < -0.5 ? "FgBack" : left > 0.6 ? "FgStrafe2" : left < -0.6 ? "FgStrafe" : sp > 4 ? "FgRun" : "FgWalk"
    } else if (p.state === "idle" && (claws || !near) && sp > 0.3) base = null
    hero.setBoxe(base)
    if (base === GUARD || (bow && base === "RIdle")) {
      const sf = Math.sin(p.facing)
      const cf = Math.cos(p.facing)
      hero.setBoxeMove(p.vx * sf + p.vz * cf, p.vx * cf - p.vz * sf)
    } else hero.setBoxeMove(0, 0)
    hero.animate(dt, base === null ? (sp > 4 ? 2 : 1) : 0, sp)
    if (p.state === "idle" && lastState !== "idle" && p.hp > 0) hero.boxeClear()
    lastState = p.state
    placeSword()
    placeWeapon()
    if (grip?.back) {
      // só o golpe básico usa a arma: na mão durante o golpe e um respiro depois, senão nas costas
      armedLeft = p.state === "attack" && !handOnly ? ARMED_TAIL : Math.max(0, armedLeft - dt)
      grip.onBack = armedLeft <= 0
    }
    if (backGlowT > 0 && weaponRoot) {
      backGlowT = Math.max(0, backGlowT - dt)
      // sobe rápido, segura e apaga no fim
      const u = 1 - backGlowT / backGlowDur
      const k = u < 0.25 ? u / 0.25 : u > 0.75 ? (1 - u) / 0.25 : 1
      for (const m of weaponRoot.getChildMeshes(false)) {
        const mat = m.material
        if (!(mat instanceof PBRMaterial)) continue
        let base = glowBase.get(mat)
        if (!base) glowBase.set(mat, (base = mat.emissiveColor.clone()))
        Color3.LerpToRef(base, glowColor.scale(3), k, mat.emissiveColor)
      }
    }
    const still = !hero.boxeBusy && p.state !== "win" && p.hp > 0
    heroFix.guardWant = still && base === "BGuard" ? 1 : 0
    heroFix.staffWant = still && !ranged && clan === "raposa" && base === GUARD && sp < 0.3 && !grip?.onBack ? 1 : 0
    if (grip) grip.upright = heroFix.staffW
    // pesada parada ou andando: cabeça para a direita, 45° para cima (no golpe volta para a mão da animação)
    if (grip?.aim) {
      // o braço e o pulso vão junto (PoseFix.axe); a pegada só termina o acerto do eixo
      heroFix.axeWant = still && p.state === "idle" && !grip.onBack ? 1 : 0
      heroFix.axeYaw = p.facing
      grip.aimW = heroFix.axeW
      heavyRestAim(p.facing, grip.aim)
    }
    // o personagem Ciborgue carrega a arma como o monstro: cintura, cotovelo em L
    if (gun && kitBody === "ciborgue") {
      heroFix.gunWant = p.hp > 0 && p.state !== "win" && p.state !== "hurt" && p.state !== "down" && p.state !== "dodge" ? 1 : 0
      heroFix.gunYaw = p.facing
      if (grip) {
        grip.front = heroFix.front
        grip.shift = heroFix.gunShift
        grip.level = heroFix.gunW
      }
    }
    // a maga não corta: sem arco; a pedra carrega até o disparo
    heroTrail.active = (p.state === "attack" || (p.state === "skill" && p.skill === "slash") || (!!blood && p.state === "power" && p.t > 0.62 && p.t < POWER.fireAt + 0.1)) && clan !== "raposa"
    if (shotTrail) shotTrail.active = fight.shots.length > 0
    for (const c of clawTrails) c.active = p.state === "attack" || (p.state === "skill" && p.skill === "slash")
    for (const c of handTrails) c.active = p.state === "attack"
    stepKi(dt)
    if (heroStones) {
      heroStones.join = p.state === "power" && !(av && avOn("ult") && av.owns("ult")) ? 1 : 0
      heroStones.update(dt, p.facing, p.x, p.z)
      heroRayLeft = Math.max(0, heroRayLeft - dt)
      if (heroRayLeft > 0 && heroStones.ready) {
        const end = new Vector3(p.x + Math.sin(p.facing) * 9, hero.height * 0.4, p.z + Math.cos(p.facing) * 9)
        heroRay?.fire(heroStones.mid, end, 1.4)
      }
      heroRay?.update(dt)
    }
    if (stone) {
      const node = grip?.root
      let charge = 0
      if (p.state === "attack" && !p.struck) {
        const sw = fight.combo[p.combo]
        charge = Math.min(1, p.t / (sw.hitAt / p.rate))
      }
      stone.set(node && node.isEnabled() ? Vector3.TransformCoordinates(STONE, node.getWorldMatrix()) : null, charge)
    }
    for (const s of fight.shots) {
      const o = shotOff.get(s.id)
      const at = new Vector3(s.x, s.y, s.z)
      if (o) {
        const k = Math.max(0, s.left / o.range)
        at.set(s.x + o.off.x * k, s.y + o.off.y, s.z + o.off.z * k)
        o.at.copyFrom(at)
      }
      if (arrows) arrows.move(s.id, at)
      else vfx.moveShot(s.id, at)
    }
    for (const w of fight.waves) {
      if (av && avWaves.has(w.id)) av.track("slash", w.id, new Vector3(w.x, 1.05 + hero.height * 0.12, w.z))
      else if (waveFx) waveFx.move(w.id, new Vector3(w.x, 1.05 + hero.height * 0.12, w.z))
      else skillFx.moveWave(w.id, new Vector3(w.x, 1.05, w.z))
    }
    const dashing = p.state === "skill" && p.skill === "dash"
    const avDash = av && avOn("dash")
    if (!dashing && wasDashing) {
      if (av && avDash) av.mark("dash", "impact", { at: new Vector3(p.x, 0, p.z), facing: p.facing, aim: nearFoe(p.x, p.z) })
      else skillFx.dashEnd(new Vector3(p.x, 0, p.z))
    }
    wasDashing = dashing
    if (av && avDash) {
      if (dashing) av.track("dash", 0, new Vector3(p.x, 0, p.z))
    } else skillFx.dash(dashing, new Vector3(p.x, 0, p.z))
    // escudo e aura do Poder andam com o corpo
    if (av && avReady) {
      if (p.shieldUntil > 0) av.track("shield", 0, new Vector3(p.x, 0, p.z))
      if (p.state === "power") av.track("ult", 0, new Vector3(p.x, 0, p.z))
    }
    skillFx.update(realDt, new Vector3(p.x, 0, p.z))
    // poder pronto: um sinal curto quando a barra enche e a recarga acabou
    const ready = p.power >= POWER.max && p.cd.ult <= 0
    if (ready && !wasReady && !smp.ready()) audio.ready()
    wasReady = ready
    vfx.update(realDt)
    spirits.update(realDt)

    // monstros
    let danger = false
    let dangerHeavy = false
    for (const m of fight.mobs) {
      const v = models.get(m.id)
      if (!v) continue
      const ddt = Math.max(dt, 1e-3)
      v.speed += (Math.hypot(m.x - v.px, m.z - v.pz) / ddt - v.speed) * Math.min(1, dt * 8)
      v.px = m.x
      v.pz = m.z
      const a = mobAttack(m)
      const warn = m.state === "windup" ? Math.min(1, m.t / Math.max(0.05, m.windup)) : 0
      const cur = m.state === "windup" || m.state === "strike" || m.state === "recover" ? m.attacks[m.atk] : undefined
      const attack = cur ? { id: cur.id, windup: m.windup, active: cur.active, recover: cur.recover } : undefined
      v.model.update(dt, { x: m.x, y: m.y, z: m.z, facing: m.facing, state: m.state, t: m.t, warn, speed: v.speed, attack, weak: m.hp < m.hpMax * 0.3 })
      if (v.trail) {
        v.trail.active = m.state === "strike"
        // o golpe do Brutamontes acerta: brilho ROXO onde cai (pancada/investida) ou à frente (varrida)
        if (m.state === "strike" && v.prev !== "strike" && a) {
          const reach = a.area ? (a.reach ?? 0) : a.range * 0.6
          const at = new Vector3(m.x + Math.sin(m.facing) * reach, 0.2, m.z + Math.cos(m.facing) * reach)
          const purple = foeSigColor ?? VFX_COLORS.brutamontes
          vfx.impact(at, purple, true, a.area ? 1.6 : 1.2)
          if (a.area) vfx.ground(new Vector3(at.x, 0, at.z), purple, a.area, 0.9, true)
          else vfx.burst(new Vector3(at.x, 1.2, at.z), purple)
        }
      }
      // no close do poder quem joga não leva dano: raio e tiro de monstro só estourariam a tela
      const quiet = director.playing
      // D4: garra e salto do chefão de arma de fogo não disparam (o tiro é só de longe)
      const muzzle = !quiet && m.state === "strike" && v.prev !== "strike" && a && !a.leap && a.range >= 5 ? v.model.muzzle() : null
      if (muzzle && a) {
        const far = Math.min(a.range, Math.hypot(p.x - m.x, p.z - m.z))
        fireBeam(v, muzzle, new Vector3(m.x + Math.sin(m.facing) * far, hero.height * 0.55, m.z + Math.cos(m.facing) * far), !!a.heavy)
        if (gunColor) vfx.impact(muzzle, { main: Color3.FromHexString(gunColor.main), edge: Color3.FromHexString(gunColor.edge) }, !!a.heavy)
        audio.whoosh()
      }
      // raios, salto e investida dos monstros (2026-11-06)
      const entered = m.state === "strike" && v.prev !== "strike"
      if (m.state === "windup" && v.prev !== "windup") {
        v.landed = false
        smp.mobWarn(m.kind)
        if (cur?.max) audio.charge(m.windup)
        // mm3d-72: poder de personagem — o nome do poder (o do corpo dele) e o aviso no chão
        if (cur?.skill && cur.skill !== "shield") {
          const c = mobColor(m.kind)
          const name = opts.labels?.foeSkills?.[cur.skill]
          if (name) pop(new Vector3(m.x, FOE_H[m.kind] + 0.5, m.z), name, "#FFE45C", cur.skill === "ult" ? 40 : 24, cur.skill === "ult" ? 3 : 1)
          if (cur.skill === "ult") {
            vfx.ground(new Vector3(m.x, 0, m.z), c, cur.area ?? 4, m.windup + 0.3, true)
            // Show na luta (rival da onda, degrau 3): o mundo baixa enquanto o Poder dele carrega
            if (!quiet && showFoe && layerOn(foeTier, "dim")) showDim.kick({ depth: DIM_POWER, hold: m.windup + 0.6 })
            audio.charge(m.windup)
            // 08/12: Máximo do monstro pelo motor (escudo 3× + selo + aparição): nasce no windup, o contato cai no strike
            const fu = !quiet ? foeAv(m.id, "ult") : null
            const fl = foeLive.get(m.id)
            if (fu && fl) {
              fu.mark("ult", "cast", { at: new Vector3(m.x, 0, m.z), facing: m.facing, aim: new Vector3(p.x, 0, p.z) })
              fl.ult = 0
            }
          } else vfx.ground(new Vector3(m.x, 0, m.z), c, 1.6, m.windup, false)
        }
      }
      if (entered && !quiet) smp.mobStrike(m.kind)
      if (entered && !quiet && foeSig?.piece && (a?.heavy || cur?.skill === "ult") && !(cur?.skill === "ult" && (foeLive.get(m.id)?.ult ?? -1) >= 0)) {
        const from = new Vector3(m.x, 0, m.z)
        // passa do herói: a peça corre por baixo dele e aparece atrás, fora do corpo do monstro
        const reach = Math.max(5, Math.hypot(p.x - m.x, p.z - m.z) + 3)
        const to = new Vector3(m.x + Math.sin(m.facing) * reach, 0, m.z + Math.cos(m.facing) * reach)
        elements.play(foeSig.piece, { from, to, pal: foeSig.pal, power: cur?.skill === "ult" ? 1 : 0.5, height: FOE_H[m.kind], grow: foeTier.all })
      }
      const fl = foeLive.get(m.id)
      const fSlash = entered && !quiet && cur?.skill === "slash" ? foeAv(m.id, "slash") : null
      const fDash = entered && !quiet && cur?.skill === "dash" ? foeAv(m.id, "dash") : null
      const fUlt = entered && !quiet && cur?.skill === "ult" && fl && fl.ult >= 0 ? foeAv(m.id, "ult") : null
      if (fl && fSlash && cur) {
        const sx = Math.sin(m.facing)
        const sz = Math.cos(m.facing)
        const y = FOE_H[m.kind] * 0.45
        const from = new Vector3(m.x + sx * 0.6, y, m.z + sz * 0.6)
        const to = new Vector3(m.x + sx * cur.range, y, m.z + sz * cur.range)
        fSlash.mark("slash", "cast", { at: new Vector3(m.x, 0, m.z), facing: m.facing })
        fSlash.mark("slash", "spawn", { at: from, facing: m.facing, id: 9000 + m.id })
        fl.slash = { from, to, t: 0, dur: Math.max(0.12, cur.active) }
        audio.slash()
      }
      if (fl && fDash) {
        fDash.mark("dash", "cast", { at: new Vector3(m.x, 0, m.z), facing: m.facing })
        fl.dash = true
        audio.dash()
      }
      if (fUlt) {
        fUlt.mark("ult", "impact", { at: new Vector3(m.x, 0, m.z), facing: m.facing })
        shake = Math.max(shake, 0.45)
        audio.boom()
      }
      // golpe forte comum: as peças do monstro brotam onde ele bate (o eco do Corte), por cima do clarão de sempre
      if (entered && !quiet && a?.heavy && !cur?.skill) {
        const fh = foeAv(m.id, "slash")
        if (fh) {
          const reach = a.area ? (a.reach ?? 0) : a.range * 0.6
          const at = new Vector3(m.x + Math.sin(m.facing) * reach, FOE_H[m.kind] * 0.4, m.z + Math.cos(m.facing) * reach)
          fh.mark("slash", "cast", { at, facing: m.facing })
          fh.mark("slash", "impact", { at, facing: m.facing })
        }
      }
      if (fl) {
        // o Máximo do monstro anda no relógio da regra: windup inteiro = os 0,85 s até o contato; depois, tempo real
        if (fl.ult >= 0) {
          const fu = foeAv(m.id, "ult")
          if (m.state === "windup" && cur?.skill === "ult") fl.ult = Math.min(0.85, (m.t / Math.max(0.05, m.windup)) * 0.85)
          else fl.ult += dt
          fu?.clock("ult", fl.ult)
          if (!fu || fl.ult > 2 || m.state === "dead") fl.ult = -1
        }
        if (fl.slash) {
          const sl = fl.slash
          sl.t += dt
          const u = Math.min(1, sl.t / sl.dur)
          const at = Vector3.Lerp(sl.from, sl.to, u)
          const fs = foeAv(m.id, "slash")
          fs?.track("slash", 9000 + m.id, at)
          if (u >= 1 || m.state === "dead") {
            fs?.mark("slash", "impact", { at, facing: m.facing, id: 9000 + m.id })
            fl.slash = null
          }
        }
        if (fl.dash) {
          const fd = foeAv(m.id, "dash")
          fd?.track("dash", 0, new Vector3(m.x, 0, m.z))
          if (m.state !== "strike") {
            fd?.mark("dash", "impact", { at: new Vector3(m.x, 0, m.z), facing: m.facing })
            fl.dash = false
          }
        }
        if (fl.shield) {
          const fs = foeAv(m.id, "shield")
          fs?.track("shield", 0, new Vector3(m.x, 0, m.z))
          if (m.shieldUntil <= fight.time || m.state === "dead") {
            fs?.mark("shield", "end", { at: new Vector3(m.x, 0, m.z), facing: m.facing })
            fl.shield = false
          }
        }
      }
      if (entered && cur?.skill && !quiet && !fSlash && !fDash && !fUlt) {
        const c = mobColor(m.kind)
        const sx = Math.sin(m.facing)
        const sz = Math.cos(m.facing)
        if (cur.skill === "slash") {
          for (let i = 1; i <= 4; i++) vfx.impact(new Vector3(m.x + sx * cur.range * (i / 4), 1.1, m.z + sz * cur.range * (i / 4)), c, i === 4, 1.1)
          audio.slash()
        } else if (cur.skill === "dash") {
          vfx.dust(new Vector3(m.x, 0.15, m.z), 16)
          vfx.impact(new Vector3(m.x, 1, m.z), c, false, 1.2)
          audio.dash()
        } else if (cur.skill === "ult") {
          vfx.burst(new Vector3(m.x, 1.4, m.z), c)
          vfx.impact(new Vector3(m.x, 0.4, m.z), c, true, 2.2)
          vfx.ground(new Vector3(m.x, 0, m.z), c, cur.area ?? 4, 0.8, true)
          shake = Math.max(shake, 0.45)
          audio.boom()
        }
      }
      if (a && m.state === "strike" && !quiet) {
        const sx = Math.sin(m.facing)
        const sz = Math.cos(m.facing)
        const dx = p.x - m.x
        const dz = p.z - m.z
        const along = dx * sx + dz * sz
        const onLine = along > 0 && !!a.line && Math.abs(dx * sz - dz * sx) <= a.line + 0.5
        const far = onLine ? Math.min(a.range, along) : a.range
        const end = new Vector3(m.x + sx * far, hero.height * 0.55, m.z + sz * far)
        const stones = v.model.floatStones
        if (a.id === "zap" && stones?.ready) {
          stones.mouths.forEach((from, i) => v.rays[i]?.fire(from, end, 0.34, 0.16))
          if (entered) {
            vfx.impact(end, VFX_COLORS.golem, false)
            audio.whoosh()
          }
        } else if (a.flow && stones?.ready) {
          v.rays[0]?.fire(stones.mid, end, 1.6)
          v.fxAt -= dt
          if (v.fxAt <= 0) {
            v.fxAt = 0.2
            vfx.impact(end, VFX_COLORS.golem, false, 0.55)
            shake = Math.max(shake, 0.07)
          }
          if (entered) audio.boom()
        } else if (a.id === "gale" || a.id === "boltRush") {
          // lore v2 D5: Zéphyra — a rajada reta que sai da lâmina e o rastro de raio do avanço (paleta dela)
          const zp = signatureOf("zephyra").pal
          const zc = { main: Color3.FromHexString(zp[2]), edge: Color3.FromHexString(zp[3]) }
          if (entered && a.id === "gale") {
            for (let i = 1; i <= 5; i++) vfx.impact(new Vector3(m.x + sx * far * (i / 5), 1.2, m.z + sz * far * (i / 5)), zc, i === 5, 1.2)
            shake = Math.max(shake, 0.18)
            audio.whoosh()
          }
          if (a.id === "boltRush") {
            v.fxAt -= dt
            if (entered || v.fxAt <= 0) {
              v.fxAt = 0.08
              vfx.impact(new Vector3(m.x, 1, m.z), zc, false, 0.9)
              vfx.dust(new Vector3(m.x, 0.15, m.z), 6)
            }
            if (entered) audio.dash()
          }
        } else if (a.id === "bannerLance" || a.id === "lionCharge") {
          // Varkos: a brasa da bandeira que corre reta pela lança e o rastro de fogo da investida (paleta dele)
          const vp = signatureOf("varkos").pal
          const vc = { main: Color3.FromHexString(vp[2]), edge: Color3.FromHexString(vp[3]) }
          if (entered && a.id === "bannerLance") {
            for (let i = 1; i <= 6; i++) vfx.impact(new Vector3(m.x + sx * far * (i / 6), 1.3, m.z + sz * far * (i / 6)), vc, i === 6, 1.25)
            shake = Math.max(shake, 0.2)
            audio.whoosh()
          }
          if (a.id === "lionCharge") {
            v.fxAt -= dt
            if (entered || v.fxAt <= 0) {
              v.fxAt = 0.07
              vfx.impact(new Vector3(m.x, 1, m.z), vc, false, 1)
              vfx.dust(new Vector3(m.x, 0.15, m.z), 7)
            }
            if (entered) audio.dash()
          }
        } else if (a.id === "breath") {
          const mouth = v.model.wolfMouth()
          if (mouth) v.rays[0]?.fire(mouth, end, 0.38, 0.16)
          if (entered) {
            vfx.impact(end, foeSigColor ?? VFX_COLORS.brutamontes, false)
            audio.whoosh()
          }
        }
        if (a.leap && !v.landed && m.t >= a.active * 0.75) {
          v.landed = true
          const c = foeSigColor ?? (m.kind === "stone" ? VFX_COLORS.golem : VFX_COLORS.brutamontes)
          vfx.ground(new Vector3(m.x, 0, m.z), c, a.range, 0.7, false)
          vfx.impact(new Vector3(m.x, 0.3, m.z), c, true, m.kind === "stone" ? 1.6 : 1.1)
          vfx.dust(new Vector3(m.x, 0.15, m.z), 14)
          shake = Math.max(shake, m.kind === "stone" ? 0.3 : 0.14)
          audio.punch(1, true)
        }
      }
      for (const r of v.rays) r.update(dt)
      for (const c of v.claws) c.active = m.state === "strike"
      const rushing = cur?.id === "rush" && (m.state === "windup" || m.state === "strike")
      v.model.wolfGlow(rushing ? 1 : 0, dt)
      if (v.dash) v.dash.active = rushing && m.state === "strike"
      if (v.beam && v.beamLife > 0) {
        v.beamLife -= dt
        if (v.beamLife <= 0) v.beam.setEnabled(false)
      }
      v.prev = m.state
      // aviso no chão: área = onde vai cair; cone = à frente do monstro; tiro = a linha dele
      if (a && m.state === "windup") {
        danger = true
        const line = !a.area && !a.leap && (m.engage > 5 || !!a.line || !!a.ram)
        // o salto marca onde vai pousar
        const hop = a.leap ? Math.max(0, Math.hypot(p.x - m.x, p.z - m.z) - MOBS[m.kind].radius - 0.95) : 0
        const reach = a.area ? (a.reach ?? 0) : a.leap ? hop : line ? a.range / 2 : a.range / 2 + MOBS[m.kind].radius * 0.5
        const r = a.area ? a.area : a.leap ? a.range : Math.max(0.9, a.range * 0.65)
        v.warn.setEnabled(true)
        v.warn.position.set(m.x + Math.sin(m.facing) * reach, 0.03, m.z + Math.cos(m.facing) * reach)
        v.warn.rotation.y = line ? m.facing : 0
        const k = 0.35 + 0.65 * warn
        if (line) v.warn.scaling.set((a.line ? a.line + 0.5 : a.heavy ? 1.3 : 0.9) * k, (a.ram ? a.lunge * a.active : a.range) / 2, 1)
        else v.warn.scaling.set(r * k, r * k, 1)
        const pulse = 0.55 + 0.45 * Math.sin(m.t * 20) * warn
        if (a.heavy) {
          // apresentação 08: a cor exclusiva do golpe pesado e a linha até quem joga (nasce fina, engrossa)
          dangerHeavy = true
          v.warn.material = warnHeavyMat
          warnHeavyMat.alpha = pulse
          const dx = p.x - m.x
          const dz = p.z - m.z
          const d = Math.hypot(dx, dz)
          v.line.setEnabled(d > 0.5)
          v.line.position.set((m.x + p.x) / 2, 0.05, (m.z + p.z) / 2)
          v.line.rotation.y = Math.atan2(dx, dz)
          v.line.scaling.set(0.04 + 0.1 * warn, 1, d)
          warnLineMat.alpha = 0.35 + 0.55 * warn
        } else {
          v.warn.material = warnMat
          warnMat.alpha = pulse
          v.line.setEnabled(false)
        }
      } else {
        v.warn.setEnabled(false)
        v.line.setEnabled(false)
      }
    }

    // câmera: atrás do jogador, olhando para o alvo
    if (tgt && p.state !== "win") camYaw += angDiff(Math.atan2(tgt.x - p.x, tgt.z - p.z), camYaw) * Math.min(1, dt * 3.5)
    // celular em pé (2026-11-03): mais longe e mais alto, como no Jetpack
    const tallK = tallness(scene)
    // poder máximo: aproxima um pouco na carga (sem tirar o controle)
    ultZoom += ((p.state === "power" && p.t < POWER.fireAt && !blood ? 0.82 : 1) - ultZoom) * Math.min(1, dt * 4)
    const want = CAM_DIST * (1 + 0.85 * tallK) * ultZoom
    // a câmera não sai do chão de luta (atrás dele ficam o portão e a arquibancada,
    // que tampavam a tela): o que faltar de distância vira ângulo de visão.
    const bx = -Math.sin(camYaw)
    const bz = -Math.cos(camYaw)
    const pb = p.x * bx + p.z * bz
    const inside = Math.max(2.5, -pb + Math.sqrt(Math.max(0, pb * pb - (p.x * p.x + p.z * p.z) + CAM_R * CAM_R)))
    const camD = Math.min(want, inside)
    baseFov += (Math.min(1.35, 2 * Math.atan(Math.tan(FOV / 2) * (want / camD))) - baseFov) * Math.min(1, dt * 6)
    const wantPos = new Vector3(p.x + bx * camD, CAM_H * (1 + 0.3 * tallK), p.z + bz * camD)
    camPos.addInPlace(wantPos.subtract(camPos).scale(Math.min(1, dt * 6)))
    const lookAt = tgt ? new Vector3((p.x * 2 + tgt.x) / 3, 1.2 + tgt.y * 0.3, (p.z * 2 + tgt.z) / 3) : new Vector3(p.x + Math.sin(camYaw) * 3, 1.2, p.z + Math.cos(camYaw) * 3)
    camLook.addInPlace(lookAt.subtract(camLook).scale(Math.min(1, dt * 6)))
    // fatia B: tremor por trauma² — o número de cada golpe é o trauma (0–1); a câmera anda por um
    // ruído suave × trauma², então golpe leve quase não treme e o pesado treme forte, sem chiado
    shake = Math.max(0, shake - dt * 1.4)
    const trauma = Math.min(1, shake * 1.25)
    const amp = trauma * trauma * 0.85
    shakeClock += realDt
    const sx = amp * (Math.sin(shakeClock * 53) * 0.6 + Math.sin(shakeClock * 97 + 1.3) * 0.4)
    const sy = amp * (Math.sin(shakeClock * 61 + 0.7) * 0.6 + Math.sin(shakeClock * 89 + 2.1) * 0.4)
    // a habilidade mistura o enquadramento dela por cima; sem habilidade sai a câmera do jogo
    const view = calm ? { pos: camPos, look: camLook, fov: baseFov } : director.view(camPos, camLook, baseFov, realDt)
    cam.fov = view.fov
    cam.position.set(view.pos.x + sx, view.pos.y + sy, view.pos.z)
    cam.setTarget(view.look)
    // laboratório (harness): câmera parada de perto para as fotos dos efeitos
    if (labView) {
      cam.position.copyFrom(labView.pos)
      cam.setTarget(labView.look)
    }
    // apresentação 09: no close e no recuo, monstro entre a câmera e quem joga sai de quadro
    // (o fundo está apagado; volta assim que a câmera passa)
    if (director.framing) {
      const ax = cam.position.x
      const az = cam.position.z
      const dx = p.x - ax
      const dz = p.z - az
      const len2 = Math.max(1e-6, dx * dx + dz * dz)
      for (const [id, v] of models) {
        const rp = v.model.root.position
        const u = Math.max(0, Math.min(1, ((rp.x - ax) * dx + (rp.z - az) * dz) / len2))
        const gap = Math.hypot(rp.x - (ax + dx * u), rp.z - (az + dz * u))
        const block = gap < 1.3 && u < 0.92
        if (block && !framedOut.has(id)) {
          framedOut.add(id)
          v.model.setVisible(false)
        } else if (!block && framedOut.has(id)) {
          framedOut.delete(id)
          v.model.setVisible(true)
        }
      }
    } else if (framedOut.size) {
      for (const id of framedOut) models.get(id)?.model.setVisible(true)
      framedOut.clear()
    }

    hudAt -= dt
    // o fim do close avisa a HUD na hora (em câmera lenta 0,1 s de jogo são ~0,3 s de tela)
    if (director.closeUp !== hudClose) {
      hudClose = director.closeUp
      hudAt = 0
    }
    if (hudAt <= 0) {
      hudAt = 0.1
      opts.onHud?.({
        hp: p.hp,
        hpMax: p.hpMax,
        stam: p.stam,
        power: p.power,
        mobs: fight.mobs.map((m) => ({ id: m.id, kind: m.kind, hp: Math.min(m.hpMax, m.hp + dripLeft(m.id)), hpMax: m.hpMax })),
        over: fight.over ? { win: fight.over.win } : null,
        danger,
        dangerHeavy,
        casting: p.state === "power" ? "ult" : p.state === "skill" ? p.skill : null,
        locked: p.state === "down" || p.state === "win" || p.hp <= 0,
        cd: { ...p.cd },
        shield: Math.max(0, p.shieldUntil - fight.time),
        cinema: !calm && director.closeUp,
        live: !held,
      })
    }
    governor.tick(ms)
    // a luz do apagão só pega no corpo e na arma: liga quando os dois existem
    if (blood && !heroBound && hero.hasAvatar && (grip || claws || stoneHero || !(clan || brute))) {
      heroBound = true
      blood.bind([...hero.bodyMeshes, ...(grip?.root.getChildMeshes(false) ?? [])])
    }
    if (!readyFired && hero.hasAvatar) {
      readyFired = true
      opts.onReady?.()
    }
  }

  const readyTimer = setTimeout(() => {
    if (!readyFired && !disposed) {
      readyFired = true
      opts.onReady?.()
    }
  }, 6000)

  const lost = engine.onContextLostObservable.add(() => {
    probeNote("context-lost")
    opts.onError?.("context-lost")
  })
  let lastFrame = performance.now()
  engine.runRenderLoop(() => {
    if (disposed) return
    const t = performance.now()
    if (capMs && t - lastFrame < capMs - 3) return
    const ms = t - lastFrame
    lastFrame = t
    frame(ms)
    scene.render()
  })
  const ro = new ResizeObserver(() => {
    if (!disposed) engine.resize()
  })
  ro.observe(canvas)

  // conferência (harness)
  const w = window as unknown as Record<string, unknown>
  w.__laminas = () => ({ me: { ...fight.me }, mobs: fight.mobs.map((m) => ({ ...m })), over: fight.over, ready: readyFired, sword: sword.position.clone(), hand: hero.bonePosition(HAND), gloves: heroGloves?.at() ?? null })
  w.__laminasScene = scene
  // Show na luta: o harness lê o degrau e fotografa o escuro sem depender do relógio do golpe
  w.__laminasShow = { on: showHero, foe: showFoe, power: heroPower, growth: () => heroGrowth, tier: () => heroTier, dim: (depth: number, hold: number) => showDim.kick({ depth, hold }) }
  // só no harness (desenvolvimento): enche a barra do poder
  if (process.env.NODE_ENV !== "production") {
    w.__laminasFill = () => (fight.me.power = POWER.max)
    w.__laminasRank = (r: Rank | null) => (fight.forceRank = r)
    // D4: põe a vida do chefão numa fração e deixa a regra trocar a fase (fotos das fases)
    w.__laminasBossPhase = (frac: number) => {
      const m = fight.mobs[0]
      if (!m || !fight.boss) return false
      m.hp = Math.max(1, Math.round(m.hpMax * frac))
      const before = fight.events
      fight.events = []
      const ok = (fight as unknown as { bossPhase: (x: typeof m) => boolean }).bossPhase(m)
      const evs = fight.events
      fight.events = before
      onEvents(evs)
      return ok
    }
    // laboratório de habilidades (harness/ability-lab.js)
    w.__laminasAbility = {
      tune: FX_TUNE,
      director,
      /** Só a sequência, sem luta: do segundo `from` até `until` do tempo da regra. */
      preview: (from = 0, until = Infinity) => blood && director.start(blood.script(), from, until),
      stats: () => ({ fx: fxStage.stats(), meshes: scene.getActiveMeshes().length, fps: engine.getFps(), playing: director.playing, t: director.position, pace: director.scale(), close: director.closeUp, climax: !!climaxPass?.on, cam: [cam.position.x, cam.position.y, cam.position.z], me: [fight.me.x, fight.me.z] }),
      replay: () => replayFight({ ...opts.setup, seed, style: mage ? "mage" : undefined }, frames),
      now: () => ({ over: fight.over, mobs: fight.mobs.map((m) => m.hp), hp: fight.me.hp, time: fight.time }),
      /** lv2-B1: o Corte da família solto num ponto (foto de lado, sem a regra). */
      wave: waveFx,
      style: strike,
      /** Fatia B: as camadas do golpe soltas num ponto (fotos de perto, sem a regra). */
      layers: {
        hit: (x: number, y: number, z: number, power: number, dir = 0, foe = false) => {
          const m = fight.mobs[0]
          const p = foe ? foeHitPal(m ?? null) : pal
          layers.hit({ at: new Vector3(x, y, z), dir, power, pal: p })
          const mv = m ? models.get(m.id) : null
          if (mv) layers.flash(flashMeshes(foe ? hero.holder : mv.model.root), p)
          if (power >= 3) animeFrame(p[2])
          shake = Math.max(shake, [0.08, 0.16, 0.3, 0.5][power] ?? 0.1)
        },
        charge: (dur = 0.4) => layers.charge({ at: heroTip, dur, pal, power: 2 }),
        freeze: (s: number) => (hitStop = s),
      },
      /** Câmera de 3/4, de perto, olhando o meio entre quem joga e o ponto da peça (null = a do jogo). */
      cam: (on: boolean, side = 1, dist = 7.5, high = 3.6) => {
        if (!on) return (labView = null)
        const m = fight.mobs[0]
        const f = m ? Math.atan2(m.x - fight.me.x, m.z - fight.me.z) : fight.me.facing
        const mid = new Vector3(fight.me.x + Math.sin(f) * 3, 1, fight.me.z + Math.cos(f) * 3)
        const sx = Math.cos(f) * side
        const sz = -Math.sin(f) * side
        labView = { pos: new Vector3(mid.x + sx * dist - Math.sin(f) * 2.5, high, mid.z + sz * dist - Math.cos(f) * 2.5), look: mid }
      },
      /** Fatia C: uma peça por elemento, de quem joga até o monstro. */
      piece: (kind: ElementPiece, power = 1, foe = false) => {
        const m = fight.mobs[0]
        const me = new Vector3(fight.me.x, 0, fight.me.z)
        const f = m ? Math.atan2(m.x - me.x, m.z - me.z) : fight.me.facing
        const tg = me.add(new Vector3(Math.sin(f) * 6, 0, Math.cos(f) * 6))
        elements.warm(kind)
        elements.play(kind, { from: foe ? tg : me, to: foe ? me : tg, pal: foe ? foeHitPal(m ?? null) : pal, power, height: hero.height, grow: foe ? foeTier.all : heroTier.all })
      },
    }
    // placa de luta (2026-11-02): põe vida/fôlego e a fração de vida dos inimigos
    w.__laminasVitals = (hp: number, stam: number, mobFrac?: number) => {
      fight.me.hp = hp
      fight.me.stam = stam
      if (mobFrac !== undefined) for (const m of fight.mobs) m.hp = Math.round(m.hpMax * mobFrac)
    }
  }

  return {
    begin: () => {
      duel?.ready(fight.me.hpMax)
      audio.whoosh()
      wantAttack = false
      wantDodge = false
      wantPower = false
      wantSkill.slash = wantSkill.dash = wantSkill.shield = false
      wantJump = false
      // apresentação 11: chicote + plano de abertura; a regra anda quando ele fecha (ou no toque)
      if (calm || intro || !held) {
        held = false
        return
      }
      intro = true
      director.start(introScript(tallness(scene) > 0.5, release))
      whipStreaks(layer, tallness(scene) > 0.5 ? -1 : 1)
    },
    skipIntro: () => {
      if (intro) director.cancel()
    },
    summary: () => ({ time: fight.over?.at ?? fight.time, combo: bestCombo, hp: Math.max(0, fight.me.hp) / Math.max(1, fight.me.hpMax) }),
    sheet: () => ({
      me: { hp: fight.me.hpMax, ...fight.rate },
      foe: { hp: fight.mobs.reduce((a, x) => a + x.hpMax, 0), ...fight.mobs[0].rate },
      count: fight.mobs.length,
    }),
    setMuted(m) {
      audio.setMuted(m)
    },
    setJoystick(x, y) {
      stick.x = x
      stick.y = y
    },
    attack,
    dodge,
    power,
    skill,
    jump,
    quit,
    onDenied: (fn) => {
      deniedFn = fn
    },
    setGrowth,
    setStats: (st) => {
      // com ticket os atributos são os do servidor (a gravação depende deles)
      if (!opts.kit) fight.setStats(st)
    },
    frames: () => frames,
    dispose() {
      if (disposed) return
      disposed = true
      musicSnd.dispose()
      clearTimeout(readyTimer)
      engine.onContextLostObservable.remove(lost)
      ro.disconnect()
      engine.stopRenderLoop()
      window.removeEventListener("keydown", kd)
      window.removeEventListener("keyup", ku)
      window.removeEventListener("blur", blur)
      canvas.removeEventListener("pointerdown", click)
      canvas.removeEventListener("contextmenu", noMenu)
      director.dispose()
      climaxPass?.dispose()
      blood?.dispose()
      waveFx?.dispose()
      showDim.stop()
      showGlow?.dispose()
      fxStage.dispose()
      layer.remove()
      delete w.__laminas
      delete w.__laminasScene
      delete w.__laminasShow
      delete w.__laminasFill
      delete w.__laminasRank
      delete w.__laminasAbility
      audio.dispose()
      sparks.dispose()
      ichor.dispose()
      dotTex.dispose()
      for (const v of models.values()) {
        v.model.dispose()
        v.warn.dispose()
        v.line.dispose()
        v.beam?.dispose()
        for (const r of v.rays) r.dispose()
      }
      warnMat.dispose()
      warnHeavyMat.dispose()
      warnLineMat.dispose()
      warnTex.dispose()
      warnHeavyTex.dispose()
      heroGloves?.dispose()
      heroStones?.dispose()
      heroRay?.dispose()
      for (const m of swordParts) m.dispose()
      sword.dispose()
      for (const m of Object.values(swordMats)) m.dispose()
      decoration?.dispose()
      awakening?.()
      grip?.dispose()
      shieldGrip?.dispose()
      arrows?.dispose()
      heroFix.dispose()
      spirits.dispose()
      skillFx.dispose()
      avGone = true
      av?.dispose()
      for (const f of foeAvs.values()) f.av.dispose()
      foeAvs.clear()
      vfx.dispose()
      hero.dispose()
      lib.dispose()
      arena.dispose()
      shadowMat.dispose()
      cam.dispose()
      scene.dispose()
      releaseEngine(engine)
      unlive()
    },
  }
}
