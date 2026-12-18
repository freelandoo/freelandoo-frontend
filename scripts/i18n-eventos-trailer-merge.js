/* eslint-disable @typescript-eslint/no-require-imports */
// Merge idempotente: trailer oficial do filme (YouTube) na página do filme (2026-12-15).
// Uso: node scripts/i18n-eventos-trailer-merge.js

const fs = require("fs");
const path = require("path");

const LOCALES = ["pt-BR", "en", "es"];
const DIR = path.join(__dirname, "..", "messages");

/** chave → [pt, en, es] */
const EVENTOS = {
  cnTrailer: ["Trailer oficial", "Official trailer", "Tráiler oficial"],
  cnTrailerOf: ["Trailer de {t}", "Trailer for {t}", "Tráiler de {t}"],
  cnTrailerPlay: ["Assistir ao trailer de {t}", "Watch the trailer for {t}", "Ver el tráiler de {t}"],
  cnTrailerWatch: ["Assistir", "Watch", "Ver"],
  cnTrailerSource: ["Vídeo do YouTube, indicado pelo Wikidata.", "YouTube video, listed on Wikidata.", "Video de YouTube, indicado por Wikidata."],
};

let added = 0;
for (const locale of LOCALES) {
  const file = path.join(DIR, `${locale}.json`);
  const dict = JSON.parse(fs.readFileSync(file, "utf8"));
  const i = LOCALES.indexOf(locale);
  if (!dict.Eventos) dict.Eventos = {};
  for (const [key, values] of Object.entries(EVENTOS)) {
    if (dict.Eventos[key] === undefined) {
      dict.Eventos[key] = values[i];
      added++;
    }
  }
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n", "utf8");
}
console.log(`[i18n] ${added} chave(s) adicionada(s).`);
