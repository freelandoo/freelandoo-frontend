/* eslint-disable @typescript-eslint/no-require-imports */
// Merge idempotente das chaves da fatia E4 da PLATAFORMA EVENTOS (2026-12-14):
// o espaço do evento (feed recortado por evento), a aba Feed de /eventos com
// "Minhas categorias", a escolha de categorias, a página da série (ns `Eventos`)
// e o pill de acesso rápido (ns `Spaces`).
//
// Uso: node scripts/i18n-eventos-e4-merge.js

const fs = require("fs");
const path = require("path");

const LOCALES = ["pt-BR", "en", "es"];
const DIR = path.join(__dirname, "..", "messages");

/** chave → [pt, en, es] */
const EVENTOS = {
  tabsAria: ["Seções de Eventos", "Events sections", "Secciones de Eventos"],
  tabAgenda: ["Agenda", "Agenda", "Agenda"],
  tabFeed: ["Feed", "Feed", "Feed"],
  // feed da plataforma
  feedPost: ["Post", "Post", "Post"],
  feedCurto: ["Curto", "Short", "Corto"],
  feedRecado: ["Recado", "Note", "Recado"],
  feedCompose: ["Publicar", "Post", "Publicar"],
  feedPublish: ["Publicar em Eventos", "Post in Events", "Publicar en Eventos"],
  feedLoginToPost: ["Entre para publicar", "Log in to post", "Inicia sesión para publicar"],
  feedLoginTitle: ["Entre para ver o feed de Eventos.", "Log in to see the Events feed.", "Inicia sesión para ver el feed de Eventos."],
  feedError: ["Não deu para carregar o feed.", "Couldn't load the feed.", "No se pudo cargar el feed."],
  feedAll: ["Tudo", "All", "Todo"],
  feedMine: ["Minhas categorias", "My categories", "Mis categorías"],
  feedEditCats: ["Categorias ({n})", "Categories ({n})", "Categorías ({n})"],
  feedPickCats: ["Escolher categorias", "Choose categories", "Elegir categorías"],
  feedNeedsCats: [
    "Escolha as categorias de que você gosta.",
    "Choose the categories you like.",
    "Elige las categorías que te gustan.",
  ],
  feedNeedsCatsDesc: [
    "O feed passa a mostrar só posts de shows, teatro, cinema… do que você escolher.",
    "The feed will only show posts about the concerts, theater, cinema… you pick.",
    "El feed mostrará solo posts de shows, teatro, cine… de lo que elijas.",
  ],
  feedEmpty: ["Nada por aqui ainda.", "Nothing here yet.", "Nada por aquí todavía."],
  feedEmptyDesc: [
    "Conte de um show, uma peça ou uma feira que você curtiu.",
    "Tell us about a concert, a play or a fair you enjoyed.",
    "Cuenta de un show, una obra o una feria que disfrutaste.",
  ],
  feedLoadMore: ["Ver mais", "See more", "Ver más"],
  composerCatLabel: ["Categoria do post", "Post category", "Categoría del post"],
  composerCatNone: ["Sem categoria (só em Tudo)", "No category (only in All)", "Sin categoría (solo en Todo)"],
  // espaço do evento
  spaceTitle: ["Espaço do evento", "Event space", "Espacio del evento"],
  spacePublish: [
    "Postar fotos e comentários deste evento",
    "Post photos and comments about this event",
    "Publicar fotos y comentarios de este evento",
  ],
  spaceEmpty: ["Ninguém postou sobre este evento ainda.", "No one has posted about this event yet.", "Nadie publicó sobre este evento todavía."],
  spaceEmptyDesc: [
    "Vai ou foi? Poste fotos, vídeos e comentários: o espaço fica aberto mesmo depois do evento.",
    "Going or went? Post photos, videos and comments: the space stays open even after the event.",
    "¿Vas o fuiste? Publica fotos, videos y comentarios: el espacio sigue abierto después del evento.",
  ],
  // escolha de categorias
  pickerKicker: ["Feed de eventos", "Events feed", "Feed de eventos"],
  pickerTitle: ["Suas categorias", "Your categories", "Tus categorías"],
  pickerDesc: [
    "Marque o que você curte. \"Minhas categorias\" mostra só posts disso.",
    "Pick what you like. \"My categories\" shows only posts about it.",
    "Marca lo que te gusta. \"Mis categorías\" muestra solo posts de eso.",
  ],
  pickerError: ["Não deu para salvar. Tente de novo.", "Couldn't save. Try again.", "No se pudo guardar. Inténtalo de nuevo."],
  pickerClear: ["Limpar (ver tudo)", "Clear (see all)", "Limpiar (ver todo)"],
  pickerSave: ["Salvar", "Save", "Guardar"],
  close: ["Fechar", "Close", "Cerrar"],
  // série
  seriesAll: ["todas as edições", "all editions", "todas las ediciones"],
  seriesKicker: ["Série de eventos", "Event series", "Serie de eventos"],
  seriesCount: ["{n} edições", "{n} editions", "{n} ediciones"],
  seriesUpcoming: ["Próximas edições", "Upcoming editions", "Próximas ediciones"],
  seriesNoUpcoming: ["Nenhuma edição marcada por enquanto.", "No edition scheduled yet.", "Ninguna edición programada por ahora."],
  seriesPast: ["Edições anteriores", "Past editions", "Ediciones anteriores"],
  seriesAttended: ["{n} disseram que foram", "{n} said they went", "{n} dijeron que fueron"],
  seriesNotFound: ["Série não encontrada.", "Series not found.", "Serie no encontrada."],
  loadError: ["Não deu para carregar. Tente de novo.", "Couldn't load. Try again.", "No se pudo cargar. Inténtalo de nuevo."],
};

const SPACES = {
  qpEventos: ["Eventos", "Events", "Eventos"],
};

const NAMESPACES = { Eventos: EVENTOS, Spaces: SPACES };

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
