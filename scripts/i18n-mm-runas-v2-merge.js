// Runas v2 (09/12/2026): textos das runas-entidade — nomes dos 7 conjuntos (um por Domínio), das 7 chaves da luta,
// o Pó Rúnico e o 4º banner "Runas" das Convocações (F3b). As telas do inspetor (F4) acrescentam aqui.
// Plano: MEU MUNDO 3D/planos/2026-12-09-runas-invocacao-PROMPT-MASTER.md.
// Idempotente. Chaves novas = fill-if-absent; valor trocado = OVERRIDE. node <script> [pasta]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

const NEW = {
  "pt-BR": {
    gaSummaryTitleRunes: "Runas recebidas",
    gaSummarySubRunes: "{n} giro(s) · {c} Faísca(s) de Éter · cada runa já está na sua coleção",
    mmRuneSet_noctis: "Lua de Noctis",
    mmRuneSet_zephyra: "Tempestade de Zéphyra",
    mmRuneSet_maru: "Maré de Marú",
    mmRuneSet_aeryn: "Engenharia Arcana de Aeryn",
    mmRuneSet_kragor: "Chama Eterna de Kragor",
    mmRuneSet_iris: "Prisma de Íris",
    mmRuneSet_varkos: "Estandarte de Varkos",
    mmRuneKey_dmg: "Dano",
    mmRuneKey_def: "Defesa",
    mmRuneKey_hp: "Vida",
    mmRuneKey_acc: "Acuracidade",
    mmRuneKey_spd: "Velocidade",
    mmRuneKey_int: "Inteligência",
    mmRuneKey_dex: "Destreza",
    mmRuneOf: "Runa de {key} {grade}",
    gear_po_runico: "Pó Rúnico",
    gearDesc_po_runico: "Sobe o nível das runas, refina e desperta. Sai de dissolver runas que você não usa.",
    gaRunesTab: "Runas",
    gaRunesTitle: "Convocação das Runas",
    gaRunesText: "Uma runa inteira por giro, do grau I ao V, de um dos sete conjuntos dos Domínios. Marque um conjunto: o grau V sai nele. Runa não se negocia.",
    gaTargetSet: "Conjunto-alvo (opcional)",
    gaNoTargetSet: "Sem alvo (conjunto ao acaso)",
    gaColGrade: "Grau",
    gaColRunes: "Runas",
    gaGradeN: "grau {g}",
    gaRuleRune: "Cada giro entrega uma runa inteira. Ela vai para a sua coleção de runas e não se negocia.",
  },
  en: {
    gaSummaryTitleRunes: "Runes received",
    gaSummarySubRunes: "{n} pull(s) · {c} Aether Spark(s) · each rune is already in your collection",
    mmRuneSet_noctis: "Moon of Noctis",
    mmRuneSet_zephyra: "Zéphyra's Tempest",
    mmRuneSet_maru: "Tide of Marú",
    mmRuneSet_aeryn: "Aeryn's Arcane Engineering",
    mmRuneSet_kragor: "Kragor's Eternal Flame",
    mmRuneSet_iris: "Prism of Íris",
    mmRuneSet_varkos: "Banner of Varkos",
    mmRuneKey_dmg: "Damage",
    mmRuneKey_def: "Defense",
    mmRuneKey_hp: "Health",
    mmRuneKey_acc: "Accuracy",
    mmRuneKey_spd: "Speed",
    mmRuneKey_int: "Intelligence",
    mmRuneKey_dex: "Dexterity",
    mmRuneOf: "{key} Rune {grade}",
    gear_po_runico: "Rune Dust",
    gearDesc_po_runico: "Levels up, refines and awakens runes. Comes from dissolving runes you don't use.",
    gaRunesTab: "Runes",
    gaRunesTitle: "Rune Summoning",
    gaRunesText: "One whole rune per pull, grade I to V, from one of the seven Domain sets. Pick a set: grade V lands on it. Runes can't be traded.",
    gaTargetSet: "Target set (optional)",
    gaNoTargetSet: "No target (random set)",
    gaColGrade: "Grade",
    gaColRunes: "Runes",
    gaGradeN: "grade {g}",
    gaRuleRune: "Each pull gives one whole rune. It goes to your rune collection and can't be traded.",
  },
  es: {
    gaSummaryTitleRunes: "Runas recibidas",
    gaSummarySubRunes: "{n} tirada(s) · {c} Chispa(s) de Éter · cada runa ya está en tu colección",
    mmRuneSet_noctis: "Luna de Noctis",
    mmRuneSet_zephyra: "Tempestad de Zéphyra",
    mmRuneSet_maru: "Marea de Marú",
    mmRuneSet_aeryn: "Ingeniería Arcana de Aeryn",
    mmRuneSet_kragor: "Llama Eterna de Kragor",
    mmRuneSet_iris: "Prisma de Íris",
    mmRuneSet_varkos: "Estandarte de Varkos",
    mmRuneKey_dmg: "Daño",
    mmRuneKey_def: "Defensa",
    mmRuneKey_hp: "Vida",
    mmRuneKey_acc: "Precisión",
    mmRuneKey_spd: "Velocidad",
    mmRuneKey_int: "Inteligencia",
    mmRuneKey_dex: "Destreza",
    mmRuneOf: "Runa de {key} {grade}",
    gear_po_runico: "Polvo Rúnico",
    gearDesc_po_runico: "Sube de nivel, refina y despierta runas. Sale de disolver runas que no usas.",
    gaRunesTab: "Runas",
    gaRunesTitle: "Invocación de Runas",
    gaRunesText: "Una runa entera por tirada, del grado I al V, de uno de los siete conjuntos de los Dominios. Elige un conjunto: el grado V sale en él. Las runas no se intercambian.",
    gaTargetSet: "Conjunto objetivo (opcional)",
    gaNoTargetSet: "Sin objetivo (conjunto al azar)",
    gaColGrade: "Grado",
    gaColRunes: "Runas",
    gaGradeN: "grado {g}",
    gaRuleRune: "Cada tirada entrega una runa entera. Va a tu colección de runas y no se intercambia.",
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
console.log("ok: runas v2 (conjuntos, chaves, Pó Rúnico, banner Runas)")
