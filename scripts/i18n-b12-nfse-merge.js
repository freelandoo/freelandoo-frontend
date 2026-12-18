// Pagamentos — Projeto B, fatia B12: "Minhas notas fiscais" (/wallet/carteira/notas-fiscais),
// aviso de NFS-e nas notificações, atalho na Carteira e a janela de CPF do checkout.
// Namespaces "MyNfse", "CpfRequired", "Notifications" e "Wallet" em messages/{pt-BR,en,es}.json.
// Idempotente: só ADICIONA chaves ausentes; mudar um valor existente = pôr a chave em OVERRIDE.
//
// Rodar: node scripts/i18n-b12-nfse-merge.js
const fs = require("fs")
const path = require("path")

const dir = path.join(__dirname, "..", "messages")

const MY_NFSE = {
  eyebrow: ["Carteira", "Wallet", "Billetera"],
  title: ["MINHAS NOTAS FISCAIS.", "MY INVOICES.", "MIS FACTURAS."],
  subtitle: [
    "As notas fiscais de serviço (NFS-e) das suas compras na Freelandoo. Baixe o XML ou o comprovante, e confira qualquer nota no portal nacional da NFS-e pela chave de acesso.",
    "The service invoices (NFS-e) for your purchases on Freelandoo. Download the XML or the receipt, and check any invoice on the national NFS-e portal with its access key.",
    "Las facturas de servicio (NFS-e) de tus compras en Freelandoo. Descarga el XML o el comprobante, y consulta cualquier factura en el portal nacional de la NFS-e con la clave de acceso.",
  ],
  loading: ["Carregando...", "Loading...", "Cargando..."],
  loadError: ["Não foi possível carregar suas notas fiscais.", "Could not load your invoices.", "No se pudieron cargar tus facturas."],
  unavailable: ["Notas fiscais indisponíveis", "Invoices unavailable", "Facturas no disponibles"],
  emptyTitle: ["Nenhuma nota ainda", "No invoices yet", "Aún no hay facturas"],
  emptyHint: [
    "Quando uma compra sua tiver nota fiscal emitida, ela aparece aqui e você recebe um aviso.",
    "When an invoice is issued for one of your purchases, it shows up here and you get a notice.",
    "Cuando se emita la factura de una de tus compras, aparecerá aquí y recibirás un aviso.",
  ],
  number: ["Nota nº {n}", "Invoice #{n}", "Factura nº {n}"],
  statusIssued: ["Emitida", "Issued", "Emitida"],
  statusCanceled: ["Cancelada", "Canceled", "Cancelada"],
  value: ["Valor", "Amount", "Valor"],
  issuedAt: ["Emissão", "Issued on", "Emisión"],
  canceledAt: ["Cancelamento", "Canceled on", "Cancelación"],
  service: ["Serviço", "Service", "Servicio"],
  accessKey: ["Chave de acesso", "Access key", "Clave de acceso"],
  downloadPdf: ["Comprovante (PDF)", "Receipt (PDF)", "Comprobante (PDF)"],
  downloadXml: ["XML da nota", "Invoice XML", "XML de la factura"],
  copyKey: ["Copiar chave", "Copy key", "Copiar clave"],
  keyCopied: ["Chave de acesso copiada.", "Access key copied.", "Clave de acceso copiada."],
  downloadError: ["Não deu para baixar o arquivo. Tente de novo.", "Could not download the file. Try again.", "No se pudo descargar el archivo. Inténtalo de nuevo."],
  portalHint: [
    "O comprovante em PDF é um resumo feito pela Freelandoo. A nota oficial é a do portal nacional (nfse.gov.br, Consulta pública), pela chave de acesso.",
    "The PDF receipt is a summary made by Freelandoo. The official invoice is the one on the national portal (nfse.gov.br, public lookup), by its access key.",
    "El comprobante en PDF es un resumen hecho por Freelandoo. La factura oficial es la del portal nacional (nfse.gov.br, consulta pública), con la clave de acceso.",
  ],
}

const CPF_REQUIRED = {
  title: ["Falta o seu CPF", "Your CPF is missing", "Falta tu CPF"],
  description: [
    "Toda compra na Freelandoo sai com nota fiscal, e a nota vai no seu CPF. Informe uma vez e o pagamento continua daqui.",
    "Every purchase on Freelandoo comes with an invoice, issued to your CPF (Brazilian taxpayer ID). Enter it once and the payment continues from here.",
    "Toda compra en Freelandoo sale con factura, emitida a tu CPF (registro de contribuyente brasileño). Infórmalo una vez y el pago sigue desde aquí.",
  ],
  label: ["CPF", "CPF", "CPF"],
  invalid: ["CPF inválido. Confira os números.", "Invalid CPF. Check the digits.", "CPF inválido. Revisa los números."],
  saveFail: ["Não deu para salvar o CPF. Tente de novo.", "Could not save the CPF. Try again.", "No se pudo guardar el CPF. Inténtalo de nuevo."],
  cancel: ["Agora não", "Not now", "Ahora no"],
  continue: ["Salvar e continuar", "Save and continue", "Guardar y continuar"],
}

const NOTIFICATIONS = {
  nfseIssued: ["Sua nota fiscal nº {n} foi emitida", "Your invoice #{n} was issued", "Tu factura nº {n} fue emitida"],
  nfseCanceled: [
    "Sua nota fiscal nº {n} foi cancelada (compra estornada)",
    "Your invoice #{n} was canceled (purchase refunded)",
    "Tu factura nº {n} fue cancelada (compra reembolsada)",
  ],
}

const WALLET = {
  myInvoices: ["Minhas notas fiscais", "My invoices", "Mis facturas"],
}

const GROUPS = { MyNfse: MY_NFSE, CpfRequired: CPF_REQUIRED, Notifications: NOTIFICATIONS, Wallet: WALLET }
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
