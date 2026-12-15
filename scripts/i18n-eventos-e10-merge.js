/* eslint-disable @typescript-eslint/no-require-imports */
// Merge idempotente das chaves da fatia E10 da PLATAFORMA EVENTOS (2026-12-14):
// selos da vitrine de experiências (BadgesStrip).
//
// Uso: node scripts/i18n-eventos-e10-merge.js

const fs = require("fs");
const path = require("path");

const LOCALES = ["pt-BR", "en", "es"];
const DIR = path.join(__dirname, "..", "messages");

/** chave → [pt, en, es] */
const EVENTOS = {
  badgesTitle: ["Selos", "Badges", "Insignias"],
  badge_cinephile: ["Cinéfilo", "Movie buff", "Cinéfilo"],
  badge_regular: ["Assíduo", "Regular", "Asiduo"],
  badge_explorer: ["Explorador", "Explorer", "Explorador"],
  badge_critic: ["Crítico", "Critic", "Crítico"],
  badgeCategory: ["Fã de {cat}", "{cat} fan", "Fan de {cat}"],
  badgeTier_bronze: ["bronze", "bronze", "bronce"],
  badgeTier_prata: ["prata", "silver", "plata"],
  badgeTier_ouro: ["ouro", "gold", "oro"],
  badgeNext: ["{count} de {next} para o próximo nível", "{count} of {next} to the next level", "{count} de {next} para el siguiente nivel"],
  badgeMax: ["Nível máximo", "Top level", "Nivel máximo"],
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
  console.log(`[i18n] ${locale} atualizado`);
}
console.log(`[i18n] ${added} chave(s) adicionada(s).`);
