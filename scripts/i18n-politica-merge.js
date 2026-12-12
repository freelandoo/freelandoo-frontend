/* eslint-disable @typescript-eslint/no-require-imports */
// Merge idempotente das chaves da PLATAFORMA POLÍTICA (2026-11-30, migs
// 474/475): o ambiente /politica (ns `Politica`), o pill de acesso rápido
// (`Spaces.qpPolitica`) e o seletor de tema do composer
// (`Composer["details.topicLabel"]`, chave plana com ponto).
//
// Uso: node scripts/i18n-politica-merge.js

const fs = require("fs");
const path = require("path");

const LOCALES = ["pt-BR", "en", "es"];
const DIR = path.join(__dirname, "..", "messages");

/** chave → [pt, en, es] */
const POLITICA = {
  platformTitle: ["Política", "Politics", "Política"],
  platformLabel: ["Plataforma", "Platform", "Plataforma"],
  back: ["Voltar", "Back", "Volver"],
  statusGreen: ["Atende", "Meets", "Cumple"],
  statusYellow: ["Atenção", "Caution", "Atención"],
  statusRed: ["Abaixo", "Below", "Debajo"],
  statusGray: ["Sem dados", "No data", "Sin datos"],
  pillCidade: ["Status da Cidade", "City Status", "Estado de la Ciudad"],
  pillCidadeAria: [
    "O status da sua cidade: indicadores públicos em verde, amarelo e vermelho",
    "Your city's status: public indicators in green, yellow and red",
    "El estado de tu ciudad: indicadores públicos en verde, amarillo y rojo",
  ],
  pillMunicipios: ["Municípios", "Municipalities", "Municipios"],
  pillMunicipiosAria: ["Buscar qualquer município do Brasil", "Search any municipality in Brazil", "Buscar cualquier municipio de Brasil"],
  pillRanking: ["Ranking", "Ranking", "Ranking"],
  pillRankingAria: ["Municípios pelo status dos indicadores", "Municipalities by indicator status", "Municipios por el estado de los indicadores"],
  pillSimulador: ["Simulador", "Simulator", "Simulador"],
  pillSimuladorAria: ["Simulador de Governo (em preparação)", "Government Simulator (in preparation)", "Simulador de Gobierno (en preparación)"],
  postLabel: ["Post", "Post", "Post"],
  curtoLabel: ["Curto", "Short", "Corto"],
  beeLabel: ["Bee", "Bee", "Bee"],
  recadoLabel: ["Recado", "Note", "Recado"],
  composeCta: ["Publicar", "Publish", "Publicar"],
  publishCta: ["Publicar na Política", "Publish in Politics", "Publicar en Política"],
  needLogin: ["Entre na sua conta para abrir a Política.", "Sign in to open Politics.", "Inicia sesión para abrir Política."],
  loginCta: ["Entrar", "Sign in", "Entrar"],
  loadFailedTitle: ["Não deu pra carregar.", "Couldn't load.", "No se pudo cargar."],
  loadMore: ["Carregar mais", "Load more", "Cargar más"],
  tabsAria: ["Seções da Política", "Politics sections", "Secciones de Política"],
  tabFeed: ["Feed", "Feed", "Feed"],
  tabServicos: ["Serviços", "Services", "Servicios"],
  // 2026-12-01: abas iguais às do Esportes; "Minha cidade" = a do PERFIL.
  tabMyCity: ["Minha cidade", "My city", "Mi ciudad"],
  myCityKicker: ["Sua cidade", "Your city", "Tu ciudad"],
  changeInProfile: ["Trocar no perfil", "Change in profile", "Cambiar en el perfil"],
  cityLoginDescProfile: ["A sua cidade é a que está no seu perfil.", "Your city is the one in your profile.", "Tu ciudad es la que está en tu perfil."],
  cityNotFoundTitle: ["Não achamos {c} na lista do IBGE.", "We couldn't find {c} in the IBGE list.", "No encontramos {c} en la lista del IBGE."],
  needsCityProfileTitle: ["Seu perfil ainda não tem município.", "Your profile has no municipality yet.", "Tu perfil aún no tiene municipio."],
  needsCityProfileDesc: [
    "A sua cidade na Política é a do seu perfil. Escolha o Estado e o Município em Editar perfil.",
    "Your city in Politics is the one in your profile. Pick the State and Municipality in Edit profile.",
    "Tu ciudad en Política es la de tu perfil. Elige el Estado y el Municipio en Editar perfil.",
  ],
  needsCityProfileCta: ["Editar perfil", "Edit profile", "Editar perfil"],
  simNoCityProfile: [
    "Coloque o município onde você mora no seu perfil — é ali que o seu jogo começa.",
    "Add the municipality where you live to your profile — that's where your game starts.",
    "Pon el municipio donde vives en tu perfil: ahí empieza tu juego.",
  ],
  tabProdutos: ["Produtos", "Products", "Productos"],
  scopeAria: ["Recorte do feed", "Feed scope", "Alcance del feed"],
  scopeAll: ["Brasil", "Brazil", "Brasil"],
  scopeMyCity: ["Minha cidade", "My city", "Mi ciudad"],
  topicAria: ["Filtrar por tema", "Filter by topic", "Filtrar por tema"],
  topicAll: ["Todos os temas", "All topics", "Todos los temas"],
  topic_municipal: ["Política municipal", "Municipal politics", "Política municipal"],
  topic_estadual: ["Política estadual", "State politics", "Política estatal"],
  topic_nacional: ["Política nacional", "National politics", "Política nacional"],
  topic_economia: ["Economia", "Economy", "Economía"],
  topic_educacao: ["Educação", "Education", "Educación"],
  topic_saude: ["Saúde", "Health", "Salud"],
  topic_seguranca: ["Segurança", "Public safety", "Seguridad"],
  topic_transparencia: ["Transparência pública", "Public transparency", "Transparencia pública"],
  topic_politicas_publicas: ["Políticas públicas", "Public policy", "Políticas públicas"],
  topic_simulador: ["Simulador", "Simulator", "Simulador"],
  needsCityTitle: ["Você ainda não disse onde mora.", "You haven't said where you live yet.", "Aún no dijiste dónde vives."],
  needsCityDesc: [
    "Escolha o seu município para ver o que a sua cidade está discutindo.",
    "Pick your municipality to see what your city is discussing.",
    "Elige tu municipio para ver qué está discutiendo tu ciudad.",
  ],
  needsCityCta: ["Escolher meu município", "Choose my municipality", "Elegir mi municipio"],
  ufLabel: ["Estado", "State", "Estado"],
  ufAll: ["UF", "State", "UF"],
  searchPlaceholder: ["Nome do município", "Municipality name", "Nombre del municipio"],
  searchEmpty: ["Nenhum município com esse nome.", "No municipality with that name.", "Ningún municipio con ese nombre."],
  openCta: ["Abrir", "Open", "Abrir"],
  municipiosDesc: [
    "Escolha o estado ou digite o nome. Cada município tem a mesma página, com os mesmos indicadores e as mesmas regras.",
    "Pick the state or type the name. Every municipality has the same page, with the same indicators and the same rules.",
    "Elige el estado o escribe el nombre. Cada municipio tiene la misma página, con los mismos indicadores y las mismas reglas.",
  ],
  cityLoadFailed: ["Não deu pra abrir este município.", "Couldn't open this municipality.", "No se pudo abrir este municipio."],
  cityLoading: ["Carregando…", "Loading…", "Cargando…"],
  cityFetching: [
    "Buscando os dados oficiais desta cidade no Tesouro e no IBGE. Na primeira vez leva alguns segundos.",
    "Fetching this city's official data from the Treasury and IBGE. The first time takes a few seconds.",
    "Buscando los datos oficiales de esta ciudad en el Tesoro y el IBGE. La primera vez tarda unos segundos.",
  ],
  ibgeCode: ["Código IBGE", "IBGE code", "Código IBGE"],
  areasCount: [
    "{g} atendem · {y} atenção · {r} abaixo · {n} sem dados",
    "{g} meet · {y} caution · {r} below · {n} no data",
    "{g} cumplen · {y} atención · {r} debajo · {n} sin datos",
  ],
  hPop: ["População", "Population", "Población"],
  hPib: ["PIB", "GDP", "PIB"],
  hPibPc: ["PIB por habitante", "GDP per capita", "PIB per cápita"],
  hProd: ["PIB por trabalhador", "GDP per worker", "PIB por trabajador"],
  hReceita: ["Receita total", "Total revenue", "Ingreso total"],
  hPropria: ["Receita própria", "Own revenue", "Ingreso propio"],
  hTransf: ["Transferências", "Transfers", "Transferencias"],
  hEmendas: ["Emendas especiais", "Special amendments", "Enmiendas especiales"],
  updatedAt: ["Dados buscados em", "Data fetched on", "Datos obtenidos el"],
  areasTitle: ["Como a cidade está, área por área", "How the city is doing, area by area", "Cómo está la ciudad, área por área"],
  dependencyTitle: ["Dependência financeira", "Financial dependency", "Dependencia financiera"],
  dependencyNote: [
    "Mostra quanto da receita vem de transferências. Não entra na cor geral: depender de repasse não é sinal de má gestão.",
    "Shows how much revenue comes from transfers. It doesn't count toward the overall color: relying on transfers isn't a sign of bad management.",
    "Muestra cuánto del ingreso viene de transferencias. No entra en el color general: depender de transferencias no es señal de mala gestión.",
  ],
  spendingTitle: ["Para onde vai o dinheiro?", "Where does the money go?", "¿A dónde va el dinero?"],
  spendingNote: [
    "Despesa liquidada em {y}, em % da receita total do mesmo ano (sem intraorçamentárias).",
    "Settled spending in {y}, as % of the same year's total revenue (excluding intra-budget).",
    "Gasto liquidado en {y}, en % del ingreso total del mismo año (sin intrapresupuestarias).",
  ],
  spendingNone: [
    "O Tesouro ainda não entregou as contas desta cidade.",
    "The Treasury hasn't delivered this city's accounts yet.",
    "El Tesoro aún no entregó las cuentas de esta ciudad.",
  ],
  spendingAmendNote: [
    "Quanto de cada área veio de emenda parlamentar: sem evidência documental por área na contabilidade da prefeitura, por isso não é presumido.",
    "How much of each area came from parliamentary amendments: there's no documentary evidence per area in the city's accounts, so it isn't assumed.",
    "Cuánto de cada área vino de enmiendas parlamentarias: no hay evidencia documental por área en la contabilidad municipal, por eso no se presume.",
  ],
  noValue: ["Sem dados", "No data", "Sin datos"],
  sourcePending: ["Fonte pendente", "Source pending", "Fuente pendiente"],
  sourceNoNational: ["Sem fonte nacional", "No national source", "Sin fuente nacional"],
  spendingPeople: ["pessoas", "people", "personas"],
  sourceNoState: ["Sem fonte no estado", "No source in this state", "Sin fuente en el estado"],
  sourceNoStateHint: [
    "o governo deste estado não publica este número por município em formato aberto",
    "this state's government does not publish this figure by municipality in an open format",
    "el gobierno de este estado no publica este dato por municipio en formato abierto",
  ],
  sourceNoNationalHint: [
    "não existe base nacional; só o documento de cada cidade",
    "there is no national database; only each city's own document",
    "no existe base nacional; solo el documento de cada ciudad",
  ],
  sourceLabel: ["Fonte", "Source", "Fuente"],
  sourceNeedsKey: ["aguardando credencial", "awaiting credential", "esperando credencial"],
  sourceNotConnected: ["ainda não conectada", "not connected yet", "aún no conectada"],
  showMethod: ["Método e fonte", "Method and source", "Método y fuente"],
  hideMethod: ["Fechar método", "Hide method", "Cerrar método"],
  ruleHigher: [
    "Regra v{v}: verde a partir de {g}, amarelo a partir de {y}.",
    "Rule v{v}: green from {g}, yellow from {y}.",
    "Regla v{v}: verde desde {g}, amarillo desde {y}.",
  ],
  ruleLower: [
    "Regra v{v}: verde até {g}, amarelo até {y}.",
    "Rule v{v}: green up to {g}, yellow up to {y}.",
    "Regla v{v}: verde hasta {g}, amarillo hasta {y}.",
  ],
  amendTitle: ["Emendas parlamentares", "Parliamentary amendments", "Enmiendas parlamentarias"],
  amendEspecial: [
    "Transferências especiais (emendas \"Pix\") recebidas em {y}:",
    "Special transfers (\"Pix\" amendments) received in {y}:",
    "Transferencias especiales (enmiendas \"Pix\") recibidas en {y}:",
  ],
  amendPctUniao: ["Parte das transferências da União", "Share of federal transfers", "Parte de las transferencias de la Unión"],
  amendPctReceita: ["Parte da receita total", "Share of total revenue", "Parte del ingreso total"],
  amendNoDouble: [
    "Já está dentro das transferências — não é somado de novo à receita.",
    "Already inside transfers — not added to revenue again.",
    "Ya está dentro de las transferencias — no se suma de nuevo al ingreso.",
  ],
  amendNone: [
    "Nenhuma transferência especial registrada nas contas entregues.",
    "No special transfer recorded in the delivered accounts.",
    "Ninguna transferencia especial registrada en las cuentas entregadas.",
  ],
  amendPending: [
    "O detalhe por autor e por área vem do Portal da Transparência, que ainda não está conectado.",
    "The breakdown by author and area comes from the Transparency Portal, which isn't connected yet.",
    "El detalle por autor y por área viene del Portal de la Transparencia, que aún no está conectado.",
  ],
  subsTitle: ["Subsídios e incentivos", "Subsidies and incentives", "Subsidios e incentivos"],
  subsEco: ["Subvenções econômicas (pago)", "Economic subsidies (paid)", "Subvenciones económicas (pagado)"],
  subsSoc: ["Subvenções sociais (pago)", "Social subsidies (paid)", "Subvenciones sociales (pagado)"],
  subsRenuncia: ["Receita renunciada", "Waived revenue", "Ingreso renunciado"],
  subsRenunciaNone: [
    "Sem fonte nacional. Está no anexo da LDO de cada prefeitura.",
    "No national source. It's in each city's budget guidelines (LDO) annex.",
    "Sin fuente nacional. Está en el anexo de la LDO de cada municipio.",
  ],
  subsNote: [
    "Dinheiro pago (despesa) e imposto que deixou de entrar (renúncia) são coisas diferentes e não se somam.",
    "Money paid (spending) and tax that wasn't collected (waiver) are different things and aren't added together.",
    "Dinero pagado (gasto) e impuesto que dejó de entrar (renuncia) son cosas distintas y no se suman.",
  ],
  disclaimer: [
    "Classificação calculada por regras públicas sobre dados oficiais. Não é juízo sobre pessoas nem sobre gestores.",
    "Classification calculated by public rules over official data. It is not a judgment of people or officials.",
    "Clasificación calculada con reglas públicas sobre datos oficiales. No es un juicio sobre personas ni gestores.",
  ],
  cityLoginDesc: [
    "Depois de entrar, escolha o município onde você mora.",
    "After signing in, choose the municipality where you live.",
    "Después de entrar, elige el municipio donde vives.",
  ],
  confirmFirst: [
    "Confirmar {c} como o município onde você mora?",
    "Confirm {c} as the municipality where you live?",
    "¿Confirmar {c} como el municipio donde vives?",
  ],
  confirmChange: [
    "Trocar para {c}? Depois disso, a próxima troca só em {d} dias.",
    "Change to {c}? After that, the next change only in {d} days.",
    "¿Cambiar a {c}? Después, el próximo cambio solo en {d} días.",
  ],
  residenceSaved: ["Município salvo.", "Municipality saved.", "Municipio guardado."],
  changeTitle: ["Trocar o município", "Change municipality", "Cambiar el municipio"],
  pickTitle: ["Onde você mora?", "Where do you live?", "¿Dónde vives?"],
  pickDesc: [
    "É a sua cidade no feed (\"Minha cidade\") e no Simulador. Pode trocar uma vez a cada 180 dias, para ninguém mudar de cidade só para inflar uma discussão.",
    "It's your city in the feed (\"My city\") and in the Simulator. You can change it once every 180 days, so nobody switches cities just to inflate a discussion.",
    "Es tu ciudad en el feed (\"Mi ciudad\") y en el Simulador. Puedes cambiarla una vez cada 180 días, para que nadie cambie de ciudad solo para inflar una discusión.",
  ],
  pickCta: ["Moro aqui", "I live here", "Vivo aquí"],
  cancel: ["Cancelar", "Cancel", "Cancelar"],
  youLiveIn: ["Você mora em", "You live in", "Vives en"],
  changeCta: ["Trocar município", "Change municipality", "Cambiar municipio"],
  nextChange: ["Próxima troca a partir de", "Next change from", "Próximo cambio a partir de"],
  brasil: ["Brasil", "Brazil", "Brasil"],
  rankingDesc: [
    "Ordem pela quantidade de áreas que atendem às regras publicadas, entre as cidades já avaliadas. Uma cidade entra no ranking depois que alguém abre a página dela ou o varredor passa por ela.",
    "Ordered by how many areas meet the published rules, among cities already evaluated. A city enters the ranking after someone opens its page or the sweeper reaches it.",
    "Orden por la cantidad de áreas que cumplen las reglas publicadas, entre las ciudades ya evaluadas. Una ciudad entra al ranking cuando alguien abre su página o el barrido pasa por ella.",
  ],
  rankingEmptyTitle: ["Nenhuma cidade avaliada aqui ainda.", "No city evaluated here yet.", "Ninguna ciudad evaluada aquí todavía."],
  rankingEmptyDesc: [
    "Abra a página de um município para ele entrar no ranking.",
    "Open a municipality's page for it to enter the ranking.",
    "Abre la página de un municipio para que entre al ranking.",
  ],
  rankingDisclaimer: [
    "Não é juízo sobre gestores: é a contagem das regras públicas aplicadas aos dados oficiais.",
    "It's not a judgment of officials: it's the count of public rules applied to official data.",
    "No es un juicio sobre gestores: es el conteo de reglas públicas aplicadas a datos oficiales.",
  ],
  simSoon: ["Em preparação", "In preparation", "En preparación"],
  simName: ["Freelandoo — Simulador de Governo", "Freelandoo — Government Simulator", "Freelandoo — Simulador de Gobierno"],
  simIntro: [
    "Você governa uma cópia da sua cidade, partindo dos números oficiais dela. Uma temporada dura um mês e vale quatro anos de mandato. Quem mais melhora a própria cidade sobe de nível.",
    "You govern a copy of your city, starting from its official numbers. A season lasts one month and counts as a four-year term. Whoever improves their own city the most moves up a level.",
    "Gobiernas una copia de tu ciudad, partiendo de sus números oficiales. Una temporada dura un mes y vale cuatro años de mandato. Quien más mejora su propia ciudad sube de nivel.",
  ],
  simStart: ["Onde você começa", "Where you start", "Dónde empiezas"],
  simNoCity: [
    "Escolha o município onde você mora no Status da Cidade — é ali que o seu jogo começa.",
    "Choose where you live in City Status — that's where your game starts.",
    "Elige el municipio donde vives en Estado de la Ciudad — ahí empieza tu juego.",
  ],
  simLevels: ["Os cinco níveis", "The five levels", "Los cinco niveles"],
  simLevel: ["Nível", "Level", "Nivel"],
  simLevel_prefeito: ["Prefeito virtual", "Virtual mayor", "Alcalde virtual"],
  simLevel_gestor_regional: ["Gestor regional", "Regional manager", "Gestor regional"],
  simLevel_governador: ["Governador virtual", "Virtual governor", "Gobernador virtual"],
  simLevel_gestor_macro: ["Gestor macrorregional", "Macro-regional manager", "Gestor macrorregional"],
  simLevel_presidente: ["Presidente virtual", "Virtual president", "Presidente virtual"],
  simRules: ["Regras", "Rules", "Reglas"],
  simDisclaimer: [
    "O jogo nunca altera os dados oficiais do observatório, e a classificação do jogo não comprova competência na gestão pública real.",
    "The game never changes the observatory's official data, and the game's ranking doesn't prove competence in real public management.",
    "El juego nunca altera los datos oficiales del observatorio, y la clasificación del juego no prueba competencia en la gestión pública real.",
  ],
};

const SPACES = {
  qpPolitica: ["Política", "Politics", "Política"],
};

/** No Composer as chaves são PLANAS com ponto no nome ("details.sportNone"). */
const COMPOSER = {
  "details.topicLabel": ["Tema do post", "Post topic", "Tema del post"],
  "details.topicNone": ["Sem tema (só em Todos)", "No topic (only in All)", "Sin tema (solo en Todos)"],
};

const NAMESPACES = { Politica: POLITICA, Spaces: SPACES, Composer: COMPOSER };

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
