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
  // ─── Simulador, fatia 4: a tela de jogo ───
  simSeason: ["Temporada", "Season", "Temporada"],
  simIntro2: [
    "Você governa uma cópia da sua cidade, partindo dos números oficiais dela. A temporada dura um mês do calendário e vale 48 meses de mandato: a cada dia o relógio anda cerca de um mês e meio. A nota é o quanto a cidade melhorou desde o retrato.",
    "You govern a copy of your city, starting from its official numbers. A season lasts one calendar month and is worth 48 months in office: each day the clock moves about a month and a half. Your score is how much the city improved since the snapshot.",
    "Gobiernas una copia de tu ciudad, partiendo de sus números oficiales. La temporada dura un mes del calendario y vale 48 meses de mandato: cada día el reloj avanza cerca de un mes y medio. La nota es cuánto mejoró la ciudad desde la foto inicial.",
  ],
  simLoginTitle: ["Entre para jogar.", "Sign in to play.", "Inicia sesión para jugar."],
  simLoginDesc: ["O simulador guarda a sua temporada na sua conta.", "The simulator keeps your season in your account.", "El simulador guarda tu temporada en tu cuenta."],
  simEnrollDesc: [
    "Ao se inscrever, o jogo tira um retrato dos números oficiais da cidade e você assume a prefeitura. Quem entra no meio da temporada começa no mês do calendário, com os meses passados jogados no orçamento do retrato.",
    "When you enroll, the game takes a snapshot of the city's official numbers and you take over city hall. If you join mid-season you start at the calendar month, with past months played on the snapshot budget.",
    "Al inscribirte, el juego toma una foto de los números oficiales de la ciudad y asumes la alcaldía. Quien entra a mitad de temporada empieza en el mes del calendario, con los meses pasados jugados con el presupuesto de la foto.",
  ],
  simNoFiscal: [
    "Sua cidade ainda não tem receita ou população publicada, então não dá para montar o orçamento dela. Tente de novo quando o observatório tiver esses dados.",
    "Your city has no published revenue or population yet, so its budget can't be built. Try again once the observatory has that data.",
    "Tu ciudad aún no tiene ingresos o población publicados, así que no se puede armar su presupuesto. Vuelve a intentarlo cuando el observatorio tenga esos datos.",
  ],
  simEnroll: ["Assumir a prefeitura", "Take over city hall", "Asumir la alcaldía"],
  simScore: ["Nota", "Score", "Nota"],
  simMonth: ["Mês", "Month", "Mes"],
  simEnded: ["Mandato encerrado nesta temporada.", "Term over for this season.", "Mandato terminado en esta temporada."],
  simTarget: [
    "O calendário pede o mês {m}; o relógio anda sozinho.",
    "The calendar calls for month {m}; the clock runs on its own.",
    "El calendario pide el mes {m}; el reloj avanza solo.",
  ],
  simPenaltyLine: ["Evolução {g} − penalidades {p}", "Progress {g} − penalties {p}", "Evolución {g} − penalizaciones {p}"],
  simComponents: ["De onde vem a nota", "Where the score comes from", "De dónde viene la nota"],
  simNoData: ["sem dado", "no data", "sin dato"],
  simComponentsHint: [
    "Em faixas da regra: +1 = andou, no sentido bom, a distância entre o amarelo e o verde.",
    "In rule bands: +1 = moved, in the good direction, the distance between yellow and green.",
    "En franjas de la regla: +1 = avanzó, en el buen sentido, la distancia entre amarillo y verde.",
  ],
  simComp_educacao: ["Educação", "Education", "Educación"],
  simComp_saude: ["Saúde", "Health", "Salud"],
  simComp_seguranca: ["Segurança", "Public safety", "Seguridad"],
  simComp_saneamento: ["Saneamento", "Sanitation", "Saneamiento"],
  simComp_emprego_renda: ["Emprego e renda", "Jobs and income", "Empleo e ingresos"],
  simComp_crescimento_economico: ["Crescimento econômico", "Economic growth", "Crecimiento económico"],
  simComp_produtividade: ["Produtividade", "Productivity", "Productividad"],
  simComp_sustentabilidade_fiscal: ["Contas em dia", "Sound finances", "Cuentas en orden"],
  simComp_capacidade_investimento: ["Capacidade de investir", "Capacity to invest", "Capacidad de invertir"],
  simComp_reducao_pobreza: ["Redução da pobreza", "Poverty reduction", "Reducción de la pobreza"],
  simPending: ["Imprevisto no mês {m}", "Surprise in month {m}", "Imprevisto en el mes {m}"],
  simPendingHint: [
    "Escolha a resposta até o próximo mês. Sem resposta, vale a primeira opção.",
    "Pick your answer before next month. With no answer, the first option applies.",
    "Elige la respuesta antes del próximo mes. Sin respuesta, vale la primera opción.",
  ],
  simDefault: ["Padrão", "Default", "Predeterminada"],
  simChosen: ["Sua resposta", "Your answer", "Tu respuesta"],
  simEv_enchente: ["Enchente", "Flood", "Inundación"],
  simEv_queda_repasse: ["Queda no repasse federal", "Federal transfer drop", "Caída de la transferencia federal"],
  simEv_greve_professores: ["Greve de professores", "Teachers' strike", "Huelga de profesores"],
  simEv_surto_dengue: ["Surto de dengue", "Dengue outbreak", "Brote de dengue"],
  simEv_crise_economica: ["Crise econômica", "Economic crisis", "Crisis económica"],
  simEv_fabrica_nova: ["Fábrica quer se instalar", "A factory wants to move in", "Una fábrica quiere instalarse"],
  simEv_onda_violencia: ["Onda de violência", "Wave of violence", "Ola de violencia"],
  simEv_seca: ["Seca", "Drought", "Sequía"],
  simEv_verba_extra: ["Verba extra", "Extra funds", "Fondos extra"],
  simEv_escandalo_contrato: ["Escândalo em contrato", "Contract scandal", "Escándalo en un contrato"],
  simEvOpt_enchente_adiar: ["Adiar a reconstrução", "Delay rebuilding", "Postergar la reconstrucción"],
  simEvOpt_enchente_reconstruir: ["Reconstruir já", "Rebuild now", "Reconstruir ya"],
  simEvOpt_queda_repasse_absorver: ["Absorver no caixa", "Absorb it in the budget", "Absorberlo en la caja"],
  simEvOpt_queda_repasse_endividar: ["Pegar empréstimo", "Take a loan", "Pedir un préstamo"],
  simEvOpt_greve_professores_negociar: ["Negociar sem reajuste", "Negotiate without a raise", "Negociar sin aumento"],
  simEvOpt_greve_professores_reajuste: ["Dar reajuste", "Give a raise", "Dar aumento"],
  simEvOpt_surto_dengue_nada: ["Não fazer nada", "Do nothing", "No hacer nada"],
  simEvOpt_surto_dengue_mutirao: ["Mutirão contra o mosquito", "Anti-mosquito task force", "Operativo contra el mosquito"],
  simEvOpt_crise_economica_austeridade: ["Apertar o cinto", "Tighten the belt", "Apretarse el cinturón"],
  simEvOpt_crise_economica_estimulo: ["Estimular a economia", "Stimulate the economy", "Estimular la economía"],
  simEvOpt_fabrica_nova_recusar: ["Recusar", "Turn it down", "Rechazar"],
  simEvOpt_fabrica_nova_incentivar: ["Dar incentivo", "Offer incentives", "Dar incentivos"],
  simEvOpt_onda_violencia_nada: ["Não fazer nada", "Do nothing", "No hacer nada"],
  simEvOpt_onda_violencia_forca_tarefa: ["Força-tarefa", "Task force", "Fuerza de tarea"],
  simEvOpt_seca_nada: ["Não fazer nada", "Do nothing", "No hacer nada"],
  simEvOpt_seca_carro_pipa: ["Carros-pipa", "Water trucks", "Camiones cisterna"],
  simEvOpt_verba_extra_caixa: ["Guardar no caixa", "Keep it in the budget", "Guardarlo en la caja"],
  simEvOpt_verba_extra_obras: ["Gastar em obras", "Spend it on public works", "Gastarlo en obras"],
  simEvOpt_escandalo_contrato_ignorar: ["Abafar", "Cover it up", "Encubrirlo"],
  simEvOpt_escandalo_contrato_auditoria: ["Mandar auditar", "Order an audit", "Ordenar una auditoría"],
  simOptCost: ["custa R$ {v}/hab", "costs R$ {v}/resident", "cuesta R$ {v}/hab"],
  simOptCashIn: ["entra R$ {v}/hab", "brings in R$ {v}/resident", "entran R$ {v}/hab"],
  simOptDebt: ["dívida + R$ {v}/hab", "debt + R$ {v}/resident", "deuda + R$ {v}/hab"],
  simOptPenalty: ["−{v} pontos", "−{v} points", "−{v} puntos"],
  simOptNothing: ["sem efeito imediato", "no immediate effect", "sin efecto inmediato"],
  simBudget: ["Orçamento (% da receita)", "Budget (% of revenue)", "Presupuesto (% de los ingresos)"],
  simRevenue: ["Receita do retrato", "Snapshot revenue", "Ingresos de la foto"],
  simYear: ["ano", "year", "año"],
  simLegendPortrait: ["retrato da cidade", "city snapshot", "foto de la ciudad"],
  simLegendFloor: ["piso", "floor", "piso"],
  simEnv_educacao: ["Educação", "Education", "Educación"],
  simEnv_saude: ["Saúde", "Health", "Salud"],
  simEnv_saneamento: ["Saneamento", "Sanitation", "Saneamiento"],
  simEnv_seguranca: ["Segurança", "Public safety", "Seguridad"],
  simEnv_transporte: ["Transporte", "Transport", "Transporte"],
  simEnv_assistencia: ["Assistência social", "Social assistance", "Asistencia social"],
  simEnv_economia: ["Desenvolvimento econômico", "Economic development", "Desarrollo económico"],
  simEnv_obras: ["Obras e investimento", "Public works and investment", "Obras e inversión"],
  simEnv_maquina: ["Máquina pública", "Government machine", "Maquinaria pública"],
  simEstimated: ["estimado", "estimated", "estimado"],
  simPortrait: ["retrato", "snapshot", "foto"],
  simFloorHint: [
    "Piso: {p}% (o menor entre a lei e o retrato). Abaixo dele, 1 ponto de penalidade por mês.",
    "Floor: {p}% (the lower of the law and the snapshot). Below it, 1 penalty point per month.",
    "Piso: {p}% (el menor entre la ley y la foto). Por debajo, 1 punto de penalización por mes.",
  ],
  simMaqLow: [
    "Abaixo de 70% do retrato, a prefeitura perde fôlego: os efeitos positivos rendem 70%.",
    "Below 70% of the snapshot, city hall runs out of steam: positive effects yield 70%.",
    "Por debajo del 70% de la foto, la alcaldía pierde fuerza: los efectos positivos rinden 70%.",
  ],
  simMaqHint: [
    "Mínimo de {p}% (metade do retrato). Abaixo de {e}% os efeitos positivos rendem 70%.",
    "Minimum {p}% (half the snapshot). Below {e}% positive effects yield 70%.",
    "Mínimo de {p}% (la mitad de la foto). Por debajo de {e}% los efectos positivos rinden 70%.",
  ],
  simTotal: ["Total", "Total", "Total"],
  simTotalHint: [
    "Acima de 100% a cidade gasta mais do que arrecada: o déficit cresce e a dívida também.",
    "Above 100% the city spends more than it takes in: the deficit grows and so does the debt.",
    "Por encima del 100% la ciudad gasta más de lo que recauda: crece el déficit y también la deuda.",
  ],
  simTax: ["IPTU e ISS", "Property and service taxes", "Impuestos inmobiliario y de servicios"],
  simTaxHint: [
    "Subir a alíquota arrecada mais, mas freia um pouco a economia. Baixar faz o contrário.",
    "Raising the rate collects more but slows the economy a little. Lowering it does the opposite.",
    "Subir la alícuota recauda más, pero frena un poco la economía. Bajarla hace lo contrario.",
  ],
  simErrTotal: ["O orçamento passa de 110% da receita.", "The budget exceeds 110% of revenue.", "El presupuesto supera el 110% de los ingresos."],
  simErrMaquina: [
    "A máquina pública não pode cair abaixo da metade do retrato.",
    "The government machine can't fall below half of the snapshot.",
    "La maquinaria pública no puede caer por debajo de la mitad de la foto.",
  ],
  simPrograms: ["Programas", "Programs", "Programas"],
  simProg_creche_mutirao: ["Mutirão de creches", "Daycare drive", "Operativo de guarderías"],
  simProgDesc_creche_mutirao: ["Abre vagas de creche em seis meses de obra.", "Opens daycare places after six months of works.", "Abre plazas de guardería en seis meses de obra."],
  simProg_busca_ativa: ["Busca ativa escolar", "School outreach", "Búsqueda activa escolar"],
  simProgDesc_busca_ativa: ["Equipes vão atrás de quem largou a escola.", "Teams go after students who dropped out.", "Equipos van tras quienes dejaron la escuela."],
  simProg_saude_familia: ["Saúde da Família", "Family Health", "Salud de la Familia"],
  simProgDesc_saude_familia: ["Mais equipes de atenção básica nos bairros.", "More primary care teams in the neighborhoods.", "Más equipos de atención primaria en los barrios."],
  simProg_concessao_esgoto: ["Concessão do esgoto", "Sewage concession", "Concesión del alcantarillado"],
  simProgDesc_concessao_esgoto: [
    "Uma empresa assume o esgoto e paga outorga à prefeitura.",
    "A company takes over sewage and pays a concession fee to the city.",
    "Una empresa asume el alcantarillado y paga un canon a la alcaldía.",
  ],
  simProg_guarda_iluminacao: ["Guarda + iluminação", "Guards + street lighting", "Guardia + alumbrado"],
  simProgDesc_guarda_iluminacao: [
    "Guarda municipal nas ruas e luz nos pontos escuros.",
    "Municipal guards on the streets and light in the dark spots.",
    "Guardia municipal en las calles y luz en los puntos oscuros.",
  ],
  simProg_corredor_onibus: ["Corredor de ônibus", "Bus lane", "Carril de autobús"],
  simProgDesc_corredor_onibus: [
    "Obra longa que encurta a viagem e ajuda a economia.",
    "A long project that shortens commutes and helps the economy.",
    "Obra larga que acorta el viaje y ayuda a la economía.",
  ],
  simProg_incentivo_iss: ["Incentivo de ISS", "Service-tax incentive", "Incentivo del impuesto de servicios"],
  simProgDesc_incentivo_iss: [
    "Desconto de ISS para atrair empresas: arrecada menos, emprega mais.",
    "Service-tax discount to attract companies: collects less, employs more.",
    "Descuento del impuesto de servicios para atraer empresas: recauda menos, emplea más.",
  ],
  simProg_regularizacao: ["Regularização fundiária", "Land titling", "Regularización de tierras"],
  simProgDesc_regularizacao: [
    "Dá escritura a quem mora em área irregular; arrecada IPTU depois.",
    "Gives deeds to people living in irregular areas; collects property tax later.",
    "Da escrituras a quien vive en zonas irregulares; recauda impuesto inmobiliario después.",
  ],
  simOn: ["Ligado", "On", "Activo"],
  simOff: ["Desligado", "Off", "Inactivo"],
  simSetup: ["Implantação", "Setup", "Implantación"],
  simSetupVal: ["R$ {v}/hab em {m} meses", "R$ {v}/resident over {m} months", "R$ {v}/hab en {m} meses"],
  simUpkeep: ["Manutenção", "Upkeep", "Mantenimiento"],
  simUpkeepVal: ["R$ {v}/hab por mês", "R$ {v}/resident per month", "R$ {v}/hab por mes"],
  simCashIn: ["Entrada no caixa", "Cash in", "Ingreso en caja"],
  simOwnRevenue: ["Arrecadação própria", "Own revenue", "Recaudación propia"],
  simEffectVal: [
    "+{b} faixa, começa em {l} meses e chega inteiro em {r}",
    "+{b} band, starts in {l} months and is fully in by {r}",
    "+{b} franja, empieza en {l} meses y llega completo en {r}",
  ],
  simRunningSince: ["Rodando desde o mês {m}", "Running since month {m}", "Activo desde el mes {m}"],
  simStoppedAt: [
    "Desligado no mês {m} (o efeito decai devagar)",
    "Turned off in month {m} (the effect fades slowly)",
    "Apagado en el mes {m} (el efecto decae despacio)",
  ],
  simSaved: [
    "Decisões salvas. Valem a partir do próximo mês.",
    "Decisions saved. They apply from next month.",
    "Decisiones guardadas. Valen a partir del próximo mes.",
  ],
  simDirty: [
    "Você mudou o plano. Salve para valer a partir do próximo mês.",
    "You changed the plan. Save it to apply from next month.",
    "Cambiaste el plan. Guárdalo para que valga desde el próximo mes.",
  ],
  simClean: ["Plano salvo. O relógio joga os meses com ele.", "Plan saved. The clock plays the months with it.", "Plan guardado. El reloj juega los meses con él."],
  simUndo: ["Desfazer", "Undo", "Deshacer"],
  simSave: ["Salvar decisões", "Save decisions", "Guardar decisiones"],
  simIndicators: ["Indicadores: retrato × agora", "Indicators: snapshot × now", "Indicadores: foto × ahora"],
  simNoIndicators: [
    "A cidade não tem indicadores com regra para andar no jogo.",
    "The city has no rule-based indicators to move in the game.",
    "La ciudad no tiene indicadores con regla que se muevan en el juego.",
  ],
  simNow: ["agora", "now", "ahora"],
  simHistory: ["Imprevistos da temporada", "This season's surprises", "Imprevistos de la temporada"],
  simNoEvents: ["Nenhum ainda.", "None yet.", "Ninguno todavía."],
  simPenalties: ["Penalidades", "Penalties", "Penalizaciones"],
  simNoPenalties: ["Nenhuma. As contas estão dentro dos limites.", "None. The books are within limits.", "Ninguna. Las cuentas están dentro de los límites."],
  simPen_piso_educacao: ["Educação abaixo do piso", "Education below the floor", "Educación por debajo del piso"],
  simPen_piso_saude: ["Saúde abaixo do piso", "Health below the floor", "Salud por debajo del piso"],
  simPen_pessoal_rcl: ["Folha acima do limite", "Payroll above the limit", "Nómina por encima del límite"],
  simPen_deficit: ["Déficit acima do limite", "Deficit above the limit", "Déficit por encima del límite"],
  simPen_imprevisto: ["Escândalo abafado", "Scandal covered up", "Escándalo encubierto"],
  simPenaltiesHint: [
    "1 ponto por mês fora do limite: piso de educação e saúde, folha de pessoal e déficit.",
    "1 point per month outside the limit: education and health floors, payroll and deficit.",
    "1 punto por mes fuera del límite: piso de educación y salud, nómina y déficit.",
  ],
  simModel: ["Tabela pública do modelo", "Public model table", "Tabla pública del modelo"],
  simModelHint: [
    "Cada linha: quanto gasto extra acumulado (R$ por habitante) move o indicador uma faixa, e com quantos meses de atraso.",
    "Each row: how much accumulated extra spending (R$ per resident) moves the indicator one band, and with how many months of delay.",
    "Cada fila: cuánto gasto extra acumulado (R$ por habitante) mueve el indicador una franja, y con cuántos meses de retraso.",
  ],
  simModelEnvelope: ["Envelope", "Envelope", "Partida"],
  simModelIndicator: ["Indicador", "Indicator", "Indicador"],
  simModelPerBand: ["R$/hab por faixa", "R$/resident per band", "R$/hab por franja"],
  simModelLag: ["Atraso", "Delay", "Retraso"],
  simMonthsShort: ["meses", "months", "meses"],
  simCalibration: [
    "Versão inicial de jogo, ainda NÃO calibrada com séries reais: as ordens de grandeza foram escolhidas para que +10% de gasto sustentado por 2 anos mova cerca de 1/3 de faixa.",
    "Initial game version, NOT yet calibrated against real series: magnitudes were chosen so that +10% spending sustained for 2 years moves about 1/3 of a band.",
    "Versión inicial del juego, aún NO calibrada con series reales: los órdenes de magnitud se eligieron para que +10% de gasto sostenido 2 años mueva cerca de 1/3 de franja.",
  ],
  simModelJson: ["Ver o modelo inteiro (JSON)", "See the whole model (JSON)", "Ver el modelo completo (JSON)"],
  simAudit: ["Selo de auditoria", "Audit seal", "Sello de auditoría"],
  // Simulador 3D (cidade navegável, flag politics_sim_3d)
  sim3dTitle: ["Simulador de Governo", "Government Simulator", "Simulador de Gobierno"],
  sim3dSubtitle: ["Da Prefeitura à Presidência", "From City Hall to the Presidency", "De la Alcaldía a la Presidencia"],
  sim3dCanvasAria: ["Cidade 3D do Simulador de Governo", "3D city of the Government Simulator", "Ciudad 3D del Simulador de Gobierno"],
  sim3dLoading: ["Montando a cidade…", "Building the city…", "Armando la ciudad…"],
  sim3dNoWebgl: [
    "Seu aparelho não conseguiu abrir a cidade em 3D. O jogo inteiro funciona no modo lista.",
    "Your device couldn't open the 3D city. The whole game works in list mode.",
    "Tu dispositivo no pudo abrir la ciudad en 3D. Todo el juego funciona en modo lista.",
  ],
  sim3dListMode: ["Modo lista", "List mode", "Modo lista"],
  sim3dPlaces: ["Locais", "Places", "Lugares"],
  sim3dPanorama: ["Panorama", "Overview", "Panorama"],
  sim3dMonth: ["Mês", "Month", "Mes"],
  sim3dTreasury: ["Caixa", "Treasury", "Caja"],
  sim3dPopularity: ["Popularidade", "Popularity", "Popularidad"],
  sim3dTrust: ["Confiança", "Trust", "Confianza"],
  sim3dRank: ["Ranking", "Ranking", "Ranking"],
  sim3dPending: ["Resultados pendentes", "Pending results", "Resultados pendientes"],
  sim3dAlerts: ["Alertas", "Alerts", "Alertas"],
  sim3dPrototype: [
    "Protótipo: prédios em código, arte final em produção",
    "Prototype: buildings made in code, final art in production",
    "Prototipo: edificios hechos en código, arte final en producción",
  ],
  sim3dB_prefeitura: ["Prefeitura", "City Hall", "Alcaldía"],
  sim3dB_hospital: ["Hospital", "Hospital", "Hospital"],
  sim3dB_escola: ["Escola", "School", "Escuela"],
  sim3dB_legislativo: ["Câmara Municipal", "City Council", "Concejo Municipal"],
  sim3dB_praca: ["Praça", "Square", "Plaza"],
  sim3dB_bairros: ["Bairros", "Neighborhoods", "Barrios"],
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

/** Valores que MUDARAM (o merge normal só acrescenta chave nova). */
const OVERRIDE = {
  Politica: {
    pillSimuladorAria: [
      "Simulador de Governo: governe uma cópia da sua cidade",
      "Government Simulator: govern a copy of your city",
      "Simulador de Gobierno: gobierna una copia de tu ciudad",
    ],
  },
};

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

  for (const [ns, keys] of Object.entries(OVERRIDE)) {
    for (const [key, values] of Object.entries(keys)) {
      if (dict[ns][key] !== values[i]) {
        dict[ns][key] = values[i];
        added++;
      }
    }
  }

  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n", "utf8");
  console.log(`[i18n] ${locale} atualizado`);
}

console.log(`[i18n] ${added} chave(s) adicionada(s).`);
