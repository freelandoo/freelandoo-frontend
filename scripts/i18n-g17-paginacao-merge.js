/* eslint-disable @typescript-eslint/no-require-imports */
// Merge idempotente das chaves da paginação por cursor (auditoria global G-17, front).
//
// As listas que crescem com o uso (portfólio do perfil, portfólio próprio, perfis
// acompanhados e mensagens de O.S./curso/produto) passam a vir em páginas; estas são
// as chaves dos botões "Carregar mais" / "Carregar mensagens anteriores".
//
// Uso: node scripts/i18n-g17-paginacao-merge.js

const fs = require("fs");
const path = require("path");

const LOCALES = ["pt-BR", "en", "es"];
const DIR = path.join(__dirname, "..", "messages");

/** namespace → chave → [pt, en, es] */
const NAMESPACES = {
  Account: {
    loadMore: ["Carregar mais", "Load more", "Cargar más"],
  },
  Profile: {
    loadMorePortfolio: ["Carregar mais", "Load more", "Cargar más"],
  },
  Messages: {
    loadOlderMessages: [
      "Carregar mensagens anteriores",
      "Load earlier messages",
      "Cargar mensajes anteriores",
    ],
  },
};

let added = 0;

for (const locale of LOCALES) {
  const file = path.join(DIR, `${locale}.json`);
  const dict = JSON.parse(fs.readFileSync(file, "utf8"));
  const i = LOCALES.indexOf(locale);

  for (const [ns, keys] of Object.entries(NAMESPACES)) {
    if (!dict[ns]) dict[ns] = {};
    for (const [key, values] of Object.entries(keys)) {
      if (dict[ns][key] === undefined) {
        dict[ns][key] = values[i];
        added++;
      }
    }
  }

  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n", "utf8");
  console.log(`[i18n] ${locale} atualizado`);
}

console.log(`[i18n] ${added} chave(s) adicionada(s).`);
