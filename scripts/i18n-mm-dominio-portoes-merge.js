// Meu Mundo 3D — portões dos Domínios no muro da cidade (03/12, pedido do Alex).
// Namespace "MeuMundo". Idempotente: preenche o que falta; OVERRIDE troca valor que mudou.
// Rodar: node scripts/i18n-mm-dominio-portoes-merge.js
const fs = require("fs")
const path = require("path")

const dir = path.join(__dirname, "..", "messages")

const KEYS = {
  domGateLockCrossing: [
    "Você não pode entrar. Vença {god}, o deus do Domínio {name}, antes.",
    "You can't enter. Defeat {god}, the god of the {name} Domain, first.",
    "No puedes entrar. Vence antes a {god}, el dios del Dominio {name}.",
  ],
  domGateLockTrainer: [
    "Você não pode entrar ainda: este portão abre no nível {n} do treinador.",
    "You can't enter yet: this gate opens at trainer level {n}.",
    "Todavía no puedes entrar: este portón se abre en el nivel {n} del entrenador.",
  ],
  domGateShut: ["Fechado", "Closed", "Cerrado"],
}


// valores que mudaram depois de publicados (vazio por enquanto)
const OVERRIDE = {}

const LOCALES = ["pt-BR", "en", "es"]
LOCALES.forEach((loc, i) => {
  const file = path.join(dir, `${loc}.json`)
  const dict = JSON.parse(fs.readFileSync(file, "utf8"))
  const ns = (dict.MeuMundo = dict.MeuMundo || {})
  let added = 0
  let changed = 0
  for (const [k, v] of Object.entries(KEYS)) {
    if (!(k in ns)) {
      ns[k] = v[i]
      added++
    }
  }
  for (const [k, v] of Object.entries(OVERRIDE)) {
    if (ns[k] !== v[i]) {
      ns[k] = v[i]
      changed++
    }
  }
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n")
  console.log(`${loc}: +${added} ~${changed}`)
})
