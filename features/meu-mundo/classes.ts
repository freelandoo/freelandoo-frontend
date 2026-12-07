// features/meu-mundo/classes.ts — as CLASSES (mm3d-58): raposas e vampiros.
//
// Todo jogador escolhe ao entrar; cada bairro é de UMA classe e o centro
// mistura todos. O corpo sai da classe + sexo + fase da vida (jovem → adulto,
// GROWTH na vida) — o servidor decide; aqui só a lista para desenhar.
// Espelho de src/utils/meuMundoClans.js do backend.

import { YOUNG_SPECIES, YOUNG_SUFFIX, lineClan, lineSpeciesOfKit, monsterBodiesOfKit } from "./characters/rules"
import type { Diet } from "./types"

export const CLANS = ["raposa", "vampiro"] as const
export type Clan = (typeof CLANS)[number]
export type Sex = "m" | "f"

export const CLAN_BODIES = ["raposa", "raposa_f", "raposa_adulto", "raposa_adulta", "vampiro", "vampira", "vampiro_adulto", "vampira_adulta"] as const
export type ClanBody = (typeof CLAN_BODIES)[number]

export const isClanBody = (id: string | null | undefined): id is ClanBody => (CLAN_BODIES as readonly string[]).includes(id ?? "")

/** Mapa por corpo de classe a partir de uma função (para os Record<BodyId, …>). */
export const byClanBody = <T>(f: (b: ClanBody) => T) => Object.fromEntries(CLAN_BODIES.map((b) => [b, f(b)])) as Record<ClanBody, T>

/** Corpo jovem de cada classe e sexo (o que a tela de escolha mostra). */
export const YOUNG_BODY: Record<Clan, Record<Sex, ClanBody>> = {
  raposa: { m: "raposa", f: "raposa_f" },
  vampiro: { m: "vampiro", f: "vampira" },
}
/** Corpo adulto de cada classe e sexo (o "Adulto" de segurar da tela de escolha, 07/12). */
export const ADULT_BODY: Record<Clan, Record<Sex, ClanBody>> = {
  raposa: { m: "raposa_adulto", f: "raposa_adulta" },
  vampiro: { m: "vampiro_adulto", f: "vampira_adulta" },
}

// A MINHA classe de agora (VS4): a casca grava pelo corpo; o correio e as falas da vida leem
// (cada classe sente cansaço, estresse e os males do seu jeito — ui/status/life-voice.ts).
let mine: Clan | null = null
export const myClan = () => mine
export function setMyClan(c: Clan | null) {
  mine = c
}

/** VS5: o que a classe come (Raposa: carne; Vampiro: sangue; sem classe = tudo). O servidor confere. */
export const dietOfClan = (c: Clan | null | undefined): Diet | null => (c === "vampiro" ? "sangue" : c === "raposa" ? "carne" : null)

// 03/12/2026: a dieta é do PERSONAGEM ativo (deuses = "deus", monstros = sangue, humanos = carne) e vem
// do servidor em /life (`diet`). Guardada aqui para as falas (soul.ts); servidor antigo não manda.
let dietNow: Diet | null | undefined = undefined
export const myDiet = () => dietNow
export function setMyDiet(d: Diet | null | undefined) {
  if (d !== undefined) dietNow = d
}
/** A dieta de quem joga: a do servidor; sem ela, a da classe do corpo (ou do jogador). */
export const dietOfLife = (life: { diet?: Diet | null; avatar?: string | null }): Diet | null =>
  life.diet !== undefined ? life.diet : dietOfClan(clanOfBody(life.avatar) ?? myClan())
export const canEatItem = (it: { diet?: string | null }, diet: string | null) => !it.diet || !diet || it.diet === diet

/** Classe de um corpo de classe (null = deuses e os outros personagens). */
// 05/12: as linhas de corpo (clan-lines.ts) são da classe delas — o kit da luta vem de SWORD/HAMMER/STAFF
export const clanOfBody = (b: string | null | undefined): Clan | null =>
  !b ? null : isClanBody(b) ? (b.startsWith("raposa") ? "raposa" : "vampiro") : ((lineClan(b.replace(/_jovem$/, "")) as Clan | null) ?? null)

/**
 * Arma de cada classe (MEU MUNDO 3D/pipeline/build_armas.py). -m63 (2026-11-02):
 * mais triângulos e os dois lados do material — com 1,8 mil e um lado só as armas
 * pareciam rachadas (dava para ver através). -m64: o mesmo passado no gltfpack
 * (malha quantizada; ~26% menor, as texturas JPEG ficam como estão).
 */
export const CLAN_WEAPON: Record<Clan, string> = {
  raposa: "/meu-mundo/armas/v1/arma-cajado-m64k.glb",
  vampiro: "/meu-mundo/armas/v1/arma-espada-m64k.glb",
}

/** Animações próprias da classe (golpes, guarda, morte), no esqueleto do Sergio. */
export const CLAN_ANIMS: Record<Clan, string> = {
  raposa: "anim-raposa-sergio-m58.glb",
  vampiro: "anim-vampiro-sergio-m58.glb",
}

/** 25/11: o corpo JOVEM (`<espécie>_jovem`) luta e usa as armas do adulto — cada lista leva os jovens junto. */
const withYoung = (list: string[]): readonly string[] => [...list, ...list.filter((b) => YOUNG_SPECIES.includes(b)).map((b) => b + YOUNG_SUFFIX)]

/** Personagens que usam espada além dos vampiros (espelho de SWORD_BODIES em meuMundoClans.js). */
// 04/12: + os monstros v3 de espada e de pesada (personagem de teste do admin; characters/rules MONSTER_KIT)
export const SWORD_BODIES: readonly string[] = withYoung(["aurion", "morkhan", "zephyra", ...monsterBodiesOfKit("sword"), ...lineSpeciesOfKit("sword")])

/** Personagens com os golpes do Brutamontes (espelho de HAMMER_BODIES em meuMundoClans.js). */
export const HAMMER_BODIES: readonly string[] = withYoung(["golem", "maru", "kragor", "brutamontes", ...monsterBodiesOfKit("hammer"), ...lineSpeciesOfKit("hammer")])

/** As arqueiras (espelho de ARCHER_BODIES em meuMundoClans.js). */
export const ARCHER_BODIES: readonly string[] = withYoung(["iris", "aeryn"])

/** Quem usa arma de fogo (espelho de GUN_BODIES em meuMundoClans.js). */
export const GUN_BODIES: readonly string[] = withYoung(["ciborgue", "noctis"])

type Tr = (key: string, fallback: string) => string

/** Nome visível do corpo de classe (traduzido; adulto não muda o nome). */
export function clanBodyName(b: ClanBody, t: Tr): string {
  if (b.startsWith("raposa")) return t("clanFox", "Raposa")
  return b.startsWith("vampira") ? t("clanVampireF", "Vampira") : t("clanVampire", "Vampiro")
}

/** Nomes de todos os corpos de classe (para os mapas Record<BodyId, string>). */
export const clanBodyNames = (t: Tr) => byClanBody((b) => clanBodyName(b, t))

