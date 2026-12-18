// Tailwind procura as classes a partir da raiz do repositório: Esportes moram em ../app/(header-only)/{esportes,academias,academia}.
import path from "node:path"
import { fileURLToPath } from "node:url"

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

/** @type {import('postcss-load-config').Config} */
const config = {
  plugins: {
    "@tailwindcss/postcss": { base: raiz },
  },
}

export default config
