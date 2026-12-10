// Venda de personagens por R$ (10/12/2026): aba "Meus personagens à venda" da plataforma games, certidão com o
// registro de compra e venda e os erros novos do servidor. Fill-if-absent (MeuMundo, Community e MeuMundoServer);
// OVERRIDE só nas chaves de OVER. Idempotente. node <script> [pasta dos dicionários]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")
const LOCALES = ["pt-BR", "en", "es"]

const MM = {
  csaleTitle: ["Meus personagens à venda", "My characters for sale", "Mis personajes en venta"],
  csaleIntro: ["Os personagens congelados no seu freezer. Marque quais quer vender e o preço em reais.", "The characters frozen in your freezer. Pick which ones you want to sell and set the price in reais.", "Los personajes congelados en tu congelador. Marca cuáles quieres vender y el precio en reales."],
  csaleRange: ["De {min} a {max}; a plataforma fica com {fee}%.", "From {min} to {max}; the platform keeps {fee}%.", "De {min} a {max}; la plataforma se queda con el {fee}%."],
  csaleLoading: ["Abrindo o freezer…", "Opening the freezer…", "Abriendo el congelador…"],
  csaleOff: ["A venda de personagens está desligada por enquanto.", "Character sales are turned off for now.", "La venta de personajes está desactivada por ahora."],
  csaleError: ["Não foi possível abrir os seus personagens.", "Couldn't open your characters.", "No se pudieron abrir tus personajes."],
  csaleEmpty: ["Nenhum personagem no freezer.", "No characters in the freezer.", "Ningún personaje en el congelador."],
  csaleListed: ["Anunciado", "Listed", "Anunciado"],
  csaleCanSell: ["Pode ser vendido", "Can be sold", "Se puede vender"],
  csaleBlockNotFound: ["Personagem não encontrado", "Character not found", "Personaje no encontrado"],
  csaleBlockNotCapsule: ["Só personagem congelado no freezer pode ser vendido", "Only a character frozen in the freezer can be sold", "Solo se puede vender un personaje congelado en el congelador"],
  csaleBlockFinal: ["Ele já morreu: fica só para a mistura", "It already died: it's only good for fusion", "Ya murió: solo sirve para la mezcla"],
  csaleBlockAdminTest: ["Personagem de teste do admin não pode ser vendido", "An admin test character can't be sold", "Un personaje de prueba del admin no se puede vender"],
  csaleBlockListed: ["Já está anunciado", "Already listed", "Ya está anunciado"],
  csaleBlockLast: ["Você não pode vender o seu último personagem", "You can't sell your last character", "No puedes vender tu último personaje"],
  csaleBlockBirth: ["Cadastre a sua data de nascimento no perfil", "Add your date of birth to your profile", "Registra tu fecha de nacimiento en el perfil"],
  csaleBlockMinor: ["Só maiores de 18 anos podem vender", "Only people over 18 can sell", "Solo los mayores de 18 años pueden vender"],
  csaleBlockCpf: ["Cadastre o seu CPF no perfil", "Add your CPF to your profile", "Registra tu CPF en el perfil"],
  csaleBlockVerified: ["Só quem tem o selo verificado pode vender", "Only verified-badge holders can sell", "Solo quien tiene el sello verificado puede vender"],
  csaleBlockOpenMax: ["Você já tem o máximo de anúncios abertos", "You already have the maximum number of open listings", "Ya tienes el máximo de anuncios abiertos"],
}
const COMMUNITY = {
  tabCharSale: ["Meus personagens à venda", "My characters for sale", "Mis personajes en venta"],
}
const SERVER = [
  ["A venda de personagens está desligada por enquanto", "Character sales are turned off for now", "La venta de personajes está desactivada por ahora"],
]
const OVER = {}

LOCALES.forEach((loc, i) => {
  const file = path.join(DIR, `${loc}.json`)
  const dict = JSON.parse(fs.readFileSync(file, "utf8"))
  let added = 0
  const fill = (nsName, rows) => {
    const ns = (dict[nsName] = dict[nsName] || {})
    for (const [k, v] of Object.entries(rows)) {
      if (!(k in ns) || (OVER[nsName] && OVER[nsName].includes(k) && ns[k] !== v[i])) { ns[k] = v[i]; added++ }
    }
  }
  fill("MeuMundo", MM)
  fill("Community", COMMUNITY)
  const srv = (dict.MeuMundoServer = dict.MeuMundoServer || {})
  for (const row of SERVER) if (!(row[0] in srv)) { srv[row[0]] = row[i]; added++ }
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n")
  console.log(`${loc}: +${added}`)
})
