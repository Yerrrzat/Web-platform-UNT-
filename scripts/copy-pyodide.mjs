// Copies the Python runtime (Pyodide) from node_modules to public/pyodide, so the site serves it itself:
// no external CDN, works on a Kazakh hosting and in school networks. Runs after npm install and before dev/build.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";

const from = path.join("node_modules", "pyodide");
const to = path.join("public", "pyodide");
const files = ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"];

if (!existsSync(from)) {
  console.warn("pyodide is not installed; the Python panel will not work");
  process.exit(0);
}
mkdirSync(to, { recursive: true });
for (const f of files) copyFileSync(path.join(from, f), path.join(to, f));
console.log(`pyodide copied to ${to}`);
