import { volumeOffer } from "./volume-policy.mjs";

// No hay códigos predeterminados. Solo se aceptan códigos configurados en servidor,
// con vigencia explícita y productos autorizados. Los tramos son por producto.
export function evaluateVolumeCoupon(code, items, config = {}, now = Date.now()) {
  if (code === undefined || code === null || code === "") return null;
  const rejected = (mensaje) => ({ estado: "rechazado", mensaje, discounts: new Map() });
  if (typeof code !== "string" || code.length > 64) return rejected("Código inválido.");
  const normalized = code.trim().toUpperCase();
  const configured = typeof config.code === "string" ? config.code.trim().toUpperCase() : "";
  const expires = Date.parse(config.expiresAt || "");
  const eligible = new Set(Array.isArray(config.productIds) ? config.productIds : []);
  if (!configured || !Number.isFinite(expires) || !eligible.size) return rejected("No hay cupones activos.");
  if (normalized !== configured) return rejected("Cupón no válido.");
  if (now >= expires) return rejected("El cupón ha vencido.");
  const discounts = new Map(items.map(item => [item.id, volumeOffer(item.cantidad, eligible.has(item.id))]).filter(([, percent]) => percent > 0));
  if (!discounts.size) return rejected("No cumple la cantidad mínima de un producto autorizado.");
  return { estado: "aplicado", mensaje: "Cupón válido para los productos autorizados.", discounts };
}
