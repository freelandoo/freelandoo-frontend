/* eslint-disable @typescript-eslint/no-require-imports */
// Merge idempotente das chaves da PLATAFORMA EVENTOS (fatia E2, 2026-12-14):
// a descoberta `/eventos`, a página `/eventos/[id]` (ns `Eventos`) e as abas
// novas de Minha cidade (ns `City`).
//
// Uso: node scripts/i18n-eventos-merge.js

const fs = require("fs");
const path = require("path");

const LOCALES = ["pt-BR", "en", "es"];
const DIR = path.join(__dirname, "..", "messages");

/** chave → [pt, en, es] */
const EVENTOS = {
  kicker: ["Agenda da cidade", "City agenda", "Agenda de la ciudad"],
  title: ["Eventos", "Events", "Eventos"],
  subtitle: [
    "Shows, teatro, feiras, cinema, festivais e eventos gratuitos perto de você.",
    "Concerts, theater, fairs, cinema, festivals and free events near you.",
    "Shows, teatro, ferias, cine, festivales y eventos gratuitos cerca de ti.",
  ],
  // categorias (espelho de utils/eventCategories.js)
  cat_music: ["Shows e música", "Concerts and music", "Shows y música"],
  cat_festival: ["Festivais", "Festivals", "Festivales"],
  cat_cinema: ["Cinema", "Cinema", "Cine"],
  cat_theater: ["Teatro", "Theater", "Teatro"],
  cat_comedy: ["Comédia e stand-up", "Comedy and stand-up", "Comedia y stand-up"],
  cat_geek: ["Cultura geek e anime", "Geek culture and anime", "Cultura geek y anime"],
  cat_games: ["Games e e-sports", "Games and e-sports", "Videojuegos y e-sports"],
  cat_food: ["Gastronomia", "Food and drink", "Gastronomía"],
  cat_fair: ["Feiras e exposições", "Fairs and exhibitions", "Ferias y exposiciones"],
  cat_tech: ["Tecnologia", "Technology", "Tecnología"],
  cat_business: ["Negócios e empreendedorismo", "Business and entrepreneurship", "Negocios y emprendimiento"],
  cat_education: ["Educação", "Education", "Educación"],
  cat_art: ["Arte e cultura", "Art and culture", "Arte y cultura"],
  cat_sports: ["Esportes", "Sports", "Deportes"],
  cat_family: ["Eventos familiares", "Family events", "Eventos familiares"],
  cat_community: ["Eventos comunitários", "Community events", "Eventos comunitarios"],
  cat_tourism: ["Turismo", "Tourism", "Turismo"],
  cat_free: ["Eventos gratuitos", "Free events", "Eventos gratuitos"],
  // períodos
  period_upcoming: ["Próximos dias", "Coming up", "Próximos días"],
  period_today: ["Hoje", "Today", "Hoy"],
  period_tomorrow: ["Amanhã", "Tomorrow", "Mañana"],
  period_weekend: ["Fim de semana", "Weekend", "Fin de semana"],
  period_week: ["Esta semana", "This week", "Esta semana"],
  period_month: ["Este mês", "This month", "Este mes"],
  period_next_month: ["Próximo mês", "Next month", "Próximo mes"],
  period_custom: ["Escolher datas", "Pick dates", "Elegir fechas"],
  periodAria: ["Quando", "When", "Cuándo"],
  from: ["De", "From", "Desde"],
  to: ["Até", "To", "Hasta"],
  pickBothDates: ["Escolha as duas datas.", "Pick both dates.", "Elige las dos fechas."],
  categoryAria: ["Categoria", "Category", "Categoría"],
  allCategories: ["Todas", "All", "Todas"],
  priceAria: ["Preço", "Price", "Precio"],
  priceAll: ["Todos", "All", "Todos"],
  priceFree: ["Grátis", "Free", "Gratis"],
  pricePaid: ["Pagos", "Paid", "De pago"],
  radiusAria: ["Distância", "Distance", "Distancia"],
  radiusCity: ["Só a cidade", "City only", "Solo la ciudad"],
  radiusKm: ["Até {km} km", "Up to {km} km", "Hasta {km} km"],
  searchAria: ["Buscar evento", "Search event", "Buscar evento"],
  searchPlaceholder: ["Buscar pelo nome do evento", "Search by event name", "Buscar por el nombre del evento"],
  clearSearch: ["Limpar busca", "Clear search", "Borrar búsqueda"],
  clearFilters: ["Limpar filtros", "Clear filters", "Borrar filtros"],
  // cidade
  chooseCity: ["Escolher cidade", "Choose city", "Elegir ciudad"],
  changeCity: ["Trocar", "Change", "Cambiar"],
  cityFromProfile: ["a cidade do seu perfil", "your profile's city", "la ciudad de tu perfil"],
  useProfileCity: ["Usar a cidade do meu perfil", "Use my profile's city", "Usar la ciudad de mi perfil"],
  cityAria: ["Cidade", "City", "Ciudad"],
  cityPlaceholder: ["Digite o nome da cidade", "Type the city name", "Escribe el nombre de la ciudad"],
  cityNone: ["Nenhuma cidade com esse nome.", "No city with that name.", "Ninguna ciudad con ese nombre."],
  needsCityTitle: [
    "De qual cidade você quer ver a agenda?",
    "Which city's agenda do you want to see?",
    "¿De qué ciudad quieres ver la agenda?",
  ],
  needsCityDesc: [
    "Escolha uma cidade para ver shows, teatro, feiras, cinema e mais.",
    "Pick a city to see concerts, theater, fairs, cinema and more.",
    "Elige una ciudad para ver shows, teatro, ferias, cine y más.",
  ],
  needsCityDescLogged: [
    "Seu perfil ainda não tem município. Escolha uma cidade aqui ou defina a sua no perfil.",
    "Your profile has no municipality yet. Pick a city here or set yours in your profile.",
    "Tu perfil aún no tiene municipio. Elige una ciudad aquí o define la tuya en el perfil.",
  ],
  setProfileCity: ["Definir no perfil", "Set in profile", "Definir en el perfil"],
  activeCitiesTitle: ["Onde já tem agenda", "Where there's already an agenda", "Dónde ya hay agenda"],
  // estados
  offTitle: ["A agenda de eventos ainda não abriu.", "The events agenda isn't open yet.", "La agenda de eventos aún no abrió."],
  offDesc: [
    "Estamos preparando a agenda da sua cidade. Volte em breve.",
    "We're preparing your city's agenda. Come back soon.",
    "Estamos preparando la agenda de tu ciudad. Vuelve pronto.",
  ],
  errorTitle: ["Não deu para carregar a agenda agora.", "Couldn't load the agenda right now.", "No se pudo cargar la agenda ahora."],
  errorDesc: ["Confira a conexão e tente de novo.", "Check your connection and try again.", "Revisa la conexión e inténtalo de nuevo."],
  retry: ["Tentar de novo", "Try again", "Intentar de nuevo"],
  emptyFilteredTitle: ["Nada com esses filtros em {c}.", "Nothing with these filters in {c}.", "Nada con esos filtros en {c}."],
  emptyFilteredDesc: [
    "Tente outro período, outra categoria ou procure nas cidades vizinhas.",
    "Try another period, another category or search nearby cities.",
    "Prueba otro período, otra categoría o busca en las ciudades vecinas.",
  ],
  widenRadius: ["Procurar até 100 km", "Search up to 100 km", "Buscar hasta 100 km"],
  seeNextMonth: ["Ver o próximo mês", "See next month", "Ver el próximo mes"],
  emptyCityTitle: [
    "Ainda não há eventos na agenda de {c}.",
    "There are no events in {c}'s agenda yet.",
    "Aún no hay eventos en la agenda de {c}.",
  ],
  emptyCityDesc: [
    "A agenda vem de fontes públicas de cultura, como o Mapa da Cultura, e ainda não cobre todas as cidades. Em breve você vai poder cadastrar os eventos da sua cidade — seja o primeiro.",
    "The agenda comes from public culture sources, like Mapa da Cultura, and doesn't cover every city yet. Soon you'll be able to add your city's events — be the first.",
    "La agenda viene de fuentes públicas de cultura, como el Mapa da Cultura, y aún no cubre todas las ciudades. Pronto podrás registrar los eventos de tu ciudad: sé el primero.",
  ],
  countOne: ["1 evento em {c}", "1 event in {c}", "1 evento en {c}"],
  countN: ["{n} eventos em {c}", "{n} events in {c}", "{n} eventos en {c}"],
  countMany: ["{n}+ eventos em {c}", "{n}+ events in {c}", "{n}+ eventos en {c}"],
  plusNearby: ["e {n} cidades vizinhas", "and {n} nearby cities", "y {n} ciudades vecinas"],
  loadMore: ["Ver mais eventos", "See more events", "Ver más eventos"],
  sourcesNote: [
    "Agenda reunida de fontes públicas de cultura. Confira com o organizador antes de sair de casa.",
    "Agenda gathered from public culture sources. Check with the organizer before you go.",
    "Agenda reunida de fuentes públicas de cultura. Confirma con el organizador antes de salir.",
  ],
  // card
  free: ["Grátis", "Free", "Gratis"],
  priceFrom: ["A partir de {p}", "From {p}", "Desde {p}"],
  sponsored: ["Patrocinado", "Sponsored", "Patrocinado"],
  cancelled: ["Cancelado", "Cancelled", "Cancelado"],
  postponed: ["Adiado", "Postponed", "Aplazado"],
  moreDates: ["+{n} datas", "+{n} dates", "+{n} fechas"],
  kmAway: ["a {km} km", "{km} km away", "a {km} km"],
  // página do evento
  notFoundTitle: ["Evento não encontrado.", "Event not found.", "Evento no encontrado."],
  notFoundDesc: ["Ele pode ter saído da agenda da fonte.", "It may have left the source's agenda.", "Puede haber salido de la agenda de la fuente."],
  seeAgenda: ["Ver a agenda", "See the agenda", "Ver la agenda"],
  ended: ["Já aconteceu", "Already happened", "Ya ocurrió"],
  ageRating: ["Classificação: {a}", "Rating: {a}", "Clasificación: {a}"],
  interestedN: ["{n} pessoas com interesse", "{n} people interested", "{n} personas interesadas"],
  tickets: ["Ingressos", "Tickets", "Entradas"],
  officialSite: ["Site do evento", "Event website", "Sitio del evento"],
  seeOnSource: ["Ver na fonte", "See on source", "Ver en la fuente"],
  whenTitle: ["Quando", "When", "Cuándo"],
  noDate: ["Data a confirmar", "Date to be confirmed", "Fecha por confirmar"],
  allDates: ["Ver todas as {n} datas", "See all {n} dates", "Ver las {n} fechas"],
  fewerDates: ["Ver menos datas", "See fewer dates", "Ver menos fechas"],
  tzNote: ["Horário de Brasília.", "Brasília time.", "Hora de Brasilia."],
  whereTitle: ["Onde", "Where", "Dónde"],
  noPlace: ["Local a confirmar", "Venue to be confirmed", "Lugar por confirmar"],
  openMap: ["Abrir no mapa", "Open in map", "Abrir en el mapa"],
  aboutTitle: ["Sobre", "About", "Acerca de"],
  organizer: ["Organização: {o}", "Organizer: {o}", "Organización: {o}"],
  sourceAttribution: ["Fonte: {s}.", "Source: {s}.", "Fuente: {s}."],
  sourceUser: ["Evento cadastrado na Freelandoo.", "Event listed on Freelandoo.", "Evento registrado en Freelandoo."],
  checkNote: [
    "Datas, preços e local podem mudar: confira com o organizador antes de ir.",
    "Dates, prices and venue may change: check with the organizer before going.",
    "Fechas, precios y lugar pueden cambiar: confirma con el organizador antes de ir.",
  ],
  similarTitle: ["Mais eventos parecidos", "More similar events", "Más eventos parecidos"],
};

const CITY = {
  tabHousing: ["Moradia", "Home", "Vivienda"],
  tabEvents: ["Eventos", "Events", "Eventos"],
  openEventsPage: ["Abrir a agenda em tela cheia", "Open the full agenda", "Abrir la agenda completa"],
};

const NAMESPACES = { Eventos: EVENTOS, City: CITY };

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
