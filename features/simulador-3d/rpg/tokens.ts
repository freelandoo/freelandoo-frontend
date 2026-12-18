// Design system RPG do Simulador (trilha B, fatia B1). Paleta tirada das 4
// imagens de referência (docs/simulador-3d/rpg-ui/referencia). Vale só dentro
// da tela de jogo; fora dela (card público, perfil) seguem as regras do site.

export const RPG = {
  navy950: "#060F19",
  navy900: "#081521",
  navy800: "#0D1E30",
  navy700: "#10283D",
  slate: "#182631",
  line: "rgba(217,170,72,0.28)",
  gold: "#D9AA48",
  goldLight: "#FFD77A",
  goldDeep: "#8A6420",
  xp: "#22B9F5",
  green: "#70D94B",
  red: "#E75C4C",
  amber: "#F0A93B",
  ivory: "#F5EFDF",
  parchment: "#EFE5CC",
  ink: "#2A2116",
  muted: "#A9B4C2",
} as const

/** Gradiente metálico do dourado (molduras, ícones, botão principal). */
export const GOLD_GRAD = "linear-gradient(135deg,#7A5518 0%,#FFE39A 22%,#C8963A 45%,#FFE9B0 62%,#B07C25 80%,#6E4A12 100%)"
export const GOLD_FILL = "linear-gradient(180deg,#FFE7A0 0%,#E9BC5C 45%,#C18A2E 100%)"
export const PANEL_GRAD = "linear-gradient(180deg,rgba(18,36,56,0.97) 0%,rgba(9,21,34,0.98) 100%)"

export type Severity = "grave" | "atencao" | "melhora" | "info"
export const SEVERITY_COLOR: Record<Severity, string> = {
  grave: RPG.red,
  atencao: RPG.amber,
  melhora: RPG.green,
  info: RPG.xp,
}

/** Durações-padrão (ms). Com movimento reduzido, tudo cai para 0. */
export const DUR = { fast: 140, base: 220, slow: 420, count: 650 } as const
