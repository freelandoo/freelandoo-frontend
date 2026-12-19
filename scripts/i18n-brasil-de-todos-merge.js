/* eslint-disable @typescript-eslint/no-require-imports */
// Brasil de Todos (mig 787): renomeia a antiga Política nos três idiomas e
// tira as chaves do simulador, que saiu do produto. Idempotente.
//
// Uso: node scripts/i18n-brasil-de-todos-merge.js
// ⚠️ Rodar DEPOIS do i18n-politica-merge.js (aqui os valores são OVERRIDE).

const fs = require("fs");
const path = require("path");

const LOCALES = ["pt-BR", "en", "es"];
const DIR = path.join(__dirname, "..", "messages");

/** ns → chave → [pt, en, es]; o valor daqui vence. */
const OVERRIDE = {
  Politica: {
    platformTitle: ["Brasil de Todos", "Brasil de Todos", "Brasil de Todos"],
    platformLabel: ["Comunidade", "Community", "Comunidad"],
    pillCidade: ["Minha Cidade", "My City", "Mi Ciudad"],
    publishCta: ["Publicar no Brasil de Todos", "Post to Brasil de Todos", "Publicar en Brasil de Todos"],
    tabsAria: ["Seções do Brasil de Todos", "Brasil de Todos sections", "Secciones de Brasil de Todos"],
    needLogin: [
      "Entre na sua conta para abrir o Brasil de Todos.",
      "Sign in to open Brasil de Todos.",
      "Inicia sesión para abrir Brasil de Todos.",
    ],
    needsCityProfileDesc: [
      "A sua cidade no Brasil de Todos é a do seu perfil. Escolha o Estado e o Município em Editar perfil.",
      "Your city in Brasil de Todos is the one in your profile. Choose the state and municipality in Edit profile.",
      "Tu ciudad en Brasil de Todos es la de tu perfil. Elige el estado y el municipio en Editar perfil.",
    ],
  },
  Spaces: {
    qpPolitica: ["Brasil de Todos", "Brasil de Todos", "Brasil de Todos"],
  },
};

const REMOVE = { Politica: /^(sim|pillSimulador|topic_simulador)/ };

let changed = 0;
for (const [i, locale] of LOCALES.entries()) {
  const file = path.join(DIR, `${locale}.json`);
  const dict = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const [ns, re] of Object.entries(REMOVE)) {
    for (const key of Object.keys(dict[ns] || {})) {
      if (re.test(key)) {
        delete dict[ns][key];
        changed++;
      }
    }
  }
  for (const [ns, keys] of Object.entries(OVERRIDE)) {
    dict[ns] ||= {};
    for (const [key, values] of Object.entries(keys)) {
      if (dict[ns][key] !== values[i]) {
        dict[ns][key] = values[i];
        changed++;
      }
    }
  }
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n", "utf8");
}
console.log(`[i18n] ${changed} mudança(s).`);
