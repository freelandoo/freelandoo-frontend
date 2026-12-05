// Meu Mundo (05/12/2026): a TELA DE INÍCIO (features/meu-mundo/ui/opening/start-*.tsx) —
// Entrar no jogo, Laboratório (escolher o personagem) e Configurações (gráficos, som, controles,
// idioma), que saíram da gaveta do jogo; na gaveta ficou "Tela de início".
// Idempotente (fill-if-absent). node <script> [pasta dos dicionários]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

const T = {
  "pt-BR": {
    stEnter: "Entrar no jogo",
    stLab: "Laboratório",
    stSettings: "Configurações",
    stPlayingAs: "Jogando com",
    stLabSub: "Escolha com quem você quer jogar.",
    stLabNow: "Agora você joga com {name}.",
    stLabPlaying: "Jogando",
    stLabOnlyOne: "Você tem um personagem só. Os outros chegam por mistura, fragmentos e prêmios, no Laboratório de Criogenia do jogo.",
    stLabAdminAll: "Todos os personagens (teste de admin)",
    stLabAdminHow: "Tocar cria o personagem e já troca para ele; o de agora vai para a cápsula.",
    stQualityLead: "Mais qualidade deixa o mundo mais bonito; menos deixa o celular mais leve e frio.",
    stQualityAuto: "No automático, este aparelho está em: {tier}.",
    stQualityWhen: "A mudança vale quando o mundo abrir.",
    stMute: "Som do jogo",
    stVolMaster: "Volume geral",
    stVolMusic: "Música",
    stVolSfx: "Efeitos e golpes",
    stVolAmbience: "Ambiente",
    stCtlTouch: "No celular",
    stCtlPc: "No computador",
    menuTitle: "Tela de início",
    menuTitleHint: "Configurações, laboratório e sair",
  },
  en: {
    stEnter: "Enter the game",
    stLab: "Laboratory",
    stSettings: "Settings",
    stPlayingAs: "Playing as",
    stLabSub: "Choose who you want to play with.",
    stLabNow: "You are now playing as {name}.",
    stLabPlaying: "Playing",
    stLabOnlyOne: "You only have one character. Others come from mixing, fragments and rewards, at the game's Cryogenics Lab.",
    stLabAdminAll: "All characters (admin test)",
    stLabAdminHow: "Tapping creates the character and switches to it; the current one goes to the capsule.",
    stQualityLead: "Higher quality makes the world prettier; lower keeps your phone lighter and cooler.",
    stQualityAuto: "On automatic, this device is running at: {tier}.",
    stQualityWhen: "The change applies when the world opens.",
    stMute: "Game sound",
    stVolMaster: "Master volume",
    stVolMusic: "Music",
    stVolSfx: "Effects and hits",
    stVolAmbience: "Ambience",
    stCtlTouch: "On mobile",
    stCtlPc: "On computer",
    menuTitle: "Start screen",
    menuTitleHint: "Settings, laboratory and exit",
  },
  es: {
    stEnter: "Entrar al juego",
    stLab: "Laboratorio",
    stSettings: "Configuración",
    stPlayingAs: "Jugando con",
    stLabSub: "Elige con quién quieres jugar.",
    stLabNow: "Ahora juegas con {name}.",
    stLabPlaying: "Jugando",
    stLabOnlyOne: "Tienes un solo personaje. Los demás llegan por mezcla, fragmentos y premios, en el Laboratorio de Criogenia del juego.",
    stLabAdminAll: "Todos los personajes (prueba de admin)",
    stLabAdminHow: "Tocar crea el personaje y cambia a él; el actual va a la cápsula.",
    stQualityLead: "Más calidad hace el mundo más bonito; menos deja el celular más ligero y fresco.",
    stQualityAuto: "En automático, este dispositivo está en: {tier}.",
    stQualityWhen: "El cambio se aplica cuando el mundo se abra.",
    stMute: "Sonido del juego",
    stVolMaster: "Volumen general",
    stVolMusic: "Música",
    stVolSfx: "Efectos y golpes",
    stVolAmbience: "Ambiente",
    stCtlTouch: "En el celular",
    stCtlPc: "En la computadora",
    menuTitle: "Pantalla de inicio",
    menuTitleHint: "Configuración, laboratorio y salir",
  },
}

for (const [lang, add] of Object.entries(T)) {
  const file = path.join(DIR, lang + ".json")
  const dict = JSON.parse(fs.readFileSync(file, "utf8"))
  const mm = dict.MeuMundo
  if (!mm) throw new Error("sem MeuMundo em " + lang)
  let n = 0
  for (const [k, v] of Object.entries(add)) if (!(k in mm)) { mm[k] = v; n++ }
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n")
  console.log(lang, "+" + n)
}
