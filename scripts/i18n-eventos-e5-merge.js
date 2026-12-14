/* eslint-disable @typescript-eslint/no-require-imports */
// Merge idempotente das chaves da fatia E5 da PLATAFORMA EVENTOS (2026-12-14):
// a vitrine "Experiências" do perfil (seção no perfil e /eventos/experiencias).
//
// Uso: node scripts/i18n-eventos-e5-merge.js

const fs = require("fs");
const path = require("path");

const LOCALES = ["pt-BR", "en", "es"];
const DIR = path.join(__dirname, "..", "messages");

/** chave → [pt, en, es] */
const EVENTOS = {
  scTitle: ["Experiências", "Experiences", "Experiencias"],
  scKicker: ["Vitrine do perfil", "Profile showcase", "Vitrina del perfil"],
  scManageTitle: ["Minhas experiências", "My experiences", "Mis experiencias"],
  scManageSubtitle: [
    "Os eventos que você marcou como “fui” podem aparecer no seu perfil. A vitrine começa desligada e mostra só mês, ano e cidade — nunca horário, sessão ou sala.",
    "Events you marked as “I went” can show on your profile. The showcase starts off and shows only month, year and city — never time, session or room.",
    "Los eventos que marcaste como “fui” pueden aparecer en tu perfil. La vitrina empieza apagada y muestra solo mes, año y ciudad — nunca horario, sesión ni sala.",
  ],
  scMineLink: ["Vitrine Experiências do perfil", "Profile Experiences showcase", "Vitrina Experiencias del perfil"],
  scManage: ["Organizar", "Organize", "Organizar"],
  scSelfDeclared: [
    "Eventos marcados como “fui” (autodeclarado). Mostra só mês, ano e cidade.",
    "Events marked as “I went” (self-reported). Shows only month, year and city.",
    "Eventos marcados como “fui” (autodeclarado). Muestra solo mes, año y ciudad.",
  ],
  scOffOnlyYou: ["Desligada: só você vê", "Off: only you can see it", "Apagada: solo tú la ves"],
  scOn: ["Vitrine ligada", "Showcase on", "Vitrina encendida"],
  scOff: ["Vitrine desligada", "Showcase off", "Vitrina apagada"],
  scOnDesc: [
    "Aparece no seu perfil para quem você escolheu abaixo.",
    "Shows on your profile to the people you choose below.",
    "Aparece en tu perfil para quien elijas abajo.",
  ],
  scOffDesc: [
    "Ninguém vê. Ligue para mostrar no seu perfil.",
    "Nobody sees it. Turn it on to show it on your profile.",
    "Nadie la ve. Enciéndela para mostrarla en tu perfil.",
  ],
  scWhoSees: ["Quem vê", "Who can see", "Quién la ve"],
  scAudPublic: ["Todo mundo", "Everyone", "Todo el mundo"],
  scAudPublicDesc: ["Quem abrir o seu perfil.", "Anyone who opens your profile.", "Quien abra tu perfil."],
  scAudFollowers: ["Seguidores", "Followers", "Seguidores"],
  scAudFollowersDesc: ["Só quem segue você.", "Only people who follow you.", "Solo quien te sigue."],
  scAudFriends: ["Só amigos", "Friends only", "Solo amigos"],
  scAudFriendsDesc: ["Só quem vocês dois seguem.", "Only people you both follow.", "Solo quien se siguen mutuamente."],
  scMinorNote: [
    "Para menores de 18, a vitrine é só para amigos.",
    "For people under 18, the showcase is friends only.",
    "Para menores de 18, la vitrina es solo para amigos.",
  ],
  scShowStats: [
    "Mostrar minhas estatísticas (quantas experiências, cidades, nota média)",
    "Show my stats (how many experiences, cities, average rating)",
    "Mostrar mis estadísticas (cuántas experiencias, ciudades, nota media)",
  ],
  scSeparateNote: [
    "A vitrine é separada da lista de quem foi de cada evento: aparecer numa não liga a outra. Bloqueios e perfil oculto valem aqui também.",
    "The showcase is separate from each event's attendee list: showing in one doesn't turn on the other. Blocks and hidden profiles apply here too.",
    "La vitrina es independiente de la lista de quién fue a cada evento: aparecer en una no activa la otra. Los bloqueos y el perfil oculto también valen aquí.",
  ],
  scSaveError: ["Não deu para salvar. Tente de novo.", "Couldn't save. Try again.", "No se pudo guardar. Inténtalo de nuevo."],
  scItemsTitle: ["Itens da vitrine", "Showcase items", "Elementos de la vitrina"],
  scEmpty: ["Nenhuma experiência ainda.", "No experiences yet.", "Aún no hay experiencias."],
  scEmptyDesc: [
    "Depois de um evento, abra a página dele e toque em “Eu fui”.",
    "After an event, open its page and tap “I went”.",
    "Después de un evento, abre su página y toca “Yo fui”.",
  ],
  scRemovedTitle: ["Removidos da vitrine", "Removed from the showcase", "Quitados de la vitrina"],
  scRestore: ["Devolver", "Restore", "Devolver"],
  scRemove: ["Remover", "Remove", "Quitar"],
  scHide: ["Ocultar", "Hide", "Ocultar"],
  scShow: ["Mostrar", "Show", "Mostrar"],
  scHiddenTag: ["Oculto", "Hidden", "Oculto"],
  scDoFavorite: ["Destacar", "Highlight", "Destacar"],
  scUnfavorite: ["Tirar destaque", "Remove highlight", "Quitar destacado"],
  scFavorite: ["Destaque", "Highlight", "Destacado"],
  scFavorites: ["Destaques", "Highlights", "Destacados"],
  scByYear: ["Por ano", "By year", "Por año"],
  scByCategory: ["Por categoria", "By category", "Por categoría"],
  scAllYears: ["Todos os anos", "All years", "Todos los años"],
  scAllCats: ["Todas as categorias", "All categories", "Todas las categorías"],
  scNoneFilter: ["Nada com esse filtro.", "Nothing matches this filter.", "Nada con ese filtro."],
  scPostsOne: ["1 post", "1 post", "1 publicación"],
  scPostsN: ["{n} posts", "{n} posts", "{n} publicaciones"],
  scStatEvents: ["experiências", "experiences", "experiencias"],
  scStatCities: ["cidades", "cities", "ciudades"],
  scStatAvg: ["nota média", "average rating", "nota media"],
  scStatReviews: ["resenhas", "reviews", "reseñas"],
  scStatTop: ["mais frequente", "most frequent", "más frecuente"],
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
