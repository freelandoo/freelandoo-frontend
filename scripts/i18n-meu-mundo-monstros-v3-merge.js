// Meu Mundo 3D — 04/12: os monstros dos Domínios v3 (features/meu-mundo/monster-bodies.ts), o nome na luta.
// Namespace "MeuMundo". Idempotente: preenche o que falta; OVERRIDE troca valor que mudou.
// Rodar: node scripts/i18n-meu-mundo-monstros-v3-merge.js
const fs = require("fs")
const path = require("path")

const dir = path.join(__dirname, "..", "messages")

const KEYS = {
  // Floresta da Lua
  domFoe_mon_corujinha: ["Corujinha-Aprendiz", "Apprentice Owlet", "Lechucita Aprendiz"],
  domFoe_mon_texugo: ["Texugo-Batedor", "Badger Scout", "Tejón Explorador"],
  domFoe_mon_cervo: ["Cervo-Guerreiro", "Stag Warrior", "Ciervo Guerrero"],
  domFoe_mon_urso_casca: ["Urso de Casca", "Bark Bear", "Oso de Corteza"],
  domFoe_mon_rei_gorila: ["Rei-Gorila de Musgo Lunar", "Moonmoss Gorilla King", "Rey Gorila de Musgo Lunar"],
  // Cânion das Tempestades
  domFoe_mon_suricato: ["Suricato-Vigia", "Meerkat Lookout", "Suricata Vigía"],
  domFoe_mon_chacal: ["Chacal de Areia", "Sand Jackal", "Chacal de Arena"],
  domFoe_mon_abutre: ["Abutre Para-raios", "Lightning-Rod Vulture", "Buitre Pararrayos"],
  domFoe_mon_carneiro: ["Carneiro-Tempestade", "Storm Ram", "Carnero Tormenta"],
  domFoe_mon_bisao: ["Colosso-Bisão de Arenito", "Sandstone Bison Colossus", "Coloso Bisonte de Arenisca"],
  // Gelo
  domFoe_mon_pinguim: ["Pinguim-Grumete", "Penguin Deckhand", "Pingüino Grumete"],
  domFoe_mon_foca: ["Foca-Arpoeira", "Harpoon Seal", "Foca Arponera"],
  domFoe_mon_tubarao: ["Tubarão-Martelo de Gelo", "Ice Hammerhead", "Tiburón Martillo de Hielo"],
  domFoe_mon_morsa: ["Morsa-Marinheiro", "Walrus Sailor", "Morsa Marinero"],
  domFoe_mon_leviata: ["Leviatã Urso-Polar de Gelo", "Ice Polar-Bear Leviathan", "Leviatán Oso Polar de Hielo"],
  // Fábrica
  domFoe_mon_pardal: ["Pardal de Engrenagem", "Gear Sparrow", "Gorrión de Engranaje"],
  domFoe_mon_corvo: ["Corvo-Mecânico", "Clockwork Crow", "Cuervo Mecánico"],
  domFoe_mon_gaviao: ["Gavião-Rebitador", "Riveter Hawk", "Halcón Remachador"],
  domFoe_mon_casuar: ["Casuar de Bronze", "Bronze Cassowary", "Casuario de Bronce"],
  domFoe_mon_condor: ["Condor-Caldeira", "Boiler Condor", "Cóndor Caldera"],
  // Vulcão
  domFoe_mon_salamandra: ["Salamandra de Brasa", "Ember Salamander", "Salamandra de Brasa"],
  domFoe_mon_bode: ["Bode de Cinza", "Ash Goat", "Cabra de Ceniza"],
  domFoe_mon_javali: ["Javali de Magma", "Magma Boar", "Jabalí de Magma"],
  domFoe_mon_crocodilo: ["Crocodilo de Lava", "Lava Crocodile", "Cocodrilo de Lava"],
  domFoe_mon_tatu: ["Titã-Tatu de Magma", "Magma Armadillo Titan", "Titán Armadillo de Magma"],
  // Orbital
  domFoe_mon_androide: ["Androide-Sonda", "Probe Android", "Androide Sonda"],
  domFoe_mon_sentinela: ["Sentinela de Vitral", "Stained-Glass Sentinel", "Centinela de Vitral"],
  domFoe_mon_camaleao: ["Ciborgue-Camaleão", "Chameleon Cyborg", "Cíborg Camaleón"],
  domFoe_mon_mech_leao: ["Mech-Leão de Cristal", "Crystal Lion Mech", "Mech León de Cristal"],
  domFoe_mon_colosso: ["Colosso Prismático", "Prismatic Colossus", "Coloso Prismático"],
  // Floresta Vermelha
  domFoe_mon_corvo_escudeiro: ["Corvo-Escudeiro", "Raven Squire", "Cuervo Escudero"],
  domFoe_mon_hiena: ["Hiena-Saqueadora", "Raider Hyena", "Hiena Saqueadora"],
  domFoe_mon_lobo_guerra: ["Lobo de Guerra", "War Wolf", "Lobo de Guerra"],
  domFoe_mon_rinoceronte: ["Rinoceronte de Guerra", "War Rhino", "Rinoceronte de Guerra"],
  domFoe_mon_elefante: ["Elefante-Aríete", "Battering-Ram Elephant", "Elefante Ariete"],
  // 04/12: os monstros como personagem de teste do admin (janela de personagens)
  chCharactersTitle: ["Personagens", "Characters", "Personajes"],
  chMonTest: ["Monstros dos Domínios (teste de admin)", "Domain monsters (admin test)", "Monstruos de los Dominios (prueba de admin)"],
  chMonTestHow: ["Jogar cria o monstro e já troca para ele; o de agora vai para a cápsula.", "Play creates the monster and switches to it; the current one goes to the capsule.", "Jugar crea el monstruo y cambia a él; el actual va a la cápsula."],
  chMonPlay: ["Jogar", "Play", "Jugar"],
  chMonPlaying: ["Agora você é {name}.", "You are now {name}.", "Ahora eres {name}."],
  cryAdminSwap: ["Admin: troca na hora, sem congelar antes.", "Admin: swaps right away, no freezing first.", "Admin: cambia al instante, sin congelar antes."],
}

// valores que mudaram depois de publicados (vazio por enquanto)
const OVERRIDE = {}

const LOCALES = ["pt-BR", "en", "es"]
LOCALES.forEach((loc, i) => {
  const file = path.join(dir, `${loc}.json`)
  const dict = JSON.parse(fs.readFileSync(file, "utf8"))
  const ns = (dict.MeuMundo = dict.MeuMundo || {})
  let added = 0
  let changed = 0
  for (const [k, v] of Object.entries(KEYS)) {
    if (!(k in ns)) {
      ns[k] = v[i]
      added++
    }
  }
  for (const [k, v] of Object.entries(OVERRIDE)) {
    if (ns[k] !== v[i]) {
      ns[k] = v[i]
      changed++
    }
  }
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n")
  console.log(`${loc}: +${added} ~${changed}`)
})
