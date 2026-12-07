// Política de despacho independiente de los precios y del IVA.
// Por ahora E-TELECOM cubre el envío físico; si se desactiva, no se inventan tarifas.
export function getShippingPolicy(value) {
  const freeShipping = value === undefined || value === "" || value === "true";
  return { freeShipping, estado: freeShipping ? "gratis" : "por_confirmar", costo: freeShipping ? 0 : null };
}
const physicalCategories = new Set(["portatiles", "moviles", "satelitales", "repetidores", "repetidores-moviles", "accesorios", "repuestos"]);
export function isPhysicalProduct(product) {
  return physicalCategories.has(product?.categoria);
}
export function resolveDelivery(policy, method) {
  if (method === "retiro") return { estado: "gratis", costo: 0 };
  if (method === "despacho") return { estado: policy.estado, costo: policy.costo };
  throw new Error("INVALID_DELIVERY_METHOD");
}
