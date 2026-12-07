import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createDemoCommercialCatalog } from "../src/lib/ecommerce/demo-commercial.mjs";
import { priceCart } from "../src/lib/kame/cart-pricing.mjs";

const productos = JSON.parse(readFileSync(new URL("../src/data/productos.json", import.meta.url), "utf8"));
test("los equipos demo mantienen su precio, stock y SKU pendiente; los accesorios solo se cotizan", async () => {
  const demo = createDemoCommercialCatalog(productos);
  assert.equal(demo.size, productos.length);
  for (const p of productos) {
    const d = demo.get(p.id);
    if (p.solo_cotizacion) {
      assert.equal(d.habilitado,false);
      assert.equal(d.stockDisponible,0);
      assert.equal(d.precioNeto,null);
      assert.equal(d.sku,p.sku);
      const result = await priceCart([{id:p.id,cantidad:1}],id=>demo.get(id),"demo");
      assert.equal(result.validado,false);
      assert.equal(result.totales,null);
      continue;
    }
    assert.ok(d.stockDisponible > 0);
    assert.equal(d.habilitado, true);
    assert.equal(d.sku, null);
    assert.equal(d.plazoEntrega, "Entrega inmediata");
    const result = await priceCart([{ id: p.id, cantidad: 1 }], id => demo.get(id), "demo");
    assert.equal(result.validado, true);
    assert.equal(result.totales.neto, d.precioNeto);
    assert.equal(result.totales.total, d.precioNeto + Math.round(d.precioNeto * d.ivaBps / 10000));
    assert.equal(result.compraHabilitada, false);
  }
});
test("la validación conserva el límite del stock demo", async () => {
  const demo = createDemoCommercialCatalog(productos);
  const id = productos[0].id;
  const d = demo.get(id);
  const result = await priceCart([{ id, cantidad: d.stockDisponible + 1 }], id => demo.get(id), "demo");
  assert.equal(result.validado, false);
  assert.equal(result.lineas[0].estado, "stock_insuficiente");
});
