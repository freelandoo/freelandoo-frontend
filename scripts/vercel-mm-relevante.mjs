#!/usr/bin/env node
// Ignored Build Step (site principal e politica): a mudança em features/meu-mundo afeta ESTE site?
// Uso: node scripts/vercel-mm-relevante.mjs <BASE> [HEAD]   — sai 1 = afeta (monta), 0 = não afeta (pode pular).
//
// O jogo é servido pela zona mundo/; fora dela o site usa só alguns pedaços do Meu Mundo (dados, venda de
// personagens, logo, decodificadores do simulador). Aqui achamos esses pedaços seguindo os imports: as
// "raízes" são os imports para features/meu-mundo vindos de qualquer arquivo de fora (menos mundo/), e
// daí todos os arquivos do Meu Mundo que eles puxam, direta ou indiretamente. Só mudança num desses monta.
// Na dúvida (git falhou, import que não dá para resolver), monta.
import { execFileSync } from "node:child_process"
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { dirname, join, normalize } from "node:path"

const MM = "features/meu-mundo"
const BASE = process.argv[2]
const HEAD = process.argv[3] || "HEAD"
const SKIP_DIRS = new Set(["node_modules", ".next", ".git", ".vercel", "docs", "e2e", "public", "scripts", "mundo", MM])
const CODE = /\.(ts|tsx|js|jsx|mjs|cjs)$/
const EXTS = ["", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".json", "/index.ts", "/index.tsx", "/index.js"]
// import x from "a" · export * from "a" · import("a") · require("a") · import "a"
const SPEC = /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|^\s*import\s+)["'`]([^"'`]+)["'`]/gm

const posix = (p) => normalize(p).split("\\").join("/")

let changed
try {
  changed = execFileSync("git", ["diff", "--name-only", BASE, HEAD, "--", MM], { encoding: "utf8" }).split("\n").filter(Boolean)
} catch {
  process.exit(1)
}
if (!changed.length) process.exit(0)

function resolveSpec(from, spec) {
  let p
  if (spec.startsWith("@/")) p = spec.slice(2)
  else if (spec.startsWith(".")) p = posix(join(dirname(from), spec))
  else return null // pacote do npm
  for (const e of EXTS) {
    const f = p + e
    if (existsSync(f) && statSync(f).isFile()) return posix(f)
  }
  return undefined // não achou
}

function specs(file) {
  let src
  try {
    src = readFileSync(file, "utf8")
  } catch {
    return []
  }
  const out = []
  for (const m of src.matchAll(SPEC)) if (!m[1].includes("${")) out.push(m[1])
  return out
}

// 1) raízes: arquivos do Meu Mundo importados de fora
const closure = new Set()
const queue = []
let unsure = false
function add(f) {
  if (f && f.startsWith(MM + "/") && !closure.has(f)) {
    closure.add(f)
    queue.push(f)
  }
}
function walk(dir) {
  for (const name of readdirSync(dir || ".")) {
    const rel = dir ? `${dir}/${name}` : name
    if (SKIP_DIRS.has(rel) || SKIP_DIRS.has(name)) continue
    const st = statSync(rel)
    if (st.isDirectory()) walk(rel)
    else if (CODE.test(name)) {
      for (const s of specs(rel)) {
        if (!s.includes("meu-mundo")) continue
        const f = resolveSpec(rel, s)
        if (f === undefined && s.includes(MM)) { unsure = true; if (process.env.MM_DEBUG) console.log("sem resolver:", rel, s) }
        add(f)
      }
    }
  }
}
walk("")
// 2) o que essas raízes puxam dentro do Meu Mundo
while (queue.length) {
  const f = queue.shift()
  if (!CODE.test(f)) continue
  for (const s of specs(f)) {
    const r = resolveSpec(f, s)
    if (r === undefined) { unsure = true; if (process.env.MM_DEBUG) console.log("sem resolver:", f, s) }
    add(r)
  }
}

const hit = changed.filter((f) => closure.has(f))
if (process.env.MM_DEBUG) console.log(`meu-mundo usado fora da zona: ${closure.size} arquivos; mudaram ${changed.length}; afetam: ${hit.join(", ") || "nenhum"}${unsure ? " (import sem resolver)" : ""}`)
process.exit(hit.length || (unsure && process.env.MM_STRICT) ? 1 : 0)
