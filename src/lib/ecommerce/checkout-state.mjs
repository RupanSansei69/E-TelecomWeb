// Estado compartido exclusivamente entre catálogo y checkout de prueba.
export const CART_KEY = "etelecom-carrito-v1";
export const COUPON_KEY = "etelecom-cupon-sesion-v1";
export function normalizeCoupon(value) {
  if (!value || typeof value.codigo !== "string" || typeof value.correo !== "string") return null;
  const codigo = value.codigo.trim().toUpperCase(), correo = value.correo.trim().toLowerCase();
  if (!codigo || codigo.length > 64 || correo.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return null;
  return { codigo, correo };
}
export function readCouponSession(storage) {
  try { return normalizeCoupon(JSON.parse((storage ?? window.sessionStorage).getItem(COUPON_KEY) || "null")); } catch { return null; }
}
export function writeCouponSession(value, storage) {
  const coupon = normalizeCoupon(value);
  if (!coupon) return false;
  try { (storage ?? window.sessionStorage).setItem(COUPON_KEY, JSON.stringify(coupon)); return true; } catch { return false; }
}
export function clearCouponSession(storage) {
  try { (storage ?? window.sessionStorage).removeItem(COUPON_KEY); return true; } catch { return false; }
}
export function readCheckoutCart(storage, catalog) {
  try {
    const items = JSON.parse(storage.getItem(CART_KEY) || "[]");
    if (!Array.isArray(items) || items.length > 100) return [];
    const ids = new Set(catalog.map(p => p.id)), seen = new Set();
    for (const item of items) {
      if (!item || !ids.has(item.id) || seen.has(item.id) || !Number.isInteger(item.cantidad) || item.cantidad < 1 || item.cantidad > 999) return [];
      seen.add(item.id);
    }
    return items.map(({id,cantidad}) => ({id,cantidad}));
  } catch { return []; }
}
export function validRut(value) {
  const normalized = String(value ?? "").replace(/[.\s-]/g, "").toUpperCase();
  if (!/^[0-9]{7,8}[0-9K]$/.test(normalized) || Number(normalized.slice(0,-1)) === 0) return false;
  let sum = 0, factor = 2;
  for (const digit of normalized.slice(0,-1).split("").reverse()) { sum += Number(digit)*factor; factor = factor === 7 ? 2 : factor+1; }
  const verifier = 11 - sum%11;
  return normalized.slice(-1) === (verifier === 11 ? "0" : verifier === 10 ? "K" : String(verifier));
}
export function pricingFingerprint(result) {
  if (result?.fuente !== "demo" || !result.validado || !result.totales || !Array.isArray(result.lineas) || !result.lineas.length || result.cupon?.estado === "rechazado") return null;
  const t = result.totales;
  return JSON.stringify([t.neto,t.iva,t.total,t.subtotalNeto ?? t.neto,t.descuento ?? 0,
    result.cupon?.estado ?? null,result.despacho?.estado ?? null,result.despacho?.costo ?? null,
    result.lineas.map(l=>[l.id,l.cantidad,l.estado,l.precioNeto,l.subtotal,l.descuento ?? 0,l.iva])]);
}
