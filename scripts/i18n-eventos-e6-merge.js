/* eslint-disable @typescript-eslint/no-require-imports */
// Merge idempotente das chaves da fatia E6 da PLATAFORMA EVENTOS (2026-12-14):
// Cinema — aba em /eventos e em Minha cidade, página do filme, Meus filmes,
// cadastro manual de sessão/cinema e os filmes "vi" na vitrine Experiências.
//
// Uso: node scripts/i18n-eventos-e6-merge.js

const fs = require("fs");
const path = require("path");

const LOCALES = ["pt-BR", "en", "es"];
const DIR = path.join(__dirname, "..", "messages");

/** chave → [pt, en, es] */
const EVENTOS = {
  tabCinema: ["Cinema", "Movies", "Cine"],
  loading: ["Carregando…", "Loading…", "Cargando…"],
  scMovies: ["Filmes que viu", "Movies watched", "Películas vistas"],
  cnClose: ["Fechar", "Close", "Cerrar"],
  cnSpoilerTag: ["spoiler", "spoiler", "spoiler"],
  cnFmtOther: ["Outro", "Other", "Otro"],
  cnDub: ["Dublado", "Dubbed", "Doblada"],
  cnSub: ["Legendado", "Subtitled", "Subtitulada"],
  cnNational: ["Nacional", "Brazilian", "Nacional"],
  cnOriginal: ["Original sem legenda", "Original, no subtitles", "Original sin subtítulos"],
  cnPending: ["em análise", "under review", "en revisión"],
  cnTickets: ["Ingressos", "Tickets", "Entradas"],
  cnDelete: ["Apagar", "Delete", "Borrar"],
  cnCinemaPending: ["Cadastro em análise", "Listing under review", "Registro en revisión"],
  cnSessionsN: ["{n} sessões nos próximos 14 dias", "{n} showtimes in the next 14 days", "{n} funciones en los próximos 14 días"],
  cnNoSessionsShort: ["Sem sessões cadastradas", "No showtimes listed", "Sin funciones registradas"],
  cnVenueEmpty: [
    "Ninguém cadastrou as sessões deste cinema ainda. Se você trabalha aqui ou organiza sessões, cadastre.",
    "No one has listed this cinema's showtimes yet. If you work here or run screenings, add them.",
    "Nadie registró las funciones de este cine todavía. Si trabajas aquí u organizas funciones, regístralas.",
  ],
  cnAddShowtime: ["Cadastrar sessão", "Add showtime", "Registrar función"],
  cnSite: ["Site do cinema", "Cinema website", "Sitio del cine"],
  cnMap: ["Ver no mapa", "See on map", "Ver en el mapa"],
  cnSearchAria: ["Buscar filme", "Search movie", "Buscar película"],
  cnSearchPlaceholder: [
    "Buscar um filme para marcar, avaliar ou ver sessões",
    "Search a movie to mark, rate or see showtimes",
    "Busca una película para marcar, calificar o ver funciones",
  ],
  cnSearchWikidata: ["Não achou? Buscar no Wikidata", "Not found? Search Wikidata", "¿No la encontraste? Buscar en Wikidata"],
  cnNoMovie: ["Nenhum filme com esse nome.", "No movie with that name.", "Ninguna película con ese nombre."],
  cnCinemaSentReview: [
    "Cinema enviado. Ele aparece para todos depois da análise (você já vê aqui).",
    "Cinema sent. Everyone will see it after review (you can already see it here).",
    "Cine enviado. Aparece para todos después de la revisión (tú ya lo ves aquí).",
  ],
  cnSentReview: [
    "Sessão enviada. Ela aparece para todos depois da análise.",
    "Showtime sent. Everyone will see it after review.",
    "Función enviada. Aparece para todos después de la revisión.",
  ],
  cnPublished: ["Publicado.", "Published.", "Publicado."],
  cnCinemasFrom: ["Lista de cinemas:", "Cinema list:", "Lista de cines:"],
  cnNeedsCity: [
    "Escolha a cidade para ver os cinemas e as sessões.",
    "Choose the city to see cinemas and showtimes.",
    "Elige la ciudad para ver los cines y las funciones.",
  ],
  cnLoadFail: ["Não deu para carregar o cinema agora.", "Couldn't load movies right now.", "No se pudo cargar el cine ahora."],
  cnNowShowing: ["Em cartaz em {city}", "Now showing in {city}", "En cartelera en {city}"],
  cnSessionsShort: ["{n} sessões", "{n} showtimes", "{n} funciones"],
  cnNoShowtimes: [
    "Nenhuma sessão cadastrada nesta cidade ainda",
    "No showtimes listed in this city yet",
    "Todavía no hay funciones registradas en esta ciudad",
  ],
  cnNoShowtimesDesc: [
    "Não existe fonte aberta de horários de cinema no Brasil, então aqui só aparecem as sessões que os próprios cinemas e organizadores cadastram. Nada é inventado.",
    "There is no open source of cinema showtimes in Brazil, so only showtimes added by cinemas and organizers appear here. Nothing is made up.",
    "No existe una fuente abierta de horarios de cine en Brasil, así que aquí solo aparecen las funciones que registran los propios cines y organizadores. Nada es inventado.",
  ],
  cnCinemasIn: ["Cinemas em {city}", "Cinemas in {city}", "Cines en {city}"],
  cnSyncing: [
    "Procurando os cinemas da cidade no mapa… isso leva um minuto na primeira vez.",
    "Looking up the city's cinemas on the map… this takes a minute the first time.",
    "Buscando los cines de la ciudad en el mapa… la primera vez tarda un minuto.",
  ],
  cnNoCinemas: ["Nenhum cinema desta cidade no mapa aberto.", "No cinemas for this city on the open map.", "Ningún cine de esta ciudad en el mapa abierto."],
  cnMissingCinema: ["Falta um cinema? Cadastre", "Missing a cinema? Add it", "¿Falta un cine? Regístralo"],
  cnRecent: ["Estreias recentes", "Recent releases", "Estrenos recientes"],
  cnUpcoming: ["Em breve nos cinemas", "Coming soon", "Próximamente en cines"],
  cnSearchTitle: ["Buscar filme", "Search movie", "Buscar película"],
  cnMyMovies: ["Meus filmes", "My movies", "Mis películas"],
  cnMyMoviesNote: [
    "Só você vê esta lista. Nenhum filme registra onde ou quando você assistiu.",
    "Only you see this list. No movie records where or when you watched it.",
    "Solo tú ves esta lista. Ninguna película registra dónde ni cuándo la viste.",
  ],
  cnMineEmpty: [
    "Nada aqui ainda. Abra um filme na aba Cinema e marque.",
    "Nothing here yet. Open a movie in the Movies tab and mark it.",
    "Nada aquí todavía. Abre una película en la pestaña Cine y márcala.",
  ],
  cnFavorites: ["Favoritos", "Favorites", "Favoritas"],
  cnMoviePlaceholder: ["Nome do filme", "Movie title", "Nombre de la película"],
  cnFillAll: ["Escolha cinema, filme, dia e hora.", "Pick cinema, movie, day and time.", "Elige cine, película, día y hora."],
  cnSaveFail: ["Não deu para salvar. Tente de novo.", "Couldn't save. Try again.", "No se pudo guardar. Inténtalo de nuevo."],
  cnAddShowtimeHint: [
    "Para cinemas e organizadores. Perfis verificados publicam na hora; os outros passam por análise antes de aparecer.",
    "For cinemas and organizers. Verified profiles publish right away; others go through review first.",
    "Para cines y organizadores. Los perfiles verificados publican al instante; los demás pasan por revisión antes de aparecer.",
  ],
  cnCinema: ["Cinema", "Cinema", "Cine"],
  cnPickCinema: ["Escolha o cinema", "Pick the cinema", "Elige el cine"],
  cnMovie: ["Filme", "Movie", "Película"],
  cnDay: ["Dia", "Day", "Día"],
  cnTimeBrt: ["Hora (Brasília)", "Time (Brasília)", "Hora (Brasilia)"],
  cnFormat: ["Formato", "Format", "Formato"],
  cnAudio: ["Áudio", "Audio", "Audio"],
  cnRoom: ["Sala (opcional)", "Screen (optional)", "Sala (opcional)"],
  cnPrice: ["Preço (opcional)", "Price (optional)", "Precio (opcional)"],
  cnTicket: ["Link do ingresso (opcional)", "Ticket link (optional)", "Enlace de la entrada (opcional)"],
  cnSave: ["Salvar sessão", "Save showtime", "Guardar función"],
  cnNameShort: ["Nome do cinema muito curto.", "Cinema name too short.", "Nombre del cine demasiado corto."],
  cnAddCinema: ["Cadastrar cinema", "Add cinema", "Registrar cine"],
  cnCinemaName: ["Nome do cinema", "Cinema name", "Nombre del cine"],
  cnAddress: ["Endereço (opcional)", "Address (optional)", "Dirección (opcional)"],
  cnBairro: ["Bairro (opcional)", "Neighborhood (optional)", "Barrio (opcional)"],
  cnWebsite: ["Site (opcional)", "Website (optional)", "Sitio web (opcional)"],
  cnSaveCinema: ["Salvar cinema", "Save cinema", "Guardar cine"],
  cnReleaseBr: ["Estreia no Brasil", "Brazil release", "Estreno en Brasil"],
  cnRelease: ["Lançamento", "Release", "Estreno"],
  cnClassind: ["Classificação indicativa", "Age rating", "Clasificación por edad"],
  cnSpoilerHidden: [
    "Resenha com spoiler — toque para mostrar",
    "Review with spoilers — tap to show",
    "Reseña con spoiler — toca para mostrar",
  ],
  cnUnwatchConfirm: [
    "Desmarcar \"vi\" apaga sua nota e resenha. Continuar?",
    "Unmarking \"watched\" deletes your rating and review. Continue?",
    "Desmarcar \"vi\" borra tu nota y reseña. ¿Continuar?",
  ],
  cnPickRating: ["Escolha uma nota de 1 a 5.", "Pick a rating from 1 to 5.", "Elige una nota de 1 a 5."],
  cnMovieNotFound: ["Filme não encontrado.", "Movie not found.", "Película no encontrada."],
  cnPoster: ["Cartaz", "Poster", "Póster"],
  cnDirection: ["Direção", "Director", "Dirección"],
  cnCast: ["Elenco", "Cast", "Reparto"],
  cnCountWatched: ["{n} viram", "{n} watched", "{n} la vieron"],
  cnCountWant: ["{n} querem ver", "{n} want to watch", "{n} quieren verla"],
  cnWant: ["Quero ver", "Want to watch", "Quiero verla"],
  cnWatched: ["Vi", "Watched", "La vi"],
  cnFavorite: ["Favorito", "Favorite", "Favorita"],
  cnPrivacyNote: [
    "Marcar \"vi\" não registra onde nem quando você assistiu.",
    "Marking \"watched\" doesn't record where or when you watched it.",
    "Marcar \"la vi\" no registra dónde ni cuándo la viste.",
  ],
  cnShowInShowcase: [
    "Mostrar na minha vitrine Experiências (se ela estiver ligada)",
    "Show on my Experiences showcase (if it's on)",
    "Mostrar en mi vitrina Experiencias (si está encendida)",
  ],
  cnYourReview: ["Sua avaliação", "Your rating", "Tu calificación"],
  cnMarkedSpoiler: ["Marcada como spoiler", "Marked as spoiler", "Marcada como spoiler"],
  cnEdit: ["Editar", "Edit", "Editar"],
  cnRemove: ["Remover", "Remove", "Quitar"],
  cnReviewPlaceholder: ["O que achou? (opcional)", "What did you think? (optional)", "¿Qué te pareció? (opcional)"],
  cnHasSpoiler: [
    "Tem spoiler (fica oculta até a pessoa pedir para ver)",
    "Has spoilers (hidden until the reader asks to see it)",
    "Tiene spoiler (queda oculta hasta que la persona pida verla)",
  ],
  cnMinorNote: [
    "Menores de 18 dão nota; resenha escrita é só para maiores.",
    "Under-18s can rate; written reviews are for adults only.",
    "Los menores de 18 califican; la reseña escrita es solo para mayores.",
  ],
  cnSaveReview: ["Salvar avaliação", "Save rating", "Guardar calificación"],
  cnSessionsIn: ["Sessões em {city}", "Showtimes in {city}", "Funciones en {city}"],
  cnSessions: ["Sessões", "Showtimes", "Funciones"],
  cnMovieNoSessions: [
    "Nenhuma sessão cadastrada nesta cidade nos próximos 14 dias.",
    "No showtimes listed in this city for the next 14 days.",
    "No hay funciones registradas en esta ciudad en los próximos 14 días.",
  ],
  cnMovieNoCity: [
    "Escolha sua cidade na aba Cinema para ver as sessões.",
    "Choose your city in the Movies tab to see showtimes.",
    "Elige tu ciudad en la pestaña Cine para ver las funciones.",
  ],
  cnReviews: ["Resenhas", "Reviews", "Reseñas"],
  cnHideSpoilers: ["Esconder spoilers", "Hide spoilers", "Ocultar spoilers"],
  cnShowSpoilers: ["Mostrar todos os spoilers", "Show all spoilers", "Mostrar todos los spoilers"],
  cnNoReviews: ["Ninguém escreveu resenha ainda.", "No reviews yet.", "Nadie escribió una reseña todavía."],
};

const CITY = {
  tabCinema: ["Cinema", "Movies", "Cine"],
  openCinemaPage: ["Abrir o cinema em tela cheia", "Open movies in full screen", "Abrir el cine en pantalla completa"],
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
