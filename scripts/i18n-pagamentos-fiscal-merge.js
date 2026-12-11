// Pagamentos — Projeto B (motor fiscal, livro e Mercado Pago). Telas de usuário
// das fatias B5 em diante: carteira de anúncios em R$ (/impulsionar/carteira)
// e o que ela muda no Freelandoo Ads. Namespaces "AdsWallet" e "Ads" em
// messages/{pt-BR,en,es}.json. Idempotente: só ADICIONA chaves ausentes; mudar
// um valor existente = pôr a chave em OVERRIDE.
//
// Rodar: node scripts/i18n-pagamentos-fiscal-merge.js
const fs = require("fs")
const path = require("path")

const dir = path.join(__dirname, "..", "messages")

const ADS_WALLET = {
  heroScript: ["saldo para anunciar", "balance to advertise", "saldo para anunciar"],
  title: ["Carteira", "Wallet", "Billetera"],
  lead: [
    "Recarregue por Pix e as campanhas da carteira gastam só o que entregam. Pause quando quiser e peça de volta o que não foi gasto.",
    "Top up with Pix and wallet campaigns only spend what they deliver. Pause whenever you want and ask for back what was not spent.",
    "Recarga con Pix y las campañas de la billetera gastan solo lo que entregan. Pausa cuando quieras y pide de vuelta lo que no se gastó.",
  ],
  bannerPaid: [
    "Pix gerado. O saldo entra assim que o pagamento for confirmado.",
    "Pix created. The balance comes in as soon as the payment is confirmed.",
    "Pix generado. El saldo entra en cuanto se confirme el pago.",
  ],
  bannerCanceled: ["Recarga cancelada. Nada foi cobrado.", "Top-up canceled. Nothing was charged.", "Recarga cancelada. No se cobró nada."],
  close: ["Fechar", "Close", "Cerrar"],
  needLogin: [
    "Entre na sua conta para ver a carteira de anúncios.",
    "Sign in to see your ad wallet.",
    "Inicia sesión para ver tu billetera de anuncios.",
  ],
  loadError: ["Não foi possível carregar a carteira.", "Could not load the wallet.", "No se pudo cargar la billetera."],
  balance: ["Saldo", "Balance", "Saldo"],
  spent: ["Já gasto em anúncios", "Spent on ads", "Gastado en anuncios"],
  refundable: ["Pode voltar para você", "Can be refunded to you", "Puede volver a ti"],
  refundBtn: ["Pedir reembolso", "Request refund", "Pedir reembolso"],
  refundConfirm: [
    "Devolver {valor} para a conta que pagou o Pix? Campanhas no ar param se o saldo zerar.",
    "Refund {valor} to the account that paid the Pix? Live campaigns stop if the balance reaches zero.",
    "¿Devolver {valor} a la cuenta que pagó el Pix? Las campañas activas se detienen si el saldo llega a cero.",
  ],
  refundDone: [
    "Devolução pedida: {valor}. Cai na conta do Pix em até alguns dias.",
    "Refund requested: {valor}. It reaches the Pix account within a few days.",
    "Devolución pedida: {valor}. Llega a la cuenta del Pix en unos días.",
  ],
  refundFailed: [
    "Parte não foi devolvida agora ({valor}) e voltou para o saldo.",
    "Part could not be refunded now ({valor}) and went back to the balance.",
    "Una parte no se pudo devolver ahora ({valor}) y volvió al saldo.",
  ],
  refundWindow: [
    "Só volta o que entrou por Pix nos últimos 170 dias; o resto fica para anunciar.",
    "Only what came in by Pix in the last 170 days can be refunded; the rest stays for ads.",
    "Solo vuelve lo que entró por Pix en los últimos 170 días; el resto queda para anunciar.",
  ],
  topupTitle: ["Recarregar por Pix", "Top up with Pix", "Recargar con Pix"],
  amountLabel: ["Valor (R$)", "Amount (R$)", "Monto (R$)"],
  topupBtn: ["Gerar Pix", "Create Pix", "Generar Pix"],
  topupMin: ["Mínimo de {valor}.", "Minimum {valor}.", "Mínimo de {valor}."],
  pendingTopups: [
    "Esperando pagamento: {n} recarga(s).",
    "Awaiting payment: {n} top-up(s).",
    "Esperando pago: {n} recarga(s).",
  ],
  campaigns: ["Campanhas da carteira", "Wallet campaigns", "Campañas de la billetera"],
  newCampaign: ["Nova campanha", "New campaign", "Nueva campaña"],
  emptyTitle: ["Nenhuma campanha na carteira", "No wallet campaigns", "Ninguna campaña en la billetera"],
  emptyText: [
    "Ao criar uma campanha, escolha usar o saldo da carteira no último passo.",
    "When creating a campaign, choose to use the wallet balance in the last step.",
    "Al crear una campaña, elige usar el saldo de la billetera en el último paso.",
  ],
  stDraft: ["Rascunho", "Draft", "Borrador"],
  stActive: ["No ar", "Live", "Activa"],
  stPaused: ["Pausada", "Paused", "Pausada"],
  stCompleted: ["Concluída", "Completed", "Finalizada"],
  stCanceled: ["Cancelada", "Canceled", "Cancelada"],
  untitledPost: ["Post sem título", "Untitled post", "Publicación sin título"],
  spentOf: ["Gastou {gasto} de {orcamento}", "Spent {gasto} of {orcamento}", "Gastó {gasto} de {orcamento}"],
  views: ["visualizações", "views", "visualizaciones"],
  pausedNoBalance: [
    "Pausada porque o saldo acabou. Recarregue para retomar.",
    "Paused because the balance ran out. Top up to resume.",
    "Pausada porque se acabó el saldo. Recarga para reanudar.",
  ],
  activate: ["Pôr no ar", "Go live", "Publicar"],
  pause: ["Pausar", "Pause", "Pausar"],
  resume: ["Retomar", "Resume", "Reanudar"],
  cancel: ["Cancelar", "Cancel", "Cancelar"],
  cancelConfirm: [
    "Cancelar a campanha? O saldo que ela não gastou continua na carteira.",
    "Cancel the campaign? The balance it did not spend stays in the wallet.",
    "¿Cancelar la campaña? El saldo que no gastó sigue en la billetera.",
  ],
  statement: ["Extrato", "Statement", "Extracto"],
  txTopup: ["Recarga Pix", "Pix top-up", "Recarga Pix"],
  txSpend: ["Gasto em anúncio", "Ad spend", "Gasto en anuncio"],
  txRefund: ["Devolução", "Refund", "Devolución"],
  txRefundRevert: ["Devolução desfeita", "Refund reverted", "Devolución revertida"],
  txProviderRefund: ["Estorno do pagamento", "Payment chargeback", "Reembolso del pago"],
  genericError: ["Não deu certo", "Something went wrong", "No funcionó"],
}

const ADS = {
  stDraft: ["Rascunho", "Draft", "Borrador"],
  walletLink: ["Carteira de anúncios", "Ad wallet", "Billetera de anuncios"],
  useWallet: ["Usar a carteira ({valor})", "Use the wallet ({valor})", "Usar la billetera ({valor})"],
}

// B8: painel do afiliado na Carteira (regra fiscal dos afiliados).
const WALLET = {
  affFiscalGoldTitle: ["Sua comissão é paga em Gold", "Your commission is paid in Gold", "Tu comisión se paga en Gold"],
  affFiscalPixTitle: [
    "Sua comissão é paga em R$ com nota fiscal",
    "Your commission is paid in R$ with an invoice",
    "Tu comisión se paga en R$ con factura",
  ],
  affFiscalGoldBody: [
    "Sem CNPJ (MEI ou empresa) nos dados de recebimento, a comissão entra como Gold na sua carteira (1 Gold = R$ 1) e não pode ser sacada. Para receber em R$, cadastre o CNPJ do seu MEI abaixo.",
    "Without a CNPJ (MEI or company) in your payout details, the commission goes into your wallet as Gold (1 Gold = R$ 1) and cannot be withdrawn. To be paid in R$, add your MEI's CNPJ below.",
    "Sin CNPJ (MEI o empresa) en los datos de cobro, la comisión entra como Gold en tu billetera (1 Gold = R$ 1) y no se puede retirar. Para cobrar en R$, registra el CNPJ de tu MEI abajo.",
  ],
  affFiscalPixBody: [
    "Com CNPJ cadastrado, o Pix sai depois que você emitir a NFS-e da comissão para a Freelandoo. A equipe passa o valor e os dados da nota.",
    "With a CNPJ on file, the Pix is sent after you issue the commission's NFS-e to Freelandoo. The team sends you the amount and the invoice details.",
    "Con CNPJ registrado, el Pix sale después de que emitas la NFS-e de la comisión a Freelandoo. El equipo te pasa el monto y los datos de la factura.",
  ],
}

// B9: aviso de habitualidade ao vendedor pessoa física (master §11).
const NOTIFICATIONS = {
  fiscalHabitualityAlert: [
    "Você vendeu bastante este mês como pessoa física. Se vender sempre, pode precisar abrir um MEI.",
    "You sold a lot this month as an individual. If you sell regularly, you may need to register as a small business (MEI).",
    "Vendiste mucho este mes como persona física. Si vendes siempre, puede que necesites abrir un MEI.",
  ],
}

// B10: conta de recebimento das corridas (Split 1:1). Nunca nomeia o gateway (D20).
const DELIVERY_ACCOUNT = {
  eyebrow: ["Delivery entre vizinhos", "Neighbor delivery", "Delivery entre vecinos"],
  title: ["CONTA DAS CORRIDAS.", "RIDE PAYOUT ACCOUNT.", "CUENTA DE LOS VIAJES."],
  subtitle: [
    "Conecte sua conta de recebimento uma vez. Cada corrida paga cai direto nela, no seu nome; a taxa da Freelandoo é separada na hora do pagamento.",
    "Connect your payout account once. Every paid ride goes straight into it, in your name; the Freelandoo fee is taken out at payment time.",
    "Conecta tu cuenta de cobro una vez. Cada viaje pagado cae directo en ella, a tu nombre; la comisión de Freelandoo se separa al momento del pago.",
  ],
  loading: ["Carregando...", "Loading...", "Cargando..."],
  loadError: ["Não foi possível carregar sua conta de recebimento.", "Could not load your payout account.", "No se pudo cargar tu cuenta de cobro."],
  unavailable: ["Conta de recebimento indisponível", "Payout account unavailable", "Cuenta de cobro no disponible"],
  connectedNow: ["Conta conectada. Agora você pode aceitar corridas pagas.", "Account connected. You can now accept paid rides.", "Cuenta conectada. Ya puedes aceptar viajes pagados."],
  errGeneric: ["Não deu para conectar. Tente de novo.", "Could not connect. Try again.", "No se pudo conectar. Inténtalo de nuevo."],
  errDenied: ["Você cancelou a autorização. Nada foi conectado.", "You canceled the authorization. Nothing was connected.", "Cancelaste la autorización. No se conectó nada."],
  errExpired: ["O pedido expirou. Tente conectar de novo.", "The request expired. Try connecting again.", "La solicitud venció. Intenta conectar de nuevo."],
  errTaken: ["Essa conta de recebimento já está ligada a outro usuário.", "This payout account is already linked to another user.", "Esta cuenta de cobro ya está vinculada a otro usuario."],
  errDocTaken: ["Esse CPF já tem uma conta de recebimento em outro usuário.", "This CPF already has a payout account under another user.", "Este CPF ya tiene una cuenta de cobro en otro usuario."],
  errNeedsDoc: ["Cadastre seu CPF no perfil antes de conectar.", "Add your CPF to your profile before connecting.", "Registra tu CPF en el perfil antes de conectar."],
  connectError: ["Não deu para começar a conexão. Tente de novo.", "Could not start the connection. Try again.", "No se pudo iniciar la conexión. Inténtalo de nuevo."],
  disconnectConfirm: [
    "Desconectar? Sem a conta conectada você não aceita corridas pagas.",
    "Disconnect? Without a connected account you can't accept paid rides.",
    "¿Desconectar? Sin la cuenta conectada no puedes aceptar viajes pagados.",
  ],
  comingSoon: ["A conexão da conta de recebimento ainda não está disponível. Em breve.", "Payout account connection isn't available yet. Coming soon.", "La conexión de la cuenta de cobro aún no está disponible. Pronto."],
  connected: ["Conta conectada", "Account connected", "Cuenta conectada"],
  connectedHint: [
    "As corridas pagas que você aceitar caem direto nessa conta. A tarifa do pagamento e a taxa da Freelandoo saem do valor da corrida; o quadro mostra o líquido antes de você aceitar.",
    "Paid rides you accept go straight into this account. The payment fee and the Freelandoo fee come out of the ride amount; the board shows your net before you accept.",
    "Los viajes pagados que aceptes caen directo en esta cuenta. La tarifa del pago y la comisión de Freelandoo salen del valor del viaje; el tablero muestra tu neto antes de aceptar.",
  ],
  disconnect: ["Desconectar", "Disconnect", "Desconectar"],
  reauth: ["Sua conexão venceu. Conecte de novo.", "Your connection expired. Connect again.", "Tu conexión venció. Conecta de nuevo."],
  notConnected: ["Nenhuma conta conectada", "No account connected", "Ninguna cuenta conectada"],
  connectHint: [
    "Você vai para a página da instituição de pagamento parceira, entra na sua conta e autoriza. Depois volta para cá.",
    "You'll go to the partner payment institution's page, sign in to your account and authorize. Then you come back here.",
    "Irás a la página de la institución de pago asociada, entras a tu cuenta y autorizas. Después vuelves aquí.",
  ],
  connect: ["Conectar conta de recebimento", "Connect payout account", "Conectar cuenta de cobro"],
}

const COMMUNITY_SPLIT = {
  delSplitTitle: ["Conecte sua conta de recebimento", "Connect your payout account", "Conecta tu cuenta de cobro"],
  delSplitReauthTitle: ["Conecte de novo sua conta de recebimento", "Reconnect your payout account", "Vuelve a conectar tu cuenta de cobro"],
  delSplitHint: [
    "Para aceitar corridas pagas, conecte uma vez a conta onde você quer receber. O valor da corrida cai direto nela, no seu nome; a taxa da Freelandoo é separada na hora.",
    "To accept paid rides, connect the account where you want to get paid, once. The ride amount goes straight into it, in your name; the Freelandoo fee is taken out right away.",
    "Para aceptar viajes pagados, conecta una vez la cuenta donde quieres cobrar. El valor del viaje cae directo en ella, a tu nombre; la comisión de Freelandoo se separa al momento.",
  ],
  delSplitConnect: ["Conectar conta", "Connect account", "Conectar cuenta"],
  delSplitSoon: ["A conexão ainda não está disponível. Em breve.", "Connection isn't available yet. Coming soon.", "La conexión aún no está disponible. Pronto."],
  delSplitConnectError: ["Não deu para começar a conexão. Tente de novo.", "Could not start the connection. Try again.", "No se pudo iniciar la conexión. Inténtalo de nuevo."],
}

const GROUPS = { AdsWallet: ADS_WALLET, Ads: ADS, Wallet: WALLET, Notifications: NOTIFICATIONS, DeliveryAccount: DELIVERY_ACCOUNT, Community: COMMUNITY_SPLIT }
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
