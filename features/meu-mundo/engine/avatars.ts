// features/meu-mundo/engine/avatars.ts
//
// Avatares: Sergio, Ekaterina, classes, deuses e monstros, e as animações de
// locomoção (Idle, Walk, SlowRun), produzidos no Blender (pipeline em MEU MUNDO 3D/pipeline).
// 2026-11-14: o personagem padrão (normal/magro/gordo/forte, pintável) e a feminina saíram.
//
// ═══ O QUE É COMPARTILHADO E O QUE NÃO É ═══
// Compartilhado (seguro): o arquivo de cada corpo é baixado UMA vez (a malha
// de cada jogador reaproveita a geometria do contêiner) e cada TEXTURA tem um
// material só, criado na primeira vez que alguém usa aquele corpo (ver ASSETS.textures).
// NÃO compartilhado: cada jogador tem o próprio esqueleto (nós transformados)
// e os próprios AnimationGroups — clonados do arquivo de animação e ligados
// aos ossos DELE pelo nome. Estado mutável de animação nunca é dividido.
//
// ═══ O QUE ESTE ARQUIVO NÃO CARREGA ═══
// Treinos, boxe e lutas ficam como fonte no Blender e NÃO entram aqui: o
// bairro só conhece os arquivos listados em ASSETS. Ambientes futuros
// (academia, coliseu) terão a própria lista.

import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader"
import { registerBuiltInLoaders } from "@babylonjs/loaders/dynamic"
import { configureCodecs } from "./codecs"
import { bodyHeight } from "../heights"
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"
import { Texture } from "@babylonjs/core/Materials/Textures/texture"
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture"
import { Color3 } from "@babylonjs/core/Maths/math.color"
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector"
import { BoundingInfo } from "@babylonjs/core/Culling/boundingInfo"
import type { Observer } from "@babylonjs/core/Misc/observable"
import { TransformNode } from "@babylonjs/core/Meshes/transformNode"
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder"
import type { AssetContainer, InstantiatedEntries } from "@babylonjs/core/assetContainer"
import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup"
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh"
import type { Mesh } from "@babylonjs/core/Meshes/mesh"
import type { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh"
import "@babylonjs/core/Meshes/instancedMesh"
import type { Node } from "@babylonjs/core/node"
import type { Scene } from "@babylonjs/core/scene"
import type { Plane } from "@babylonjs/core/Maths/math.plane"
import { ANIM_NATURAL_SPEED, type MoveState } from "./motion"
import { BLEND, emoteClipName, FLY_CLIPS, FLY_LEAN, flyLean, flyTargets, HOVER_BOB, HOVER_HEIGHT, isFlyer, LAND, pickLayer, type FlyClip } from "./anim-machine"
import type { BodyId } from "../types"
import { byTall, byYoung, isGod, isTall, isYoungBody } from "../gods"
import { adultBody } from "../characters/rules"
import { byNpcBody } from "../npc-bodies"
import { byMonsterBody, isMonsterBody } from "../monster-bodies"
import { KIMODO_ARCH_FILE, type AvArch } from "../laminas/combat-av/archetypes"
import { ARCHER_BODIES, byClanBody, clanOfBody, GUN_BODIES, isClanBody, CLAN_ANIMS, HAMMER_BODIES, type Clan, type ClanBody } from "../classes"
import { byLineBody, isLineBody, LINE_BODIES, lineBorrowOf, lineOwnFile, lineShapeOf } from "../clan-lines"
import { findTailBones, NPC_TAIL, TailSway } from "./tail-sway"
import { findWingBones, WING, WING_FLAP_BODIES, WingFlap } from "./wing-flap"
import { EarTwitch, findEarBones } from "./ear-twitch"
import { fingerRest, makeFingerFix } from "./finger-bind"

export const AVATAR_ASSET_VERSION = "v3"
/** Arquivo do corpo de cada classe (a versão de cada um; `-lod` = a malha leve). */
/** 10/12: classes com ossos de rabo (Tail1…6, add_tail_chain.py) para o rabo vivo e (`-t1e1`) de orelha (EarL1/2,
 * EarR1/2, add_ear_bone.py) para as orelhas mexendo; só a malha cheia (a leve usa o esqueleto dela por índice e os
 * ossos novos ficam no fim: de longe o rabo e as orelhas só não mexem). */
const CLAN_TAIL: ReadonlySet<string> = new Set(["raposa", "raposa_f", "raposa_adulta", "raposa_adulto"])
const clanBodyFile = (b: ClanBody, suffix = "") =>
  `avatar-${b}-${b === "raposa_adulto" || b === "raposa_f" ? "m58l" : b === "raposa_adulta" ? "m58k" : b === "vampiro" || b === "vampira_adulta" ? "m58j" : b === "vampira" || b === "raposa" ? "m58i" : "m58h"}${suffix || (CLAN_TAIL.has(b) ? "-t1e1" : "")}.glb`
const BASE = `/meu-mundo/avatares/${AVATAR_ASSET_VERSION}/`
const ASSETS = {
  textures: {
    // Sergio, o lutador da RA da Casa Views (pipeline/build_sergio.py): o
    // esqueleto e os pesos são os dele; as animações são as mesmas do bairro.
    sergio: "avatar-sergio-basecolor-512.jpg",
    // Ekaterina (mm3d-30, pipeline/build_ekaterina.py): esqueleto encaixado
    // nas proporções dela, então um conjunto de animações próprio (como o
    // Sergio); 5 mil tris, textura 512, sem malha leve (como o Sergio).
    ekaterina: "avatar-ekaterina-basecolor-512.jpg",
    // Deuses (mm3d-50, pipeline/build_deuses.py): 7 mil tris, textura 1024
    // (2 m de altura e armadura detalhada), sem malha leve (como o Sergio).
    ...byTall((g) => `avatar-${g}-basecolor-1024.jpg`),
    // 2026-11-02: o Brutamontes (só monstro, build_deuses.py com 4 m)
    brutamontes: "avatar-brutamontes-basecolor-1024.jpg",
    // Classes (mm3d-58): mesma receita dos deuses (build_deuses.py), 1,8 m,
    // pesos pela difusão própria (diffuse_weights/tidy_weights).
    // 2026-11-01 (-m58e): modelos novos do Alex, rosto e cabelo com metade dos
    // triângulos do original (resto a 7 mil) e malha leve de 4 mil para quem
    // está longe (pipeline/build_classes_lod.py).
    ...byClanBody((b) => `avatar-${b}-m58e-basecolor-1024.jpg`),
    // 22/11: os NPCs do Tripo (pipeline/npcs + build_deuses.py), mesma receita das classes.
    ...byNpcBody((b) => `avatar-${b}-basecolor-1024.jpg`),
    // 25/11: os JOVENS dos deuses, do Ciborgue e da Dama das Garras (pipeline/npcs YOUNG + build_deuses.py)
    ...byYoung((b) => `avatar-${b}-basecolor-1024.jpg`),
    // 04/12: os monstros dos Domínios v3 (Tripo do Alex → pipeline/npcs + build_deuses.py, ~7 mil tris)
    ...byMonsterBody((b) => `avatar-${b}-basecolor-1024.jpg`),
    // 05/12: as linhas de corpo das classes (clan-lines.ts) — provisório = a textura da classe emprestada
    ...byLineBody((b) => { const s = lineBorrowOf(b); return s ? `avatar-${s}-m58e-basecolor-1024.jpg` : lineOwnFile(b, "basecolor") }),
  } satisfies Record<BodyId, string>,
  bodies: {
    // mm3d-22: pesos do ombro suavizados (pipeline/fix_sergio_shoulder.py) —
    // no skate e na bike o ombro abria um vinco na cava da regata.
    sergio: "avatar-sergio-m22.glb",
    // 2026-10-25: o rosto com a malha original (a redução colapsava as
    // costuras do atlas e deformava o lado direito do rosto); pescoço refeito
    // (build_ekaterina.py 4b): rosto 100% na cabeça — o maxilar esticava na corrida.
    ekaterina: "avatar-ekaterina-pescoco.glb",
    ...byTall((g) => `avatar-${g}.glb`),
    // 2026-11-01 (regra do Alex, 2ª): DEUSES com 3,20 m e Golem/Ciborgue com 4 m
    // (só a escala da raiz; cavaleiro e garras seguem 2 m).
    // 2026-11-02 (-h320p / cavaleiro -p): botas para a frente (`feet_fwd` no build_deuses.py).
    aurion: "avatar-aurion-h320p.glb",
    // 10/12 (-t1, todos os deuses com rabo): ossos Tail1…6 para o rabo vivo (engine/tail-sway.ts); fora do rabo igual
    morkhan: "avatar-morkhan-h320-t1.glb",
    kragor: "avatar-kragor-h320p-t1.glb",
    // 08/12 (-rd1): pesos do Rig Doctor — bone heat no próprio esqueleto + mãos rígidas, soma exata (o anterior
    // reprovava no glTF-Validator: 449 pesos com soma ≠ 1); pele esticada nos clipes 54,5 → 17,3 (pipeline/rigging).
    // 10/12 (-t1e1, também noctis): ossos de orelha (EarL1/2, EarR1/2; engine/ear-twitch.ts) — fora das orelhas igual
    zephyra: "avatar-zephyra-h320-rd1-t1e1.glb",
    maru: "avatar-maru-h320-t1.glb",
    // -h320q: ombreiras inteiras (ponta + corpo) com tronco + clavícula — a ponta estava na cabeça e ficava parada.
    iris: "avatar-iris-h320q.glb",
    noctis: "avatar-noctis-h320p-t1e1.glb",
    // 10/12 (-w1): ossos de asa (Wing*, engine/wing-flap.ts); as penas eram ilhas soltas no braço
    aeryn: "avatar-aeryn-h320p-w1.glb",
    // 22/11 (-p1, pedido do Alex: "ajuste o peso das mãos"): braço, mão e perna pelos ossos do próprio
    // modelo (`arm_chain`/`leg_chain` no build_deuses.py) — a mão saía com peso de perna e o antebraço
    // e a caneleira esticavam em lâmina na corrida; o rabo vai inteiro no quadril.
    varkos: "avatar-varkos-p1.glb",
    cavaleiro: "avatar-cavaleiro-p.glb",
    // 2026-11-07 (-h400b): queixo inteiro na cabeça (`head_rigid` do Golem) — deformava com o pescoço.
    // 08/12 (-rd1): pesos do Rig Doctor — mãos e peças pequenas rígidas, transição endurecida (pedra), soma exata
    // (o anterior reprovava no glTF-Validator: 389 erros); pele esticada nos clipes 154 → 85 (pipeline/rigging).
    golem: "avatar-golem-h400b-rd1.glb",
    // 2026-11-02: -h401 rosto/queixo 100% na cabeça (`head_rigid` no build_deuses.py — estava 70–84% no peito);
    // -h402 ombreiras e placas soltas do ombro andam como bloco (`rigid_pieces`) — esticavam na corrida;
    // -h403 botas para a frente (`feet_fwd`, estavam 32° para fora), como o vampiro adulto.
    // 2026-11-07 -h404: ombro, pulso, pescoço, cabeça e joelho onde o Alex marcou na silhueta (`sh_joint`, `knee_x`);
    // -h405: 2,7 m (era 4 m), personagem e monstro.
    ciborgue: "avatar-ciborgue-h405.glb",
    brutamontes: "avatar-brutamontes-x400.glb",
    // Alturas (regra do Alex, 2026-11-01): jovem 1,70 m (menino) / 1,65 m
    // (menina) (-m58f); adultos 2,70 m (-m58g) — escala da raiz.
    // 2026-11-02 (-m58h): botas viradas para a frente (`feet_fwd` no build_deuses.py) — todos menos o raposa adulto (medida não confiável).
    // 2026-11-02 (-m58i): vampira e raposa jovens com o antebraço limpo (`clean_forearm`; a mão descolava correndo).
    // 2026-11-07 (-m58j): vampiro jovem com os dedos presos à mão (`stiff_fingers`; no skate dobravam) e
    // vampira adulta com a bota de salto inteira no pé (`rigid_feet`; o salto esticava).
    // 2026-11-07 (-m58k): raposa adulta com o rabo inteiro no quadril, chapéu inteiro na cabeça, cabelo das costas
    // sem peso de braço (`tail_hair`) e braço de cima sem peso do peito (`clean_upper_arm`; o braço parecia cortado no cotovelo).
    // 2026-11-07 (-m58l): raposa adulta e raposa jovem fêmea com ombro, cotovelo e pulso onde o Alex marcou
    // na silhueta (`sh_joint` + `el`/`wr` no build_deuses.py; na adulta também o tornozelo, dentro da bota).
    ...byClanBody((b) => clanBodyFile(b)),
    // -p2 (02/12, revisão com os idles): braço/antebraço limpos, cabeça rígida e saia sem rasgo; -p3: mão sem tronco
    // (clean_hand), braço que cai para a frente medido na malha (auto_arm_fwd), manga/cabelo fora do rígido (build_deuses.py);
    // -p4: a saia é a coxa — dividida no meio, cada metade 100% na coxa do seu lado abaixo do quadril (skirt_weights)
    ...byNpcBody((b) => `avatar-${b}-p4.glb`),
    // 10/12 (-t1): NPCs raposa com ossos de rabo (Tail*, engine/tail-sway.ts); -t1e1: + ossos de orelha (engine/ear-twitch.ts)
    ...Object.fromEntries(NPC_TAIL.map((b) => [b, `avatar-${b}-p4-t1e1.glb`])),
    // 25/11 (Alex: "todos ficam adultos, como a raposa e o vampiro"): o corpo jovem até a virada
    // (characters/rules.ts speciesBody); mesma receita dos deuses, altura de jovem da espécie.
    ...byYoung((b) => `avatar-${b}-p4.glb`),
    aeryn_jovem: "avatar-aeryn_jovem-w1.glb", // 10/12: ossos de asa (Wing*, engine/wing-flap.ts)
    // 10/12: ossos de rabo (Tail*, engine/tail-sway.ts)
    maru_jovem: "avatar-maru_jovem-p4-t1.glb",
    // 10/12 (-t1e1): rabo + ossos de orelha (EarL1/2, EarR1/2; engine/ear-twitch.ts)
    ...Object.fromEntries(["zephyra_jovem", "garras_jovem", "kragor_jovem", "noctis_jovem"].map((b) => [b, `avatar-${b}-p4-t1e1.glb`])),
    ciborgue_jovem: "avatar-ciborgue_jovem-p4e1.glb", // 10/12: ossos de orelha (orelha no chapéu)
    ...byMonsterBody((b) => `avatar-${b}-p4.glb`),
    // 10/12 (-w1): ossos de asa (Wing*, engine/wing-flap.ts) — a asa estava no braço
    mon_abutre: "avatar-mon_abutre-w1.glb", mon_condor: "avatar-mon_condor-w1.glb", mon_corvo: "avatar-mon_corvo-w1.glb",
    mon_gaviao: "avatar-mon_gaviao-w1.glb", mon_pardal: "avatar-mon_pardal-w1.glb",
    // 10/12 (-t1): ossos de rabo (Tail*, engine/tail-sway.ts)
    ...Object.fromEntries(["mon_crocodilo", "mon_salamandra", "mon_suricato"].map((b) => [b, `avatar-${b}-p4-t1.glb`])),
    // 10/12 (e1): ossos de orelha (EarL1/2, EarR1/2; engine/ear-twitch.ts) — o chacal também tem rabo
    mon_chacal: "avatar-mon_chacal-p4-t1e1.glb",
    ...Object.fromEntries(["mon_lobo_guerra", "mon_hiena", "mon_texugo", "mon_corujinha"].map((b) => [b, `avatar-${b}-p4e1.glb`])),
    // 05/12: linhas de corpo — provisório = o GLB da classe (mesmo sexo e fase), mais largo/fino pelo esqueleto (LINE_SHAPE)
    ...byLineBody((b) => { const s = lineBorrowOf(b); return s ? clanBodyFile(s) : lineOwnFile(b, "glb") }),
  } satisfies Record<BodyId, string>,
  // Malha leve de cada corpo (mm3d-19, `pipeline/build_avatar_lod.js`):
  // ~1,5 mil triângulos, MESMOS ossos na mesma ordem — usa o esqueleto do
  // avatar, então não anima nada a mais. Corpo sem entrada (Sergio: costuras
  // demais para simplificar) ou arquivo que falhar = só a malha cheia.
  lod: {
    ...byClanBody((b) => clanBodyFile(b, "-lod")),
    // 05/12: linhas de corpo no provisório = a malha leve da classe emprestada
    ...(Object.fromEntries(LINE_BODIES.flatMap((b) => { const s = lineBorrowOf(b); return s ? [[b, clanBodyFile(s, "-lod")]] : [] })) as Partial<Record<BodyId, string>>),
  } as Partial<Record<BodyId, string>>,
  // 2026-10-29 (pipeline/build_idle_a45.py): o Idle de TODOS virou a pose de
  // descanso pedida pelo Alex — braços quase caídos, abertos 22° do CORPO (m52; o m50/m51 mediam da horizontal).
  // 2026-11-01 (m59, pipeline/build_run_arms.py): na CORRIDA o cotovelo fica
  // com ângulo interno de 90° em todo quadro (o clipe ia de ~68° a ~90° e o
  // braço caía no balanço) — pedido do Alex.
  anims: {
    sergio: "anim-locomotion-sergio-m59.glb",
    ekaterina: "anim-locomotion-ekaterina-m59.glb",
  },
  // Pose "Sit" (mm3d-09, pipeline/build_sit.py): só dentro das casas — a rua
  // não baixa estes arquivos.
  sit: {
    sergio: "anim-sit-sergio.glb",
    ekaterina: "anim-sit-ekaterina.glb",
  },
  // Descanso e cansaço (mm3d-13, pipeline/build_rest.py): Lie (deitado de
  // costas), Sleep (dormindo de lado), TiredIdle e TiredWalk (tronco curvado,
  // cabeça baixa). mm3d-28 (pipeline/build_injured.py): + InjuredIdle e
  // InjuredWalk (mocap "Injured Idle/Walk" do Mixamo) para o indisposto.
  // ~144 KB por conjunto; se falhar, o avatar continua com as poses de sempre.
  rest: {
    sergio: "anim-rest-sergio-m28.glb",
    ekaterina: "anim-rest-ekaterina-m28.glb",
  },
  // IDLES de verdade (02/12, pipeline/build_idles_mocap.py; Alex: "eles precisam de idles"): 10
  // clipes de parado do Mixamo. ~340 KB por conjunto (20 fps + meshopt). Se falhar, fica o Idle de sempre.
  // 08/12 (Alex aprovou as do Tripo: "usa só as do Tripo"): os 10 parados vêm do Tripo (MEU MUNDO 3D/pipeline/
  // locomocao/tripo-anim/build_tripo_jogo.py, grupo idles), mesmos nomes. O m82 do Mixamo fica no disco.
  // 10/12 (t2): Shift, Nervous, Warrior, Sad e Old refeitos por texto→movimento, em pé e com o quadril no lugar.
  idles: {
    sergio: "anim-tripo-idles-sergio-t2.glb",
    ekaterina: "anim-tripo-idles-ekaterina-t2.glb",
  },
  // Bicicleta, skate e patins — no referencial do veículo; só a rua baixa
  // estes arquivos. mm3d-22 (pipeline/build_ride_mocap.py): SkateRide (o
  // Skateboarding do Mixamo, 2,2 s em ciclo, com a remada), SkatePush (o
  // trecho da remada, 1 s) e BikePedal (pedalada em ciclo, 0,7 s); SkatesGlide
  // continua o do mm3d-14 (build_ride.py). mm3d-23: SkatesStride (passada dos
  // patins em ciclo, 1,2 s, pipeline/build_skates_stride.py).
  ride: {
    sergio: "anim-ride-sergio-m23.glb",
    ekaterina: "anim-ride-ekaterina-m23.glb",
  },
  // Paint (mm3d-35b, pipeline/build_paint_mocap.py, animações da pasta paint/
  // do Alex): parado mirando (PIdle), atirando parado (PFire), andando (PWalk),
  // correndo (PRun) e de lado (PStrafe) com a arma; pulo (Air, Jump Up) e soco
  // (Punch, Lead Jab). Só o Paint baixa estes arquivos.
  paint: {
    // 35c: pulos novos (Rifle Jump In Place, Run Strafing Jump, Pistol Jump).
    sergio: "anim-paint-sergio-m35c.glb",
    ekaterina: "anim-paint-ekaterina-m35c.glb",
  },
  // Prédios do centro (mm3d-37b, pipeline/build_place_mocap.py, biblioteca de
  // animações do Alex): academia (agachamento, saco de pancada, caixa de
  // salto, abdominal, kettlebell) e a reza da igreja. Só os interiores baixam.
  // Pulo SEM arma fora do Paint (09/12, Kimodo: MEU MUNDO 3D/pipeline/combat-av/kimodo/jump_kimodo.mjs):
  // o Air do pacote do Paint é "Rifle Jump In Place" e o corpo pulava segurando um fuzil invisível.
  // Mesmos nomes de clipe (Air, AirSide, Air2), só o trecho no ar, quadril parado na altura em pé.
  jump: {
    sergio: "anim-jump-kimodo-sergio-k1.glb",
    ekaterina: "anim-jump-kimodo-ekaterina-k1.glb",
  },
  place: {
    sergio: "anim-place-sergio-m37.glb",
    ekaterina: "anim-place-ekaterina-m37.glb",
  },
  // Arena de Boxe (mm3d-44, pipeline/build_boxe_mocap.py com a pasta "boxe"
  // do Alex): guarda, aquecimento, golpes dos combos, esquiva, reações, queda,
  // levantar e vitória; mm3d-45 (build_boxe_steps.py): passadas na guarda.
  // Só a arena baixa.
  boxe: {
    sergio: "anim-boxe-sergio-m45.glb",
    ekaterina: "anim-boxe-ekaterina-m45.glb",
  },
  // Gincana (mm3d-47, pipeline/build_gincana_mocap.py): corrida rápida, pulo
  // sem arma, tombo, levantar, chegada e o mergulho de barriga. Só a Gincana baixa.
  gincana: {
    sergio: "anim-gincana-sergio-m47.glb",
    ekaterina: "anim-gincana-ekaterina-m47.glb",
  },
}
/**
 * Andar e correr das CLASSES (2026-11-02, pipeline/build_classes_locomotion.py,
 * animações do Mixamo que o Alex baixou): trocam só o Walk e o SlowRun (o
 * Idle segue a pose A). O Alex gostou do andar/correr do vampiro adulto e
 * pediu para TODOS: "Walking (1)" + "Running (1)" em cada esqueleto
 * (MM_LOCO_TARGET). `walk`/`run` = m/s que o clipe anda a 1× no esqueleto
 * do conjunto (pé de apoio, build/classes_locomotion*_report.json).
 * -m61 (2026-11-02): mão reta na direção do antebraço (o punho chegava dobrado
 * até 41°; `straight_hands` no build).
 * -kimodo-k1 (07/12, Alex: "está andando com as duas pernas simultâneas ... use o motor Kimodo para animar e
 * corrigir todos"): andar e correr gerados no Kimodo (MEU MUNDO 3D/pipeline/combat-av/kimodo/loco.sh), pé de apoio
 * travado no chão por IK e laço exato (loco_kimodo.mjs). `steps` = onde cada pé encosta, em fração do ciclo
 * (esquerdo e direito misturados, em ordem: os sons de passo caem aí); `gait` = o GAIT_OFFSET (relatorio-<conjunto>.json).
 */
type LocoSet = {
  file: string
  walk: number
  run: number
  gait: number
  steps: { walk: readonly number[]; run: readonly number[] }
  /** Miolo do apoio do pé esquerdo e do direito (fração do ciclo; o fim pode passar de 1): stanceSpeed mede aí cada corpo. */
  stance?: { walk: readonly (readonly [number, number])[]; run: readonly (readonly [number, number])[] }
}
/*
 * 08/12 (Alex: "a gente tá se matando pra criar o correr e tá tudo ruim — tira essas, usa só as do Tripo"): andar,
 * correr, pulo (Air/AirSide/Air2: só o trecho no ar, quadril parado) e pouso (Land) do Tripo, num arquivo por
 * conjunto (MEU MUNDO 3D/pipeline/locomocao/tripo-anim/build_tripo_jogo.py, grupo loco). Walk = a marcha rápida do
 * texto→movimento (t2m_walk_fast/_f; o `walk` pronto anda 0,9 m/s e o jogo 1,9); Walk e SlowRun têm DOIS ciclos cada; passos/apoio/gait do relatório (jogo/tripo-loco-<conjunto>-relatorio.json); m/s = medida do clipe cru
 * × k do quadril (o motor mede de novo no corpo: stanceSpeed). Os Kimodo k3 ficam no disco até o Alex aprovar.
 */
const LOCO = {
  // Sergio, deuses e classes (mesmo esqueleto)
  // 08/12 (Alex: o andar estava "muito sensual"): t2 = mesmo andar com braços, ombros, coluna e quadril puxados para a média
  // do laço (pipeline tripo-anim/neutro_andar.py; pernas intactas); a Ekaterina passa a usar o andar base masculino (o
  // feminino vinha de passarela, braços abertos) — passos/apoio iguais ao do sergio, velocidade × quadril dela.
  // 08/12 (Alex: "ninguém anda empinando a bunda e rebolando... o masculino com menos molejo, quase igual o andar que era
  // antes"): t3 = o Walk volta a ser o do Kimodo k3 (lc_walk3), ciclo repetido 2× para casar com o SlowRun do Tripo (que
  // fica, com pulo e pouso); tripo-anim/andar_kimodo_hibrido.mjs. walk/steps/stance do k3 (fração ÷ 2), gait recalculado.
  sergio: { file: "anim-tripo-loco-sergio-t3.glb", walk: 1.32, run: 3.235, gait: 0.277, steps: { walk: [0.224, 0.466, 0.724, 0.966], run: [0, 0.256, 0.487, 0.744] }, stance: { walk: [[0.517, 0.655], [0.276, 0.414]], run: [[0.256, 0.333], [0.487, 0.564]] } },
  ekaterina: { file: "anim-tripo-loco-ekaterina-t2.glb", walk: 2.73, run: 3.923, gait: 0.256, steps: { walk: [0, 0.275, 0.5, 0.775], run: [0, 0.231, 0.487, 0.744] }, stance: { walk: [[0.025, 0.125], [0.275, 0.375]], run: [[0.231, 0.308], [0.487, 0.564]] } },
} as const satisfies Record<keyof typeof ASSETS.anims, LocoSet>
/**
 * Lore v2 B5: onde o pé pisa em cada clipe, em fração do ciclo (Blender, pé mais baixo de
 * cada lado). No m61 o correr pisa ~0,12 do ciclo antes do andar nos cinco conjuntos
 * (esquerdo: andar 0,50–0,52, correr 0,37; direito 0,96–1,00 × 0,87–0,93). `fallback` =
 * o Walk/SlowRun do arquivo de animações base (m59), quando a locomoção não carregou.
 * 07/12: o deslocamento de cada conjunto mora em LOCO[conjunto].gait.
 */
const GAIT_OFFSET = { fallback: -0.03 } as const
/**
 * 07/12: m/s que o pé de apoio anda no clipe a 1× NESTE corpo — FK de cada perna com os ossos do corpo e as
 * chaves do clipe, do começo ao fim do miolo do apoio de cada pé (média dos dois). Cada corpo tem coxa, canela e quadril próprios
 * (juntas do build_deuses.py); a escala do nó do esqueleto sozinha errava 7–17% nos adultos e o pé de apoio
 * escorregava (harness pipeline/locomocao). null = não deu para medir (fica a escala de sempre).
 */
function stanceSpeed(g: AnimationGroup, byName: Map<string, Node>, wins: readonly (readonly [number, number])[]): number | null {
  const vs = wins.map((w, i) => footSpeed(g, byName, w, i === 0 ? "Left" : "Right")).filter((v): v is number => v !== null)
  return vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null
}
function footSpeed(g: AnimationGroup, byName: Map<string, Node>, win: readonly [number, number], side: "Left" | "Right"): number | null {
  const names = ["mixamorig:Hips", `mixamorig:${side}UpLeg`, `mixamorig:${side}Leg`, `mixamorig:${side}Foot`]
  const nodes = names.map((n) => byName.get(n) as TransformNode | undefined)
  if (nodes.some((n) => !n)) return null
  const skel = nodes[0]!.parent as TransformNode | null
  const anim = (n: Node, p: string) => g.targetedAnimations.find((t) => t.target === n && t.animation.targetProperty === p)?.animation
  const rot0 = anim(nodes[0]!, "rotationQuaternion")
  if (!rot0) return null
  const span = g.to - g.from
  const ankle = (u: number) => {
    const fr = g.from + (((u % 1) + 1) % 1) * span
    let p = ((anim(nodes[0]!, "position")?.evaluate(fr) as Vector3 | undefined) ?? nodes[0]!.position).clone()
    let q = ((rot0.evaluate(fr) as Quaternion | undefined) ?? Quaternion.Identity()).clone()
    for (let i = 1; i < nodes.length; i++) {
      const n = nodes[i]!
      p = p.add(n.position.rotateByQuaternionToRef(q, new Vector3()))
      const lq = (anim(n, "rotationQuaternion")?.evaluate(fr) as Quaternion | undefined) ?? n.rotationQuaternion ?? Quaternion.Identity()
      q = q.multiply(lq)
    }
    return skel ? p.multiplyInPlace(skel.scaling) : p
  }
  const [a, b] = win
  if (!(b > a)) return null
  const d = Vector3.Distance(ankle(a), ankle(b))
  const secs = ((b - a) * span) / (rot0.framePerSecond || 60)
  const v = d / Math.max(1e-3, secs)
  return Number.isFinite(v) && v > 0.05 ? v : null
}
/** Passos do Walk/SlowRun do arquivo base (m59), quando a locomoção não carregou: dois por ciclo. */
const STEPS_FALLBACK = { walk: [0, 0.5], run: [0, 0.5] } as const
/**
 * Corpos VOLUMOSOS andando/correndo (2026-11-02, "os braços do ciborgue ficam
 * indo pra cima e cruzando"): o clipe do Sergio dobra o cotovelo e leva o
 * punho à frente do peito — no Sergio fica natural, no tronco/ombreira enormes
 * cruza a barriga. Depois das animações: braço abre do corpo e o cotovelo
 * desdobra (rad, Z local; eixos do build_run_arms.py), pelo peso do Walk e do
 * SlowRun — o Idle (pose A) não muda. Valores do harness (armfix60.js).
 * `open` (graus, 2026-11-07, Alex: "quando ele andar, deixa 20 graus aberto os braços em relação à cintura"):
 * andando, braço e antebraço ficam a esse ângulo do plano do lado do corpo (absoluto, em toda fase do passo;
 * o balanço para a frente/trás do clipe fica) no lugar do `walk` somado.
 */
const BULKY_LOCO: Partial<Record<BodyId, { walk: [number, number]; run: [number, number]; open?: number }>> = {
  ciborgue: { walk: [0.4, 0.55], run: [0.5, 1.0], open: 20 },
  golem: { walk: [0.4, 0.55], run: [0.5, 1.0] },
}
/**
 * 08/12 (Alex: "quando ele corre está bem estranho, braços estáticos e tremendo, precisa colocar a movimentação dos
 * braços do golem de pedra nele"; depois: "deixe só os colossais como ele com os braços pra trás"): correndo, os
 * COLOSSAIS (≥ COLOSSAL_H m: Golem, Brutamontes, monstros M5) usam o braço do Golem (abre 0,5 rad e desdobra o
 * cotovelo 1,0 rad por cima do SlowRun, o balanço do clipe fica); andando, o clipe puro. Substitui o cotovelo em L /
 * mão a 60° em malha fechada do mesmo dia (travava cotovelo e pulso e tremia).
 */
const RUN_ARMS_GOLEM: { walk: [number, number]; run: [number, number]; open?: number } = { walk: [0, 0], run: [0.5, 1.0] }
const COLOSSAL_H = 3.9
const Vector3Z = new Vector3(0, 0, 1)
const _X = new Vector3(1, 0, 0)
/**
 * Braço e antebraço a `th` rad do plano do lado do corpo (lado = eixo X do nó do esqueleto, pai do quadril),
 * mantendo o balanço para a frente/trás; `w` = quanto da correção (peso do Walk). Giro aplicado no espaço do
 * pai de cada osso (a direção é medida no mundo, depois das animações). Conferido no harness das classes:
 * 20° exatos nas 4 fases do Walk, dos dois lados.
 */
function openArms(hips: TransformNode, segs: TransformNode[], hands: readonly (TransformNode | null)[], th: number, w: number, minOnly = false) {
  const top = hips.parent as TransformNode
  const chain: TransformNode[] = []
  for (let n: Node | null = segs[0].parent; n; n = n.parent) chain.unshift(n as TransformNode)
  for (const n of chain) n.computeWorldMatrix?.(true)
  for (let n: Node | null = segs[2].parent; n && !chain.includes(n as TransformNode); n = n.parent) (n as TransformNode).computeWorldMatrix?.(true)
  hips.computeWorldMatrix(true)
  const X = Vector3.TransformNormal(_X, top.getWorldMatrix()).normalize()
  const hp = hips.getAbsolutePosition()
  for (let i = 0; i < 4; i++) {
    const a = segs[i]
    const b = i % 2 === 0 ? segs[i + 1] : hands[i >> 1]
    if (!b || !a.parent || !a.rotationQuaternion) continue
    ;(a.parent as TransformNode).computeWorldMatrix(true) // antebraço: o braço de cima acabou de girar
    a.computeWorldMatrix(true)
    b.computeWorldMatrix(true)
    const ap = a.getAbsolutePosition()
    const d = b.getAbsolutePosition().subtract(ap).normalize()
    const o = X.scale(Vector3.Dot(ap.subtract(hp), X) >= 0 ? 1 : -1)
    const s = Vector3.Dot(d, o)
    if (minOnly && s >= Math.sin(th)) continue // só abre: o que já está mais aberto fica
    const r = d.subtract(o.scale(s))
    const rl = r.length()
    if (rl < 1e-4) continue
    const dt = o.scale(Math.sin(th)).addInPlace(r.scaleInPlace(Math.cos(th) / rl))
    const inv = (a.parent as TransformNode).getWorldMatrix().clone().invert()
    const dp = Vector3.TransformNormal(d, inv).normalize()
    const dtp = Vector3.TransformNormal(dt, inv).normalize()
    const ax = Vector3.Cross(dp, dtp)
    const len = ax.length()
    if (len < 1e-6) continue
    a.rotationQuaternion = Quaternion.RotationAxis(ax.scaleInPlace(1 / len), Math.atan2(len, Vector3.Dot(dp, dtp)) * w).multiply(a.rotationQuaternion)
  }
}
/** 08/12 (Alex: "o braço ficou cruzado, abre os braços pra eles ficarem retos pra baixo"): parado, braço e antebraço ficam pelo menos esse ângulo (graus) para fora do lado do corpo. */
export const IDLE_ARM_OPEN = 6
/**
 * 09/12 (Alex: "conserta os braços do Aurion no idle, deixa na medida do Morkhan, eles ficam muito juntos"): o osso
 * abre igual em todos, mas a armadura/toga do Aurion é mais larga — o braço encostava. Abertura mínima por corpo.
 */
const IDLE_ARM_OPEN_BODY: Partial<Record<BodyId, number>> = { aurion: 20, aurion_jovem: 22 }
/** Matriz de mundo de `n` e de todos acima dele, recalculadas (o quadro acabou de mudar os ossos). */
function freshWorld(n: TransformNode) {
  const chain: TransformNode[] = []
  for (let p: Node | null = n; p; p = p.parent) chain.unshift(p as TransformNode)
  for (const p of chain) p.computeWorldMatrix?.(true)
}

/** Gira o osso `a` (no espaço do pai) para que a direção `from` (mundo) vire `to`. */
function aimBone(a: TransformNode, from: Vector3, to: Vector3) {
  if (!a.parent || !a.rotationQuaternion) return
  const inv = (a.parent as TransformNode).getWorldMatrix().clone().invert()
  const dp = Vector3.TransformNormal(from, inv).normalize()
  const dt = Vector3.TransformNormal(to, inv).normalize()
  const ax = Vector3.Cross(dp, dt)
  const len = ax.length()
  if (len < 1e-6) return
  a.rotationQuaternion = Quaternion.RotationAxis(ax.scaleInPlace(1 / len), Math.atan2(len, Vector3.Dot(dp, dt))).multiply(a.rotationQuaternion)
}

/** Devolve ao osso a orientação que ele tinha no mundo (`world`, guardada antes de mexer nos pais). */
function keepWorldRotation(n: TransformNode, world: Matrix) {
  if (!n.parent || !n.rotationQuaternion) return
  freshWorld(n.parent as TransformNode)
  const q = new Quaternion()
  if (world.multiply((n.parent as TransformNode).getWorldMatrix().clone().invert()).decompose(undefined, q)) n.rotationQuaternion = q
}

/**
 * 10/12 (Alex: "eles vão para o lado de um jeito que um ser humano não consegue fazer… 30% disso"): nos parados o
 * quadril ia até 10% da altura dele para cada lado (o pé fica a 15%) e o corpo saía de cima das pernas. Fica esta
 * fração de todo o balanço lateral: quadril, inclinação da bacia e do tronco. Os pés não saem do lugar.
 */
export const IDLE_SWAY = 0.3
/** Segundos até a correção entrar inteira, depois que os pés prendem. */
const IDLE_SWAY_IN = 0.5

/**
 * IK de dois ossos (braço → antebraço → mão): o cotovelo dobra no plano em
 * que já está (a pose do clipe decide para onde ele aponta) até a distância
 * ombro–alvo, e o braço gira para a mão chegar ao alvo. `w` mistura com a pose.
 */
function reachBone(a: TransformNode, b: TransformNode, c: TransformNode, target: Vector3, w: number) {
  freshWorld(c)
  const A = a.getAbsolutePosition().clone()
  const B = b.getAbsolutePosition().clone()
  const C = c.getAbsolutePosition().clone()
  const T = C.add(target.subtract(C).scaleInPlace(w))
  const l1 = Vector3.Distance(A, B)
  const l2 = Vector3.Distance(B, C)
  if (l1 < 1e-4 || l2 < 1e-4) return
  const d = Math.max(Math.abs(l1 - l2) + 1e-3, Math.min(l1 + l2 - 1e-3, Vector3.Distance(A, T)))
  const ba = A.subtract(B)
  const bc = C.subtract(B)
  const n = Vector3.Cross(bc, ba)
  if (n.length() > 1e-6) {
    const cur = Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(ba, bc) / (l1 * l2))))
    const want = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2))))
    const bent = bc.rotateByQuaternionToRef(Quaternion.RotationAxis(n.normalize(), cur - want), new Vector3())
    aimBone(b, bc, bent)
    b.computeWorldMatrix(true)
    c.computeWorldMatrix(true)
  }
  aimBone(a, c.getAbsolutePosition().subtract(A), T.subtract(A))
}

/** Altura do tornozelo acima da sola em pé, por conjunto (pipeline/ride_report.json). */
export const ANKLE_REST: Record<keyof typeof ASSETS.ride, number> = { sergio: 0.203, ekaterina: 0.207 }
type AnimSet = keyof typeof ASSETS.anims
// mm3d-50: os deuses usam TODAS as animações do Sergio (build_deuses.py: mesmo
// repouso de rotação, quadril na mesma altura; os 2 m vêm da escala do nó raiz).
const ANIM_SET: Record<BodyId, AnimSet> = { sergio: "sergio", ekaterina: "ekaterina", ...byTall((): AnimSet => "sergio"), ...byClanBody((): AnimSet => "sergio"), ...byNpcBody((): AnimSet => "sergio"), ...byYoung((): AnimSet => "sergio"), ...byMonsterBody((): AnimSet => "sergio"), ...byLineBody((): AnimSet => "sergio"), brutamontes: "sergio" }
const CLIPS = ["Idle", "Walk", "SlowRun"] as const

/** Arquivos de um corpo, para quem desenha o avatar fora do Babylon (o jetpack, mm3d-20). */
export function avatarFiles(id: BodyId) {
  return { body: BASE + ASSETS.bodies[id], texture: BASE + ASSETS.textures[id], anims: BASE + ASSETS.anims[ANIM_SET[id]] }
}

const REST_CLIPS = ["Lie", "Sleep", "TiredIdle", "TiredWalk", "InjuredIdle", "InjuredWalk"] as const
/**
 * Parados (02/12): IdleBreath é o de sempre; IdleShift/IdleLook entram de vez em quando; os
 * de personalidade e de estado vêm do `IdleStyle` (o meu personagem, os velhos).
 */
export const IDLE_CLIPS = ["IdleBreath", "IdleShift", "IdleLook", "IdleHappy", "IdleNervous", "IdleBored", "IdleAngry", "IdleWarrior", "IdleSad", "IdleOld"] as const
export type IdleClip = (typeof IDLE_CLIPS)[number]
/** Variações do parado: `base` (velho, triste) e `extra` (personalidade) entram mais vezes — o de sempre é IdleBreath. */
export interface IdleStyle {
  base?: IdleClip
  extra?: IdleClip
}
/**
 * 09/12 (Alex: "o idle deixa eles assim, parece que vão cair pro lado"): parados do Tripo que entortam o corpo — Shift
 * joga o quadril para o lado e tomba, Sad e Nervous dobram o corpo inteiro para a frente, Warrior agacha cruzando as
 * pernas (folha em MEU MUNDO 3D/pipeline/olhar/harness/out/idles). Ficaram fora das variações até serem refeitos.
 * 10/12: refeitos em pé no t2 (folha em .../harness/out/idles2) — voltam às variações; a lista fica para o próximo torto.
 */
const IDLE_OFF = new Set<IdleClip>([])
/** Variação: uma a cada 9–20 s parado; no máximo 12 s cada. */
const IDLE_GAP: [number, number] = [9, 20]
/** 02/12 (Alex: "o de respiração tem que ser padrão em todo mundo, os outros aparecem se deixar no idle por mais de 1 minuto"). */
const IDLE_CALM = 60
const IDLE_VAR_MAX = 12
const RIDE_CLIPS = ["BikeA", "BikeB", "BikePedal", "SkateRide", "SkatePush", "SkatesGlide", "SkatesStride"] as const
const PAINT_CLIPS = ["PIdle", "PFire", "PWalk", "PRun", "PStrafe", "Air", "AirSide", "Air2", "Punch"] as const
/** Atividade num prédio (mm3d-37b): toca em laço enquanto a pessoa usa o aparelho. */
const PLACE_CLIPS = ["GymSquat", "GymPunch", "GymBoxJump", "GymSitups", "GymKettle", "Pray"] as const
export type PlacePose = (typeof PLACE_CLIPS)[number] | "Run"
/** Arena de Boxe (mm3d-44): BGuard/BWarm/BWin em laço; o resto toca uma vez por cima (boxeAct). */
const BOXE_CLIPS = ["BGuard", "BWarm", "BJab", "BBox0", "BBox1", "BBox2", "BBox3", "BBox4", "BBox5", "BBag", "BDodge", "BHit", "BHitLite", "BStagger", "BFall", "BRise", "BWin", "BStepF", "BStepB", "BStepL", "BStepR"] as const
/**
 * Luta das CLASSES (mm3d-58, Arena das Lâminas): os clipes da classe no
 * lugar do boxe — guarda, corrida/passo de lado e vitória em laço; golpes,
 * pancadas e queda uma vez (boxeAct). Vampiro = espada e escudo; raposa = cajado.
 */
const CLAN_CLIPS = ["RAtk4", "VGSlash", "RIdle", "VIdle", "VRun", "VStrafe", "VSlash1", "VSlash3", "VAtk2", "VHit", "VDie", "VPower", "RBlock", "RRun", "RStrafe", "RAtk1", "RAtk2", "RAtk3", "RHitS", "RHitL", "RDie", "RCast", "VSlash2", "VSlash4", "VSlash5", "VAtk1", "VCombo", "VDie2", "RShot", "RArea1", "RArea2"] as const
export type ClanClip = (typeof CLAN_CLIPS)[number]
/**
 * O BRUTAMONTES (2026-11-02, Arena das Lâminas): o "Pro Melee Axe Pack" do Alex
 * no esqueleto do Sergio (build_classes_mocap.py, classe `brutamontes`). Só o corpo
 * `brutamontes` baixa o arquivo. Parado/andar/correr/defesa em laço; o resto uma vez.
 */
const BRUTE_FILE = "anim-brutamontes-sergio-m62.glb"
/** As arqueiras (mm3d-69): pacote de arco longo do Alex. Um corpo baixa ou um conjunto ou outro; os clipes Ar* vivem na mesma lista. */
const ARCHER_FILE = "anim-arqueiro-sergio-m69.glb"
/** Ciborgue e Noctis (mm3d-70): pacote de fuzil do Alex; clipes Fg*. O Ciborgue também é monstro na mesma luta, por isso este conjunto soma com o do Brutamontes. */
const GUN_FILE = "anim-atirador-sergio-m70.glb"
/** A Dama das Garras (2026-11-06): golpes calculados em pipeline/laminas/build_garras_anim.py. Personagem e monstro. */
const GARRAS_FILE = "anim-garras-sergio-m71.glb"
/**
 * Combat AV (07/12): movimentos gerados OFFLINE no Kimodo (texto → movimento, MEU MUNDO 3D/pipeline/combat-av/kimodo)
 * e levados ao esqueleto de cada corpo. Só os corpos do piloto baixam (Kz = Zephyra, Kg = Golem).
 */
const KIMODO_FILE: Partial<Record<string, string>> = { zephyra: "anim-kimodo-zephyra-k1.glb", golem: "anim-kimodo-golem-k1.glb" }
// 07/12 (elenco): um arquivo por ARQUÉTIPO (laminas/combat-av/archetypes.ts); a luta diz qual em `kimodoArch`
const KIMODO_CLIPS = ["KzIdle", "KzSlash", "KzDash", "KzShield", "KzUlt", "KgIdle", "KgSlash", "KgDash", "KgShield", "KgUlt", "KstIdle", "KstSlash", "KstDash", "KstShield", "KstUlt", "KswIdle", "KswSlash", "KswDash", "KswShield", "KswUlt", "KhmIdle", "KhmSlash", "KhmDash", "KhmShield", "KhmUlt", "KclIdle", "KclSlash", "KclDash", "KclShield", "KclUlt", "KbwIdle", "KbwSlash", "KbwDash", "KbwShield", "KbwUlt", "KgnIdle", "KgnSlash", "KgnDash", "KgnShield", "KgnUlt", "KbxIdle", "KbxSlash", "KbxDash", "KbxShield", "KbxUlt", "KhdIdle", "KhdSlash", "KhdDash", "KhdShield", "KhdUlt", "Km1Idle", "Km1Slash", "Km1Dash", "Km1Shield", "Km1Ult", "KcnIdle", "KcnSlash", "KcnDash", "KcnShield", "KcnUlt", "KstAtk1", "KstAtk2", "KstAtk3", "KstAtk4", "KstCombo", "KstHit", "KstDie", "KswAtk1", "KswAtk2", "KswAtk3", "KswAtk4", "KswCombo", "KswHit", "KswDie", "KhmAtk1", "KhmAtk2", "KhmAtk3", "KhmAtk4", "KhmCombo", "KhmHit", "KhmDie", "KclAtk1", "KclAtk2", "KclAtk3", "KclAtk4", "KclCombo", "KclHit", "KclDie", "KbwAtk1", "KbwAtk2", "KbwAtk3", "KbwAtk4", "KbwCombo", "KbwHit", "KbwDie", "KgnAtk1", "KgnAtk2", "KgnAtk3", "KgnAtk4", "KgnCombo", "KgnHit", "KgnDie", "KbxAtk1", "KbxAtk2", "KbxAtk3", "KbxAtk4", "KbxCombo", "KbxHit", "KbxDie", "KhdAtk1", "KhdAtk2", "KhdAtk3", "KhdAtk4", "KhdCombo", "KhdHit", "KhdDie", "Km1Atk1", "Km1Atk2", "Km1Atk3", "Km1Atk4", "Km1Combo", "Km1Hit", "Km1Die", "KcnAtk1", "KcnAtk2", "KcnAtk3", "KcnAtk4", "KcnCombo", "KcnHit", "KcnDie"] as const
/**
 * Máquina de animações (08/12): o resto dos clipes do Tripo (emoções, gestos, danças, vitória/derrota, golpes e
 * reações), `T_<clipe>`, num arquivo por conjunto que só baixa no primeiro emote (anim-machine.ts EMOTES).
 */
const TRIPO_EXTRA: Record<"sergio" | "ekaterina", string> = { sergio: "anim-tripo-extra-sergio-t1.glb", ekaterina: "anim-tripo-extra-ekaterina-t1.glb" }
/**
 * Voo dos VOADORES (anim-machine.ts FLYING_BODIES): clipes da frente A (texto→movimento no Tripo, pernas de voo do
 * build_tripo_anim.py), renomeados para os nomes do motor (jogo/renomear.js). Sem o arquivo, o voador anda no chão.
 */
// t2 (08/12, Alex): FlyHover novo (cabeça erguida, ombros baixos) + golpes de rajada de energia FlyAtk1..4/FlyCombo
// t3 (09/12, Alex: Brasa adulto pairando "segurando a cabeça"): o FlyHover do Tripo levava as mãos ao rosto; no pairar
// os braços descem (braço ~60° abaixo da horizontal, antebraço à frente). Golpes e o resto do voo iguais ao t2.
// t4 (10/12, Alex: "exclui esses clipes ai completamente"): o t3 sem FlyForward e FlyFast (tirar_clipes.py); o resto igual.
const TRIPO_FLY: Partial<Record<"sergio" | "ekaterina", string>> = { sergio: "anim-tripo-voo-sergio-t4.glb", ekaterina: "anim-tripo-voo-ekaterina-t4.glb" }
/** A textura do Golem com os cristais verdes acesos (pipeline/armas/build_golem_luz.py). */
const GOLEM_LIGHT = "avatar-golem-luz-1024.jpg"
const GARRAS_CLIPS = ["GaIdle", "GaSlashR", "GaSlashL", "GaCross", "GaUpper", "GaSpin", "GaStab", "GaLeap", "GaHit", "GaDodge", "GaRoar"] as const
const BRUTE_CLIPS = ["XIdle", "XLook", "XWalk", "XRun", "XSweep", "X360", "XBack", "XSmash", "XCombo1", "XCombo2", "XCombo3", "XJump", "XKick", "XBlock", "XHitL", "XHitR", "XHitG", "XTaunt", "XThump", "ArIdle", "ArRun", "ArWalkL", "ArWalkB", "ArDraw", "ArOver", "ArShot", "ArBlock", "ArDive", "ArPunch", "ArHitS", "ArHitL", "ArDie", "ArEquip", "FgFire", "FgFire1", "FgPlay1", "FgPlay2", "FgPlay4", "FgRel", "FgWalk", "FgRun", "FgBack", "FgStrafe", "FgStrafe2"] as const
export type BruteClip = (typeof BRUTE_CLIPS)[number]
const BRUTE_LOOP = new Set<string>(["XIdle", "XLook", "XWalk", "XRun", "XBlock", "XThump", "ArIdle", "ArRun", "ArWalkL", "ArWalkB", "ArOver", "FgPlay4", "FgRel", "FgWalk", "FgRun", "FgBack", "FgStrafe", "FgStrafe2"])
const CLAN_LOOP = new Set<string>(["RIdle", "VIdle", "VRun", "VStrafe", "VPower", "RBlock", "RRun", "RStrafe", "RCast"])
/** Gincana (mm3d-47): GRun/GDive/GWin em laço; pulo pela fase do voo; tombo e levantar uma vez. */
const GINCANA_CLIPS = ["GRun", "GJump", "GFall", "GRise", "GWin", "GDive", "GUp"] as const
/** Corrida rápida: m/s que o clipe anda a 1×. */
const GRUN_SPEED = 6.4
/** Estado de animação da Gincana (o mesmo código que viaja na rede, gincana/sim/body.ts ANIM). */
export interface GincanaPose {
  /** 0 parado, 1 correndo, 2 no ar, 3 mergulho, 4 de barriga, 5 derrubado, 6 levantando, 7 na água, 8 chegou. */
  anim: number
  speed: number
  /** Fase do voo (0 saindo, 1 chegando). */
  phase: number
}
/** Passadas na guarda (mm3d-45): velocidade natural de cada clipe (m/s, build_boxe_steps.py). */
const BOXE_STEP_SPEED = { BStepF: 0.91, BStepB: 0.79, BStepL: 0.61, BStepR: 0.61 } as const
export type BoxeClip = (typeof BOXE_CLIPS)[number] | ClanClip | BruteClip | (typeof GARRAS_CLIPS)[number] | (typeof KIMODO_CLIPS)[number]
/** Pose-base da luta: guarda, aquecimento, cansado, machucado, andando para o canto, vitória. */
export type BoxeBase = "FlyHover" | "KzIdle" | "KgIdle" | "GaIdle" | "GaRoar" | "ArIdle" | "ArRun" | "ArWalkL" | "ArWalkB" | "FgPlay4" | "FgRel" | "FgWalk" | "FgRun" | "FgBack" | "FgStrafe" | "FgStrafe2" | "BGuard" | "BWarm" | "BWin" | "TiredIdle" | "InjuredIdle" | "Idle" | "Walk" | "VIdle" | "VPower" | "RBlock" | "RCast" | "RIdle" | "XIdle" | "XWalk" | "XRun" | "XThump"
/** Golpes e reações tocam uma vez (quem dispara é o boxeAct, nunca o laço). */
const BOXE_LOOP = new Set<string>(["BGuard", "BWarm", "BWin", "BStepF", "BStepB", "BStepL", "BStepR"])
const ONE_SHOT = new Set<string>(["Land", "SkatePush", "Air", "AirSide", "Air2", ...BOXE_CLIPS.filter((c) => !BOXE_LOOP.has(c)), "GJump", "GFall", "GRise", "GUp", ...CLAN_CLIPS.filter((c) => !CLAN_LOOP.has(c)), ...BRUTE_CLIPS.filter((c) => !BRUTE_LOOP.has(c)), ...GARRAS_CLIPS.filter((c) => c !== "GaIdle"), ...KIMODO_CLIPS.filter((c) => !c.endsWith("Idle"))])
/** `anim` do ponto de uso (servidor) → clipe. */
export const POSE_OF_ANIM: Record<string, PlacePose> = { run: "Run", squat: "GymSquat", punch: "GymPunch", boxjump: "GymBoxJump", situps: "GymSitups", kettlebell: "GymKettle", pray: "Pray" }
/** Pulos do Paint: 0 parado/à frente, 1 de lado, 2 o segundo pulo (no ar). */
const AIR_CLIPS = ["Air", "AirSide", "Air2"] as const
export type JumpKind = 0 | 1 | 2
type Clip =
  | (typeof CLIPS)[number]
  | "Sit"
  | (typeof REST_CLIPS)[number]
  | IdleClip
  | (typeof RIDE_CLIPS)[number]
  | (typeof PAINT_CLIPS)[number]
  | (typeof PLACE_CLIPS)[number]
  | (typeof BOXE_CLIPS)[number]
  | (typeof GINCANA_CLIPS)[number]
  | (typeof GARRAS_CLIPS)[number]
  | (typeof KIMODO_CLIPS)[number]
  | ClanClip
  | BruteClip
  | "Land"
  | FlyClip
/** Soco (mm3d-35): o jab toca acelerado e dura isto (s). */
const PUNCH_RATE = 2.4
const PUNCH_TIME = 0.7
/** Uma pedalada a cada 2 s (pedido do Alex); a troca de pose leva ~0,45 s. */
export const PEDAL_PERIOD = 2
const PEDAL_SWAP = 0.45
/** Velocidade (m/s) abaixo da qual o veículo conta como parado. */
const RIDE_STOP = 0.3
/**
 * BikePedal (mm3d-22): a 6 m/s a pedalada toca a 1× (uma volta em 0,7 s).
 * O pé direito chega embaixo em 60 % do ciclo (ride_mocap_report.json); a
 * pedivela do modelo tem o braço direito 33,5° à frente do ponto mais baixo.
 */
const PEDAL_NATURAL_SPEED = 6
const PEDAL_RIGHT_LOW = 0.6
const CRANK_MODEL_FROM_LOW = 0.585
/** SkatesStride (mm3d-23): a 5 m/s a passada toca a 1× (uma passada de cada pé em 1,2 s). */
const STRIDE_NATURAL_SPEED = 5
/**
 * Impulso e embalo (mm3d-40b, pedido do Alex): bike e patins dão PUMPS
 * pedaladas/passadas para pegar velocidade e depois seguem embalados (pedais
 * nivelados; patins com as pernas juntas). Voltam a impulsionar ao sair do
 * parado ou quando a velocidade cai abaixo de COAST_DROP da que tinham.
 */
const PUMPS = 3
const COAST_DROP = 0.6
/**
 * Bike (2026-11-21, pedido do Alex no Rolê Noturno): 5 pedaladas e depois
 * ~20 s embalada com os pedais nivelados; então pedala de novo. Na pista de
 * velocidade constante a queda de COAST_DROP nunca chegava e ela só pedalava
 * na largada.
 */
const BIKE_PUMPS = 5
const BIKE_COAST_TIME = 20
/** Fase do BikePedal com os pedais nivelados (o pé direito embaixo fica em 0,6). */
const PEDAL_LEVEL = 0.85

let loadersRegistered = false

/** Registra os carregadores (glTF) uma vez por página. Avatares e casas usam. */
export function ensureLoaders() {
  if (loadersRegistered) return
  configureCodecs()
  registerBuiltInLoaders()
  loadersRegistered = true
}

export class AvatarLibrary {
  /** arquivo de textura → material (um por textura, compartilhado por quem usa). */
  private readonly materials = new Map<string, StandardMaterial>()
  private readonly bodies = new Map<BodyId, Promise<AssetContainer>>()
  private readonly lods = new Map<BodyId, Promise<AssetContainer>>()
  /**
   * Caixa de cada malha do corpo na pose de ligação, feita UMA vez por corpo (2026-11-15): passar
   * todo vértice pelo esqueleto na CPU custava ~20 ms por cópia num PC e travava ~100 ms no
   * celular a cada monstro que aparecia no Domínio. Toda cópia nasce na mesma pose: mesma caixa.
   */
  private readonly bindBoxes = new Map<BodyId, { min: Vector3; max: Vector3 }[]>()
  private readonly anims = new Map<AnimSet, Promise<AssetContainer>>()
  private readonly sits = new Map<AnimSet, Promise<AssetContainer>>()
  private readonly rests = new Map<AnimSet, Promise<AssetContainer>>()
  private readonly idles = new Map<AnimSet, Promise<AssetContainer>>()
  private readonly rides = new Map<AnimSet, Promise<AssetContainer>>()
  private readonly paints = new Map<AnimSet, Promise<AssetContainer>>()
  private readonly jumps = new Map<AnimSet, Promise<AssetContainer>>()
  private readonly places = new Map<AnimSet, Promise<AssetContainer>>()
  private readonly boxes = new Map<AnimSet, Promise<AssetContainer>>()
  private readonly clans = new Map<Clan, Promise<AssetContainer>>()
  private readonly gincanas = new Map<AnimSet, Promise<AssetContainer>>()
  private readonly locos = new Map<AnimSet, Promise<AssetContainer>>()
  private brute: Promise<AssetContainer> | null = null
  private archer: Promise<AssetContainer> | null = null
  private gun: Promise<AssetContainer> | null = null
  private claws: Promise<AssetContainer> | null = null
  private kimodos = new Map<string, Promise<AssetContainer>>()
  private readonly extras = new Map<AnimSet, Promise<AssetContainer>>()
  private readonly flies = new Map<AnimSet, Promise<AssetContainer>>()
  /** Combat AV (07/12): arquétipo do corpo na luta → baixa anim-kimodo-<arch>; sem = só os do piloto por corpo. */
  kimodoArch: AvArch | null = null
  private disposed = false
  /** Instâncias vivas (painel técnico e conferência de descarte). */
  live = 0
  /**
   * Lado máximo da pele (`QualityProfile.avatarSkin`): em 512, as peles de 1024
   * carregam a cópia `-512.jpg` (mesmo desenho, 4× menos memória de GPU). Vale
   * para os materiais criados depois — definir logo após o construtor.
   */
  skinMax: 512 | 1024 = 1024
  /**
   * Pulo fora do Paint (02/12: bairro, centro e Domínios): clipes de ar (Air, AirSide, Air2) do pulo
   * sem arma do Kimodo (09/12; se o arquivo falhar, os do pacote do Paint). Ligar ANTES de criar os personagens.
   */
  withJump = false
  /**
   * Lore v2 D2: biblioteca dos MONSTROS — um personagem que aparece lutando com os golpes de um
   * tipo (Selene de espada, Noctis de arma de fogo) baixa os clipes da classe e os de arma.
   */
  foeRig = false

  private skinFile(file: string) {
    return this.skinMax === 512 ? file.replace(/-1024\.jpg$/, "-512.jpg") : file
  }

  constructor(
    private readonly scene: Scene,
    /** Dentro das casas: cada avatar ganha também a pose de sentar. */
    private readonly withSit = false,
    /** Na rua: poses de bicicleta, skate e patins (mm3d-14). */
    private readonly withRide = false,
    /** A partir daqui (m) o avatar usa a malha leve (mm3d-19). */
    public lodDistance = 24,
    /** No Paint (mm3d-35): pulo e soco. */
    private readonly withPaint = false,
    /** Nos prédios do centro (mm3d-37b): academia e reza. */
    private readonly withPlace = false,
    /** Na Arena de Boxe (mm3d-43): os clipes da luta. */
    private readonly withBoxe = false,
    /** Na Gincana (mm3d-47): corrida, pulo, tombo e mergulho. */
    private readonly withGincana = false,
    /** Na Arena das Lâminas (mm3d-58): os golpes da classe de quem tem corpo de classe. */
    private readonly withClan = false,
    /** Ticket de luta: o kit mecânico prevalece sobre o personagem ativo. */
    private readonly combatClan: Clan | null = null,
  ) {
    ensureLoaders()
  }

  /**
   * Material do corpo. Sem mapas PBR: o próprio basecolor já traz o sombreado
   * do modelo, então o material é simples (difuso + um pouco de emissivo para
   * não escurecer o sombreado que já vem pintado). Um material por textura (as cores
   * do personagem padrão saíram em 2026-11-14: ninguém é pintado).
   */
  private materialFor(id: BodyId, lod = false) {
    const file = this.skinFile(ASSETS.textures[id])
    const key = lod ? `${file}#lod` : file
    let m = this.materials.get(key)
    if (!m) {
      // 10/12: sem a cópia -512 (Brasa adulto -a1 nasceu só com a 1024) o corpo ficava preto no celular;
      // se a 512 falhar, carrega a original.
      const full = ASSETS.textures[id]
      const tex: Texture = new Texture(BASE + file, this.scene, false, false, undefined, undefined,
        file !== full ? () => tex.updateURL(BASE + full) : undefined)
      const mat = new StandardMaterial(`mm-avatar-${key}`, this.scene)
      mat.diffuseTexture = tex
      mat.emissiveTexture = tex
      mat.emissiveColor = new Color3(0.42, 0.42, 0.42)
      mat.diffuseColor = new Color3(0.72, 0.72, 0.72)
      mat.specularColor = new Color3(0, 0, 0)
      // 09/12 (Alex: "quando correm a cintura, o quadril abre e dá pra ver através deles"): a roupa é uma casca de
      // um lado só; na corrida o cinto e a saia se afastam e, sem o lado de dentro, aparecia o fundo pelo vão.
      // Desenhar os dois lados fecha o buraco. Só no corpo de perto: a malha leve (longe) fica com um lado (custo).
      mat.backFaceCulling = lod
      // regra do Alex (2026-11-06): todas as luzes do Golem são verdes; os cristais acendem sozinhos
      if (id === "golem") {
        mat.emissiveTexture = new Texture(BASE + this.skinFile(GOLEM_LIGHT), this.scene, false, false)
        mat.emissiveColor = new Color3(1, 1, 1)
      }
      this.materials.set(key, mat)
      m = mat
    }
    return m
  }

  private body(id: BodyId) {
    let p = this.bodies.get(id)
    if (!p) {
      p = loadSource(BASE + ASSETS.bodies[id], this.scene)
      p.catch(() => this.bodies.delete(id))
      this.bodies.set(id, p)
    }
    return p
  }

  private lodBody(id: BodyId) {
    const file = ASSETS.lod[id]
    if (!file) return Promise.resolve(null)
    let p = this.lods.get(id)
    if (!p) {
      p = loadSource(BASE + file, this.scene)
      p.catch(() => this.lods.delete(id))
      this.lods.set(id, p)
    }
    return p
  }

  private animSet(id: BodyId) {
    const key = ANIM_SET[id]
    let p = this.anims.get(key)
    if (!p) {
      p = loadSource(BASE + ASSETS.anims[key], this.scene)
      p.catch(() => this.anims.delete(key))
      this.anims.set(key, p)
    }
    return p
  }

  private sitSet(id: BodyId) {
    const key = ANIM_SET[id]
    let p = this.sits.get(key)
    if (!p) {
      p = loadSource(BASE + ASSETS.sit[key], this.scene)
      p.catch(() => this.sits.delete(key))
      this.sits.set(key, p)
    }
    return p
  }

  private restSet(id: BodyId) {
    const key = ANIM_SET[id]
    let p = this.rests.get(key)
    if (!p) {
      p = loadSource(BASE + ASSETS.rest[key], this.scene)
      p.catch(() => this.rests.delete(key))
      this.rests.set(key, p)
    }
    return p
  }

  private idleSet(id: BodyId) {
    const key = ANIM_SET[id]
    let p = this.idles.get(key)
    if (!p) {
      p = loadSource(BASE + ASSETS.idles[key], this.scene)
      p.catch(() => this.idles.delete(key))
      this.idles.set(key, p)
    }
    return p
  }

  private paintSet(id: BodyId) {
    const key = ANIM_SET[id]
    let p = this.paints.get(key)
    if (!p) {
      p = loadSource(BASE + ASSETS.paint[key], this.scene)
      p.catch(() => this.paints.delete(key))
      this.paints.set(key, p)
    }
    return p
  }

  private jumpSet(id: BodyId) {
    const key = ANIM_SET[id]
    let p = this.jumps.get(key)
    if (!p) {
      p = loadSource(BASE + ASSETS.jump[key], this.scene)
      p.catch(() => this.jumps.delete(key))
      this.jumps.set(key, p)
    }
    return p
  }

  private boxeSet(id: BodyId) {
    const key = ANIM_SET[id]
    let p = this.boxes.get(key)
    if (!p) {
      p = loadSource(BASE + ASSETS.boxe[key], this.scene)
      p.catch(() => this.boxes.delete(key))
      this.boxes.set(key, p)
    }
    return p
  }

  private clanSet(id: BodyId) {
    // F1: o Cavaleiro Dourado como monstro luta de espada (os cortes dos Vampiros)
    // o deus como monstro de espada usa os mesmos cortes (Marú, Íris, Zéphyra pela regra do Cavaleiro)
    const kit = adultBody(id)
    // 04/12: monstro v3 de espada/cajado (monster-bodies `monsterArms`) usa os cortes do Cavaleiro
    const clan = this.combatClan ?? (HAMMER_BODIES.includes(kit) ? null : clanOfBody(kit)) ?? (kit === "cavaleiro" || (this.foeRig && (isGod(kit) || isMonsterBody(kit))) ? "vampiro" : null)
    if (!clan) return Promise.resolve(null)
    let p = this.clans.get(clan)
    if (!p) {
      p = loadSource(BASE + CLAN_ANIMS[clan], this.scene)
      p.catch(() => this.clans.delete(clan))
      this.clans.set(clan, p)
    }
    return p
  }

  private locoSet(id: BodyId) {
    const key = ANIM_SET[id]
    let p = this.locos.get(key)
    if (!p) {
      p = loadSource(BASE + LOCO[key].file, this.scene)
      p.catch(() => this.locos.delete(key))
      this.locos.set(key, p)
    }
    return p
  }

  /** Emotes (anim-tripo-extra): baixa no primeiro emote de quem usa o conjunto. */
  extraSet(id: BodyId) {
    const key = ANIM_SET[id]
    let p = this.extras.get(key)
    if (!p) {
      p = loadSource(BASE + TRIPO_EXTRA[key], this.scene)
      p.catch(() => this.extras.delete(key))
      this.extras.set(key, p)
    }
    return p
  }

  private flySet(id: BodyId): Promise<AssetContainer | null> {
    const key = ANIM_SET[id]
    const file = TRIPO_FLY[key]
    if (!file || !isFlyer(id)) return Promise.resolve(null)
    let p = this.flies.get(key)
    if (!p) {
      p = loadSource(BASE + file, this.scene)
      p.catch(() => this.flies.delete(key))
      this.flies.set(key, p)
    }
    return p
  }

  private clawSet() {
    if (!this.claws) {
      this.claws = loadSource(BASE + GARRAS_FILE, this.scene)
      this.claws.catch(() => (this.claws = null))
    }
    return this.claws
  }

  private kimodoFile(kit: string) {
    return this.kimodoArch ? KIMODO_ARCH_FILE[this.kimodoArch] : KIMODO_FILE[kit]
  }

  private kimodoSet(kit: string) {
    const file = this.kimodoFile(kit)
    let p = this.kimodos.get(file ?? kit)
    if (!p) {
      p = loadSource(BASE + file, this.scene)
      p.catch(() => this.kimodos.delete(file ?? kit))
      this.kimodos.set(file ?? kit, p)
    }
    return p
  }

  private gunSet() {
    if (!this.gun) {
      this.gun = loadSource(BASE + GUN_FILE, this.scene)
      this.gun.catch(() => (this.gun = null))
    }
    return this.gun
  }

  private archerSet() {
    if (!this.archer) {
      this.archer = loadSource(BASE + ARCHER_FILE, this.scene)
      this.archer.catch(() => (this.archer = null))
    }
    return this.archer
  }

  private bruteSet() {
    if (!this.brute) {
      this.brute = loadSource(BASE + BRUTE_FILE, this.scene)
      this.brute.catch(() => (this.brute = null))
    }
    return this.brute
  }

  private gincanaSet(id: BodyId) {
    const key = ANIM_SET[id]
    let p = this.gincanas.get(key)
    if (!p) {
      p = loadSource(BASE + ASSETS.gincana[key], this.scene)
      p.catch(() => this.gincanas.delete(key))
      this.gincanas.set(key, p)
    }
    return p
  }

  private placeSet(id: BodyId) {
    const key = ANIM_SET[id]
    let p = this.places.get(key)
    if (!p) {
      p = loadSource(BASE + ASSETS.place[key], this.scene)
      p.catch(() => this.places.delete(key))
      this.places.set(key, p)
    }
    return p
  }

  private rideSet(id: BodyId) {
    const key = ANIM_SET[id]
    let p = this.rides.get(key)
    if (!p) {
      p = loadSource(BASE + ASSETS.ride[key], this.scene)
      p.catch(() => this.rides.delete(key))
      this.rides.set(key, p)
    }
    return p
  }

  /** Cria um avatar com esqueleto e animações próprios. */
  async create(body: BodyId, look = ""): Promise<AvatarRig> {
    // corpo que não existe mais (o personagem padrão saiu em 2026-11-14; um "normal" guardado no
    // aparelho ou vindo de uma sala antiga) = Sergio, nunca um arquivo "undefined"
    const id: BodyId = body in ASSETS.bodies ? body : "sergio"
    // A pose de sentar e as de descanso/cansaço são opcionais: se o arquivo
    // falhar, o avatar existe (sentado/deitado fica parado em pé, sem quebrar
    // a casa; cansado anda normal).
    const sitP = this.withSit ? this.sitSet(id).catch(() => null) : Promise.resolve(null)
    const restP = this.restSet(id).catch(() => null)
    const idleP = this.idleSet(id).catch(() => null)
    const rideP = this.withRide ? this.rideSet(id).catch(() => null) : Promise.resolve(null)
    const lodP = this.lodBody(id).catch(() => null)
    // Andar/correr/pulo/pouso do Tripo (08/12): se falhar, ficam o Walk/SlowRun do conjunto de sempre.
    const locoP = this.locoSet(id).catch(() => null)
    // pulo fora do Paint = o Air do Tripo (no mesmo arquivo da locomoção); sem ele, o do Kimodo; o Paint segue com o de fuzil
    const paintP = this.withPaint
      ? this.paintSet(id).catch(() => null)
      : this.withJump
        ? locoP.then((c) => (c?.animationGroups.some((g) => g.name === "Air") ? c : this.jumpSet(id))).catch(() => null)
        : Promise.resolve(null)
    const flyP = this.flySet(id).catch(() => null)
    const placeP = this.withPlace ? this.placeSet(id).catch(() => null) : Promise.resolve(null)
    const boxeP = this.withBoxe ? this.boxeSet(id).catch(() => null) : Promise.resolve(null)
    const gincanaP = this.withGincana ? this.gincanaSet(id).catch(() => null) : Promise.resolve(null)
    // Deus como MONSTRO (chefe do Domínio, luta, deus caçado na cidade): a regra dele é a de um tipo
    // (espada do Cavaleiro, machado do Brutamontes, tiro do Ciborgue) — carrega os três pacotes; sem isso
    // o corpo caía no "Idle" de 2 quadros e ficava parado (Kragor no Vulcão, 15/11).
    // 25/11: o corpo jovem (`<espécie>_jovem`) usa os clipes e o kit do adulto; só o arquivo do corpo é outro
    const kit = adultBody(id) as BodyId
    const foeGod = this.foeRig && isGod(kit)
    // 04/12: monstro v3 armado (espada/cajado = cortes do Cavaleiro; machado/foice = golpes do Brutamontes)
    const foeMon = this.foeRig && isMonsterBody(kit)
    const clanP = this.withClan || (this.withBoxe && kit === "cavaleiro") || (this.foeRig && isClanBody(kit)) || foeGod || foeMon ? this.clanSet(id).catch(() => null) : Promise.resolve(null)
    // quem aparece como monstro (2026-11-06) tem os clipes do personagem mesmo sem kit: Golem e Brutamontes de machado, Ciborgue também atira
    const bruteP = this.withClan && ARCHER_BODIES.includes(kit) ? this.archerSet().catch(() => null) : kit === "brutamontes" || kit === "ciborgue" || kit === "golem" || foeGod || foeMon || (this.withClan && HAMMER_BODIES.includes(kit)) || (this.foeRig && (GUN_BODIES.includes(kit) || HAMMER_BODIES.includes(kit))) ? this.bruteSet().catch(() => null) : Promise.resolve(null)
    const gunP = kit === "ciborgue" || foeGod || ((this.withClan || this.foeRig) && GUN_BODIES.includes(kit)) ? this.gunSet().catch(() => null) : Promise.resolve(null)
    const clawP = kit === "garras" && this.withBoxe ? this.clawSet().catch(() => null) : Promise.resolve(null)
    // Combat AV: sem o arquivo, a luta segue com os clipes de sempre
    const kimoP = this.withBoxe && this.kimodoFile(kit) ? this.kimodoSet(kit).catch(() => null) : Promise.resolve(null)
    const [container, anims, sit, rest, ride, lodC, paint, place, boxe, gincana, clanC, loco, bruteC, gunC, clawC, idleC, kimoC, flyC] = await Promise.all([
      this.body(id),
      this.animSet(id),
      sitP,
      restP,
      rideP,
      lodP,
      paintP,
      placeP,
      boxeP,
      gincanaP,
      clanP,
      locoP,
      bruteP,
      gunP,
      clawP,
      idleP,
      kimoP,
      flyP,
    ])
    if (this.disposed) throw new Error("disposed")
    const entries = container.instantiateModelsToScene((n) => n, false, { doNotInstantiate: true })
    const root = entries.rootNodes[0] as TransformNode
    const byName = new Map<string, Node>()
    for (const n of root.getDescendants(false)) byName.set(n.name, n)
    const groups = {} as Partial<Record<Clip, AnimationGroup>> & Record<(typeof CLIPS)[number], AnimationGroup>
    for (const clip of CLIPS) {
      const src = anims.animationGroups.find((g) => g.name === clip)
      if (!src) throw new Error(`animação ${clip} ausente`)
      const g = src.clone(`${clip}#${++cloneSeq}`, (old: Node) => byName.get(old.name) ?? null, true)
      groups[clip] = g
    }
    // Velocidade natural do passo NESTE corpo: o clipe anda X m/s no tamanho do
    // Sergio; os corpos do build_deuses.py (deuses e classes) crescem pela
    // escala do nó do esqueleto (pai do quadril) — sem isso o adulto de 2,7 m
    // tocava o passo rápido demais e o pé escorregava.
    let natural: { walk: number; run: number } = { ...ANIM_NATURAL_SPEED }
    let gaitOffset: number = GAIT_OFFSET.fallback
    let steps: { walk: readonly number[]; run: readonly number[] } = STEPS_FALLBACK
    let stance: LocoSet["stance"] = undefined
    const locoWalk = loco?.animationGroups.find((g) => g.name === "Walk")
    const locoRun = loco?.animationGroups.find((g) => g.name === "SlowRun")
    if (locoWalk && locoRun) {
      groups.Walk.dispose()
      groups.SlowRun.dispose()
      groups.Walk = locoWalk.clone(`Walk#${++cloneSeq}`, (old: Node) => byName.get(old.name) ?? null, true)
      groups.SlowRun = locoRun.clone(`SlowRun#${++cloneSeq}`, (old: Node) => byName.get(old.name) ?? null, true)
      const l = LOCO[ANIM_SET[id]]
      natural = { walk: l.walk, run: l.run }
      gaitOffset = l.gait
      steps = l.steps
      stance = "stance" in l ? l.stance : undefined
    }
    // 05/12: linha de corpo no provisório — largura/profundidade no nó do esqueleto (a altura segue a escala de sempre)
    const shape = lineShapeOf(id)
    const skel = byName.get("mixamorig:Hips")?.parent as TransformNode | null | undefined
    if (shape && skel) {
      skel.scaling.x *= shape.w
      skel.scaling.z *= shape.d
    }
    const kSkel = Math.abs((byName.get("mixamorig:Hips")?.parent as TransformNode | null)?.scaling.y ?? 1)
    const scaled = isClanBody(id) || isTall(id) || isYoungBody(id) || isLineBody(id) || id === "brutamontes"
    if (scaled && kSkel > 0.5 && kSkel < 5) natural = { walk: natural.walk * kSkel, run: natural.run * kSkel }
    // 07/12: com a locomoção do Kimodo, a velocidade natural é MEDIDA no corpo (stanceSpeed); fora de 0,5–2× da
    // estimativa com a escala do esqueleto (medida estranha) fica a estimativa. Os monstros (fora da lista acima)
    // ficavam com a velocidade do Sergio: o clipe batia no teto de 2,2× e o pé escorregava ~3 m/s.
    if (stance) {
      const kk = !scaled && kSkel > 0.5 && kSkel < 5 ? kSkel : 1
      const mw = stanceSpeed(groups.Walk, byName, stance.walk)
      const mr = stanceSpeed(groups.SlowRun, byName, stance.run)
      if (mw && mw > natural.walk * kk * 0.5 && mw < natural.walk * kk * 2) natural = { ...natural, walk: mw }
      if (mr && mr > natural.run * kk * 0.5 && mr < natural.run * kk * 2) natural = { ...natural, run: mr }
    }
    const sitSrc = sit?.animationGroups.find((g) => g.name === "Sit")
    if (sitSrc) groups.Sit = sitSrc.clone(`Sit#${++cloneSeq}`, (old: Node) => byName.get(old.name) ?? null, true)
    for (const clip of this.withPaint ? PAINT_CLIPS : AIR_CLIPS) {
      const src = paint?.animationGroups.find((g) => g.name === clip)
      if (src) groups[clip] = src.clone(`${clip}#${++cloneSeq}`, (old: Node) => byName.get(old.name) ?? null, true)
    }
    for (const clip of PLACE_CLIPS) {
      const src = place?.animationGroups.find((g) => g.name === clip)
      if (src) groups[clip] = src.clone(`${clip}#${++cloneSeq}`, (old: Node) => byName.get(old.name) ?? null, true)
    }
    for (const clip of BOXE_CLIPS) {
      const src = boxe?.animationGroups.find((g) => g.name === clip)
      if (src) groups[clip] = src.clone(`${clip}#${++cloneSeq}`, (old: Node) => byName.get(old.name) ?? null, true)
    }
    for (const clip of GINCANA_CLIPS) {
      const src = gincana?.animationGroups.find((g) => g.name === clip)
      if (src) groups[clip] = src.clone(`${clip}#${++cloneSeq}`, (old: Node) => byName.get(old.name) ?? null, true)
    }
    for (const clip of CLAN_CLIPS) {
      const src = clanC?.animationGroups.find((g) => g.name === clip)
      if (src) groups[clip] = src.clone(`${clip}#${++cloneSeq}`, (old: Node) => byName.get(old.name) ?? null, true)
    }
    for (const clip of BRUTE_CLIPS) {
      const src = bruteC?.animationGroups.find((g) => g.name === clip) ?? gunC?.animationGroups.find((g) => g.name === clip)
      if (src) groups[clip] = src.clone(`${clip}#${++cloneSeq}`, (old: Node) => byName.get(old.name) ?? null, true)
    }
    for (const clip of GARRAS_CLIPS) {
      const src = clawC?.animationGroups.find((g) => g.name === clip)
      if (src) groups[clip] = src.clone(`${clip}#${++cloneSeq}`, (old: Node) => byName.get(old.name) ?? null, true)
    }
    for (const clip of KIMODO_CLIPS) {
      const src = kimoC?.animationGroups.find((g) => g.name === clip)
      if (src) groups[clip] = src.clone(`${clip}#${++cloneSeq}`, (old: Node) => byName.get(old.name) ?? null, true)
    }
    // pouso pesado (Tripo) e voo dos voadores (frente A; sem o arquivo, o voador anda no chão)
    for (const [set, clip] of [[loco, "Land"], ...FLY_CLIPS.map((c) => [flyC, c] as const)] as const) {
      const src = set?.animationGroups.find((g) => g.name === clip)
      if (src) groups[clip] = src.clone(`${clip}#${++cloneSeq}`, (old: Node) => byName.get(old.name) ?? null, true)
    }
    const feet = [byName.get("mixamorig:LeftFoot"), byName.get("mixamorig:RightFoot")] as (TransformNode | undefined)[]
    const meshes = root.getChildMeshes(false) as AbstractMesh[]
    const known = this.bindBoxes.get(id)
    const reuse = known && known.length === meshes.length ? known : null
    const made: { min: Vector3; max: Vector3 }[] = []
    for (const [i, mesh] of meshes.entries()) {
      mesh.material = this.materialFor(id)
      mesh.isPickable = false
      if (reuse) {
        mesh.setBoundingInfo(new BoundingInfo(reuse[i].min.clone(), reuse[i].max.clone()))
        mesh.getBoundingInfo().scale(1.25)
        continue
      }
      // Caixa COM o esqueleto (pose de ligação, uma vez): a malha é quantizada
      // e a desquantização mora nas matrizes de ligação — sem o esqueleto, a
      // caixa saía em unidades cruas (esfera de 14 km), nada era recortado
      // fora da tela e o LOD do Babylon (distância ao centro da caixa) sempre
      // escolhia a malha leve (mm3d-19). Folga: a animação sai da pose T.
      mesh.skeleton?.prepare(true)
      mesh.refreshBoundingInfo({ applySkeleton: true })
      const bb = mesh.getBoundingInfo().boundingBox
      made.push({ min: bb.minimum.clone(), max: bb.maximum.clone() })
      mesh.getBoundingInfo().scale(1.25)
    }
    if (!reuse) this.bindBoxes.set(id, made)
    const lod = lodC ? this.attachLod(lodC, meshes[0] as Mesh, id, look) : null
    this.live++
    const rig = new AvatarRig(this, id, entries, root, groups, meshes, feet, ANKLE_REST[ANIM_SET[id]], lod)
    rig.cloneFrom = (src: AnimationGroup, name: string) => src.clone(`${name}#${++cloneSeq}`, (old: Node) => byName.get(old.name) ?? null, true)
    rig.natural = natural
    rig.gaitOffset = gaitOffset
    rig.steps = steps
    // Descanso e veículo só viram cópia quando o corpo precisa: com 26 na rua, as 13
    // cópias paradas de cada um eram a maior parte da memória das animações.
    for (const [set, clips] of [[rest, REST_CLIPS], [ride, RIDE_CLIPS], [idleC, IDLE_CLIPS]] as const) {
      for (const clip of clips) {
        const src = set?.animationGroups.find((g) => g.name === clip)
        if (src) rig.lazy(clip, () => src.clone(`${clip}#${++cloneSeq}`, (old: Node) => byName.get(old.name) ?? null, true))
      }
    }
    rig.setLodDistance(this.lodDistance)
    return rig
  }

  /**
   * Malha leve como nível de LOD da cheia: filha dela (sai junto no descarte)
   * e no esqueleto DELA. O Babylon desenha o nível com a matriz e a caixa da
   * malha mestra; a cópia de esqueleto que veio do arquivo é descartada.
   */
  private attachLod(c: AssetContainer, main: Mesh, id: BodyId, look: string): Mesh | null {
    if (!main?.skeleton) return null
    const e = c.instantiateModelsToScene((n) => n, false, { doNotInstantiate: true })
    const mesh = (e.rootNodes[0] as TransformNode | undefined)?.getChildMeshes(false)[0] as Mesh | undefined
    if (!mesh || mesh.getTotalVertices() === 0) {
      e.dispose()
      return null
    }
    mesh.parent = main
    mesh.skeleton = main.skeleton
    mesh.material = this.materialFor(id, true)
    mesh.isPickable = false
    e.rootNodes.forEach((n) => n.dispose())
    e.skeletons.forEach((s) => s.dispose())
    return mesh
  }

  release() {
    this.live--
  }

  dispose() {
    this.disposed = true
    const all = [...this.bodies.values(), ...this.lods.values(), ...this.anims.values(), ...this.sits.values(), ...this.rests.values(), ...this.idles.values(), ...this.rides.values(), ...this.paints.values(), ...this.jumps.values(), ...this.places.values(), ...this.boxes.values(), ...this.gincanas.values(), ...this.clans.values(), ...this.locos.values(), ...this.extras.values(), ...this.flies.values(), ...(this.brute ? [this.brute] : []), ...(this.archer ? [this.archer] : []), ...(this.gun ? [this.gun] : [])]
    for (const p of all) p.then((c) => c.dispose()).catch(() => {})
    this.bodies.clear()
    this.lods.clear()
    this.anims.clear()
    this.sits.clear()
    this.rests.clear()
    this.idles.clear()
    this.rides.clear()
    this.paints.clear()
    this.jumps.clear()
    this.places.clear()
    this.boxes.clear()
    this.gincanas.clear()
    this.clans.clear()
    this.locos.clear()
    this.extras.clear()
    this.flies.clear()
    this.brute = null
    this.archer = null
    this.gun = null
    for (const m of this.materials.values()) {
      m.diffuseTexture?.dispose()
      m.dispose()
    }
    this.materials.clear()
  }
}

/**
 * Arquivo-fonte (corpo, clipes): o carregador do glTF toca sozinho o 1º clipe de
 * cada arquivo (modo FIRST) nos nós do PRÓPRIO contêiner, que nunca entram na
 * cena. Eram 22 clipes × 35 ossos avaliados todo quadro sem nada na tela
 * (peso das cenas, 14/11). Os clipes são clonados para cada corpo; a fonte fica parada.
 */
function loadSource(url: string, scene: Scene) {
  return LoadAssetContainerAsync(url, scene).then((c) => {
    for (const g of c.animationGroups) g.stop()
    return c
  })
}

let cloneSeq = 0

/** Um corpo animado. Não sabe de rede nem de colisão: recebe estado e toca. */
export class AvatarRig {
  private weights: Record<Clip, number> = {
    ...(Object.fromEntries(GARRAS_CLIPS.map((c) => [c, 0])) as Record<(typeof GARRAS_CLIPS)[number], number>),
    ...(Object.fromEntries(KIMODO_CLIPS.map((c) => [c, 0])) as Record<(typeof KIMODO_CLIPS)[number], number>),
    ...(Object.fromEntries(IDLE_CLIPS.map((c) => [c, 0])) as Record<IdleClip, number>),
    ...(Object.fromEntries(FLY_CLIPS.map((c) => [c, 0])) as Record<FlyClip, number>),
    Land: 0,
    Idle: 1, Walk: 0, SlowRun: 0, Sit: 0, Lie: 0, Sleep: 0, TiredIdle: 0, TiredWalk: 0, InjuredIdle: 0, InjuredWalk: 0,
    BikeA: 0, BikeB: 0, BikePedal: 0, SkateRide: 0, SkatePush: 0, SkatesGlide: 0, SkatesStride: 0,
    PIdle: 0, PFire: 0, PWalk: 0, PRun: 0, PStrafe: 0, Air: 0, AirSide: 0, Air2: 0, Punch: 0,
    GymSquat: 0, GymPunch: 0, GymBoxJump: 0, GymSitups: 0, GymKettle: 0, Pray: 0,
    BGuard: 0, BWarm: 0, BJab: 0, BBox0: 0, BBox1: 0, BBox2: 0, BBox3: 0, BBox4: 0, BBox5: 0, BBag: 0,
    BDodge: 0, BHit: 0, BHitLite: 0, BStagger: 0, BFall: 0, BRise: 0, BWin: 0,
    BStepF: 0, BStepB: 0, BStepL: 0, BStepR: 0,
    GRun: 0, GJump: 0, GFall: 0, GRise: 0, GWin: 0, GDive: 0, GUp: 0,
    VIdle: 0, VRun: 0, VStrafe: 0, VSlash1: 0, VSlash3: 0, VAtk2: 0, VHit: 0, VDie: 0, VPower: 0,
    RAtk4: 0, VGSlash: 0, RIdle: 0, RBlock: 0, RRun: 0, RStrafe: 0, RAtk1: 0, RAtk2: 0, RAtk3: 0, RHitS: 0, RHitL: 0, RDie: 0, RCast: 0,
    VSlash2: 0, VSlash4: 0, VSlash5: 0, VAtk1: 0, VCombo: 0, VDie2: 0, RShot: 0, RArea1: 0, RArea2: 0,
    ...(Object.fromEntries(BRUTE_CLIPS.map((c) => [c, 0])) as Record<BruteClip, number>),
  }
  private readonly clips: Clip[]
  /** m/s que o Walk e o SlowRun andam a 1× neste corpo (a biblioteca mede no create). */
  natural: { walk: number; run: number } = { ...ANIM_NATURAL_SPEED }
  /** B5: fração do ciclo do correr = a do andar + isto (o mesmo pé no chão; GAIT_OFFSET). */
  gaitOffset: number = GAIT_OFFSET.fallback
  /** 07/12: onde cada pé encosta no Walk e no SlowRun (fração do ciclo; LOCO[conjunto].steps). */
  steps: { walk: readonly number[]; run: readonly number[] } = STEPS_FALLBACK
  /** Fração do ciclo do Walk/SlowRun no último takeFootfalls (-1 = parado). */
  private stepAt = { walk: -1, run: -1 }
  private disposed = false
  /** Longe ou fora da tela (mm3d-19): a pose fica parada, nada é avaliado. */
  private frozen = false
  private lodAt = -1
  // ── veículo (mm3d-14) ──
  private rideMove: MoveState = 0
  private rideStopped = true
  private rideClock = 0
  /** Segundos que faltam do impulso (skate) ou do passo de saída (patins). */
  private rideStart = 0
  /** Ângulo da pedivela (rad): meia volta por pedalada, junto com a troca de pose. */
  crank = 0
  // ── impulso e embalo (bike e patins, mm3d-40b) ──
  private pumping = true
  private pumps = 0
  private coastRef = 0
  private lastPhase = 0
  /** Segundos embalado desde a última série de pedaladas (bike). */
  private coastFor = 0
  // ── mãos no guidão (bike, 2026-11-21) ──
  private gripFn: (() => [Vector3, Vector3] | null) | null = null
  private gripObs: Observer<Scene> | null = null
  /**
   * Escala do esqueleto (pai do quadril): as classes e os deuses crescem por
   * ela (build_deuses.py); 1 nos corpos do bairro. A bike vai nessa escala.
   */
  readonly skeletonScale: number

  constructor(
    private readonly lib: AvatarLibrary,
    readonly body: BodyId,
    private readonly entries: InstantiatedEntries,
    readonly root: TransformNode,
    private readonly groups: Partial<Record<Clip, AnimationGroup>> & Record<(typeof CLIPS)[number], AnimationGroup>,
    readonly meshes: AbstractMesh[],
    private readonly feet: (TransformNode | undefined)[] = [],
    /** Tornozelo acima da sola, em pé (m). */
    readonly ankleRest = 0.148,
    /** Malha leve (nível de LOD da primeira malha), se carregou. */
    private readonly lod: Mesh | null = null,
  ) {
    // 11/12: dedos conforme a mão (engine/finger-bind.ts) — repouso lido antes da primeira animação
    const fingerRest0 = fingerRest(root.getChildTransformNodes(false))
    this.clips = [...CLIPS, ...(["Sit", "Land", ...FLY_CLIPS, ...PAINT_CLIPS, ...PLACE_CLIPS, ...BOXE_CLIPS, ...GINCANA_CLIPS, ...CLAN_CLIPS, ...BRUTE_CLIPS, ...GARRAS_CLIPS, ...KIMODO_CLIPS] as const).filter((c) => !!groups[c])]
    for (const clip of this.clips) {
      const g = groups[clip]!
      g.weight = this.weights[clip]
      g.start(true, 1)
      if (this.weights[clip] === 0) g.pause()
    }
    const k = Math.abs((this.node("mixamorig:Hips")?.parent as TransformNode | null)?.scaling.y ?? 1)
    this.skeletonScale = k > 0.5 && k < 5 ? k : 1
    const fix = BULKY_LOCO[body] ?? (bodyHeight(body) >= COLOSSAL_H ? RUN_ARMS_GOLEM : undefined)
    if (fix) {
      const bones = ["LeftArm", "RightArm", "LeftForeArm", "RightForeArm"].map((n) => this.node(`mixamorig:${n}`))
      if (bones.every((b) => b?.rotationQuaternion)) {
        const [la, ra, lf, rf] = bones as TransformNode[]
        const hips = this.node("mixamorig:Hips")
        const hands = [this.node("mixamorig:LeftHand"), this.node("mixamorig:RightHand")] as const
        const scene = root.getScene()
        const rz = (a: number) => Quaternion.RotationAxis(Vector3Z, a)
        this.armObs = scene.onAfterAnimationsObservable.add(() => {
          // só quando as animações acabaram de reescrever os ossos (parado/longe = a pose fica, não acumula)
          if (this.frozen || this.disposed) return
          const ww = this.groups.Walk.isPlaying ? this.groups.Walk.weight : 0
          const wr = this.groups.SlowRun.isPlaying ? this.groups.SlowRun.weight : 0
          if (ww + wr < 0.01) return
          const wa = fix.open ? 0 : ww
          const abd = fix.walk[0] * wa + fix.run[0] * wr
          const unb = fix.walk[1] * wa + fix.run[1] * wr
          la.rotationQuaternion!.multiplyInPlace(rz(-abd))
          ra.rotationQuaternion!.multiplyInPlace(rz(abd))
          lf.rotationQuaternion!.multiplyInPlace(rz(-unb))
          rf.rotationQuaternion!.multiplyInPlace(rz(unb))
          if (fix.open && ww > 0.01 && hips?.parent) openArms(hips, [la, lf, ra, rf], hands, (fix.open * Math.PI) / 180, ww)
        })
      }
    }
    // 08/12 (Alex: "quando ele fica no idle ele levanta os ombros lá pra cima, deixa os ombros na altura que ele
    // anda"): os idles do Sergio giram a clavícula para cima (junta do braço 7,2–8,8% da altura acima do Spine2,
    // contra 6,2% andando). No parado a clavícula recebe a rotação dela no Walk (a altura do ombro no tronco só
    // depende dela), pelo peso dos idles.
    {
      const walk = this.groups.Walk
      const shs = (["Left", "Right"] as const).map((sd) => this.node(`mixamorig:${sd}Shoulder`))
      const upa = (["Left", "Right"] as const).map((sd) => [this.node(`mixamorig:${sd}Arm`), this.node(`mixamorig:${sd}ForeArm`)] as const)
      const hips = this.node("mixamorig:Hips")
      const segs = [upa[0][0], upa[0][1], upa[1][0], upa[1][1]]
      const hands = [this.node("mixamorig:LeftHand"), this.node("mixamorig:RightHand")] as const
      const wq = shs.map((n) => {
        const a = n && walk?.targetedAnimations.find((t) => t.target === n && t.animation.targetProperty === "rotationQuaternion")?.animation
        const q = a?.evaluate(walk.from) as Quaternion | undefined
        return q ? q.clone() : null
      })
      if (shs.every((n) => n?.rotationQuaternion) && wq.every((q) => q)) {
        this.shoulderObs = root.getScene().onAfterAnimationsObservable.add(() => {
          if (this.frozen || this.disposed) return
          let w = 0
          for (const c of IDLE_CLIPS) {
            const g = this.peek(c)
            if (g?.isPlaying) w += g.weight
          }
          if (w < 0.01) return
          // o braço pendura da clavícula: baixar a clavícula girava o braço para dentro (mãos cruzadas na barriga,
          // Alex: "o braço ficou cruzado, abre os braços pra eles ficarem retos pra baixo"); o braço de cima volta
          // à direção que tinha no clipe e só o ombro desce
          const dirs = upa.map(([ar, fo]) => {
            if (!ar || !fo) return null
            freshWorld(fo)
            return fo.getAbsolutePosition().subtract(ar.getAbsolutePosition())
          })
          shs.forEach((n, i) => Quaternion.SlerpToRef(n!.rotationQuaternion!, wq[i]!, Math.min(1, w), n!.rotationQuaternion!))
          upa.forEach(([ar, fo], i) => {
            const d0 = dirs[i]
            if (!ar || !fo || !d0) return
            freshWorld(fo)
            aimBone(ar, fo.getAbsolutePosition().subtract(ar.getAbsolutePosition()), d0)
          })
          // e braço/antebraço pelo menos IDLE_ARM_OPEN° para fora do lado do corpo (reto para baixo, a mão não cruza)
          if (hips?.parent && segs.every((x) => x?.rotationQuaternion)) openArms(hips, segs as TransformNode[], hands, ((IDLE_ARM_OPEN_BODY[this.body] ?? IDLE_ARM_OPEN) * Math.PI) / 180, Math.min(1, w), true)
        })
      }
    }
    const legs = (["Left", "Right"] as const).map((s) => [this.node(`mixamorig:${s}UpLeg`), this.node(`mixamorig:${s}Leg`), this.node(`mixamorig:${s}Foot`)])
    if (legs.every((l) => l.every((n) => n?.rotationQuaternion))) {
      this.feetLegs = legs as TransformNode[][]
      this.feetObs = root.getScene().onAfterAnimationsObservable.add(() => this.plantFeet())
    }
    // 11/12 (Alex: "os dedos estão tudo levantado… põe os dedos para baixo, normal, conforme a mão"): o clipe mexe
    // o dedo a partir da pose em que a malha foi modelada, não do repouso do Sergio (engine/finger-bind.ts)
    {
      const skel = this.entries.skeletons[0]
      const ff = skel ? makeFingerFix(skel, fingerRest0) : null
      if (ff?.count) this.fingerObs = root.getScene().onAfterAnimationsObservable.add(() => {
        if (!this.frozen && !this.disposed) ff.apply()
      })
    }
    // 10/12: rabo vivo (engine/tail-sway.ts) em todo corpo cujo GLB tem ossos Tail* (ajuste por corpo em TAIL_BODY)
    {
      const tail = findTailBones(root)
      const hips = this.node("mixamorig:Hips")
      if (tail.length && hips) this.tail = new TailSway(tail, hips, () => !this.frozen && !this.disposed, undefined, body)
    }
    // 10/12: orelhas mexendo (engine/ear-twitch.ts) em todo corpo cujo GLB tem ossos Ear* (ajuste em EAR_BODY)
    {
      const ears = findEarBones(root)
      const head = this.node("mixamorig:Head")
      if (ears && head) this.ears = new EarTwitch(ears, head, () => !this.frozen && !this.disposed, undefined, body)
    }
    // 10/12: asas batendo (engine/wing-flap.ts) nos corpos da lista que têm ossos Wing* no GLB
    if (WING_FLAP_BODIES.has(body)) {
      const wings = findWingBones(root)
      const hips = this.node("mixamorig:Hips")
      if (wings && hips) this.wings = new WingFlap(wings, hips, () => !this.frozen && !this.disposed, undefined, body)
    }
  }

  /** Rabo vivo (só corpos com ossos Tail*). */
  tail: TailSway | null = null
  /** Orelhas mexendo (só corpos com ossos Ear*). */
  ears: EarTwitch | null = null
  /** Asas batendo (só corpos com ossos Wing*). */
  wings: WingFlap | null = null

  private armObs: Observer<Scene> | null = null
  private fingerObs: Observer<Scene> | null = null
  private shoulderObs: Observer<Scene> | null = null

  /**
   * Pés no chão no PARADO (02/12, Alex: "os pés se mexem e não podem, tem que ficar no chão,
   * tem que ter a física, parece que flutuam"). Os idles são do Sergio e cada corpo tem a
   * proporção dele: o pé que o build travou no Sergio andava 1–9 cm nos NPCs. Ao entrar no
   * parado (peso ≥ 0,9) o tornozelo fica preso onde está (no espaço da raiz) e, depois das
   * animações, a perna alcança esse ponto por IK; ao sair (peso < 0,5) solta.
   */
  private feetObs: Observer<Scene> | null = null
  private feetLock: (Vector3 | null)[] | null = null
  private feetLegs: TransformNode[][] | null = null
  /** 0–1: quanto da correção do balanço já entrou (desde que os pés prenderam). */
  private swayIn = 0
  private plantFeet() {
    if (this.frozen || this.disposed) return
    let w = 0
    for (const c of IDLE_CLIPS) {
      const g = this.peek(c)
      if (g?.isPlaying) w += g.weight
    }
    if (w < 0.5) {
      this.feetLock = null
      this.swayIn = 0
      return
    }
    const legs = this.feetLegs!
    const rw = this.root.getWorldMatrix()
    if (!this.feetLock) {
      if (w < 0.9) return
      const inv = rw.clone().invert()
      this.feetLock = legs.map(([, , c]) => {
        freshWorld(c)
        return Vector3.TransformCoordinates(c.getAbsolutePosition(), inv)
      })
      return
    }
    const k = Math.min(1, w)
    const T = this.feetLock.map((t) => (t ? Vector3.TransformCoordinates(t, rw) : null))
    // O pé gira junto quando a coxa e a canela giram: guarda a orientação do clipe (sola no chão) e devolve no fim.
    const soles = legs.map(([, , c]) => {
      freshWorld(c)
      return c.getWorldMatrix().clone()
    })
    this.swayIn = Math.min(1, this.swayIn + this.root.getScene().getEngine().getDeltaTime() / 1000 / IDLE_SWAY_IN)
    const ease = this.swayIn * this.swayIn * (3 - 2 * this.swayIn)
    if (T[0] && T[1]) this.calmSway(T[0], T[1], (1 - IDLE_SWAY) * ease * Math.min(1, (k - 0.5) * 2))
    // Perna que não alcança (o clipe ergue o quadril: "olha em volta" sobe ~5 cm) = pé no ar.
    // O quadril desce o que falta, antes do IK.
    let short = 0
    for (let i = 0; i < legs.length; i++) {
      const t = T[i]
      if (!t) continue
      const [a, b, c] = legs[i]
      freshWorld(c)
      const A = a.getAbsolutePosition()
      const reach = (Vector3.Distance(A, b.getAbsolutePosition()) + Vector3.Distance(b.getAbsolutePosition(), c.getAbsolutePosition())) * 0.985 // folga: joelho reto não dobra
      short = Math.max(short, Vector3.Distance(A, t) - reach)
    }
    const hips = this.node("mixamorig:Hips")
    const hp = hips?.parent as TransformNode | null
    if (short > 0 && hips && hp) {
      const down = Vector3.TransformNormal(new Vector3(0, -short * k, 0), hp.getWorldMatrix().clone().invert())
      hips.position.addInPlace(down)
      hips.computeWorldMatrix(true)
    }
    for (let i = 0; i < legs.length; i++) {
      const t = T[i]
      if (!t) continue
      const [a, b, c] = legs[i]
      reachBone(a, b, c, t, k)
      keepWorldRotation(c, soles[i])
    }
  }

  /**
   * Tira `cut` (0–1) do balanço lateral do parado: o quadril volta para cima do meio dos pés, a bacia e o tronco
   * desentortam na mesma medida e a cabeça continua olhando para onde olhava. As pernas se acertam no IK, depois.
   * Giros por direção (`aimBone`), nunca por ângulo: o esqueleto do glTF é espelhado.
   */
  private calmSway(left: Vector3, right: Vector3, cut: number) {
    const hips = this.node("mixamorig:Hips")
    const spine = this.node("mixamorig:Spine")
    const neck = this.node("mixamorig:Neck")
    const head = this.node("mixamorig:Head")
    const [ul, ur] = this.feetLegs!.map((l) => l[0])
    if (cut <= 0 || !hips?.parent || !spine || !neck || !head) return
    for (const n of [ul, ur, head]) freshWorld(n)
    const rw = this.root.getWorldMatrix()
    const X = Vector3.TransformNormal(_X, rw).normalize()
    const Y = Vector3.TransformNormal(Vector3.UpReadOnly, rw).normalize()
    const lean = () => {
      const d = neck.getAbsolutePosition().subtract(hips.getAbsolutePosition())
      return Math.atan2(Vector3.Dot(d, X), Vector3.Dot(d, Y))
    }
    const look = head.getWorldMatrix().clone()
    const lean0 = lean()
    const u = ul.getAbsolutePosition().subtract(ur.getAbsolutePosition())
    const ux = Vector3.Dot(u, X)
    const roll = Math.atan2(Vector3.Dot(u, Y) * Math.sign(ux), Math.abs(ux))
    const off = Vector3.Dot(hips.getAbsolutePosition().subtract(left.add(right).scaleInPlace(0.5)), X)
    hips.position.addInPlace(Vector3.TransformNormal(X.scale(-off * cut), (hips.parent as TransformNode).getWorldMatrix().clone().invert()))
    aimBone(hips, X, X.scale(Math.cos(roll * cut)).subtractInPlace(Y.scale(Math.sin(roll * cut))))
    freshWorld(neck)
    const turn = lean0 * (1 - cut) - lean()
    aimBone(spine, Y, Y.scale(Math.cos(turn)).addInPlace(X.scale(Math.sin(turn))))
    keepWorldRotation(head, look)
  }

  /**
   * Punhos do guidão no mundo, pedidos a cada quadro (null = sem bike). Depois
   * das animações, as mãos vão até eles por IK, na medida do peso da pedalada:
   * a pose foi feita no corpo de 1,8 m e os braços das classes têm outra
   * proporção — sem isso as mãos ficavam no ar (pedido do Alex, 2026-11-21).
   */
  setGrips(fn: (() => [Vector3, Vector3] | null) | null) {
    this.gripFn = fn
    if (!fn || this.gripObs) return
    const sides = (["Left", "Right"] as const).map((s) => [this.node(`mixamorig:${s}Arm`), this.node(`mixamorig:${s}ForeArm`), this.node(`mixamorig:${s}Hand`)])
    if (!sides.every((c) => c.every((n) => n?.rotationQuaternion))) return
    this.gripObs = this.root.getScene().onAfterAnimationsObservable.add(() => {
      if (this.frozen || this.disposed || !this.gripFn) return
      const w = Math.min(1, (this.peek("BikePedal")?.weight ?? 0) + (this.peek("BikeA")?.weight ?? 0) + (this.peek("BikeB")?.weight ?? 0))
      if (w < 0.01) return
      const g = this.gripFn()
      if (!g) return
      for (let i = 0; i < 2; i++) {
        const [a, b, c] = sides[i] as TransformNode[]
        reachBone(a, b, c, g[i], w)
      }
    })
  }

  setParent(parent: TransformNode) {
    this.root.parent = parent
  }

  setVisible(v: boolean) {
    for (const m of this.meshes) m.isVisible = v
  }

  /** Distância (m) a partir da qual a malha leve entra. */
  setLodDistance(d: number) {
    const main = this.meshes[0] as Mesh | undefined
    if (!this.lod || !main || d === this.lodAt) return
    if (this.lodAt >= 0) main.removeLODLevel(this.lod)
    main.addLODLevel(d, this.lod)
    this.lodAt = d
  }

  get lodDistance() {
    return this.lod ? this.lodAt : Infinity
  }

  /** Clipe que só é copiado no primeiro uso; até lá não existe na cena (`peek` olha sem criar). */
  lazy(clip: Clip, make: () => AnimationGroup) {
    const groups = this.groups
    Object.defineProperty(groups, clip, {
      configurable: true,
      enumerable: true,
      get: () => {
        const g = make()
        Object.defineProperty(groups, clip, { value: g, writable: true, configurable: true, enumerable: true })
        this.clips.push(clip)
        g.weight = 0
        g.start(true, 1)
        g.pause()
        return g
      },
    })
  }

  private peek(clip: Clip) {
    return this.clips.includes(clip) ? this.groups[clip] : undefined
  }

  /** Parar/retomar a animação. Retomando, o próximo update volta a tocar o que tem peso. */
  setFrozen(f: boolean) {
    if (f === this.frozen) return
    this.frozen = f
    if (f) for (const clip of this.clips) this.groups[clip]!.pause()
  }

  get isFrozen() {
    return this.frozen
  }

  /** Está na tela? (planos do quadro anterior; sem malha, conta como sim). */
  inFrustum(planes: Plane[]) {
    const m = this.meshes[0]
    return !m || planes.length === 0 || m.isInFrustum(planes)
  }

  /** Nó do esqueleto pelo nome (a arma do Paint vai na mão, mm3d-35). */
  node(name: string): TransformNode | null {
    return (this.root.getDescendants(false).find((n) => n.name === name) as TransformNode | undefined) ?? null
  }

  /** Posição no mundo dos tornozelos [esquerdo, direito] (patins presos aos pés). */
  feetWorld(): (Vector3 | null)[] {
    return this.feet.map((n) => (n ? n.getAbsolutePosition().clone() : null))
  }

  /**
   * Pesos de quem está num veículo (move 6 bike, 7 skate, 8 patins). Bike: a
   * cada PEDAL_PERIOD em movimento troca A↔B (uma pedalada) e a pedivela dá
   * meia volta junto. Skate: ao sair do parado, o impulso (SkatePush, 1 s) e
   * depois SkateRide. Patins: ao sair do parado, um ciclo de caminhada e
   * depois SkatesGlide. Sem as poses carregadas, fica em repouso.
   */
  /**
   * Conta os ciclos do clipe de impulso (`phase` 0–1) e decide entre
   * impulsionar e seguir embalado. Devolve true quando acabou de voltar a
   * impulsionar (o clipe recomeça do início).
   */
  private effort(moving: boolean, speed: number, phase: number, dt = 0, pumps = PUMPS, coastMax = Infinity) {
    let restart = false
    if (!moving) {
      if (!this.pumping) restart = true
      this.pumping = true
      this.pumps = 0
      this.coastRef = 0
    } else if (this.pumping) {
      if (phase < this.lastPhase - 0.5) this.pumps++
      if (this.pumps >= pumps) {
        this.pumping = false
        this.coastRef = speed
        this.coastFor = 0
      }
    } else {
      this.coastRef = Math.max(this.coastRef, speed)
      this.coastFor += dt
      if (speed < this.coastRef * COAST_DROP || this.coastFor >= coastMax) {
        this.pumping = true
        this.pumps = 0
        restart = true
      }
    }
    this.lastPhase = phase
    return restart
  }

  private rideTargets(dt: number, move: MoveState, speed: number, target: Record<Clip, number>) {
    const have = this.groups
    if (move !== this.rideMove) {
      this.rideMove = move
      this.rideStopped = true
      this.rideClock = 0
      this.rideStart = 0
      this.pumping = true
      this.pumps = 0
      this.coastRef = 0
    }
    const moving = Math.abs(speed) > RIDE_STOP
    if (this.rideStopped && moving) {
      this.rideStopped = false
      if (move === 7 && have.SkatePush) {
        this.rideStart = 1.0
        const g = have.SkatePush
        g.stop()
        g.start(false, 1)
      } else if (move === 8 && !have.SkatesStride) {
        this.rideStart = 1.05
        this.groups.Walk.goToFrame(this.groups.Walk.from)
      }
    } else if (!moving && this.rideStart <= 0) this.rideStopped = true
    this.rideStart = Math.max(0, this.rideStart - dt)
    if (move === 6 && have.BikePedal) {
      // Pedalada em ciclo no ritmo da bike (5 vezes, depois ~20 s embalada
      // com os pedais nivelados, e de novo); a pedivela segue a fase do ciclo.
      const g = have.BikePedal
      const frameOf = () => g.animatables[0]?.masterFrame ?? g.from
      let phase = g.to > g.from ? (frameOf() - g.from) / (g.to - g.from) : 0
      this.effort(moving, Math.abs(speed), phase, dt, BIKE_PUMPS, BIKE_COAST_TIME)
      if (!moving) g.speedRatio = 0
      else if (this.pumping) g.speedRatio = Math.max(0.35, Math.min(2.5, Math.abs(speed) / PEDAL_NATURAL_SPEED))
      else if (g.speedRatio !== 0 && phase >= PEDAL_LEVEL) {
        // terminou a última pedalada: para com os pedais nivelados
        g.goToFrame(g.from + PEDAL_LEVEL * (g.to - g.from))
        g.speedRatio = 0
        phase = PEDAL_LEVEL
      }
      target.BikePedal = 1
      this.crank = CRANK_MODEL_FROM_LOW + 2 * Math.PI * (phase - PEDAL_RIGHT_LOW)
      return true
    }
    if (move === 6 && have.BikeA && have.BikeB) {
      if (moving) this.rideClock += dt
      const stroke = Math.floor(this.rideClock / PEDAL_PERIOD)
      const into = Math.min(1, (this.rideClock - stroke * PEDAL_PERIOD) / PEDAL_SWAP)
      const even = stroke % 2 === 0
      target[even ? "BikeA" : "BikeB"] = 1
      // A pedivela gira junto com a troca de pose (a pose B é a A meia volta adiante).
      // pedalada 0 = pose A (pedivela como no modelo); cada pedalada seguinte gira meia volta.
      this.crank = Math.max(0, stroke - 1 + into) * Math.PI
      return true
    }
    if (move === 7 && have.SkateRide) {
      if (this.rideStart > 0 && have.SkatePush) target.SkatePush = 1
      else target.SkateRide = 1
      // Parado em cima da prancha: agachado (o começo do ciclo), sem remar.
      const g = have.SkateRide
      if (!moving && g.speedRatio !== 0) {
        g.goToFrame(g.from)
        g.speedRatio = 0
      } else if (moving) g.speedRatio = 1
      return true
    }
    if (move === 8 && have.SkatesStride) {
      // Patins: 3 passadas no ritmo da velocidade e depois deslize com as
      // pernas juntas; parado, deslize em pé.
      const g = have.SkatesStride
      const a = g.animatables[0]?.masterFrame ?? g.from
      const phase = g.to > g.from ? (a - g.from) / (g.to - g.from) : 0
      if (this.effort(moving, Math.abs(speed), phase)) {
        g.goToFrame(g.from)
        this.lastPhase = 0
      }
      g.speedRatio = Math.max(0.6, Math.min(1.8, Math.abs(speed) / STRIDE_NATURAL_SPEED))
      if (moving && this.pumping) target.SkatesStride = 1
      else target[have.SkatesGlide ? "SkatesGlide" : "Idle"] = 1
      return true
    }
    if (move === 8 && have.SkatesGlide) {
      if (this.rideStart > 0) target.Walk = 1
      else target.SkatesGlide = 1
      return true
    }
    target.Idle = 1
    return true
  }

  /**
   * Transição suave entre repouso, caminhada e corrida lenta. A velocidade de
   * reprodução segue a velocidade REAL do deslocamento (reduz o deslize dos
   * pés): a animação anda X m/s a 1×, então a taxa é velocidade ÷ X.
   */
  /** No ar (Paint): o clipe do último pulo, uma vez (fica no último quadro). */
  air = false
  private airClip: (typeof AIR_CLIPS)[number] = "Air"
  private punchLeft = 0

  /**
   * Pulou ou saiu do chão (Paint, mm3d-35c/e): escolhe o clipe do tipo do
   * pulo. O clipe NÃO anda pelo relógio: `setAirPhase` põe o quadro pela fase
   * do voo (subida → 1ª metade, alto → meio, descida → 2ª metade), então serve
   * para pulo curto, duplo, quique da cama elástica e queda da borda. O grupo
   * fica tocando PAUSADO — grupo parado não contribui e, com peso 1, o
   * esqueleto voltava à pose de ligação (a pose T que o Alex viu).
   */
  jump(kind: JumpKind) {
    const clip = AIR_CLIPS[kind]
    const g = this.groups[clip] ?? this.groups.Air
    if (!g) return
    this.airClip = this.groups[clip] ? clip : "Air"
    g.play(true)
    g.pause()
    g.goToFrame(g.from)
  }

  /** Fase do voo (0 saindo do chão, 0,5 no alto, 1 chegando ao chão). */
  setAirPhase(p: number) {
    const g = this.groups[this.airClip]
    if (!g) return
    if (!g.isStarted) {
      g.play(true)
      g.pause()
    }
    g.goToFrame(g.from + (g.to - g.from) * Math.max(0, Math.min(1, p)))
  }
  /**
   * Locomoção armada do Paint (mm3d-35b): movimento no referencial do corpo
   * (m/s, frente e direita) e se está atirando. null = a locomoção normal.
   */
  paint: { fwd: number; side: number; firing: boolean } | null = null

  /** Soco (Paint): o jab do começo, uma vez. */
  punch() {
    const g = this.groups.Punch
    if (!g) return
    this.punchLeft = PUNCH_TIME
    g.reset()
    g.speedRatio = PUNCH_RATE
    g.play(true)
  }

  /**
   * Atividade num prédio (mm3d-37b): o clipe do aparelho em laço, parado no
   * lugar; "Run" = a corrida da locomoção (esteira). null = a locomoção normal.
   */
  pose: PlacePose | null = null

  /** Qual parado (02/12): personalidade, triste, velho. null = o de sempre com variações. */
  idleStyle: IdleStyle | null = null
  private idleVar: IdleClip | null = null
  private idleVarLeft = 0
  private idleNext = IDLE_GAP[0] * (0.4 + Math.random() * 0.8)
  /** Segundos parado sem interrupção: as variações só depois de IDLE_CALM. */
  private idleStill = 0

  /** Tem os parados de verdade (o arquivo dos idles carregou)? */
  get hasIdles() {
    return IDLE_CLIPS.some((c) => c in this.groups)
  }

  /** O parado deste quadro (null = sem o arquivo: o Idle de sempre). */
  private idleNow(dt: number): IdleClip | null {
    const base: IdleClip = "IdleBreath"
    // `in` não cria o clipe preguiçoso; ler cria (e o põe na mistura)
    if (!(base in this.groups) || !this.groups[base]) return null
    this.idleStill += dt
    if (this.idleStill < IDLE_CALM && !this.idleVar) return base
    if (this.idleVar) {
      this.idleVarLeft -= dt
      if (this.idleVarLeft > 0) return this.idleVar
      this.idleVar = null
      this.idleNext = IDLE_GAP[0] + Math.random() * (IDLE_GAP[1] - IDLE_GAP[0])
    }
    this.idleNext -= dt
    if (this.idleNext > 0) return base
    const { base: own, extra } = this.idleStyle ?? {}
    const pool = (["IdleLook", ...(extra ? [extra, extra] : []), ...(own ? [own, own, own] : [])] as IdleClip[]).filter((c) => c !== base && !IDLE_OFF.has(c) && c in this.groups)
    const pick = pool[Math.floor(Math.random() * pool.length)]
    if (!pick) {
      this.idleNext = IDLE_GAP[1]
      return base
    }
    const g = this.groups[pick]!
    g.goToFrame(g.from)
    this.idleVar = pick
    this.idleVarLeft = Math.min(IDLE_VAR_MAX, Math.max(2, (g.to - g.from) / 60))
    return pick
  }

  /** Saiu do parado: a próxima variação recomeça a contar. */
  private idleReset() {
    this.idleStill = 0
    this.idleVar = null
    this.idleNext = Math.random() * 8 // os NPCs parados juntos não variam todos no mesmo segundo
  }

  /**
   * Arena de Boxe (mm3d-43): a pose-base em laço (null = a locomoção normal).
   * Quem desenha a luta escolhe a base e dispara os golpes com boxeAct.
   */
  boxe: BoxeBase | null = null
  /** Andando na guarda (mm3d-45): m/s no referencial do corpo (frente, direita). */
  boxeMove = { fwd: 0, side: 0 }
  private boxeClip: BoxeClip | null = null
  private boxeLeft = 0
  private boxeHold = false
  /** Parado no último quadro de um gesto (queda/morte): o grupo pausado não reescreve os ossos. */
  get holding() {
    return this.boxeHold
  }

  /**
   * Toca `clip` uma vez, do trecho `from`–`to` (0–1 do clipe), esticado para
   * durar `dur` segundos. `hold` = ao fim fica parado no último quadro (deitado
   * depois da queda) até o próximo boxeAct ou boxeClear.
   */
  /** O clipe veio para este corpo? (Combat AV: arquivo do Kimodo que não baixou cai no gesto antigo.) */
  hasClip(clip: string) {
    return !!(this.groups as Partial<Record<string, unknown>>)[clip]
  }

  boxeAct(clip: BoxeClip, dur: number, from = 0, to = 1, hold = false) {
    const g = this.groups[clip]
    if (!g || dur <= 0) return false
    const fps = g.targetedAnimations[0]?.animation.framePerSecond || 60
    const f0 = g.from + (g.to - g.from) * from
    const f1 = g.from + (g.to - g.from) * to
    if (this.boxeClip && this.boxeClip !== clip) {
      const old = this.groups[this.boxeClip]
      if (old && !this.boxeHold) old.pause()
    }
    g.stop()
    g.start(false, Math.max(0.05, (f1 - f0) / fps / dur), f0, f1)
    this.boxeClip = clip
    this.boxeLeft = dur
    this.boxeHold = hold
    return true
  }

  /**
   * Gincana (mm3d-47): o estado do corpo (o mesmo código da rede) vira o
   * clipe. Tombo e levantar tocam UMA vez ao entrar no estado (esticados
   * para o tempo do estado); o pulo segue a fase do voo; o resto em laço.
   */
  gincana: GincanaPose | null = null
  private gPrev = -1
  private gOnce: Clip | null = null

  private gincanaOnce(clip: Clip, dur: number, f0 = 0, f1 = 1) {
    const g = this.groups[clip]
    if (!g) return
    const fps = g.targetedAnimations[0]?.animation.framePerSecond || 30
    const a = g.from + (g.to - g.from) * f0
    const b = g.from + (g.to - g.from) * f1
    g.stop()
    g.start(false, Math.max(0.05, (b - a) / fps / dur), a, b)
    this.gOnce = clip
  }

  private gincanaUpdate(dt: number, p: GincanaPose) {
    const have = this.groups
    if (p.anim !== this.gPrev) {
      const from = this.gPrev
      this.gPrev = p.anim
      if (p.anim === 5) this.gincanaOnce("GFall", 0.7)
      else if (p.anim === 6) {
        if (from === 3 || from === 4) this.gincanaOnce(have.GUp ? "GUp" : "GRise", 0.45, 0.3, 1)
        else this.gincanaOnce("GRise", 0.45, 0.5, 1)
      } else if (p.anim === 7) this.gincanaOnce("GFall", 0.4, 0.2, 1)
      else if (p.anim === 2 && have.GJump) {
        have.GJump.play(true)
        have.GJump.pause()
      }
    }
    const target = Object.fromEntries(this.clips.map((c) => [c, 0])) as Record<Clip, number>
    switch (p.anim) {
      case 1:
        target.GRun = 1
        have.GRun!.speedRatio = Math.max(0.55, Math.min(1.9, p.speed / GRUN_SPEED))
        break
      case 2: {
        const g = have.GJump
        if (g) {
          // o começo do clipe é o impulso no chão: no ar, do meio para o fim
          g.goToFrame(g.from + (g.to - g.from) * (0.15 + 0.85 * Math.max(0, Math.min(1, p.phase))))
          target.GJump = 1
        } else target.Idle = 1
        break
      }
      case 3:
      case 4:
        target[have.GDive ? "GDive" : "Idle"] = 1
        break
      case 5:
      case 7:
        target[have.GFall ? "GFall" : "Idle"] = 1
        break
      case 6:
        target[this.gOnce && have[this.gOnce] ? this.gOnce : "Idle"] = 1
        break
      case 8:
        target[have.GWin ? "GWin" : "Idle"] = 1
        break
      default:
        target.Idle = 1
    }
    // troca rápida (o corpo reage na hora), menos entre parado e correndo
    return this.applyWeights(dt, target, 0, p.anim <= 1 ? 12 : 22)
  }

  /** Ritmo de um clipe em laço (andar/correr de monstro na guarda). */
  setClipRate(clip: BoxeClip | BoxeBase, rate: number) {
    const g = this.groups[clip as Clip]
    if (g) g.speedRatio = rate
  }

  /** Há golpe/reação/queda tocando por cima da base? */
  get boxeBusy() {
    return this.boxeClip !== null
  }

  /** Solta o golpe/queda em andamento (volta à base). */
  boxeClear() {
    this.boxeClip = null
    this.boxeLeft = 0
    this.boxeHold = false
  }

  // ── máquina de animações (08/12, anim-machine.ts) ──
  /** Copia um clipe de um arquivo para este esqueleto (a biblioteca põe no create; emotes baixam depois). */
  cloneFrom: ((src: AnimationGroup, name: string) => AnimationGroup) | null = null
  /** Camada que mandou no último quadro (painel técnico e harness). */
  layer: ReturnType<typeof pickLayer> = "ground"
  private emoteClip: Clip | null = null
  private emoteLeft = 0
  private emoteToken = 0
  private emoteOut = 0
  private prevLayer: ReturnType<typeof pickLayer> = "ground"
  private airFor = 0
  private wasAir = false
  private landLeft = 0
  private hoverY = 0
  /** Inclinação do voador (rad) e a rotação original do nó raiz (o glTF já traz uma). */
  private leanX = 0
  private leanBase: Quaternion | null = null
  private leanQ = new Quaternion()
  private hoverClock = Math.random() * 10

  /** Voador com os clipes de voo carregados (sem eles, o marcador: anda no chão). */
  /** Na luta, o voador (Brasa) paira em vez de pisar (08/12, Alex: "deixa ele pairando na luta"); caído, desce. */
  fightHover = false
  /** Vitrine (palco da escolha de classe e do equipar, 09/12, Alex): o voador fica de pé no chão — pairando, sai cortado. */
  grounded = false

  get flyReady() {
    return isFlyer(this.body) && !this.grounded && !!this.peek("FlyHover")
  }

  /**
   * Emote (dança, aceno...; anim-machine.ts EMOTES): o clipe `T_<clipe>` do arquivo extra, baixado no primeiro uso.
   * Sai ao andar, no fim do clipe (uma vez) ou num emote novo. false = não deu (arquivo/clipe ausente).
   */
  async emote(clip: string, loop: boolean): Promise<boolean> {
    const name = emoteClipName(clip) as Clip
    const token = ++this.emoteToken
    let g = this.peek(name)
    if (!g) {
      const c = await this.lib.extraSet(this.body).catch(() => null)
      if (this.disposed || token !== this.emoteToken) return false
      const src = c?.animationGroups.find((x) => x.name === name)
      if (!src || !this.cloneFrom) return false
      g = this.peek(name)
      if (!g) {
        g = this.cloneFrom(src, name)
        this.groups[name] = g
        this.weights[name] = 0
        g.weight = 0
        this.clips.push(name)
      }
    }
    const fps = g.targetedAnimations[0]?.animation.framePerSecond || 30
    g.stop()
    g.start(loop, 1, g.from, g.to)
    this.emoteClip = name
    // a troca de volta começa um pouco antes do fim: o clipe ainda toca enquanto sai
    this.emoteLeft = loop ? Infinity : Math.max(0.4, (g.to - g.from) / fps - 0.35)
    this.idleReset()
    return true
  }

  stopEmote() {
    this.emoteClip = null
    this.emoteToken++
  }

  private emoteOn(dt: number, move: MoveState) {
    if (!this.emoteClip) return false
    this.emoteLeft -= dt
    if (move !== 0 || this.emoteLeft <= 0 || !this.peek(this.emoteClip)) {
      this.emoteClip = null
      return false
    }
    return true
  }

  /** Conta o tempo no ar e, numa queda longa, dispara o pouso pesado (Land) ao chegar ao chão. */
  private trackAir(dt: number) {
    if (this.air) this.airFor += dt
    else if (this.wasAir) {
      const g = this.peek("Land")
      if (g && this.airFor >= LAND.minAir && !this.flyReady) {
        const fps = g.targetedAnimations[0]?.animation.framePerSecond || 30
        const f0 = g.from + (g.to - g.from) * LAND.from
        const f1 = g.from + (g.to - g.from) * LAND.to
        g.stop()
        g.start(false, Math.max(0.05, (f1 - f0) / fps / LAND.dur), f0, f1)
        this.landLeft = LAND.dur
      }
      this.airFor = 0
    }
    this.wasAir = this.air
    this.landLeft = Math.max(0, this.landLeft - dt)
  }

  /** Voador pairando: o corpo sobe HOVER_HEIGHT (× escala do esqueleto) e balança; fora do voo, volta ao chão. */
  private hover(dt: number, on: boolean) {
    if (!isFlyer(this.body) || (!on && this.hoverY === 0)) return
    this.hoverClock += dt
    // com asas batendo, o sobe-desce acompanha a batida (mais curto quando ela acelera); sem asas, o seno fixo
    const w = this.wings
    const bob = w ? w.bob() * WING.bob * Math.sqrt(w.base / w.hz) : Math.sin(this.hoverClock * 2 * Math.PI * HOVER_BOB.hz)
    const want = on ? (HOVER_HEIGHT + bob * HOVER_BOB.amp) * this.skeletonScale : 0
    this.hoverY += (want - this.hoverY) * (1 - Math.exp(-4 * dt))
    if (!on && Math.abs(this.hoverY) < 0.002) this.hoverY = 0
    this.root.position.y = this.hoverY
  }

  /** Voador andando como um carro: inclina para a frente (FLY_LEAN) em volta dos pés; parado, volta reto. */
  private lean(dt: number, deg: number) {
    if (!isFlyer(this.body)) return
    const want = (deg * Math.PI) / 180
    if (want === 0 && this.leanX === 0) return
    if (!this.leanBase) {
      if (!this.root.rotationQuaternion) this.root.rotationQuaternion = Quaternion.FromEulerVector(this.root.rotation)
      this.leanBase = this.root.rotationQuaternion.clone()
    }
    this.leanX += (want - this.leanX) * (1 - Math.exp(-FLY_LEAN.k * dt))
    if (want === 0 && Math.abs(this.leanX) < 0.0005) this.leanX = 0
    // eixo X do pai (o holder gira em Y e a frente é +Z): ângulo positivo leva a cabeça para a frente
    Quaternion.RotationAxisToRef(Vector3.RightReadOnly, this.leanX, this.leanQ)
    this.leanQ.multiplyToRef(this.leanBase, this.root.rotationQuaternion!)
  }

  update(dt: number, move: MoveState, speed: number, tired = false, unwell = false) {
    if (this.disposed || this.frozen) return
    const punching = this.punchLeft > 0 && !!this.groups.Punch
    const flying = this.flyReady && move < 3
    const air = this.air && !!this.groups[this.airClip] && !flying
    this.trackAir(dt)
    const layer = pickLayer({
      gincana: !!(this.gincana && this.groups.GRun),
      fight: !!this.boxe,
      place: !!(this.pose && (this.pose === "Run" || this.groups[this.pose])),
      paint: punching || air || !!(this.paint && this.groups.PIdle),
      ride: move >= 6,
      emote: this.emoteOn(dt, move),
      fly: flying,
    })
    // saindo de um emote andando: a troca de volta é rápida por um instante (o corpo responde ao controle)
    this.emoteOut = this.layer === "emote" && layer !== "emote" ? 0.4 : Math.max(0, this.emoteOut - dt)
    this.prevLayer = this.layer
    this.layer = layer
    this.hover(dt, layer === "fly" || (layer === "fight" && this.fightHover && this.flyReady && !this.boxeHold))
    this.lean(dt, layer === "fly" && move !== 0 ? flyLean(speed, this.natural) : 0)
    if (layer !== "emote" && layer !== "ground" && this.emoteClip) this.stopEmote()
    if (layer === "gincana") return this.gincanaUpdate(dt, this.gincana!)
    if (layer === "fight" && this.boxe) {
      const target = Object.fromEntries(this.clips.map((c) => [c, 0])) as Record<Clip, number>
      const act = this.boxeClip ? this.groups[this.boxeClip] : undefined
      if (act && this.boxeLeft <= 0 && this.boxeHold && act.isPlaying) {
        // fim da queda: parado no último quadro (grupo pausado com peso continua valendo)
        act.goToFrame(act.to)
        act.pause()
      }
      this.boxeLeft -= dt
      if (act && (this.boxeLeft > 0 || this.boxeHold)) target[this.boxeClip!] = 1
      else {
        this.boxeClip = null
        const base = this.groups[this.boxe] ? this.boxe : "Idle"
        // andando na guarda (mm3d-45): a passada da direção, no ritmo das pernas
        const { fwd, side } = this.boxeMove
        const v = Math.hypot(fwd, side)
        const m = base === "BGuard" && this.groups.BStepF ? Math.min(1, v / 0.3) : 0
        // Classes: andando na guarda = a corrida da classe (frente) ou o passo de lado.
        const cl = base === "VIdle" ? "V" : base === "RBlock" || base === "RIdle" ? "R" : base === "XIdle" ? "X" : null
        if (cl && v > 0.3) {
          // o machado (Brutamontes) não tem passo de lado: corre para qualquer direção
          const sideways = cl !== "X" && Math.abs(side) > Math.abs(fwd) * 1.2
          const clip = (sideways ? `${cl}Strafe` : `${cl}Run`) as Clip
          const g = this.groups[clip]
          if (g) {
            target[clip] = 1
            g.speedRatio = Math.max(0.6, Math.min(1.6, v / (sideways ? 2 : 4)))
            return this.applyWeights(dt, target, 0, 14)
          }
        }
        target[base] = 1 - m
        if (m > 0) {
          const parts = { BStepF: Math.max(0, fwd), BStepB: Math.max(0, -fwd), BStepR: Math.max(0, side), BStepL: Math.max(0, -side) }
          const sum = parts.BStepF + parts.BStepB + parts.BStepR + parts.BStepL || 1
          for (const [clip, w] of Object.entries(parts) as [keyof typeof BOXE_STEP_SPEED, number][]) {
            target[clip] = (m * w) / sum
            const g = this.groups[clip]
            if (g) g.speedRatio = Math.max(0.6, Math.min(1.9, v / BOXE_STEP_SPEED[clip]))
          }
        }
      }
      return this.applyWeights(dt, target, this.boxe === "Walk" ? speed : 0, 14)
    }
    if (layer === "place" && this.pose) {
      const target = Object.fromEntries(this.clips.map((c) => [c, 0])) as Record<Clip, number>
      target[this.pose === "Run" ? "SlowRun" : this.pose] = 1
      // Esteira: a corrida no ritmo de quem corre a ~3,4 m/s.
      return this.applyWeights(dt, target, this.pose === "Run" ? 3.4 : 0)
    }
    // Paint (mm3d-35): soco vence o pulo, que vence a locomoção (armada, se houver).
    if (layer === "paint") {
      this.punchLeft = Math.max(0, this.punchLeft - dt)
      const target = Object.fromEntries(this.clips.map((c) => [c, 0])) as Record<Clip, number>
      if (punching) target.Punch = 1
      else if (air) target[this.airClip] = 1
      else {
        const p = this.paint!
        const moving = Math.hypot(p.fwd, p.side) > 0.35
        if (!moving) target[p.firing && this.groups.PFire ? "PFire" : "PIdle"] = 1
        else if (Math.abs(p.side) > Math.abs(p.fwd) * 1.2 && this.groups.PStrafe) {
          target.PStrafe = 1
          // a fonte anda para a ESQUERDA; para a direita, ao contrário
          this.groups.PStrafe.speedRatio = (p.side > 0 ? -1 : 1) * Math.max(0.6, Math.min(1.8, Math.abs(p.side) / 2.6))
        } else if (speed > 5.5 && p.fwd > 0 && this.groups.PRun) {
          target.PRun = 1
          this.groups.PRun.speedRatio = Math.max(0.7, Math.min(1.6, speed / 6.2))
        } else if (this.groups.PWalk) {
          target.PWalk = 1
          this.groups.PWalk.speedRatio = (p.fwd < -0.2 ? -1 : 1) * Math.max(0.7, Math.min(1.9, speed / 3.4))
        } else target.Walk = 1
      }
      return this.applyWeights(dt, target, speed)
    }
    if (layer === "ride") return this.applyWeights(dt, this.rideTargetsFor(dt, move, speed), 1)
    this.rideMove = 0
    if (layer === "emote") {
      const target = Object.fromEntries(this.clips.map((c) => [c, 0])) as Record<Clip, number>
      target[this.emoteClip!] = 1
      return this.applyWeights(dt, target, 0, BLEND.emote)
    }
    if (layer === "fly") {
      this.idleReset()
      const target = Object.fromEntries(this.clips.map((c) => [c, 0])) as Record<Clip, number>
      Object.assign(target, flyTargets(this.air, (c: FlyClip) => !!this.peek(c)))
      return this.applyWeights(dt, target, speed, BLEND.fly)
    }
    const have = this.groups
    // Sentado (3), deitado (4) ou dormindo (5) sem a pose carregada: fica em
    // repouso. Dormindo sem "Sleep" usa "Lie".
    const sit = move === 3 && !!have.Sit
    const sleep = move === 5 && !!have.Sleep
    const lie = (move === 4 || (move === 5 && !sleep)) && !!have.Lie
    const still = move === 0 || (move >= 3 && !sit && !sleep && !lie)
    // Indisposto (saúde perto do hospital, mm3d-28) vence o cansado (ritmo < 1,
    // mm3d-13): um estado de corpo inteiro por vez, nunca os dois somados.
    const sickIdle = unwell && !!have.InjuredIdle
    const sickWalk = unwell && !!have.InjuredWalk
    const tiredIdle = tired && !sickIdle && !!have.TiredIdle
    const tiredWalk = tired && !sickWalk && !!have.TiredWalk
    const plain = still && !tiredIdle && !sickIdle && !sit && !sleep && !lie && move === 0
    const idle = plain ? this.idleNow(dt) : null
    if (!plain) this.idleReset()
    const target: Record<Clip, number> = {
      ...(Object.fromEntries(GARRAS_CLIPS.map((c) => [c, 0])) as Record<(typeof GARRAS_CLIPS)[number], number>),
    ...(Object.fromEntries(KIMODO_CLIPS.map((c) => [c, 0])) as Record<(typeof KIMODO_CLIPS)[number], number>),
      ...(Object.fromEntries(IDLE_CLIPS.map((c) => [c, c === idle ? 1 : 0])) as Record<IdleClip, number>),
      ...(Object.fromEntries(FLY_CLIPS.map((c) => [c, 0])) as Record<FlyClip, number>),
      Land: 0,
      Idle: still && !tiredIdle && !sickIdle && !idle ? 1 : 0,
      Walk: move === 1 && !tiredWalk && !sickWalk ? 1 : 0,
      SlowRun: move === 2 ? 1 : 0,
      Sit: sit ? 1 : 0,
      Lie: lie ? 1 : 0,
      Sleep: sleep ? 1 : 0,
      TiredIdle: still && tiredIdle ? 1 : 0,
      TiredWalk: move === 1 && tiredWalk ? 1 : 0,
      InjuredIdle: still && sickIdle ? 1 : 0,
      InjuredWalk: move === 1 && sickWalk ? 1 : 0,
      BikeA: 0, BikeB: 0, BikePedal: 0, SkateRide: 0, SkatePush: 0, SkatesGlide: 0, SkatesStride: 0,
      PIdle: 0, PFire: 0, PWalk: 0, PRun: 0, PStrafe: 0, Air: 0, AirSide: 0, Air2: 0, Punch: 0,
      GymSquat: 0, GymPunch: 0, GymBoxJump: 0, GymSitups: 0, GymKettle: 0, Pray: 0,
      BGuard: 0, BWarm: 0, BJab: 0, BBox0: 0, BBox1: 0, BBox2: 0, BBox3: 0, BBox4: 0, BBox5: 0, BBag: 0,
      BDodge: 0, BHit: 0, BHitLite: 0, BStagger: 0, BFall: 0, BRise: 0, BWin: 0,
      BStepF: 0, BStepB: 0, BStepL: 0, BStepR: 0,
      GRun: 0, GJump: 0, GFall: 0, GRise: 0, GWin: 0, GDive: 0, GUp: 0,
      VIdle: 0, VRun: 0, VStrafe: 0, VSlash1: 0, VSlash3: 0, VAtk2: 0, VHit: 0, VDie: 0, VPower: 0,
      RAtk4: 0, VGSlash: 0, RIdle: 0, RBlock: 0, RRun: 0, RStrafe: 0, RAtk1: 0, RAtk2: 0, RAtk3: 0, RHitS: 0, RHitL: 0, RDie: 0, RCast: 0,
    VSlash2: 0, VSlash4: 0, VSlash5: 0, VAtk1: 0, VCombo: 0, VDie2: 0, RShot: 0, RArea1: 0, RArea2: 0,
    ...(Object.fromEntries(BRUTE_CLIPS.map((c) => [c, 0])) as Record<BruteClip, number>),
    }
    // pouso pesado depois de uma queda longa: por cima de tudo, até acabar (move 0–2)
    if (this.landLeft > 0 && this.peek("Land") && move <= 2) {
      for (const c of this.clips) target[c] = 0
      target.Land = 1
      return this.applyWeights(dt, target, speed, BLEND.land)
    }
    this.applyWeights(dt, target, speed, this.prevLayer === "emote" || this.emoteOut > 0 ? BLEND.emoteOut : 0)
  }

  private rideTargetsFor(dt: number, move: MoveState, speed: number) {
    const target = Object.fromEntries(this.clips.map((c) => [c, 0])) as Record<Clip, number>
    this.rideTargets(dt, move, speed, target)
    return target
  }

  /** Aproxima os pesos do alvo e ajusta a velocidade das caminhadas. */
  private applyWeights(dt: number, target: Record<Clip, number>, speed: number, rate = 0) {
    // A troca de pedalada é mais lenta (~0,45 s) que as outras transições.
    const k = 1 - Math.exp(-(rate || (this.rideMove === 6 ? 7 : 10)) * dt)
    let sum = 0
    for (const clip of this.clips) {
      // clipe que acabou de nascer (lazy) pode não estar no alvo deste quadro
      const want = target[clip] ?? 0
      let w = this.weights[clip] + (want - this.weights[clip]) * k
      if (Math.abs(w - want) < 0.01) w = want
      this.weights[clip] = w
      sum += w
    }
    for (const clip of this.clips) {
      const g = this.groups[clip]!
      const w = sum > 0 ? this.weights[clip] / sum : 0
      g.weight = w
      if (w <= 0 && g.isPlaying) g.pause()
      // O impulso do skate, os pulos e os golpes do boxe tocam UMA vez (quem dispara é o dono), nunca em laço.
      // emotes (T_*) tocam como o emote mandou (uma vez ou em laço)
      else if (w > 0 && !g.isPlaying && !ONE_SHOT.has(clip) && !clip.startsWith("T_")) g.play(true)
    }
    // Patins: o passo de saída anda no ritmo natural (um ciclo em ~1 s).
    const walkRate = this.rideMove === 8 ? 1 : speed > 0.05 ? speed / this.natural.walk : 1
    const runRate = speed > 0.05 ? speed / this.natural.run : 1
    this.groups.Walk.speedRatio = Math.max(0.5, Math.min(2.2, walkRate))
    const tiredWalk = this.peek("TiredWalk")
    const injuredWalk = this.peek("InjuredWalk")
    if (tiredWalk) tiredWalk.speedRatio = Math.max(0.4, Math.min(2.2, walkRate))
    if (injuredWalk) injuredWalk.speedRatio = Math.max(0.4, Math.min(2.2, walkRate))
    this.groups.SlowRun.speedRatio = Math.max(0.6, Math.min(2.2, runRate))
    this.syncGait()
  }

  /**
   * Lore v2 B5: andar ↔ correr EM FASE. Os dois clipes tocam soltos (durações e ritmos
   * diferentes); na mistura cada um estava num ponto do passo e o pé de apoio escorregava.
   * Enquanto os dois têm peso, o de menor peso segue a fração do ciclo do outro, com o
   * deslocamento medido (o mesmo pé no chão no mesmo instante, `gaitOffset`).
   */
  private syncGait() {
    const ww = this.weights.Walk
    const wr = this.weights.SlowRun
    if (ww <= 0 || wr <= 0) return
    const walk = this.groups.Walk
    const run = this.groups.SlowRun
    const lead = ww >= wr ? walk : run
    const follow = lead === walk ? run : walk
    const span = (g: AnimationGroup) => Math.max(1e-3, g.to - g.from)
    const at = lead.animatables[0]?.masterFrame ?? lead.from
    const ph = (at - lead.from) / span(lead) + (lead === walk ? this.gaitOffset : -this.gaitOffset)
    const u = ((ph % 1) + 1) % 1
    follow.goToFrame(follow.from + u * span(follow))
  }

  /**
   * 07/12 (passos no tempo do pé): quantas vezes um pé encostou no chão desde a última chamada — o clipe de
   * MAIOR peso entre Walk e SlowRun passou por uma das frações de `steps`. Chamar uma vez por quadro (quem toca
   * os passos: engine/audio/footsteps.ts). Parado, de veículo ou num golpe: 0.
   */
  takeFootfalls(): number {
    const ww = this.weights.Walk
    const wr = this.weights.SlowRun
    let n = 0
    for (const kind of ["walk", "run"] as const) {
      const g = kind === "walk" ? this.groups.Walk : this.groups.SlowRun
      const w = kind === "walk" ? ww : wr
      if (this.frozen || w < 0.05 || !g.isPlaying) {
        this.stepAt[kind] = -1
        continue
      }
      const span = Math.max(1e-3, g.to - g.from)
      const at = g.animatables[0]?.masterFrame ?? g.from
      const u = ((((at - g.from) / span) % 1) + 1) % 1
      const prev = this.stepAt[kind]
      this.stepAt[kind] = u
      // só o clipe que manda na pose conta (na mistura os dois estão em fase: syncGait)
      if (prev < 0 || (kind === "walk" ? ww < wr : wr <= ww)) continue
      for (const s of this.steps[kind]) {
        // passou por s indo de prev a u (com a volta do laço)
        if (u >= prev ? s > prev && s <= u : s > prev || s <= u) n++
      }
    }
    return Math.min(n, 2)
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.armObs?.remove()
    this.armObs = null
    this.fingerObs?.remove()
    this.fingerObs = null
    this.shoulderObs?.remove()
    this.shoulderObs = null
    this.gripObs?.remove()
    this.gripObs = null
    this.feetObs?.remove()
    this.tail?.dispose()
    this.tail = null
    this.ears?.dispose()
    this.ears = null
    this.wings?.dispose()
    this.wings = null
    this.feetObs = null
    for (const clip of this.clips) this.groups[clip]!.dispose()
    this.entries.dispose()
    this.lib.release()
  }
}

/** Disco translúcido no chão: a cena não tem sombras dinâmicas. */
/**
 * V3 chamadas: o disco é um molde por cena e material (ligado, longe da vista) e cada
 * personagem leva uma INSTÂNCIA — com 26 na rua eram 26 chamadas de desenho, agora 1.
 */
const shadowMolds = new WeakMap<Scene, Map<StandardMaterial, Mesh>>()
export function makeShadow(scene: Scene, mat: StandardMaterial, name: string): InstancedMesh {
  let byMat = shadowMolds.get(scene)
  if (!byMat) shadowMolds.set(scene, (byMat = new Map()))
  let src = byMat.get(mat)
  if (!src || src.isDisposed()) {
    src = MeshBuilder.CreateDisc(`mm-char-shadow-mold`, { radius: 0.48, tessellation: 18 }, scene)
    src.material = mat
    src.isPickable = false
    src.position.y = -5000
    byMat.set(mat, src)
  }
  const d = src.createInstance(name)
  d.rotation.x = Math.PI / 2
  d.isPickable = false
  return d
}

/**
 * Etiqueta com o nome público acima de outro jogador — ou do NPC (02/12, Alex: nome de NPC
 * em AMARELO, de jogador em BRANCO).
 */
export function makeNameTag(scene: Scene, text: string, mine: boolean, npc = false) {
  const W = 256
  const H = 64
  const tex = new DynamicTexture(`mm-tag-${text}`, { width: W, height: H }, scene, false)
  tex.hasAlpha = true
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D
  ctx.clearRect(0, 0, W, H)
  ctx.font = "800 30px system-ui, -apple-system, Segoe UI, sans-serif"
  const w = Math.min(W - 8, ctx.measureText(text).width + 28)
  ctx.fillStyle = mine ? "rgba(242,183,5,0.95)" : "rgba(11,11,13,0.78)"
  ctx.fillRect((W - w) / 2, 10, w, 44)
  ctx.fillStyle = mine ? "#0B0B0D" : npc ? "#FFD23F" : "#FFFFFF"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.fillText(text, W / 2, 33, W - 30)
  tex.update(true)
  const mat = new StandardMaterial(`mm-tag-mat-${text}`, scene)
  mat.diffuseTexture = tex
  mat.emissiveColor = new Color3(1, 1, 1)
  mat.disableLighting = true
  mat.useAlphaFromDiffuseTexture = true
  mat.backFaceCulling = false
  const plane = MeshBuilder.CreatePlane(`mm-tag-${text}`, { width: 1.6, height: 0.4 }, scene)
  plane.material = mat
  plane.billboardMode = 7
  plane.isPickable = false
  return {
    mesh: plane,
    dispose() {
      plane.dispose()
      mat.dispose()
      tex.dispose()
    },
  }
}

export function newHolder(scene: Scene, name: string) {
  return new TransformNode(name, scene)
}
