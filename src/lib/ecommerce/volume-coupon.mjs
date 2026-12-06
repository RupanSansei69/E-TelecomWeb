import { volumeOffer } from "./volume-policy.mjs";

// No hay códigos predeterminados. Solo se aceptan códigos configurados en servidor,
// con correo autorizado, vigencia explícita y productos autorizados. Los tramos son por producto.
export function normalizeCouponEmail(value) {
  if (typeof value !== "string" || value.length > 150) return "";
  const normalized = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) ? normalized : "";
}
export function evaluateVolumeCoupon(request, items, config = {}, now = Date.now(), checkout = null) {
  if (request === undefined || request === null) return null;
  const code = request?.codigo;
  const rejected = (mensaje) => ({ estado: "rechazado", mensaje, discounts: new Map() });
  const email = normalizeCouponEmail(request?.correo);
  if (typeof request !== "object" || Array.isArray(request) || typeof code !== "string" || !code.trim() || code.length > 64 || !email) return rejected("Ingresa un correo autorizado y un código válidos.");
  const normalized = code.trim().toUpperCase();
  const configured = typeof config.code === "string" ? config.code.trim().toUpperCase() : "";
  const expires = Date.parse(config.expiresAt || "");
  const eligible = new Set(Array.isArray(config.productIds) ? config.productIds : []);
  const authorizedEmail = normalizeCouponEmail(config.email);
  if (!configured || !authorizedEmail || !Number.isFinite(expires) || !eligible.size) return rejected("No hay cupones activos.");
  if (normalized !== configured || email !== authorizedEmail) return rejected("El código o correo autorizado no coincide.");
  if (checkout !== null && normalizeCouponEmail(checkout?.correo) !== authorizedEmail) return rejected("El correo del comprador debe coincidir con el autorizado para el cupón.");
  if (now >= expires) return rejected("El cupón ha vencido.");
  const discounts = new Map(items.map(item => [item.id, volumeOffer(item.cantidad, eligible.has(item.id))]).filter(([, percent]) => percent > 0));
  if (!discounts.size) return rejected("No cumple la cantidad mínima de un producto autorizado.");
  return { estado: "aplicado", mensaje: "Cupón válido para los productos autorizados.", discounts };
}
