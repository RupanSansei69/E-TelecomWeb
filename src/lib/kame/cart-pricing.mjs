// Contrato interno de E-Telecom, NO es el formato de respuesta de Kame.
export const MAX_LINES = 100;
export const MAX_QUANTITY = 999;
const MAX_PRICE = 100000000;

export function validateCart(input, catalog) {
  if (!input || !Array.isArray(input.items) || input.items.length < 1 || input.items.length > MAX_LINES) {
    throw new Error("INVALID_CART");
  }
  const ids = new Set(catalog.map(p => p.id));
  const seen = new Set();
  return input.items.map(item => {
    if (!item || typeof item.id !== "string" || !ids.has(item.id) || seen.has(item.id) ||
        !Number.isInteger(item.cantidad) || item.cantidad < 1 || item.cantidad > MAX_QUANTITY) {
      throw new Error("INVALID_CART");
    }
    seen.add(item.id);
    return { id: item.id, cantidad: item.cantidad };
  });
}

// Proveedor normalizado: precioNeto en CLP entero, ivaBps (1900 = 19%),
// stockDisponible entero, habilitado booleano. Null significa sin datos.
// El proveedor real se agregará después de verificar el contrato del ERP.
export async function priceCart(items, lookup, source) {
  const lines = [];
  let neto = 0, iva = 0;
  for (const item of items) {
    const p = await lookup(item.id);
    if (!p || p.habilitado !== true) {
      lines.push({ ...item, estado: "sin_datos" });
      continue;
    }
    if (!Number.isSafeInteger(p.precioNeto) || p.precioNeto < 1 || p.precioNeto > MAX_PRICE ||
        !Number.isSafeInteger(p.stockDisponible) || p.stockDisponible < 0 ||
        ![0, 1900].includes(p.ivaBps) || p.moneda !== "CLP") {
      lines.push({ ...item, estado: "sin_datos" });
      continue;
    }
    const subtotal = p.precioNeto * item.cantidad;
    const impuesto = Math.round(subtotal * p.ivaBps / 10000);
    neto += subtotal;
    iva += impuesto;
    lines.push({ ...item, estado: p.stockDisponible >= item.cantidad ? "disponible" : "stock_insuficiente",
      precioNeto: p.precioNeto, stockDisponible: p.stockDisponible, subtotal, iva: impuesto });
  }
  const complete = lines.every(l => l.estado === "disponible");
  return { fuente: source, moneda: "CLP", validado: complete,
    compraHabilitada: false, lineas: lines,
    totales: complete ? { neto, iva, total: neto + iva } : null };
}
