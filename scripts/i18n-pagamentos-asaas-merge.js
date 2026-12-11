// Pagamentos — trilho de custódia (Projeto A). Página /recebimentos (A4) e as
// próximas telas do mesmo trilho. Namespace "Recebimentos" em
// messages/{pt-BR,en,es}.json. Idempotente: só ADICIONA chaves ausentes; mudar
// um valor existente = pôr a chave em OVERRIDE.
//
// ⚠️ Texto ao usuário não nomeia o gateway: só "instituição de pagamento parceira".
//
// Rodar: node scripts/i18n-pagamentos-asaas-merge.js
const fs = require("fs")
const path = require("path")

const dir = path.join(__dirname, "..", "messages")

const RECEBIMENTOS = {
  loadError: ["Não foi possível carregar seus recebimentos.", "Could not load your payouts.", "No se pudieron cargar tus cobros."],
  unavailableTitle: ["Recebimentos indisponíveis", "Payouts unavailable", "Cobros no disponibles"],
  loading: ["Carregando seus recebimentos...", "Loading your payouts...", "Cargando tus cobros..."],
  eyebrow: ["Financeiro", "Finance", "Finanzas"],
  title: ["RECEBIMENTOS.", "PAYOUTS.", "COBROS."],
  subtitle: [
    "O dinheiro das suas vendas cai numa conta de recebimento em seu nome e fica em garantia por 8 dias, o prazo para o comprador contestar. Depois, é liberado para você.",
    "Money from your sales goes into a payout account in your name and is held in escrow for 8 days, the buyer's dispute window. After that, it is released to you.",
    "El dinero de tus ventas entra en una cuenta de cobro a tu nombre y queda en garantía durante 8 días, el plazo para que el comprador reclame. Después, se libera para ti.",
  ],
  comingSoon: [
    "Os recebimentos ainda não estão disponíveis. Em breve você poderá receber suas vendas por aqui.",
    "Payouts are not available yet. Soon you will be able to receive your sales here.",
    "Los cobros todavía no están disponibles. Pronto podrás recibir tus ventas aquí.",
  ],
  statusApproved: ["Aprovada", "Approved", "Aprobada"],
  statusAwaitingDocs: ["Envie seus documentos", "Send your documents", "Envía tus documentos"],
  statusPending: ["Em análise", "Under review", "En revisión"],
  statusRejected: ["Recusada", "Rejected", "Rechazada"],
  statusBlocked: ["Bloqueada", "Blocked", "Bloqueada"],
  accountLabel: ["Sua conta de recebimento", "Your payout account", "Tu cuenta de cobro"],
  readyToReceive: ["Tudo certo: você já pode receber suas vendas.", "All set: you can now receive your sales.", "Todo listo: ya puedes recibir tus ventas."],
  finishingSetup: [
    "Conta aprovada. Estamos terminando de ligar a garantia; volte em alguns minutos.",
    "Account approved. We are finishing the escrow setup; come back in a few minutes.",
    "Cuenta aprobada. Estamos terminando de activar la garantía; vuelve en unos minutos.",
  ],
  rejectedHelp: [
    "A conta não foi aprovada. Fale com o suporte para entender o motivo.",
    "The account was not approved. Contact support to find out why.",
    "La cuenta no fue aprobada. Habla con soporte para saber el motivo.",
  ],
  docsHelp: [
    "Para receber, envie os documentos pedidos abaixo (documento com foto e selfie). A análise costuma levar até 2 dias úteis.",
    "To receive payments, send the documents below (photo ID and selfie). Review usually takes up to 2 business days.",
    "Para cobrar, envía los documentos de abajo (documento con foto y selfie). La revisión suele tardar hasta 2 días hábiles.",
  ],
  pendingHelp: [
    "Seus documentos estão em análise. Avisamos aqui assim que a conta for aprovada.",
    "Your documents are under review. We will let you know here as soon as the account is approved.",
    "Tus documentos están en revisión. Te avisaremos aquí en cuanto la cuenta sea aprobada.",
  ],
  sendDoc: ["Enviar", "Send", "Enviar"],
  docInReview: ["Em análise", "Under review", "En revisión"],
  docLinkSoon: ["Link de envio em instantes", "Upload link coming shortly", "Enlace de envío en instantes"],
  docsPreparing: [
    "Estamos preparando a lista de documentos. Atualize em instantes.",
    "We are preparing the document list. Refresh in a moment.",
    "Estamos preparando la lista de documentos. Actualiza en un momento.",
  ],
  alreadySent: ["Já enviei, atualizar", "I've sent them, refresh", "Ya los envié, actualizar"],
  held: ["Em garantia", "In escrow", "En garantía"],
  nextRelease: ["Próxima liberação em {date}", "Next release on {date}", "Próxima liberación el {date}"],
  nothingHeld: ["Nada em garantia", "Nothing in escrow", "Nada en garantía"],
  disputed: ["Em contestação", "Disputed", "En reclamación"],
  disputedHint: ["Aguardando decisão", "Awaiting decision", "Esperando decisión"],
  released: ["Liberado", "Released", "Liberado"],
  releasedHint: ["Já disponível na sua conta de recebimento", "Already available in your payout account", "Ya disponible en tu cuenta de cobro"],
  holdDisputed: ["Em contestação", "Disputed", "En reclamación"],
  holdReleases: ["Em garantia (libera {date})", "In escrow (releases {date})", "En garantía (se libera el {date})"],
  needBirthDate: [
    "Cadastre sua data de nascimento na conta para continuar.",
    "Add your date of birth to your account to continue.",
    "Registra tu fecha de nacimiento en la cuenta para continuar.",
  ],
  needAdult: ["Os recebimentos são só para maiores de 18 anos.", "Payouts are only for people aged 18 or over.", "Los cobros son solo para mayores de 18 años."],
  needCpf: ["Cadastre seu CPF na conta para continuar.", "Add your CPF to your account to continue.", "Registra tu CPF en la cuenta para continuar."],
  docInUse: [
    "Este documento já tem uma conta de recebimento.",
    "This document already has a payout account.",
    "Este documento ya tiene una cuenta de cobro.",
  ],
  errCnpj: ["CNPJ inválido.", "Invalid CNPJ.", "CNPJ inválido."],
  errName: ["Confira o nome.", "Check the name.", "Revisa el nombre."],
  errEmail: ["Confira o e-mail.", "Check the email.", "Revisa el correo."],
  errPhone: ["Celular com DDD e 9 dígitos.", "Mobile number with area code and 9 digits.", "Celular con código de área y 9 dígitos."],
  errCep: ["CEP com 8 dígitos.", "Postal code (CEP) with 8 digits.", "Código postal (CEP) con 8 dígitos."],
  errAddress: ["Confira o endereço.", "Check the address.", "Revisa la dirección."],
  errNumber: ["Confira o número.", "Check the number.", "Revisa el número."],
  errProvince: ["Confira o bairro.", "Check the neighborhood.", "Revisa el barrio."],
  errIncome: ["Informe a renda ou faturamento mensal.", "Enter your monthly income or revenue.", "Indica tus ingresos o facturación mensual."],
  errGeneric: [
    "Não foi possível abrir a conta. Confira os dados e tente de novo.",
    "Could not open the account. Check your details and try again.",
    "No se pudo abrir la cuenta. Revisa los datos e inténtalo de nuevo.",
  ],
  errNetwork: ["Sem conexão. Tente de novo.", "No connection. Try again.", "Sin conexión. Inténtalo de nuevo."],
  openTitle: ["Abrir minha conta de recebimento", "Open my payout account", "Abrir mi cuenta de cobro"],
  openIntro: [
    "Conta de recebimento segura, em seu nome, numa instituição de pagamento parceira. A Freelandoo não fica com o seu dinheiro: ele vai direto para essa conta. Depois do cadastro, você envia um documento com foto e uma selfie.",
    "A secure payout account in your name, at a partner payment institution. Freelandoo does not hold your money: it goes straight to that account. After signing up, you send a photo ID and a selfie.",
    "Una cuenta de cobro segura, a tu nombre, en una institución de pago asociada. Freelandoo no se queda con tu dinero: va directo a esa cuenta. Después del registro, envías un documento con foto y una selfie.",
  ],
  goToAccount: ["Ir para minha conta", "Go to my account", "Ir a mi cuenta"],
  docTypeLabel: ["Receber como", "Receive as", "Cobrar como"],
  asPerson: ["Pessoa física (CPF {cpf})", "Individual (CPF {cpf})", "Persona física (CPF {cpf})"],
  asCompany: ["Empresa (CNPJ)", "Company (CNPJ)", "Empresa (CNPJ)"],
  cnpj: ["CNPJ", "CNPJ", "CNPJ"],
  companyType: ["Tipo de empresa", "Company type", "Tipo de empresa"],
  company_MEI: ["MEI", "MEI (micro-entrepreneur)", "MEI (microemprendedor)"],
  company_LIMITED: ["Limitada (LTDA)", "Limited company (LTDA)", "Limitada (LTDA)"],
  company_INDIVIDUAL: ["Individual", "Sole proprietorship", "Individual"],
  company_ASSOCIATION: ["Associação", "Association", "Asociación"],
  companyName: ["Razão social", "Legal name", "Razón social"],
  fullName: ["Nome completo", "Full name", "Nombre completo"],
  email: ["E-mail", "Email", "Correo electrónico"],
  phone: ["Celular com DDD", "Mobile with area code", "Celular con código de área"],
  cep: ["CEP", "Postal code (CEP)", "Código postal (CEP)"],
  province: ["Bairro", "Neighborhood", "Barrio"],
  address: ["Endereço (rua)", "Address (street)", "Dirección (calle)"],
  number: ["Número", "Number", "Número"],
  complement: ["Complemento (opcional)", "Address line 2 (optional)", "Complemento (opcional)"],
  revenue: ["Faturamento mensal aproximado (R$)", "Approximate monthly revenue (R$)", "Facturación mensual aproximada (R$)"],
  income: ["Renda mensal aproximada (R$)", "Approximate monthly income (R$)", "Ingresos mensuales aproximados (R$)"],
  submit: ["Abrir conta de recebimento", "Open payout account", "Abrir cuenta de cobro"],
  dataUse: [
    "Usamos estes dados só para abrir a sua conta de recebimento.",
    "We use this information only to open your payout account.",
    "Usamos estos datos solo para abrir tu cuenta de cobro.",
  ],
  // A5 — contestação (vendedor responde em /recebimentos)
  disputesTitle: ["Contestações", "Disputes", "Reclamaciones"],
  disputesHelp: [
    "O comprador contestou estas vendas. O valor fica parado até a equipe decidir. Conte o seu lado uma vez, em até 48 horas.",
    "The buyer disputed these sales. The money stays on hold until our team decides. Tell your side once, within 48 hours.",
    "El comprador reclamó estas ventas. El dinero queda retenido hasta que el equipo decida. Cuenta tu versión una vez, en hasta 48 horas.",
  ],
  disputeOpenedOn: ["Contestada em {date}", "Disputed on {date}", "Reclamada el {date}"],
  buyerReason: ["Motivo do comprador", "Buyer's reason", "Motivo del comprador"],
  yourAnswer: ["Sua resposta", "Your answer", "Tu respuesta"],
  answerUntil: ["Sua resposta (até {date})", "Your answer (by {date})", "Tu respuesta (hasta el {date})"],
  answerPlaceholder: [
    "Ex.: enviei no dia 10, código de rastreio AB123...",
    "E.g.: I shipped it on the 10th, tracking code AB123...",
    "Ej.: lo envié el día 10, código de seguimiento AB123...",
  ],
  sendAnswer: ["Enviar resposta", "Send answer", "Enviar respuesta"],
  respondError: ["Não foi possível enviar a resposta.", "Could not send your answer.", "No se pudo enviar la respuesta."],
  awaitingTeam: ["Aguardando a decisão da equipe.", "Awaiting our team's decision.", "Esperando la decisión del equipo."],
}

// A5 — avisos do sino da garantia de 8 dias
const NOTIFICATIONS = {
  escrowDisputeOpened: [
    "Um comprador contestou uma venda sua — responda em até 48 h",
    "A buyer disputed one of your sales — reply within 48 h",
    "Un comprador reclamó una de tus ventas — responde en hasta 48 h",
  ],
  escrowDisputeAnswered: [
    "O vendedor respondeu à sua contestação — a decisão sai em breve",
    "The seller replied to your dispute — a decision is coming soon",
    "El vendedor respondió a tu reclamación — la decisión saldrá pronto",
  ],
  escrowDisputeRefunded: [
    "Contestação decidida: o valor foi devolvido ao comprador",
    "Dispute decided: the money was refunded to the buyer",
    "Reclamación decidida: el valor fue devuelto al comprador",
  ],
  escrowDisputeReleased: [
    "Contestação decidida: o valor foi liberado ao vendedor",
    "Dispute decided: the money was released to the seller",
    "Reclamación decidida: el valor fue liberado al vendedor",
  ],
  communityMembershipDue: [
    "Sua mensalidade da comunidade vence em breve — pague o Pix para continuar",
    "Your community monthly fee is due soon — pay the Pix to stay",
    "Tu mensualidad de la comunidad vence pronto — paga el Pix para continuar",
  ],
}

// A8 (11/12): venda de personagens do Meu Mundo — vitrine do comprador, Pix, compras e vendas (namespace MeuMundo)
const MEU_MUNDO_VENDA = {
  cshopAnon: ["um jogador", "a player", "un jugador"],
  cshopBackToShop: ["Voltar à vitrine", "Back to the shop", "Volver a la vitrina"],
  cshopBuy: ["Comprar por {p}", "Buy for {p}", "Comprar por {p}"],
  cshopCancel: ["Cancelar", "Cancel", "Cancelar"],
  cshopCert: ["Ver certidão", "View certificate", "Ver certificado"],
  cshopDispute: ["Contestar", "Dispute", "Reclamar"],
  cshopDisputeDone: ["Contestação aberta: o dinheiro fica parado até a equipe decidir", "Dispute opened: the money stays on hold until the team decides", "Reclamo abierto: el dinero queda retenido hasta que el equipo decida"],
  cshopDisputeFail: ["Não foi possível abrir a contestação", "Could not open the dispute", "No se pudo abrir el reclamo"],
  cshopDisputePh: ["Conte o que aconteceu", "Tell us what happened", "Cuéntanos qué pasó"],
  cshopDisputeSend: ["Enviar contestação", "Send dispute", "Enviar reclamo"],
  cshopEmpty: ["Nenhum personagem à venda agora.", "No characters for sale right now.", "No hay personajes a la venta ahora."],
  cshopErrBuyerAccount: ["Para comprar, ative a sua conta de recebimentos (maior de 18 anos, com documentos aprovados).", "To buy, activate your payout account (18+, with approved documents).", "Para comprar, activa tu cuenta de cobro (mayor de 18 años, con documentos aprobados)."],
  cshopErrBuyerDaily: ["Você chegou ao limite de compras de hoje. Tente amanhã.", "You reached today's purchase limit. Try tomorrow.", "Llegaste al límite de compras de hoy. Inténtalo mañana."],
  cshopErrCharge: ["Não foi possível gerar o Pix. Tente de novo.", "Could not create the Pix. Try again.", "No se pudo generar el Pix. Inténtalo de nuevo."],
  cshopErrFull: ["A sua cápsula está cheia.", "Your capsule is full.", "Tu cápsula está llena."],
  cshopErrGone: ["Esse personagem já foi vendido ou o anúncio saiu.", "This character was already sold or the listing was removed.", "Este personaje ya fue vendido o el anuncio salió."],
  cshopErrOwn: ["Você não pode comprar o seu próprio personagem.", "You cannot buy your own character.", "No puedes comprar tu propio personaje."],
  cshopErrPrice: ["O preço deste anúncio está fora da faixa aceita para pagamento.", "This listing's price is outside the range accepted for payment.", "El precio de este anuncio está fuera del rango aceptado para el pago."],
  cshopErrRail: ["O pagamento por Pix não está disponível agora.", "Pix payment is not available right now.", "El pago por Pix no está disponible ahora."],
  cshopErrReserved: ["Outra pessoa está pagando este personagem agora. Tente de novo em alguns minutos.", "Someone else is paying for this character right now. Try again in a few minutes.", "Otra persona está pagando este personaje ahora. Inténtalo de nuevo en unos minutos."],
  cshopErrReview: ["Este anúncio está em revisão pela equipe. Tente de novo mais tarde.", "This listing is under review by the team. Try again later.", "Este anuncio está en revisión por el equipo. Inténtalo más tarde."],
  cshopErrSameOwner: ["Comprador e vendedor não podem ser a mesma pessoa.", "Buyer and seller cannot be the same person.", "Comprador y vendedor no pueden ser la misma persona."],
  cshopErrSellerAccount: ["O vendedor ainda não pode receber por este anúncio.", "The seller cannot receive payments for this listing yet.", "El vendedor todavía no puede cobrar por este anuncio."],
  cshopErrSellerDaily: ["Este vendedor chegou ao limite de vendas de hoje. Tente amanhã.", "This seller reached today's sales limit. Try tomorrow.", "Este vendedor llegó al límite de ventas de hoy. Inténtalo mañana."],
  cshopError: ["Não foi possível carregar.", "Could not load.", "No se pudo cargar."],
  cshopFee: ["comissão {f}", "fee {f}", "comisión {f}"],
  cshopFrom: ["de {nick}", "from {nick}", "de {nick}"],
  cshopHidePix: ["Esconder o Pix", "Hide the Pix", "Ocultar el Pix"],
  cshopHoldDisputed: ["Contestada: a equipe vai decidir", "Disputed: the team will decide", "Reclamado: el equipo decidirá"],
  cshopHoldHeld: ["Em garantia até {d}", "In escrow until {d}", "En garantía hasta {d}"],
  cshopHoldRefunded: ["Devolvido a quem comprou", "Returned to the buyer", "Devuelto a quien compró"],
  cshopHoldReleased: ["Garantia encerrada", "Escrow ended", "Garantía terminada"],
  cshopHowItWorks: ["O personagem fica reservado por 30 minutos enquanto você paga. O dinheiro fica em garantia por 8 dias antes de ir para quem vendeu.", "The character stays reserved for 30 minutes while you pay. The money is held in escrow for 8 days before going to the seller.", "El personaje queda reservado 30 minutos mientras pagas. El dinero queda en garantía 8 días antes de ir a quien vendió."],
  cshopIntro: ["Personagens que outros jogadores congelaram para vender. Pague por Pix; o dinheiro fica em garantia por 8 dias.", "Characters other players froze to sell. Pay by Pix; the money is held in escrow for 8 days.", "Personajes que otros jugadores congelaron para vender. Paga por Pix; el dinero queda en garantía 8 días."],
  cshopLoading: ["Carregando…", "Loading…", "Cargando…"],
  cshopMine: ["Reservado para você: falta pagar", "Reserved for you: payment pending", "Reservado para ti: falta pagar"],
  cshopNeedAccount: ["Para comprar, ative a sua conta de recebimentos (maior de 18 anos, com documentos aprovados).", "To buy, activate your payout account (18+, with approved documents).", "Para comprar, activa tu cuenta de cobro (mayor de 18 años, con documentos aprobados)."],
  cshopNeedAccountGo: ["Ativar", "Activate", "Activar"],
  cshopNet: ["você recebe {n}", "you get {n}", "recibes {n}"],
  cshopNotPayable: ["Este anúncio está fora da faixa de preço aceita para pagamento agora.", "This listing is outside the price range accepted for payment right now.", "Este anuncio está fuera del rango de precio aceptado para el pago ahora."],
  cshopOrdersEmpty: ["Nenhuma compra ou venda ainda.", "No purchases or sales yet.", "Todavía no hay compras ni ventas."],
  cshopOrdersIntro: ["Só você vê esta lista. O valor de cada venda fica em garantia por 8 dias antes de ser liberado.", "Only you see this list. Each sale's amount is held in escrow for 8 days before it is released.", "Solo tú ves esta lista. El valor de cada venta queda en garantía 8 días antes de liberarse."],
  cshopOrdersTitle: ["Compras e vendas", "Purchases and sales", "Compras y ventas"],
  cshopPaid: ["É seu! Está no seu freezer.", "It's yours! It's in your freezer.", "¡Es tuyo! Está en tu congelador."],
  cshopPaidToast: ["Pagamento confirmado: o personagem já está no seu freezer", "Payment confirmed: the character is already in your freezer", "Pago confirmado: el personaje ya está en tu congelador"],
  cshopPayoutsHint: ["O dinheiro das suas vendas aparece em", "Money from your sales shows up in", "El dinero de tus ventas aparece en"],
  cshopPayoutsLink: ["Recebimentos", "Payouts", "Cobros"],
  cshopPixCode: ["Pix copia e cola", "Pix copy and paste", "Pix copia y pega"],
  cshopPixCopied: ["Código Pix copiado", "Pix code copied", "Código Pix copiado"],
  cshopPixCopy: ["Copiar", "Copy", "Copiar"],
  cshopPixCopyFail: ["Não deu para copiar; selecione o código e copie", "Could not copy; select the code and copy it", "No se pudo copiar; selecciona el código y cópialo"],
  cshopPixLate: ["O prazo venceu. Se você já pagou, o valor volta sozinho.", "The deadline passed. If you already paid, the money comes back on its own.", "El plazo venció. Si ya pagaste, el dinero vuelve solo."],
  cshopPixLeft: ["Pague em até {m} min. O personagem fica reservado para você.", "Pay within {m} min. The character stays reserved for you.", "Paga en hasta {m} min. El personaje queda reservado para ti."],
  cshopPixQrAlt: ["QR do Pix", "Pix QR code", "QR del Pix"],
  cshopPixTitle: ["Pague {p} por Pix", "Pay {p} by Pix", "Paga {p} por Pix"],
  cshopReserved: ["Outra pessoa está pagando este personagem agora. Tente de novo em alguns minutos.", "Someone else is paying for this character right now. Try again in a few minutes.", "Otra persona está pagando este personaje ahora. Inténtalo de nuevo en unos minutos."],
  cshopReservedShort: ["Alguém está pagando agora", "Someone is paying right now", "Alguien está pagando ahora"],
  cshopRoleBuy: ["Compra", "Purchase", "Compra"],
  cshopRoleSell: ["Venda", "Sale", "Venta"],
  cshopShowPix: ["Ver o Pix", "Show the Pix", "Ver el Pix"],
  cshopSoldBy: ["Vendido por {nick}", "Sold by {nick}", "Vendido por {nick}"],
  cshopStCanceled: ["Cancelado", "Canceled", "Cancelado"],
  cshopStChargeback: ["Estornado depois da garantia: a equipe vai decidir", "Refunded after the escrow: the team will decide", "Reembolsado después de la garantía: el equipo decidirá"],
  cshopStChargebackKept: ["Decidido: o personagem ficou com quem comprou", "Decided: the character stayed with the buyer", "Decidido: el personaje quedó con quien compró"],
  cshopStChargebackReturned: ["Decidido: o personagem voltou a quem vendeu", "Decided: the character went back to the seller", "Decidido: el personaje volvió a quien vendió"],
  cshopStExpired: ["Prazo do Pix vencido", "Pix deadline expired", "Plazo del Pix vencido"],
  cshopStPaid: ["Pago: o personagem é seu", "Paid: the character is yours", "Pagado: el personaje es tuyo"],
  cshopStPending: ["Aguardando o Pix", "Waiting for the Pix", "Esperando el Pix"],
  cshopStRefunded: ["Estornado: o personagem voltou a quem vendeu", "Refunded: the character went back to the seller", "Reembolsado: el personaje volvió a quien vendió"],
  cshopStRefundedLate: ["Pago fora do prazo: devolvido", "Paid after the deadline: refunded", "Pagado fuera de plazo: devuelto"],
  cshopStSold: ["Vendido", "Sold", "Vendido"],
  cshopTabMine: ["Vender os meus", "Sell mine", "Vender los míos"],
  cshopTabOrders: ["Compras e vendas", "Purchases and sales", "Compras y ventas"],
  cshopTabShop: ["Comprar", "Buy", "Comprar"],
  cshopTabs: ["Personagens à venda", "Characters for sale", "Personajes a la venta"],
  cshopTitle: ["Personagens à venda", "Characters for sale", "Personajes a la venta"],
  cshopTo: ["para {nick}", "to {nick}", "para {nick}"],
  cshopUnknown: ["Personagem", "Character", "Personaje"],
  cshopWaiting: ["Esperando o pagamento…", "Waiting for payment…", "Esperando el pago…"],
  cshopWarrantyNote: ["Durante 8 dias ele fica em garantia: não pode ser descongelado, misturado nem revendido. Se algo der errado, conteste em Compras e vendas.", "For 8 days it stays in escrow: it cannot be unfrozen, fused or resold. If something goes wrong, dispute it in Purchases and sales.", "Durante 8 días queda en garantía: no puede descongelarse, fusionarse ni revenderse. Si algo sale mal, reclama en Compras y ventas."],
}

// A8: o botão da plataforma games agora abre comprar + vender + histórico (antes era só "Meus personagens à venda")
const GAMES = {
  feedScopeCharSale: ["Personagens à venda", "Characters for sale", "Personajes a la venta"],
}

// A9 — Loja no trilho de custódia: "Comprar" fora quando o vendedor não pode receber; CPF do Pix quando falta.
const PRODUCT = {
  checkoutOffTitle: ["Compra pela plataforma indisponível", "Buying through the platform is unavailable", "Compra por la plataforma no disponible"],
  checkoutOffSellerDesc: [
    "O vendedor ainda não configurou os recebimentos. Fale com ele para combinar a compra.",
    "The seller has not set up payouts yet. Talk to them to arrange the purchase.",
    "El vendedor todavía no configuró sus cobros. Habla con él para acordar la compra.",
  ],
  checkoutOffRangeDesc: [
    "Este valor não é pago pela plataforma. Fale com o vendedor para combinar a compra.",
    "This amount is not paid through the platform. Talk to the seller to arrange the purchase.",
    "Este valor no se paga por la plataforma. Habla con el vendedor para acordar la compra.",
  ],
  checkoutOffSellerLink: ["É o vendedor? Configure seus recebimentos", "Are you the seller? Set up your payouts", "¿Eres el vendedor? Configura tus cobros"],
  buyerCpfPlaceholder: ["CPF de quem vai pagar o Pix", "Tax ID (CPF) of who will pay the Pix", "CPF de quien pagará el Pix"],
}

// A10 — sinal do agendamento no trilho de custódia: CPF de quem paga o Pix, quando falta.
const SITE_BOOKING = {
  payerCpfLabel: ["CPF de quem vai pagar o Pix", "Tax ID (CPF) of who will pay the Pix", "CPF de quien pagará el Pix"],
}
const PROFILE = {
  payerCpfPlaceholder: ["CPF de quem vai pagar o Pix", "Tax ID (CPF) of who will pay the Pix", "CPF de quien pagará el Pix"],
  bookModalTitle: ["Agendar horário", "Book a time", "Reservar horario"],
  bookModalServiceMissing: ["Serviço não encontrado.", "Service not found.", "Servicio no encontrado."],
  bookModalNoServices: ["Nenhum serviço disponível.", "No services available.", "Ningún servicio disponible."],
  bookModalWhatsapp: ["WhatsApp com DDD", "WhatsApp with area code", "WhatsApp con código de área"],
}

// A11 — Vitrine do condomínio/bairro no trilho de custódia (namespace "Community").
const COMMUNITY = {
  listCombine: [
    "A combinar com o vizinho, pelo contato do anúncio",
    "Arrange it with your neighbor, using the listing's contact",
    "A convenir con el vecino, por el contacto del anuncio",
  ],
  buyNeedDoc: ["Informe o CPF de quem vai pagar o Pix.", "Enter the CPF of whoever is paying the Pix.", "Informa el CPF de quien va a pagar el Pix."],
  buyDocLabel: ["CPF de quem paga", "Payer's CPF", "CPF de quien paga"],
  buyDeliverySeparateHint: [
    "A gente abre um chamado aqui na comunidade. A corrida é paga à parte, quando um vizinho aceitar.",
    "We open a request here in the community. The delivery is paid separately, when a neighbor accepts it.",
    "Abrimos un pedido aquí en la comunidad. El envío se paga aparte, cuando un vecino lo acepte.",
  ],
  buyEscrowNote: [
    "O pagamento fica 8 dias em garantia antes de chegar ao vizinho. Se algo der errado, dá para contestar nesse prazo.",
    "The payment is held in escrow for 8 days before it reaches your neighbor. If something goes wrong, you can dispute it within that time.",
    "El pago queda 8 días en garantía antes de llegar al vecino. Si algo sale mal, puedes reclamar en ese plazo.",
  ],
  // A13 — Comunidade paga no trilho de custódia (assinatura Pix na conta do líder).
  subscribeUnavailableSeller: [
    "O líder ainda não configurou os recebimentos. Fale com ele para entrar.",
    "The leader has not set up payouts yet. Talk to them to join.",
    "El líder todavía no configuró los cobros. Habla con él para entrar.",
  ],
  subscribeUnavailableMin: [
    "A mensalidade desta comunidade ainda não pode ser paga por aqui. Fale com o líder.",
    "This community's monthly fee cannot be paid here yet. Talk to the leader.",
    "La mensualidad de esta comunidad todavía no se puede pagar aquí. Habla con el líder.",
  ],
  subscribeEscrowNote: [
    "Pagamento por Pix, todo mês. Cada mensalidade fica 8 dias em garantia antes de chegar ao líder. Dá para cancelar quando quiser e continuar até o fim do mês pago.",
    "Paid by Pix, every month. Each monthly fee is held in escrow for 8 days before it reaches the leader. You can cancel anytime and stay until the end of the paid month.",
    "Pago por Pix, cada mes. Cada mensualidad queda 8 días en garantía antes de llegar al líder. Puedes cancelar cuando quieras y seguir hasta el fin del mes pagado.",
  ],
  subscribeGeneratePix: ["Gerar o Pix", "Generate the Pix", "Generar el Pix"],
  monthlyPaidUntil: ["Mensalidade paga até {date}", "Monthly fee paid until {date}", "Mensualidad pagada hasta {date}"],
  monthlyOverdue: ["Mensalidade vencida · pague para continuar", "Monthly fee overdue · pay to stay", "Mensualidad vencida · paga para continuar"],
  monthlyValidUntil: ["Mensalidade cancelada · vale até {date}", "Monthly fee canceled · valid until {date}", "Mensualidad cancelada · válida hasta {date}"],
  payMonthly: ["Pagar mensalidade", "Pay monthly fee", "Pagar mensualidad"],
  cancelMonthly: ["Cancelar mensalidade", "Cancel monthly fee", "Cancelar mensualidad"],
  cancelMonthlyConfirm: [
    "Cancelar a mensalidade? Você para de pagar agora e continua membro até o fim do mês já pago.",
    "Cancel the monthly fee? You stop paying now and stay a member until the end of the month already paid.",
    "¿Cancelar la mensualidad? Dejas de pagar ahora y sigues siendo miembro hasta el fin del mes ya pagado.",
  ],
  cancelMonthlyDone: [
    "Mensalidade cancelada. Você continua membro até {date}.",
    "Monthly fee canceled. You stay a member until {date}.",
    "Mensualidad cancelada. Sigues siendo miembro hasta {date}.",
  ],
  cancelMonthlyDoneNow: ["Mensalidade cancelada.", "Monthly fee canceled.", "Mensualidad cancelada."],
  cancelMonthlyError: ["Não foi possível cancelar a mensalidade.", "Could not cancel the monthly fee.", "No se pudo cancelar la mensualidad."],
  billError: ["Não foi possível abrir a mensalidade.", "Could not open the monthly fee.", "No se pudo abrir la mensualidad."],
  billNone: [
    "Nenhuma mensalidade em aberto agora. O Pix do próximo mês aparece aqui perto do vencimento.",
    "No monthly fee due right now. Next month's Pix shows up here close to the due date.",
    "Ninguna mensualidad pendiente ahora. El Pix del próximo mes aparece aquí cerca del vencimiento.",
  ],
}

// A12 — Cursos e mensalidade da Academia no trilho de custódia (namespaces "Course" e "Academies").
const COURSE = {
  buyNeedDoc: ["Informe o CPF de quem vai pagar o Pix.", "Enter the CPF of whoever is paying the Pix.", "Informa el CPF de quien va a pagar el Pix."],
  buyDocLabel: ["CPF de quem paga", "Payer's CPF", "CPF de quien paga"],
  buyEscrowNote: [
    "O pagamento fica 8 dias em garantia antes de chegar a quem vende. Se algo der errado, dá para contestar nesse prazo.",
    "The payment is held in escrow for 8 days before it reaches the seller. If something goes wrong, you can dispute it within that time.",
    "El pago queda 8 días en garantía antes de llegar a quien vende. Si algo sale mal, puedes reclamar en ese plazo.",
  ],
  buyUnavailableMin: [
    "Este curso ainda não pode ser pago por aqui. Fale com quem vende.",
    "This course can't be paid for here yet. Talk to the seller.",
    "Este curso todavía no se puede pagar aquí. Habla con quien lo vende.",
  ],
  buyUnavailableClan: [
    "Este curso ainda não recebe pagamento pela plataforma. Fale com quem vende.",
    "This course doesn't take payments through the platform yet. Talk to the seller.",
    "Este curso todavía no recibe pagos por la plataforma. Habla con quien lo vende.",
  ],
  buyUnavailableSeller: [
    "Quem vende este curso ainda não configurou os recebimentos. Fale com essa pessoa.",
    "The seller of this course hasn't set up payouts yet. Talk to them.",
    "Quien vende este curso todavía no configuró los cobros. Habla con esa persona.",
  ],
}

const ACADEMIES = {
  payoutsEscrowExplain: [
    "Os pagamentos novos caem direto na sua conta de recebimentos: a Freelandoo fica só com {fee} por mensalidade, e o valor fica 8 dias em garantia antes de liberar.",
    "New payments go straight to your payout account: Freelandoo keeps only {fee} per monthly fee, and the amount is held in escrow for 8 days before it's released.",
    "Los pagos nuevos caen directo en tu cuenta de cobros: Freelandoo se queda solo con {fee} por mensualidad, y el valor queda 8 días en garantía antes de liberarse.",
  ],
  payoutsEscrowMissing: [
    "Configure sua conta de recebimentos para os alunos poderem pagar.",
    "Set up your payout account so students can pay.",
    "Configura tu cuenta de cobros para que los alumnos puedan pagar.",
  ],
  payoutsEscrowLink: ["Abrir recebimentos", "Open payouts", "Abrir cobros"],
}

// A14a — Baú de doação do feed no trilho de custódia (namespace "FeedFx").
const FEED_FX = {
  bauPaidTextEscrow: [
    "Assim que o Pix confirmar, ele cai no feed de quem foi sorteado.",
    "As soon as the Pix payment clears, it drops into the feed of the person who was drawn.",
    "En cuanto se confirme el Pix, cae en el feed de la persona sorteada.",
  ],
  bauFeeProcessorEscrow: ["a do Pix, na conta de quem recebe", "the Pix fee, paid from the receiver's account", "la del Pix, en la cuenta de quien recibe"],
  bauWhereHintEscrow: [
    "Uma pessoa da região é sorteada agora, entre quem já pode receber pela plataforma (sem ninguém ali, vale o estado; depois, o Brasil). O baú cai no feed dela assim que o Pix confirmar.",
    "Someone in the region is drawn right now, among people who can already receive through the platform (if there is no one there, the whole state counts; then all of Brazil). The chest drops into their feed as soon as the Pix payment clears.",
    "Se sortea ahora a una persona de la región, entre quienes ya pueden recibir por la plataforma (si no hay nadie allí, vale el estado; después, todo Brasil). El cofre cae en su feed en cuanto se confirme el Pix.",
  ],
  bauReleasedEscrow: [
    "Já está na sua conta de recebimento, em garantia até {d} (a tarifa do Pix sai dela)",
    "It is already in your payout account, held in escrow until {d} (the Pix fee comes out of it)",
    "Ya está en tu cuenta de cobro, en garantía hasta el {d} (la tarifa del Pix sale de ella)",
  ],
  bauPayerCpf: ["CPF de quem paga o Pix", "CPF of the person paying the Pix", "CPF de quien paga el Pix"],
}

// A14b — Vaquinha e Bolsa patrocínio no trilho de custódia (Pix na conta de quem criou a campanha).
const VAQUINHA = {
  needDoc: ["Informe o CPF de quem vai pagar o Pix.", "Enter the CPF of whoever is paying the Pix.", "Ingresa el CPF de quien va a pagar el Pix."],
  payerDoc: ["CPF de quem paga o Pix", "CPF of the Pix payer", "CPF de quien paga el Pix"],
  donateUnavailable: [
    "Quem criou esta vaquinha ainda não configurou os recebimentos pela plataforma.",
    "The creator of this fundraiser has not set up payouts on the platform yet.",
    "Quien creó esta colecta todavía no configuró los cobros en la plataforma.",
  ],
  bolsaUnavailable: [
    "Quem criou esta bolsa ainda não configurou os recebimentos pela plataforma.",
    "The creator of this sponsorship has not set up payouts on the platform yet.",
    "Quien creó esta beca todavía no configuró los cobros en la plataforma.",
  ],
  sponsorPixChip: ["Pix", "Pix", "Pix"],
  sponsorPixNote: [
    "Pagamento por Pix todo mês, direto para quem criou a bolsa. O Pix do mês aparece nesta página para você pagar. Cancele quando quiser.",
    "Pix payment every month, straight to the sponsorship creator. The month's Pix shows up on this page for you to pay. Cancel anytime.",
    "Pago por Pix cada mes, directo a quien creó la beca. El Pix del mes aparece en esta página para que lo pagues. Cancela cuando quieras.",
  ],
  sponsorPayPix: ["Gerar o Pix do mês", "Generate this month's Pix", "Generar el Pix del mes"],
  sponsorAwaitingPix: ["Aguardando o primeiro Pix", "Waiting for the first Pix", "Esperando el primer Pix"],
  sponsorPayBill: ["Pagar o Pix do mês", "Pay this month's Pix", "Pagar el Pix del mes"],
  dueOn: ["vence", "due", "vence"],
  sponsorNoBill: [
    "Nada a pagar agora. O Pix do próximo mês aparece aqui perto do vencimento.",
    "Nothing to pay right now. Next month's Pix shows up here close to the due date.",
    "Nada que pagar ahora. El Pix del próximo mes aparece aquí cerca del vencimiento.",
  ],
}

const GROUPS = {
  Vaquinha: VAQUINHA,
  Course: COURSE,
  Academies: ACADEMIES,
  Community: COMMUNITY,
  FeedFx: FEED_FX,
  Recebimentos: RECEBIMENTOS,
  Notifications: NOTIFICATIONS,
  MeuMundo: MEU_MUNDO_VENDA,
  Games: GAMES,
  Product: PRODUCT,
  SiteBooking: SITE_BOOKING,
  Profile: PROFILE,
}
// Chaves cujo valor mudou depois de publicadas (sobrescreve).
const OVERRIDE = { Games: ["feedScopeCharSale"] }

function load(file) {
  return JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"))
}
function save(file, obj) {
  fs.writeFileSync(path.join(dir, file), JSON.stringify(obj, null, 2) + "\n", "utf8")
}

for (const [file, idx] of [["pt-BR.json", 0], ["en.json", 1], ["es.json", 2]]) {
  const d = load(file)
  let added = 0
  for (const [ns, group] of Object.entries(GROUPS)) {
    if (!d[ns]) d[ns] = {}
    for (const [k, vals] of Object.entries(group)) {
      const force = OVERRIDE[ns] && OVERRIDE[ns].includes(k)
      if (force || !(k in d[ns])) {
        if (d[ns][k] !== vals[idx]) added++
        d[ns][k] = vals[idx]
      }
    }
  }
  save(file, d)
  console.log(`${file}: +${added} chaves`)
}
