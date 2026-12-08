// features/meu-mundo/laminas/combat-av/special/recipes.ts — o escudo e o selo PRÓPRIOS de cada personagem (08/12/2026).
//
// O Golem ficou como o Alex aprovou (placas de pedra com costura verde = receita da família pedra). Os outros
// 22 com aparição no Máximo + o Varkos (e, 08/12, os 35 monstros mon_*) ganham escudo próprio, que no Máximo nasce 3× maior ANTES da aparição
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
  // 08/12 (Alex: "o escudo dele tem que ser diferente"): Couraça de Pedra Viva — duas asas de chama roxa fechando
  // na frente, lascas de pedra rachada girando em volta, brasas subindo e um vórtice no chão (sai a Coroa Violeta)
  line_brasa: {
    name: "Asas de Pedra Viva",
    layers: [
      { k: "arcs", n: 2, r: 1.25, sweep: 2.6, w: 0.7, stand: "moon", y: 1.35, tilt: 0.5, phase: 0, spin: 0, tex: "fx_flame", gain: 1.7 },
      { k: "ring", mesh: "tri", n: 8, r: 1.15, h: 0.38, w: 0.5, y: 1.0, spin: -1.6, bob: 0.2, rise: "pop", tex: "gl_cracks", edge: true, gain: 1.5 },
      { k: "motes", tex: "fx_flame", up: 2.5, r: 1.0, rate: 3 },
      { k: "floor", size: 3.2, tex: "zp_vortex", spin: -1, edge: true },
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
  // ── 08/12: os 35 MONSTROS (mon_*), cada um com a cara do bicho; ninguém repete forma + movimento dos 23 ──
  // floresta
  mon_corujinha: {
    name: "Leque de Penas",
    layers: [
      { k: "ring", mesh: "feather", n: 10, r: 0.95, h: 1.1, w: 1.2, y: 1.0, roll: PI / 2, spin: 1.2, bob: 0.08, rise: "pop", tex: "fx_leaf", gain: 1.4 },
      { k: "floor", size: 3, tex: "fx_leaf", spin: 0.6 },
      { k: "motes", tex: "fx_leaf", up: -0.5, r: 1.1, rate: 2 },
    ],
  },
  mon_texugo: {
    name: "Toca de Espinhos",
    layers: [
      { k: "dome", d: 2.6, slice: 0.32, tex: "gl_rock", gain: 0.8, spin: 0 },
      { k: "ring", mesh: "spike", n: 14, r: 1.05, h: 0.65, w: 0.7, lean: 0.75, rise: "grow", tex: "fx_leaf", edge: true, gain: 1.4 },
      { k: "motes", tex: "gl_dust", up: -3, r: 1.1, rate: 2 },
    ],
  },
  mon_cervo: {
    name: "Galhada Esmeralda",
    layers: [
      { k: "arcs", n: 4, r: 1.0, sweep: 2.4, w: 0.14, stand: "arch", hk: 2.3, tilt: -0.25, spin: 0, phase: PI / 4, tex: "fx_leaf", gain: 1.5 },
      { k: "ring", mesh: "tusk", n: 8, r: 0.85, h: 0.6, w: 0.8, y: 1.9, lean: 0.4, rise: "pop", edge: true, gain: 1.5 },
      { k: "floor", size: 3, tex: "fx_leaf" },
    ],
  },
  mon_urso_casca: {
    name: "Casca Viva",
    layers: [
      { k: "ring", mesh: "plate", n: 7, r: 1.05, h: 1.3, w: 0.5, lean: -0.15, rise: "grow", mode: "rock", tex: "gl_rock" },
      { k: "motes", tex: "fx_leaf", up: -0.8, r: 1.1, rate: 2 },
      { k: "floor", size: 3.2, tex: "gl_cracks" },
    ],
  },
  mon_rei_gorila: {
    name: "Muralha da Mata",
    layers: [
      { k: "ring", mesh: "boulder", n: 10, r: 1.25, h: 0.8, w: 1.2, rise: "drop", mode: "rock", tex: "gl_rock" },
      { k: "arcs", n: 1, r: 1.5, sweep: PI * 1.95, w: 0.3, y: 0.9, spin: 0.8, tilt: 0, tex: "fx_leaf" },
      { k: "floor", size: 3.8, tex: "gl_cracks", ring: 0.06 },
    ],
  },
  // tempestade (deserto)
  mon_suricato: {
    name: "Postes da Vigia",
    layers: [
      { k: "ring", mesh: "column", n: 4, r: 1.15, h: 2.1, w: 0.4, rise: "grow", tex: "gl_dust", gain: 1.2 },
      { k: "bolts", n: 3, r: 1.15, h: 2.0 },
      { k: "floor", size: 3, tex: "gl_dust" },
    ],
  },
  mon_chacal: {
    name: "Manto de Areia",
    layers: [
      { k: "tube", r0: 1.2, r1: 1.15, h: 1.7, twist: 1, spin: -3, tex: "gl_dust", gain: 0.9, fresnel: 2.6 },
      { k: "ring", mesh: "blade", n: 3, r: 1.0, h: 0.9, w: 1.1, y: 1.3, roll: PI / 2, spin: 4, rise: "pop", edge: true, gain: 1.6 },
      { k: "motes", tex: "gl_dust", up: -2, r: 1.2, rate: 3 },
    ],
  },
  mon_abutre: {
    name: "Asas de Estática",
    layers: [
      { k: "ring", mesh: "feather", n: 6, r: 0.35, h: 2.3, w: 1.7, lean: 1.0, rise: "grow", tex: "zp_wind_streak", gain: 1.4 },
      { k: "bolts", n: 3, r: 1.4, h: 1.8 },
      { k: "floor", size: 3, tex: "zp_vortex", edge: true },
    ],
  },
  mon_carneiro: {
    name: "Lã de Nuvem",
    layers: [
      { k: "ring", mesh: "boulder", n: 12, r: 1.1, h: 0.7, w: 0.75, y: 0.35, bob: 0.3, spin: 0.3, rise: "grow", tex: "fx_smoke", gain: 1.1 },
      { k: "arcs", n: 2, r: 0.75, sweep: PI * 1.5, w: 0.26, stand: "moon", y: 1.6, phase: PI / 2, spin: 0, tex: "zp_wind_streak", edge: true },
      { k: "bolts", n: 2, r: 1.1, h: 1.2 },
    ],
  },
  mon_bisao: {
    name: "Couro de Arenito",
    layers: [
      { k: "ring", mesh: "column", n: 10, r: 1.15, h: 0.85, w: 1.3, lean: -0.3, rise: "grow", mode: "rock", tex: "gl_dust" },
      { k: "bolts", n: 2, r: 1.15, h: 0.9 },
      { k: "floor", size: 3.6, tex: "gl_dust" },
    ],
  },
  // gelo (mar)
  mon_pinguim: {
    name: "Casaco de Neve",
    layers: [
      { k: "dome", d: 2.4, slice: 0.5, tex: "fx_ice", gain: 0.9, spin: 0.1 },
      { k: "motes", tex: "zp_spark", up: -0.4, r: 1.3, rate: 3 },
      { k: "floor", size: 3, tex: "fx_ice", spin: -0.3 },
    ],
  },
  mon_foca: {
    name: "Bolha de Gelo",
    layers: [
      { k: "dome", d: 2.8, slice: 1, tex: "fx_ripple", gain: 0.7, spin: 0.4 },
      { k: "motes", tex: "zp_spark", up: 2.2, r: 1.0, rate: 2, size: [0.1, 0.25] },
      { k: "floor", size: 3, tex: "fx_ripple" },
    ],
  },
  mon_tubarao: {
    name: "Barbatanas em Volta",
    layers: [
      { k: "ring", mesh: "fin", n: 4, r: 1.3, h: 0.9, w: 1.3, spin: 3, rise: "grow", tex: "fx_ice", edge: true, gain: 1.5 },
      { k: "arcs", n: 1, r: 1.3, sweep: PI * 1.95, w: 0.3, y: 0.08, spin: 3, tilt: 0, tex: "fx_ripple" },
      { k: "floor", size: 3.2, tex: "fx_ripple", spin: 1 },
    ],
  },
  mon_morsa: {
    name: "Presas do Inverno",
    layers: [
      { k: "ring", mesh: "tusk", n: 6, r: 1.15, h: 1.7, w: 1.6, lean: -0.45, rise: "grow", tex: "fx_ice", gain: 1.3 },
      { k: "floor", size: 3.2, tex: "fx_ice" },
      { k: "motes", tex: "zp_spark", up: -1.5, r: 1.1, rate: 2 },
    ],
  },
  mon_leviata: {
    name: "Arcos do Leviatã",
    layers: [
      { k: "arcs", n: 3, r: 1.6, sweep: 2.6, w: 0.6, stand: "arch", hk: 1.6, spin: 0.5, tex: "fx_ripple", gain: 1.4 },
      { k: "tube", r0: 1.3, r1: 1.2, h: 0.7, twist: 2, spin: 1.2, tex: "fx_ice", gain: 0.9 },
      { k: "floor", size: 4, tex: "fx_ripple", spin: 0.8 },
    ],
  },
  // engrenagem (aves de metal)
  mon_pardal: {
    name: "Hélice de Lata",
    layers: [
      { k: "ring", mesh: "panel", n: 12, r: 1.0, h: 0.5, w: 0.5, y: 1.3, roll: PI / 2, spin: 3, rise: "pop", tex: "fx_hex", gain: 1.3 },
      { k: "motes", tex: "zp_spark", up: -5, r: 1, rate: 2 },
      { k: "floor", size: 2.8, tex: "fx_hex" },
    ],
  },
  mon_corvo: {
    name: "Blindagem Rubra",
    layers: [
      { k: "ring", mesh: "plate", n: 6, r: 1.05, h: 1.8, w: 0.85, lean: -0.2, rise: "drop", tex: "fx_hex", gain: 1.1 },
      { k: "arcs", n: 1, r: 1.25, sweep: PI * 1.9, w: 0.1, y: 1.0, spin: 5, tilt: 0, edge: true, gain: 1.8 },
      { k: "floor", size: 3, tex: "fx_hex", edge: true },
    ],
  },
  mon_gaviao: {
    name: "Placa de Aço",
    layers: [
      { k: "disc", size: 2.3, y: 1.3, back: -0.95, tex: "fx_hex", spin: 0, ring: 0.2, gain: 1.2 },
      { k: "motes", tex: "fx_smoke", smoke: true, up: 1.4, r: 0.9, rate: 2 },
      { k: "floor", size: 2.8, tex: "fx_hex" },
    ],
  },
  mon_casuar: {
    name: "Penas de Ferro",
    layers: [
      { k: "ring", mesh: "spike", n: 16, r: 1.05, h: 1.3, w: 0.6, lean: 0.15, rise: "pop", tex: "fx_hex", edge: true, gain: 1.4 },
      { k: "floor", size: 3, tex: "gl_cracks" },
      { k: "motes", tex: "zp_spark", up: -8, r: 1, rate: 2 },
    ],
  },
  mon_condor: {
    name: "Asas de Caldeira",
    layers: [
      { k: "arcs", n: 2, r: 1.3, sweep: 2.6, w: 0.5, stand: "moon", y: 1.5, tilt: 0.6, phase: PI / 2, spin: 0, tex: "fx_hex", gain: 1.4 },
      { k: "motes", tex: "fx_smoke", smoke: true, up: 3, r: 1.0, rate: 3 },
      { k: "floor", size: 3.2, tex: "fx_hex", spin: 0.6 },
    ],
  },
  // brasa (vulcão)
  mon_salamandra: {
    name: "Fogo Rasteiro",
    layers: [
      { k: "tube", r0: 0.95, r1: 0.9, h: 0.9, twist: 4, n: 2, spin: 4, scroll: [0, -2.6], tex: "fx_flame", gain: 1.3 },
      { k: "ring", mesh: "fin", n: 10, r: 1.05, h: 0.45, w: 0.6, spin: -2, rise: "pop", edge: true, gain: 1.5 },
      { k: "motes", tex: "fx_smoke", smoke: true, up: 1.2, r: 0.9, rate: 2 },
    ],
  },
  mon_bode: {
    name: "Cone de Fumaça",
    layers: [
      { k: "tube", r0: 0.9, r1: 1.6, h: 2.4, twist: 1.2, spin: 1, scroll: [0, -1.2], tex: "fx_smoke", gain: 1.1, fresnel: 2.2 },
      { k: "ring", mesh: "spike", n: 5, r: 1.0, h: 1.2, w: 1.2, lean: 0.6, rise: "grow", tex: "fx_flame", gain: 1.5 },
      { k: "motes", tex: "fx_smoke", smoke: true, up: 1.8, r: 1.1, rate: 3 },
    ],
  },
  mon_javali: {
    name: "Couro Eriçado",
    layers: [
      { k: "ring", mesh: "tusk", n: 9, r: 1.1, h: 1.0, w: 1.1, lean: 0.9, rise: "pop", tex: "fx_flame", gain: 1.5 },
      { k: "floor", size: 3.2, tex: "gl_cracks", edge: true },
      { k: "motes", tex: "zp_spark", up: 2.5, r: 1.1, rate: 3 },
    ],
  },
  mon_crocodilo: {
    name: "Escamas de Lava",
    layers: [
      { k: "ring", mesh: "plate", n: 12, r: 1.0, h: 0.7, w: 0.55, lean: 0.6, rise: "grow", mode: "rock", tex: "gl_rock", edge: true },
      { k: "floor", size: 3.4, tex: "fx_flame", ring: 0.14 },
      { k: "motes", tex: "zp_spark", up: 3, r: 1.0, rate: 2 },
    ],
  },
  mon_tatu: {
    name: "Carapaça Fechando",
    layers: [
      { k: "arcs", n: 5, r: 1.3, sweep: 2.8, w: 0.36, stand: "arch", hk: 1.05, spin: 0, tex: "gl_rock", gain: 1.4 },
      { k: "dome", d: 2.5, slice: 0.5, tex: "fx_flame", gain: 0.6, spin: 0 },
      { k: "floor", size: 3.2, tex: "gl_cracks" },
    ],
  },
  // prisma (cristal e máquina)
  mon_androide: {
    name: "Quatro Prismas",
    layers: [
      { k: "ring", mesh: "tri", n: 4, r: 1.2, h: 1.6, w: 1.4, y: 0.2, spin: 2, rise: "drop", tex: "fx_hex", gain: 1.3 },
      { k: "bolts", n: 4, r: 1.2, h: 1.6 },
      { k: "floor", size: 3, tex: "fx_hex", edge: true },
    ],
  },
  mon_sentinela: {
    name: "Cúpula de Vitral",
    layers: [
      { k: "dome", d: 2.8, slice: 0.6, tex: "fx_hex", tile: [8, 4], gain: 1.1, spin: 0.6 },
      { k: "disc", size: 1.8, y: 2.0, back: 0.3, tex: "fx_rays", spin: 0.8, edge: true },
      { k: "floor", size: 3, tex: "fx_rays" },
    ],
  },
  mon_camaleao: {
    name: "Pele Furta-Cor",
    layers: [
      { k: "tube", r0: 1.0, r1: 1.0, h: 2.2, twist: 0, spin: 0.4, tex: "fx_hex", gain: 0.6, fresnel: 4 },
      { k: "ring", mesh: "blade", n: 4, r: 1.15, h: 0.8, w: 1.0, y: 1.0, roll: PI / 2, spin: -5, rise: "pop", edge: true, gain: 1.6 },
      { k: "motes", tex: "zp_spark", up: 0, r: 1.0, rate: 2 },
    ],
  },
  mon_mech_leao: {
    name: "Juba de Cristal",
    layers: [
      { k: "ring", mesh: "spike", n: 14, r: 0.55, h: 1.0, w: 0.8, y: 1.6, lean: 1.35, spin: 0.5, rise: "pop", tex: "fx_hex", edge: true, gain: 1.5 },
      { k: "disc", size: 1.6, y: 1.6, back: 0.4, tex: "fx_hex", spin: -0.5, ring: 0.18 },
      { k: "floor", size: 3.4, tex: "gl_cracks" },
    ],
  },
  mon_colosso: {
    name: "Couraça Estelar",
    layers: [
      { k: "ring", mesh: "panel", n: 8, r: 1.2, h: 2.0, w: 0.8, lean: 0.15, spin: 0.3, rise: "drop", tex: "fx_hex", gain: 1.0 },
      { k: "motes", tex: "zp_spark", up: 0.5, r: 1.3, rate: 3 },
      { k: "floor", size: 3.6, tex: "fx_hex", spin: 0.3 },
    ],
  },
  // guerra
  mon_corvo_escudeiro: {
    name: "Escudo de Penas",
    layers: [
      { k: "ring", mesh: "feather", n: 12, r: 1.0, h: 1.6, w: 1.1, lean: 0.1, spin: -1, rise: "drop", tex: "zp_wind_streak", edge: true, gain: 1.4 },
      { k: "floor", size: 3, tex: "gl_cracks" },
      { k: "motes", tex: "gl_dust", up: -6, r: 1.0, rate: 2 },
    ],
  },
  mon_hiena: {
    name: "Gargalhada",
    layers: [
      { k: "arcs", n: 4, r: 1.1, sweep: PI * 0.7, w: 0.22, y: 1.1, spin: 7, tilt: 0.9, tex: "zp_wind_streak", edge: true, gain: 1.6 },
      { k: "floor", size: 3, tex: "gl_cracks", spin: -1 },
      { k: "motes", tex: "gl_dust", up: -3, r: 1.1, rate: 3 },
    ],
  },
  mon_lobo_guerra: {
    name: "Pelagem de Ferro",
    layers: [
      { k: "ring", mesh: "blade", n: 10, r: 0.9, h: 1.4, w: 1.0, lean: 0.7, rise: "grow", tex: "zp_wind_streak", gain: 1.4 },
      { k: "floor", size: 3, tex: "gl_cracks", edge: true },
      { k: "motes", tex: "zp_spark", up: 1, r: 1, rate: 2 },
    ],
  },
  mon_rinoceronte: {
    name: "Couraça de Chifre",
    layers: [
      { k: "ring", mesh: "tusk", n: 5, r: 1.15, h: 1.4, w: 1.8, lean: 0.35, rise: "drop", mode: "rock", tex: "gl_rock", gain: 1.3 },
      { k: "floor", size: 3.8, tex: "gl_cracks", ring: 0.06 },
      { k: "motes", tex: "gl_dust", up: -9, r: 1.2, rate: 3 },
    ],
  },
  mon_elefante: {
    name: "Presas da Muralha",
    layers: [
      { k: "arcs", n: 2, r: 1.4, sweep: 2.2, w: 0.45, stand: "arch", hk: 1.3, spin: 0, tex: "zp_wind_streak", edge: true, gain: 1.6 },
      { k: "ring", mesh: "column", n: 10, r: 1.3, h: 1.2, w: 0.8, rise: "grow", mode: "rock", tex: "gl_rock" },
      { k: "floor", size: 4, tex: "gl_cracks" },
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
  // 08/12: os 35 monstros
  mon_corujinha: "owl",
  mon_texugo: "burrow",
  mon_cervo: "antlers",
  mon_urso_casca: "bark",
  mon_rei_gorila: "quake",
  mon_suricato: "watch",
  mon_chacal: "dunes",
  mon_abutre: "wingspan",
  mon_carneiro: "rams",
  mon_bisao: "canyon",
  mon_pinguim: "flake",
  mon_foca: "bubbles",
  mon_tubarao: "fins",
  mon_morsa: "tusks",
  mon_leviata: "maelstrom",
  mon_pardal: "rivets",
  mon_corvo: "circuit",
  mon_gaviao: "plate",
  mon_casuar: "quills",
  mon_condor: "valves",
  mon_salamandra: "tailspin",
  mon_bode: "smoke",
  mon_javali: "hooks",
  mon_crocodilo: "scales",
  mon_tatu: "bands",
  mon_androide: "orbits",
  mon_sentinela: "rose",
  mon_camaleao: "dotspiral",
  mon_mech_leao: "mane",
  mon_colosso: "compass",
  mon_corvo_escudeiro: "heater",
  mon_hiena: "jaws",
  mon_lobo_guerra: "crescents",
  mon_rinoceronte: "triangles",
  mon_elefante: "squares",
}
