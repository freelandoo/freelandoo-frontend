// Tailwind procura as classes a partir da raiz do repositório: a Política mora em ../app/(header-only)/politica e ../features/simulador-3d.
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
