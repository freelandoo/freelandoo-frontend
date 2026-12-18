// Vitrine 3D dos personagens à venda (11/12/2026): cards girando, pedestal no Coliseu e RA na câmera com o
// botão holograma ↔ textura. Fill-if-absent no MeuMundo; OVERRIDE só nas chaves de OVER. Idempotente.
// node <script> [pasta dos dicionários]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")
const LOCALES = ["pt-BR", "en", "es"]

const MM = {
  cshelfOpen: ["Ver {name} no pedestal", "See {name} on the pedestal", "Ver a {name} en el pedestal"],
  cshelfDrag: ["Arraste para girar", "Drag to spin", "Arrastra para girar"],
  cshelfBack: ["Voltar à vitrine", "Back to the showcase", "Volver a la vitrina"],
  cshelfNo3d: ["Não deu para abrir o 3D neste aparelho.", "Couldn't open 3D on this device.", "No se pudo abrir el 3D en este dispositivo."],
  cshelfAr: ["Ver na RA", "View in AR", "Ver en RA"],
  cshelfArTag: ["Realidade aumentada", "Augmented reality", "Realidad aumentada"],
  cshelfClose: ["Fechar", "Close", "Cerrar"],
  cshelfNoCamera: ["Câmera indisponível: veja o holograma aqui.", "Camera unavailable: see the hologram here.", "Cámara no disponible: mira el holograma aquí."],
  cshelfOpening: ["Abrindo a câmera…", "Opening the camera…", "Abriendo la cámara…"],
  cshelfShowTexture: ["Ver com textura", "Show with texture", "Ver con textura"],
  cshelfShowHolo: ["Ver como holograma", "Show as hologram", "Ver como holograma"],
}
const OVER = {}

LOCALES.forEach((loc, i) => {
  const file = path.join(DIR, `${loc}.json`)
  const dict = JSON.parse(fs.readFileSync(file, "utf8"))
  let added = 0
  const ns = (dict.MeuMundo = dict.MeuMundo || {})
  for (const [k, v] of Object.entries(MM)) {
    if (!(k in ns) || (OVER.MeuMundo && OVER.MeuMundo.includes(k) && ns[k] !== v[i])) { ns[k] = v[i]; added++ }
  }
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n")
  console.log(`${loc}: +${added}`)
})
