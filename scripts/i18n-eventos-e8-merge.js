/* eslint-disable @typescript-eslint/no-require-imports */
// Merge idempotente das chaves da fatia E8 da PLATAFORMA EVENTOS (2026-12-14):
// faixa "Para você" na agenda, /eventos/preferencias (sugestões e avisos) e os
// cinco avisos novos do sino (ns Notifications).
//
// Uso: node scripts/i18n-eventos-e8-merge.js

const fs = require("fs");
const path = require("path");

const LOCALES = ["pt-BR", "en", "es"];
const DIR = path.join(__dirname, "..", "messages");

/** chave → [pt, en, es] */
const EVENTOS = {
  recTitle: ["Para você", "For you", "Para ti"],
  recTitlePopular: ["Em alta na cidade", "Trending in the city", "Destacado en la ciudad"],
  recAdjust: ["Ajustar", "Adjust", "Ajustar"],
  recFriends: ["{n} amigos vão", "{n} friends going", "Van {n} amigos"],
  recCategory: ["Das suas categorias", "From your categories", "De tus categorías"],
  recHistory: ["Parecido com o que você marcou", "Like what you've marked", "Parecido a lo que marcaste"],
  recSoon: ["Em breve", "Coming up", "Muy pronto"],
  recWeek: ["Esta semana", "This week", "Esta semana"],
  recNearby: ["Pertinho", "Close by", "Muy cerca"],
  recPopular: ["Muita gente com interesse", "Lots of interest", "Mucha gente interesada"],
  prefLink: ["Sugestões e avisos", "Suggestions and alerts", "Sugerencias y avisos"],
  prefTitle: ["Sugestões e avisos", "Suggestions and alerts", "Sugerencias y avisos"],
  prefSubtitle: [
    "Você escolhe o que recebe. Os avisos chegam pelo sino, só das 9h às 21h.",
    "You choose what you get. Alerts arrive in the bell, only from 9 am to 9 pm.",
    "Tú eliges qué recibes. Los avisos llegan a la campana, solo de 9 a 21 h.",
  ],
  prefRecSection: ["Sugestões", "Suggestions", "Sugerencias"],
  prefPersonalize: ["Sugestões feitas para mim", "Suggestions made for me", "Sugerencias hechas para mí"],
  prefPersonalizeDesc: [
    "Usa as suas categorias, o que você já marcou, a sua cidade e quantos amigos vão. Desligado, você vê só o que está em alta na cidade.",
    "Uses your categories, what you've already marked, your city and how many friends are going. Off, you only see what's trending in the city.",
    "Usa tus categorías, lo que ya marcaste, tu ciudad y cuántos amigos van. Apagado, solo ves lo destacado en la ciudad.",
  ],
  prefNotifySection: ["Avisos pelo sino", "Bell alerts", "Avisos en la campana"],
  prefChanges: ["Mudanças nos meus eventos", "Changes to my events", "Cambios en mis eventos"],
  prefChangesDesc: [
    "Cancelado, adiado ou com nova data — do que você salvou, vai ou tem interesse.",
    "Cancelled, postponed or rescheduled — for what you saved, are going to or are interested in.",
    "Cancelado, aplazado o con nueva fecha — de lo que guardaste, vas o te interesa.",
  ],
  prefReminders: ["Lembrete da véspera", "Day-before reminder", "Recordatorio del día anterior"],
  prefRemindersDesc: [
    "Um aviso no dia anterior do que você salvou ou disse que vai.",
    "An alert the day before for what you saved or said you're going to.",
    "Un aviso el día anterior de lo que guardaste o dijiste que vas.",
  ],
  prefFriends: ["Amigos vão", "Friends going", "Van amigos"],
  prefFriendsDesc: [
    "Quando 2 ou mais amigos vão a um evento perto de você. Só o número, nunca os nomes.",
    "When 2 or more friends are going to an event near you. Only the number, never the names.",
    "Cuando 2 o más amigos van a un evento cerca de ti. Solo el número, nunca los nombres.",
  ],
  prefRecommended: ["Sugestão da semana", "Suggestion of the week", "Sugerencia de la semana"],
  prefRecommendedDesc: [
    "No máximo uma por semana, só quando combina muito com você.",
    "At most one a week, only when it's a strong match for you.",
    "Como máximo una por semana, solo cuando encaja mucho contigo.",
  ],
  prefNoCap: ["Não conta no limite do dia.", "Doesn't count toward the daily limit.", "No cuenta en el límite diario."],
  prefCap: ["Limite por dia", "Daily limit", "Límite por día"],
  prefCapDesc: [
    "No máximo este número de lembretes, \"amigos vão\" e sugestões por dia.",
    "At most this many reminders, \"friends going\" and suggestions a day.",
    "Como máximo este número de recordatorios, \"van amigos\" y sugerencias por día.",
  ],
  prefSaved: ["Salvo.", "Saved.", "Guardado."],
  prefSaveFail: ["Não foi possível salvar. Tente de novo.", "Couldn't save. Try again.", "No se pudo guardar. Inténtalo de nuevo."],
};

const NOTIFICATIONS = {
  eventCancelled: ["O evento “{title}” foi cancelado", "The event “{title}” was cancelled", "El evento “{title}” fue cancelado"],
  eventPostponed: ["O evento “{title}” foi adiado", "The event “{title}” was postponed", "El evento “{title}” fue aplazado"],
  eventReconfirmed: [
    "O evento “{title}” está confirmado de novo",
    "The event “{title}” is back on",
    "El evento “{title}” está confirmado de nuevo",
  ],
  eventRescheduled: ["O evento “{title}” mudou de data", "The event “{title}” has a new date", "El evento “{title}” cambió de fecha"],
  eventChangedGeneric: ["O evento “{title}” mudou", "The event “{title}” changed", "El evento “{title}” cambió"],
  eventReminder: ["É amanhã: {title}", "It's tomorrow: {title}", "Es mañana: {title}"],
  eventFriendsGoing: ["{n} amigos seus vão a “{title}”", "{n} of your friends are going to “{title}”", "{n} amigos tuyos van a “{title}”"],
  eventRecommended: ["Sugestão para você: {title}", "Suggested for you: {title}", "Sugerencia para ti: {title}"],
  eventApproved: [
    "Seu evento “{title}” foi aprovado e está na agenda",
    "Your event “{title}” was approved and is listed",
    "Tu evento “{title}” fue aprobado y está en la agenda",
  ],
  eventRejected: ["Seu evento “{title}” não foi aprovado", "Your event “{title}” wasn't approved", "Tu evento “{title}” no fue aprobado"],
};

const NAMESPACES = { Eventos: EVENTOS, Notifications: NOTIFICATIONS };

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
