/* eslint-disable @typescript-eslint/no-require-imports */
// Merge idempotente das chaves da fatia E7 da PLATAFORMA EVENTOS (2026-12-14):
// cadastro manual de evento (/eventos/novo), Meus cadastros, edição, sugestão de
// correção e denúncia na página do evento. A fila do admin é interna (sem i18n).
//
// Uso: node scripts/i18n-eventos-e7-merge.js

const fs = require("fs");
const path = require("path");

const LOCALES = ["pt-BR", "en", "es"];
const DIR = path.join(__dirname, "..", "messages");

/** chave → [pt, en, es] */
const EVENTOS = {
  subUploadFail: ["Não foi possível enviar a imagem.", "Couldn't upload the image.", "No se pudo subir la imagen."],
  subNeedCity: ["Escolha a cidade.", "Choose the city.", "Elige la ciudad."],
  subNeedTitle: ["Dê um nome ao evento.", "Give the event a name.", "Ponle un nombre al evento."],
  subNeedCategory: ["Escolha a categoria.", "Choose the category.", "Elige la categoría."],
  subNeedDate: ["Informe a data e o horário de início.", "Enter the date and start time.", "Indica la fecha y la hora de inicio."],
  subNeedVenue: ["Escolha ou cadastre o local.", "Choose or add the venue.", "Elige o registra el lugar."],
  subSaveFail: ["Não foi possível salvar. Tente de novo.", "Couldn't save. Try again.", "No se pudo guardar. Inténtalo de nuevo."],
  subCity: ["Cidade", "City", "Ciudad"],
  subChange: ["Trocar", "Change", "Cambiar"],
  subTitle: ["Nome do evento", "Event name", "Nombre del evento"],
  subCategory: ["Categoria", "Category", "Categoría"],
  subDescription: ["Sobre o evento", "About the event", "Sobre el evento"],
  subDescriptionPh: ["O que vai ter, para quem é, como chegar…", "What's happening, who it's for, how to get there…", "Qué habrá, para quién es, cómo llegar…"],
  subDates: ["Datas e horários (horário de Brasília)", "Dates and times (Brasília time)", "Fechas y horarios (hora de Brasilia)"],
  subDate: ["Data", "Date", "Fecha"],
  subStart: ["Início", "Start", "Inicio"],
  subEnd: ["Término (opcional)", "End (optional)", "Fin (opcional)"],
  subRemoveDate: ["Tirar esta data", "Remove this date", "Quitar esta fecha"],
  subDatesHint: [
    "Início e término; se terminar depois da meia-noite, vale o dia seguinte.",
    "Start and end; if it ends after midnight, it counts as the next day.",
    "Inicio y fin; si termina después de medianoche, cuenta el día siguiente.",
  ],
  subAddDate: ["Outra data", "Another date", "Otra fecha"],
  subVenue: ["Local", "Venue", "Lugar"],
  subVenueNeedCity: ["Escolha a cidade primeiro.", "Choose the city first.", "Elige la ciudad primero."],
  subVenueName: ["Nome do local", "Venue name", "Nombre del lugar"],
  subVenueAddress: ["Endereço", "Address", "Dirección"],
  subVenueBairro: ["Bairro", "Neighborhood", "Barrio"],
  subVenueCep: ["CEP", "Postal code (CEP)", "Código postal (CEP)"],
  subVenueSearchBack: ["Procurar um local já cadastrado", "Search for a listed venue", "Buscar un lugar ya registrado"],
  subVenueSearch: ["Procure o local (teatro, praça, bar…)", "Search the venue (theater, square, bar…)", "Busca el lugar (teatro, plaza, bar…)"],
  subVenueNew: ["O local não está na lista", "The venue isn't on the list", "El lugar no está en la lista"],
  subPrice: ["Entrada", "Admission", "Entrada"],
  subFree: ["Grátis", "Free", "Gratis"],
  subPaid: ["Pago", "Paid", "De pago"],
  subPriceUnknown: ["Não sei", "Not sure", "No sé"],
  subPriceText: ["Valores (ex.: R$ 40 inteira, R$ 20 meia)", "Prices (e.g. R$ 40 full, R$ 20 half)", "Precios (ej.: R$ 40 entera, R$ 20 media)"],
  subPriceMin: ["Menor preço em R$ (opcional)", "Lowest price in R$ (optional)", "Precio más bajo en R$ (opcional)"],
  subTicketUrl: ["Link do ingresso", "Ticket link", "Enlace de entradas"],
  subSiteUrl: ["Site ou rede social", "Website or social media", "Sitio o red social"],
  subOrganizer: ["Quem organiza", "Organizer", "Quién organiza"],
  subAge: ["Classificação indicativa", "Age rating", "Clasificación por edad"],
  subAgeNone: ["Não informada", "Not informed", "No informada"],
  subAgeL: ["Livre", "All ages", "Todo público"],
  subAgeN: ["{n} anos", "{n}+", "{n} años"],
  subCover: ["Imagem de capa (opcional)", "Cover image (optional)", "Imagen de portada (opcional)"],
  subCoverChange: ["Trocar imagem", "Change image", "Cambiar imagen"],
  subCoverPick: ["Escolher imagem", "Choose image", "Elegir imagen"],
  subCoverRemove: ["Tirar imagem", "Remove image", "Quitar imagen"],
  subSeries: [
    "Faz parte de um evento que se repete? (opcional)",
    "Is it part of a recurring event? (optional)",
    "¿Es parte de un evento que se repite? (opcional)",
  ],
  subSeriesPh: ["Ex.: Festival de Jazz da Praia", "E.g. Beach Jazz Festival", "Ej.: Festival de Jazz de la Playa"],
  subEdition: ["Edição (opcional)", "Edition (optional)", "Edición (opcional)"],
  subEditionPh: ["Ex.: 2027, 10ª edição", "E.g. 2027, 10th edition", "Ej.: 2027, 10.ª edición"],
  subDupTitle: ["Parece que este evento já está na agenda:", "This event seems to be on the calendar already:", "Parece que este evento ya está en la agenda:"],
  subDupHint: [
    "Se for outro evento, envie mesmo assim: a equipe confere antes de publicar.",
    "If it's a different event, send it anyway: the team checks before publishing.",
    "Si es otro evento, envíalo igual: el equipo lo revisa antes de publicar.",
  ],
  subDupConfirm: ["É outro evento, enviar", "It's a different event, send", "Es otro evento, enviar"],
  subSave: ["Salvar alterações", "Save changes", "Guardar cambios"],
  subSend: ["Enviar evento", "Submit event", "Enviar evento"],
  subModerationNote: [
    "Eventos de perfis verificados entram direto; os outros passam pela equipe antes de aparecer.",
    "Events from verified profiles go live right away; others are reviewed by the team first.",
    "Los eventos de perfiles verificados se publican directo; los demás pasan por el equipo antes.",
  ],
  rpAlready: [
    "Você já tinha denunciado este evento. A equipe vai olhar.",
    "You had already reported this event. The team will look into it.",
    "Ya habías denunciado este evento. El equipo lo revisará.",
  ],
  rpSent: ["Denúncia enviada. Obrigado por avisar.", "Report sent. Thanks for letting us know.", "Denuncia enviada. Gracias por avisar."],
  sgSent: ["Correção enviada. A equipe confere antes de mudar.", "Correction sent. The team checks it before changing.", "Corrección enviada. El equipo la revisa antes de cambiar."],
  sgOpen: ["Sugerir correção", "Suggest a correction", "Sugerir corrección"],
  rpOpen: ["Denunciar", "Report", "Denunciar"],
  rpTitle: ["Denunciar evento", "Report event", "Denunciar evento"],
  rpDetails: ["Conte o que está errado (opcional)", "Tell us what's wrong (optional)", "Cuéntanos qué está mal (opcional)"],
  rpSend: ["Enviar denúncia", "Send report", "Enviar denuncia"],
  sgTitle: ["Sugerir correção", "Suggest a correction", "Sugerir corrección"],
  sgHint: [
    "Mude só o que estiver errado. A equipe confere antes de publicar.",
    "Change only what's wrong. The team checks before publishing.",
    "Cambia solo lo que esté mal. El equipo lo revisa antes de publicar.",
  ],
  sgNote: ["Recado para a equipe (opcional)", "Note to the team (optional)", "Mensaje para el equipo (opcional)"],
  sgNotePh: [
    "Ex.: o horário mudou para 20h; a capa é de outro evento",
    "E.g. the time changed to 8 pm; the cover is from another event",
    "Ej.: el horario cambió a las 20 h; la portada es de otro evento",
  ],
  sgSend: ["Enviar correção", "Send correction", "Enviar corrección"],
  subDonePending: ["Enviado para análise", "Sent for review", "Enviado a revisión"],
  subDoneSaved: ["Alterações publicadas", "Changes published", "Cambios publicados"],
  subDonePublished: ["Evento publicado", "Event published", "Evento publicado"],
  subDonePendingDesc: [
    "A equipe confere e o evento aparece na agenda assim que for aprovado. Acompanhe em Meus cadastros.",
    "The team reviews it and the event shows up on the calendar once approved. Follow it in My listings.",
    "El equipo lo revisa y el evento aparece en la agenda cuando se apruebe. Síguelo en Mis registros.",
  ],
  subDonePublishedDesc: ["Ele já aparece na agenda da cidade.", "It's already on the city calendar.", "Ya aparece en la agenda de la ciudad."],
  subSeeEvent: ["Ver o evento", "See the event", "Ver el evento"],
  subMineTitle: ["Meus cadastros", "My listings", "Mis registros"],
  subNewTitle: ["Cadastrar evento", "Add an event", "Registrar evento"],
  subNewSubtitle: [
    "Show, feira, festa da comunidade, palestra… Conte para a cidade o que vai acontecer.",
    "Concert, fair, community party, talk… Tell the city what's happening.",
    "Show, feria, fiesta del barrio, charla… Cuéntale a la ciudad lo que va a pasar.",
  ],
  subModApproved: ["Publicado", "Published", "Publicado"],
  subModPending: ["Em análise", "Under review", "En revisión"],
  subModRejected: ["Não aprovado", "Not approved", "No aprobado"],
  subStatusCancelled: ["Cancelado", "Cancelled", "Cancelado"],
  subStatusPostponed: ["Adiado", "Postponed", "Aplazado"],
  subStatusScheduled: ["Confirmado", "Confirmed", "Confirmado"],
  subMineSubtitle: [
    "Os eventos que você cadastrou e a situação de cada um.",
    "The events you listed and the status of each one.",
    "Los eventos que registraste y la situación de cada uno.",
  ],
  subMineEmpty: ["Você ainda não cadastrou nenhum evento.", "You haven't listed any events yet.", "Todavía no registraste ningún evento."],
  subEnded: ["Já aconteceu", "Already happened", "Ya ocurrió"],
  subEdit: ["Editar", "Edit", "Editar"],
  subStatusSaved: ["Situação atualizada.", "Status updated.", "Situación actualizada."],
  subDeleteConfirm: [
    "Apagar este cadastro? Não dá para desfazer.",
    "Delete this listing? This can't be undone.",
    "¿Borrar este registro? No se puede deshacer.",
  ],
  subEditTitle: ["Editar evento", "Edit event", "Editar evento"],
  notFound: ["Evento não encontrado.", "Event not found.", "Evento no encontrado."],
  subRejectedWhy: ["Motivo da equipe:", "Team's reason:", "Motivo del equipo:"],
  subStatusTitle: ["Situação", "Status", "Situación"],
  subMarkCancelled: ["Marcar cancelado", "Mark as cancelled", "Marcar cancelado"],
  subMarkPostponed: ["Marcar adiado", "Mark as postponed", "Marcar aplazado"],
  subMarkScheduled: ["Voltar a confirmado", "Back to confirmed", "Volver a confirmado"],
  subCantEdit: [
    "Este evento já aconteceu e não pode mais ser editado.",
    "This event already happened and can no longer be edited.",
    "Este evento ya ocurrió y no se puede editar.",
  ],
  subDelete: ["Apagar cadastro", "Delete listing", "Borrar registro"],
  subNewShort: ["Cadastrar", "Add event", "Registrar"],
  emptyCityDescE7: [
    "A agenda vem de fontes públicas de cultura, como o Mapa da Cultura, e ainda não cobre todas as cidades. Cadastre os eventos da sua cidade — seja o primeiro.",
    "The calendar comes from public culture sources, like Mapa da Cultura, and doesn't cover every city yet. Add your city's events — be the first.",
    "La agenda viene de fuentes públicas de cultura, como el Mapa da Cultura, y todavía no cubre todas las ciudades. Registra los eventos de tu ciudad: sé el primero.",
  ],
  subFirst: ["Cadastrar um evento", "Add an event", "Registrar un evento"],
  rpWrongInfo: ["Informação errada (data, local, preço)", "Wrong information (date, venue, price)", "Información incorrecta (fecha, lugar, precio)"],
  rpNotExists: ["Este evento não existe", "This event doesn't exist", "Este evento no existe"],
  rpDuplicate: ["Evento repetido", "Duplicate event", "Evento repetido"],
  rpSpam: ["Spam ou propaganda", "Spam or advertising", "Spam o publicidad"],
  rpFraud: ["Golpe ou venda falsa de ingresso", "Scam or fake ticket sale", "Estafa o venta falsa de entradas"],
  rpInappropriate: ["Conteúdo impróprio", "Inappropriate content", "Contenido inapropiado"],
  rpHate: ["Discurso de ódio", "Hate speech", "Discurso de odio"],
  rpPersonalData: ["Expõe dados pessoais", "Exposes personal data", "Expone datos personales"],
  rpOther: ["Outro motivo", "Other reason", "Otro motivo"],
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
