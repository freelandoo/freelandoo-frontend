// Meu Mundo — servidores do jogo (lote de front C1: S7, S8, S9, S10, S11).
// MeuMundo: chaves que o back manda em `key` (recusas, avisos da troca de vaga, chat).
// MeuMundoServer: o texto pt do back → tradução (é assim que `serverErrorText` traduz).
// Notifications: tipos `mm_server_invite` e `mm_vigia_alert` do sino.
// Idempotente, fill-if-absent. Rodar: node scripts/i18n-mm-servers-merge.js
const fs = require("fs")
const path = require("path")

const dir = path.join(__dirname, "..", "messages")

const MEU_MUNDO = {
  // S10 — travas do chat
  chSlow: ["Calma! Espere alguns segundos para mandar outra.", "Easy! Wait a few seconds before sending another.", "¡Calma! Espera unos segundos para enviar otro."],
  chSlowMode: ["O chat está no modo lento. Espere alguns segundos.", "The chat is in slow mode. Wait a few seconds.", "El chat está en modo lento. Espera unos segundos."],
  // S7/S11 — porta do servidor
  mmServerFull: [
    "Este servidor está lotado. Escolha outro ou entre pelo convite de um amigo.",
    "This server is full. Pick another one or join through a friend's invite.",
    "Este servidor está lleno. Elige otro o entra con la invitación de un amigo.",
  ],
  mmServerFullInvite: [
    "Este servidor está lotado, até nas vagas de convite. Tente outro servidor.",
    "This server is full, even the invite slots. Try another server.",
    "Este servidor está lleno, incluso en los cupos de invitación. Prueba otro servidor.",
  ],
  mmServerDraining: [
    "Este servidor está sendo desligado. Escolha outro servidor.",
    "This server is shutting down. Pick another server.",
    "Este servidor se está apagando. Elige otro servidor.",
  ],
  mmNoGameServer: ["Este servidor não aceita convites nem trocas.", "This server doesn't take invites or switches.", "Este servidor no acepta invitaciones ni cambios."],
  // S7/S8 — convite
  mmInviteBadTarget: ["Escolha um amigo para convidar.", "Choose a friend to invite.", "Elige a un amigo para invitar."],
  mmInviteInvalid: ["Convite inválido.", "Invalid invite.", "Invitación no válida."],
  mmInviteExpired: ["Este convite expirou. Peça um novo ao seu amigo.", "This invite has expired. Ask your friend for a new one.", "Esta invitación expiró. Pide una nueva a tu amigo."],
  mmInviteNotForYou: ["Este convite é para outra pessoa.", "This invite is for someone else.", "Esta invitación es para otra persona."],
  mmInviteNotFriend: ["Só dá para convidar amigos (vocês se seguem).", "You can only invite friends (you follow each other).", "Solo puedes invitar a amigos (se siguen mutuamente)."],
  mmInviteNotInside: ["Entre no servidor para convidar um amigo.", "Join the server to invite a friend.", "Entra al servidor para invitar a un amigo."],
  mmInviteOtherServer: ["Este convite é de outro servidor.", "This invite is for another server.", "Esta invitación es de otro servidor."],
  mmInviteTooSoon: ["Você acabou de convidar este amigo. Espere um pouco.", "You just invited this friend. Wait a bit.", "Acabas de invitar a este amigo. Espera un poco."],
  mmServerInviteNotice: ["{nome} convidou você para jogar no servidor {servidor}.", "{nome} invited you to play on server {servidor}.", "{nome} te invitó a jugar en el servidor {servidor}."],
  // S8 — ir ao servidor do amigo, visita, troca de servidor
  mmFriendNotFound: ["Amigo não encontrado.", "Friend not found.", "Amigo no encontrado."],
  mmVisitOtherServer: ["Esta pessoa está em outro servidor", "This person is on another server", "Esta persona está en otro servidor"],
  mmSwitchInMinigame: ["Termine o minijogo antes de trocar de servidor.", "Finish the minigame before switching servers.", "Termina el minijuego antes de cambiar de servidor."],
  // S9 — troca de vaga
  mmSlotSwapRequest: [
    "{nome} quer entrar neste servidor para jogar com {amigo}. Aceita trocar de servidor para liberar a vaga?",
    "{nome} wants to join this server to play with {amigo}. Will you switch servers to free up a slot?",
    "{nome} quiere entrar a este servidor para jugar con {amigo}. ¿Aceptas cambiar de servidor para liberar el cupo?",
  ],
  mmSlotSwapRewardTitle: ['Você ganha o título "{titulo}".', 'You earn the title "{titulo}".', 'Ganas el título "{titulo}".'],
  mmTitleGoodNeighbor: ["Bom vizinho", "Good neighbor", "Buen vecino"],
  mmSlotSwapReady: [
    "{nome} trocou de servidor para você entrar no servidor {servidor}. A vaga fica guardada por 30 s.",
    "{nome} switched servers so you can join server {servidor}. The slot is held for 30 s.",
    "{nome} cambió de servidor para que entres al servidor {servidor}. El cupo queda reservado por 30 s.",
  ],
  mmSlotSwapExpired: [
    "Ninguém aceitou trocar a tempo. Que tal chamar {amigo} para o seu servidor?",
    "Nobody accepted the switch in time. How about inviting {amigo} to your server?",
    "Nadie aceptó el cambio a tiempo. ¿Qué tal invitar a {amigo} a tu servidor?",
  ],
  mmSlotSwapBadFriend: ["Escolha o amigo com quem quer jogar.", "Choose the friend you want to play with.", "Elige al amigo con quien quieres jugar."],
  mmSlotSwapAlreadyInside: ["Você já está neste servidor.", "You're already on this server.", "Ya estás en este servidor."],
  mmSlotSwapFriendNotHere: ["Seu amigo não está neste servidor agora.", "Your friend isn't on this server right now.", "Tu amigo no está en este servidor ahora."],
  mmSlotSwapNotNeeded: ["Este servidor tem vaga: entre direto.", "This server has room: join directly.", "Este servidor tiene cupo: entra directo."],
  mmSlotSwapNotFriend: [
    "Só dá para pedir troca para jogar com um amigo (vocês se seguem).",
    "You can only ask for a switch to play with a friend (you follow each other).",
    "Solo puedes pedir un cambio para jugar con un amigo (se siguen mutuamente).",
  ],
  mmSlotSwapAlreadyOpen: ["Você já tem um pedido de troca aberto.", "You already have an open switch request.", "Ya tienes una solicitud de cambio abierta."],
  mmSlotSwapDailyLimit: ["Você chegou ao limite de trocas de hoje.", "You've reached today's switch limit.", "Llegaste al límite de cambios de hoy."],
  mmSlotSwapDisabled: ["A troca de vaga está desligada.", "Slot switching is turned off.", "El cambio de cupo está desactivado."],
  mmSlotSwapGone: ["Este pedido de troca não está mais aberto.", "This switch request is no longer open.", "Esta solicitud de cambio ya no está abierta."],
  mmSlotSwapTaken: ["Outra pessoa já aceitou esta troca.", "Someone else already accepted this switch.", "Otra persona ya aceptó este cambio."],
  mmSlotSwapSelf: ["Você não pode aceitar este pedido.", "You can't accept this request.", "No puedes aceptar esta solicitud."],
  mmSlotSwapNotInside: ["Só quem está neste servidor pode aceitar a troca.", "Only players on this server can accept the switch.", "Solo quien está en este servidor puede aceptar el cambio."],
  mmSlotSwapBusy: ["Termine a luta ou o minijogo antes de trocar de servidor.", "Finish the fight or minigame before switching servers.", "Termina la pelea o el minijuego antes de cambiar de servidor."],
}

// Texto pt exato do back → tradução (as recusas chegam em `error`).
const ERR_KEYS = [
  "mmServerFull", "mmServerFullInvite", "mmServerDraining", "mmInviteBadTarget", "mmInviteInvalid", "mmInviteExpired",
  "mmInviteNotForYou", "mmInviteNotFriend", "mmInviteNotInside", "mmInviteOtherServer", "mmInviteTooSoon", "mmFriendNotFound",
  "mmVisitOtherServer", "mmSwitchInMinigame", "mmSlotSwapBadFriend", "mmSlotSwapAlreadyInside", "mmSlotSwapFriendNotHere",
  "mmSlotSwapNotNeeded", "mmSlotSwapNotFriend", "mmSlotSwapAlreadyOpen", "mmSlotSwapDailyLimit", "mmSlotSwapDisabled",
  "mmSlotSwapGone", "mmSlotSwapTaken", "mmSlotSwapSelf", "mmSlotSwapNotInside", "mmSlotSwapBusy", "chSlow", "chSlowMode",
]
const MEU_MUNDO_SERVER = {
  // `no_game_server` tem um texto por rota no back.
  "Este servidor não recebe convites.": ["Este servidor não recebe convites.", "This server doesn't take invites.", "Este servidor no recibe invitaciones."],
  "Este servidor não troca de servidor.": ["Este servidor não troca de servidor.", "This server doesn't do server switches.", "Este servidor no hace cambios de servidor."],
  "Este servidor não faz troca de vaga.": ["Este servidor não faz troca de vaga.", "This server doesn't do slot switches.", "Este servidor no hace cambios de cupo."],
}
for (const k of ERR_KEYS) MEU_MUNDO_SERVER[MEU_MUNDO[k][0]] = MEU_MUNDO[k]

const NOTIFICATIONS = {
  mmServerInviteNotice: MEU_MUNDO.mmServerInviteNotice,
  // Só admins recebem (vigia dos servidores do jogo, S11).
  mmVigiaAlertCap: [
    "Os servidores do jogo estão cheios e o teto de {max} servidor(es) ligado(s) foi atingido. Aumente o teto (MM_VIGIA_MAX) para o vigia ligar mais.",
    "The game servers are full and the cap of {max} running server(s) was reached. Raise the cap (MM_VIGIA_MAX) so the watcher can start more.",
    "Los servidores del juego están llenos y se alcanzó el tope de {max} servidor(es) encendido(s). Sube el tope (MM_VIGIA_MAX) para que el vigía encienda más.",
  ],
  mmVigiaAlertNoServer: [
    "Os servidores do jogo estão cheios e não há servidor desligado configurado para o vigia ligar.",
    "The game servers are full and there's no stopped server configured for the watcher to start.",
    "Los servidores del juego están llenos y no hay un servidor apagado configurado para que el vigía lo encienda.",
  ],
  mmVigiaAlertStartTimeout: [
    "O servidor do jogo {id} foi ligado, mas não apareceu no ar a tempo.",
    "Game server {id} was started but didn't come online in time.",
    "El servidor del juego {id} se encendió, pero no apareció en línea a tiempo.",
  ],
  mmVigiaAlertStopTimeout: [
    "O servidor do jogo {id} foi desligado, mas continua no ar.",
    "Game server {id} was stopped but is still online.",
    "El servidor del juego {id} se apagó, pero sigue en línea.",
  ],
  mmVigiaAlertFailure: [
    "O vigia não conseguiu {acao} o servidor do jogo {id}.",
    "The watcher failed to {acao} game server {id}.",
    "El vigía no pudo {acao} el servidor del juego {id}.",
  ],
}

const NAMESPACES = { MeuMundo: MEU_MUNDO, MeuMundoServer: MEU_MUNDO_SERVER, Notifications: NOTIFICATIONS }
const LOCALES = ["pt-BR", "en", "es"]
let added = 0
for (const [i, locale] of LOCALES.entries()) {
  const file = path.join(dir, `${locale}.json`)
  const json = JSON.parse(fs.readFileSync(file, "utf8"))
  for (const [ns, entries] of Object.entries(NAMESPACES)) {
    json[ns] = json[ns] || {}
    for (const [key, vals] of Object.entries(entries)) {
      if (json[ns][key] === undefined) {
        json[ns][key] = vals[i]
        added++
      }
    }
  }
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + "\n")
}
console.log(`i18n meu-mundo servidores: ${added} chaves adicionadas`)
