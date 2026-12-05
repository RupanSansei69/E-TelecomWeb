import { createKameAuth } from "./auth.mjs";

// Consultas GET documentadas por Kame. Solo servidor; no exponer respuestas crudas.
const BASE = "https://api.kameone.cl/api/";
export class KameReadError extends Error {
  constructor(code, status) { super(code); this.name = "KameReadError"; this.code = code; this.status = status; }
}
function required(value) {
  if (typeof value !== "string" || !value.trim() || value.length > 250 || /[\u0000-\u001f]/.test(value)) {
    throw new KameReadError("KAME_INVALID_PARAMETER");
  }
  return value.trim();
}
function segment(value) {
  const clean = required(value);
  if (clean === "." || clean === ".." || /[/\\]/.test(clean)) throw new KameReadError("KAME_INVALID_PARAMETER");
  return encodeURIComponent(clean);
}
export function createKameReadClient({ env = process.env, fetchImpl = globalThis.fetch,
  auth = createKameAuth({ env, fetchImpl }) } = {}) {
  async function get(path, params) {
    const url = new URL(path, BASE);
    for (const [key, value] of Object.entries(params ?? {})) url.searchParams.set(key, value);
    async function request() {
      const token = await auth.getToken();
      try {
        return await fetchImpl(url.toString(), {
          method: "GET", redirect: "error",
          headers: { Authorization: "Bearer " + token, Accept: "application/json" },
          signal: AbortSignal.timeout(15000)
        });
      } catch { throw new KameReadError("KAME_READ_UNREACHABLE"); }
    }
    let response = await request();
    if (response.status === 401) {
      auth.invalidate();
      response = await request();
    }
    if (!response.ok) throw new KameReadError("KAME_READ_HTTP_ERROR", response.status);
    let result;
    try { result = await response.json(); }
    catch { throw new KameReadError("KAME_READ_INVALID_JSON"); }
    return result; // Esquema aún no verificado. No interpretar como datos comerciales.
  }
  return {
    getArticulo: sku => get("Maestro/getListArticulo", { Sku: required(sku) }),
    getArticuloByDescripcion: descripcion => get("Maestro/getListArticulo", { descripcion: required(descripcion) }),
    getStockArticuloByBodega: (sku, bodega) => get("Inventario/getStockArticuloByBodega/" + segment(sku) + "/" + segment(bodega)),
    getStock: () => get("Inventario/getStock"),
    getStockBodega: bodega => get("Inventario/getStockBodega/" + segment(bodega)),
    getFicha: rut => get("Maestro/getListFicha", { rut: required(rut) })
  };
}
