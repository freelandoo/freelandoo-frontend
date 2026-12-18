// Falling Tails (18/12/2026, noite): a tela de criação de personagem refeita pela imagem do Alex
// (features/meu-mundo/ui/clan/clan-create.tsx): painel Espécie/Linhagem/Personagem/Fase, o nome da linhagem
// embaixo do personagem, abas no celular e "Criar personagem".
// Idempotente (fill-if-absent). node <script> [pasta dos dicionários]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

const T = {
  "pt-BR": {
    clanCreateTitle: "Crie seu personagem",
    clanBack: "Voltar",
    clanSpecies: "Espécie",
    clanLineage: "Linhagem",
    clanCharacter: "Personagem",
    clanPhase: "Fase",
    clanPhaseHint: "Você começa jovem. Segure “Adulto” para ver como fica.",
    clanClassTab: "Classe",
    clanStageClassicV: "Vampiro clássico",
    clanStageClassicF: "Raposa clássica",
    clanPetPlaceholder: "Digite o nome",
    clanPetRule: "2 a 20 letras",
    clanCreate: "Criar personagem",
  },
  en: {
    clanCreateTitle: "Create your character",
    clanBack: "Back",
    clanSpecies: "Species",
    clanLineage: "Lineage",
    clanCharacter: "Character",
    clanPhase: "Stage",
    clanPhaseHint: "You start young. Hold “Adult” to see how they turn out.",
    clanClassTab: "Class",
    clanStageClassicV: "Classic Vampire",
    clanStageClassicF: "Classic Fox",
    clanPetPlaceholder: "Type the name",
    clanPetRule: "2 to 20 letters",
    clanCreate: "Create character",
  },
  es: {
    clanCreateTitle: "Crea tu personaje",
    clanBack: "Volver",
    clanSpecies: "Especie",
    clanLineage: "Linaje",
    clanCharacter: "Personaje",
    clanPhase: "Fase",
    clanPhaseHint: "Empiezas joven. Mantén pulsado “Adulto” para ver cómo queda.",
    clanClassTab: "Clase",
    clanStageClassicV: "Vampiro clásico",
    clanStageClassicF: "Zorro clásico",
    clanPetPlaceholder: "Escribe el nombre",
    clanPetRule: "2 a 20 letras",
    clanCreate: "Crear personaje",
  },
}

for (const [lang, add] of Object.entries(T)) {
  const file = path.join(DIR, lang + ".json")
  const dict = JSON.parse(fs.readFileSync(file, "utf8"))
  const mm = dict.MeuMundo
  let n = 0
  for (const [k, v] of Object.entries(add)) if (!(k in mm)) { mm[k] = v; n++ }
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n")
  console.log(lang, "+" + n)
}
