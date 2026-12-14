/* eslint-disable @typescript-eslint/no-require-imports */
// Merge idempotente das chaves do SOCIAL DO EVENTO (fatia E3, 2026-12-14):
// botões tenho interesse / vou / eu fui / salvar / compartilhar / convidar,
// nota e resenha, lista de quem disse que foi e /eventos/meus (ns `Eventos`).
//
// Uso: node scripts/i18n-eventos-social-merge.js

const fs = require("fs");
const path = require("path");

const LOCALES = ["pt-BR", "en", "es"];
const DIR = path.join(__dirname, "..", "messages");

/** chave → [pt, en, es] */
const EVENTOS = {
  socialTitle: ["Você e este evento", "You and this event", "Tú y este evento"],
  btnInterest: ["Tenho interesse", "Interested", "Me interesa"],
  btnGoing: ["Vou", "I'm going", "Voy"],
  btnAttended: ["Eu fui", "I went", "Fui"],
  btnSave: ["Salvar", "Save", "Guardar"],
  btnSaved: ["Salvo", "Saved", "Guardado"],
  btnShare: ["Compartilhar", "Share", "Compartir"],
  btnInvite: ["Convidar", "Invite", "Invitar"],
  inviteText: ["Bora comigo? {title}", "Want to come with me? {title}", "¿Vamos juntos? {title}"],
  linkCopied: ["Link copiado.", "Link copied.", "Enlace copiado."],
  cInterested: ["{n} com interesse", "{n} interested", "{n} interesados"],
  cGoing: ["{n} disseram que vão", "{n} said they're going", "{n} dijeron que van"],
  cAttended: ["{n} disseram que foram", "{n} said they went", "{n} dijeron que fueron"],
  cRating: ["nota {r} ({n})", "rating {r} ({n})", "nota {r} ({n})"],
  selfDeclared: [
    "Cada marcação é o que a própria pessoa diz: ninguém confere presença.",
    "Each mark is what the person says themselves: nobody checks attendance.",
    "Cada marca es lo que la propia persona dice: nadie verifica la asistencia.",
  ],
  showInList: [
    "Aparecer na lista de quem disse que foi",
    "Show me in the list of people who said they went",
    "Aparecer en la lista de quienes dijeron que fueron",
  ],
  showInListHint: [
    "Só maiores de 18 veem a lista, e só depois do evento. Quem você bloqueou não vê você.",
    "Only people over 18 see the list, and only after the event. People you blocked don't see you.",
    "Solo mayores de 18 ven la lista, y solo después del evento. Quien bloqueaste no te ve.",
  ],
  rateTitle: ["Sua nota", "Your rating", "Tu nota"],
  rateHint: ["Dar nota marca que você foi.", "Rating marks that you went.", "Dar nota marca que fuiste."],
  starsN: ["{n} estrelas", "{n} stars", "{n} estrellas"],
  pickStars: ["Escolha de 1 a 5 estrelas.", "Pick 1 to 5 stars.", "Elige de 1 a 5 estrellas."],
  reviewPh: ["Conte como foi (opcional)", "Tell how it was (optional)", "Cuenta cómo fue (opcional)"],
  reviewSend: ["Salvar nota", "Save rating", "Guardar nota"],
  reviewSaved: ["Nota salva.", "Rating saved.", "Nota guardada."],
  reviewDelete: ["Apagar nota", "Delete rating", "Borrar nota"],
  reviewsTitle: ["O que disseram", "What people said", "Lo que dijeron"],
  seeAttendees: ["Ver quem disse que foi", "See who said they went", "Ver quién dijo que fue"],
  attendeesTitle: ["Disseram que foram", "Said they went", "Dijeron que fueron"],
  attendeesHint: [
    "Só aparece quem é maior de 18 e escolheu aparecer.",
    "Only people over 18 who chose to appear are shown.",
    "Solo aparecen mayores de 18 que eligieron aparecer.",
  ],
  attendeesEmpty: [
    "Ninguém escolheu aparecer na lista ainda.",
    "Nobody has chosen to appear on the list yet.",
    "Nadie eligió aparecer en la lista todavía.",
  ],
  seeMore: ["Ver mais", "See more", "Ver más"],
  errEnded: ["Esse evento já aconteceu.", "This event has already happened.", "Este evento ya ocurrió."],
  errCancelled: ["Esse evento foi cancelado.", "This event was cancelled.", "Este evento fue cancelado."],
  errNotStarted: [
    "Dá para dizer que foi depois que o evento começar.",
    "You can say you went once the event has started.",
    "Puedes decir que fuiste cuando el evento haya empezado.",
  ],
  errNotEnded: [
    "Nota e resenha abrem depois que o evento acabar.",
    "Ratings and reviews open after the event ends.",
    "Nota y reseña se abren cuando el evento termine.",
  ],
  errAdults: ["Isso é só para maiores de 18.", "This is only for people over 18.", "Esto es solo para mayores de 18."],
  errNotAttended: [
    "Marque que você foi antes de aparecer na lista.",
    "Mark that you went before appearing on the list.",
    "Marca que fuiste antes de aparecer en la lista.",
  ],
  errTooLong: ["Resenha muito longa (limite {n}).", "Review too long (limit {n}).", "Reseña muy larga (límite {n})."],
  errModerated: ["Resenha não aceita. Revise o texto.", "Review not accepted. Please revise the text.", "Reseña no aceptada. Revisa el texto."],
  errSave: [
    "Não deu para salvar agora. Tente de novo.",
    "Couldn't save right now. Try again.",
    "No se pudo guardar ahora. Inténtalo de nuevo.",
  ],
  mineTitle: ["Meus eventos", "My events", "Mis eventos"],
  mineSubtitle: [
    "O que você salvou, disse que vai ou disse que foi. Só você vê esta lista.",
    "What you saved, said you're going to or said you went to. Only you see this list.",
    "Lo que guardaste, dijiste que vas o dijiste que fuiste. Solo tú ves esta lista.",
  ],
  mineSaved: ["Salvos", "Saved", "Guardados"],
  mineGoing: ["Vou", "Going", "Voy"],
  mineInterest: ["Tenho interesse", "Interested", "Me interesa"],
  mineAttended: ["Fui", "Went", "Fui"],
  mineEmpty: ["Nada aqui ainda.", "Nothing here yet.", "Nada aquí todavía."],
  mineEmptyDesc: [
    "Abra um evento da agenda e toque em Salvar, Vou ou Eu fui.",
    "Open an event from the agenda and tap Save, I'm going or I went.",
    "Abre un evento de la agenda y toca Guardar, Voy o Fui.",
  ],
};

const NAMESPACES = { Eventos: EVENTOS };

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
