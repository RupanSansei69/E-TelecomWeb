import { createKameReadClient } from "../src/lib/kame/read-client.mjs";

// Mostrar estructura, nunca valores de artículos, existencias, clientes o tokens.
// Solo se consulta un SKU y una bodega; sin escrituras ni volcado de inventario.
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
const [sku, bodega] = process.argv.slice(2);
if (!sku?.trim() || !bodega?.trim()) {
  console.error('Uso: node --env-file=.env scripts/kame-probe.mjs "SKU_REAL" "BODEGA_REAL"');
  process.exitCode = 1;
} else {
  const client = createKameReadClient();
  for (const [name, query] of [
    ["getListArticulo", () => client.getArticulo(sku)],
    ["getStockArticuloByBodega", () => client.getStockArticuloByBodega(sku, bodega)]
  ]) {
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
