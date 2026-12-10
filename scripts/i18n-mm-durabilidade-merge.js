// Runas v2, F5 (09/12/2026): afiação e durabilidade — bancada de manutenção (Ferreiro da Forja e Arsenal), linha do
// recibo da luta e o erro novo do servidor. Plano: MEU MUNDO 3D/planos/2026-12-09-runas-invocacao-PROMPT-MASTER.md.
// Idempotente. Chaves novas = fill-if-absent; valor trocado = OVERRIDE. node <script> [pasta]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

const NEW = {
  "pt-BR": {
    careTitle: "Manutenção",
    careTab: "Manutenção",
    careIntro: "As peças gastam só lutando. Abaixo de {f}% rendem menos (no máximo −25%); nunca quebram nem perdem nível, estrelas ou runas.",
    careNothing: "Nenhuma peça vestida para cuidar.",
    careEdge: "Afiação",
    careWear: "Estrutura",
    careFactor: "Rendendo {p}%",
    careIntact: "Inteira",
    careAll: "Cuidar de tudo · {c} moedas",
    careAllIntact: "Tudo inteiro",
    careDone: "Pronto: a peça voltou a 100%.",
    careDoneAll: "Pronto: tudo voltou a 100%.",
    careDo_sharpen: "Afiar",
    careDo_tension: "Ajustar tensão",
    careDo_calibrate: "Calibrar",
    careDo_recharge: "Recarga mágica",
    careDo_repair: "Reparar",
    careDo_purify: "Purificar",
    rewardWearLabel: "Peças gastas · cuide no Ferreiro ou no Arsenal",
    rewardWearCount: "{n} rende menos",
    mmRuneSet_conservacao: "Conservação",
  },
  en: {
    careTitle: "Maintenance",
    careTab: "Maintenance",
    careIntro: "Gear only wears down in fights. Below {f}% it performs worse (at most −25%); it never breaks or loses level, stars or runes.",
    careNothing: "No equipped gear to look after.",
    careEdge: "Sharpness",
    careWear: "Condition",
    careFactor: "Performing at {p}%",
    careIntact: "Intact",
    careAll: "Service everything · {c} coins",
    careAllIntact: "All intact",
    careDone: "Done: the piece is back to 100%.",
    careDoneAll: "Done: everything is back to 100%.",
    careDo_sharpen: "Sharpen",
    careDo_tension: "Adjust tension",
    careDo_calibrate: "Calibrate",
    careDo_recharge: "Magic recharge",
    careDo_repair: "Repair",
    careDo_purify: "Purify",
    rewardWearLabel: "Worn gear · service it at the Blacksmith or the Arsenal",
    rewardWearCount: "{n} weakened",
    mmRuneSet_conservacao: "Preservation",
  },
  es: {
    careTitle: "Mantenimiento",
    careTab: "Mantenimiento",
    careIntro: "Las piezas solo se desgastan luchando. Por debajo del {f}% rinden menos (como máximo −25%); nunca se rompen ni pierden nivel, estrellas o runas.",
    careNothing: "Ninguna pieza equipada para cuidar.",
    careEdge: "Filo",
    careWear: "Estructura",
    careFactor: "Rindiendo al {p}%",
    careIntact: "Intacta",
    careAll: "Cuidar de todo · {c} monedas",
    careAllIntact: "Todo intacto",
    careDone: "Listo: la pieza volvió al 100%.",
    careDoneAll: "Listo: todo volvió al 100%.",
    careDo_sharpen: "Afilar",
    careDo_tension: "Ajustar tensión",
    careDo_calibrate: "Calibrar",
    careDo_recharge: "Recarga mágica",
    careDo_repair: "Reparar",
    careDo_purify: "Purificar",
    rewardWearLabel: "Piezas desgastadas · cuídalas en el Herrero o en el Arsenal",
    rewardWearCount: "{n} rinde menos",
    mmRuneSet_conservacao: "Conservación",
  },
}
const OVERRIDE = { "pt-BR": {}, en: {}, es: {} }

for (const loc of Object.keys(NEW)) {
  const file = path.join(DIR, `${loc}.json`)
  const dict = JSON.parse(fs.readFileSync(file, "utf8"))
  const mm = (dict.MeuMundo = dict.MeuMundo || {})
  for (const [k, v] of Object.entries(NEW[loc])) if (!(k in mm)) mm[k] = v
  for (const [k, v] of Object.entries(OVERRIDE[loc])) mm[k] = v
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n")
}
console.log("ok: durabilidade (manutenção, recibo, Conservação)")
