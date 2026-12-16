// Meu Mundo — servidores do jogo, telas (lote de front C2: S6 tela de servidores, S8 ir ao
// servidor do amigo / convite / visita noutro servidor, S9 troca de vaga e título).
// As chaves que o back manda em `key` (recusas, avisos) estão em i18n-mm-servers-merge.js.
// Idempotente, fill-if-absent. Rodar: node scripts/i18n-mm-servers-ui-merge.js
const fs = require("fs")
const path = require("path")

const dir = path.join(__dirname, "..", "messages")

const MEU_MUNDO = {
  // S6 — tela de servidores
  svTitle: ["Escolha o servidor", "Choose a server", "Elige el servidor"],
  svSubtitle: ["Seu personagem e sua casa são os mesmos em todos.", "Your character and home are the same on all of them.", "Tu personaje y tu casa son los mismos en todos."],
  svBack: ["Voltar à tela de início", "Back to the title screen", "Volver a la pantalla de inicio"],
  svRefresh: ["Atualizar lista", "Refresh list", "Actualizar lista"],
  svCalm: ["Tranquilo", "Quiet", "Tranquilo"],
  svBusy: ["Movimentado", "Busy", "Concurrido"],
  svFull: ["Lotado", "Full", "Lleno"],
  svRecommended: ["Recomendado", "Recommended", "Recomendado"],
  svLast: ["Último", "Last played", "Último"],
  svNew: ["Novo", "New", "Nuevo"],
  svCurrent: ["Atual", "Current", "Actual"],
  svFriendsOne: ["1 amigo aqui", "1 friend here", "1 amigo aquí"],
  svFriendsMany: ["{n} amigos aqui", "{n} friends here", "{n} amigos aquí"],
  svEnter: ["Entrar", "Join", "Entrar"],
  svFullHint: ["Lotado: use um convite ou peça troca de vaga.", "Full: use an invite or ask for a slot swap.", "Lleno: usa una invitación o pide un cambio de cupo."],
  svYourTitle: ["Seu título: {titulo}", "Your title: {titulo}", "Tu título: {titulo}"],
  svTitleChip: ["Título: {titulo}", "Title: {titulo}", "Título: {titulo}"],
  svGoingTo: ["Indo para o servidor {nome}", "Heading to server {nome}", "Yendo al servidor {nome}"],
  svInviteGone: [
    "Este convite é de um servidor que não está mais no ar.",
    "This invite is for a server that is no longer online.",
    "Esta invitación es de un servidor que ya no está en línea.",
  ],
  // S9 — troca de vaga (quem pede)
  svAskSwap: ["Pedir troca de vaga", "Ask for a slot swap", "Pedir cambio de cupo"],
  svSwapTitle: ["Troca de vaga", "Slot swap", "Cambio de cupo"],
  svSwapPick: [
    "Escolha o amigo com quem quer jogar. Quem está lá recebe o pedido e pode trocar de servidor para liberar a vaga.",
    "Pick the friend you want to play with. Players there get the request and can switch servers to free up a slot.",
    "Elige al amigo con quien quieres jugar. Quienes están allí reciben la solicitud y pueden cambiar de servidor para liberar el cupo.",
  ],
  svSwapLooking: ["Procurando seus amigos neste servidor…", "Looking for your friends on this server…", "Buscando a tus amigos en este servidor…"],
  svSwapNoFriend: [
    "Nenhum amigo seu está neste servidor agora. Peça um convite a quem estiver lá.",
    "None of your friends is on this server right now. Ask someone there for an invite.",
    "Ninguno de tus amigos está en este servidor ahora. Pide una invitación a quien esté allí.",
  ],
  svSwapWaiting: [
    "Pedido enviado a {n} jogador(es). Esperando alguém aceitar… {tempo}",
    "Request sent to {n} player(s). Waiting for someone to accept… {tempo}",
    "Solicitud enviada a {n} jugador(es). Esperando que alguien acepte… {tempo}",
  ],
  svSwapExpired: [
    "Ninguém aceitou a tempo. Tente outro servidor ou peça um convite ao seu amigo.",
    "Nobody accepted in time. Try another server or ask your friend for an invite.",
    "Nadie aceptó a tiempo. Prueba otro servidor o pide una invitación a tu amigo.",
  ],
  svSwapCancel: ["Cancelar pedido", "Cancel request", "Cancelar solicitud"],
  svSwapSent: ["Pedido aberto", "Request open", "Solicitud abierta"],
  svClose: ["Fechar", "Close", "Cerrar"],
  // S8/S9 — avisos dentro do jogo
  svGoNow: ["Ir agora", "Go now", "Ir ahora"],
  svNotNow: ["Agora não", "Not now", "Ahora no"],
  svAcceptSwap: ["Aceitar troca", "Accept swap", "Aceptar cambio"],
  svSwapDest: ["Você vai para o servidor {servidor}.", "You'll move to server {servidor}.", "Irás al servidor {servidor}."],
  svEnterNow: ["Entrar agora", "Join now", "Entrar ahora"],
  svCallFriend: ["Chamar {nome}", "Invite {nome}", "Llamar a {nome}"],
  svInviteSent: ["Convite enviado para {nome}.", "Invite sent to {nome}.", "Invitación enviada a {nome}."],
  svNoServerFree: [
    "Nenhum servidor com vaga agora. Volte à tela de início.",
    "No server has room right now. Go back to the title screen.",
    "Ningún servidor tiene cupo ahora. Vuelve a la pantalla de inicio.",
  ],
  svVisitOtherServer: [
    "{nome} está no servidor {servidor}. Quer trocar de servidor para a visita?",
    "{nome} is on server {servidor}. Switch servers for the visit?",
    "{nome} está en el servidor {servidor}. ¿Quieres cambiar de servidor para la visita?",
  ],
  svSwitchServer: ["Trocar de servidor", "Switch server", "Cambiar de servidor"],
  // S8 — ir ao servidor do amigo (conversa 1:1)
  svFriendOn: ["{nome} está jogando no servidor {servidor}.", "{nome} is playing on server {servidor}.", "{nome} está jugando en el servidor {servidor}."],
  svFriendFull: [
    "Está lotado: peça um convite ou uma troca de vaga.",
    "It's full: ask for an invite or a slot swap.",
    "Está lleno: pide una invitación o un cambio de cupo.",
  ],
  svGoToFriend: ["Ir para o servidor de {nome}", "Go to {nome}'s server", "Ir al servidor de {nome}"],
}

const LOCALES = ["pt-BR", "en", "es"]
let added = 0
for (const [i, locale] of LOCALES.entries()) {
  const file = path.join(dir, `${locale}.json`)
  const json = JSON.parse(fs.readFileSync(file, "utf8"))
  json.MeuMundo = json.MeuMundo || {}
  for (const [key, vals] of Object.entries(MEU_MUNDO)) {
    if (json.MeuMundo[key] === undefined) {
      json.MeuMundo[key] = vals[i]
      added++
    }
  }
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + "\n")
}
console.log(`i18n meu-mundo telas de servidores: ${added} chaves adicionadas`)
