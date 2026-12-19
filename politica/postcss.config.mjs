// Tailwind procura as classes a partir da raiz do repositório: as páginas usam components/, hooks/ e lib/, fora desta pasta.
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
