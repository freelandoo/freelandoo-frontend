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
}

const GROUPS = { Recebimentos: RECEBIMENTOS, Notifications: NOTIFICATIONS }
// Chaves cujo valor mudou depois de publicadas (sobrescreve).
const OVERRIDE = {}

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
