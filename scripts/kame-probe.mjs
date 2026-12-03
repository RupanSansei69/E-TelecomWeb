import { createKameReadClient } from "../src/lib/kame/read-client.mjs";

// Mostrar estructura, nunca valores de artículos, existencias, clientes o tokens.
// Solo se consulta un artículo y opcionalmente una bodega; sin escrituras ni volcado de inventario.
function shape(value, depth = 0) {
  if (value === null) return "null";
  if (depth >= 6) return Array.isArray(value) ? "array" : typeof value;
  if (Array.isArray(value)) return { tipo: "array", ejemplo: value.length ? shape(value[0], depth + 1) : "vacio" };
  if (typeof value === "object") {
    const out = Object.create(null);
    for (const [key, child] of Object.entries(value).slice(0, 60)) {
      // No publicar claves que puedan contener identificadores dinámicos.
      if (!/^[a-zA-Z_][a-zA-Z_0-9]{0,59}$/.test(key) || /token|secret|password|clave|authorization/i.test(key)) continue;
      out[key] = shape(child, depth + 1);
    }
    return out;
  }
  return typeof value;
}
const args = process.argv.slice(2);
const byDescription = args[0] === "--descripcion";
if (byDescription) args.shift();
const [article, bodega] = args;
if (!article?.trim() || article.startsWith("--") || args.length > 2 || (bodega !== undefined && !bodega.trim())) {
  console.error('Uso: node --env-file=.env scripts/kame-probe.mjs "SKU_REAL" ["BODEGA_REAL"]');
  console.error('O: node --env-file=.env scripts/kame-probe.mjs --descripcion "DESCRIPCION_REAL"');
  process.exitCode = 1;
} else {
  const client = createKameReadClient();
  const queries = [["getListArticulo", () => byDescription ? client.getArticuloByDescripcion(article) : client.getArticulo(article)]];
  if (bodega) queries.push(["getStockArticuloByBodega", () => client.getStockArticuloByBodega(article, bodega)]);
  for (const [name, query] of queries) {
    try {
      const body = await query();
      console.log(name + ": respuesta HTTP exitosa; estructura no validada:");
      console.log(JSON.stringify(shape(body), null, 2));
    } catch (error) {
      console.error(name + ": " + (typeof error?.code === "string" && /^KAME_[A-Z_]+$/.test(error.code) ? error.code : "ERROR_INESPERADO"),
        Number.isInteger(error?.status) ? error.status : "");
      process.exitCode = 1;
    }
  }
}
