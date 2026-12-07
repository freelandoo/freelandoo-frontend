// Meu Mundo 3D — 07/12: escolha JOVEM/ADULTO só de administrador (features/meu-mundo/ui/clan/admin-age-pick.tsx).
// Namespace "MeuMundo". Idempotente: preenche o que falta; OVERRIDE troca valor que mudou.
// Rodar: node scripts/i18n-meu-mundo-idade-admin-merge.js
const fs = require("fs")
const path = require("path")

const dir = path.join(__dirname, "..", "messages")

const KEYS = {
  ageAdminLabel: ["Idade (teste de admin)", "Age (admin test)", "Edad (prueba de admin)"],
  ageAdminTag: ["ADM", "ADM", "ADM"],
  ageYoung: ["Jovem", "Young", "Joven"],
  ageAdult: ["Adulto", "Adult", "Adulto"],
  ageNowAdult: ["Agora ele é adulto.", "They are an adult now.", "Ahora es adulto."],
  ageNowYoung: ["Agora ele é jovem.", "They are young now.", "Ahora es joven."],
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
