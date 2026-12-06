import productos from "../../../data/productos.json";
import { createDemoCommercialCatalog } from "../../../lib/ecommerce/demo-commercial.mjs";
import { evaluateVolumeCoupon } from "../../../lib/ecommerce/volume-coupon.mjs";
import { getShippingPolicy, resolveDelivery } from "../../../lib/ecommerce/shipping-policy.mjs";
import { validateCart, priceCart } from "../../../lib/kame/cart-pricing.mjs";
import { createDemoOrderPreview } from "../../../lib/kame/order-preview.mjs";

export const prerender = false;
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});

export async function POST({ request }) {
  // El modo ficticio nunca está disponible en una compilación de producción.
  if (!import.meta.env.DEV || import.meta.env.KAME_DEMO_MODE !== "true") {
    return json({ error: "ERP_COMERCIAL_NO_CONFIGURADO" }, 503);
  }
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return json({ error: "INVALID_CART" }, 415);
  }
  try {
    const reader = request.body?.getReader();
    if (!reader) return json({ error: "INVALID_CART" }, 400);
    let size = 0, raw = "";
    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 32768) { await reader.cancel(); return json({ error: "INVALID_CART" }, 413); }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
    const input = JSON.parse(raw);
    const items = validateCart(input, productos);
    // Mismos datos ficticios que las tarjetas del catálogo.
    const sample = createDemoCommercialCatalog(productos);
    const coupon = evaluateVolumeCoupon(input.cupon, items, {
      code: import.meta.env.KAME_DEMO_COUPON_CODE,
      email: import.meta.env.KAME_DEMO_COUPON_EMAIL,
      expiresAt: import.meta.env.KAME_DEMO_COUPON_EXPIRES_AT,
      productIds: (import.meta.env.KAME_DEMO_COUPON_PRODUCT_IDS || "").split(",").map(id => id.trim()).filter(Boolean)
    }, Date.now(), input.preview !== undefined ? { correo: input.preview?.correoCupon } : null);
    const policy = getShippingPolicy(import.meta.env.WEB_FREE_SHIPPING);
    const pricing = { ...await priceCart(items, id => sample.get(id), "demo", coupon),
      despacho: { estado: policy.estado, costo: policy.costo } };
    if (input.preview !== undefined) {
      if (!pricing.validado || pricing.cupon?.estado === "rechazado") return json(pricing, 409);
      const delivery = resolveDelivery(policy, input.preview?.entrega);
      if (delivery.costo !== 0) return json({ ...pricing, error: "DESPACHO_POR_CONFIRMAR" }, 409);
      const borrador = createDemoOrderPreview(pricing, productos, input.preview);
      return json({ ...pricing, borrador: { ...borrador, costoEntrega: delivery.costo,
        pendientes: borrador.pendientes.filter(p => p !== "Costo de despacho") } });
    }
    return json(pricing);
  } catch {
    return json({ error: "INVALID_CART" }, 400);
  }
}
