// Namespace "Composer" — editor de música: gênero, trecho da foto (quadrado
// rosa) e linha do tempo do vídeo. Idempotente, fill-if-absent.
// Rodar: node scripts/i18n-audio-editor-merge.js
const fs = require("fs")
const path = require("path")

const dir = path.join(__dirname, "..", "messages")

const COMPOSER = {
  "audio.genre": ["Gênero","Genre","Género"],
  "audio.allGenres": ["Todos os gêneros","All genres","Todos los géneros"],
  "audio.duration": ["Duração","Length","Duración"],
  "audio.segment": ["Trecho da música","Song section","Fragmento de la canción"],
  "audio.segmentTrack": ["Faixa inteira — toque para levar o trecho","Whole song — tap to move the section","Canción entera — toca para mover el fragmento"],
  "audio.segmentHint": ["Arraste o quadrado rosa até a parte que você quer","Drag the pink box to the part you want","Arrastra el cuadro rosa hasta la parte que quieras"],
  "audio.playSegment": ["Ouvir o trecho","Play the section","Escuchar el fragmento"],
  "audio.playMix": ["Ouvir a trilha","Play the soundtrack","Escuchar la banda sonora"],
  "audio.videoTrack": ["Trilha do vídeo","Video soundtrack","Banda sonora del video"],
  "audio.videoHint": ["Arraste os trechos, puxe as pontas e corte no cursor","Drag the sections, pull the edges and cut at the cursor","Arrastra los fragmentos, tira de los bordes y corta en el cursor"],
  "audio.videoEmpty": ["Toque em Usar numa música para pôr na linha do tempo","Tap Use on a song to add it to the timeline","Toca Usar en una canción para ponerla en la línea de tiempo"],
  "audio.timeline": ["Linha do tempo do vídeo","Video timeline","Línea de tiempo del video"],
  "audio.split": ["Cortar","Cut","Cortar"],
  "audio.removeClip": ["Excluir trecho","Delete section","Eliminar fragmento"],
  "audio.whichPart": ["Qual parte da música toca","Which part of the song plays","Qué parte de la canción suena"],
  "audio.originalSound": ["Som original","Original sound","Sonido original"],
  "audio.useAgain": ["+ Trecho","+ Section","+ Fragmento"],
  "audio.tabAll": ["Biblioteca","Library","Biblioteca"],
  "audio.tabTop": ["Mais tocadas","Most played","Más escuchadas"],
  "audio.topHint": ["Top 10: as mais escolhidas nos posts e as que mais ganham visualizações.","Top 10: the songs most picked for posts and the ones getting the most views.","Top 10: las más elegidas en las publicaciones y las que más visualizaciones ganan."],
  "audio.topEmpty": ["Ainda ninguém postou com música. Seja o primeiro!","Nobody has posted with music yet. Be the first!","Todavía nadie publicó con música. ¡Sé el primero!"],
  "audio.topStats": ["{uses} posts · {views} visualizações","{uses} posts · {views} views","{uses} publicaciones · {views} visualizaciones"],
}

const GROUPS = { Composer: COMPOSER }

function load(file) {
  return JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"))
}
function save(file, obj) {
  fs.writeFileSync(path.join(dir, file), JSON.stringify(obj, null, 2) + "\n", "utf8")
}
function fill(target, ns, key, val) {
  if (!target[ns]) target[ns] = {}
  if (!(key in target[ns])) {
    target[ns][key] = val
    return 1
  }
  return 0
}

for (const [file, idx] of [["pt-BR.json", 0], ["en.json", 1], ["es.json", 2]]) {
  const d = load(file)
  let added = 0
  for (const [ns, group] of Object.entries(GROUPS)) {
    for (const [k, vals] of Object.entries(group)) added += fill(d, ns, k, vals[idx])
  }
  save(file, d)
  console.log(`${file}: +${added} chaves`)
}
