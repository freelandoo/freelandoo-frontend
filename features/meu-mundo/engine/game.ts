// features/meu-mundo/engine/game.ts
//
// Ciclo de vida do Meu Mundo 3D: cria o motor, monta o bairro (ou o Centro da
// cidade, mm3d-17 — mesma física, mesma rede, outro mundo), conecta à sala,
// roda UM laço de renderização e, ao sair, desmonta tudo que criou.
//
// Esta peça não sabe nada de React nem da Freelandoo: recebe um canvas, o
// payload do bairro e callbacks. É isso que permite levar as regras do jogo
// para um aplicativo depois sem reescrever o mundo.
//
// ═══ O QUE O DESCARTE GARANTE ═══
// Ao sair: a conexão é encerrada (e reconexões pendentes canceladas), o laço
// para, os ouvintes saem (um AbortController só), o observador de tamanho
// desconecta, avatares, animações, texturas, a cena e o motor são descartados
// e nenhum callback é chamado depois disso. `liveGames()` conta quantas
// instâncias estão de pé — entrar e sair várias vezes deixa zero ou um.

import { Engine } from "@babylonjs/core/Engines/engine"
import { Scene } from "@babylonjs/core/scene"
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture"
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight"
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight"
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"
import { TargetCamera } from "@babylonjs/core/Cameras/targetCamera"
import { SceneInstrumentation } from "@babylonjs/core/Instrumentation/sceneInstrumentation"
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color"
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector"
import { buildWorld } from "./world"
import { buildCenterWorld, centerSignNames, type CenterLabels } from "./center-world"
import { CenterMobs } from "./center-mobs"
import { CharShadows, isSceneryMesh } from "./char-shadows"
import { SceneBloom, wantsSceneBloom } from "./bloom-cena"
import { setMonsterSkinMax } from "../laminas/engine/monster-view"
import { NpcIdle } from "./npc-idle"
import { HeadLook } from "./head-look"
import { npcIdleStyle } from "./my-idle"
import { Character, LocalPlayer, RemotePlayer } from "./player"
import { emitBanter, placeTopic, sightEvents } from "../banter"
import { GOD_BODIES, MONSTER_BODIES, TALL_NAMES } from "../gods"
import { AvatarLibrary } from "./avatars"
import { FollowCamera } from "./camera"
import { PlayerSelection, type PlayerTap } from "./player-select"
import { NetClient, type NetCallbacks } from "./net"
import { StatueGlow, isStatueGod } from "./statue-glow"
import { brasiliaHour } from "./steampunk/atmosphere"
import { MOTION, RIDE_KINDS, kindOfId, lerpAngle, paceSpeeds, type Intent, type MoveState, type RideKind } from "./motion"
import { CarFleet, type CarPose } from "./cars"
import { placeRider } from "./ride"
import { STEP, MAX_STEPS, IDLE_DRIVE, createVehicle, stepVehicle, paramsFor, sanitizeTuning, type DriveInput, type Tuning, type VehicleState } from "./vehicle"
import { CarReconciler, DRIVE_EVERY, quantizeDrive, sameDrive } from "./car-sync"
import { ResolutionGovernor, resolveQuality, type QualityChoice, type QualityProfile } from "./quality"
import { PowerSurge } from "./power-surge"
import { attachInput, clearInput, createInputState, driveAxis, moveAxis, wantsRun, type InputState } from "./input"
import {
  BODY_IDS,
  type BodyId,
  type CenterPayload,
  type GameStats,
  type HouseVisual,
  type Interactable,
  type MultiplayerSession,
  type NeighborhoodPayload,
  type NetStatus,
  type StatueWire,
} from "../types"
import { bodyStride, myHeight, setMyHeight } from "../heights"
import { setScreenAnchor } from "./screen-anchor"
import { GainPillar, setGainFx } from "./gain-pillar"
import { bairroMapModel, centerMapModel, setCityMap } from "./city-map"
import { GuidePath } from "./guide-path"
import { corridorIntent } from "./guide-corridor"
import { needsTalk, onNpcMarks } from "../npc-marks"
import { FOOD_PLACES } from "../guide"
import { clearGuideStatus, getGuide, reportGuide, sceneOf, type GuideSpec } from "./guide-target"
import { AMB, MUSIC, createFootsteps, hoodMusic, isNightHour, sceneSound } from "./audio"
import { releaseEngine, tuneEngine } from "./gpu-life"

let live = 0
export const liveGames = () => live

/**
 * Conta mais um jogo vivo (bairro OU interior) e devolve a função que o
 * desconta. `window.__mmLiveGames()` confere que trocar de ambiente não
 * acumula motores: o número fica em 0 ou 1.
 */
export function liveGamesBump() {
  live++
  ;(window as unknown as { __mmLiveGames?: () => number }).__mmLiveGames = liveGames
  let done = false
  return () => {
    if (done) return
    done = true
    live--
  }
}
liveGamesBump.count = liveGames

/** O que sobra da rua enquanto a pessoa está em outro ambiente (ui/offstage.ts). */
export interface ParkedGame {
  net: NetClient
  at: { x: number; z: number; facing: number }
  body: BodyId
  look: string
  tune: Tuning | null
}

export interface GameOptions {
  canvas: HTMLCanvasElement
  /** A rua voltando: a mesma sala, sem conectar de novo. */
  parked?: ParkedGame | null
  /** Rua de um bairro ou o Centro da cidade (mm3d-17). */
  payload: NeighborhoodPayload | CenterPayload
  exitLabel: string
  /** Centro: nomes já traduzidos para os letreiros. */
  centerLabels?: CenterLabels
  /** Bairro: nomes do mapa (mm3d-60r) já traduzidos. */
  mapLabels?: { home: string; plaza: string }
  /** 02/12: nome de cada NPC (amarelo, em cima dele) já traduzido. */
  npcName?: (id: string) => string
  /** Teto da resolução interna (pixels de tela por pixel CSS). */
  maxPixelRatio?: number
  fetchSession: () => Promise<(MultiplayerSession & { sceneKey?: string }) | null>
  onReady?: () => void
  onNearbyChange?: (item: Interactable | null) => void
  onInteract?: (item: Interactable) => void
  onStats?: (stats: GameStats) => void
  onError?: (reason: "context-lost") => void
  onNet?: (status: NetStatus) => void
  /** Jogadores conectados neste bairro (inclui você). */
  onOnline?: (count: number) => void
  onBody?: (body: BodyId) => void
  /** Minhas cores mudaram (mm3d-36): o Paint, o Jetpack e o hospital usam. */
  onLook?: (look: string) => void
  /** Sem fôlego (mm3d-28), como a sala diz: só anda até recuperar. */
  onWinded?: (winded: boolean) => void
  /** Titulares do bairro (permanentes), atualizado pela sala. */
  onResidents?: (count: number) => void
  /** Casa de um lote: nível confirmado × exibido, carregamento e falha. */
  onHouseVisual?: (v: HouseVisual) => void
  /** Mensagens de visita vindas da sala (convites, fim de visita). */
  onServerMessage?: (type: string, payload: unknown) => void
  /** Entrou (lote do carro) ou saiu (0) do carro — confirmado pela sala. */
  onDriving?: (lot: number) => void
  /**
   * Montado numa bike, skate ou patins (mm3d-15): esta casa aceita a pessoa
   * entrando com ele? (a própria, ou a visitada). O carro nunca entra.
   */
  canRideInto?: (it: Interactable) => boolean
  /**
   * Toque/clique curto no mundo (mm3d-31): o outro jogador tocado, ou null
   * (toque no vazio — fecha o card). Arrastar a câmera nunca chega aqui.
   */
  onPlayerTap?: (tap: PlayerTap | null) => void
  /** O jogador selecionado saiu da cena (ou a conexão caiu). */
  onPlayerGone?: (sessionId: string) => void
}

/** Nomes que o motor desenha: letreiros 3D e mapa. */
export interface SceneLabels {
  exit: string
  center?: CenterLabels
  map?: { home: string; plaza: string }
  /** 02/12: nome de cada NPC (amarelo, em cima dele) já traduzido. */
  npc?: (id: string) => string
}

export interface GameHandle {
  input: InputState
  /** Joystick virtual do celular: x = direita, y = frente, módulo até 1. */
  setJoystick: (x: number, y: number) => void
  setRun: (on: boolean) => void
  setBlocked: (blocked: boolean) => void
  /** Idioma trocado: letreiros e mapa com os nomes novos. */
  relabel: (labels: SceneLabels) => void
  interact: () => void
  /** Pular (botão do celular; no teclado é o Espaço). */
  jump: () => void
  /** 01/12 (guia): onde o monstro está na tela (px do canvas, acima da cabeça), ou null. */
  mobScreen: (mobId: number) => { x: number; y: number } | null
  /** Recoloca a câmera atrás do personagem (não move o personagem). */
  recenter: () => void
  reconnect: () => void
  /** Nível confirmado pelo servidor (resposta HTTP); a sala confirma de novo. */
  applyHouseLevel: (lot: number, level: number, rev: number) => void
  retryHouse: (lot: number) => void
  houseVisual: (lot: number) => HouseVisual | null
  setStatsEnabled: (on: boolean) => void
  /** Ajuste de dirigibilidade (painel do administrador); null = padrão. */
  setTuning: (t: Tuning | null) => void
  /** Pede à sala para devolver o carro preso à vaga da casa. */
  recoverCar: () => void
  /** Descer do veículo (o E pode estar apontando para a casa). */
  leaveVehicle: () => void
  /** Qualidade gráfica escolhida na gaveta (mm3d-19). */
  setQuality: (c: QualityChoice) => void
  /** Destaque (anel + cápsula) no jogador do card aberto; null = ninguém (mm3d-31). */
  selectPlayer: (sessionId: string | null, frameX?: number | null) => void
  /** Fala do chat (mm3d-32): balão sobre a cabeça do jogador desta sessão (ausente = ignora). */
  sayFrom: (sessionId: string, text: string) => void
  /** O meu balão (a sala não manda o "say" de volta para quem falou). */
  sayLocal: (text: string) => void
  /** Fim da luta do portal de um monstro (mm3d-48b): vitória tira o monstro da cidade. */
  /** Fim da luta com um monstro da rua; `busy` = não deu para lutar agora (mm3d-57b). */
  reportMob: (mobId: number, win: boolean, busy?: boolean) => void
  /** "Lutar" apertado perto do monstro: a sala o segura parado durante a luta. */
  engageMob: (mobId: number) => void
  /** 21/11: o aparelho ficou ocupado (menu, minijogo, tela por cima) ou livre: ocupado o monstro não persegue. */
  mobBusy: (on: boolean) => void
  /** Lore v2 N4: o deus solto alcançou e a luta não aconteceu/acabou sem vitória (`busy` = ocupado). A vitória é do servidor. */
  reportGod: (god: string, busy?: boolean) => void
  /** Mensagem avulsa para a sala (o Coliseu: duel/dready/dst/dhit/dquit). */
  send: (type: string, msg: unknown) => void
  /**
   * Coliseu (2026-11-24): quem pode ser chamado para lutar agora — eu e a pessoa a até `near` m de
   * `spot` (a porta), a até `pair` m de mim, a pé e na tela; com a caixa dela na tela (botão em cima).
   */
  duelTargets: (spot: { x: number; z: number }, near: number, pair: number) => { sid: string; name: string; x: number; top: number }[]
  /** Lore v2 N3: estado da corrida das estátuas (a tela busca; a sala manda "statue"). */
  setStatues: (w: StatueWire | null) => void
  /** Tira a rua da memória e devolve a sala viva, agora falando com `cb`. */
  detach: (cb: Pick<NetCallbacks, "onStatus" | "onMessage">) => ParkedGame
  dispose: () => void
}

const SKY = new Color3(0.66, 0.83, 0.95)

/** Degradê radial (alfa): 1 no meio, 0 na borda do disco. 64 px, uma por cena. */
function contactShadowTexture(scene: Scene) {
  const S = 64
  const tex = new DynamicTexture("mm-shadow-soft", { width: S, height: S }, scene, false)
  const c = tex.getContext() as unknown as CanvasRenderingContext2D
  const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
  g.addColorStop(0, "rgba(255,255,255,1)")
  g.addColorStop(0.45, "rgba(255,255,255,0.75)")
  g.addColorStop(1, "rgba(255,255,255,0)")
  c.clearRect(0, 0, S, S)
  c.fillStyle = g
  c.fillRect(0, 0, S, S)
  tex.hasAlpha = true
  tex.getAlphaFromRGB = false
  tex.update(false)
  tex.wrapU = tex.wrapV = DynamicTexture.CLAMP_ADDRESSMODE
  return tex
}
const isBody = (b: string): b is BodyId => (BODY_IDS as string[]).includes(b)

export function createMeuMundoGame(opts: GameOptions): GameHandle {
  const { canvas, payload } = opts
  const centerP = (payload as CenterPayload).scene === "center" ? (payload as CenterPayload) : null
  const nb = centerP ? null : (payload as NeighborhoodPayload).neighborhood
  const speeds = {
    walk: payload.motion?.walkSpeed ?? MOTION.WALK_SPEED,
    run: payload.motion?.runSpeed ?? MOTION.RUN_SPEED,
  }
  const limit = centerP ? centerP.center.limit : (nb!.limit ?? 70)
  const engine = new Engine(
    canvas,
    true,
    // a memória de vídeo volta na hora de sair pelo releaseEngine (gpu-life.ts), que perde o contexto
    { stencil: false, preserveDrawingBuffer: false, powerPreference: "default", loseContextOnDispose: false },
    false,
  )
  tuneEngine(engine)
  const unlive = liveGamesBump()
  let disposed = false

  // Qualidade (mm3d-19): resolução que se ajusta ao FPS medido; neblina,
  // horizonte e detalhe dos outros jogadores pelo perfil do aparelho.
  let quality: QualityProfile = resolveQuality()
  // Visual premium E7: no "Automático" o governador também troca o PERFIL pelo desempenho
  // medido (histerese em quality.ts); a troca entra pelo mesmo caminho da gaveta.
  let applyProfile: (q: QualityProfile) => void = () => {}
  const governor = new ResolutionGovernor(engine, quality, Math.min(window.devicePixelRatio || 1, opts.maxPixelRatio ?? 1.5), {
    onTier: (q) => applyProfile(q),
  })

  const scene = new Scene(engine)
  scene.clearColor = new Color4(SKY.r, SKY.g, SKY.b, 1)
  scene.ambientColor = new Color3(0.2, 0.2, 0.22)
  scene.fogMode = Scene.FOGMODE_LINEAR
  scene.fogColor = SKY
  scene.fogStart = quality.fogStart
  scene.fogEnd = quality.fogEnd
  scene.skipPointerMovePicking = true
  scene.skipPointerDownPicking = true
  scene.skipPointerUpPicking = true
  scene.autoClear = true

  const hemi = new HemisphericLight("mm-hemi", new Vector3(0.25, 1, 0.15), scene)
  hemi.intensity = 0.78
  hemi.groundColor = new Color3(0.5, 0.48, 0.55)
  const sun = new DirectionalLight("mm-sun", new Vector3(-0.55, -1, -0.35), scene)
  sun.intensity = 0.55

  // Materiais do personagem antes do mundo: a sombra de contato já nasce com a hora (atmosphere.applyGrade).
  const shadowMat = new StandardMaterial("mm-shadow", scene)
  shadowMat.diffuseColor = new Color3(0, 0, 0)
  shadowMat.specularColor = new Color3(0, 0, 0)
  shadowMat.disableLighting = true
  shadowMat.alpha = 0.22
  // Visual premium E2: sombra de contato com borda suave (degradê radial no alfa),
  // escura no meio = o pé encosta no chão. A opacidade sai da hora (atmosphere.applyGrade).
  shadowMat.opacityTexture = contactShadowTexture(scene)
  shadowMat.disableDepthWrite = true
  const mats = { shadow: shadowMat }
  const world = centerP
    ? buildCenterWorld(scene, centerP.center, opts.centerLabels ?? { place: (p) => p.id, portal: opts.exitLabel }, quality.tier)
    : buildWorld(
        scene,
        nb!,
        opts.exitLabel,
        (v) => {
          if (!disposed) opts.onHouseVisual?.(v)
        },
        quality.tier,
      )
  // Na rua, os avatares também trazem as poses de bike, skate e patins (mm3d-14).
  const lib = new AvatarLibrary(scene, false, true, quality.avatarLod)
  lib.skinMax = quality.avatarSkin
  // 02/12: todo mundo pula na rua (clipes de ar do pacote do Paint)
  lib.withJump = true
  // Os monstros da rua usam a biblioteca da luta (uma por cena): mesma pele da multidão.
  setMonsterSkinMax(scene, quality.avatarSkin)
  // Carros (mm3d-11): desenhados a partir do estado da sala.
  const fleet = new CarFleet(scene)
  /** Id do veículo que você usa (0 = a pé; mm3d-14: 1–80). Quem decide é a sala. */
  let driving = 0
  let drivingKind: RideKind = "car"
  // ── Carro previsto (mm3d-12) ──
  // A física roda aqui em passo fixo (vehicle.ts, espelho do servidor); a
  // apresentação interpola entre o passo anterior e o atual (alpha), e a
  // previsão converge suavemente para o estado da sala.
  let veh: VehicleState | null = null
  const prevPose = { x: 0, z: 0, yaw: 0 }
  let tune: Tuning | null = opts.parked?.tune ?? null
  let serverErr = 0
  const recon = new CarReconciler()
  // Passos de física desde que montou e o volante em uso (mm3d-22: a sala
  // aplica cada mudança no mesmo passo — sem isso a curva saía diferente lá).
  let driveN = 0
  let heldDrive: DriveInput = IDLE_DRIVE
  // mm3d-27: época do volante. Recomeçar o passo (montar, recuperar, voltar do
  // segundo plano) abre uma época nova — a sala mede a folga de novo em vez de
  // tratar o passo 1 como "chegou tarde" e voltar 2 s no tempo.
  let driveEpoch = 0
  let lastDriveSent = 0
  /** A aba voltou do segundo plano: assumir o estado da sala antes de seguir. */
  let resyncDrive = false
  const restartDrive = () => {
    recon.reset()
    driveN = 0
    heldDrive = IDLE_DRIVE
    driveEpoch++
    lastDriveSent = 0
  }
  /** Volante repetido enquanto dirige (a sala freia quem some por 1,5 s). */
  const DRIVE_BEAT_MS = 500
  /** Veículo dito pela última mensagem "moved" até o estado da sala concordar (null = o estado manda). */
  let carFromMessage: number | null = null
  let carFromMessageAt = 0
  const pose: CarPose = { x: 0, z: 0, facing: 0, sp: 0, st: 0, hb: 0, sl: 0, ax: 0, ay: 0 }
  // Só em desenvolvimento: o teste de navegador pode comandar o carro com
  // valores proporcionais a cada quadro (a física, a sala e o desenho são os
  // reais). Fora do build de produção.
  const devDrive: { current: import("./vehicle").DriveInput | null } = { current: null }
  if (process.env.NODE_ENV !== "production") {
    ;(window as unknown as { __mmDriveOverride?: (d: import("./vehicle").DriveInput | null) => void }).__mmDriveOverride = (d) => {
      devDrive.current = d
    }
  }
  // Monstros das invasões (mm3d-48b): só no centro.
  // Monstros da rua (mm3d-48b; nos bairros desde a mm3d-57b, só de noite — quem decide é a sala).
  const mobs = new CenterMobs(scene)
  // 09/12: a cabeça de cada um olha sozinha para monstros e gente que passa (engine/head-look.ts)
  const heads = new HeadLook(scene)


  const home = centerP
    ? { x: centerP.center.arrival.x, z: centerP.center.arrival.z, rotationY: centerP.center.arrival.facing }
    : (payload as NeighborhoodPayload).me.home
  let myBody: BodyId = opts.parked?.body ?? (isBody(payload.me.body) ? payload.me.body : "sergio")
  const local = new LocalPlayer(new Character(scene, lib, mats, myBody, null, true, opts.parked?.look ?? payload.me.look ?? ""), home.x, home.z, home.rotationY)
  heads.watch(local.char)
  // Sombra real (visual premium §14): só no high; lançam o jogador e os monstros perto, o cenário
  // só recebe; os outros jogadores e os robôs seguem com o disco de contato da E2.
  const shadows = new CharShadows(scene, sun, quality)
  const shadowWho = () => ({
    me: { root: local.char.holder, x: local.x, z: local.z, setContact: (on: boolean) => local.char.setContact(on) },
    others: mobs.shadowCasters(),
  })
  // Bloom seletivo (visual premium §15): só no "margin" do high e só as janelas e lanternas
  // (`sp-glow`); o resto do cenário entra preto para tampar o brilho atrás das casas.
  const makeBloom = (q: QualityProfile) => {
    const b = new SceneBloom(scene, q)
    // só de noite: o brilho das janelas vai de 0,58 (dia) a 1 (noite); acima de 0,79 = noite > 0,5
    let glowMat: StandardMaterial | null = null
    b.track(
      (m) => (m.material?.name ?? "").startsWith("sp-glow"),
      isSceneryMesh,
      () => {
        glowMat ??= scene.getMaterialByName("sp-glow") as StandardMaterial | null
        return (glowMat?.emissiveColor.r ?? 0) > 0.79
      },
    )
    return b
  }
  let bloom = makeBloom(quality)
  // áudio S1: passos de quem joga (rua e praça)
  const steps = createFootsteps(undefined, true) // fora das casas: pisada de mato/terra (passo-terra-<n>), sem eco de sala
  // áudio S2: a música do lugar (centro de dia/noite; bairro pela classe) e o fundo da praça.
  // S3: de noite sem fundo (o da praça noturna incomodava atrás da música; virou o som do ganho de status)
  const sceneSnd = sceneSound()
  let soundAt = -Infinity
  const applySceneSound = (now: number) => {
    if (now - soundAt < 20_000) return
    soundAt = now
    const night = isNightHour(brasiliaHour())
    if (centerP) sceneSnd.set(night ? MUSIC.centerNight : MUSIC.centerDay, night ? null : AMB.squareDay)
    // bairro: só a música (o fundo da praça tinha os plins que viraram o som do menu)
    else sceneSnd.set(hoodMusic(nb?.clan), null)
  }
  applySceneSound(performance.now())
  // Lore v2 F4: os NPCs da praça — corpo de classe, parados (a colisão vem na
  // lista de obstáculos do servidor); "Falar" abre a conversa (talk:<id>).
  // Lore v2 C1: no bairro, o vizinho da praça e a placa do pedestal vazio (o servidor
  // manda pela classe do bairro; a colisão do vizinho já está nos obstáculos).
  for (const s of nb?.signs ?? []) world.interactables.push({ kind: "sign", id: `sign-${s.id}`, x: s.x, z: s.z, radius: s.radius, text: s.text, archive: s.archive })
  // Lore v2 N3: a estátua do deus abre a entrega do domingo (o servidor confere a
  // visita: o alcance fica dentro do ponto de visita, 7 m no bairro e 8 m na praça).
  const statueDefs = (centerP ? centerP.center.plaza.statues : nb?.dims?.statues) ?? []
  for (const s of statueDefs) {
    if (!isStatueGod(s.id)) continue
    world.interactables.push({ kind: "statue", id: `statue-${s.id}`, x: s.x, z: s.z, radius: s.id === "morkhan" ? 7.5 : 6.5, god: s.id })
  }
  const statueGlow = new StatueGlow(scene, statueDefs)
  const applyStatues = (w: StatueWire | null | undefined) => {
    if (!w) return
    for (const [clan, god] of [["raposa", "aurion"], ["vampiro", "morkhan"]] as const) {
      const side = w[clan]
      if (side) statueGlow.set(god, side.s, side.g > 0 ? side.d / side.g : 0)
    }
  }
  // Lore v2 C2: NPC com `hours: "night"` (o Arauto) só existe de noite: de dia some e
  // não abre conversa (alcance -1). Fica em cima do pedestal (`y`), sem caixa própria.
  const npcHours: { c: Character; it: { radius: number }; radius: number }[] = []
  // 22/11: respiram parados e viram para quem chega perto (engine/npc-idle.ts)
  const streetIdle: NpcIdle[] = []
  const streetNpcs = (centerP?.center.npcs ?? nb?.npcs ?? []).map((n, i) => {
    const c = new Character(scene, lib, mats, n.body, null, false, "")
    c.setIdleStyle(npcIdleStyle(n.id))
    c.place(n.x, n.z, n.facing, n.y ?? 0)
    streetIdle.push(new NpcIdle(scene, c, n.facing, i + 1))
    heads.watch(c)
    const it = { kind: "npc" as const, id: `npc-${n.id}`, x: n.x, z: n.z, radius: n.radius, npc: n.id }
    world.interactables.push(it)
    if (n.hours === "night") npcHours.push({ c, it, radius: n.radius })
    return c
  })
  // 02/12 (Alex): nome AMARELO em cima de cada NPC e o "!" quando há conversa nova com ele
  const streetDefs = centerP?.center.npcs ?? nb?.npcs ?? []
  const labelNpcs = (name?: (id: string) => string) => {
    if (name) streetDefs.forEach((n, i) => streetNpcs[i].setNpcTag(name(n.id)))
  }
  labelNpcs(opts.npcName)
  const markNpcs = () => streetDefs.forEach((n, i) => streetNpcs[i].setMark(needsTalk(n.id)))
  markNpcs()
  const offNpcMarks = onNpcMarks(markNpcs)
  let npcHoursAt = -Infinity
  const applyNpcHours = (now: number) => {
    if (!npcHours.length || now - npcHoursAt < 20_000) return
    npcHoursAt = now
    const h = brasiliaHour()
    const on = h >= 18 || h < 6 // a noite dos monstros da rua (18h–6h)
    for (const n of npcHours) {
      n.c.setVisible(on)
      n.it.radius = on ? n.radius : -1
    }
  }
  applyNpcHours(performance.now())
  // Conferência (como __mmHouse): onde estou e se estou dirigindo.
  const probe = () => ({
    x: local.x,
    z: local.z,
    driving,
    car: veh ? { yaw: veh.yaw, u: veh.u, steer: veh.steer, slip: veh.slip, beta: veh.beta, hb: veh.hb, gear: veh.gear } : null,
    cars: fleet.debug(),
    fov: follow.camera.fov,
    live,
    meshes: scene.meshes.length,
    fps: engine.getFps(),
    srv: (() => {
      const c = driving ? net.cars()?.get(String(driving)) : null
      return c ? { x: c.x, z: c.z, facing: c.facing, sp: c.sp ?? 0, driver: c.driver } : null
    })(),
    serverErr,
    // Posição deste jogador segundo a sala (harness: previsto × servidor).
    me: (() => {
      const p = net.sessionId ? net.players()?.get(net.sessionId) : null
      return p ? { x: p.x, z: p.z, move: p.move } : null
    })(),
    // Caixas de veículo que bloqueiam o jogador agora (harness).
    vboxes: () => fleet.boxes(driving, net.sessionId),
    wboxes: (r = 4) => world.boxes.filter((b) => Math.hypot(b.x - local.x, b.z - local.z) < r + Math.max(b.hx, b.hz)),
    // Outros jogadores na tela e o selecionado (mm3d-31, harness).
    others: () => [...remotes].map(([sid, r]) => ({ sid, name: r.name, body: r.char.body, look: r.char.look, shown: r.char.holder.isEnabled(), box: select.screenBox(r.char) })),
    // Minhas cores (mm3d-36, harness).
    myLook: () => local.char.look,
    selected: () => select.selected,
  })
  ;(window as unknown as { __mmStreet?: typeof probe }).__mmStreet = probe
  const follow = new FollowCamera(scene)
  const select = new PlayerSelection(scene, canvas, () => scene.activeCamera ?? follow.camera)
  // mm3d-60: cabeça do jogador na tela (números flutuantes e drops ancoram aqui)
  const dropAnchor = setScreenAnchor(() => {
    const b = select.screenBox(local.char)
    return b ? { x: b.x, y: b.top, feet: b.bottom } : null
  })
  // mm3d-60: tubo de luz (o do poder, bem mais leve) quando ganha status
  const gainPillar = new GainPillar(scene, () => local.char.holder.getAbsolutePosition(), quality.tier === "low")
  // Poder transbordando (2026-11-18/19): contorno de luz em quem passou do teto do nível
  const surge = new PowerSurge(scene)
  const gainFx = setGainFx(gainPillar)
  // mm3d-60r: o mapa (radar + modal) desta cena e onde eu estou
  const mapOf = (l: SceneLabels) =>
    centerP
      ? centerMapModel(centerP.center, (p) => (l.center ? l.center.place(p) : p.id), l.center?.portal ?? l.exit, l.center?.gate)
      : bairroMapModel(payload as NeighborhoodPayload, { home: l.map?.home ?? "Minha casa", plaza: l.map?.plaza ?? "Praça", exit: l.exit })
  // o destino do guia vai junto (estrela no radar), arredondado ao meio metro
  let guideAt: { x: number; z: number } | null = null
  const whereOnMap = () => ({ x: local.x, z: local.z, facing: local.heading, guide: guideAt })
  let dropMap = setCityMap(mapOf({ exit: opts.exitLabel, center: opts.centerLabels, map: opts.mapLabels }), whereOnMap)
  // 01/12 (Alex): o GUIA — seta brilhante, rastro no chão e farol no destino (engine/guide-path.ts)
  const guide = new GuidePath(scene, quality.tier)
  const guideBounds = { x0: -limit - 2, x1: limit + 2, z0: -limit - 2, z1: limit + 2 }
  const guideLot = centerP ? null : (nb!.lots.find((l) => l.number === (payload as NeighborhoodPayload).me.house) ?? null)
  // 18/12 (Alex): a seta da casa vai à PORTA DA FRENTE (o ponto de entrar de world.ts,
  // raio 3.0, que acompanha o nível da casa), nunca ao meio do lote — que fica atrás da casa.
  const homeDoor = () => {
    if (!guideLot) return null
    const its = world.interactables.filter((it) => it.kind === "house" && it.lot?.number === guideLot.number)
    const d = its.find((it) => it.radius === 3.0) ?? its[0]
    return d ? { x: d.x, z: d.z } : { x: guideLot.position.x, z: guideLot.position.z }
  }
  /** O ponto do destino nesta cena (fora dela: a saída para a outra). */
  const resolveGuide = (spec: GuideSpec): { x: number; z: number; key: string; r?: number; via: "direct" | "exit" } | null => {
    const here = centerP ? "centro" : "bairro"
    const where = sceneOf(spec)
    if (where && where !== here) {
      if (centerP) {
        const p = centerP.center.portal
        return p ? { x: p.x, z: p.z, key: "portal", r: Math.max(2.5, p.radius), via: "exit" } : null
      }
      const e = nb!.exit
      return e ? { x: e.x, z: e.z, key: "exit", via: "exit" } : null
    }
    // 03/12: o ponto tocado no mapa (a busca do caminho encosta no lugar livre mais perto)
    if (spec.to === "point") return { x: spec.x, z: spec.z, key: `pt-${spec.key}`, r: 2.6, via: "direct" }
    if (spec.to === "mob") {
      const m = mobs.nearest(local.x, local.z)
      return m ? { x: m.x, z: m.z, key: `mob-${m.id}`, r: 3, via: "direct" } : null
    }
    if (spec.to === "eat" && !centerP) { const hd = homeDoor(); return hd ? { ...hd, key: "home", r: 3, via: "direct" } : null }
    if (centerP) {
      const c = centerP.center
      // G4: o ponto de uso dentro de um prédio — na rua, a seta leva à porta dele
      if (spec.to === "place" || spec.to === "use" || spec.to === "nearest" || spec.to === "eat") {
        const ids: readonly string[] = spec.to === "place" ? [spec.id] : spec.to === "use" ? [spec.place] : spec.to === "eat" ? FOOD_PLACES : spec.ids
        let best: { x: number; z: number; key: string; r: number; d: number } | null = null
        for (const p of c.places) {
          if (!ids.includes(p.id)) continue
          const d = Math.hypot(p.interact.x - local.x, p.interact.z - local.z)
          if (!best || d < best.d) best = { x: p.interact.x, z: p.interact.z, key: `place-${p.id}`, r: Math.max(2.2, p.interact.radius + 0.4), d }
        }
        return best ? { x: best.x, z: best.z, key: best.key, r: best.r, via: "direct" } : null
      }
      if (spec.to === "praca") return { x: 0, z: 0, key: "praca", r: Math.max(4, c.plaza.half * 0.8), via: "direct" }
      if (spec.to === "monument") return { x: c.plaza.monument.x, z: c.plaza.monument.z, key: "monument", r: 6.5, via: "direct" }
      if (spec.to === "gate") {
        const g = (c.domainGates ?? []).find((x) => x.domain === spec.domain)
        return g ? { x: g.x, z: g.z, key: `gate-${g.id}`, r: Math.max(2.5, g.radius), via: "direct" } : null
      }
      if (spec.to === "portal" && c.portal) return { x: c.portal.x, z: c.portal.z, key: "portal", r: Math.max(2.5, c.portal.radius), via: "direct" }
      return null
    }
    if (spec.to === "home" || spec.to === "fridge" || spec.to === "bed") { const hd = homeDoor(); if (hd) return { ...hd, key: "home", r: 3, via: "direct" } }
    if (spec.to === "fountain" && nb!.dims?.fountain) { const f = nb!.dims.fountain; return { x: f.x, z: f.z, key: "fountain", r: f.radius, via: "direct" } }
    if (spec.to === "aurion") return { x: 0, z: 0, key: "aurion", r: 5.5, via: "direct" }
    if (spec.to === "exit" && nb!.exit) return { x: nb!.exit.x, z: nb!.exit.z, key: "exit", via: "direct" }
    return null
  }
  let guideReportAt = 0
  follow.camera.maxZ = quality.maxZ
  // Troca de perfil ao vivo (gaveta ou automático): só o que é barato de trocar.
  applyProfile = (q) => {
    if (disposed) return
    quality = q
    scene.fogStart = q.fogStart
    scene.fogEnd = q.fogEnd
    follow.camera.maxZ = q.maxZ
    world.setQuality?.(q)
    lib.lodDistance = q.avatarLod
    guide.setTier(q.tier)
    shadows.setProfile(q)
    if (bloom.on !== wantsSceneBloom(q)) {
      bloom.dispose()
      bloom = makeBloom(q)
    }
  }
  scene.activeCamera = follow.camera
  follow.snapBehind(home.x, home.z, home.rotationY)
  follow.update(1, local.x, local.z, world.viewBoxes)

  const input = createInputState()
  const detachInput = attachInput(canvas, input, { jump: true })

  // ── Rede ──────────────────────────────────────────────────────────────────
  const remotes = new Map<string, RemotePlayer>()
  // Descarte de outro jogador: o destaque de seleção é filho do boneco e sai antes.
  // Conferência (harness, só com ?u=): sessões com balão no ar.
  const bubbles = () => [...remotes].filter(([, r]) => r.char.speaking).map(([sid]) => sid)
  const bubbleProbe = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("u")
  if (bubbleProbe) (window as unknown as { __mmBubbles?: typeof bubbles }).__mmBubbles = bubbles
  const dropRemote = (sid: string) => {
    const r = remotes.get(sid)
    if (!r) return
    if (select.release(sid)) opts.onPlayerGone?.(sid)
    surge.drop(sid)
    heads.unwatch(r.char)
    r.dispose()
    remotes.delete(sid)
  }
  let welcomed = false
  /** Posição verdadeira conhecida (sala ou volta de outro ambiente): libera a cortina. */
  let placedEarly = false
  let markPlaced = () => {
    placedEarly = true
  }
  let onlineCount = -1
  // Ritmo do MEU corpo (mm3d-13), vindo da sala: cansado anda mais devagar.
  let myPace = 1
  // Sem fôlego (mm3d-28): a sala para a corrida; aqui a previsão também não corre.
  let winded = false
  let residentCount = nb?.residents ?? 0
  const netEvents: NetCallbacks = {
    onStatus: (s) => {
      if (disposed) return
      opts.onNet?.(s)
      if (s !== "online") for (const sid of remotes.keys()) dropRemote(sid)
    },
    onWelcome: (p) => {
      if (disposed) return
      // Primeira entrada: o servidor decide onde você nasce. Reconexão: só
      // corrige se a diferença for grande (a predição local já está perto).
      const far = Math.hypot(p.x - local.x, p.z - local.z) > 3
      if (!welcomed || far) {
        local.teleport(p.x, p.z, p.facing)
        if (!welcomed) follow.snapBehind(p.x, p.z, p.facing)
      }
      welcomed = true
      markPlaced()
    },
    onMoved: (p) => {
      if (disposed) return
      local.teleport(p.x, p.z, p.facing)
      if (typeof p.car === "number") {
        // Entrar, sair ou recuperar: a sala decide onde o carro está.
        if (p.car && p.car === driving) {
          veh = createVehicle(p.x, p.z, p.facing)
          Object.assign(prevPose, { x: p.x, z: p.z, yaw: p.facing })
          restartDrive()
        }
        setDriving(p.car, p)
        // O estado da sala chega depois desta mensagem: até ele dizer o mesmo,
        // não decide montar/descer (mm3d-24: o estado velho remontava quem
        // acabou de descer, o personagem voltava ao meio do carro e ficava preso).
        carFromMessage = p.car
        carFromMessageAt = performance.now()
      } else follow.snapBehind(p.x, p.z, p.facing)
    },
    fetchSession: opts.fetchSession,
    sceneKey: payload.sceneKey,
    onMessage: (type, p) => {
      if (disposed) return
      // A sala confirmou os ajustes (já limitados às faixas): a previsão usa os mesmos.
      if (type === "tuned") {
        const t = sanitizeTuning((p || {}) as Tuning)
        tune = Object.keys(t).length ? t : null
      }
      // Invasões (mm3d-48b): a lista inteira de monstros no centro.
      if (type === "mobs") mobs.set((p as { l?: unknown } | null)?.l)
      // 02/12: outro morador pulou (só desenho)
      if (type === "jump") remotes.get(String((p as { i?: unknown } | null)?.i ?? ""))?.jump()
      // Lore v2 N4: o deus solto nesta sala
      if (type === "gods") mobs.setGods((p as { l?: unknown } | null)?.l)
      // Lore v2 N3: alguém entregou néctar — a estátua acende o estágio
      if (type === "statue") applyStatues(p as StatueWire | null)
      opts.onServerMessage?.(type, p)
    },
  }
  const net = opts.parked?.net ?? new NetClient(netEvents)
  const mp = payload.multiplayer
  if (opts.parked) net.rebind(netEvents)
  else if (mp && "reservation" in mp) void net.connect(mp)
  else void net.retry()

  const syncNetwork = (now: number, intent: Intent) => {
    net.sendIntent(intent, now)
    const players = net.players()
    const me = net.sessionId
    if (!players || net.status !== "online") {
      if (onlineCount !== 1) {
        onlineCount = 1
        opts.onOnline?.(1)
      }
      return
    }
    // Nível das casas: a sala é a fonte (revisão maior vence; o mundo ignora
    // o que já aplicou, então ler todo quadro custa 20 comparações).
    net.houses()?.forEach((h, key) => world.applyLevel(Number(key), h.level, h.rev))
    const residents = net.residents()
    if (residents !== null && residents !== residentCount) {
      residentCount = residents
      opts.onResidents?.(residents)
    }
    const seen = new Set<string>()
    players.forEach((p, sid) => {
      if (sid === me) {
        local.setServer(p.x, p.z, p.facing)
        // Tipo físico: vem da vida (a sala aplica); ninguém escolhe.
        if (isBody(p.body) && p.body !== myBody) {
          myBody = p.body
          void local.char.setBody(myBody)
          opts.onBody?.(myBody)
        }
        // Cores (mm3d-36): a sala aplica as que eu salvei.
        if (typeof p.look === "string" && p.look !== local.char.look) {
          void local.char.setLook(p.look)
          opts.onLook?.(p.look)
        }
        // Altura de agora (o jovem cresce, 2026-11-02): vale para todas as cenas.
        if ((p.h ?? 0) > 0) setMyHeight((p.h ?? 0) / 100)
        if (carFromMessage !== null && ((p.car ?? 0) === carFromMessage || performance.now() - carFromMessageAt > 2000)) carFromMessage = null
        if (carFromMessage === null) setDriving(p.car ?? 0, p)
        if (typeof p.pace === "number" && p.pace > 0) myPace = p.pace
        local.char.unwell = !!p.sk
        surge.set("me", p.car ? 0 : p.ov, local.char)
        if (!!p.wd !== winded) {
          winded = !!p.wd
          opts.onWinded?.(winded)
        }
        // No centro a "casa" é a vaga nesta sala: é ela que diz de quem é cada veículo.
        if (p.house) myLot = p.house
        return
      }
      seen.add(sid)
      let r = remotes.get(sid)
      const body = isBody(p.body) ? p.body : "sergio"
      if (!r) {
        r = new RemotePlayer(new Character(scene, lib, mats, body, p.name, false, p.look ?? ""), p.x, p.z, p.facing)
        r.name = p.name
        remotes.set(sid, r)
        heads.watch(r.char)
        // Vizinho que se mudou depois que você entrou: a casa dele deixa de
        // aparecer como disponível (o banco é a fonte; a sala só confirma).
        const h = nb?.houses[p.house - 1]
        if (h && !h.isMine && !h.ownerName) h.ownerName = p.name
      } else if (r.char.body !== body || r.char.look !== (p.look ?? "")) {
        void r.char.setBody(body, false, p.look ?? "")
      }
      r.char.setHeight((p.h ?? 0) / 100)
      if (r.name !== p.name) {
        r.name = p.name
        select.rename(sid, p.name)
      }
      // No carro o boneco some; em bike, skate e patins ele aparece montado
      // (a pose sai da modalidade e a posição, do veículo desenhado).
      const rk = p.car ? kindOfId(p.car) : null
      r.car = rk && rk !== "car" ? (p.car ?? 0) : 0
      r.char.setVisible(!p.car || rk !== "car")
      r.char.tired = (p.pace ?? 1) < 1 || !!p.wd
      r.char.unwell = !!p.sk
      surge.set(sid, p.car ? 0 : p.ov, r.char)
      r.setTarget(p.x, p.z, p.facing, (p.car ? 0 : Math.max(0, Math.min(2, p.move))) as MoveState)
    })
    for (const sid of remotes.keys()) if (!seen.has(sid)) dropRemote(sid)
    const count = seen.size + 1
    if (count !== onlineCount) {
      onlineCount = count
      opts.onOnline?.(count)
    }
  }

  // ── Interação ─────────────────────────────────────────────────────────────
  let nearby: Interactable | null = null
  let sightAt = 0
  let myLot = payload.me.house || 0
  const visitor = !!(payload.me as { visitor?: boolean }).visitor
  const exitCar: Interactable = { kind: "car-exit", id: "car-exit", x: 0, z: 0, radius: 99 }
  const findNearby = () => {
    // Em um veículo: descer — ou, de bike/skate/patins perto da própria
    // casa (ou da visitada), entrar nela montado (mm3d-15). Perto do portão
    // do bairro ou do portal do centro, viajar com ele (mm3d-17).
    if (driving) {
      for (const it of world.interactables) {
        if (it.kind !== "exit" && it.kind !== "portal") continue
        if (Math.hypot(it.x - local.x, it.z - local.z) <= it.radius + 2.5) return it
      }
      if (drivingKind !== "car" && opts.canRideInto) {
        for (const it of world.interactables) {
          if (it.kind !== "house" || !opts.canRideInto(it)) continue
          if (Math.hypot(it.x - local.x, it.z - local.z) <= it.radius) return it
        }
      }
      return exitCar
    }
    let best: Interactable | null = null
    let bestD = Infinity
    // "Usar" (mm3d-14): o veículo livre mais perto. O carro é só do titular
    // da casa (visitante não); bike, skate e patins, de quem chegar.
    for (const [key, c] of fleet.latest) {
      if (c.driver) continue
      const k = RIDE_KINDS[c.kind]
      // No centro todo veículo é só de quem o trouxe.
      if ((k.ownerOnly || centerP) && (!myLot || visitor || c.lot !== myLot)) continue
      const d = Math.hypot(c.x - local.x, c.z - local.z)
      if (d <= k.enter - 0.2 && d < bestD) {
        best = { kind: "car", id: `veh-${key}`, x: c.x, z: c.z, radius: k.enter, lot: c.lot, vid: Number(key), vkind: c.kind }
        bestD = d
      }
    }
    for (const it of world.interactables.concat(mobs.interactables())) {
      const d = Math.hypot(it.x - local.x, it.z - local.z)
      if (d <= it.radius && d < bestD) {
        best = it
        bestD = d
      }
    }
    return best
  }

  /** Entrar/sair do carro é pedido à sala; a resposta chega pelo estado. */
  const interactWith = (it: Interactable) => {
    if (it.kind === "car") net.send("car", { a: "enter", id: it.vid })
    else if (it.kind === "car-exit") net.send("car", { a: "exit" })
    else opts.onInteract?.(it)
  }

  /** A sala confirmou que você subiu/desceu de um veículo (id; 0 = a pé). */
  function setDriving(lot: number, at?: { x: number; z: number; facing: number }) {
    if (lot === driving) return
    driving = lot
    drivingKind = (lot && kindOfId(lot)) || "car"
    // No carro você some; nos outros aparece montado.
    local.char.setVisible(!lot || drivingKind !== "car")
    input.driving = !!lot
    if (lot) local.landHop()
    // entrou no carro: ele comenta o aperto (banter.ts)
    if (lot && drivingKind === "car") emitBanter({ topic: "ride_car" })
    input.keys.delete("Space")
    if (lot) {
      const c = fleet.latest.get(String(lot))
      const p = at ?? c ?? { x: local.x, z: local.z, facing: local.body.facing }
      veh = createVehicle(p.x, p.z, p.facing)
      Object.assign(prevPose, { x: p.x, z: p.z, yaw: p.facing })
      restartDrive()
      resyncDrive = false
      follow.setChase(true, p.facing)
    } else {
      veh = null
      follow.setChase(false)
      follow.snapBehind(local.x, local.z, local.body.facing)
    }
    opts.onDriving?.(lot)
  }

  /**
   * Um quadro dirigindo: passo fixo com acumulador (MAX_STEPS por quadro —
   * aba que volta não simula o tempo perdido), reconciliação com a sala e a
   * pose interpolada para desenhar.
   */
  const driveFrame = (dt: number, boxes: typeof world.boxes, now: number) => {
    // Voltou do segundo plano (mm3d-27): a sala freou e parou o veículo
    // enquanto este laço estava parado. Assume o estado dela (com a velocidade)
    // e abre uma época nova — sem isso o carro daqui seguia de onde parou e
    // era arrastado/teleportado até o da sala.
    if (resyncDrive) {
      const sc = net.status === "online" ? net.cars()?.get(String(driving)) : null
      if (sc && sc.driver === net.sessionId) {
        resyncDrive = false
        veh = createVehicle(sc.x, sc.z, sc.facing)
        Object.assign(veh, { vx: sc.vx ?? 0, vz: sc.vz ?? 0, w: sc.w ?? 0 })
        Object.assign(prevPose, { x: sc.x, z: sc.z, yaw: sc.facing })
        restartDrive()
      }
    }
    const v = veh!
    const d = devDrive.current ?? (input.blocked ? IDLE_DRIVE : driveAxis(input))
    const P = paramsFor(drivingKind, tune)
    v.acc = Math.min(v.acc + dt, STEP * MAX_STEPS)
    while (v.acc >= STEP) {
      if (driveN % DRIVE_EVERY === 0) {
        const q = quantizeDrive(d)
        if (!sameDrive(q, heldDrive) || now - lastDriveSent > DRIVE_BEAT_MS) {
          heldDrive = q
          lastDriveSent = now
          net.sendDriveAt(q, driveN + 1, driveEpoch)
        }
      }
      prevPose.x = v.x
      prevPose.z = v.z
      prevPose.yaw = v.yaw
      const before = Math.hypot(v.vx, v.vz)
      stepVehicle(v, heldDrive, boxes, limit, P)
      // perdeu mais da metade da velocidade num passo = bateu: o personagem reclama
      if (before > 6 && Math.hypot(v.vx, v.vz) < before * 0.5) emitBanter({ topic: "ride_crash" })
      driveN++
      v.acc -= STEP
    }

    // Reconciliação (car-sync.ts): compara a sala com o nosso passado mais
    // parecido (absorve o atraso da rede) e corrige posição, RUMO e velocidade
    // aos poucos. Corrigir só a posição deixava o carro andando de lado.
    recon.record(v, now)
    const sc = net.status === "online" ? net.cars()?.get(String(driving)) : null
    if (sc && sc.driver === net.sessionId) {
      if (recon.observe(v, sc) === "snap") Object.assign(prevPose, { x: v.x, z: v.z, yaw: v.yaw })
      recon.apply(v, dt)
      serverErr = recon.err
    }

    const a = v.acc / STEP
    pose.x = prevPose.x + (v.x - prevPose.x) * a
    pose.z = prevPose.z + (v.z - prevPose.z) * a
    pose.facing = lerpAngle(prevPose.yaw, v.yaw, a)
    pose.sp = v.u
    pose.st = v.steer
    pose.hb = v.hb
    pose.sl = v.slip
    pose.ax = v.ax
    pose.ay = v.ay
    // O jogador "está" no carro (interação, painel, câmera).
    local.body.x = pose.x
    local.body.z = pose.z
    local.body.facing = pose.facing
  }


  let instr: SceneInstrumentation | null = null
  let statsTimer = 0

  // Aba em segundo plano (mm3d-27): o navegador para este laço, mas a sala
  // segue. Avisa já — dirigindo, a sala freia e estaciona; a pé, para — e, ao
  // voltar, o veículo assume o estado da sala numa época nova.
  const onVisibility = () => {
    if (disposed) return
    if (document.hidden) {
      if (driving && veh) net.send("drive", { t: 0, b: 1, s: 0, h: 0, k: driveN + 1, e: driveEpoch, z: 1 })
      else net.send("in", { x: 0, z: 0, r: 0 })
    } else if (driving) resyncDrive = true
  }
  document.addEventListener("visibilitychange", onVisibility)

  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(engine.getDeltaTime() / 1000, 0.1)
    surge.step(dt)
    let intent: Intent = { x: 0, z: 0, run: false }
    if (!input.blocked) {
      if (input.camDX || input.camDY) {
        select.stopFrame()
        follow.rotate(input.camDX * 0.006, input.camDY * 0.004)
        input.camDX = 0
        input.camDY = 0
      }
      if (input.zoom) {
        follow.zoom(input.zoom * 1.1)
        input.zoom = 0
      }
      const axis = moveAxis(input)
      const f = follow.forward()
      // direita = cima × frente (mão esquerda): (f.z, -f.x)
      intent = {
        x: f.x * axis.y + f.z * axis.x,
        z: f.z * axis.y - f.x * axis.x,
        run: wantsRun(input),
      }
      if (Math.hypot(intent.x, intent.z) < 0.05) intent = { x: 0, z: 0, run: intent.run }
      // G3: lição travada — só anda dentro do corredor do caminho da seta (joystick e teclado)
      intent = corridorIntent({ x: local.x, z: local.z }, intent)
    }
    const carBoxes = fleet.boxes(driving, net.sessionId)
    const boxes = carBoxes.length ? world.boxes.concat(carBoxes) : world.boxes
    const now = performance.now()
    // O carro usa o tempo REAL do quadro (o teto de passos de vehicle.ts
    // segura abas que voltam): cortar em 0,1 s deixava a previsão para trás
    // do servidor em aparelhos lentos.
    if (driving && veh) {
      input.jumpQueued = false
      driveFrame(Math.min(engine.getDeltaTime() / 1000, 0.25), boxes, now)
      steps.update(0, 0, "terra", 0)
    } else {
      local.char.tired = myPace < 1 || winded
      // 02/12: o pulo é desenho (a sala segue decidindo x/z); os outros veem pela mensagem "jump"
      if (input.jumpQueued) {
        input.jumpQueued = false
        if (!input.blocked && local.jump()) net.send("jump", {})
      }
      local.update(dt, winded && intent.run ? { ...intent, run: false } : intent, boxes, limit, paceSpeeds(myPace, speeds, bodyStride(myBody, myHeight())))
      steps.update(local.move, Math.hypot(local.body.vx, local.body.vz), "terra", local.char.takeFootfalls())
    }
    // Dirigindo, a intenção a pé é zero (o controle a pé não age).
    local.char.tickBubble()
    syncNetwork(now, driving ? { x: 0, z: 0, run: false } : intent)
    fleet.sync(net.cars(), dt, driving, driving && veh ? pose : null)
    if (driving && veh && drivingKind !== "car") placeRider(fleet, local.char, String(driving), drivingKind, pose.x, pose.z, pose.facing, pose.sp, dt)
    for (const c of streetNpcs) c.animate(dt, 0, 0)
    for (const n of streetIdle) n.update(dt, driving ? null : local.body)
    applyNpcHours(now)
    applySceneSound(now)
    for (const r of remotes.values()) {
      const rk = r.car ? kindOfId(r.car) : null
      const vp = rk ? fleet.poseOf(String(r.car)) : null
      if (rk && vp) {
        placeRider(fleet, r.char, String(r.car), rk, vp.x, vp.z, vp.facing, vp.sp, dt)
        // Montado, a interpolação a pé acompanha o veículo (ao descer não "desliza").
        r.x = vp.x
        r.z = vp.z
        r.facing = vp.facing
      } else r.update(dt)
      // Longe: malha leve; fora da tela ou além do corte: não anima; o nome só de perto.
      const cam = follow.camera.globalPosition
      r.char.applyDistance(Math.hypot(r.x - cam.x, r.z - cam.z), scene.frustumPlanes, quality)
    }
    // Redemoinho dos portais: acende com qualquer um perto (eu ou outro jogador)
    if (world.portals) {
      for (const p of world.portals) {
        let near = p.hits(local.x, local.z)
        if (!near) for (const r of remotes.values()) if (p.hits(r.x, r.z)) { near = true; break }
        p.update(dt, near)
      }
    }
    mobs.update(dt)
    {
      const cam = (scene.activeCamera ?? follow.camera).globalPosition
      heads.update(dt, mobs.lookPoints(), { x: cam.x, z: cam.z })
    }
    // o guia: resolve o destino (o monstro anda; o resto é fixo) e mede ~4×/s
    {
      const spec = input.blocked ? null : getGuide()?.spec ?? null
      const goal = spec ? resolveGuide(spec) : null
      const r = guide.update(dt, { x: local.x, z: local.z }, goal, world.boxes, guideBounds, carBoxes)
      const gx = goal ? Math.round(goal.x * 2) / 2 : null
      const gz = goal ? Math.round(goal.z * 2) / 2 : null
      if (gx === null || gz === null) guideAt = null
      else if (!guideAt || guideAt.x !== gx || guideAt.z !== gz) guideAt = { x: gx, z: gz }
      guideReportAt -= dt
      if (guideReportAt <= 0) {
        guideReportAt = 0.25
        const m = mobs.nearest(local.x, local.z)
        reportGuide({ d: r ? r.d : null, arrived: !!r?.arrived, via: goal?.via ?? "direct", mob: m ? m.d : null, door: !!spec && (spec.to === "fridge" || spec.to === "bed" || spec.to === "use") })
      }
    }
    shadows.update(shadowWho)
    // Toque curto no mundo (mm3d-31): outro jogador abre o card; o vazio fecha.
    const tap = select.takeTap(input.taps, remotes)
    if (tap !== undefined && !input.blocked) opts.onPlayerTap?.(tap)
    governor.tick(engine.getDeltaTime())
    const frameYaw = select.frameStep(dt)
    if (frameYaw) follow.rotate(frameYaw, 0)
    if (driving && veh) follow.chase(dt, pose.x, pose.z, pose.facing, veh.u, world.viewBoxes)
    else follow.update(dt, local.x, local.z, world.viewBoxes)

    const next = findNearby()
    if (next?.id !== nearby?.id) {
      nearby = next
      opts.onNearbyChange?.(nearby)
      // chegou na porta de um prédio: o personagem comenta o lugar (banter.ts)
      const topic = nearby?.kind === "place" ? placeTopic(nearby.place.id) : null
      if (topic && nearby) emitBanter({ topic, target: `place:${nearby.id}` })
      // NPC por perto e porta de casa (a dele ou a de um vizinho)
      else if (nearby?.kind === "npc") emitBanter({ topic: "see_npc", target: `npc:${nearby.npc}` })
      else if (nearby?.kind === "house") emitBanter({ topic: nearby.lot.number === myLot ? "house_mine" : "house_other", target: `house:${nearby.id}` })
    }
    // O que ele vê em volta (deus, monstro, outro povo): só apresentação, ~1,5 s.
    sightAt += dt
    if (sightAt >= 1.5 && !input.blocked) {
      sightAt = 0
      const seenPlayers = [...remotes].filter(([, r]) => r.char.holder.isEnabled()).map(([sid, r]) => ({ sid, body: r.char.body as string, d: Math.hypot(r.x - local.x, r.z - local.z) }))
      emitBanter(...sightEvents(myBody, seenPlayers, mobs.seen(local.x, local.z), GOD_BODIES, MONSTER_BODIES, TALL_NAMES))
    }
    if (input.interactQueued) {
      input.interactQueued = false
      if (nearby && !input.blocked) interactWith(nearby)
    }

    if (instr && opts.onStats) {
      statsTimer += dt
      if (statsTimer >= 0.5) {
        statsTimer = 0
        opts.onStats({
          fps: engine.getFps(),
          frameMs: instr.frameTimeCounter.lastSecAverage || null,
          meshes: scene.meshes.length,
          activeMeshes: scene.getActiveMeshes().length,
          materials: scene.materials.length,
          drawCalls: Math.round(instr.drawCallsCounter.lastSecAverage) || null,
          webgl: engine.webGLVersion,
          liveGames: live,
          x: local.x,
          z: local.z,
          avatars: lib.live,
          quality: quality.tier,
          renderScale: governor.ratio,
          cars: fleet.count,
          houseModels: world.loadedLevels(),
          car: veh
            ? {
                kmh: veh.u * 3.6,
                gear: veh.gear,
                steerDeg: (veh.steer * 180) / Math.PI,
                slip: veh.slip,
                betaDeg: (veh.beta * 180) / Math.PI,
                drifting: Math.abs(veh.beta) > 0.2 && Math.hypot(veh.vx, veh.vz) > 4,
                // Chão plano: as quatro rodas estão sempre apoiadas.
                contacts: 4,
                handbrake: veh.hb,
                serverErr,
              }
            : null,
        })
      }
    }
  })

  // Só em desenvolvimento: câmera ortográfica de cima, para conferir o layout
  // com escala real (1 unidade = 1 m). Fora do build de produção.
  if (process.env.NODE_ENV !== "production") {
    const w = window as unknown as { __mmTopView?: (cx: number, cz: number, span: number) => void }
    w.__mmTopView = (cx, cz, span) => {
      const top = new TargetCamera("mm-top", new Vector3(cx, 300, cz - 0.001), scene)
      top.mode = TargetCamera.ORTHOGRAPHIC_CAMERA
      const aspect = engine.getRenderWidth() / engine.getRenderHeight()
      top.orthoTop = span / 2
      top.orthoBottom = -span / 2
      top.orthoLeft = (-span / 2) * aspect
      top.orthoRight = (span / 2) * aspect
      top.minZ = 1
      top.maxZ = 400
      top.setTarget(new Vector3(cx, 0, cz))
      scene.fogMode = Scene.FOGMODE_NONE
      scene.activeCamera = top
    }
    // Vitrine de conferência (mm3d-18): câmera livre, avatar ao lado do
    // prédio e o custo da cena (triângulos visíveis, recursos vivos).
    let look: TargetCamera | null = null
    const dev = window as unknown as {
      __mmLookFrom?: (px: number, py: number, pz: number, tx: number, ty: number, tz: number, fov?: number) => void
      __mmFollow?: () => void
      __mmTeleport?: (x: number, z: number, facing: number) => void
      __mmPerf?: () => Record<string, number | null>
    }
    dev.__mmLookFrom = (px, py, pz, tx, ty, tz, fov = 0.9) => {
      look?.dispose()
      look = new TargetCamera("mm-look", new Vector3(px, py, pz), scene)
      look.fov = fov
      look.minZ = 0.3
      look.maxZ = 600
      look.setTarget(new Vector3(tx, ty, tz))
      scene.activeCamera = look
    }
    dev.__mmFollow = () => {
      look?.dispose()
      look = null
      scene.activeCamera = follow.camera
    }
    dev.__mmTeleport = (x, z, facing) => {
      local.teleport(x, z, facing)
      follow.snapBehind(x, z, facing)
    }
    dev.__mmPerf = () => ({
      triangles: Math.round(scene.getActiveIndices() / 3),
      activeMeshes: scene.getActiveMeshes().length,
      meshes: scene.meshes.length,
      materials: scene.materials.length,
      textures: scene.textures.length,
      geometries: scene.getGeometries().length,
      drawCalls: instr ? Math.round(instr.drawCallsCounter.current) : null,
      frameMs: instr ? instr.frameTimeCounter.lastSecAverage : null,
      fps: engine.getFps(),
      live,
      renderScale: governor.ratio,
      avatarsAnimated: [...remotes.values()].filter((r) => r.char.animating).length,
      headLook: heads.active,
      avatarsLod: [...remotes.values()].filter((r) => r.char.usingLod(scene.activeCamera ?? follow.camera)).length,
    })
    ;(dev as { __mmMeshes?: () => [string, number][] }).__mmMeshes = () =>
      scene.meshes.filter((m) => m.isEnabled()).map((m) => [m.name, Math.round(m.getTotalIndices() / 3)])
  }

  // 02/12 (Alex: "volta o personagem na entrada do centro e depois carrega a posição"): a cortina
  // só sai com a cena pronta, o MEU avatar carregado e a posição dita pela sala (ou a de quem volta
  // de outro ambiente) — nunca o ponto de chegada/porta de casa piscando antes. 10 s sem resposta
  // da sala: abre assim mesmo (offline mostra o aviso).
  const gate = { scene: false, avatar: false, placed: placedEarly, sent: false }
  const openWhenSet = () => {
    if (disposed || gate.sent || !gate.scene || !gate.avatar || !gate.placed) return
    gate.sent = true
    opts.onReady?.()
  }
  markPlaced = () => {
    gate.placed = true
    openWhenSet()
  }
  scene.executeWhenReady(() => {
    gate.scene = true
    openWhenSet()
  })
  void local.char.firstLoad.then(() => {
    gate.avatar = true
    openWhenSet()
  })
  setTimeout(() => {
    gate.avatar = gate.placed = true
    openWhenSet()
  }, 10_000)

  // Voltando de outro ambiente: a sala já sabe onde a pessoa está.
  if (opts.parked) {
    const me = net.sessionId ? net.players()?.get(net.sessionId) : null
    const at = me ?? opts.parked.at
    local.teleport(at.x, at.z, at.facing)
    follow.snapBehind(at.x, at.z, at.facing)
    welcomed = true
    markPlaced()
  }

  engine.runRenderLoop(() => {
    if (!disposed) scene.render()
  })

  const ro = new ResizeObserver(() => {
    if (!disposed) engine.resize()
  })
  ro.observe(canvas)

  const lost = engine.onContextLostObservable.add(() => {
    if (!disposed) opts.onError?.("context-lost")
  })

  const handle: GameHandle = {
    input,
    setJoystick(x, y) {
      input.joyX = x
      input.joyY = y
    },
    setRun(on) {
      input.runToggle = on
    },
    setBlocked(blocked) {
      input.blocked = blocked
      clearInput(input)
      mobs.setTagsVisible(!blocked)
    },
    interact() {
      if (nearby && !input.blocked) interactWith(nearby)
    },
    jump() {
      if (!input.blocked) input.jumpQueued = true
    },
    mobScreen(mobId) {
      const p = mobs.posOf(mobId)
      const cam = scene.activeCamera
      const cv = engine.getRenderingCanvas()
      if (!p || !cam || !cv) return null
      const w = cv.clientWidth
      const h = cv.clientHeight
      const v = Vector3.Project(new Vector3(p.x, 2.5, p.z), Matrix.IdentityReadOnly, scene.getTransformMatrix(), cam.viewport.toGlobal(w, h))
      if (v.z < 0 || v.z > 1) return null
      return { x: Math.min(w - 90, Math.max(90, v.x)), y: Math.min(h - 20, Math.max(110, v.y)) }
    },
    recenter() {
      follow.snapBehind(local.x, local.z, local.body.facing)
    },
    reconnect() {
      void net.retry()
    },
    relabel(l) {
      if (disposed) return
      const portal = l.center?.portal ?? l.exit
      world.relabel(centerP ? centerSignNames(centerP.center, l.center ?? { place: (p) => p.id, portal }) : [l.exit])
      // 10/12: tira o registro anterior; sem isso a pilha do mapa segurava a rua velha inteira
      // (cena, materiais e WebGL) a cada volta do STATUS ou da luta
      dropMap()
      dropMap = setCityMap(mapOf(l), whereOnMap)
      labelNpcs(l.npc)
    },
    applyHouseLevel(lot, level, rev) {
      if (!disposed) world.applyLevel(lot, level, rev)
      guide.invalidate()
    },
    retryHouse(lot) {
      if (!disposed) world.retryVisual(lot)
    },
    houseVisual(lot) {
      return world.visual(lot)
    },
    setTuning(t) {
      const clean = t ? sanitizeTuning(t) : null
      tune = clean && Object.keys(clean).length ? clean : null
      net.send("tune", clean ?? { reset: true })
    },
    recoverCar() {
      if (driving) net.send("car", { a: "recover" })
    },
    leaveVehicle() {
      if (driving) net.send("car", { a: "exit" })
    },
    selectPlayer(sid, frameX = null) {
      if (!disposed) select.selectIn(remotes, sid, frameX)
    },
    sayFrom(sid, text) {
      if (!disposed) remotes.get(sid)?.char.say(text)
    },
    sayLocal(text) {
      if (!disposed) local.char.say(text)
    },
    reportMob(mobId, win, busy = false) {
      if (!disposed) net.send("mfight", busy ? { id: mobId, r: 0, b: 1 } : { id: mobId, r: win ? 1 : 0 })
    },
    engageMob(mobId) {
      if (!disposed) net.send("mfight", { id: mobId, s: 1 })
    },
    mobBusy(on) {
      if (!disposed) net.send("mfight", { q: on ? 1 : 0 })
    },
    reportGod(god, busy = false) {
      if (!disposed) net.send("gfight", busy ? { g: god, r: 0, b: 1 } : { g: god, r: 0 })
    },
    send(type, msg) {
      if (!disposed) net.send(type, msg)
    },
    duelTargets(spot, near, pair) {
      if (disposed || driving || Math.hypot(local.x - spot.x, local.z - spot.z) > near) return []
      const out: { sid: string; name: string; x: number; top: number }[] = []
      const states = net.players()
      for (const [sid, r] of remotes) {
        // robô de teste (MM_TEST_BOTS) não tem aparelho: não luta
        if (sid.startsWith("bot-") || !r.char.holder.isEnabled()) continue
        if (states?.get(sid)?.car) continue
        if (Math.hypot(r.x - spot.x, r.z - spot.z) > near || Math.hypot(r.x - local.x, r.z - local.z) > pair) continue
        const b = select.screenBox(r.char)
        if (b) out.push({ sid, name: r.name, x: b.x, top: b.top })
      }
      return out
    },
    setQuality(c) {
      governor.setProfile(resolveQuality(c))
      applyProfile(resolveQuality(c))
    },
    setStatsEnabled(on) {
      if (on && !instr) {
        instr = new SceneInstrumentation(scene)
        instr.captureFrameTime = true
        statsTimer = 1
      } else if (!on && instr) {
        instr.dispose()
        instr = null
      }
    },
    detach(cb) {
      const out: ParkedGame = { net, at: { x: local.x, z: local.z, facing: local.heading }, body: myBody, look: local.char.look, tune }
      if (driving && veh) net.send("drive", { t: 0, b: 1, s: 0, h: 0, k: driveN + 1, e: driveEpoch, z: 1 })
      else net.send("in", { x: 0, z: 0, r: 0 })
      net.rebind({ ...cb, onWelcome: () => {}, fetchSession: opts.fetchSession, sceneKey: payload.sceneKey })
      teardown()
      return out
    },
    setStatues(w) {
      if (!disposed) applyStatues(w)
    },
    dispose() {
      if (disposed) return
      teardown()
      net.dispose()
    },
  }
  function teardown() {
      if (disposed) return
      disposed = true
      const w = window as unknown as { __mmStreet?: typeof probe }
      if (w.__mmStreet === probe) delete w.__mmStreet
      const wb = window as unknown as { __mmBubbles?: typeof bubbles }
      if (wb.__mmBubbles === bubbles) delete wb.__mmBubbles
      document.removeEventListener("visibilitychange", onVisibility)
      mobs.dispose()
      heads.dispose()
      shadows.dispose()
      bloom.dispose()
      engine.stopRenderLoop()
      detachInput()
      ro.disconnect()
      engine.onContextLostObservable.remove(lost)
      instr?.dispose()
      instr = null
      dropAnchor()
      dropMap()
      gainFx()
      gainPillar.dispose()
      guide.dispose()
      offNpcMarks()
      clearGuideStatus()
      surge.dispose()
      statueGlow.dispose()
      select.dispose()
      for (const r of remotes.values()) r.dispose()
      remotes.clear()
      for (const n of streetIdle) n.dispose()
      for (const c of streetNpcs) c.dispose()
      local.dispose()
      steps.dispose()
      sceneSnd.dispose()
      fleet.dispose()
      lib.dispose()
      world.dispose()
      shadowMat.dispose(false, true)
      scene.dispose()
      releaseEngine(engine)
      unlive()
  }
  return handle
}
