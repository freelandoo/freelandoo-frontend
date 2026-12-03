/**
 * i18n — Loja por link (afiliado) ou "tenho comigo" (contato), mig 479.
 *
 * Fill-if-absent, idempotente: nunca sobrescreve o que já existe. Rodar duas
 * vezes tem que dizer "0 chaves adicionadas" na segunda.
 */
const fs = require("fs");
const path = require("path");

const DICTS = ["pt-BR", "en", "es"];

const KEYS = {
  Account: {
    listingKindStep: ["Como você vai anunciar?", "How will you list it?", "¿Cómo vas a anunciarlo?"],
    kindOwnTitle: ["📦 Tenho o produto comigo", "📦 I have the product", "📦 Tengo el producto"],
    kindOwnHint: [
      "novo ou usado — quem se interessar fala com você",
      "new or used — interested buyers message you",
      "nuevo o usado — quien se interese te escribe",
    ],
    kindLinkTitle: ["🔗 Link do produto", "🔗 Product link", "🔗 Enlace del producto"],
    kindLinkHint: [
      "de outra loja, com o seu link de afiliado",
      "from another store, with your affiliate link",
      "de otra tienda, con tu enlace de afiliado",
    ],
    productLinkLabel: ["Link do produto", "Product link", "Enlace del producto"],
    pullFromLink: ["Puxar dados", "Fetch details", "Traer datos"],
    linkHint: [
      "A gente tenta trazer nome, preço, foto e descrição da página. Quem compra, compra na loja pelo seu link — a Freelandoo não cobra nada.",
      "We try to bring the name, price, photo and description from the page. Buyers purchase at the store through your link — Freelandoo charges nothing.",
      "Intentamos traer nombre, precio, foto y descripción de la página. Quien compra, compra en la tienda con tu enlace — Freelandoo no cobra nada.",
    ],
    pasteProductLink: ["Cole o link do produto", "Paste the product link", "Pega el enlace del producto"],
    linkReadError: ["Não deu para ler esse link", "Couldn't read that link", "No pudimos leer ese enlace"],
    fieldName: ["nome", "name", "nombre"],
    fieldPrice: ["preço", "price", "precio"],
    fieldPhoto: ["foto", "photo", "foto"],
    linkNothingFound: [
      "Essa loja não deixou a gente ler a página. Preencha nome, preço e foto à mão — o link continua valendo.",
      "This store didn't let us read the page. Fill in the name, price and photo by hand — the link still works.",
      "Esta tienda no nos dejó leer la página. Completa nombre, precio y foto a mano — el enlace sigue valiendo.",
    ],
    linkMissingFields: [
      "Puxamos o que a loja publica. Falta: {fields}. Confira tudo antes de salvar.",
      "We pulled what the store publishes. Missing: {fields}. Check everything before saving.",
      "Trajimos lo que la tienda publica. Falta: {fields}. Revisa todo antes de guardar.",
    ],
    linkAllFound: [
      "Pronto! Confira nome, preço e foto antes de salvar — a loja pode mudar o preço.",
      "Done! Check the name, price and photo before saving — the store may change the price.",
      "¡Listo! Revisa nombre, precio y foto antes de guardar — la tienda puede cambiar el precio.",
    ],
    chooseListingKind: ["Escolha como vai anunciar", "Choose how you'll list it", "Elige cómo vas a anunciarlo"],
    productSavedLinkPhotoFailed: [
      "Produto salvo, mas não deu para trazer a foto da loja. Edite o produto e envie uma foto.",
      "Product saved, but we couldn't bring the store's photo. Edit the product and upload a photo.",
      "Producto guardado, pero no pudimos traer la foto de la tienda. Edita el producto y sube una foto.",
    ],
    otherStore: ["Outra loja", "Other store", "Otra tienda"],
    priceAtStoreLabel: ["Preço na loja (R$)", "Store price (R$)", "Precio en la tienda (R$)"],
    priceLabelPlain: ["Preço (R$)", "Price (R$)", "Precio (R$)"],
    storePhotoTapChange: [
      "Foto da loja — toque pra usar uma sua",
      "Store photo — tap to use your own",
      "Foto de la tienda — toca para usar una tuya",
    ],
    howItSellsStep: ["Como a venda acontece", "How the sale works", "Cómo se hace la venta"],
    howItSellsLink: [
      "Quem gostar toca em \"Ver na loja\" e compra lá, pelo seu link. A Freelandoo não participa da venda e não fica com nada.",
      "Buyers tap \"View at store\" and purchase there, through your link. Freelandoo isn't part of the sale and keeps nothing.",
      "Quien quiera toca \"Ver en la tienda\" y compra allí, con tu enlace. Freelandoo no participa de la venta y no se queda con nada.",
    ],
    howItSellsOwn: [
      "Quem se interessar toca em \"Tenho interesse\" e abre uma conversa com você aqui na Freelandoo. Pagamento, entrega ou retirada vocês combinam direto — a Freelandoo não cobra nada.",
      "Interested buyers tap \"I'm interested\" and open a chat with you here on Freelandoo. You agree on payment, delivery or pickup directly — Freelandoo charges nothing.",
      "Quien se interese toca \"Me interesa\" y abre una conversación contigo aquí en Freelandoo. Pago, envío o retiro lo acuerdan directo — Freelandoo no cobra nada.",
    ],
  },
  Product: {
    otherStore: ["outra loja", "another store", "otra tienda"],
    priceSeenOn: [
      "Preço visto em {date} ({store}) — pode ter mudado.",
      "Price seen on {date} ({store}) — it may have changed.",
      "Precio visto el {date} ({store}) — puede haber cambiado.",
    ],
    priceAtStoreNote: [
      "Preço da loja ({store}) — pode ter mudado.",
      "Store price ({store}) — it may have changed.",
      "Precio de la tienda ({store}) — puede haber cambiado.",
    ],
    soldAtStoreTitle: ["Compra na loja: {store}", "Bought at the store: {store}", "Se compra en la tienda: {store}"],
    soldByStoreDesc: [
      "Você compra direto na loja, pelo link de quem indicou. A Freelandoo não participa da venda: preço, entrega e troca são com a loja.",
      "You buy directly from the store, through the link of whoever recommended it. Freelandoo isn't part of the sale: price, delivery and returns are with the store.",
      "Compras directo en la tienda, con el enlace de quien lo recomendó. Freelandoo no participa de la venta: precio, envío y cambios son con la tienda.",
    ],
    viewAtStoreDot: ["Ver na loja · {store}", "View at store · {store}", "Ver en la tienda · {store}"],
    askWhoRecommended: ["Perguntar a quem indicou", "Ask who recommended it", "Preguntar a quien lo recomendó"],
    dealWithSellerTitle: [
      "Negociado direto com o vendedor",
      "Arranged directly with the seller",
      "Se negocia directo con el vendedor",
    ],
    dealWithSellerDesc: [
      "Fale com o vendedor pelas mensagens e combinem pagamento, entrega ou retirada. A Freelandoo não participa do pagamento — combine com cuidado e prefira ver o produto antes de pagar.",
      "Message the seller and agree on payment, delivery or pickup. Freelandoo isn't part of the payment — be careful and prefer seeing the product before paying.",
      "Escríbele al vendedor y acuerden pago, envío o retiro. Freelandoo no participa del pago — acuerda con cuidado y prefiere ver el producto antes de pagar.",
    ],
    imInterested: ["Tenho interesse", "I'm interested", "Me interesa"],
  },
  Profile: {
    otherStore: ["Outra loja", "Other store", "Otra tienda"],
  },
  CommunitySite: {
    storeCtaLink: ["Ver na loja", "View at store", "Ver en la tienda"],
    storeCtaInterest: ["Tenho interesse", "I'm interested", "Me interesa"],
  },
};

let added = 0;
for (let i = 0; i < DICTS.length; i += 1) {
  const file = path.join(__dirname, "..", "messages", `${DICTS[i]}.json`);
  const dict = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const [ns, keys] of Object.entries(KEYS)) {
    dict[ns] = dict[ns] || {};
    for (const [key, values] of Object.entries(keys)) {
      if (dict[ns][key] === undefined) {
        dict[ns][key] = values[i];
        added += 1;
      }
    }
  }
  fs.writeFileSync(file, `${JSON.stringify(dict, null, 2)}\n`, "utf8");
}
console.log(`${added} chaves adicionadas.`);
