// ADM de repasses de academia — lista "Sincronização das academias" (separação PF5b/PF7):
// estado de cada academia e o botão "Sincronizar agora". Namespace "AdminAcademySync".
// Idempotente, fill-if-absent. Rodar: node scripts/i18n-admin-academy-sync-merge.js
const fs = require("fs")
const path = require("path")

const dir = path.join(__dirname, "..", "messages")

const KEYS = {
  title: ["Sincronização das academias", "Gym sync", "Sincronización de los gimnasios"],
  reload: ["Atualizar", "Refresh", "Actualizar"],
  autoOff: [
    "Sincronização automática desligada: cada academia só sincroniza quando alguém aperta \"Sincronizar agora\".",
    "Automatic sync is off: each gym only syncs when someone presses \"Sync now\".",
    "Sincronización automática desactivada: cada gimnasio solo se sincroniza cuando alguien pulsa \"Sincronizar ahora\".",
  ],
  empty: ["Nenhuma academia cadastrada.", "No gyms registered.", "No hay gimnasios registrados."],
  inactive: ["inativa", "inactive", "inactivo"],
  never: ["nunca", "never", "nunca"],
  lastSync: ["Última sincronização: {d}", "Last sync: {d}", "Última sincronización: {d}"],
  noApi: [
    "Sem endereço e chave da API do software da academia.",
    "No API address and key for the gym's software.",
    "Sin dirección ni clave de la API del software del gimnasio.",
  ],
  syncNow: ["Sincronizar agora", "Sync now", "Sincronizar ahora"],
  loadError: ["Erro ao carregar", "Couldn't load", "Error al cargar"],
  syncError: ["Falha na sincronização", "Sync failed", "Falló la sincronización"],
}

const LOCALES = ["pt-BR", "en", "es"]
let added = 0
for (const [i, locale] of LOCALES.entries()) {
  const file = path.join(dir, `${locale}.json`)
  const json = JSON.parse(fs.readFileSync(file, "utf8"))
  json.AdminAcademySync = json.AdminAcademySync || {}
  for (const [key, vals] of Object.entries(KEYS)) {
    if (json.AdminAcademySync[key] === undefined) {
      json.AdminAcademySync[key] = vals[i]
      added++
    }
  }
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + "\n")
}
console.log(`i18n admin academy sync: ${added} chaves adicionadas`)
