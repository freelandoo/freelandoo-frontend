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
  csaleListedFor: ["À venda por {p}", "For sale at {p}", "En venta por {p}"],
  csaleListedMarks: ["Anunciado no Mercado do jogo (Marcos)", "Listed at the in-game Market (Marks)", "Anunciado en el Mercado del juego (Marcos)"],
  csaleCanSellLater: ["Pode ser vendido quando o seu cadastro estiver completo", "Can be sold once your profile is complete", "Se puede vender cuando tu registro esté completo"],
  csalePricePh: ["Preço em R$", "Price in R$", "Precio en R$"],
  csaleList: ["Anunciar", "List", "Anunciar"],
  csaleListDone: ["Anunciado", "Listed", "Anunciado"],
  csaleChangePrice: ["Mudar preço", "Change price", "Cambiar precio"],
  csalePriceDone: ["Preço atualizado", "Price updated", "Precio actualizado"],
  csaleCancel: ["Cancelar anúncio", "Cancel listing", "Cancelar anuncio"],
  csaleCancelDone: ["Anúncio cancelado", "Listing canceled", "Anuncio cancelado"],
  cdTrades: ["Registro de compra e venda", "Purchase and sale record", "Registro de compra y venta"],
  cdTradeSale: ["Venda", "Sale", "Venta"],
  cdTradeRefund: ["Venda desfeita", "Sale reversed", "Venta deshecha"],
  cdTradeAdmin: ["Troca pela administração", "Transfer by the administration", "Cambio por la administración"],
  cdTradeFromTo: ["de {a} para {b}", "from {a} to {b}", "de {a} a {b}"],
  cdTradeBack: ["voltou de {a} para {b}", "went back from {a} to {b}", "volvió de {a} a {b}"],
  cdTradeMarks: ["{n} Marcos", "{n} Marks", "{n} Marcos"],
  csaleBlockOpenMax: ["Você já tem o máximo de anúncios abertos", "You already have the maximum number of open listings", "Ya tienes el máximo de anuncios abiertos"],
  // A7 (11/12/2026)
  csaleBlockWarranty: ["Comprado há pouco: fica travado até a garantia de 8 dias acabar", "Recently bought: locked until the 8-day warranty ends", "Comprado hace poco: queda bloqueado hasta que termine la garantía de 8 días"],
  csaleBlockLockedDispute: ["Travado por uma contestação de pagamento; a equipe vai decidir", "Locked by a payment dispute; the team will decide", "Bloqueado por una disputa de pago; el equipo decidirá"],
}
const COMMUNITY = {
  tabCharSale: ["Meus personagens à venda", "My characters for sale", "Mis personajes en venta"],
}
// 10/12: o botão também na página /games (a plataforma que o Alex usa), ao lado de "Todos / Jogando o mesmo que eu".
const GAMES = {
  feedScopeCharSale: ["Meus personagens à venda", "My characters for sale", "Mis personajes en venta"],
}
const SERVER = [
  ["A venda de personagens está desligada por enquanto", "Character sales are turned off for now", "La venta de personajes está desactivada por ahora"],
  ["Personagem de teste do admin não pode ser vendido", "An admin test character can't be sold", "Un personaje de prueba del admin no se puede vender"],
  ["Cadastre a sua data de nascimento para vender", "Add your date of birth to sell", "Registra tu fecha de nacimiento para vender"],
  ["Só maiores de 18 anos podem vender", "Only people over 18 can sell", "Solo los mayores de 18 años pueden vender"],
  ["Cadastre o seu CPF para vender", "Add your CPF to sell", "Registra tu CPF para vender"],
  ["Só quem tem o selo verificado pode vender", "Only verified-badge holders can sell", "Solo quien tiene el sello verificado puede vender"],
  ["Preço fora da faixa (R$ 5,00 a R$ 2.000,00)", "Price out of range (R$ 5.00 to R$ 2,000.00)", "Precio fuera del rango (R$ 5,00 a R$ 2.000,00)"],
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
  fill("Games", GAMES)
  const srv = (dict.MeuMundoServer = dict.MeuMundoServer || {})
  for (const row of SERVER) if (!(row[0] in srv)) { srv[row[0]] = row[i]; added++ }
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n")
  console.log(`${loc}: +${added}`)
})
