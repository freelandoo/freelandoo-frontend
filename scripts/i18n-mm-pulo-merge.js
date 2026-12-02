/* eslint-disable @typescript-eslint/no-require-imports */
// Merge idempotente — o PULO a pé no Meu Mundo (02/12): na cidade, nos bairros e nos Domínios.
//
// Pedido do Alex: "deixa o personagem poder pular na cidade, no bairro e nos domínios". No
// teclado o Espaço pula (interagir fica no E/Enter); no celular, botão ao lado do joystick.
// A ajuda ganha a linha nova (helpDesktop4/helpTouch4; as antigas ficam para quem ainda usa).
//
// ns `MeuMundo`, fill-if-absent. Uso: node scripts/i18n-mm-pulo-merge.js

const fs = require("fs");
const path = require("path");

const LOCALES = ["pt-BR", "en", "es"];
const DIR = path.join(__dirname, "..", "messages");

/** chave → [pt, en, es] — só entra se ainda não existir. */
const NEW_MM = {
  helpDesktop4: [
    "WASD ou setas: andar · Shift: corrida lenta · Espaço: pular · Arraste: girar a câmera · Roda: zoom · E: interagir · M: menu",
    "WASD or arrows: walk · Shift: slow jog · Space: jump · Drag: turn the camera · Wheel: zoom · E: interact · M: menu",
    "WASD o flechas: caminar · Shift: trote lento · Espacio: saltar · Arrastra: girar la cámara · Rueda: zoom · E: interactuar · M: menú",
  ],
  helpTouch4: [
    "Joystick: andar · Seta dupla: pular · Arraste a tela: girar a câmera · Botão: interagir · Puxe a aba da direita: menu",
    "Joystick: walk · Double arrow: jump · Drag the screen: turn the camera · Button: interact · Pull the right tab: menu",
    "Joystick: caminar · Flecha doble: saltar · Arrastra la pantalla: girar la cámara · Botón: interactuar · Tira de la pestaña derecha: menú",
  ],
};

let totalAdded = 0;
LOCALES.forEach((locale, idx) => {
  const file = path.join(DIR, `${locale}.json`);
  const dict = JSON.parse(fs.readFileSync(file, "utf8"));
  dict.MeuMundo = dict.MeuMundo || {};
  let added = 0;
  for (const [key, values] of Object.entries(NEW_MM)) {
    if (dict.MeuMundo[key] === undefined) {
      dict.MeuMundo[key] = values[idx];
      added += 1;
    }
  }
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n", "utf8");
  console.log(`${locale}: ${added} chaves adicionadas ao ns MeuMundo`);
  totalAdded += added;
});
console.log(`total: ${totalAdded}`);
