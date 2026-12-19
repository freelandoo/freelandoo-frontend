// features/meu-mundo/engine/place-game.ts
//
// O INTERIOR de um prédio do centro: o hospital (mm3d-26) e, desde o mm3d-37,
// todos os outros (pizzaria, hamburgueria, supermercado, universidade,
// biblioteca, escola, academia, igreja, delegacia). Cena própria, desenhada
// com as MESMAS peças do interior das casas (interior.ts) a partir da planta
// que veio do servidor, e o MESMO andar (interior-motion).
//
// Sem sala multiplayer aqui dentro: o andar é previsto e decidido no próprio
// aparelho (paredes e móveis são os do payload, sem atalho). O que vale
// moeda ou atributo (treinar, estudar, rezar, comprar) é pedido à vida no
// servidor pela tela (place-view) — esta cena só diz ONDE a pessoa está.
// Enquanto ela está aberta, o centro fica suspenso (center-view).
//
// Modos:
//  - "visit": entra pela porta, anda, senta, deita, usa os pontos de uso; a
//    porta devolve ao centro.
//  - "patient": INTERNADO (hospital). Abre deitado no leito e não levanta — a
//    alta é da vida (o servidor), não do botão.
//  - "prisoner": PRESO (delegacia, mm3d-37f). Abre deitado na cama da cela;
//    levanta e anda, mas a grade fecha a cela.

import { Engine } from "@babylonjs/core/Engines/engine"
import { needsTalk, onNpcMarks } from "../npc-marks"
import { Scene } from "@babylonjs/core/scene"
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight"
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight"
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color"
import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import { buildInterior } from "./interior"
import { Barbells } from "./barbell"
import { Kettlebells } from "./kettlebell"
import { Character } from "./player"
import { NpcIdle } from "./npc-idle"
import { npcIdleStyle } from "./my-idle"
import { isNpcBody } from "../npc-bodies"
import { BODY_IDS } from "../types"
import { AvatarLibrary, type PlacePose } from "./avatars"
import { FollowCamera, INDOOR_CAMERA } from "./camera"
import { GainPillar, setGainFx } from "./gain-pillar"
import { PlayerSelection } from "./player-select"
import { setScreenAnchor } from "./screen-anchor"
import { MOTION, lerpAngle, type Intent, type MoveState } from "./motion"
import { stepInterior, type InteriorBody } from "./interior-motion"
import { attachInput, clearInput, createInputState, moveAxis, wantsRun, type InputState } from "./input"
import type { Box2 } from "./collision"
import { liveGamesBump } from "./game"
import { ResolutionGovernor, resolveQuality } from "./quality"
import { createFootsteps, interiorFloor, interiorSound, sceneSound } from "./audio"
import type { BodyId, InteriorBed, InteriorDef, InteriorNpc, InteriorSeat, InteriorSpot, Interactable, PlaceUse } from "../types"
import { releaseEngine, tuneEngine } from "./gpu-life"
import { GuidePath } from "./guide-path"
import { corridorIntent } from "./guide-corridor"
import { clearGuideStatus, getGuide, reportGuide, type GuideSpec } from "./guide-target"

export type PlaceMode = "visit" | "patient" | "prisoner"
/** Nome antigo (mm3d-26). */
export type HospitalMode = PlaceMode

/** Onde a pessoa está agora: de pé, sentada (com o uso do assento) ou num ponto de uso. */
export type PlaceState =
  | { kind: "free" }
  | { kind: "seat"; seat: InteriorSeat }
  | { kind: "bed"; bed: InteriorBed }
  | { kind: "spot"; spot: InteriorSpot }

export interface PlaceGameOptions {
  canvas: HTMLCanvasElement
  interior: InteriorDef
  /** G4: id do prédio do centro (forja, criolab…) — a seta da lição acha o ponto de uso daqui. */
  placeId?: string
  body: BodyId
  /** Cores do personagem (mm3d-36). */
  look?: string
  mode: PlaceMode
  /** Leito do internado / cama do preso (id da planta). */
  bed?: string
  maxPixelRatio?: number
  onReady?: () => void
  onNearbyChange?: (item: Interactable | null) => void
  /** A porta: sair para o centro (só no modo "visit"). */
  onExit?: () => void
  /** Mudou onde a pessoa está (sentou, deitou, chegou num ponto de uso, levantou). */
  onState?: (state: PlaceState) => void
  /** 17/11: dono do balcão (id da conversa) — o ponto vira "Falar com" em vez de ocupar o lugar. */
  spotOwner?: (use: PlaceUse) => string | null
  /** Lore v2 F4: "Falar" com um NPC do prédio (id da conversa, talk:<id>). */
  onTalk?: (npc: string) => void
  /** 02/12: nome de cada NPC que conversa (amarelo, em cima dele) já traduzido. */
  npcName?: (id: string) => string
  onError?: (reason: "context-lost") => void
}

export interface PlaceGameHandle {
  input: InputState
  setJoystick: (x: number, y: number) => void
  setRun: (on: boolean) => void
  setBlocked: (blocked: boolean) => void
  interact: () => void
  /** Levantar do leito, da cadeira ou sair do ponto de uso (internado não levanta). */
  stand: () => void
  /**
   * A atividade começou (o movimento do aparelho em laço) ou parou (null).
   * `at`: onde fazer (a reza ajoelha em frente ao banco, mm3d-37d).
   */
  setPose: (pose: PlacePose | null, at?: { x: number; z: number; facing: number }) => void
  recenter: () => void
  dispose: () => void
}
export type HospitalGameHandle = PlaceGameHandle

/** Luz e fundo de cada prédio (casas não passam por aqui). mm3d-55: tudo um pouco mais quente (lampião). */
const LIGHT: Record<string, { clear: [number, number, number]; ground: [number, number, number]; hemi: number }> = {
  hospital: { clear: [0.17, 0.16, 0.14], ground: [0.64, 0.6, 0.54], hemi: 1.05 },
  academia: { clear: [0.11, 0.09, 0.08], ground: [0.52, 0.46, 0.4], hemi: 1.05 },
  forja: { clear: [0.13, 0.075, 0.035], ground: [0.55, 0.34, 0.16], hemi: 1.05 },
  arsenal: { clear: [0.075, 0.095, 0.12], ground: [0.4, 0.43, 0.45], hemi: 1.05 },
  // B12: o frio do laboratório (fundo azul-escuro, chão gelo)
  criolab: { clear: [0.04, 0.08, 0.12], ground: [0.5, 0.62, 0.7], hemi: 1.1 },
  igreja: { clear: [0.14, 0.11, 0.09], ground: [0.66, 0.56, 0.46], hemi: 1.0 },
  delegacia: { clear: [0.13, 0.13, 0.14], ground: [0.6, 0.56, 0.52], hemi: 1.05 },
}
const WARM = { clear: [0.17, 0.13, 0.1] as [number, number, number], ground: [0.68, 0.6, 0.5] as [number, number, number], hemi: 1.05 }

/**
 * Corpo de cada NPC pelo papel (22/11: os NPCs do Tripo, npc-bodies.ts). O servidor manda o
 * corpo em `body` (meuMundoCenterInteriors.js); este mapa é a reserva para quem veio sem.
 * A Profª Lina ainda não tem modelo: corpo de Vampira adulta.
 */
const NPC_LOOK: Record<string, BodyId> = {
  vendedor: "npc_edu",
  caixa: "npc_neide",
  pizzaiolo: "npc_atendente_sangue",
  atendente: "npc_acougueiro",
  secretaria: "npc_rosalia",
  professor: "npc_quirino",
  professora: "vampira_adulta",
  bibliotecaria: "npc_salvia",
  recepcionista: "npc_cida",
  personal: "npc_juca",
  padre: "npc_anselmo",
  delegado: "npc_bento",
  policial: "npc_tito",
  forjador: "npc_tiburcio",
  armeira: "npc_dora",
  armeiro: "npc_davi",
  criogenista: "npc_nivea",
}
const npcBodyOf = (n: InteriorNpc): BodyId => (n.body && (isNpcBody(n.body) || (BODY_IDS as string[]).includes(n.body)) ? (n.body as BodyId) : (NPC_LOOK[n.role] ?? "vampira_adulta"))

export function createPlaceGame(opts: PlaceGameOptions): PlaceGameHandle {
  const { canvas, interior: def } = opts
  // áudio S1: passos de quem joga, pelo piso do cômodo
  const steps = createFootsteps()
  // áudio S2: a música e o fundo do prédio (prédios do mesmo tipo dividem a faixa)
  const musicSnd = sceneSound()
  const zone = interiorSound(def.theme)
  musicSnd.set(zone?.music ?? null, zone?.amb ?? null)
  const speeds = { walk: MOTION.WALK_SPEED, run: MOTION.RUN_SPEED }
  const engine = new Engine(canvas, true, { stencil: false, preserveDrawingBuffer: false, powerPreference: "default" }, false)
  tuneEngine(engine)
  const unlive = liveGamesBump()
  let disposed = false
  const governor = new ResolutionGovernor(engine, resolveQuality(), Math.min(window.devicePixelRatio || 1, opts.maxPixelRatio ?? 1.5))

  const scene = new Scene(engine)
  const light = (def.theme && LIGHT[def.theme]) || (def.theme ? WARM : LIGHT.hospital)
  scene.clearColor = new Color4(light.clear[0], light.clear[1], light.clear[2], 1)
  scene.ambientColor = new Color3(0.22, 0.24, 0.25)
  scene.skipPointerMovePicking = true
  scene.skipPointerDownPicking = true
  scene.skipPointerUpPicking = true
  const hemi = new HemisphericLight("mm-place-hemi", new Vector3(0.2, 1, 0.1), scene)
  hemi.intensity = light.hemi
  hemi.diffuse = new Color3(1, 0.93, 0.82)
  hemi.groundColor = new Color3(light.ground[0], light.ground[1], light.ground[2])
  const key = new DirectionalLight("mm-place-key", new Vector3(-0.4, -1, 0.3), scene)
  key.intensity = 0.35

  const interior = buildInterior(scene, def, resolveQuality().tier)
  // Academia e igreja baixam também os clipes de treino e de reza (mm3d-37b).
  const withPlace = (def.spots ?? []).some((s) => !!s.anim) || def.seats.some((s) => s.use === "pray")
  const lib = new AvatarLibrary(scene, true, false, 24, false, withPlace)
  const shadowMat = new StandardMaterial("mm-shadow", scene)
  shadowMat.diffuseColor = new Color3(0, 0, 0)
  shadowMat.specularColor = new Color3(0, 0, 0)
  shadowMat.disableLighting = true
  shadowMat.alpha = 0.22
  const mats = { shadow: shadowMat }
  const char = new Character(scene, lib, mats, opts.body, null, true, opts.look ?? "")
  // A barra do rack (2026-11-02): solta, vai para as mãos no agachamento.
  const barbells = new Barbells(scene, def)
  // e o kettlebell do tapete, que vai para as mãos no balanço
  const kettles = new Kettlebells(scene, def)
  let pose: PlacePose | null = null

  // NPCs (mm3d-37): parados no lugar, sentados ou em pé.
  // 22/11: respiram parados e, em pé, viram para quem chega (engine/npc-idle.ts)
  const npcs: { char: Character; npc: InteriorNpc; idle: NpcIdle }[] = (def.npcs ?? []).map((n, i) => {
    const c = new Character(scene, lib, mats, npcBodyOf(n), null, false, "")
    c.setIdleStyle(npcIdleStyle(n.talk))
    c.place(n.x, n.z, n.facing, def.floors[n.floor]?.y ?? 0)
    return { char: c, npc: n, idle: new NpcIdle(scene, c, n.facing, i + 1) }
  })
  // 02/12 (Alex): quem conversa ganha o nome AMARELO e o "!" quando há conversa nova
  for (const n of npcs) if (n.npc.talk && opts.npcName) n.char.setNpcTag(opts.npcName(n.npc.talk))
  const markNpcs = () => {
    for (const n of npcs) n.char.setMark(needsTalk(n.npc.talk))
  }
  markNpcs()
  const offNpcMarks = onNpcMarks(markNpcs)

  const beds = def.beds ?? []
  const spots = def.spots ?? []
  const locked = opts.mode === "patient"
  const e = def.entry
  // 1,6 m para dentro da porta: a câmera (atrás e acima) já passa por cima da
  // parede da fachada, em vez de nascer do lado de fora olhando a parede.
  const IN = 1.6
  const body: InteriorBody = {
    x: e.x + Math.sin(e.facing) * IN,
    z: e.z + Math.cos(e.facing) * IN,
    vx: 0,
    vz: 0,
    facing: e.facing,
    floor: e.floor,
    y: def.floors[e.floor].y,
  }
  let visualFacing = e.facing
  let move: MoveState = 0
  let state: PlaceState = { kind: "free" }
  const setState = (s: PlaceState) => {
    state = s
    opts.onState?.(s)
  }
  const settle = (p: { x: number; z: number; facing: number; floor: number }) => {
    Object.assign(body, { x: p.x, z: p.z, vx: 0, vz: 0, facing: p.facing, floor: p.floor })
    body.y = def.floors[p.floor].y
    visualFacing = p.facing
  }

  const lieOn = (b: InteriorBed) => {
    settle(b)
    setState({ kind: "bed", bed: b })
  }
  const getUp = () => {
    if (state.kind === "free" || locked) return
    char.setPose(null)
    pose = null
    const from = state.kind === "seat" ? state.seat.stand : state.kind === "bed" ? state.bed.stand : null
    if (from) Object.assign(body, { x: from.x, z: from.z, vx: 0, vz: 0 })
    setState({ kind: "free" })
    stepInterior(body, { x: 0, z: 0, run: false }, 0, def, speeds)
  }

  if (opts.mode !== "visit") {
    // Internado: leito da enfermaria (z depois da recepção); preso: a cama da cela.
    const pool = opts.mode === "patient" ? beds.filter((b) => b.z > 6) : beds
    const b = beds.find((x) => x.id === opts.bed) ?? pool[0] ?? beds[0]
    if (b) lieOn(b)
  }
  char.place(body.x, body.z, body.facing, body.y)

  const follow = new FollowCamera(scene, INDOOR_CAMERA)
  scene.activeCamera = follow.camera
  // comeu no balcão (2026-11-03): números e tubo de luz também aqui dentro
  const select = new PlayerSelection(scene, canvas, () => follow.camera)
  const dropAnchor = setScreenAnchor(() => {
    const b = select.screenBox(char)
    return b ? { x: b.x, y: b.top, feet: b.bottom } : null
  })
  const gainPillar = new GainPillar(scene, () => char.holder.getAbsolutePosition(), resolveQuality().tier === "low")
  const gainFx = setGainFx(gainPillar)
  // Deitado: a câmera olha a cama de lado, um pouco de cima.
  // (o TS estreita `state` para "free" — quem deitou foi lieOn, logo acima)
  follow.snapBehind(body.x, body.z, (state as PlaceState).kind === "bed" ? body.facing + Math.PI * 0.75 : body.facing)
  follow.snapHeight(body.y)
  const viewBoxes = () => def.floors[body.floor].boxes as Box2[]
  follow.update(1, body.x, body.z, viewBoxes(), body.y)
  interior.showUpTo(body.floor)

  const input = createInputState()
  const detachInput = attachInput(canvas, input)

  // G4 (18/12): a seta e o corredor da lição DENTRO do prédio. Destino `use` deste prédio = o ponto de
  // uso mais perto (balcão, bigorna, Refinar, bancada…); destino deste prédio sem ponto = já chegou;
  // qualquer outro destino = a porta (via "exit"). Só no térreo (como a casa); internado/preso sem seta.
  const guide = new GuidePath(scene, resolveQuality().tier, 0.5)
  const guideBounds = { x0: def.bounds.minX - 2, x1: def.bounds.maxX + 2, z0: def.bounds.minZ - 2, z1: def.bounds.maxZ + 2 }
  let guideReportAt = 0
  const here = (spec: GuideSpec) => (spec.to === "place" && spec.id === opts.placeId) || (spec.to === "use" && spec.place === opts.placeId)
  const guideGoal = (spec: GuideSpec | null) => {
    if (!spec || opts.mode !== "visit" || input.blocked || state.kind !== "free") return null
    if (def.floors[body.floor].y > 0.2) return null
    if (spec.to === "use" && spec.place === opts.placeId) {
      let best: { x: number; z: number; d: number } | null = null
      for (const sp of spots) {
        if (sp.use !== spec.use || sp.floor !== body.floor) continue
        const d = Math.hypot(sp.x - body.x, sp.z - body.z)
        if (!best || d < best.d) best = { x: sp.x, z: sp.z, d }
      }
      return best ? { x: best.x, z: best.z, key: `use-${spec.use}`, r: 1.2, via: "direct" as const } : null
    }
    if (here(spec)) return null
    if (def.exit.floor !== body.floor) return null
    return { x: def.exit.x, z: def.exit.z, key: "exit", r: Math.max(1.2, def.exit.radius), via: "exit" as const }
  }

  let nearby: Interactable | null = null
  const door: Interactable = { kind: "door", id: "door", x: def.exit.x, z: def.exit.z, radius: def.exit.radius }
  const findNearby = (): Interactable | null => {
    if (locked || state.kind !== "free") return null
    let best: Interactable | null = null
    let bestD = Infinity
    const consider = (it: Interactable, d: number) => {
      if (d <= it.radius && d < bestD) {
        best = it
        bestD = d
      }
    }
    if (opts.mode === "visit") consider(door, Math.hypot(door.x - body.x, door.z - body.z))
    for (const s of def.seats) consider({ kind: "seat", id: s.id, x: s.x, z: s.z, radius: 1.25, seat: s }, Math.hypot(s.x - body.x, s.z - body.z))
    for (const b of beds) consider({ kind: "bed", id: b.id, x: b.x, z: b.z, radius: 1.6, bed: b }, Math.hypot(b.x - body.x, b.z - body.z))
    // Ponto de uso: perto do ponto OU do móvel (o balcão é comprido).
    for (const sp of spots) {
      const d = Math.min(Math.hypot(sp.x - body.x, sp.z - body.z), Math.hypot(sp.center.x - body.x, sp.center.z - body.z) - 0.4)
      consider({ kind: "spot", id: sp.id, x: sp.x, z: sp.z, radius: 1.3, spot: sp }, Math.max(0, d))
    }
    // Lore v2 F4: NPC que conversa (alcance maior: costuma estar atrás de um balcão)
    for (const n of def.npcs ?? []) {
      if (!n.talk || n.floor !== body.floor) continue
      consider({ kind: "npc", id: `npc-${n.talk}`, x: n.x, z: n.z, radius: 2.6, npc: n.talk }, Math.hypot(n.x - body.x, n.z - body.z))
    }
    return best
  }
  const interactWith = (it: Interactable) => {
    if (it.kind === "door") opts.onExit?.()
    else if (it.kind === "bed") lieOn(it.bed)
    else if (it.kind === "seat") {
      settle(it.seat)
      setState({ kind: "seat", seat: it.seat })
    } else if (it.kind === "spot") {
      // 17/11: balcão com dono → conversa direto com ele (a loja abre depois da fala)
      const owner = opts.spotOwner?.(it.spot.use)
      if (owner) {
        opts.onTalk?.(owner)
        return
      }
      settle(it.spot)
      setState({ kind: "spot", spot: it.spot })
    } else if (it.kind === "npc") opts.onTalk?.(it.npc)
  }

  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(engine.getDeltaTime() / 1000, 0.1)
    let intent: Intent = { x: 0, z: 0, run: false }
    if (!input.blocked) {
      if (input.camDX || input.camDY) {
        follow.rotate(input.camDX * 0.006, input.camDY * 0.004)
        input.camDX = 0
        input.camDY = 0
      }
      if (input.zoom) {
        follow.zoom(input.zoom * 0.8)
        input.zoom = 0
      }
      const axis = moveAxis(input)
      const f = follow.forward()
      intent = { x: f.x * axis.y + f.z * axis.x, z: f.z * axis.y - f.x * axis.x, run: wantsRun(input) }
      if (Math.hypot(intent.x, intent.z) < 0.05) intent = { x: 0, z: 0, run: intent.run }
      // G3/G4: lição travada — só anda dentro do corredor do caminho da seta (joystick e teclado)
      intent = corridorIntent({ x: body.x, z: body.z }, intent)
    }
    if (state.kind !== "free") {
      // Andar = levantar / sair do ponto (como na casa). Internado fica: a alta é da vida.
      if ((intent.x || intent.z) && !locked) getUp()
      move = state.kind === "seat" ? 3 : state.kind === "bed" ? 4 : 0
      body.vx = 0
      body.vz = 0
    }
    if (state.kind === "free") move = stepInterior(body, intent, dt, def, speeds)
    visualFacing = lerpAngle(visualFacing, body.facing, 1 - Math.exp(-12 * dt))
    char.place(body.x, body.z, visualFacing, body.y)
    char.animate(dt, move, Math.hypot(body.vx, body.vz))
    steps.update(move, Math.hypot(body.vx, body.vz), interiorFloor(def, body.floor, body.x, body.z), char.takeFootfalls())
    if (barbells.count) barbells.update(dt, char, pose === "GymSquat", body.x, body.z, body.floor, visualFacing)
    if (kettles.count) kettles.update(dt, char, pose === "GymKettle", body.x, body.z, body.floor)
    for (const n of npcs) {
      n.char.animate(dt, n.npc.pose === "sit" ? 3 : 0, 0)
      n.idle.update(dt, n.npc.pose === "stand" && n.npc.floor === body.floor ? body : null)
    }
    {
      const spec = getGuide()?.spec ?? null
      // já no ponto (sentado/no balcão) ou no prédio-destino sem ponto: chegou
      const atSpot = !!spec && spec.to === "use" && state.kind === "spot" && state.spot.use === spec.use && spec.place === opts.placeId
      const done = atSpot || (!!spec && here(spec) && spec.to === "place")
      const goal = guideGoal(spec)
      const r = guide.update(dt, { x: body.x, z: body.z }, goal, viewBoxes(), guideBounds)
      guideReportAt -= dt
      if (guideReportAt <= 0) {
        guideReportAt = 0.25
        reportGuide({ d: done ? 0 : r ? r.d : null, arrived: done || !!r?.arrived, via: goal?.via ?? "direct", mob: null })
      }
    }
    follow.update(dt, body.x, body.z, viewBoxes(), body.y)
    governor.tick(engine.getDeltaTime())

    const next = findNearby()
    if (next?.id !== nearby?.id) {
      nearby = next
      opts.onNearbyChange?.(nearby)
    }
    if (input.interactQueued) {
      input.interactQueued = false
      if (state.kind !== "free") getUp()
      else if (nearby && !input.blocked) interactWith(nearby)
    }
  })

  // conferência (harness, só em desenvolvimento): posição de mundo de um osso
  if (process.env.NODE_ENV !== "production") (window as unknown as Record<string, unknown>).__placeBone = (n: string) => char.bonePosition(n)?.asArray() ?? null

  // 02/12: sem boneco provisório — a cortina sai com a cena pronta E o meu avatar carregado (10 s: abre assim mesmo).
  let sceneOk = false
  let charOk = false
  let readyOut = false
  const openWhenSet = () => {
    if (disposed || readyOut || !sceneOk || !charOk) return
    readyOut = true
    opts.onReady?.()
  }
  void char.firstLoad.then(() => {
    charOk = true
    openWhenSet()
  })
  setTimeout(() => {
    charOk = true
    openWhenSet()
  }, 10_000)
  scene.executeWhenReady(() => {
    sceneOk = true
    openWhenSet()
  })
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

  return {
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
    },
    interact() {
      if (state.kind !== "free") getUp()
      else if (nearby && !input.blocked) interactWith(nearby)
    },
    stand: getUp,
    setPose(p, at) {
      if (at) settle({ ...at, floor: body.floor })
      pose = p
      char.setPose(p)
    },
    recenter() {
      follow.snapBehind(body.x, body.z, body.facing)
    },
    dispose() {
      steps.dispose()
      musicSnd.dispose()
      if (disposed) return
      disposed = true
      engine.stopRenderLoop()
      detachInput()
      ro.disconnect()
      engine.onContextLostObservable.remove(lost)
      dropAnchor()
      gainFx()
      guide.dispose()
      clearGuideStatus()
      gainPillar.dispose()
      select.dispose()
      barbells.dispose()
      kettles.dispose()
      char.dispose()
      offNpcMarks()
      for (const n of npcs) {
        n.idle.dispose()
        n.char.dispose()
      }
      lib.dispose()
      interior.dispose()
      shadowMat.dispose()
      scene.dispose()
      releaseEngine(engine)
      unlive()
    },
  }
}

/** Nome antigo (mm3d-26). */
export const createHospitalGame = createPlaceGame
