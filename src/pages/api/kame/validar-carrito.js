import productos from "../../../data/productos.json";
import { createDemoCommercialCatalog } from "../../../lib/ecommerce/demo-commercial.mjs";
import { evaluateVolumeCoupon } from "../../../lib/ecommerce/volume-coupon.mjs";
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
      expiresAt: import.meta.env.KAME_DEMO_COUPON_EXPIRES_AT,
      productIds: (import.meta.env.KAME_DEMO_COUPON_PRODUCT_IDS || "").split(",").map(id => id.trim()).filter(Boolean)
    });
    const pricing = await priceCart(items, id => sample.get(id), "demo", coupon);
    if (input.preview !== undefined) {
      if (!pricing.validado || pricing.cupon?.estado === "rechazado") return json(pricing, 409);
      return json({ ...pricing, borrador: createDemoOrderPreview(pricing, productos, input.preview) });
    }
    return json(pricing);
  } catch {
    return json({ error: "INVALID_CART" }, 400);
  }
}
