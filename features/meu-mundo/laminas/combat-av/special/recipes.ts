// features/meu-mundo/laminas/combat-av/special/recipes.ts — o escudo e o selo PRÓPRIOS de cada personagem (08/12/2026).
//
// O Golem ficou como o Alex aprovou (placas de pedra com costura verde = receita da família pedra). Os outros
// 22 com aparição no Máximo + o Varkos ganham escudo próprio, que no Máximo nasce 3× maior ANTES da aparição
// (o papel das "pedras verdes" do Golem), e um selo no chão próprio (o pentagrama é do Golem).
// Teste de identidade: ver só o escudo e saber quem é. Ninguém repete a combinação forma + movimento.

import type { ShieldRecipe } from "./shields"
import type { SigilId } from "./sigils"

const PI = Math.PI

export const SPECIAL_SHIELDS: Record<string, ShieldRecipe> = {
  // ── pedra ──
  kragor: {
    name: "Colunata de Basalto",
    layers: [
      { k: "ring", mesh: "column", n: 8, r: 1.05, h: 1.05, w: 0.8, rise: "grow", mode: "rock", tex: "gl_rock" },
      { k: "floor", size: 3.4, tex: "gl_cracks", ring: 0.08 },
      { k: "motes", tex: "zp_spark", up: 3, r: 1.05, rate: 2 },
    ],
  },
  line_rochedo: {
    name: "Anel de Pedras Rachadas",
    layers: [
      { k: "ring", mesh: "boulder", n: 7, r: 1.2, h: 1.1, w: 1.1, y: 1.1, spin: 1.1, bob: 0.15, rise: "pop", mode: "rock", tex: "gl_rock" },
      { k: "arcs", n: 2, r: 1.2, sweep: PI * 1.9, w: 0.1, y: 1.1, spin: -2.4, tilt: 0.35, tex: "gl_cracks", edge: true },
      { k: "floor", size: 3.2, tex: "gl_cracks" },
    ],
  },
  // ── tempestade ──
  zephyra: {
    name: "Olho da Tormenta",
    layers: [
      { k: "tube", r0: 1.05, r1: 0.9, h: 2.4, twist: 2.4, n: 3, spin: 2.2, tex: "zp_wind_streak", fresnel: 3.2, gain: 0.95 },
      { k: "bolts", n: 3, r: 1.0, h: 2.2 },
      { k: "floor", size: 3, tex: "zp_vortex", spin: 1.5 },
    ],
  },
  // ── sol ──
  aurion: {
    name: "Lanças do Sol",
    layers: [
      { k: "disc", size: 2.6, y: 1.6, back: 0.5, tex: "fx_rays", spin: 0.3 },
      { k: "ring", mesh: "spike", n: 12, r: 1.15, h: 2.5, w: 0.9, rise: "drop", edge: true, gain: 1.5 },
      { k: "floor", size: 3.2, tex: "fx_rays", spin: -0.2 },
    ],
  },
  cavaleiro: {
    name: "Égide Quádrupla",
    layers: [
      { k: "ring", mesh: "panel", n: 4, r: 1.0, h: 1.7, w: 1.2, lean: -0.08, rise: "grow", tex: "fx_hex", gain: 0.9 },
      { k: "dome", d: 2.7, slice: 0.55, tex: "fx_rays", gain: 0.75, spin: 0.15 },
      { k: "floor", size: 3, tex: "fx_rays" },
    ],
  },
  // ── sombra ──
  morkhan: {
    name: "Costelas da Sombra",
    layers: [
      { k: "arcs", n: 6, r: 1.2, sweep: 2.3, w: 0.24, stand: "arch", hk: 1.9, spin: 0.35, tex: "fx_smoke", gain: 1.5 },
      { k: "motes", tex: "fx_smoke", smoke: true, up: 1, r: 1.1, rate: 2 },
      { k: "floor", size: 3, tex: "gl_cracks", edge: true },
    ],
  },
  brutamontes: {
    name: "Chifres do Colosso",
    layers: [
      { k: "arcs", n: 2, r: 1.45, sweep: 2.1, w: 0.5, stand: "arch", hk: 1.5, phase: PI / 2, spin: 0, tex: "fx_smoke", gain: 1.6 },
      { k: "ring", mesh: "spike", n: 8, r: 1.15, h: 0.9, w: 1.3, lean: 0.5, rise: "grow", mode: "rock", tex: "gl_rock" },
      { k: "floor", size: 3.4, tex: "gl_cracks" },
    ],
  },
  garras: {
    name: "Redemoinho de Garras",
    layers: [
      { k: "ring", mesh: "blade", n: 9, r: 1.0, h: 1.1, w: 0.9, y: 0.9, roll: PI / 2, spin: 6.5, rise: "pop", edge: true, gain: 1.5 },
      { k: "arcs", n: 2, r: 1.1, sweep: PI * 0.9, w: 0.3, y: 1.2, spin: 8, tilt: 0.3, tex: "zp_wind_streak" },
      { k: "motes", tex: "zp_spark", up: -2, r: 1, rate: 2 },
    ],
  },
  noctis: {
    name: "Ciranda Lunar",
    layers: [
      { k: "arcs", n: 2, r: 1.15, sweep: 2.5, w: 0.38, stand: "moon", y: 1.3, spin: 1.3, tex: "zp_wind_streak", gain: 1.6 },
      { k: "ring", mesh: "tri", n: 5, r: 0.8, h: 0.35, w: 0.5, y: 2.5, spin: -0.8, bob: 0.12, rise: "pop", edge: true },
      { k: "floor", size: 3, tex: "zp_vortex", edge: true, spin: 0.4 },
    ],
  },
  // ── sangue ──
  vampiro: {
    name: "Dentes de Sangue",
    layers: [
      { k: "ring", mesh: "spike", n: 8, r: 1.05, h: 1.7, w: 1.1, lean: -0.18, rise: "grow", tex: "fx_blood", gain: 1.4 },
      { k: "arcs", n: 3, r: 1.3, sweep: 3.2, w: 0.3, y: 1.2, spin: 3, tilt: 0.5, tex: "fx_blood", edge: true },
      { k: "motes", tex: "fx_blood", up: -4, r: 1.1, rate: 2 },
    ],
  },
  // ── brasa ──
  raposa: {
    name: "Nove Caudas",
    layers: [
      { k: "ring", mesh: "feather", n: 9, r: 0.7, h: 2.2, w: 1.5, y: 0.2, lean: 0.55, spin: 0.6, bob: 0.1, rise: "grow", tex: "fx_flame", gain: 1.4 },
      { k: "tube", r0: 0.65, r1: 0.3, h: 1.5, twist: 0.6, spin: 0.8, scroll: [0, -2.2], tex: "fx_flame", gain: 1.2 },
      { k: "motes", tex: "zp_spark", up: 3, r: 0.9, rate: 2 },
    ],
  },
  line_brasa: {
    name: "Coroa Violeta",
    layers: [
      { k: "tube", r0: 1.1, r1: 0.5, h: 2.8, twist: 0.6, n: 2, spin: 0.7, scroll: [0, -2.2], tex: "fx_flame", gain: 1.3, fresnel: 2.4 },
      { k: "ring", mesh: "spike", n: 6, r: 1.3, h: 1.4, w: 1.2, lean: 0.28, rise: "grow", edge: true },
      { k: "floor", size: 3.2, tex: "gl_cracks" },
    ],
  },
  varkos: {
    name: "Crista de Lâminas de Fogo",
    layers: [
      { k: "ring", mesh: "blade", n: 8, r: 1.05, h: 2.2, w: 1.2, spin: 1.5, rise: "grow", tex: "fx_flame", gain: 1.5 },
      { k: "floor", size: 3.2, tex: "gl_cracks" },
      { k: "motes", tex: "zp_spark", up: 3.5, r: 1.05, rate: 3 },
    ],
  },
  // ── maré ──
  maru: {
    name: "Redemoinho do Mar",
    layers: [
      { k: "tube", r0: 1.1, r1: 0.8, h: 2.2, twist: 3, n: 2, spin: 1.6, tex: "fx_ripple", gain: 1.05 },
      { k: "arcs", n: 1, r: 1.45, sweep: PI * 1.95, w: 0.35, y: 0.15, spin: -1.2, tilt: 0, tex: "fx_ripple", edge: true },
      { k: "motes", tex: "zp_spark", up: -3, r: 1.1, rate: 2 },
    ],
  },
  ekaterina: {
    name: "Espelhos de Gelo",
    layers: [
      { k: "ring", mesh: "panel", n: 6, r: 1.05, h: 1.9, w: 0.9, lean: -0.1, rise: "grow", tex: "fx_ice", gain: 0.75 },
      { k: "floor", size: 3, tex: "fx_ice" },
      { k: "motes", tex: "zp_spark", up: -0.6, r: 1.2, rate: 2 },
    ],
  },
  // ── prisma ──
  iris: {
    name: "Prismas Flutuantes",
    layers: [
      { k: "ring", mesh: "tri", n: 6, r: 1.2, h: 1.2, w: 0.9, y: 0.7, spin: 0.8, bob: 0.2, rise: "pop", tex: "fx_hex", gain: 1.4 },
      { k: "bolts", n: 2, r: 1.2, h: 1.9 },
      { k: "floor", size: 3, tex: "fx_hex", spin: 0.5 },
    ],
  },
  // ── engrenagem ──
  ciborgue: {
    name: "Campo Hexagonal",
    layers: [
      { k: "dome", d: 2.7, slice: 0.55, tex: "fx_hex", tile: [6, 3], gain: 1.1, spin: 0 },
      { k: "arcs", n: 1, r: 1.45, sweep: PI * 1.9, w: 0.16, y: 0.45, spin: 3, tilt: 0, edge: true },
      { k: "arcs", n: 1, r: 1.3, sweep: PI * 1.9, w: 0.16, y: 1.7, spin: -3, tilt: 0, edge: true },
    ],
  },
  aeryn: {
    name: "Botão de Penas de Luz",
    layers: [
      { k: "ring", mesh: "feather", n: 11, r: 1.0, h: 1.9, w: 1.3, lean: -0.28, rise: "grow", tex: "fx_rays", edge: true, gain: 1.4 },
      { k: "floor", size: 3, tex: "fx_hex" },
      { k: "motes", tex: "zp_spark", up: 1.5, r: 1, rate: 2 },
    ],
  },
  line_manopla: {
    name: "Pistões de Latão",
    layers: [
      { k: "ring", mesh: "column", n: 6, r: 1.15, h: 0.9, w: 1.05, rise: "drop", tex: "fx_hex", edge: true, gain: 1.1 },
      { k: "floor", size: 3, tex: "fx_hex", edge: true },
      { k: "motes", tex: "fx_smoke", smoke: true, up: 1.2, r: 1.05, rate: 2 },
    ],
  },
  // ── aço ──
  aventura: {
    name: "Cerca de Espadas",
    layers: [
      { k: "ring", mesh: "blade", n: 6, r: 1.1, h: 1.6, w: 1.9, lean: 0.28, roll: 0.15, rise: "drop", mode: "rock", tex: "zp_wind_streak", gain: 1.3 },
      { k: "floor", size: 3, tex: "gl_cracks" },
      { k: "motes", tex: "zp_spark", up: -6, r: 1.05, rate: 1 },
    ],
  },
  sergio: {
    name: "Roda de Vapor",
    layers: [
      { k: "disc", size: 2.5, y: 1.5, back: 0.5, tex: "fx_hex", spin: 1.2, ring: 0.16 },
      { k: "arcs", n: 2, r: 1.25, sweep: PI * 1.6, w: 0.2, y: 1.0, spin: 2.2, tilt: 0.6, edge: true },
      { k: "motes", tex: "fx_smoke", smoke: true, up: 1.5, r: 1.1, rate: 3 },
    ],
  },
  // ── floresta ──
  line_bruxa: {
    name: "Gaiola de Raízes",
    layers: [
      { k: "arcs", n: 5, r: 1.1, sweep: 2.1, w: 0.3, stand: "arch", hk: 1.8, tilt: 0.35, spin: 0.2, tex: "fx_leaf", gain: 1.4 },
      { k: "ring", mesh: "spike", n: 7, r: 1.25, h: 0.9, w: 1.1, lean: 0.3, rise: "grow", mode: "rock", tex: "gl_rock" },
      { k: "motes", tex: "fx_leaf", up: -0.8, r: 1.2, rate: 2 },
    ],
  },
}

/** O selo no chão do Máximo, por assinatura (sem = pentagrama, o do Golem). */
export const SPECIAL_SIGILS: Record<string, SigilId> = {
  golem: "pentagram",
  kragor: "hexgrid",
  line_rochedo: "cracks",
  zephyra: "spiral",
  aurion: "sun",
  cavaleiro: "cross",
  morkhan: "eye",
  brutamontes: "horns",
  garras: "claws",
  noctis: "moon",
  vampiro: "drops",
  raposa: "tails",
  line_brasa: "flame",
  varkos: "octagram",
  maru: "wave",
  ekaterina: "snow",
  iris: "hexagram",
  ciborgue: "gear",
  aeryn: "feathers",
  line_manopla: "piston",
  aventura: "swords",
  sergio: "wheel",
  line_bruxa: "roots",
}
