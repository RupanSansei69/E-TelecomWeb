import { readFileSync } from "node:fs";

const catalog = JSON.parse(readFileSync(new URL("../src/data/productos.json", import.meta.url), "utf8"));
const mapping = JSON.parse(readFileSync(new URL("../src/data/kame-skus.json", import.meta.url), "utf8"));
const ids = new Set(catalog.map(p => p.id));
const seen = new Set();
let invalid = 0;
for (const [id, sku] of Object.entries(mapping)) {
  if (!ids.has(id) || typeof sku !== "string" || !sku.trim() || sku !== sku.trim() || seen.has(sku)) {
    console.error("Asignación inválida o duplicada:", id);
    invalid++;
  }
  seen.add(sku);
}
const missing = catalog.filter(p => !Object.hasOwn(mapping, p.id));
console.log("Productos del catálogo:", catalog.length);
console.log("Sin SKU Kame:", missing.length);
console.log("Asignaciones inválidas:", invalid);
for (const p of missing) console.log(p.id + " | " + p.nombre);
if (missing.length || invalid) process.exitCode = 1;
